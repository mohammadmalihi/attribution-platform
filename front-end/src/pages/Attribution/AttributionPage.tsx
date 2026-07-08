import { useState } from "react";
import { Card } from "@/components/common/Card";
import { CategoryBarChart } from "@/components/charts/CategoryBarChart";
import { DataTable } from "@/components/tables/DataTable";
import type { Column } from "@/components/tables/DataTable";
import { DateRangeFilter } from "@/components/dashboard/DateRangeFilter";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { SplitGrid } from "@/components/dashboard/SplitGrid";
import { StateView } from "@/components/common/StateView";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { DateRangePreset, SourceBreakdown } from "@/types";
import { formatCurrency, formatNumber } from "@/utils/format";

export function AttributionPage() {
  const { t, language } = useI18n();
  const [range, setRange] = useState<DateRangePreset>("30d");
  const sources = useAsyncData(() => reportingApi.getSourceBreakdown(range), [range]);

  const columns: Column<SourceBreakdown>[] = [
    { key: "source", header: t("table.source"), render: (row) => row.source },
    {
      key: "conversions",
      header: t("table.conversions"),
      align: "end",
      render: (row) => formatNumber(row.conversions, language),
    },
    {
      key: "revenue",
      header: t("table.revenue"),
      align: "end",
      render: (row) => formatCurrency(row.revenue, language),
    },
    {
      key: "share",
      header: t("table.share"),
      align: "end",
      render: (row) => `${row.share}%`,
    },
  ];

  return (
    <>
      <PageHeader
        title={t("attribution.title")}
        subtitle={t("attribution.subtitle")}
        actions={<DateRangeFilter value={range} onChange={setRange} />}
      />

      <SplitGrid ratio="1-1">
        <Card title={t("attribution.bySource")}>
          <StateView
            loading={sources.loading}
            error={sources.error}
            onRetry={sources.reload}
          >
            {sources.data ? (
              <CategoryBarChart
                data={sources.data.map((item) => ({
                  label: item.source,
                  value: item.conversions,
                }))}
              />
            ) : null}
          </StateView>
        </Card>

        <Card title={t("attribution.share")}>
          <StateView
            loading={sources.loading}
            error={sources.error}
            onRetry={sources.reload}
          >
            {sources.data ? (
              <DataTable
                columns={columns}
                rows={sources.data}
                rowKey={(row) => row.source}
                emptyLabel={t("common.empty")}
              />
            ) : null}
          </StateView>
        </Card>
      </SplitGrid>
    </>
  );
}
