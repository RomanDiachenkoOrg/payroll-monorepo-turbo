/**
 * Loads demo data into an empty database. Safe to run repeatedly: it does nothing
 * when users already exist. Use `npm run db:reset` to start from scratch.
 */
import { calculatePayslip, DEFAULT_CONFIG, monthPeriod, toIsoDate, totals, weekInPeriod } from "@payroll/calc";
import { PrismaClient, type Employee } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Passw0rd!";

type Seed = {
  first: string;
  last: string;
  email?: string;
  title: string;
  dept: string;
  payType: "SALARIED" | "HOURLY";
  amount: number;
  hired: string;
  pension?: boolean;
  health?: number;
  status?: "ACTIVE" | "INACTIVE";
  raise?: { date: string; amount: number; reason: string };
};

const DEPARTMENTS = [
  { name: "Engineering", code: "ENG", managerName: "Michael Brooks" },
  { name: "Finance", code: "FIN", managerName: "Laura Chen" },
  { name: "Sales", code: "SAL", managerName: "Daniel Ortiz" },
  { name: "Operations", code: "OPS", managerName: "Grace Kim" },
  { name: "HR", code: "HR", managerName: "Alice Morgan" },
];

const EMPLOYEES: Seed[] = [
  { first: "Michael", last: "Brooks", email: "manager@acme.test", title: "Engineering Manager", dept: "Engineering", payType: "SALARIED", amount: 118000, hired: "2019-03-11", pension: true, health: 140, raise: { date: "2025-01-01", amount: 118000, reason: "Annual review" } },
  { first: "Priya", last: "Natarajan", title: "Senior Software Engineer", dept: "Engineering", payType: "SALARIED", amount: 104000, hired: "2020-06-01", pension: true, health: 140 },
  { first: "Tom", last: "Fischer", title: "Software Engineer", dept: "Engineering", payType: "SALARIED", amount: 86000, hired: "2022-09-19", health: 90, raise: { date: "2025-07-01", amount: 86000, reason: "Promotion" } },
  { first: "Emily", last: "Carter", email: "employee@acme.test", title: "Support Engineer", dept: "Engineering", payType: "HOURLY", amount: 32, hired: "2023-02-06", pension: true, health: 90 },
  { first: "Jonas", last: "Weber", title: "DevOps Engineer", dept: "Engineering", payType: "SALARIED", amount: 97000, hired: "2021-11-15", health: 140 },
  { first: "Sara", last: "Lindqvist", title: "Frontend Developer", dept: "Engineering", payType: "SALARIED", amount: 78000, hired: "2024-04-02" },
  { first: "Kevin", last: "O'Neill", title: "Junior Developer", dept: "Engineering", payType: "HOURLY", amount: 26.5, hired: "2025-08-04" },
  { first: "Laura", last: "Chen", title: "Finance Director", dept: "Finance", payType: "SALARIED", amount: 125000, hired: "2018-01-08", pension: true, health: 140 },
  { first: "Robert", last: "Hughes", title: "Accountant", dept: "Finance", payType: "SALARIED", amount: 64000, hired: "2021-05-17", pension: true, health: 90 },
  { first: "Nina", last: "Petrova", title: "Payroll Specialist", dept: "Finance", payType: "SALARIED", amount: 58000, hired: "2022-02-14", health: 90 },
  { first: "George", last: "Adams", title: "Accounts Clerk", dept: "Finance", payType: "HOURLY", amount: 21, hired: "2020-10-05", status: "INACTIVE" },
  { first: "Daniel", last: "Ortiz", title: "Head of Sales", dept: "Sales", payType: "SALARIED", amount: 110000, hired: "2019-07-22", pension: true, health: 140 },
  { first: "Hannah", last: "Schmidt", title: "Account Executive", dept: "Sales", payType: "SALARIED", amount: 72000, hired: "2021-03-01", health: 90 },
  { first: "Marcus", last: "Johnson", title: "Account Executive", dept: "Sales", payType: "SALARIED", amount: 70000, hired: "2022-06-13", pension: true },
  { first: "Olivia", last: "Rossi", title: "Sales Development Rep", dept: "Sales", payType: "HOURLY", amount: 24, hired: "2024-01-15", health: 60 },
  { first: "Ethan", last: "Walker", title: "Sales Development Rep", dept: "Sales", payType: "HOURLY", amount: 23, hired: "2023-09-11" },
  { first: "Chloe", last: "Dubois", title: "Sales Coordinator", dept: "Sales", payType: "SALARIED", amount: 52000, hired: "2020-02-03", status: "INACTIVE" },
  { first: "Grace", last: "Kim", title: "Operations Manager", dept: "Operations", payType: "SALARIED", amount: 92000, hired: "2019-09-30", pension: true, health: 140 },
  { first: "Luis", last: "Fernandez", title: "Warehouse Lead", dept: "Operations", payType: "HOURLY", amount: 27, hired: "2020-04-20", pension: true, health: 90 },
  { first: "Aisha", last: "Bello", title: "Logistics Coordinator", dept: "Operations", payType: "HOURLY", amount: 22.75, hired: "2022-11-07", health: 60 },
  { first: "Peter", last: "Novak", title: "Facilities Technician", dept: "Operations", payType: "HOURLY", amount: 25, hired: "2021-08-16" },
  { first: "Yuki", last: "Tanaka", title: "Procurement Analyst", dept: "Operations", payType: "SALARIED", amount: 61000, hired: "2023-05-22", health: 90 },
  { first: "Alice", last: "Morgan", email: "admin@acme.test", title: "HR Director", dept: "HR", payType: "SALARIED", amount: 99000, hired: "2018-05-14", pension: true, health: 140 },
  { first: "Ben", last: "Clarke", title: "HR Generalist", dept: "HR", payType: "SALARIED", amount: 56000, hired: "2022-01-10", health: 90 },
  { first: "Fatima", last: "Haddad", title: "Recruiter", dept: "HR", payType: "SALARIED", amount: 60000, hired: "2021-10-04", status: "INACTIVE" },
];

