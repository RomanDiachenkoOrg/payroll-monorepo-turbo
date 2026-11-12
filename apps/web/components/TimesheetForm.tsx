"use client";

import { addDays, parseIsoDate, toIsoDate, weekStart } from "@payroll/calc";
import { Alert, Button, Field } from "@payroll/ui";
import { useState, type FormEvent } from "react";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface TimesheetFormValues {
  weekStart: string;
  hours: number[];
  notes: string;
}

export function TimesheetForm({
  initial,
  lockWeek,
  busy,
  serverError,
  serverFieldErrors,
  onSave,
  onCancel,
}: {
  initial?: Partial<TimesheetFormValues>;
  lockWeek?: boolean;
  busy?: boolean;
  serverError?: string | null;
  serverFieldErrors?: Record<string, string>;
  onSave: (v: TimesheetFormValues, submit: boolean) => void;
  onCancel: () => void;
}) {
  const [week, setWeek] = useState(initial?.weekStart ?? toIsoDate(weekStart(new Date())));
  const [hours, setHours] = useState<string[]>((initial?.hours ?? [8, 8, 8, 8, 8, 0, 0]).map(String));
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  let monday: Date | null = null;
  try {
    monday = parseIsoDate(week);
  } catch {
    monday = null;
  }
  const total = hours.reduce((a, h) => a + (Number(h) || 0), 0);

  const handle = (submit: boolean) => (e?: FormEvent) => {
    e?.preventDefault();
    const v: Record<string, string> = {};
    if (!monday) v.weekStart = "Pick a date";
    else if (monday.getUTCDay() !== 1) v.weekStart = "The week must start on a Monday";
    hours.forEach((h, i) => {
      const n = Number(h);
      if (h === "" || Number.isNaN(n) || n < 0 || n > 24) v[`h${i}`] = "0-24";
    });
    if (submit && total <= 0) v.total = "Enter at least one hour before submitting";
    setErrors(v);
    if (Object.keys(v).length) return;
    onSave({ weekStart: week, hours: hours.map(Number), notes }, submit);
  };

  const fieldErrors = { ...serverFieldErrors, ...errors };

  return (
    <form onSubmit={handle(false)} noValidate aria-label="Weekly timesheet">
      {serverError ? <Alert tone="danger">{serverError}</Alert> : null}
      <Field label="Week starting (Monday)" error={fieldErrors.weekStart} required>
        <input id="weekStart" type="date" value={week} disabled={lockWeek} onChange={(e) => setWeek(e.target.value)} />
      </Field>
      <div className="hours-grid">
        {DAYS.map((d, i) => (
          <Field key={d} label={`${d}${monday ? " " + toIsoDate(addDays(monday, i)).slice(5) : ""}`} error={fieldErrors[`h${i}`]}>
            <input
              id={`hours-${i}`}
              type="number"
              min={0}
              max={24}
              step={0.5}
              value={hours[i]}
              onChange={(e) => setHours((hs) => hs.map((x, j) => (j === i ? e.target.value : x)))}
            />
          </Field>
        ))}
      </div>
      <p>
        Total: <strong>{total} h</strong>
        {total > 40 ? <span className="muted"> ({total - 40} h overtime)</span> : null}
      </p>
      {fieldErrors.total || fieldErrors.hours ? <Alert tone="danger">{fieldErrors.total ?? fieldErrors.hours}</Alert> : null}
      <Field label="Notes">
        <textarea id="notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <div className="actions">
        <Button type="submit" variant="secondary" loading={busy}>
          Save draft
        </Button>
        <Button onClick={() => handle(true)()} loading={busy}>
          Save and submit
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
