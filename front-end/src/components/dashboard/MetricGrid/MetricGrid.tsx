import { MetricCard } from "@/components/dashboard/MetricCard";
import type { MetricCardData } from "@/types";
import "./MetricGrid.css";

interface MetricGridProps {
  metrics: MetricCardData[];
}

export function MetricGrid({ metrics }: MetricGridProps) {
  return (
    <div className="metric-grid">
      {metrics.map((metric) => (
        <MetricCard key={metric.key} metric={metric} />
      ))}
    </div>
  );
}
