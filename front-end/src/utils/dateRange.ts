import type { DateRangePreset } from "@/types";

export interface ResolvedRange {
  from: string;
  to: string;
}

const PRESET_DAYS: Record<Exclude<DateRangePreset, "custom">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

export function resolvePresetRange(preset: DateRangePreset): ResolvedRange {
  const days = preset === "custom" ? 30 : PRESET_DAYS[preset];
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 3600 * 1000);
  return { from: from.toISOString(), to: to.toISOString() };
}
