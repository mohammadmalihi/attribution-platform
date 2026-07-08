import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/hooks/useI18n";
import type { TranslationKey } from "@/i18n/dictionaries";
import type { MetricCardData } from "@/types";
import { formatDelta, formatMetric } from "@/utils/format";
import "./MetricCard.css";

interface MetricCardProps {
  metric: MetricCardData;
}

export function MetricCard({ metric }: MetricCardProps) {
  const { t, language } = useI18n();
  const positive = metric.delta >= 0;

  return (
    <div className="metric-card">
      <p className="metric-card__label">{t(metric.labelKey as TranslationKey)}</p>
      <p className="metric-card__value">
        {formatMetric(metric.value, metric.format, language)}
      </p>
      <span
        className={`metric-card__delta ${positive ? "metric-card__delta--up" : "metric-card__delta--down"}`}
      >
        <Icon name={positive ? "arrow-up" : "arrow-down"} size={14} />
        {formatDelta(metric.delta, language)}
      </span>
    </div>
  );
}
