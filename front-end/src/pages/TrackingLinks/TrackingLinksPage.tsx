import { Card } from "@/components/common/Card";
import { StateView } from "@/components/common/StateView";
import { DataTable } from "@/components/tables/DataTable";
import type { Column } from "@/components/tables/DataTable";
import { CopyButton } from "@/components/dashboard/CopyButton";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { CreateLinkInput, TrackingLink } from "@/types";
import { formatNumber } from "@/utils/format";
import { LandingEngagementCard } from "./components/LandingEngagementCard";
import { LinkBuilder } from "./components/LinkBuilder";

export function TrackingLinksPage() {
  const { t, language } = useI18n();
  const links = useAsyncData(() => reportingApi.getTrackingLinks(), []);

  const handleCreate = async (input: CreateLinkInput) => {
    await reportingApi.createTrackingLink(input);
    links.reload();
  };

  const columns: Column<TrackingLink>[] = [
    { key: "campaign", header: t("table.campaign"), render: (row) => row.campaign },
    { key: "source", header: t("table.source"), render: (row) => row.source },
    { key: "medium", header: t("table.medium"), render: (row) => row.medium },
    {
      key: "clicks",
      header: t("table.clicks"),
      align: "end",
      render: (row) => formatNumber(row.clicks, language),
    },
    {
      key: "actions",
      header: t("table.actions"),
      align: "end",
      render: (row) => <CopyButton value={row.url} />,
    },
  ];

  return (
    <>
      <PageHeader title={t("links.title")} subtitle={t("links.subtitle")} />

      <Card title={t("links.builder")} className="page-gap">
        <LinkBuilder onCreate={handleCreate} />
      </Card>

      <LandingEngagementCard />

      <Card title={t("links.list")} padded={false}>
        <StateView loading={links.loading} error={links.error} onRetry={links.reload}>
          {links.data ? (
            <DataTable
              columns={columns}
              rows={links.data}
              rowKey={(row) => row.id}
              emptyLabel={t("common.empty")}
            />
          ) : null}
        </StateView>
      </Card>
    </>
  );
}
