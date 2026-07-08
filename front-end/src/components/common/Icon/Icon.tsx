interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
}

export type IconName =
  | "overview"
  | "attribution"
  | "retention"
  | "funnel"
  | "apps"
  | "links"
  | "keys"
  | "search"
  | "sun"
  | "moon"
  | "globe"
  | "logout"
  | "plus"
  | "copy"
  | "check"
  | "arrow-up"
  | "arrow-down"
  | "menu";

const paths: Record<IconName, string> = {
  overview: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm9 0h7V11h-7v9Zm0-16v5h7V4h-7Z",
  attribution: "M3 17l6-6 4 4 8-8M21 7v6M21 7h-6",
  retention: "M3 3v18h18M7 14l3-3 3 3 5-6",
  funnel: "M3 4h18l-7 8v6l-4 2v-8L3 4Z",
  apps: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
  links: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
  keys: "M14 8a5 5 0 1 0-4.9 6L4 19v2h3l2-2h2v-2h2l1.1-1.1A5 5 0 0 0 14 8Zm2-1h.01",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm10 2-4.3-4.3",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 1v3M12 20v3M4 12H1M23 12h-3M5 5 3 3M21 21l-2-2M5 19l-2 2M21 3l-2 2",
  moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z",
  logout: "M16 17l5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
  plus: "M12 5v14M5 12h14",
  copy: "M9 9h11v11H9V9Zm-5 6V4h11v3",
  check: "M5 13l4 4L19 7",
  "arrow-up": "M12 19V5M5 12l7-7 7 7",
  "arrow-down": "M12 5v14M5 12l7 7 7-7",
  menu: "M4 6h16M4 12h16M4 18h16",
};

export function Icon({ name, size = 20, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
