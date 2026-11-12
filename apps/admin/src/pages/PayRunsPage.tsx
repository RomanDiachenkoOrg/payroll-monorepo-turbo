import { monthPeriod } from "@payroll/calc";
import { Alert, Button, Card, Field, Modal, money, shortDate, Spinner, StatusBadge } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError, errorMessage } from "../api/client";
import { keys, usePayRuns } from "../api/queries";
import { useAuth } from "../auth/AuthContext";
import { PageHeader } from "../components/PageHeader";
import type { PayRunDto } from "@payroll/types";

export function PayRunsPage() {
  const { data, isLoading, error } = usePayRuns();
  const { hasRole } = useAuth();
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Pay runs"
        subtitle="Monthly payroll: create, calculate, review, approve and pay"
        actions={hasRole("ADMIN") ? <Button onClick={() => setCreating(true)}>New pay run</Button> : null}
      />
      {error ? <Alert tone="danger">{errorMessage(error)}</Alert> : null}
      <Card>
        {isLoading ? (
          <Spinner />
        ) : (
          <table className="pr-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Period</th>
                <th>Pay date</th>
                <th>Status</th>
                <th className="num">Employees</th>
                <th className="num">Gross</th>
                <th className="num">Net</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>
                    <Link to={`/payruns/${r.id}`}>
                      {shortDate(r.periodStart)} - {shortDate(r.periodEnd)}
                    </Link>
                  </td>
                  <td>{shortDate(r.payDate)}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="num">{r.employeeCount}</td>
                  <td className="num">{money(r.totalGross)}</td>
                  <td className="num">{money(r.totalNet)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {creating ? <CreatePayRunModal onClose={() => setCreating(false)} /> : null}
    </>
  );
}

function CreatePayRunModal({ onClose }: { onClose: () => void }) {
  const now = new Date();
  const next = monthPeriod(now.getUTCFullYear(), now.getUTCMonth() + 2);
  const [periodStart, setStart] = useState(next.start);
  const [periodEnd, setEnd] = useState(next.end);
  const [payDate, setPayDate] = useState(next.end);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const create = useMutation({
    mutationFn: () => api.post<PayRunDto>("/payruns", { periodStart, periodEnd, payDate }),
    onSuccess: (run) => {
      queryClient.invalidateQueries({ queryKey: keys.payRuns });
      navigate(`/payruns/${run.id}`);
    },
    onError: (err) => setErrors(err instanceof ApiError ? { _: err.message, ...err.fieldErrors } : { _: errorMessage(err) }),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v: Record<string, string> = {};
    if (!periodStart) v.periodStart = "Required";
    if (!periodEnd) v.periodEnd = "Required";
    else if (periodEnd < periodStart) v.periodEnd = "Period end must be after start";
    if (!payDate) v.payDate = "Required";
    setErrors(v);
    if (!Object.keys(v).length) create.mutate();
  };

  return (
    <Modal
      open
      title="New pay run"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="payrun-form" loading={create.isPending}>
            Create
          </Button>
        </>
      }
    >
      <form id="payrun-form" onSubmit={onSubmit} noValidate>
        {errors._ ? <Alert tone="danger">{errors._}</Alert> : null}
        <Field label="Period start" error={errors.periodStart} required>
          <input name="periodStart" type="date" value={periodStart} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Period end" error={errors.periodEnd} required>
          <input name="periodEnd" type="date" value={periodEnd} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <Field label="Pay date" error={errors.payDate} required>
          <input name="payDate" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
