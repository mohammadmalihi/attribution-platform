import { useState } from "react";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";
import { Icon } from "@/components/common/Icon";
import { StateView } from "@/components/common/StateView";
import { DataTable } from "@/components/tables/DataTable";
import type { Column } from "@/components/tables/DataTable";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { AppRecord } from "@/types";
import { formatNumber } from "@/utils/format";
import { CreateAppCard } from "./components/CreateAppCard";
import { UploadBuildButton } from "./components/UploadBuildButton";

export function AppsPage() {
  const { t, language } = useI18n();
  const apps = useAsyncData(() => reportingApi.getApps(), []);
  const [showCreate, setShowCreate] = useState(false);

  const columns: Column<AppRecord>[] = [
    { key: "name", header: t("table.name"), render: (row) => <strong>{row.name}</strong> },
    { key: "platform", header: t("table.platform"), render: (row) => row.platform },
    {
      key: "events",
      header: t("table.events"),
      align: "end",
      render: (row) => formatNumber(row.events30d, language),
    },
    {
      key: "status",
      header: t("table.status"),
      render: (row) => (
        <Badge tone={row.status === "active" ? "success" : "neutral"}>
          {row.status === "active" ? t("status.active") : t("status.paused")}
        </Badge>
      ),
    },
    { key: "created", header: t("table.created"), render: (row) => row.createdAt },
    {
      key: "build",
      header: t("build.column"),
      align: "end",
      render: (row) => <UploadBuildButton appId={row.id} />,
    },
  ];

  return (
    <>
      <PageHeader
        title={t("apps.title")}
        subtitle={t("apps.subtitle")}
        actions={
          <Button
            leading={<Icon name="plus" size={16} />}
            onClick={() => setShowCreate((prev) => !prev)}
          >
            {t("apps.new")}
          </Button>
        }
      />

      {showCreate ? <CreateAppCard onCreated={apps.reload} /> : null}

      <Card padded={false}>
        <StateView loading={apps.loading} error={apps.error} onRetry={apps.reload}>
          {apps.data ? (
            <DataTable
              columns={columns}
              rows={apps.data}
              rowKey={(row) => row.id}
              emptyLabel={t("common.empty")}
            />
          ) : null}
        </StateView>
      </Card>
    </>
  );
}
