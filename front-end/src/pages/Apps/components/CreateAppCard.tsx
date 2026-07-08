import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/common/Button";
import { Card } from "@/components/common/Card";
import { Icon } from "@/components/common/Icon";
import { Input } from "@/components/common/Input";
import { CopyButton } from "@/components/dashboard/CopyButton";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { reportingApi } from "@/services/reportingApi";
import type { CreatedApp } from "@/types";
import "./CreateAppCard.css";

interface CreateAppCardProps {
  onCreated: () => void;
}

export function CreateAppCard({ onCreated }: CreateAppCardProps) {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState(false);
  const [created, setCreated] = useState<CreatedApp | null>(null);

  const handleCreate = async () => {
    if (!name.trim()) {
      return;
    }
    setCreating(true);
    setError(false);
    try {
      const app = await reportingApi.createApp(name.trim());
      setCreated(app);
      setName("");
      onCreated();
    } catch {
      setError(true);
    } finally {
      setCreating(false);
    }
  };

  const handleSwitch = async () => {
    if (!created) {
      return;
    }
    setSwitching(true);
    const success = await login(created.appKey);
    setSwitching(false);
    if (success) {
      navigate("/");
    }
  };

  if (created) {
    return (
      <Card className="page-gap">
        <p className="create-app__success">{t("apps.create.success")}</p>
        <div className="create-app__key-row">
          <code className="create-app__key">{created.appKey}</code>
          <CopyButton value={created.appKey} />
        </div>
        <div className="create-app__footer">
          <Button
            onClick={handleSwitch}
            disabled={switching}
            leading={<Icon name="arrow-up" size={16} />}
          >
            {switching ? t("apps.create.switching") : t("apps.create.switch")}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="page-gap">
      <div className="create-app__row">
        <Input
          label={t("apps.create.name")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="My New App"
          error={error ? t("apps.create.error") : undefined}
        />
        <Button
          onClick={handleCreate}
          disabled={!name.trim() || creating}
          leading={<Icon name="plus" size={16} />}
        >
          {creating ? t("apps.create.creating") : t("apps.create.submit")}
        </Button>
      </div>
    </Card>
  );
}
