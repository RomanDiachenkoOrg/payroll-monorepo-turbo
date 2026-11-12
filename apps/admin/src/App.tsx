import { Navigate, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./auth/RequireAuth";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { DepartmentsPage } from "./pages/DepartmentsPage";
import { EmployeeDetailPage } from "./pages/EmployeeDetailPage";
import { EmployeesPage } from "./pages/EmployeesPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PayRunDetailPage } from "./pages/PayRunDetailPage";
import { PayRunsPage } from "./pages/PayRunsPage";
import { PayslipPage } from "./pages/PayslipPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TimesheetsPage } from "./pages/TimesheetsPage";

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/employees/:id" element={<EmployeeDetailPage />} />
        <Route path="/departments" element={<RequireAuth roles={["ADMIN"]}><DepartmentsPage /></RequireAuth>} />
        <Route path="/timesheets" element={<TimesheetsPage />} />
        <Route path="/payruns" element={<PayRunsPage />} />
        <Route path="/payruns/:id" element={<PayRunDetailPage />} />
        <Route path="/payslips/:id" element={<PayslipPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<RequireAuth roles={["ADMIN"]}><SettingsPage /></RequireAuth>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
