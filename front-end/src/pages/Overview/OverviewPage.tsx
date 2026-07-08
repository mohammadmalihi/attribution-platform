import { useState } from "react";
import { Card } from "@/components/common/Card";
import { TrendChart } from "@/components/charts/TrendChart";
import { ShareDonut } from "@/components/charts/ShareDonut";
import { DateRangeFilter } from "@/components/dashboard/DateRangeFilter";
import { MetricGrid } from "@/components/dashboard/MetricGrid";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { SplitGrid } from "@/components/dashboard/SplitGrid";
import { StateView } from "@/components/common/StateView";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { DateRangePreset } from "@/types";

export function OverviewPage() {
  const { t } = useI18n();
  const [range, setRange] = useState<DateRangePreset>("30d");

  const metrics = useAsyncData(() => reportingApi.getMetricCards(range), [range]);
  const series = useAsyncData(() => reportingApi.getConversionSeries(range), [range]);
  const sources = useAsyncData(() => reportingApi.getSourceBreakdown(range), [range]);

  return (
    <>
      <PageHeader
        title={t("overview.title")}
        subtitle={t("overview.subtitle")}
        actions={<DateRangeFilter value={range} onChange={setRange} />}
      />

      <StateView
        loading={metrics.loading}
        error={metrics.error}
        onRetry={metrics.reload}
      >
        {metrics.data ? <MetricGrid metrics={metrics.data} /> : null}
      </StateView>

      <SplitGrid ratio="2-1">
        <Card title={t("overview.trend")}>
          <StateView
            loading={series.loading}
            error={series.error}
            onRetry={series.reload}
          >
            {series.data ? <TrendChart data={series.data} /> : null}
          </StateView>
        </Card>

        <Card title={t("overview.topSources")}>
          <StateView
            loading={sources.loading}
            error={sources.error}
            onRetry={sources.reload}
          >
            {sources.data ? (
              <ShareDonut
                data={sources.data.map((item) => ({
                  label: item.source,
                  value: item.share,
                }))}
              />
            ) : null}
          </StateView>
        </Card>
      </SplitGrid>
    </>
  );
}
