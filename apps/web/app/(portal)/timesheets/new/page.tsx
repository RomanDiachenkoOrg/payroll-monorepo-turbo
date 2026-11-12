"use client";

import type { TimesheetDto } from "@payroll/types";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TimesheetForm } from "@/components/TimesheetForm";
import { apiFetch, ApiError, messageOf } from "@/lib/api";

export default function NewTimesheetPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  return (
    <>
      <h1>New timesheet</h1>
      <TimesheetForm
        busy={busy}
        serverError={error}
        serverFieldErrors={fieldErrors}
        onCancel={() => router.push("/timesheets")}
        onSave={async (v, submit) => {
          setBusy(true);
          setError(null);
          try {
            const t = await apiFetch<TimesheetDto>("/timesheets", { method: "POST", body: { weekStart: v.weekStart, hours: v.hours, notes: v.notes || null } });
            if (submit) await apiFetch(`/timesheets/${t.id}/submit`, { method: "POST", body: {} });
            router.push("/timesheets");
          } catch (e) {
            setError(messageOf(e));
            if (e instanceof ApiError) setFieldErrors(e.fieldErrors);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}
