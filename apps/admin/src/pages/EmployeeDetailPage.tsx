import { Alert, Button, Card, Field, Modal, money, shortDate, Spinner, StatusBadge } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError, errorMessage } from "../api/client";
import { useEmployee } from "../api/queries";
import { useAuth } from "../auth/AuthContext";
import { EmployeeFormModal } from "../components/EmployeeFormModal";
import { PageHeader } from "../components/PageHeader";

export function EmployeeDetailPage() {
  const id = Number(useParams().id);
  const { hasRole } = useAuth();
  const { data: e, isLoading, error } = useEmployee(id);
  const [editing, setEditing] = useState(false);
  const [raising, setRaising] = useState(false);

  if (isLoading) return <Spinner />;
  if (error || !e) return <Alert tone="danger">{errorMessage(error)}</Alert>;

  return (
    <>
      <PageHeader
        title={e.fullName}
        subtitle={
          <>
            {e.title} · {e.departmentName} · <StatusBadge status={e.status} />
          </>
        }
        actions={
          hasRole("ADMIN") ? (
            <>
              <Button variant="secondary" onClick={() => setRaising(true)}>
                Add raise
              </Button>
              <Button onClick={() => setEditing(true)}>Edit</Button>
            </>
          ) : null
        }
      />
      <Card title="Profile">
        <dl className="dl">
          <dt>Email</dt>
          <dd>{e.email}</dd>
          <dt>Phone</dt>
          <dd>{e.phone ?? "-"}</dd>
          <dt>Hire date</dt>
          <dd>{shortDate(e.hireDate)}</dd>
          <dt>Pay</dt>
          <dd>{e.payType === "SALARIED" ? `${money(e.annualSalary)} per year` : `${money(e.hourlyRate)} per hour`}</dd>
          <dt>Pension plan</dt>
          <dd>{e.pensionOptIn ? "Enrolled" : "Not enrolled"}</dd>
          <dt>Health insurance</dt>
          <dd>{money(e.healthInsurance)} / month</dd>
        </dl>
      </Card>
      <Card title="Salary history">
        <table className="pr-table">
          <thead>
            <tr>
              <th>Effective</th>
              <th className="num">Amount</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {e.salaryHistory.map((s) => (
              <tr key={s.id}>
                <td>{shortDate(s.effectiveDate)}</td>
                <td className="num">{s.annualSalary ? `${money(s.annualSalary)}/yr` : `${money(s.hourlyRate)}/h`}</td>
                <td>{s.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Payslips">
        {e.payslips.length === 0 ? (
          <p className="muted">No payslips yet.</p>
        ) : (
          <table className="pr-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Pay run</th>
                <th className="num">Gross</th>
                <th className="num">Net</th>
              </tr>
            </thead>
            <tbody>
              {e.payslips.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/payslips/${p.id}`}>
                      {shortDate(p.periodStart)} - {shortDate(p.periodEnd)}
                    </Link>
                  </td>
                  <td>
                    <StatusBadge status={p.payRunStatus} />
                  </td>
                  <td className="num">{money(p.gross)}</td>
                  <td className="num">{money(p.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {editing ? <EmployeeFormModal employee={e} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} /> : null}
      {raising ? <RaiseModal employeeId={e.id} hourly={e.payType === "HOURLY"} onClose={() => setRaising(false)} /> : null}
    </>
  );
}

function RaiseModal({ employeeId, hourly, onClose }: { employeeId: number; hourly: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("Annual review");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: () =>
      api.post(`/employees/${employeeId}/salary-history`, {
        effectiveDate,
        reason,
        annualSalary: hourly ? null : Number(amount),
        hourlyRate: hourly ? Number(amount) : null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      onClose();
    },
    onError: (err) => err instanceof ApiError && setErrors(err.fieldErrors),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!(Number(amount) > 0)) v[hourly ? "hourlyRate" : "annualSalary"] = "Amount must be greater than 0";
    if (!reason.trim()) v.reason = "Reason is required";
    setErrors(v);
    if (!Object.keys(v).length) save.mutate();
  };

  return (
    <Modal
      open
      title="Add salary change"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="raise-form" loading={save.isPending}>
            Save
          </Button>
        </>
      }
    >
      <form id="raise-form" onSubmit={onSubmit} noValidate>
        {save.error && !Object.keys(errors).length ? <Alert tone="danger">{errorMessage(save.error)}</Alert> : null}
        <Field label={hourly ? "New hourly rate" : "New annual salary"} error={errors.annualSalary ?? errors.hourlyRate} required>
          <input name="amount" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Effective date" error={errors.effectiveDate} required>
          <input name="effectiveDate" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
        </Field>
        <Field label="Reason" error={errors.reason} required>
          <input name="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
