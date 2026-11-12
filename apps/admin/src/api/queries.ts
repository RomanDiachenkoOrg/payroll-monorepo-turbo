import type {
  AuditLogDto,
  DashboardDto,
  DepartmentCostRow,
  DepartmentDto,
  EmployeeDetailDto,
  EmployeeDto,
  Paged,
  PayRunDetailDto,
  PayRunDto,
  PayslipDto,
  TaxSettingsDto,
  TimesheetDto,
} from "@payroll/types";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "./client";

export interface EmployeeFilters {
  q?: string;
  departmentId?: number | "";
  status?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
  page: number;
  pageSize: number;
}

function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const keys = {
  dashboard: ["dashboard"] as const,
  departments: ["departments"] as const,
  employees: (f: EmployeeFilters) => ["employees", f] as const,
  employee: (id: number) => ["employee", id] as const,
  employeeOptions: ["employees", "options"] as const,
  timesheets: (status?: string) => ["timesheets", status ?? "all"] as const,
  payRuns: ["payruns"] as const,
  payRun: (id: number) => ["payrun", id] as const,
  payslip: (id: number) => ["payslip", id] as const,
  report: (from: string, to: string) => ["report", from, to] as const,
  tax: ["settings", "tax"] as const,
  users: ["users"] as const,
  audit: (f: Record<string, string | number>) => ["audit", f] as const,
};

export const useDashboard = () => useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<DashboardDto>("/dashboard") });

export const useDepartments = () => useQuery({ queryKey: keys.departments, queryFn: () => api.get<DepartmentDto[]>("/departments") });

export const useEmployees = (f: EmployeeFilters) =>
  useQuery({
    queryKey: keys.employees(f),
    queryFn: () => api.get<Paged<EmployeeDto>>(`/employees${qs({ ...f })}`),
    placeholderData: keepPreviousData,
  });

export const useEmployee = (id: number) =>
  useQuery({ queryKey: keys.employee(id), queryFn: () => api.get<EmployeeDetailDto>(`/employees/${id}`) });

export const useEmployeeOptions = () =>
  useQuery({
    queryKey: keys.employeeOptions,
    queryFn: () => api.get<{ id: number; name: string; departmentId: number }[]>("/employees/options"),
  });

export const useTimesheets = (status?: string) =>
  useQuery({ queryKey: keys.timesheets(status), queryFn: () => api.get<TimesheetDto[]>(`/timesheets${qs({ status })}`) });

export const usePayRuns = () => useQuery({ queryKey: keys.payRuns, queryFn: () => api.get<PayRunDto[]>("/payruns") });

export const usePayRun = (id: number) =>
  useQuery({ queryKey: keys.payRun(id), queryFn: () => api.get<PayRunDetailDto>(`/payruns/${id}`) });

export const usePayslip = (id: number) =>
  useQuery({ queryKey: keys.payslip(id), queryFn: () => api.get<PayslipDto>(`/payslips/${id}`) });

export const useDepartmentCost = (from: string, to: string, enabled: boolean) =>
  useQuery({
    queryKey: keys.report(from, to),
    queryFn: () => api.get<DepartmentCostRow[]>(`/reports/department-cost${qs({ from, to })}`),
    enabled,
  });

export const useTaxSettings = () => useQuery({ queryKey: keys.tax, queryFn: () => api.get<TaxSettingsDto>("/settings/tax") });

export interface UserRow {
  id: number;
  email: string;
  name: string;
  role: string;
  active: boolean;
  department: string | null;
  lastLoginAt: string | null;
}

export const useUsers = () => useQuery({ queryKey: keys.users, queryFn: () => api.get<UserRow[]>("/users") });

export const useAudit = (f: { page: number; entity: string; action: string; q: string }) =>
  useQuery({
    queryKey: keys.audit(f),
    queryFn: () => api.get<Paged<AuditLogDto>>(`/audit${qs(f)}`),
    placeholderData: keepPreviousData,
  });

export const useAuditFacets = () =>
  useQuery({ queryKey: ["audit", "facets"], queryFn: () => api.get<{ entities: string[]; actions: string[] }>("/audit/facets") });
