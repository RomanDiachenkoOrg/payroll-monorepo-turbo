"use client";

import type { PayslipDto } from "@payroll/types";
import { Alert, Card, EmptyState, money, shortDate, Spinner } from "@payroll/ui";
import Link from "next/link";
import { useApi } from "@/lib/useApi";

export default function MyPayslipsPage() {
  const { data, error, loading } = useApi<PayslipDto[]>("/payslips/mine");
  const ytd = (data ?? [])
    .filter((p) => p.payDate.slice(0, 4) === String(new Date().getFullYear()))
    .reduce((a, p) => ({ gross: a.gross + p.gross, net: a.net + p.net }), { gross: 0, net: 0 });

  return (
    <>
      <h1>My payslips</h1>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      {loading ? <Spinner /> : null}
      {data && data.length === 0 ? <EmptyState title="No payslips yet">Payslips appear here once a pay run is approved.</EmptyState> : null}
      {data && data.length > 0 ? (
        <>
          <p className="muted">
            Year to date: gross {money(ytd.gross)}, net {money(ytd.net)}
          </p>
          <Card>
            <table className="pr-table">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Pay date</th>
                  <th className="num">Gross</th>
                  <th className="num">Deductions</th>
                  <th className="num">Net pay</th>
                </tr>
              </thead>
              <tbody>
                {data.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/payslips/${p.id}`}>
                        {shortDate(p.periodStart)} - {shortDate(p.periodEnd)}
                      </Link>
                    </td>
                    <td>{shortDate(p.payDate)}</td>
                    <td className="num">{money(p.gross)}</td>
                    <td className="num">{money(p.gross - p.net)}</td>
                    <td className="num">
                      <strong>{money(p.net)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      ) : null}
    </>
  );
}
