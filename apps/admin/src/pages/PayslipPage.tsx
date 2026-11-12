import { Alert, Button, Card, money, shortDate, Spinner, StatusBadge } from "@payroll/ui";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { download, errorMessage } from "../api/client";
import { usePayslip } from "../api/queries";
import { PageHeader } from "../components/PageHeader";

export function PayslipPage() {
  const id = Number(useParams().id);
  const { data: p, isLoading, error } = usePayslip(id);
  const [exportError, setExportError] = useState<string | null>(null);

  if (isLoading) return <Spinner />;
  if (error || !p) return <Alert tone="danger">{errorMessage(error)}</Alert>;

  const exportCsv = () => download(`/payslips/${p.id}/csv`, `payslip-${p.id}.csv`).catch((e) => setExportError(errorMessage(e)));

  return (
    <>
      <PageHeader
        title={`Payslip - ${p.employeeName}`}
        subtitle={
          <>
            {shortDate(p.periodStart)} - {shortDate(p.periodEnd)} · <StatusBadge status={p.payRunStatus} />
          </>
        }
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv}>
              Export CSV
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              Print
            </Button>
          </>
        }
      />
      {exportError ? <Alert tone="danger">{exportError}</Alert> : null}
      <Card className="payslip">
        <dl className="dl">
          <dt>Employee</dt>
          <dd>{p.employeeName}</dd>
          <dt>Department</dt>
          <dd>{p.departmentName}</dd>
          <dt>Pay date</dt>
          <dd>{shortDate(p.payDate)}</dd>
          {p.payType === "HOURLY" ? (
            <>
              <dt>Regular hours</dt>
              <dd>{p.regularHours}</dd>
              <dt>Overtime hours</dt>
              <dd>{p.overtimeHours}</dd>
            </>
          ) : null}
        </dl>
        <table className="pr-table" style={{ marginTop: 16 }}>
          <tbody>
            <tr>
              <td>Gross pay</td>
              <td className="num">{money(p.gross)}</td>
            </tr>
            <tr>
              <td>Income tax</td>
              <td className="num">-{money(p.tax)}</td>
            </tr>
            <tr>
              <td>Social contribution (5%)</td>
              <td className="num">-{money(p.social)}</td>
            </tr>
            <tr>
              <td>Pension (3%)</td>
              <td className="num">-{money(p.pension)}</td>
            </tr>
            <tr>
              <td>Other deductions</td>
              <td className="num">-{money(p.other)}</td>
            </tr>
            <tr className="total">
              <td>Net pay</td>
              <td className="num">{money(p.net)}</td>
            </tr>
          </tbody>
        </table>
      </Card>
    </>
  );
}
