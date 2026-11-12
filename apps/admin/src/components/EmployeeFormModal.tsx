import type { EmployeeDto, PayType } from "@payroll/types";
import { Alert, Button, Field, Modal } from "@payroll/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import { useDepartments } from "../api/queries";

interface FormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  title: string;
  departmentId: string;
  payType: PayType;
  annualSalary: string;
  hourlyRate: string;
  pensionOptIn: boolean;
  healthInsurance: string;
  hireDate: string;
}

function initialState(e: EmployeeDto | null): FormState {
  return {
    firstName: e?.firstName ?? "",
    lastName: e?.lastName ?? "",
    email: e?.email ?? "",
    phone: e?.phone ?? "",
    title: e?.title ?? "",
    departmentId: e ? String(e.departmentId) : "",
    payType: e?.payType ?? "SALARIED",
    annualSalary: e?.annualSalary ? String(e.annualSalary) : "",
    hourlyRate: e?.hourlyRate ? String(e.hourlyRate) : "",
    pensionOptIn: e?.pensionOptIn ?? false,
    healthInsurance: e ? String(e.healthInsurance) : "0",
    hireDate: e?.hireDate ?? new Date().toISOString().slice(0, 10),
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(f: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!f.firstName.trim()) errors.firstName = "First name is required";
  if (!f.lastName.trim()) errors.lastName = "Last name is required";
  if (!f.email.trim()) errors.email = "Email is required";
  else if (!EMAIL_RE.test(f.email.trim())) errors.email = "Enter a valid email address";
  if (!f.title.trim()) errors.title = "Job title is required";
  if (!f.departmentId) errors.departmentId = "Department is required";
  if (!f.hireDate) errors.hireDate = "Hire date is required";
  if (f.payType === "SALARIED" && !(Number(f.annualSalary) > 0)) errors.annualSalary = "Salary must be greater than 0";
  if (f.payType === "HOURLY" && !(Number(f.hourlyRate) > 0)) errors.hourlyRate = "Hourly rate must be greater than 0";
  if (Number(f.healthInsurance) < 0) errors.healthInsurance = "Cannot be negative";
  return errors;
}

export function EmployeeFormModal({ employee, onClose, onSaved }: { employee: EmployeeDto | null; onClose: () => void; onSaved: (e: EmployeeDto) => void }) {
  const [form, setForm] = useState<FormState>(() => initialState(employee));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { data: departments } = useDepartments();
  const queryClient = useQueryClient();

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      employee ? api.put<EmployeeDto>(`/employees/${employee.id}`, body) : api.post<EmployeeDto>("/employees", body),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee", saved.id] });
      onSaved(saved);
    },
    onError: (err) => {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
    },
  });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    save.mutate({
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email,
      phone: form.phone || null,
      title: form.title,
      departmentId: Number(form.departmentId),
      payType: form.payType,
      annualSalary: form.payType === "SALARIED" ? Number(form.annualSalary) : null,
      hourlyRate: form.payType === "HOURLY" ? Number(form.hourlyRate) : null,
      pensionOptIn: form.pensionOptIn,
      healthInsurance: Number(form.healthInsurance || 0),
      hireDate: form.hireDate,
    });
  };

  return (
    <Modal
      open
      width={680}
      title={employee ? `Edit ${employee.fullName}` : "New employee"}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="employee-form" loading={save.isPending}>
            Save
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={onSubmit} noValidate>
        {save.error && !(save.error instanceof ApiError && Object.keys(save.error.fieldErrors).length) ? (
          <Alert tone="danger">{save.error.message}</Alert>
        ) : null}
        <div className="pr-form-grid">
          <Field label="First name" error={errors.firstName} required>
            <input name="firstName" value={form.firstName} onChange={(e) => set("firstName", e.target.value)} />
          </Field>
          <Field label="Last name" error={errors.lastName} required>
            <input name="lastName" value={form.lastName} onChange={(e) => set("lastName", e.target.value)} />
          </Field>
          <Field label="Email" error={errors.email} required>
            <input name="email" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <input name="phone" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label="Job title" error={errors.title} required>
            <input name="title" value={form.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <Field label="Department" error={errors.departmentId} required>
            <select name="departmentId" value={form.departmentId} onChange={(e) => set("departmentId", e.target.value)}>
              <option value="">Select...</option>
              {departments?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Pay type" required>
            <select name="payType" value={form.payType} onChange={(e) => set("payType", e.target.value as PayType)}>
              <option value="SALARIED">Salaried (monthly)</option>
              <option value="HOURLY">Hourly</option>
            </select>
          </Field>
          {form.payType === "SALARIED" ? (
            <Field label="Annual salary (USD)" error={errors.annualSalary} required>
              <input name="annualSalary" type="number" min="0" step="100" value={form.annualSalary} onChange={(e) => set("annualSalary", e.target.value)} />
            </Field>
          ) : (
            <Field label="Hourly rate (USD)" error={errors.hourlyRate} required>
              <input name="hourlyRate" type="number" min="0" step="0.25" value={form.hourlyRate} onChange={(e) => set("hourlyRate", e.target.value)} />
            </Field>
          )}
          <Field label="Hire date" error={errors.hireDate} required>
            <input name="hireDate" type="date" value={form.hireDate} onChange={(e) => set("hireDate", e.target.value)} />
          </Field>
          <Field label="Health insurance (monthly)" error={errors.healthInsurance}>
            <input name="healthInsurance" type="number" min="0" step="1" value={form.healthInsurance} onChange={(e) => set("healthInsurance", e.target.value)} />
          </Field>
        </div>
        <label className="checkbox">
          <input type="checkbox" name="pensionOptIn" checked={form.pensionOptIn} onChange={(e) => set("pensionOptIn", e.target.checked)} /> Enrolled in
          the pension plan (3%)
        </label>
      </form>
    </Modal>
  );
}
