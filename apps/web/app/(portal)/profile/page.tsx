"use client";

import type { EmployeeDto, SalaryHistoryDto } from "@payroll/types";
import { Alert, Button, Card, Field, money, shortDate, Spinner } from "@payroll/ui";
import { useEffect, useState, type FormEvent } from "react";
import { apiFetch, messageOf } from "@/lib/api";
import { useApi } from "@/lib/useApi";

type Profile = EmployeeDto & { salaryHistory: SalaryHistoryDto[] };

export default function ProfilePage() {
  const { data: p, error, loading, reload } = useApi<Profile>("/me/profile");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [pension, setPension] = useState(false);
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!p) return;
    setPhone(p.phone ?? "");
    setAddress(p.address ?? "");
    setPension(p.pensionOptIn);
  }, [p]);

  if (loading) return <Spinner />;
  if (error || !p) return <Alert tone="info">{error ?? "No employee profile is linked to this account."}</Alert>;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (phone && !/^[+\d\s()-]{5,40}$/.test(phone)) {
      setStatus({ tone: "danger", text: "Enter a valid phone number" });
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/me/profile", { method: "PUT", body: { phone: phone || null, address: address || null, pensionOptIn: pension } });
      setStatus({ tone: "success", text: "Profile updated." });
      reload();
    } catch (err) {
      setStatus({ tone: "danger", text: messageOf(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1>{p.fullName}</h1>
      <Card title="Employment">
        <dl className="dl">
          <dt>Job title</dt>
          <dd>{p.title}</dd>
          <dt>Department</dt>
          <dd>{p.departmentName}</dd>
          <dt>Email</dt>
          <dd>{p.email}</dd>
          <dt>Hire date</dt>
          <dd>{shortDate(p.hireDate)}</dd>
          <dt>Pay</dt>
          <dd>{p.payType === "SALARIED" ? `${money(p.annualSalary)} per year` : `${money(p.hourlyRate)} per hour`}</dd>
        </dl>
      </Card>
      <Card title="Contact details">
        {status ? <Alert tone={status.tone}>{status.text}</Alert> : null}
        <form onSubmit={onSubmit} noValidate style={{ maxWidth: 480 }}>
          <Field label="Phone">
            <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Home address">
            <textarea id="address" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <p>
            <label>
              <input type="checkbox" id="pension" checked={pension} onChange={(e) => setPension(e.target.checked)} /> Contribute 3% of gross pay to the
              pension plan
            </label>
          </p>
          <Button type="submit" loading={busy}>
            Save
          </Button>
        </form>
      </Card>
      <Card title="Salary history">
        <table className="pr-table">
          <thead>
            <tr>
              <th>Effective</th>
              <th className="num">Amount</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {p.salaryHistory.map((s) => (
              <tr key={s.id}>
                <td>{shortDate(s.effectiveDate)}</td>
                <td className="num">{s.annualSalary ? `${money(s.annualSalary)}/yr` : `${money(s.hourlyRate)}/h`}</td>
                <td>{s.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
