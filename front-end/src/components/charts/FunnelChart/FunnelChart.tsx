import type { FunnelStep } from "@/types";
import { useChartTheme } from "@/components/charts/useChartTheme";
import "./FunnelChart.css";

interface FunnelChartProps {
  steps: FunnelStep[];
}

export function FunnelChart({ steps }: FunnelChartProps) {
  const theme = useChartTheme();
  const top = steps[0]?.users ?? 0;

  return (
    <ol className="funnel">
      {steps.map((step, index) => {
        const widthPct = top > 0 ? (step.users / top) * 100 : 0;
        const prev = steps[index - 1]?.users;
        const conversion = prev ? Math.round((step.users / prev) * 100) : 100;
        const color = theme.palette[index % theme.palette.length];

        return (
          <li key={step.step} className="funnel__row">
            <div className="funnel__meta">
              <span className="funnel__step">{step.step}</span>
              <span className="funnel__users">{step.users.toLocaleString()}</span>
            </div>
            <div className="funnel__track">
              <div
                className="funnel__bar"
                style={{ width: `${widthPct}%`, background: color }}
              >
                <span className="funnel__pct">{conversion}%</span>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
