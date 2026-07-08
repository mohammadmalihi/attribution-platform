import { query } from "../db/pool.js";
import { ApiError } from "../utils/ApiError.js";

function buildUrl({ baseUrl, source, medium, campaign, content }) {
  const params = new URLSearchParams();
  if (source) params.set("utm_source", source);
  if (medium) params.set("utm_medium", medium);
  if (campaign) params.set("utm_campaign", campaign);
  if (content) params.set("utm_content", content);
  const queryString = params.toString();
  return queryString ? `${baseUrl}?${queryString}` : baseUrl;
}

export async function listLinks() {
  const result = await query(
    `SELECT
       l.id,
       l.campaign,
       l.source,
       l.medium,
       l.content,
       l.url,
       (SELECT count(*) FROM clicks c WHERE c.link_id = l.id) AS clicks
     FROM tracking_links l
     ORDER BY l.created_at`,
  );

  return result.rows.map((row) => ({
    id: row.id,
    campaign: row.campaign,
    source: row.source,
    medium: row.medium,
    content: row.content ?? "",
    url: row.url,
    clicks: Number(row.clicks),
  }));
}

export async function createLink(payload) {
  const { campaign, source, medium, content, baseUrl } = payload;
  if (!campaign || !source || !medium || !baseUrl) {
    throw ApiError.badRequest("campaign, source, medium and baseUrl are required");
  }

  const appResult = await query("SELECT id FROM apps ORDER BY created_at LIMIT 1");
  const appId = appResult.rows[0]?.id;
  if (!appId) {
    throw ApiError.badRequest("No app available to attach the link to");
  }

  const url = buildUrl(payload);
  const result = await query(
    `INSERT INTO tracking_links (app_id, campaign, source, medium, content, url)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, campaign, source, medium, content, url`,
    [appId, campaign, source, medium, content ?? "", url],
  );

  return { ...result.rows[0], clicks: 0 };
}
