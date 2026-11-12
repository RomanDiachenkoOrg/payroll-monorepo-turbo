"use client";

import { Button } from "@payroll/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

const LINKS = [
  { href: "/payslips", label: "My payslips" },
  { href: "/timesheets", label: "My timesheets" },
  { href: "/profile", label: "Profile" },
];

export function PortalHeader() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  return (
    <header className="portal-header">
      <div className="portal-header__inner">
        <Link href="/payslips" className="portal-brand">
          Acme Payroll
        </Link>
        <nav className="portal-nav" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={pathname.startsWith(l.href) ? "active" : undefined}>
              {l.label}
            </Link>
          ))}
          {user && user.role !== "EMPLOYEE" ? <a href="http://localhost:5173">Back office</a> : null}
        </nav>
        <div className="portal-user">
          <span>{user?.name}</span>
          <Button
            size="sm"
            variant="secondary"
            data-testid="logout"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
          >
            Sign out
          </Button>
        </div>
      </div>
    </header>
  );
}