const NORMAL_WEEK = [8, 8, 8, 8, 8, 0, 0];
const BUSY_WEEK = [9, 9, 9, 9, 8, 3, 0];
const SHORT_WEEK = [8, 8, 6, 8, 4, 0, 0];

function emailFor(s: Seed) {
  return s.email ?? `${s.first}.${s.last}`.toLowerCase().replace(/[^a-z.]/g, "") + "@acme.test";
}

function mondaysOf(year: number, month: number): string[] {
  const out: string[] = [];
  const d = new Date(Date.UTC(year, month - 1, 1));
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCMonth() === month - 1) {
    out.push(toIsoDate(d));
    d.setUTCDate(d.getUTCDate() + 7);
  }
  return out;
}

function addMonths(year: number, month: number, delta: number) {
  const d = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

async function main() {
  if ((await prisma.user.count()) > 0) {
    console.log("Database already contains data, skipping seed.");
    return;
  }
  console.log("Seeding demo data...");

  const now = new Date();
  const current = { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
  const prev1 = addMonths(current.year, current.month, -1);
  const prev2 = addMonths(current.year, current.month, -2);

  await prisma.taxBracket.createMany({
    data: DEFAULT_CONFIG.brackets.map((b, i) => ({ sortOrder: i, lower: b.from, upper: b.to, rate: b.rate })),
  });
  await prisma.setting.createMany({
    data: [
      { key: "socialRate", value: String(DEFAULT_CONFIG.socialRate) },
      { key: "pensionRate", value: String(DEFAULT_CONFIG.pensionRate) },
      { key: "currency", value: "USD" },
    ],
  });
  const health = await prisma.deductionType.create({
    data: { code: "HEALTH", name: "Health insurance", description: "Monthly employee share of the group health plan", defaultAmount: 90 },
  });
  await prisma.deductionType.create({
    data: { code: "UNION", name: "Union dues", description: "Optional union membership", defaultAmount: 15, active: false },
  });

  const depts = new Map<string, number>();
  for (const d of DEPARTMENTS) {
    const created = await prisma.department.create({ data: d });
    depts.set(d.name, created.id);
  }

  const employees: { seed: Seed; record: Employee }[] = [];
  for (const s of EMPLOYEES) {
    const salaried = s.payType === "SALARIED";
    const startAmount = s.raise ? Math.round(s.amount * 0.94 * (salaried ? 1 : 100)) / (salaried ? 1 : 100) : s.amount;
    const e = await prisma.employee.create({
      data: {
        firstName: s.first,
        lastName: s.last,
        email: emailFor(s),
        title: s.title,
        departmentId: depts.get(s.dept)!,
        payType: s.payType,
        annualSalary: salaried ? s.amount : null,
        hourlyRate: salaried ? null : s.amount,
        pensionOptIn: s.pension ?? false,
        hireDate: s.hired,
        status: s.status ?? "ACTIVE",
        phone: `+1 555 01${String(employees.length).padStart(2, "0")}`,
        salaryHistory: {
          create: [
            { effectiveDate: s.hired, annualSalary: salaried ? startAmount : null, hourlyRate: salaried ? null : startAmount, reason: "Starting salary" },
            ...(s.raise
              ? [{ effectiveDate: s.raise.date, annualSalary: salaried ? s.raise.amount : null, hourlyRate: salaried ? null : s.raise.amount, reason: s.raise.reason }]
              : []),
          ],
        },
        deductions: s.health ? { create: { deductionTypeId: health.id, amount: s.health } } : undefined,
      },
    });
    employees.push({ seed: s, record: e });
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const byEmail = (email: string) => employees.find((e) => e.record.email === email)!.record;
  const admin = await prisma.user.create({
    data: { email: "admin@acme.test", name: "Alice Morgan", role: "ADMIN", passwordHash, employeeId: byEmail("admin@acme.test").id, departmentId: depts.get("HR") },
  });
  const manager = await prisma.user.create({
    data: { email: "manager@acme.test", name: "Michael Brooks", role: "MANAGER", passwordHash, employeeId: byEmail("manager@acme.test").id, departmentId: depts.get("Engineering") },
  });
  await prisma.user.create({
    data: { email: "employee@acme.test", name: "Emily Carter", role: "EMPLOYEE", passwordHash, employeeId: byEmail("employee@acme.test").id, departmentId: depts.get("Engineering") },
  });
  await prisma.user.create({
    data: { email: "grace.kim@acme.test", name: "Grace Kim", role: "MANAGER", passwordHash, employeeId: byEmail("grace.kim@acme.test").id, departmentId: depts.get("Operations") },
  });

  // Timesheets: two previous months fully approved, current month in mixed states.
  const hourly = employees.filter((e) => e.seed.payType === "HOURLY" && (e.seed.status ?? "ACTIVE") === "ACTIVE");
  const managerFor = (dept: string) => (dept === "Engineering" ? manager.id : admin.id);
  for (const period of [prev2, prev1]) {
    for (const [i, monday] of mondaysOf(period.year, period.month).entries()) {
      for (const [j, e] of hourly.entries()) {
        if (e.record.hireDate > monday) continue;
        const pattern = (i + j) % 3 === 0 ? BUSY_WEEK : (i + j) % 4 === 1 ? SHORT_WEEK : NORMAL_WEEK;
        await prisma.timesheet.create({
          data: {
            employeeId: e.record.id,
            weekStart: monday,
            status: "APPROVED",
            submittedAt: new Date(`${monday}T17:00:00Z`),
            decidedAt: new Date(`${monday}T17:00:00Z`),
            decidedById: managerFor(e.seed.dept),
            entries: { create: pattern.map((hours, dayIndex) => ({ dayIndex, hours })) },
          },
        });
      }
    }
  }

  const currentMondays = mondaysOf(current.year, current.month).filter((m) => m <= toIsoDate(now));
  const states = ["SUBMITTED", "SUBMITTED", "DRAFT", "REJECTED", "APPROVED"] as const;
  for (const [j, e] of hourly.entries()) {
    for (const [i, monday] of currentMondays.entries()) {
      const isLatest = i === currentMondays.length - 1;
      const status = isLatest ? states[j % states.length] : "APPROVED";
      const pattern = j % 2 === 0 ? NORMAL_WEEK : BUSY_WEEK;
      await prisma.timesheet.create({
        data: {
          employeeId: e.record.id,
          weekStart: monday,
          status,
          notes: status === "REJECTED" ? "Includes on-call Saturday" : null,
          rejectReason: status === "REJECTED" ? "Saturday on-call hours need a ticket reference" : null,
          submittedAt: status === "DRAFT" ? null : new Date(`${monday}T17:00:00Z`),
          decidedAt: status === "APPROVED" || status === "REJECTED" ? new Date() : null,
          decidedById: status === "APPROVED" || status === "REJECTED" ? managerFor(e.seed.dept) : null,
          entries: { create: pattern.map((hours, dayIndex) => ({ dayIndex, hours })) },
        },
      });
    }
  }

  // Two paid pay runs and one draft for the current month.
  for (const period of [prev2, prev1]) {
    const { start, end } = monthPeriod(period.year, period.month);
    const run = await prisma.payRun.create({ data: { periodStart: start, periodEnd: end, payDate: end, status: "PAID" } });
    const lines = [];
    for (const e of employees) {
      const active = (e.seed.status ?? "ACTIVE") === "ACTIVE";
      if (!active || e.record.hireDate > end) continue;
      const sheets = await prisma.timesheet.findMany({
        where: { employeeId: e.record.id, status: "APPROVED" },
        include: { entries: true },
      });
      const weeks = sheets
        .filter((t) => weekInPeriod(t.weekStart, start, end))
        .map((t) => [0, 1, 2, 3, 4, 5, 6].map((d) => t.entries.find((x) => x.dayIndex === d)?.hours ?? 0));
      const b = calculatePayslip({
        payType: e.seed.payType,
        annualSalary: e.record.annualSalary,
        hourlyRate: e.record.hourlyRate,
        weeks,
        pensionOptIn: e.record.pensionOptIn,
        otherDeductions: e.seed.health ?? 0,
      });
      if (b.gross <= 0) continue;
      lines.push(b);
      await prisma.payslip.create({
        data: {
          payRunId: run.id,
          employeeId: e.record.id,
          payType: e.seed.payType,
          regularHours: b.regularHours,
          overtimeHours: b.overtimeHours,
          gross: b.gross,
          tax: b.tax,
          social: b.social,
          pension: b.pension,
          other: b.other,
          net: b.net,
        },
      });
    }
    const t = totals(lines);
    const paidAt = new Date(`${end}T09:00:00Z`);
    await prisma.payRun.update({
      where: { id: run.id },
      data: { totalGross: t.gross, totalNet: t.net, calculatedAt: paidAt, approvedAt: paidAt, paidAt },
    });
    await prisma.auditLog.createMany({
      data: [
        { userId: admin.id, userEmail: admin.email, action: "CREATE", entity: "PayRun", entityId: String(run.id), details: `${start} to ${end}`, createdAt: new Date(`${end}T08:00:00Z`) },
        { userId: admin.id, userEmail: admin.email, action: "CALCULATE", entity: "PayRun", entityId: String(run.id), details: JSON.stringify({ employees: t.employees, gross: t.gross }), createdAt: new Date(`${end}T08:10:00Z`) },
        { userId: admin.id, userEmail: admin.email, action: "APPROVE", entity: "PayRun", entityId: String(run.id), createdAt: new Date(`${end}T08:30:00Z`) },
        { userId: admin.id, userEmail: admin.email, action: "MARK_PAID", entity: "PayRun", entityId: String(run.id), createdAt: paidAt },
      ],
    });
  }

  const { start, end } = monthPeriod(current.year, current.month);
  const draft = await prisma.payRun.create({ data: { periodStart: start, periodEnd: end, payDate: end, status: "DRAFT" } });

  await prisma.auditLog.createMany({
    data: [
      { userId: admin.id, userEmail: admin.email, action: "CREATE", entity: "PayRun", entityId: String(draft.id), details: `${start} to ${end}` },
      { userId: admin.id, userEmail: admin.email, action: "DEACTIVATE", entity: "Employee", entityId: String(byEmail("george.adams@acme.test").id), details: "George Adams" },
      { userId: admin.id, userEmail: admin.email, action: "SALARY_CHANGE", entity: "Employee", entityId: String(byEmail("tom.fischer@acme.test").id), details: JSON.stringify({ annualSalary: 86000, effectiveDate: "2025-07-01" }) },
      { userId: manager.id, userEmail: manager.email, action: "REJECT", entity: "Timesheet", details: "Saturday on-call hours need a ticket reference" },
      { userId: admin.id, userEmail: admin.email, action: "UPDATE", entity: "TaxSettings", details: "Initial tax configuration" },
    ],
  });

  console.log(`Seeded ${employees.length} employees, ${DEPARTMENTS.length} departments and 3 pay runs.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
