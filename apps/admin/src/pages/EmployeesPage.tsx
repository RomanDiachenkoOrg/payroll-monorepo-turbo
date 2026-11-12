import type { EmployeeDto } from "@payroll/types";
import { Alert, Button, Card, ConfirmDialog, money, Pagination, shortDate, StatusBadge } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, getCoreRowModel, useReactTable, type SortingState } from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, errorMessage } from "../api/client";
import { useDepartments, useEmployees } from "../api/queries";
import { useAuth } from "../auth/AuthContext";
import { DataTable } from "../components/DataTable";
import { EmployeeFormModal } from "../components/EmployeeFormModal";
import { PageHeader } from "../components/PageHeader";
import { useDebounce } from "../hooks/useDebounce";

const col = createColumnHelper<EmployeeDto>();
const PAGE_SIZE = 10;

export function EmployeesPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("ADMIN");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [status, setStatus] = useState("ACTIVE");
  const [sorting, setSorting] = useState<SortingState>([{ id: "name", desc: false }]);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<EmployeeDto | "new" | null>(null);
  const [deactivating, setDeactivating] = useState<EmployeeDto | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const q = useDebounce(search);

  const filters = {
    q,
    departmentId,
    status,
    sortBy: sorting[0]?.id ?? "name",
    sortDir: (sorting[0]?.desc ? "desc" : "asc") as "asc" | "desc",
    page,
    pageSize: PAGE_SIZE,
  };
  const { data, isLoading, error } = useEmployees(filters);
  const { data: departments } = useDepartments();

  const deactivate = useMutation({
    mutationFn: (id: number) => api.post(`/employees/${id}/deactivate`),
    onSuccess: () => {
      setNotice(`${deactivating?.fullName} has been deactivated.`);
      setDeactivating(null);
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const columns = useMemo(
    () => [
      col.accessor("fullName", {
        id: "name",
        header: "Name",
        cell: (c) => <Link to={`/employees/${c.row.original.id}`}>{c.getValue()}</Link>,
      }),
      col.accessor("email", { header: "Email" }),
      col.accessor("departmentName", { id: "department", header: "Department" }),
      col.accessor("title", { header: "Title" }),
      col.accessor("hireDate", { header: "Hired", cell: (c) => shortDate(c.getValue()) }),
      col.display({
        id: "pay",
        header: "Pay",
        enableSorting: false,
        meta: { numeric: true },
        cell: (c) =>
          c.row.original.payType === "SALARIED" ? `${money(c.row.original.annualSalary)}/yr` : `${money(c.row.original.hourlyRate)}/h`,
      }),
      col.accessor("status", { header: "Status", cell: (c) => <StatusBadge status={c.getValue()} /> }),
      col.display({
        id: "actions",
        header: "",
        cell: (c) =>
          isAdmin ? (
            <div className="row-actions" onClick={(e) => e.stopPropagation()}>
              <Button size="sm" variant="secondary" onClick={() => setEditing(c.row.original)}>
                Edit
              </Button>
              {c.row.original.status === "ACTIVE" ? (
                <Button size="sm" variant="danger" onClick={() => setDeactivating(c.row.original)}>
                  Deactivate
                </Button>
              ) : null}
            </div>
          ) : null,
      }),
    ],
    [isAdmin],
  );

  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    state: { sorting },
    manualSorting: true,
    manualPagination: true,
    enableSortingRemoval: false,
    onSortingChange: (updater) => {
      setSorting(updater);
      setPage(1);
    },
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle="Search and manage employee records"
        actions={isAdmin ? <Button onClick={() => setEditing("new")}>New employee</Button> : null}
      />
      {notice ? <Alert tone="success">{notice}</Alert> : null}
      <Card>
        <div className="pr-toolbar">
          <div className="pr-field">
            <label htmlFor="emp-search" className="pr-field__label">
              Search
            </label>
            <input
              id="emp-search"
              type="search"
              placeholder="Name, email or title"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="pr-field">
            <label htmlFor="emp-dept" className="pr-field__label">
              Department
            </label>
            <select
              id="emp-dept"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value ? Number(e.target.value) : "");
                setPage(1);
              }}
            >
              <option value="">All departments</option>
              {departments?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="pr-field">
            <label htmlFor="emp-status" className="pr-field__label">
              Status
            </label>
            <select
              id="emp-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>
        {error ? <Alert tone="danger">{errorMessage(error)}</Alert> : null}
        {isLoading ? <p className="muted">Loading employees...</p> : <DataTable table={table} onRowClick={(e) => navigate(`/employees/${e.id}`)} />}
        {data ? <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} /> : null}
      </Card>

      {editing ? (
        <EmployeeFormModal
          employee={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(e) => {
            setNotice(`${e.fullName} has been saved.`);
            setEditing(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={!!deactivating}
        title="Deactivate employee"
        danger
        busy={deactivate.isPending}
        confirmLabel="Deactivate"
        message={
          <>
            Deactivate <strong>{deactivating?.fullName}</strong>? They will no longer be included in pay runs and their login will be disabled.
            {deactivate.error ? <span className="pr-field__error"> {errorMessage(deactivate.error)}</span> : null}
          </>
        }
        onCancel={() => setDeactivating(null)}
        onConfirm={() => deactivating && deactivate.mutate(deactivating.id)}
      />
    </>
  );
}
