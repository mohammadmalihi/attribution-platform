import { useMemo } from "react";
import type { CSSProperties } from "react";
import { useTheme } from "@/hooks/useTheme";

interface ChartTheme {
  brand: string;
  axis: string;
  grid: string;
  palette: string[];
  tooltip: CSSProperties;
}

export function useChartTheme(): ChartTheme {
  const { theme } = useTheme();

  return useMemo(() => {
    const dark = theme === "dark";
    return {
      brand: "#e11d48",
      axis: dark ? "#7a8092" : "#8a90a2",
      grid: dark ? "#2a2f3c" : "#e6e8f0",
      palette: ["#e11d48", "#22c55e", "#f59e0b", "#8b5cf6", "#06b6d4"],
      tooltip: {
        background: dark ? "#1d212c" : "#ffffff",
        border: `1px solid ${dark ? "#2a2f3c" : "#e6e8f0"}`,
        borderRadius: 10,
        color: dark ? "#f3f4f8" : "#1f2330",
        fontSize: 13,
        boxShadow: "0 6px 20px rgba(16, 24, 40, 0.12)",
      },
    };
  }, [theme]);
}
