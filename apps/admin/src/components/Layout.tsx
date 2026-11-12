import type { Role } from "@payroll/types";
import { Alert, Button } from "@payroll/ui";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const NAV: { to: string; label: string; roles: Role[] }[] = [
  { to: "/dashboard", label: "Dashboard", roles: ["ADMIN", "MANAGER"] },
  { to: "/employees", label: "Employees", roles: ["ADMIN", "MANAGER"] },
  { to: "/departments", label: "Departments", roles: ["ADMIN"] },
  { to: "/timesheets", label: "Timesheets", roles: ["ADMIN", "MANAGER"] },
  { to: "/payruns", label: "Pay runs", roles: ["ADMIN", "MANAGER"] },
  { to: "/reports", label: "Reports", roles: ["ADMIN", "MANAGER"] },
  { to: "/settings", label: "Settings", roles: ["ADMIN"] },
];

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  const onLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="shell">
      <aside className="shell__nav no-print">
        <div className="shell__brand">Acme Payroll</div>
        <nav aria-label="Main">
          {NAV.filter((n) => n.roles.includes(user.role)).map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => (isActive ? "navlink navlink--active" : "navlink")}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="shell__main">
        <header className="shell__top no-print">
          <span />
          <div className="shell__user">
            <span>
              {user.name} <small className="muted">({user.role.toLowerCase()})</small>
            </span>
            <Button variant="secondary" size="sm" onClick={onLogout} data-testid="logout">
              Sign out
            </Button>
          </div>
        </header>
        <main className="shell__content">
          {user.role === "EMPLOYEE" ? (
            <Alert tone="info">
              The back office is for HR and managers. Your payslips and timesheets are in the{" "}
              <a href="http://localhost:3000">employee portal</a>.
            </Alert>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
