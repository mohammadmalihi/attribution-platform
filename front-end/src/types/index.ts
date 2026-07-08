export type ThemeMode = "light" | "dark";

export type Language = "en" | "fa";

export type Direction = "ltr" | "rtl";

export interface NavItem {
  key: string;
  path: string;
  labelKey: string;
  icon: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface MetricCardData {
  key: string;
  labelKey: string;
  value: number;
  delta: number;
  format: "number" | "currency" | "percent";
}

export interface TimeSeriesPoint {
  date: string;
  conversions: number;
  events: number;
}

export interface SourceBreakdown {
  source: string;
  conversions: number;
  revenue: number;
  share: number;
}

export interface RetentionRow {
  source: string;
  day1: number;
  day7: number;
  day30: number;
}

export interface FunnelStep {
  step: string;
  users: number;
}

export interface AppRecord {
  id: string;
  name: string;
  platform: string;
  events30d: number;
  status: "active" | "paused";
  createdAt: string;
}

export interface TrackingLink {
  id: string;
  campaign: string;
  source: string;
  medium: string;
  content: string;
  url: string;
  clicks: number;
}

export interface CreatedApp {
  appId: string;
  name: string;
  appKey: string;
}

export interface AppBuildInfo {
  available: boolean;
  originalFilename?: string;
  contentType?: string;
  sizeBytes?: number;
  uploadedAt?: string;
}

export interface LandingEngagementRow {
  source: string;
  campaign: string | null;
  views: number;
  downloads: number;
}

export interface CreateLinkInput {
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
  content: string;
}

export interface ApiKey {
  id: string;
  label: string;
  keyPreview: string;
  scope: "read" | "write" | "admin";
  createdAt: string;
  lastUsed: string | null;
}

export type DateRangePreset = "7d" | "30d" | "90d" | "custom";
