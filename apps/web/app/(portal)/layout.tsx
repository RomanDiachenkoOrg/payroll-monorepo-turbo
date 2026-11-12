"use client";

import { Spinner } from "@payroll/ui";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { PortalHeader } from "@/components/PortalHeader";
import { useAuth } from "@/lib/auth";

export default function PortalLayout({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) return <Spinner />;

  return (
    <>
      <PortalHeader />
      <main className="portal-main">{children}</main>
    </>
  );
}
