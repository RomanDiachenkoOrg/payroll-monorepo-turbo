import { Alert, Button, Card, ConfirmDialog, money, shortDate, Spinner, StatCard, StatusBadge } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, getCoreRowModel, getSortedRowModel, useReactTable, type SortingState } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { PayslipDto } from "@payroll/types";
import { api, errorMessage } from "../api/client";
import { keys, usePayRun } from "../api/queries";
import { useAuth } from "../auth/AuthContext";
import { DataTable } from "../components/DataTable";
import { PageHeader } from "../components/PageHeader";

type Action = "calculate" | "approve" | "pay" | "delete";

const col = createColumnHelper<PayslipDto>();
const num = { meta: { numeric: true } };

const CONFIRM: Record<Action, { title: string; text: string; label: string }> = {
  calculate: { title: "Calculate pay run", text: "Calculate payslips for all active employees? Existing lines will be replaced.", label: "Calculate" },
  approve: { title: "Approve pay run", text: "Approve this pay run? Employees will be able to see their payslips.", label: "Approve" },
  pay: { title: "Mark as paid", text: "Mark this pay run as paid? It will be locked and can no longer be changed.", label: "Mark paid" },
  delete: { title: "Delete pay run", text: "Delete this pay run and all its lines?", label: "Delete" },
};

export function PayRunDetailPage() {
  const id = Number(useParams().id);
  const { data: run, isLoading, error } = usePayRun(id);
  const { hasRole } = useAuth();
  const isAdmin = hasRole("ADMIN");
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [pending, setPending] = useState<Action | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  const action = useMutation({
    mutationFn: (a: Action) => (a === "delete" ? api.del(`/payruns/${id}`) : api.post(`/payruns/${id}/${a}`)),
    onSuccess: (_d, a) => {
      queryClient.invalidateQueries({ queryKey: keys.payRuns });
      queryClient.invalidateQueries({ queryKey: keys.payRun(id) });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setPending(null);
      if (a === "delete") navigate("/payruns");
    },
    onError: () => setPending(null),
  });

  const columns = useMemo(
    () => [
      col.accessor("employeeName", { header: "Employee", cell: (c) => <Link to={`/payslips/${c.row.original.id}`}>{c.getValue()}</Link> }),
      col.accessor("departmentName", { header: "Department" }),
      col.accessor("payType", { header: "Type", cell: (c) => (c.getValue() === "HOURLY" ? "Hourly" : "Salaried") }),
      col.accessor("overtimeHours", { header: "OT h", ...num }),
      col.accessor("gross", { header: "Gross", cell: (c) => money(c.getValue()), ...num }),
      col.accessor("tax", { header: "Tax", cell: (c) => money(c.getValue()), ...num }),
      col.accessor("social", { header: "Social", cell: (c) => money(c.getValue()), ...num }),
      col.accessor("pension", { header: "Pension", cell: (c) => money(c.getValue()), ...num }),
      col.accessor("other", { header: "Other", cell: (c) => money(c.getValue()), ...num }),
      col.accessor("net", { header: "Net", cell: (c) => <strong>{money(c.getValue())}</strong>, ...num }),
    ],
    [],
  );

  const table = useReactTable({
    data: run?.lines ?? [],
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (isLoading) return <Spinner />;
  if (error || !run) return <Alert tone="danger">{errorMessage(error)}</Alert>;

  const totalTax = run.lines.reduce((a, l) => a + l.tax, 0);

  return (
    <>
      <PageHeader
        title={`Pay run #${run.id}`}
        subtitle={
          <>
            {shortDate(run.periodStart)} - {shortDate(run.periodEnd)} · pay date {shortDate(run.payDate)} · <StatusBadge status={run.status} />
          </>
        }
        actions={
          isAdmin ? (
            <>
              {(run.status === "DRAFT" || run.status === "CALCULATED") && (
                <Button variant="secondary" onClick={() => setPending("delete")}>
                  Delete
                </Button>
              )}
              {(run.status === "DRAFT" || run.status === "CALCULATED") && (
                <Button variant="secondary" onClick={() => setPending("calculate")}>
                  {run.status === "DRAFT" ? "Calculate" : "Recalculate"}
                </Button>
              )}
              {run.status === "CALCULATED" && <Button onClick={() => setPending("approve")}>Approve</Button>}
              {run.status === "APPROVED" && <Button onClick={() => setPending("pay")}>Mark paid</Button>}
            </>
          ) : null
        }
      />
      {action.error ? <Alert tone="danger">{errorMessage(action.error)}</Alert> : null}
      {run.status === "PAID" ? <Alert tone="info">This pay run was paid on {shortDate(run.paidAt)} and is locked.</Alert> : null}
      <div className="pr-grid">
        <StatCard label="Employees" value={run.lines.length} />
        <StatCard label="Gross" value={money(run.totalGross)} />
        <StatCard label="Income tax" value={money(totalTax)} />
        <StatCard label="Net" value={money(run.totalNet)} />
      </div>
      <Card title="Lines">
        {run.lines.length === 0 ? <p className="muted">Not calculated yet.</p> : <DataTable table={table} />}
      </Card>
      <ConfirmDialog
        open={!!pending}
        title={pending ? CONFIRM[pending].title : ""}
        message={pending ? CONFIRM[pending].text : ""}
        confirmLabel={pending ? CONFIRM[pending].label : ""}
        danger={pending === "delete"}
        busy={action.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && action.mutate(pending)}
      />
    </>
  );
}
