import { Card } from "@/components/common/Card";
import { ProgressBar } from "@/components/common/ProgressBar";
import { StateView } from "@/components/common/StateView";
import { DataTable } from "@/components/tables/DataTable";
import type { Column } from "@/components/tables/DataTable";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { RetentionRow } from "@/types";

export function RetentionPage() {
  const { t } = useI18n();
  const retention = useAsyncData(() => reportingApi.getRetention(), []);

  const columns: Column<RetentionRow>[] = [
    { key: "source", header: t("table.source"), render: (row) => row.source },
    { key: "day1", header: t("table.day1"), render: (row) => <ProgressBar value={row.day1} /> },
    { key: "day7", header: t("table.day7"), render: (row) => <ProgressBar value={row.day7} /> },
    { key: "day30", header: t("table.day30"), render: (row) => <ProgressBar value={row.day30} /> },
  ];

  return (
    <>
      <PageHeader title={t("retention.title")} subtitle={t("retention.subtitle")} />

      <Card padded={false}>
        <StateView
          loading={retention.loading}
          error={retention.error}
          onRetry={retention.reload}
        >
          {retention.data ? (
            <DataTable
              columns={columns}
              rows={retention.data}
              rowKey={(row) => row.source}
              emptyLabel={t("common.empty")}
            />
          ) : null}
        </StateView>
      </Card>
    </>
  );
}
