import { useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/common/Button";
import { Icon } from "@/components/common/Icon";
import { Input } from "@/components/common/Input";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { useTheme } from "@/hooks/useTheme";
import "./LoginPage.css";

export function LoginPage() {
  const { t, toggleLanguage, language } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? "/";

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const success = await login(apiKey);
    setSubmitting(false);
    if (success) {
      navigate(from, { replace: true });
    } else {
      setError(t("auth.error"));
    }
  };

  return (
    <div className="login">
      <div className="login__toolbar">
        <button type="button" className="login__chip" onClick={toggleLanguage}>
          <Icon name="globe" size={16} />
          {language.toUpperCase()}
        </button>
        <button type="button" className="login__chip" onClick={toggleTheme}>
          <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
        </button>
      </div>

      <form className="login__card" onSubmit={handleSubmit}>
        <span className="login__logo">
          <Icon name="attribution" size={26} />
        </span>
        <h1 className="login__title">{t("auth.welcome")}</h1>
        <p className="login__subtitle">{t("auth.subtitle")}</p>

        <div className="login__fields">
          <Input
            id="apiKey"
            type="password"
            label={t("auth.apiKey")}
            placeholder="dev-key-123"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            error={error}
            required
          />
        </div>

        <Button type="submit" fullWidth disabled={submitting}>
          {t("auth.signin")}
        </Button>

        <p className="login__hint">{t("auth.demo")}</p>
      </form>
    </div>
  );
}
