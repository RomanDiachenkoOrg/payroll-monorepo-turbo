"use client";

import type { TimesheetDto } from "@payroll/types";
import { Alert, Button, Card, ConfirmDialog, EmptyState, shortDate, Spinner, StatusBadge } from "@payroll/ui";
import Link from "next/link";
import { useState } from "react";
import { apiFetch, messageOf } from "@/lib/api";
import { useApi } from "@/lib/useApi";

export default function MyTimesheetsPage() {
  const [status, setStatus] = useState("");
  const { data, error, loading, reload } = useApi<TimesheetDto[]>(`/timesheets?mine=true${status ? `&status=${status}` : ""}`);
  const [submitting, setSubmitting] = useState<TimesheetDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const submit = async () => {
    if (!submitting) return;
    setBusy(true);
    try {
      await apiFetch(`/timesheets/${submitting.id}/submit`, { method: "POST", body: {} });
      setMessage({ tone: "success", text: `Timesheet for the week of ${shortDate(submitting.weekStart)} submitted for approval.` });
      reload();
    } catch (e) {
      setMessage({ tone: "danger", text: messageOf(e) });
    } finally {
      setBusy(false);
      setSubmitting(null);
    }
  };

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>My timesheets</h1>
        <Link href="/timesheets/new" className="pr-btn pr-btn--primary">
          New timesheet
        </Link>
      </div>
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <div className="pr-toolbar">
        <div className="pr-field">
          <label htmlFor="status-filter" className="pr-field__label">
            Status
          </label>
          <select id="status-filter" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {loading ? <Spinner /> : null}
      {data && data.length === 0 ? <EmptyState title="No timesheets" /> : null}
      {data && data.length > 0 ? (
        <Card>
          <table className="pr-table">
            <thead>
              <tr>
                <th>Week of</th>
                <th className="num">Hours</th>
                <th>Status</th>
                <th>Comment</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((t) => {
                const editable = t.status === "DRAFT" || t.status === "REJECTED";
                return (
                  <tr key={t.id}>
                    <td>{shortDate(t.weekStart)}</td>
                    <td className="num">{t.totalHours}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="muted">{t.rejectReason ?? t.notes ?? ""}</td>
                    <td>
                      <div className="actions" style={{ justifyContent: "flex-end" }}>
                        <Link href={`/timesheets/${t.id}`} className="pr-btn pr-btn--ghost pr-btn--sm">
                          {editable ? "Edit" : "View"}
                        </Link>
                        {editable ? (
                          <Button size="sm" onClick={() => setSubmitting(t)}>
                            Submit
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : null}
      <ConfirmDialog
        open={!!submitting}
        title="Submit timesheet"
        message={`Submit ${submitting?.totalHours ?? 0} hours for the week of ${shortDate(submitting?.weekStart)}? You cannot change it after submitting.`}
        confirmLabel="Submit"
        busy={busy}
        onCancel={() => setSubmitting(null)}
        onConfirm={submit}
      />
    </>
  );
}
