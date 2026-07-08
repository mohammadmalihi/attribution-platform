import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/common/Button";
import { Icon } from "@/components/common/Icon";
import { initLandingTracking, trackDownload } from "@/config/tracking";
import { useI18n } from "@/hooks/useI18n";
import { useTheme } from "@/hooks/useTheme";
import { reportingApi } from "@/services/reportingApi";
import type { AppBuildInfo } from "@/types";
import "./LandingPage.css";

const TRACKING_APP_ID = import.meta.env.VITE_TRACKING_APP_ID;

function downloadPlaceholderFile(source: string, campaign: string | null) {
  const content = [
    "Attribution Platform",
    "",
    `source: ${source}`,
    `campaign: ${campaign ?? "none"}`,
    `downloaded_at: ${new Date().toISOString()}`,
  ].join("\n");

  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "attribution-app.txt";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function downloadRealBuild(url: string, filename?: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  if (filename) {
    anchor.download = filename;
  }
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function LandingPage() {
  const { t, language, toggleLanguage } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const [searchParams] = useSearchParams();
  const [started, setStarted] = useState(false);
  const [build, setBuild] = useState<AppBuildInfo | null>(null);

  const source = searchParams.get("utm_source");
  const campaign = searchParams.get("utm_campaign");

  useEffect(() => {
    initLandingTracking();
    if (TRACKING_APP_ID) {
      reportingApi
        .getAppBuildInfo(TRACKING_APP_ID)
        .then(setBuild)
        .catch(() => setBuild(null));
    }
  }, []);

  const handleDownload = () => {
    trackDownload({ source: source ?? "direct", campaign: campaign ?? undefined });

    if (TRACKING_APP_ID && build?.available) {
      downloadRealBuild(
        reportingApi.getAppBuildDownloadUrl(TRACKING_APP_ID),
        build.originalFilename,
      );
    } else {
      downloadPlaceholderFile(source ?? "direct", campaign);
    }

    setStarted(true);
    setTimeout(() => setStarted(false), 2500);
  };

  return (
    <div className="landing">
      <div className="landing__toolbar">
        <button type="button" className="landing__chip" onClick={toggleLanguage}>
          <Icon name="globe" size={16} />
          {language.toUpperCase()}
        </button>
        <button type="button" className="landing__chip" onClick={toggleTheme}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
        </button>
      </div>

      <div className="landing__card">
        <span className="landing__logo">
          <Icon name="attribution" size={30} />
        </span>
        <h1 className="landing__title">{t("landing.title")}</h1>
        <p className="landing__subtitle">{t("landing.subtitle")}</p>

        <Button
          size="md"
          onClick={handleDownload}
          leading={<Icon name="arrow-down" size={18} />}
        >
          {started ? t("landing.started") : t("landing.download")}
        </Button>

        {source ? (
          <p className="landing__via">
            {t("landing.via")}: <strong>{source}</strong>
            {campaign ? ` · ${campaign}` : ""}
          </p>
        ) : null}
      </div>
    </div>
  );
}
