import { Link } from "react-router-dom";
import { Button } from "@/components/common/Button";
import { useI18n } from "@/hooks/useI18n";
import "./NotFoundPage.css";

export function NotFoundPage() {
  const { t } = useI18n();

  return (
    <div className="not-found">
      <p className="not-found__code">404</p>
      <p className="not-found__text">{t("common.empty")}</p>
      <Link to="/">
        <Button variant="secondary">{t("nav.overview")}</Button>
      </Link>
    </div>
  );
}
