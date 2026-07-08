import type { ReactNode } from "react";
import { Spinner } from "@/components/common/Spinner";
import { Button } from "@/components/common/Button";
import { useI18n } from "@/hooks/useI18n";
import "./StateView.css";

interface StateViewProps {
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  onRetry?: () => void;
  children: ReactNode;
}

export function StateView({
  loading,
  error,
  empty,
  onRetry,
  children,
}: StateViewProps) {
  const { t } = useI18n();

  if (loading) {
    return (
      <div className="state-view">
        <Spinner size={32} />
        <p className="state-view__text">{t("common.loading")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-view">
        <p className="state-view__title">{t("common.error")}</p>
        <p className="state-view__text">{error}</p>
        {onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {t("common.retry")}
          </Button>
        ) : null}
      </div>
    );
  }

  if (empty) {
    return (
      <div className="state-view">
        <p className="state-view__text">{t("common.empty")}</p>
      </div>
    );
  }

  return <>{children}</>;
}
