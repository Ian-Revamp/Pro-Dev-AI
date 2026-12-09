"use client";

import {
  CalendarCheck2,
  Clock3,
  LogOut,
  MessageSquareText,
  MoonStar,
  PhoneCall,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { BrandLockup } from "@/components/logo";
import { formatPhone, hhmmLabel, initials } from "@/lib/format";

const NAV = [
  { href: "/", label: "Overnight", icon: MoonStar },
  { href: "/calls", label: "Calls", icon: PhoneCall },
  { href: "/texts", label: "Texts", icon: MessageSquareText },
  { href: "/bookings", label: "Bookings", icon: CalendarCheck2 },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { session, logout } = useAuth();
  if (!session) return null;
  const { contractor, user } = session;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : (pathname?.startsWith(href) ?? false);

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-[264px] flex-col border-r border-transparent bg-navy text-white dark:border-white/[0.06]">
      <div className="px-6 pb-7 pt-7">
        <BrandLockup tone="light" />
      </div>

      <nav className="flex-1 space-y-1 px-3">
        <p className="px-3.5 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/35">
          Tonight
        </p>
        {NAV.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`group relative flex items-center gap-3 rounded-xl px-3.5 py-[10px] text-[14px] font-medium transition-colors ${
                active
                  ? "bg-white/[0.09] text-white"
                  : "text-white/60 hover:bg-white/[0.05] hover:text-white/90"
              }`}
            >
              {active ? (
                <span className="absolute left-0 h-5 w-[3px] rounded-r-full bg-amber" />
              ) : null}
              <Icon
                size={17}
                strokeWidth={active ? 2.2 : 1.9}
                className={active ? "text-amber" : "text-white/50"}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-3 pb-5">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.05] p-4">
          <p className="truncate text-[13px] font-semibold text-white">
            {contractor.name}
          </p>
          <p className="mt-0.5 text-[12px] text-white/45">
            {formatPhone(contractor.phone)}
          </p>
          <div className="mt-3 flex items-center gap-2 border-t border-white/[0.07] pt-3 text-[11.5px] text-white/55">
            <Clock3 size={13} className="text-amber" />
            After hours {hhmmLabel(contractor.afterHoursStart)} to{" "}
            {hhmmLabel(contractor.afterHoursEnd)}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 px-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber text-[11px] font-bold text-navy">
            {initials(user.name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[12.5px] font-medium text-white">
              {user.name}
            </span>
            <span className="block text-[11px] capitalize text-white/40">
              {user.role === "owner" ? "Owner" : "Office staff"}
            </span>
          </span>
          <button
            type="button"
            title="Sign out"
            onClick={() => {
              logout();
              router.replace("/login");
            }}
            className="rounded-md p-1.5 text-white/40 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
