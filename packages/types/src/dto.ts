import type { EmployeeStatus, PayRunStatus, PayType, Role, TimesheetStatus } from "./enums";

export interface UserDto {
  id: number;
  email: string;
  name: string;
  role: Role;
  employeeId: number | null;
  departmentId: number | null;
}

export interface LoginResponse {
  token: string;
  user: UserDto;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface DepartmentDto {
  id: number;
  name: string;
  code: string;
  managerName: string | null;
  activeEmployees: number;
  totalEmployees: number;
}

export interface EmployeeDto {
  id: number;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  address: string | null;
  title: string;
  departmentId: number;
  departmentName: string;
  payType: PayType;
  annualSalary: number | null;
  hourlyRate: number | null;
  pensionOptIn: boolean;
  healthInsurance: number;
  hireDate: string;
  status: EmployeeStatus;
}

export interface SalaryHistoryDto {
  id: number;
  effectiveDate: string;
  annualSalary: number | null;
  hourlyRate: number | null;
  reason: string;
}

export interface PayslipDto {
  id: number;
  payRunId: number;
  employeeId: number;
  employeeName: string;
  departmentName: string;
  periodStart: string;
  periodEnd: string;
  payDate: string;
  payRunStatus: PayRunStatus;
  payType: PayType;
  regularHours: number;
  overtimeHours: number;
  gross: number;
  tax: number;
  social: number;
  pension: number;
  other: number;
  net: number;
}

export interface EmployeeDetailDto extends EmployeeDto {
  salaryHistory: SalaryHistoryDto[];
  payslips: PayslipDto[];
}

export interface TimesheetDto {
  id: number;
  employeeId: number;
  employeeName: string;
  departmentId: number;
  departmentName: string;
  weekStart: string;
  hours: number[];
  totalHours: number;
  status: TimesheetStatus;
  notes: string | null;
  rejectReason: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
}

export interface PayRunDto {
  id: number;
  periodStart: string;
  periodEnd: string;
  payDate: string;
  status: PayRunStatus;
  employeeCount: number;
  totalGross: number;
  totalNet: number;
  createdAt: string;
  approvedAt: string | null;
  paidAt: string | null;
}

export interface PayRunDetailDto extends PayRunDto {
  lines: PayslipDto[];
}

export interface DashboardDto {
  headcount: number;
  activeHeadcount: number;
  lastPayroll: { id: number; period: string; totalGross: number; totalNet: number } | null;
  pendingTimesheets: number;
  nextPayDate: string | null;
  costByDepartment: { department: string; gross: number }[];
  recentPayRuns: PayRunDto[];
}

export interface DepartmentCostRow {
  departmentId: number;
  department: string;
  employees: number;
  gross: number;
  tax: number;
  social: number;
  pension: number;
  other: number;
  net: number;
}

export interface TaxSettingsDto {
  brackets: { from: number; to: number | null; rate: number }[];
  socialRate: number;
  pensionRate: number;
}

export interface AuditLogDto {
  id: number;
  createdAt: string;
  userEmail: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
}

export interface ApiError {
  error: string;
  message: string;
  fieldErrors?: Record<string, string>;
}
