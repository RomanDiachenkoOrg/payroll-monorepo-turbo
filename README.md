# Acme Payroll (Turborepo monorepo)

A small-company payroll and HR platform: an employee self-service portal, a back-office
application for HR and managers, and a REST API, all in one TypeScript monorepo.

- **Employee portal** (`apps/web`) - employees sign in to see their payslips, enter weekly
  timesheets and update their contact details.
- **Back office** (`apps/admin`) - HR/admins manage employees, departments, timesheets and
  monthly pay runs; managers approve their department's timesheets and see reports.
- **API** (`apps/api`) - REST API with JWT auth and a SQLite database.

## Tech stack

| Area | Technology |
| --- | --- |
| Monorepo | npm workspaces, Turborepo 2 |
| Employee portal | Next.js 14 (App Router), React 18 |
| Back office | Vite 5, React 18, React Router 6, TanStack Query 5, TanStack Table 8 |
| API | Fastify 5, Zod, Prisma 6, SQLite, @fastify/jwt, bcrypt |
| Shared | `@payroll/calc` (payroll maths), `@payroll/types` (DTOs + Zod schemas), `@payroll/ui` (React components), `@payroll/config` (tsconfig / ESLint) |
| Tests | Vitest |

## Prerequisites

- Node.js **20 or newer** (CI uses Node 22)
- npm **10 or newer**

Nothing else is needed: the database is a local SQLite file.

## Getting started

```bash
npm install
npm run dev
```

`npm run dev` starts all three apps through Turborepo. On start the API applies the Prisma
migrations and loads the demo data into `apps/api/prisma/dev.db` (only when the database is empty).

| App | URL |
| --- | --- |
| Employee portal | http://localhost:3000 |
| Back office | http://localhost:5173 |
| API | http://localhost:4000/api (health: `/api/health`) |

The web and admin apps proxy `/api` to the API, so no CORS setup is required.

To start from a clean database: `npm run db:reset`.

Production build: `npm run build` (then `npm start` inside each app).

## Demo accounts

All demo users share the password `Passw0rd!`.

| Email | Role | Notes |
| --- | --- | --- |
| `admin@acme.test` | Admin | Full access to the back office |
| `manager@acme.test` | Manager (Engineering) | Approves/rejects Engineering timesheets, sees reports |
| `employee@acme.test` | Employee | Hourly support engineer; uses the employee portal |
| `grace.kim@acme.test` | Manager (Operations) | |

## Screens

**Back office** (http://localhost:5173)

| Route | Screen |
| --- | --- |
| `/login` | Sign in |
| `/dashboard` | Headcount, last payroll, pending timesheets, next pay date, cost by department |
| `/employees` | Search, filter by department/status, sort, paginate; create / edit / deactivate |
| `/employees/:id` | Profile, salary history (add raise), payslips |
| `/departments` | Department CRUD (admin) |
| `/timesheets` | All timesheets with status filter; approve / reject with reason |
| `/payruns` | Pay runs list, create a run for a period |
| `/payruns/:id` | Calculate, review lines, approve, mark paid (locked) |
| `/payslips/:id` | Payslip breakdown, print view, CSV export |
| `/reports` | Payroll cost by department for a period, CSV export |
| `/settings` | Tax brackets and rates, users, audit log |

**Employee portal** (http://localhost:3000)

| Route | Screen |
| --- | --- |
| `/login` | Sign in |
| `/payslips` | My payslips |
| `/payslips/:id` | Payslip detail, print, CSV download |
| `/timesheets` | My timesheets, submit |
| `/timesheets/new`, `/timesheets/:id` | Weekly timesheet editor (7 days, 0-24 h) |
| `/profile` | Employment details, contact details, pension opt-in, salary history |

## Payroll rules

- Salaried: monthly gross = annual salary / 12
- Hourly: rate x regular hours + rate x 1.5 x overtime hours (hours over 40 in a week, from approved timesheets)
- Income tax (monthly, progressive): 0-1000 at 0%, 1000-4000 at 15%, above 4000 at 25% (editable in Settings)
- Social contribution 5%, pension 3% when opted in, fixed other deductions (health insurance)
- Amounts are rounded half-up to cents (USD)

Pay runs move `Draft -> Calculated -> Approved -> Paid`; a paid run is locked.

## Project structure

```
apps/
  api/        Fastify REST API, Prisma schema, migrations and seed
  admin/      Vite + React back office
  web/        Next.js employee portal
packages/
  calc/       Pure payroll calculations (tax, overtime, rounding, periods, CSV)
  types/      Shared DTOs, enums and Zod validation schemas
  ui/         Shared React components and base styles
  config/     Shared tsconfig and ESLint configuration
turbo.json    Task pipeline
```

## Tests

```bash
npm test            # turbo run test (all workspaces)
npx turbo run test --filter=@payroll/calc
```

Unit tests live in `packages/calc/test` and `apps/api/test` (Vitest).

## API overview

All endpoints are under `/api` and, except `POST /auth/login` and `GET /health`, require
`Authorization: Bearer <token>`.

`auth/login`, `auth/me`, `me/profile`, `dashboard`, `departments`, `employees`,
`employees/:id/salary-history`, `timesheets` (+ `/submit`, `/approve`, `/reject`),
`payruns` (+ `/calculate`, `/approve`, `/pay`), `payslips/mine`, `payslips/:id`,
`payslips/:id/csv`, `reports/department-cost(.csv)`, `settings/tax`, `users`, `audit`.
