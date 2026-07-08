import { useRef, useState } from "react";
import { Button } from "@/components/common/Button";
import { Icon } from "@/components/common/Icon";
import { Spinner } from "@/components/common/Spinner";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import "./UploadBuildButton.css";

interface UploadBuildButtonProps {
  appId: string;
}

function formatBytes(bytes?: number): string {
  if (!bytes) {
    return "";
  }
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

export function UploadBuildButton({ appId }: UploadBuildButtonProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(false);
  const build = useAsyncData(() => reportingApi.getAppBuildInfo(appId), [appId]);

  const handlePick = () => inputRef.current?.click();

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setUploading(true);
    setError(false);
    try {
      await reportingApi.uploadAppBuild(appId, file);
      build.reload();
    } catch {
      setError(true);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-build">
      <input
        ref={inputRef}
        type="file"
        className="upload-build__input"
        onChange={handleChange}
        aria-label={t("build.column")}
      />

      {build.data?.available ? (
        <span className="upload-build__meta" title={build.data.originalFilename}>
          {build.data.originalFilename} · {formatBytes(build.data.sizeBytes)}
        </span>
      ) : (
        <span className="upload-build__meta upload-build__meta--empty">{t("build.none")}</span>
      )}

      <Button
        variant="secondary"
        size="sm"
        onClick={handlePick}
        disabled={uploading}
        leading={uploading ? <Spinner size={14} /> : <Icon name="plus" size={14} />}
      >
        {uploading
          ? t("build.uploading")
          : build.data?.available
            ? t("build.replace")
            : t("build.upload")}
      </Button>

      {error ? <span className="upload-build__error">{t("build.error")}</span> : null}
    </div>
  );
}
