import { money } from "@payroll/ui";

export function BarChart({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="barchart" aria-label={label}>
      {data.map((d) => (
        <div className="barchart__row" key={d.label}>
          <span className="barchart__label">{d.label}</span>
          <span className="barchart__track">
            <span className="barchart__bar" style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <span className="barchart__value">{money(d.value)}</span>
        </div>
      ))}
    </figure>
  );
}
