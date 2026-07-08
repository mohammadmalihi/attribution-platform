import { Card } from "@/components/common/Card";
import { StateView } from "@/components/common/StateView";
import { DataTable } from "@/components/tables/DataTable";
import type { Column } from "@/components/tables/DataTable";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { LandingEngagementRow } from "@/types";
import { formatNumber, formatPercent } from "@/utils/format";

export function LandingEngagementCard() {
  const { t, language } = useI18n();
  const engagement = useAsyncData(() => reportingApi.getLandingEngagement("30d"), []);

  const columns: Column<LandingEngagementRow>[] = [
    { key: "source", header: t("table.source"), render: (row) => row.source },
    { key: "campaign", header: t("table.campaign"), render: (row) => row.campaign ?? "—" },
    {
      key: "views",
      header: t("engagement.views"),
      align: "end",
      render: (row) => formatNumber(row.views, language),
    },
    {
      key: "downloads",
      header: t("engagement.downloads"),
      align: "end",
      render: (row) => formatNumber(row.downloads, language),
    },
    {
      key: "rate",
      header: t("engagement.rate"),
      align: "end",
      render: (row) =>
        row.views > 0 ? formatPercent((row.downloads / row.views) * 100, language) : "—",
    },
  ];

  return (
    <Card
      title={t("engagement.title")}
      subtitle={t("engagement.subtitle")}
      padded={false}
      className="page-gap"
    >
      <StateView
        loading={engagement.loading}
        error={engagement.error}
        onRetry={engagement.reload}
        empty={engagement.data?.rows.length === 0}
      >
        {engagement.data ? (
          <DataTable
            columns={columns}
            rows={engagement.data.rows}
            rowKey={(row) => `${row.source}_${row.campaign ?? ""}`}
            emptyLabel={t("common.empty")}
          />
        ) : null}
      </StateView>
    </Card>
  );
}
