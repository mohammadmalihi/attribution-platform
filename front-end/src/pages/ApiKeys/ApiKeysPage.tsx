import { useState } from "react";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { Icon } from "@/components/common/Icon";
import { Input } from "@/components/common/Input";
import { Card } from "@/components/common/Card";
import { StateView } from "@/components/common/StateView";
import { DataTable } from "@/components/tables/DataTable";
import type { Column } from "@/components/tables/DataTable";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { ApiKey } from "@/types";
import { SdkDownloadCard } from "./components/SdkDownloadCard";

const scopeTone: Record<ApiKey["scope"], "brand" | "success" | "warning"> = {
  read: "success",
  write: "brand",
  admin: "warning",
};

export function ApiKeysPage() {
  const { t } = useI18n();
  const keys = useAsyncData(() => reportingApi.getApiKeys(), []);
  const [label, setLabel] = useState("");
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const handleCreate = async () => {
    if (!label.trim()) {
      return;
    }
    setCreating(true);
    try {
      await reportingApi.createApiKey(label.trim());
      setLabel("");
      setShowForm(false);
      keys.reload();
    } finally {
      setCreating(false);
    }
  };

  const columns: Column<ApiKey>[] = [
    { key: "label", header: t("table.label"), render: (row) => <strong>{row.label}</strong> },
    {
      key: "key",
      header: "Key",
      render: (row) => <code>{row.keyPreview}</code>,
    },
    {
      key: "scope",
      header: t("table.scope"),
      render: (row) => <Badge tone={scopeTone[row.scope]}>{row.scope}</Badge>,
    },
    { key: "created", header: t("table.created"), render: (row) => row.createdAt },
    {
      key: "lastUsed",
      header: t("table.lastUsed"),
      render: (row) => row.lastUsed ?? t("status.never"),
    },
  ];

  return (
    <>
      <PageHeader
        title={t("keys.title")}
        subtitle={t("keys.subtitle")}
        actions={
          <Button leading={<Icon name="plus" size={16} />} onClick={() => setShowForm((prev) => !prev)}>
            {t("keys.new")}
          </Button>
        }
      />

      <SdkDownloadCard />

      {showForm ? (
        <Card className="page-gap">
          <Input
            label={t("table.label")}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Staging"
          />
          <Button
            onClick={handleCreate}
            disabled={!label.trim() || creating}
            leading={<Icon name="plus" size={16} />}
            style={{marginTop:10}}
          >
            {t("keys.new")}
          </Button>
        </Card>
      ) : null}

      <Card padded={false}>
        <StateView loading={keys.loading} error={keys.error} onRetry={keys.reload}>
          {keys.data ? (
            <DataTable
              columns={columns}
              rows={keys.data}
              rowKey={(row) => row.id}
              emptyLabel={t("common.empty")}
            />
          ) : null}
        </StateView>
      </Card>
    </>
  );
}
