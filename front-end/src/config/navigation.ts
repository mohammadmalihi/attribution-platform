import type { IconName } from "@/components/common/Icon";
import type { TranslationKey } from "@/i18n/dictionaries";

export interface NavLink {
  key: string;
  path: string;
  labelKey: TranslationKey;
  icon: IconName;
}

export interface NavSection {
  titleKey: TranslationKey;
  links: NavLink[];
}

export const navSections: NavSection[] = [
  {
    titleKey: "nav.section.analytics",
    links: [
      { key: "overview", path: "/", labelKey: "nav.overview", icon: "overview" },
      { key: "attribution", path: "/attribution", labelKey: "nav.attribution", icon: "attribution" },
      { key: "retention", path: "/retention", labelKey: "nav.retention", icon: "retention" },
      { key: "funnel", path: "/funnel", labelKey: "nav.funnel", icon: "funnel" },
    ],
  },
  {
    titleKey: "nav.section.management",
    links: [
      { key: "apps", path: "/apps", labelKey: "nav.apps", icon: "apps" },
      { key: "links", path: "/links", labelKey: "nav.links", icon: "links" },
      { key: "keys", path: "/keys", labelKey: "nav.keys", icon: "keys" },
    ],
  },
];
