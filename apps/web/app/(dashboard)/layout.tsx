"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { DemoPanel } from "@/components/demo-panel";
import { Logo } from "@/components/logo";
import { Sidebar } from "@/components/sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !session) router.replace("/login");
  }, [loading, session, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper">
        <div className="flex flex-col items-center gap-4">
          <Logo size={18} />
          <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-muted">
            Loading your dashboard
          </p>
        </div>
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="min-h-screen bg-paper">
      <Sidebar />
      <main className="ml-[264px] min-h-screen px-8 py-7 xl:px-10">
        <div className="mx-auto max-w-[1320px]">{children}</div>
      </main>
      <DemoPanel />
    </div>
  );
}
