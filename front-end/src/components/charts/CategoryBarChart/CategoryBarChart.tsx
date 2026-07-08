import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useChartTheme } from "@/components/charts/useChartTheme";

export interface CategoryDatum {
  label: string;
  value: number;
}

interface CategoryBarChartProps {
  data: CategoryDatum[];
  height?: number;
}

export function CategoryBarChart({ data, height = 280 }: CategoryBarChartProps) {
  const theme = useChartTheme();

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} vertical={false} />
        <XAxis dataKey="label" stroke={theme.axis} fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke={theme.axis} fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={theme.tooltip} cursor={{ fill: theme.grid, opacity: 0.4 }} />
        <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
          {data.map((entry, index) => (
            <Cell key={entry.label} fill={theme.palette[index % theme.palette.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
