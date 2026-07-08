import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { useChartTheme } from "@/components/charts/useChartTheme";
import "./ShareDonut.css";

export interface ShareDatum {
  label: string;
  value: number;
}

interface ShareDonutProps {
  data: ShareDatum[];
  height?: number;
}

export function ShareDonut({ data, height = 280 }: ShareDonutProps) {
  const theme = useChartTheme();

  return (
    <div className="share-donut">
      <ResponsiveContainer width="100%" height={height}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            innerRadius="58%"
            outerRadius="82%"
            paddingAngle={2}
            stroke="none"
          >
            {data.map((entry, index) => (
              <Cell key={entry.label} fill={theme.palette[index % theme.palette.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={theme.tooltip} />
        </PieChart>
      </ResponsiveContainer>
      <ul className="share-donut__legend">
        {data.map((entry, index) => (
          <li key={entry.label} className="share-donut__item">
            <span
              className="share-donut__dot"
              style={{ background: theme.palette[index % theme.palette.length] }}
            />
            <span className="share-donut__label">{entry.label}</span>
            <span className="share-donut__value">{entry.value}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
