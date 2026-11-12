import { addDays, parseIsoDate, toIsoDate, weekStart } from "@payroll/calc";
import type { TimesheetDto } from "@payroll/types";
import { Alert, Button, Card, Field, Modal, shortDate, Spinner, StatusBadge } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { api, ApiError, errorMessage } from "../api/client";
import { useEmployeeOptions, useTimesheets } from "../api/queries";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/PageHeader";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function TimesheetsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const { user, hasRole } = useAuth();
  const { data, isLoading, error } = useTimesheets(status || undefined);
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState<TimesheetDto | null>(null);
  const [viewing, setViewing] = useState<TimesheetDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["timesheets"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const approve = useMutation({
    mutationFn: (t: TimesheetDto) => api.post<TimesheetDto>(`/timesheets/${t.id}/approve`),
    onSuccess: (t) => {
      setMessage({ tone: "success", text: `Approved timesheet of ${t.employeeName} for the week of ${shortDate(t.weekStart)}.` });
      refresh();
    },
    onError: (err) => setMessage({ tone: "danger", text: errorMessage(err) }),
  });

  const canDecide = (t: TimesheetDto) =>
    t.status === "SUBMITTED" && (hasRole("ADMIN") || (hasRole("MANAGER") && t.departmentId === user?.departmentId && t.employeeId !== user?.employeeId));

  return (
    <>
      <PageHeader
        title="Timesheets"
        subtitle="Weekly hours of hourly staff"
        actions={hasRole("ADMIN") ? <Button onClick={() => setCreating(true)}>New timesheet</Button> : null}
      />
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <Card>
        <div className="pr-toolbar">
          <div className="pr-field">
            <label htmlFor="ts-status" className="pr-field__label">
              Status
            </label>
            <select id="ts-status" value={status} onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}>
              <option value="">All</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
        </div>
        {isLoading ? <Spinner /> : null}
        {error ? <Alert tone="danger">{errorMessage(error)}</Alert> : null}
        {data ? (
          <table className="pr-table">
            <thead>
              <tr>
                <th>Week of</th>
                <th>Employee</th>
                <th>Department</th>
                <th className="num">Hours</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={6} className="center muted">
                    No timesheets
                  </td>
                </tr>
              ) : null}
              {data.map((t) => (
                <tr key={t.id}>
                  <td>{shortDate(t.weekStart)}</td>
                  <td>{t.employeeName}</td>
                  <td>{t.departmentName}</td>
                  <td className="num">{t.totalHours}</td>
                  <td>
                    <StatusBadge status={t.status} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <Button size="sm" variant="ghost" onClick={() => setViewing(t)}>
                        View
                      </Button>
                      {canDecide(t) ? (
                        <>
                          <Button size="sm" onClick={() => approve.mutate(t)} disabled={approve.isPending}>
                            Approve
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => setRejecting(t)}>
                            Reject
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </Card>
      {viewing ? <TimesheetViewModal timesheet={viewing} onClose={() => setViewing(null)} /> : null}
      {rejecting ? (
        <RejectModal
          timesheet={rejecting}
          onClose={() => setRejecting(null)}
          onDone={() => {
            setMessage({ tone: "success", text: `Rejected timesheet of ${rejecting.employeeName}.` });
            setRejecting(null);
            refresh();
          }}
        />
      ) : null}
      {creating ? (
        <CreateTimesheetModal
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            setMessage({ tone: "success", text: "Timesheet created." });
            refresh();
          }}
        />
      ) : null}
    </>
  );
}

function TimesheetViewModal({ timesheet: t, onClose }: { timesheet: TimesheetDto; onClose: () => void }) {
  const start = parseIsoDate(t.weekStart);
  return (
    <Modal open title={`${t.employeeName} - week of ${shortDate(t.weekStart)}`} onClose={onClose}>
      <table className="pr-table">
        <thead>
          <tr>
            {DAYS.map((d, i) => (
              <th key={d} className="num">
                {d} {toIsoDate(addDays(start, i)).slice(8)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {t.hours.map((h, i) => (
              <td key={i} className="num">
                {h}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <p>
        Total: <strong>{t.totalHours} h</strong> · <StatusBadge status={t.status} />
      </p>
      {t.notes ? <p>Notes: {t.notes}</p> : null}
      {t.rejectReason ? <Alert tone="warning">Rejected: {t.rejectReason}</Alert> : null}
      {t.decidedBy ? <p className="muted">Decided by {t.decidedBy}</p> : null}
    </Modal>
  );
}

function RejectModal({ timesheet, onClose, onDone }: { timesheet: TimesheetDto; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const reject = useMutation({
    mutationFn: () => api.post(`/timesheets/${timesheet.id}/reject`, { reason }),
    onSuccess: onDone,
    onError: (err) => setError(err instanceof ApiError ? (err.fieldErrors.reason ?? err.message) : errorMessage(err)),
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError("Please give a reason (at least 3 characters)");
      return;
    }
    reject.mutate();
  };
  return (
    <Modal
      open
      title={`Reject timesheet of ${timesheet.employeeName}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form="reject-form" loading={reject.isPending}>
            Reject
          </Button>
        </>
      }
    >
      <form id="reject-form" onSubmit={onSubmit} noValidate>
        <Field label="Reason" error={error} required>
          <textarea name="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}

function CreateTimesheetModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { data: employees } = useEmployeeOptions();
  const [employeeId, setEmployeeId] = useState("");
  const [week, setWeek] = useState(toIsoDate(weekStart(new Date())));
  const [hours, setHours] = useState<string[]>(["8", "8", "8", "8", "8", "0", "0"]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useMutation({
    mutationFn: () => api.post("/timesheets", { employeeId: Number(employeeId), weekStart: week, hours: hours.map(Number) }),
    onSuccess: onDone,
    onError: (err) => setErrors(err instanceof ApiError ? { _: err.message, ...err.fieldErrors } : { _: errorMessage(err) }),
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!employeeId) v.employeeId = "Select an employee";
    if (hours.some((h) => h === "" || Number(h) < 0 || Number(h) > 24)) v.hours = "Hours per day must be between 0 and 24";
    setErrors(v);
    if (!Object.keys(v).length) create.mutate();
  };
  return (
    <Modal
      open
      width={640}
      title="New timesheet"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="ts-form" loading={create.isPending}>
            Create
          </Button>
        </>
      }
    >
      <form id="ts-form" onSubmit={onSubmit} noValidate>
        {errors._ ? <Alert tone="danger">{errors._}</Alert> : null}
        <Field label="Employee" error={errors.employeeId} required>
          <select name="employeeId" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <option value="">Select...</option>
            {employees?.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Week starting (Monday)" error={errors.weekStart} required>
          <input name="weekStart" type="date" value={week} onChange={(e) => setWeek(e.target.value)} />
        </Field>
        <div className="hours-grid">
          {DAYS.map((d, i) => (
            <Field key={d} label={d}>
              <input
                name={`hours-${i}`}
                type="number"
                min="0"
                max="24"
                step="0.5"
                value={hours[i]}
                onChange={(e) => setHours((h) => h.map((x, j) => (j === i ? e.target.value : x)))}
              />
            </Field>
          ))}
        </div>
        {errors.hours ? <div className="pr-field__error">{errors.hours}</div> : null}
      </form>
    </Modal>
  );
}
