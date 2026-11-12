"use client";

import type { PayslipDto } from "@payroll/types";
import { Alert, Button, Card, money, shortDate, Spinner } from "@payroll/ui";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { downloadFile, messageOf } from "@/lib/api";
import { useApi } from "@/lib/useApi";

export default function PayslipDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: p, error, loading } = useApi<PayslipDto>(`/payslips/${id}`);
  const [exportError, setExportError] = useState<string | null>(null);

  if (loading) return <Spinner />;
  if (error || !p) return <Alert tone="danger">{error ?? "Payslip not found"}</Alert>;

  const rows: [string, number, boolean?][] = [
    ["Gross pay", p.gross],
    ["Income tax", -p.tax],
    ["Social contribution", -p.social],
    ["Pension", -p.pension],
    ["Other deductions (health insurance)", -p.other],
  ];

  return (
    <>
      <p className="no-print">
        <Link href="/payslips">&larr; All payslips</Link>
      </p>
      <h1>
        Payslip {shortDate(p.periodStart)} - {shortDate(p.periodEnd)}
      </h1>
      <div className="actions no-print" style={{ marginBottom: 16 }}>
        <Button variant="secondary" onClick={() => window.print()}>
          Print
        </Button>
        <Button
          variant="secondary"
          onClick={() => downloadFile(`/payslips/${p.id}/csv`, `payslip-${p.id}.csv`).catch((e) => setExportError(messageOf(e)))}
        >
          Download CSV
        </Button>
      </div>
      {exportError ? <Alert tone="danger">{exportError}</Alert> : null}
      <Card className="payslip">
        <p className="print-only">Acme Inc. - Payslip</p>
        <dl className="dl">
          <dt>Employee</dt>
          <dd>{p.employeeName}</dd>
          <dt>Department</dt>
          <dd>{p.departmentName}</dd>
          <dt>Pay date</dt>
          <dd>{shortDate(p.payDate)}</dd>
          {p.payType === "HOURLY" ? (
            <>
              <dt>Hours</dt>
              <dd>
                {p.regularHours} regular, {p.overtimeHours} overtime
              </dd>
            </>
          ) : null}
        </dl>
        <table className="pr-table" style={{ marginTop: 16 }}>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label}>
                <td>{label}</td>
                <td className="num">{money(value)}</td>
              </tr>
            ))}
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
