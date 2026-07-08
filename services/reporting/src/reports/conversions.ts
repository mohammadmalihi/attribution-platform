import type { Pool } from 'pg';
import type { Pagination, TimeRange } from '../query.js';

export interface ConversionsParams {
  appId: string;
  range: TimeRange;
  groupBy: string[];
  eventNames?: string[];
  pagination: Pagination;
}

export interface ConversionsRow {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  event_name: string | null;
  count: number;
}

export interface ConversionsResult {
  rows: ConversionsRow[];
  total: number;
  page: number;
  page_size: number;
}

const DIMENSION_COLUMNS: Record<string, string> = {
  source: 'source',
  medium: 'medium',
  campaign: 'campaign',
  event_name: 'event_name',
};

const isFullyPast = (range: TimeRange): boolean => {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  return new Date(range.to).getTime() <= startOfToday.getTime();
};

export const runConversionsReport = async (
  pool: Pool,
  params: ConversionsParams,
): Promise<ConversionsResult> => {
  const dims = params.groupBy.filter((dim) => dim in DIMENSION_COLUMNS);

  const useRollup = isFullyPast(params.range);

  const eventFilter = params.eventNames && params.eventNames.length > 0 ? params.eventNames : null;

  const buildRows = (
    source: string,
    medium: string,
    campaign: string,
    eventName: string,
    count: number,
  ): ConversionsRow => ({
    source: dims.includes('source') ? source : null,
    medium: dims.includes('medium') ? medium : null,
    campaign: dims.includes('campaign') ? campaign : null,
    event_name: dims.includes('event_name') ? eventName : null,
    count,
  });

  let allRows: ConversionsRow[];

  if (useRollup) {
    const values: unknown[] = [params.appId, params.range.from, params.range.to];
    let eventClause = '';
    if (eventFilter) {
      values.push(eventFilter);
      eventClause = `AND event_name = ANY($${values.length})`;
    }
    const result = await pool.query<{
      source: string;
      medium: string;
      campaign: string;
      event_name: string;
      count: string;
    }>(
      `SELECT ${dims.includes('source') ? 'source' : "'' AS source"},
              ${dims.includes('medium') ? 'medium' : "'' AS medium"},
              ${dims.includes('campaign') ? 'campaign' : "'' AS campaign"},
              ${dims.includes('event_name') ? 'event_name' : "'' AS event_name"},
              sum(event_count)::int AS count
       FROM event_daily_rollup
       WHERE app_id = $1 AND day >= $2::date AND day < $3::date ${eventClause}
       GROUP BY 1, 2, 3, 4
       ORDER BY count DESC`,
      values,
    );
    allRows = result.rows.map((row) =>
      buildRows(row.source, row.medium, row.campaign, row.event_name, Number(row.count)),
    );
  } else {
    const values: unknown[] = [params.appId, params.range.from, params.range.to];
    let eventClause = '';
    if (eventFilter) {
      values.push(eventFilter);
      eventClause = `AND e.event_name = ANY($${values.length})`;
    }
    const result = await pool.query<{
      source: string;
      medium: string;
      campaign: string;
      event_name: string;
      count: string;
    }>(
      `SELECT ${dims.includes('source') ? "COALESCE(e.marketing->>'utm_source', ar.source, 'organic')" : "'' "} AS source,
              ${dims.includes('medium') ? "COALESCE(e.marketing->>'utm_medium', ar.medium, '')" : "'' "} AS medium,
              ${dims.includes('campaign') ? "COALESCE(e.marketing->>'utm_campaign', ar.campaign, '')" : "'' "} AS campaign,
              ${dims.includes('event_name') ? 'e.event_name' : "'' "} AS event_name,
              count(*)::int AS count
       FROM events e
       LEFT JOIN attribution_results ar ON ar.app_id = e.app_id AND ar.conversion_event_id = e.event_id
       WHERE e.app_id = $1 AND e.timestamp >= $2 AND e.timestamp < $3 ${eventClause}
       GROUP BY 1, 2, 3, 4
       ORDER BY count DESC`,
      values,
    );
    allRows = result.rows.map((row) =>
      buildRows(row.source, row.medium, row.campaign, row.event_name, Number(row.count)),
    );
  }

  const total = allRows.length;
  const start = params.pagination.offset;
  const paged = allRows.slice(start, start + params.pagination.pageSize);

  return {
    rows: paged,
    total,
    page: params.pagination.page,
    page_size: params.pagination.pageSize,
  };
};
