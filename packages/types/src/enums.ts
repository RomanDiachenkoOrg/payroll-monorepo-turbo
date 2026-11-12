export const ROLES = ["ADMIN", "MANAGER", "EMPLOYEE"] as const;
export type Role = (typeof ROLES)[number];

export const PAY_TYPES = ["SALARIED", "HOURLY"] as const;
export type PayType = (typeof PAY_TYPES)[number];

export const EMPLOYEE_STATUSES = ["ACTIVE", "INACTIVE"] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export const TIMESHEET_STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"] as const;
export type TimesheetStatus = (typeof TIMESHEET_STATUSES)[number];

export const PAY_RUN_STATUSES = ["DRAFT", "CALCULATED", "APPROVED", "PAID"] as const;
export type PayRunStatus = (typeof PAY_RUN_STATUSES)[number];

/** Allowed pay run status transitions. PAID is final. */
export const PAY_RUN_TRANSITIONS: Record<PayRunStatus, PayRunStatus[]> = {
  DRAFT: ["CALCULATED"],
  CALCULATED: ["CALCULATED", "APPROVED"],
  APPROVED: ["PAID"],
  PAID: [],
};
