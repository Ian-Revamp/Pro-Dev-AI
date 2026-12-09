"use client";

import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CalendarCheck2,
  HelpCircle,
  MessageSquareText,
  MoonStar,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { useAuth } from "@/components/auth-provider";
import { CategoryBadge, StatusBadge } from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { LiveChip } from "@/components/live-chip";
import { PageHeader } from "@/components/page-header";
import { ListSkeleton, Skeleton } from "@/components/skeleton";
import { fetcher } from "@/lib/api";
import {
  formatDuration,
  formatFullDate,
  formatTime,
} from "@/lib/format";
import type { CallListItem, OvernightData } from "@/lib/types";
import { useLive } from "@/lib/use-live";

const CATEGORY_ICON = {
  urgent: AlertTriangle,
  safety: ShieldAlert,
  routine: CalendarCheck2,
  question: HelpCircle,
  spam: Ban,
};

const STATS = [
  { key: "callsAnswered", label: "Calls answered", icon: PhoneCall, tone: "navy" },
  { key: "urgent", label: "Urgent", icon: AlertTriangle, tone: "amber" },
  { key: "safety", label: "Safety", icon: ShieldAlert, tone: "red" },
  { key: "jobsBooked", label: "Jobs booked", icon: CalendarCheck2, tone: "green" },
  { key: "textsHandled", label: "Texts handled", icon: MessageSquareText, tone: "navy" },
  { key: "spamBlocked", label: "Spam blocked", icon: Ban, tone: "muted" },
] as const;

const TONE = {
  navy: "bg-steel-soft text-steel",
  amber: "bg-amber-soft text-amber-deep",
  red: "bg-danger-soft text-danger",
  green: "bg-success-soft text-success",
  muted: "bg-chip text-muted",
};

