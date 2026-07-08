import { useMemo, useState } from "react";
import { Button } from "@/components/common/Button";
import { Icon } from "@/components/common/Icon";
import { Input } from "@/components/common/Input";
import { CopyButton } from "@/components/dashboard/CopyButton";
import { getLandingBaseUrl } from "@/config/landing";
import { useI18n } from "@/hooks/useI18n";
import type { CreateLinkInput } from "@/types";
import "./LinkBuilder.css";

type LinkFields = CreateLinkInput;

interface LinkBuilderProps {
  onCreate: (input: CreateLinkInput) => Promise<void>;
}

const landingBaseUrl = getLandingBaseUrl();

function createInitialFields(): LinkFields {
  return {
    baseUrl: landingBaseUrl,
    source: "",
    medium: "",
    campaign: "",
    content: "",
  };
}

function buildUrl(fields: LinkFields): string {
  if (!fields.baseUrl) {
    return "";
  }
  const params = new URLSearchParams();
  if (fields.source) params.set("utm_source", fields.source);
  if (fields.medium) params.set("utm_medium", fields.medium);
  if (fields.campaign) params.set("utm_campaign", fields.campaign);
  if (fields.content) params.set("utm_content", fields.content);
  const query = params.toString();
  return query ? `${fields.baseUrl}?${query}` : fields.baseUrl;
}

export function LinkBuilder({ onCreate }: LinkBuilderProps) {
  const { t } = useI18n();
  const [fields, setFields] = useState<LinkFields>(createInitialFields);
  const [saving, setSaving] = useState(false);

  const result = useMemo(() => buildUrl(fields), [fields]);

  const canSave =
    Boolean(fields.baseUrl && fields.source && fields.medium && fields.campaign) &&
    !saving;

  const update = (key: keyof LinkFields) => (value: string) =>
    setFields((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await onCreate(fields);
      setFields(createInitialFields());
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="link-builder">
      <div className="link-builder__grid">
        <Input
          label={t("links.target")}
          value={fields.baseUrl}
          onChange={(e) => update("baseUrl")(e.target.value)}
          placeholder="https://your-site.com/download or any external URL"
          leading={<Icon name="links" size={16} />}
        />
        <Input
          label={t("table.source")}
          value={fields.source}
          onChange={(e) => update("source")(e.target.value)}
          placeholder="google"
        />
        <Input
          label={t("table.medium")}
          value={fields.medium}
          onChange={(e) => update("medium")(e.target.value)}
          placeholder="cpc"
        />
        <Input
          label={t("table.campaign")}
          value={fields.campaign}
          onChange={(e) => update("campaign")(e.target.value)}
          placeholder="summer_sale"
        />
        <Input
          label={t("table.content")}
          value={fields.content}
          onChange={(e) => update("content")(e.target.value)}
          placeholder="hero_banner"
        />
      </div>

      <div className="link-builder__result">
        <code className="link-builder__url">{result || "—"}</code>
        <CopyButton value={result} />
      </div>

      <div className="link-builder__footer">
        <Button
          onClick={handleSave}
          disabled={!canSave}
          leading={<Icon name="plus" size={16} />}
        >
          {t("links.generate")}
        </Button>
      </div>
    </div>
  );
}
