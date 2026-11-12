import { z } from "zod";
import { EMPLOYEE_STATUSES, PAY_TYPES } from "./enums";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD format");

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const employeeBaseSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z.string().trim().max(40).optional().nullable(),
  title: z.string().trim().min(1, "Job title is required").max(120),
  departmentId: z.coerce.number().int().positive("Department is required"),
  payType: z.enum(PAY_TYPES),
  annualSalary: z.coerce.number().positive("Salary must be greater than 0").optional().nullable(),
  hourlyRate: z.coerce.number().positive("Hourly rate must be greater than 0").optional().nullable(),
  pensionOptIn: z.boolean().default(false),
  healthInsurance: z.coerce.number().min(0).default(0),
  hireDate: isoDate,
  status: z.enum(EMPLOYEE_STATUSES).default("ACTIVE"),
});

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export const employeeCreateSchema = employeeBaseSchema
  .refine((e) => e.hireDate <= todayIso(), { path: ["hireDate"], message: "Hire date cannot be in the future" })
  .refine((e) => (e.payType === "SALARIED" ? !!e.annualSalary : !!e.hourlyRate), {
    path: ["annualSalary"],
    message: "Salary must be greater than 0",
  });
export type EmployeeCreateInput = z.infer<typeof employeeCreateSchema>;

export const employeeUpdateSchema = employeeBaseSchema.partial();
export type EmployeeUpdateInput = z.infer<typeof employeeUpdateSchema>;

export const salaryChangeSchema = z
  .object({
    effectiveDate: isoDate,
    annualSalary: z.coerce.number().positive("Salary must be greater than 0").optional().nullable(),
    hourlyRate: z.coerce.number().positive("Hourly rate must be greater than 0").optional().nullable(),
    reason: z.string().trim().min(1, "Reason is required").max(200),
  })
  .refine((s) => !!s.annualSalary || !!s.hourlyRate, { path: ["annualSalary"], message: "Enter the new amount" });
export type SalaryChangeInput = z.infer<typeof salaryChangeSchema>;

export const departmentSchema = z.object({
  name: z.string().trim().min(2, "Name must have at least 2 characters").max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,6}$/, "Code must be 2-6 letters"),
  managerName: z.string().trim().max(120).optional().nullable(),
});
export type DepartmentInput = z.infer<typeof departmentSchema>;

export const timesheetEntriesSchema = z
  .array(z.coerce.number().min(0, "Hours cannot be negative").max(24, "Hours cannot exceed 24"))
  .length(7, "A week has 7 days");

export const timesheetCreateSchema = z.object({
  employeeId: z.coerce.number().int().positive().optional(),
  weekStart: isoDate,
  hours: timesheetEntriesSchema,
  notes: z.string().max(500).optional().nullable(),
});
export type TimesheetCreateInput = z.infer<typeof timesheetCreateSchema>;

export const timesheetUpdateSchema = z.object({
  hours: timesheetEntriesSchema,
  notes: z.string().max(500).optional().nullable(),
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(3, "Please give a reason (at least 3 characters)").max(500),
});

export const payRunCreateSchema = z
  .object({
    periodStart: isoDate,
    periodEnd: isoDate,
    payDate: isoDate,
  })
  .refine((p) => p.periodStart <= p.periodEnd, { path: ["periodEnd"], message: "Period end must be after start" })
  .refine((p) => p.payDate >= p.periodEnd, { path: ["payDate"], message: "Pay date must be on or after period end" });
export type PayRunCreateInput = z.infer<typeof payRunCreateSchema>;

export const taxSettingsSchema = z.object({
  brackets: z
    .array(
      z.object({
        from: z.coerce.number().min(0),
        to: z.coerce.number().positive().nullable(),
        rate: z.coerce.number().min(0).max(1),
      }),
    )
    .min(1),
  socialRate: z.coerce.number().min(0).max(1),
  pensionRate: z.coerce.number().min(0).max(1),
});
export type TaxSettingsInput = z.infer<typeof taxSettingsSchema>;

export const profileUpdateSchema = z.object({
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  pensionOptIn: z.boolean().optional(),
});
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
