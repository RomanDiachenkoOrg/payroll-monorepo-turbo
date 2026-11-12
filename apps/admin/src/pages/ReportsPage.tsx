import { monthPeriod } from "@payroll/calc";
import { Alert, Button, Card, Field, money, Spinner } from "@payroll/ui";
import { useState } from "react";
import { download, errorMessage } from "../api/client";
import { useDepartmentCost } from "../api/queries";
import { PageHeader } from "../components/PageHeader";

function defaultRange() {
  const now = new Date();
  const from = monthPeriod(now.getUTCFullYear(), now.getUTCMonth() - 1).start;
  const to = monthPeriod(now.getUTCFullYear(), now.getUTCMonth()).end;
  return { from, to };
}

export function ReportsPage() {
  const initial = defaultRange();
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [applied, setApplied] = useState(initial);
  const valid = !!applied.from && !!applied.to && applied.from <= applied.to;
  const { data, isLoading, error } = useDepartmentCost(applied.from, applied.to, valid);
  const [exportError, setExportError] = useState<string | null>(null);

  const totals = (data ?? []).reduce(
    (a, r) => ({ employees: a.employees + r.employees, gross: a.gross + r.gross, tax: a.tax + r.tax, net: a.net + r.net }),
    { employees: 0, gross: 0, tax: 0, net: 0 },
  );

  return (
    <>
      <PageHeader title="Reports" subtitle="Payroll cost by department (approved and paid pay runs)" />
      <Card>
        <form
          className="pr-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setApplied({ from, to });
          }}
        >
          <Field label="From">
            <input id="report-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="To">
            <input id="report-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="pr-field">
            <Button type="submit">Run report</Button>
          </div>
          <div className="pr-field">
            <Button
              variant="secondary"
              disabled={!valid || !data?.length}
              onClick={() =>
                download(`/reports/department-cost.csv?from=${applied.from}&to=${applied.to}`, "payroll-cost.csv").catch((e) => setExportError(errorMessage(e)))
              }
            >
              Export CSV
            </Button>
          </div>
        </form>
        {!valid ? <Alert tone="warning">The start date must be before the end date.</Alert> : null}
        {exportError ? <Alert tone="danger">{exportError}</Alert> : null}
        {error ? <Alert tone="danger">{errorMessage(error)}</Alert> : null}
        {isLoading ? <Spinner /> : null}
        {data ? (
          <table className="pr-table">
            <thead>
              <tr>
                <th>Department</th>
                <th className="num">Employees</th>
                <th className="num">Gross</th>
                <th className="num">Income tax</th>
                <th className="num">Social</th>
                <th className="num">Pension</th>
                <th className="num">Other</th>
                <th className="num">Net</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr>
                  <td colSpan={8} className="center muted">
                    No approved or paid payroll in this period
                  </td>
                </tr>
              ) : null}
              {data.map((r) => (
                <tr key={r.departmentId}>
                  <td>{r.department}</td>
                  <td className="num">{r.employees}</td>
                  <td className="num">{money(r.gross)}</td>
                  <td className="num">{money(r.tax)}</td>
                  <td className="num">{money(r.social)}</td>
                  <td className="num">{money(r.pension)}</td>
                  <td className="num">{money(r.other)}</td>
                  <td className="num">{money(r.net)}</td>
                </tr>
              ))}
            </tbody>
            {data.length ? (
              <tfoot>
                <tr>
                  <th>Total</th>
                  <th className="num">{totals.employees}</th>
                  <th className="num">{money(totals.gross)}</th>
                  <th className="num">{money(totals.tax)}</th>
                  <th colSpan={3} />
                  <th className="num">{money(totals.net)}</th>
                </tr>
              </tfoot>
            ) : null}
          </table>
        ) : null}
      </Card>
    </>
  );
}
