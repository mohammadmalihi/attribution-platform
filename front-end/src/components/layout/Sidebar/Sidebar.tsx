import { NavLink } from "react-router-dom";
import { Icon } from "@/components/common/Icon";
import { useI18n } from "@/hooks/useI18n";
import { navSections } from "@/config/navigation";
import "./Sidebar.css";

interface SidebarProps {
  open: boolean;
  onNavigate: () => void;
}

export function Sidebar({ open, onNavigate }: SidebarProps) {
  const { t } = useI18n();

  return (
    <aside className={`sidebar ${open ? "sidebar--open" : ""}`.trim()}>
      <div className="sidebar__brand">
        <span className="sidebar__logo">
          <Icon name="attribution" size={20} />
        </span>
        <span className="sidebar__brand-text">{t("app.title")}</span>
      </div>

      <nav className="sidebar__nav">
        {navSections.map((section) => (
          <div key={section.titleKey} className="sidebar__section">
            <p className="sidebar__section-title">{t(section.titleKey)}</p>
            <ul>
              {section.links.map((link) => (
                <li key={link.key}>
                  <NavLink
                    to={link.path}
                    end={link.path === "/"}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `sidebar__link ${isActive ? "sidebar__link--active" : ""}`.trim()
                    }
                  >
                    <Icon name={link.icon} size={18} />
                    <span>{t(link.labelKey)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
