import { useI18n } from "@/hooks/useI18n";
import type { DateRangePreset } from "@/types";
import "./DateRangeFilter.css";

interface DateRangeFilterProps {
  value: DateRangePreset;
  onChange: (value: DateRangePreset) => void;
}

const presets: { value: DateRangePreset; labelKey: "range.7d" | "range.30d" | "range.90d" }[] = [
  { value: "7d", labelKey: "range.7d" },
  { value: "30d", labelKey: "range.30d" },
  { value: "90d", labelKey: "range.90d" },
];

export function DateRangeFilter({ value, onChange }: DateRangeFilterProps) {
  const { t } = useI18n();

  return (
    <div className="date-range" role="group" aria-label={t("range.custom")}>
      {presets.map((preset) => (
        <button
          key={preset.value}
          type="button"
          className={`date-range__btn ${value === preset.value ? "date-range__btn--active" : ""}`.trim()}
          onClick={() => onChange(preset.value)}
        >
          {t(preset.labelKey)}
        </button>
      ))}
    </div>
  );
}
