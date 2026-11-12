import type { ReactNode } from "react";

export function Card({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`pr-card ${className ?? ""}`}>
      {(title || actions) && (
        <header className="pr-card__header">
          {title ? <h2 className="pr-card__title">{title}</h2> : <span />}
          {actions ? <div className="pr-card__actions">{actions}</div> : null}
        </header>
      )}
      <div className="pr-card__body">{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="pr-stat">
      <div className="pr-stat__label">{label}</div>
      <div className="pr-stat__value">{value}</div>
      {hint ? <div className="pr-stat__hint">{hint}</div> : null}
    </div>
  );
}
