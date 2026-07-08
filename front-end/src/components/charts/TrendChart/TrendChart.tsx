import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TimeSeriesPoint } from "@/types";
import { useChartTheme } from "@/components/charts/useChartTheme";

interface TrendChartProps {
  data: TimeSeriesPoint[];
  height?: number;
}

export function TrendChart({ data, height = 280 }: TrendChartProps) {
  const theme = useChartTheme();

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.brand} stopOpacity={0.32} />
            <stop offset="100%" stopColor={theme.brand} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} vertical={false} />
        <XAxis dataKey="date" stroke={theme.axis} fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke={theme.axis} fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={theme.tooltip} cursor={{ stroke: theme.grid }} />
        <Area
          type="monotone"
          dataKey="conversions"
          stroke={theme.brand}
          strokeWidth={2.5}
          fill="url(#trendFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