export default function OvernightPage() {
  const { session } = useAuth();
  const timezone = session?.contractor.timezone ?? "America/New_York";
  const [flashId, setFlashId] = useState<string | null>(null);

  const { data, error, isLoading, mutate } = useSWR<OvernightData>(
    "/api/overnight",
    fetcher,
  );

  useLive((event) => {
    void mutate();
    if (event.callId) {
      setFlashId(event.callId);
      window.setTimeout(() => setFlashId(null), 4000);
    }
  });

  if (isLoading) {
    return (
      <>
        <PageHeader title="Overnight" description="Loading last night." />
        <Skeleton className="mb-6 h-[124px] w-full rounded-2xl" />
        <Skeleton className="mb-6 h-[150px] w-full rounded-2xl" />
        <div className="rounded-2xl border border-line bg-surface shadow-card">
          <ListSkeleton rows={6} />
        </div>
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <PageHeader title="Overnight" />
        <div className="rounded-2xl border border-line bg-surface shadow-card">
          <EmptyState
            icon={MoonStar}
            title="We could not load last night"
            description="Check that the API is running, then try again."
            action={
              <button
                type="button"
                onClick={() => void mutate()}
                className="rounded-lg bg-navy px-4 py-2 text-[12.5px] font-semibold text-white"
              >
                Try again
              </button>
            }
          />
        </div>
      </>
    );
  }

  const { urgent, report, activity, window: overnightWindow } = data;
  const urgentCalls = urgent.calls.filter((call) => call.category === "urgent");
  const safetyCalls = urgent.calls.filter((call) => call.category === "safety");
  const windowLabel = `${formatTime(overnightWindow.start, timezone)} to ${formatTime(overnightWindow.end, timezone)}`;

  return (
    <>
      <PageHeader
        title="Overnight"
        description={`${formatFullDate(new Date(), timezone)}. Here is what happened while the office was closed.`}
        actions={<LiveChip />}
      />

      {urgent.count > 0 ? (
        <Link
          key={urgent.count}
          href="/calls?category=urgent,safety&status=new"
          className="group relative mb-6 block overflow-hidden rounded-2xl bg-navy text-white shadow-panel animate-rise-in"
        >
          <div className="pointer-events-none absolute -right-16 -top-24 h-[280px] w-[280px] rounded-full bg-amber/10 blur-2xl" />
          <div className="pointer-events-none absolute right-10 top-1/2 hidden -translate-y-1/2 items-center gap-2 opacity-40 xl:flex">
            <span className="h-16 w-16 rounded-full border border-amber/40" />
            <span className="h-10 w-10 rounded-full border border-amber/30" />
            <span className="h-4 w-4 rounded-full bg-amber" />
          </div>

          <div className="relative flex items-center gap-6 px-7 py-6">
            <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-2xl bg-amber text-navy shadow-[0_8px_24px_-8px_rgba(245,165,36,0.7)]">
              <span className="text-[32px] font-bold leading-none tabular">
                {urgent.count}
              </span>
              <span className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.12em]">
                Need you
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <span className="h-2 w-2 rounded-full bg-amber animate-pulse-soft" />
                <p className="text-[17px] font-semibold tracking-[-0.01em]">
                  {urgent.count === 1
                    ? "One call still needs a callback"
                    : `${urgent.count} calls still need a callback`}
                </p>
              </div>
              <p className="mt-1 text-[12.5px] text-white/55">
                {urgentCalls.length} urgent
                {safetyCalls.length ? `, ${safetyCalls.length} safety` : ""}
                . The AI flagged them. No one has been contacted yet.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {urgent.calls.slice(0, 4).map((call) => (
                  <span
                    key={call.id}
                    className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.08] px-2 py-1 text-[10.5px] font-medium text-white/75"
                  >
                    {call.category === "safety" ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-danger" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-amber" />
                    )}
                    {call.callerName ?? "Unknown caller"} ·{" "}
                    {formatTime(call.startedAt, timezone)}
                  </span>
                ))}
              </div>
            </div>

            <span className="flex shrink-0 items-center gap-2 rounded-xl bg-amber px-4 py-3 text-[12.5px] font-bold text-navy transition-transform group-hover:translate-x-0.5">
              Review now
              <ArrowRight size={15} />
            </span>
          </div>
        </Link>
      ) : (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-4 shadow-card">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-success-soft text-success">
            <ShieldCheck size={17} />
          </span>
          <div>
            <p className="text-[13.5px] font-semibold text-ink">
              No urgent calls waiting
            </p>
            <p className="text-[12px] text-muted">
              Everything overnight is handled, booked, or filtered.
            </p>
          </div>
        </div>
      )}

      <section className="mb-6 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex items-center justify-between border-b border-line/80 px-6 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
              Morning report
            </h2>
            <p className="mt-0.5 text-[12px] text-muted">
              Last after-hours window · {windowLabel}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-muted">
            <MoonStar size={11} />
            Overnight
          </span>
        </div>
        <div className="grid grid-cols-6 divide-x divide-line/70">
          {STATS.map((stat) => {
            const Icon = stat.icon;
            const value = report[stat.key];
            return (
              <div key={stat.key} className="px-5 py-5">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${TONE[stat.tone]}`}
                >
                  <Icon size={15} strokeWidth={2} />
                </span>
                <p className="mt-3 text-[26px] font-semibold leading-none tracking-[-0.02em] text-ink tabular">
                  {value}
                </p>
                <p className="mt-1.5 text-[11px] font-medium text-muted">
                  {stat.label}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex items-center justify-between border-b border-line/80 px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
              Overnight activity
            </h2>
            <p className="mt-0.5 text-[12px] text-muted">
              {activity.length} {activity.length === 1 ? "call" : "calls"},
              urgent first, then newest
            </p>
          </div>
          <Link
            href="/calls"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-steel transition-colors hover:bg-paper"
          >
            All calls <ArrowRight size={13} />
          </Link>
        </div>

        {activity.length === 0 ? (
          <EmptyState
            icon={MoonStar}
            title="A quiet night"
            description="No calls or texts came in while the office was closed."
          />
        ) : (
          <div className="divide-y divide-line/70">
            {activity.map((call) => (
              <ActivityRow
                key={call.id}
                call={call}
                timezone={timezone}
                flash={flashId === call.id}
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function ActivityRow({
  call,
  timezone,
  flash,
}: {
  call: CallListItem;
  timezone: string;
  flash: boolean;
}) {
  const category = call.category ?? "question";
  const Icon = CATEGORY_ICON[category];
  const isUrgent = category === "urgent" || category === "safety";

  return (
    <Link
      href={`/calls?call=${call.id}`}
      className={`group flex items-center gap-4 border-l-2 px-5 py-3.5 transition-colors hover:bg-paper/70 ${
        flash
          ? "animate-flash-in border-l-amber"
          : isUrgent && call.status === "new"
            ? "border-l-amber/70 bg-amber/[0.025]"
            : "border-l-transparent"
      }`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          category === "urgent"
            ? "bg-amber-soft text-amber-deep"
            : category === "safety"
              ? "bg-danger-soft text-danger"
              : category === "spam"
                ? "bg-chip text-muted"
                : "bg-paper text-muted"
        }`}
      >
        <Icon size={15} />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-[13.5px] font-semibold text-ink">
            {call.callerName ?? "Unknown caller"}
          </span>
          <CategoryBadge category={call.category} />
          {call.bookingId ? (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-success">
              <CalendarCheck2 size={10} /> Booked
            </span>
          ) : null}
        </div>
        <p className="mt-0.5 truncate text-[12.5px] text-muted">
          {call.aiSummary ?? "No summary yet."}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span className="text-[11px] text-muted/80 tabular">
          {formatTime(call.startedAt, timezone)}
          {call.durationSeconds
            ? ` · ${formatDuration(call.durationSeconds)}`
            : ""}
        </span>
        <StatusBadge status={call.status} />
      </div>
    </Link>
  );
}
