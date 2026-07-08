import type { ReactNode } from "react";
import "./Card.css";

interface CardProps {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  padded?: boolean;
  className?: string;
  children: ReactNode;
}

export function Card({
  title,
  subtitle,
  action,
  padded = true,
  className = "",
  children,
}: CardProps) {
  const hasHeader = Boolean(title || subtitle || action);
  return (
    <section className={`card ${className}`.trim()}>
      {hasHeader ? (
        <header className="card__header">
          <div>
            {title ? <h3 className="card__title">{title}</h3> : null}
            {subtitle ? <p className="card__subtitle">{subtitle}</p> : null}
          </div>
          {action ? <div className="card__action">{action}</div> : null}
        </header>
      ) : null}
      <div className={padded ? "card__body" : "card__body card__body--flush"}>
        {children}
      </div>
    </section>
  );
}
