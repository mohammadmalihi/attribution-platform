import { Icon } from "@/components/common/Icon";
import { Input } from "@/components/common/Input";
import { useAuth } from "@/hooks/useAuth";
import { useI18n } from "@/hooks/useI18n";
import { useTheme } from "@/hooks/useTheme";
import "./Topbar.css";

interface TopbarProps {
  onToggleSidebar: () => void;
}

export function Topbar({ onToggleSidebar }: TopbarProps) {
  const { t, language, toggleLanguage } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  return (
    <header className="topbar">
      <div className="topbar__left">
        <button
          type="button"
          className="topbar__icon-btn topbar__menu"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation"
        >
          <Icon name="menu" />
        </button>
        <div className="topbar__search">
          <Input
            leading={<Icon name="search" size={16} />}
            placeholder={t("topbar.search")}
            aria-label={t("topbar.search")}
          />
        </div>
      </div>

      <div className="topbar__actions">
        <button
          type="button"
          className="topbar__icon-btn"
          onClick={toggleLanguage}
          title={t("topbar.language")}
          aria-label={t("topbar.language")}
        >
          <Icon name="globe" />
          <span className="topbar__lang">{language.toUpperCase()}</span>
        </button>

        <button
          type="button"
          className="topbar__icon-btn"
          onClick={toggleTheme}
          title={t("topbar.theme")}
          aria-label={t("topbar.theme")}
        >
          <Icon name={theme === "dark" ? "sun" : "moon"} />
        </button>

        <div className="topbar__user">
          <div className="topbar__avatar">{user?.name.charAt(0) ?? "?"}</div>
          <div className="topbar__user-meta">
            <span className="topbar__user-name">{user?.name}</span>
            <span className="topbar__user-role">{user?.role}</span>
          </div>
        </div>

        <button
          type="button"
          className="topbar__icon-btn"
          onClick={logout}
          title={t("topbar.logout")}
          aria-label={t("topbar.logout")}
        >
          <Icon name="logout" />
        </button>
      </div>
    </header>
  );
}
