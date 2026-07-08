import type { ReactNode } from "react";
import "./SplitGrid.css";

interface SplitGridProps {
  ratio?: "1-1" | "2-1";
  children: ReactNode;
}

export function SplitGrid({ ratio = "1-1", children }: SplitGridProps) {
  return <div className={`split-grid split-grid--${ratio}`}>{children}</div>;
}
