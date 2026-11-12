import { Alert, Card, money, shortDate, Spinner, StatCard, StatusBadge } from "@payroll/ui";
import { Link } from "react-router-dom";
import { errorMessage } from "../api/client";
import { useDashboard } from "../api/queries";
import { BarChart } from "../components/BarChart";
import { PageHeader } from "../components/PageHeader";

export function DashboardPage() {
  const { data, isLoading, error } = useDashboard();
  if (isLoading) return <Spinner />;
  if (error || !data) return <Alert tone="danger">{errorMessage(error)}</Alert>;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Overview of the current payroll cycle" />
      <div className="pr-grid">
        <StatCard label="Active employees" value={data.activeHeadcount} hint={`${data.headcount} on record`} />
        <StatCard label="Last payroll (gross)" value={data.lastPayroll ? money(data.lastPayroll.totalGross) : "-"} hint={data.lastPayroll?.period} />
        <StatCard
          label="Pending timesheets"
          value={<Link to="/timesheets?status=SUBMITTED">{data.pendingTimesheets}</Link>}
          hint="Waiting for approval"
        />
        <StatCard label="Next pay date" value={shortDate(data.nextPayDate)} />
      </div>
      <div className="pr-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Card title="Last payroll by department">
          {data.costByDepartment.length ? (
            <BarChart label="Gross pay by department" data={data.costByDepartment.map((d) => ({ label: d.department, value: d.gross }))} />
          ) : (
            <p className="muted">No paid payroll yet.</p>
          )}
        </Card>
        <Card title="Recent pay runs" actions={<Link to="/payruns">All pay runs</Link>}>
          <table className="pr-table">
            <thead>
              <tr>
                <th>Period</th>
                <th>Status</th>
                <th className="num">Net</th>
              </tr>
            </thead>
            <tbody>
              {data.recentPayRuns.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link to={`/payruns/${r.id}`}>
                      {shortDate(r.periodStart)} - {shortDate(r.periodEnd)}
                    </Link>
                  </td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="num">{money(r.totalNet)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}
