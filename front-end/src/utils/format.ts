import type { Language } from "@/types";

const localeMap: Record<Language, string> = {
  en: "en-US",
  fa: "fa-IR",
};

export function formatNumber(value: number, language: Language): string {
  return new Intl.NumberFormat(localeMap[language]).format(value);
}

export function formatCurrency(value: number, language: Language): string {
  return new Intl.NumberFormat(localeMap[language], {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPercent(value: number, language: Language): string {
  return new Intl.NumberFormat(localeMap[language], {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value / 100);
}

export function formatDelta(value: number, language: Language): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${formatNumber(value, language)}%`;
}

export function formatMetric(
  value: number,
  format: "number" | "currency" | "percent",
  language: Language,
): string {
  if (format === "currency") {
    return formatCurrency(value, language);
  }
  if (format === "percent") {
    return formatPercent(value, language);
  }
  return formatNumber(value, language);
}
