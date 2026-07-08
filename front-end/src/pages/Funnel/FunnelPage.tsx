import { Card } from "@/components/common/Card";
import { StateView } from "@/components/common/StateView";
import { FunnelChart } from "@/components/charts/FunnelChart";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";

export function FunnelPage() {
  const { t } = useI18n();
  const funnel = useAsyncData(() => reportingApi.getFunnel(), []);

  return (
    <>
      <PageHeader title={t("funnel.title")} subtitle={t("funnel.subtitle")} />

      <Card>
        <StateView
          loading={funnel.loading}
          error={funnel.error}
          onRetry={funnel.reload}
        >
          {funnel.data ? <FunnelChart steps={funnel.data} /> : null}
        </StateView>
      </Card>
    </>
  );
}
