import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/hooks/useI18n";
import "./SdkDownloadCard.css";

export function SdkDownloadCard() {
  const { t } = useI18n();

  return (
    <Card className="page-gap">
      <div className="sdk-download">
        <div>
          <h3 className="sdk-download__title">{t("sdk.title")}</h3>
          <p className="sdk-download__subtitle">{t("sdk.subtitle")}</p>
        </div>
        <a href="/attribution-web-sdk.zip" download>
          <Button leading={<Icon name="arrow-down" size={16} />}>{t("sdk.download")}</Button>
        </a>
      </div>
    </Card>
  );
}
