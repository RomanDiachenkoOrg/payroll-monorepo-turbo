"use client";

import type { TimesheetDto } from "@payroll/types";
import { Alert, Card, shortDate, Spinner, StatusBadge } from "@payroll/ui";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { TimesheetForm } from "@/components/TimesheetForm";
import { apiFetch, ApiError, messageOf } from "@/lib/api";
import { useApi } from "@/lib/useApi";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function TimesheetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: t, error, loading } = useApi<TimesheetDto>(`/timesheets/${id}`);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (loading) return <Spinner />;
  if (error || !t) return <Alert tone="danger">{error ?? "Timesheet not found"}</Alert>;

  const editable = t.status === "DRAFT" || t.status === "REJECTED";

  return (
    <>
      <p>
        <Link href="/timesheets">&larr; My timesheets</Link>
      </p>
      <h1>
        Week of {shortDate(t.weekStart)} <StatusBadge status={t.status} />
      </h1>
      {t.status === "REJECTED" && t.rejectReason ? (
        <Alert tone="warning">
          Rejected by {t.decidedBy ?? "your manager"}: {t.rejectReason}
        </Alert>
      ) : null}
      {editable ? (
        <TimesheetForm
          lockWeek
          initial={{ weekStart: t.weekStart, hours: t.hours, notes: t.notes ?? "" }}
          busy={busy}
          serverError={saveError}
          serverFieldErrors={fieldErrors}
          onCancel={() => router.push("/timesheets")}
          onSave={async (v, submit) => {
            setBusy(true);
            setSaveError(null);
            try {
              await apiFetch(`/timesheets/${t.id}`, { method: "PUT", body: { hours: v.hours, notes: v.notes || null } });
              if (submit) await apiFetch(`/timesheets/${t.id}/submit`, { method: "POST", body: {} });
              router.push("/timesheets");
            } catch (e) {
              setSaveError(messageOf(e));
              if (e instanceof ApiError) setFieldErrors(e.fieldErrors);
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : (
        <Card>
          <table className="pr-table">
            <thead>
              <tr>
                {DAYS.map((d) => (
                  <th key={d} className="num">
                    {d}
                  </th>
                ))}
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                {t.hours.map((h, i) => (
                  <td key={i} className="num">
                    {h}
                  </td>
                ))}
                <td className="num">
                  <strong>{t.totalHours}</strong>
                </td>
              </tr>
            </tbody>
          </table>
          {t.decidedBy ? <p className="muted">Approved by {t.decidedBy}</p> : null}
        </Card>
      )}
    </>
  );
}
