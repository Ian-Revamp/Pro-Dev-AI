"use client";

import {
  ArrowRight,
  CalendarCheck2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MessageSquareText,
  PhoneCall,
  ShieldCheck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { BrandLockup } from "@/components/logo";

const PREVIEW_ROWS = [
  {
    icon: PhoneCall,
    title: "AC out, elderly homeowner",
    meta: "1:12 AM · Urgent",
    tone: "amber" as const,
  },
  {
    icon: ShieldCheck,
    title: "Gas smell near furnace",
    meta: "4:20 AM · Safety",
    tone: "red" as const,
  },
  {
    icon: CalendarCheck2,
    title: "Tune-up booked for Thursday",
    meta: "7:25 AM · Booked",
    tone: "green" as const,
  },
  {
    icon: MessageSquareText,
    title: "Text: can someone come tomorrow?",
    meta: "7:30 AM · AI replied",
    tone: "neutral" as const,
  },
];

const DOT = {
  amber: "bg-amber",
  red: "bg-danger",
  green: "bg-success",
  neutral: "bg-white/40",
};

export default function LoginPage() {
  const { session, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("owner@lakesideair.com");
  const [password, setPassword] = useState("Lakeside2026!");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && session) router.replace("/");
  }, [loading, session, router]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      // The effect above redirects once the session lands, which avoids
      // racing the dashboard layout's auth check.
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : "Could not sign in.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-[1.07fr_1fr] bg-paper">
      <section className="relative flex flex-col justify-between overflow-hidden bg-navy px-12 py-11 text-white dark:border-r dark:border-white/[0.06]">
        <div className="pointer-events-none absolute -right-24 -top-24 h-[380px] w-[380px] rounded-full border border-white/[0.06]" />
        <div className="pointer-events-none absolute -right-10 -top-10 h-[260px] w-[260px] rounded-full border border-white/[0.07]" />
        <div className="pointer-events-none absolute bottom-[-180px] left-[-120px] h-[420px] w-[420px] rounded-full bg-amber/[0.05] blur-3xl" />

        <BrandLockup tone="light" size={18} />

        <div className="relative max-w-[520px]">
          <p className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-amber">
            <span className="h-1.5 w-1.5 rounded-full bg-amber" />
            After-hours answering
          </p>
          <h1 className="text-[42px] font-semibold leading-[1.08] tracking-[-0.03em]">
            The phone still gets answered after you close.
          </h1>
          <p className="mt-5 max-w-[440px] text-[15px] leading-7 text-white/55">
            Out of Office AI picks up every call and text, sorts the
            emergencies from the spam, and books the routine jobs. You wake up
            to a clean summary.
          </p>
        </div>

        <div className="relative max-w-[480px] rounded-2xl border border-white/[0.08] bg-white/[0.05] p-5 backdrop-blur">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">
                Last night
              </p>
              <p className="mt-1 text-[15px] font-semibold text-white">
                Lakeside Air & Heat
              </p>
            </div>
            <span className="flex items-center gap-1.5 rounded-full bg-amber px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wide text-navy">
              <span className="h-1.5 w-1.5 rounded-full bg-navy/70" />
              3 need you
            </span>
          </div>

          <div className="mt-4 space-y-1.5">
            {PREVIEW_ROWS.map((row) => {
              const Icon = row.icon;
              return (
                <div
                  key={row.title}
                  className="flex items-center gap-3 rounded-lg bg-white/[0.04] px-3 py-2.5"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-white/[0.06] text-white/60">
                    <Icon size={13} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-white/85">
                    {row.title}
                  </span>
                  <span className="flex items-center gap-1.5 whitespace-nowrap text-[10.5px] text-white/35">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${DOT[row.tone]}`}
                    />
                    {row.meta}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative text-[11px] text-white/30">
          Built for HVAC contractors. Florida recording notice included.
        </p>
      </section>

      <section className="flex items-center justify-center px-10">
        <div className="w-full max-w-[400px]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-deep">
            Contractor dashboard
          </p>
          <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.02em] text-ink">
            Welcome back
          </h2>
          <p className="mt-1.5 text-[14px] text-muted">
            Sign in to see what happened overnight.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-ink">
                Email
              </span>
              <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 transition-shadow focus-within:border-steel/40 focus-within:ring-4 focus-within:ring-steel/10">
                <Mail size={15} className="text-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  required
                  className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-muted/60"
                  placeholder="you@company.com"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-medium text-ink">
                Password
              </span>
              <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 py-3 transition-shadow focus-within:border-steel/40 focus-within:ring-4 focus-within:ring-steel/10">
                <Lock size={15} className="text-muted" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-muted/60"
                  placeholder="Your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="text-muted hover:text-ink"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </label>

            {error ? (
              <p className="rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] font-medium text-danger">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="group flex w-full items-center justify-center gap-2 rounded-xl border border-transparent bg-navy px-4 py-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-navy-soft disabled:opacity-60 dark:border-white/15"
            >
              {submitting ? "Signing in" : "Sign in"}
              <ArrowRight
                size={16}
                className="transition-transform group-hover:translate-x-0.5"
              />
            </button>
          </form>

          <div className="mt-6 rounded-xl border border-line bg-surface/60 p-3.5">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              Demo login
            </p>
            <div className="mt-1.5 space-y-0.5 font-mono text-[12px] text-ink">
              <p>owner@lakesideair.com</p>
              <p>Lakeside2026!</p>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] text-muted/70">
            Desktop demo. Best viewed in Chrome at 1280px or wider.
          </p>
        </div>
      </section>
    </div>
  );
}
