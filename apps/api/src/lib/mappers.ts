import type {
  Department,
  Employee,
  PayRun,
  Payslip,
  SalaryHistory,
  Timesheet,
  TimesheetEntry,
  User,
} from "@prisma/client";
import type {
  EmployeeDto,
  PayRunDto,
  PayRunStatus,
  PayslipDto,
  PayType,
  Role,
  SalaryHistoryDto,
  TimesheetDto,
  TimesheetStatus,
  UserDto,
  EmployeeStatus,
} from "@payroll/types";

type EmployeeWithDept = Employee & { department: Department; deductions?: { amount: number }[] };

export function fullName(e: Pick<Employee, "firstName" | "lastName">): string {
  return `${e.firstName} ${e.lastName}`;
}

export function toUserDto(u: User): UserDto {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role as Role,
    employeeId: u.employeeId,
    departmentId: u.departmentId,
  };
}

export function toEmployeeDto(e: EmployeeWithDept): EmployeeDto {
  return {
    id: e.id,
    firstName: e.firstName,
    lastName: e.lastName,
    fullName: fullName(e),
    email: e.email,
    phone: e.phone,
    address: e.address,
    title: e.title,
    departmentId: e.departmentId,
    departmentName: e.department.name,
    payType: e.payType as PayType,
    annualSalary: e.annualSalary,
    hourlyRate: e.hourlyRate,
    pensionOptIn: e.pensionOptIn,
    healthInsurance: (e.deductions ?? []).reduce((a, d) => a + d.amount, 0),
    hireDate: e.hireDate,
    status: e.status as EmployeeStatus,
  };
}

export function toSalaryHistoryDto(s: SalaryHistory): SalaryHistoryDto {
  return {
    id: s.id,
    effectiveDate: s.effectiveDate,
    annualSalary: s.annualSalary,
    hourlyRate: s.hourlyRate,
    reason: s.reason,
  };
}

export function toPayslipDto(p: Payslip & { payRun: PayRun; employee: Employee & { department: Department } }): PayslipDto {
  return {
    id: p.id,
    payRunId: p.payRunId,
    employeeId: p.employeeId,
    employeeName: fullName(p.employee),
    departmentName: p.employee.department.name,
    periodStart: p.payRun.periodStart,
    periodEnd: p.payRun.periodEnd,
    payDate: p.payRun.payDate,
    payRunStatus: p.payRun.status as PayRunStatus,
    payType: p.payType as PayType,
    regularHours: p.regularHours,
    overtimeHours: p.overtimeHours,
    gross: p.gross,
    tax: p.tax,
    social: p.social,
    pension: p.pension,
    other: p.other,
    net: p.net,
  };
}

export function toTimesheetDto(
  t: Timesheet & { entries: TimesheetEntry[]; employee: Employee & { department: Department }; decidedBy?: User | null },
): TimesheetDto {
  const hours = [0, 0, 0, 0, 0, 0, 0];
  for (const e of t.entries) hours[e.dayIndex] = e.hours;
  return {
    id: t.id,
    employeeId: t.employeeId,
    employeeName: fullName(t.employee),
    departmentId: t.employee.departmentId,
    departmentName: t.employee.department.name,
    weekStart: t.weekStart,
    hours,
    totalHours: hours.reduce((a, h) => a + h, 0),
    status: t.status as TimesheetStatus,
    notes: t.notes,
    rejectReason: t.rejectReason,
    submittedAt: t.submittedAt?.toISOString() ?? null,
    decidedAt: t.decidedAt?.toISOString() ?? null,
    decidedBy: t.decidedBy?.name ?? null,
  };
}

export function toPayRunDto(r: PayRun & { _count?: { payslips: number } }): PayRunDto {
  return {
    id: r.id,
    periodStart: r.periodStart,
    periodEnd: r.periodEnd,
    payDate: r.payDate,
    status: r.status as PayRunStatus,
    employeeCount: r._count?.payslips ?? 0,
    totalGross: r.totalGross,
    totalNet: r.totalNet,
    createdAt: r.createdAt.toISOString(),
    approvedAt: r.approvedAt?.toISOString() ?? null,
    paidAt: r.paidAt?.toISOString() ?? null,
  };
}
