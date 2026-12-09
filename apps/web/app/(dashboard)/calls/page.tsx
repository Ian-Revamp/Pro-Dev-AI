"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Flag,
  HelpCircle,
  MapPin,
  MessageSquare,
  Phone,
  PhoneCall,
  PhoneOff,
  Search,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import { useAuth } from "@/components/auth-provider";
import { AudioPlayer } from "@/components/audio-player";
import { CategoryBadge, StatusBadge } from "@/components/badges";
import { EmptyState } from "@/components/empty-state";
import { LiveChip } from "@/components/live-chip";
import { PageHeader } from "@/components/page-header";
import { DetailSkeleton, ListSkeleton } from "@/components/skeleton";
import { useToast } from "@/components/toast";
import { Transcript } from "@/components/transcript";
import { api, fetcher } from "@/lib/api";
import {
  formatDateTime,
  formatDayHeading,
  formatDuration,
  formatPhone,
  formatTime,
  initials,
} from "@/lib/format";
import type {
  CallDetail,
  CallDetailResponse,
  CallsResponse,
  Category,
} from "@/lib/types";
import { useLive } from "@/lib/use-live";

const CATEGORY_FILTERS: Array<{ value: Category; label: string }> = [
  { value: "urgent", label: "Urgent" },
  { value: "safety", label: "Safety" },
  { value: "routine", label: "Routine" },
  { value: "question", label: "Question" },
  { value: "spam", label: "Spam" },
];

const STATUS_FILTERS = [
  { value: "new", label: "Needs attention" },
  { value: "called_back", label: "Called back" },
  { value: "handled", label: "Handled" },
];

const CATEGORY_ICON = {
  urgent: AlertTriangle,
  safety: ShieldAlert,
  routine: CalendarCheck2,
  question: HelpCircle,
  spam: Ban,
};

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-2.5 py-[5px] text-[11.5px] font-medium transition-colors ${
        active
          ? "border-navy bg-navy text-white"
          : "border-line bg-surface text-muted hover:border-steel/40 hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

export default function CallsPage() {
  const { session } = useAuth();
  const timezone = session?.contractor.timezone ?? "America/New_York";
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const categoryParam = params.get("category");
    if (categoryParam) {
      setCategories(
        categoryParam
          .split(",")
          .filter((value): value is Category =>
            CATEGORY_FILTERS.some((item) => item.value === value),
          ),
      );
    }
    const statusParam = params.get("status");
    if (statusParam) setStatus(statusParam);
    const callParam = params.get("call");
    if (callParam) setSelectedId(callParam);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(search), 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  const listKey = useMemo(() => {
    const params = new URLSearchParams();
    if (categories.length) params.set("category", categories.join(","));
    if (status) params.set("status", status);
    if (query.trim()) params.set("q", query.trim());
    const suffix = params.toString();
    return `/api/calls${suffix ? `?${suffix}` : ""}`;
  }, [categories, status, query]);

  const {
    data,
    error,
    isLoading,
    mutate,
  } = useSWR<CallsResponse>(listKey, fetcher, { keepPreviousData: true });

  const {
    data: detail,
    error: detailError,
    isLoading: detailLoading,
    mutate: mutateDetail,
  } = useSWR<CallDetailResponse>(
    selectedId ? `/api/calls/${selectedId}` : null,
    fetcher,
  );

  const calls = data?.calls ?? [];

  useEffect(() => {
    if (!calls.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !calls.some((call) => call.id === selectedId)) {
      setSelectedId(calls[0].id);
    }
  }, [calls, selectedId]);

  useLive((event) => {
    void mutate();
    void mutateDetail();
    if (event.callId) {
      setFlashId(event.callId);
      window.setTimeout(() => setFlashId(null), 4000);
    }
  });

  const toggleCategory = (value: Category) => {
    setCategories((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  };

  const updateStatus = async (id: string, next: "called_back" | "handled") => {
    try {
      await api(`/api/calls/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      toast(
        next === "handled"
          ? "Call marked handled."
          : "Call marked called back.",
      );
      void mutate();
      void mutateDetail();
    } catch (updateError) {
      toast(
        updateError instanceof Error
          ? updateError.message
          : "Could not update the call.",
        "error",
      );
    }
  };

  const filtersActive =
    categories.length > 0 || Boolean(status) || Boolean(query.trim());

  return (
    <>
      <PageHeader
        title="Calls"
        description="Every call the AI answered after hours."
        actions={<LiveChip />}
      />

      <div className="mb-5 rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted/70">
              Category
            </span>
            <Chip
              active={categories.length === 0}
              onClick={() => setCategories([])}
            >
              All
            </Chip>
            {CATEGORY_FILTERS.map((item) => (
              <Chip
                key={item.value}
                active={categories.includes(item.value)}
                onClick={() => toggleCategory(item.value)}
              >
                {item.label}
              </Chip>
            ))}
          </div>

          <span className="hidden h-5 w-px bg-line sm:block" />

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted/70">
              Status
            </span>
            <Chip active={!status} onClick={() => setStatus(null)}>
              All
            </Chip>
            {STATUS_FILTERS.map((item) => (
              <Chip
                key={item.value}
                active={status === item.value}
                onClick={() =>
                  setStatus(status === item.value ? null : item.value)
                }
              >
                {item.label}
              </Chip>
            ))}
          </div>

          <div className="relative ml-auto w-[260px]">
            <Search
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name or phone"
              className="w-full rounded-lg border border-line bg-paper/60 py-2 pl-8 pr-8 text-[12.5px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-steel/40 focus:bg-surface"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(340px,380px)_1fr] items-start gap-5">
        <section className="flex h-[calc(100vh-238px)] min-h-[540px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex items-center justify-between border-b border-line/80 px-4 py-3">
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
              {calls.length} {calls.length === 1 ? "call" : "calls"}
            </p>
            <p className="text-[11px] text-muted/70">Newest first</p>
          </div>

          <div className="flex-1 overflow-y-auto scroll-slim">
            {isLoading ? (
              <ListSkeleton rows={6} />
            ) : error ? (
              <EmptyState
                icon={PhoneOff}
                title="Could not load calls"
                description="Check the API connection and try again."
              />
            ) : calls.length === 0 ? (
              <EmptyState
                icon={PhoneOff}
                title={filtersActive ? "No calls match" : "No calls yet"}
                description={
                  filtersActive
                    ? "Try clearing a filter or the search."
                    : "Calls answered by the AI will show up here."
                }
                action={
                  filtersActive ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCategories([]);
                        setStatus(null);
                        setSearch("");
                      }}
                      className="rounded-lg bg-navy px-3.5 py-2 text-[12px] font-semibold text-white"
                    >
                      Clear filters
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <div className="divide-y divide-line/60">
                {calls.map((call) => {
                  const category = call.category ?? "question";
                  const Icon = CATEGORY_ICON[category];
                  const selected = selectedId === call.id;
                  return (
                    <button
                      key={call.id}
                      type="button"
                      onClick={() => setSelectedId(call.id)}
                      className={`flex w-full items-start gap-3 border-l-2 px-4 py-3.5 text-left transition-colors ${
                        flashId === call.id
                          ? "animate-flash-in border-l-amber"
                          : selected
                            ? "border-l-amber bg-selected"
                            : "border-l-transparent hover:bg-paper/60"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          category === "urgent"
                            ? "bg-amber-soft text-amber-deep"
                            : category === "safety"
                              ? "bg-danger-soft text-danger"
                              : category === "spam"
                                ? "bg-chip text-muted"
                                : "bg-paper text-muted"
                        }`}
                      >
                        <Icon size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-semibold text-ink">
                            {call.callerName ?? "Unknown caller"}
                          </span>
                          <span className="shrink-0 text-[10.5px] text-muted/80 tabular">
                            {formatTime(call.startedAt, timezone)}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-muted">
                          {call.aiSummary ?? "No summary yet."}
                        </span>
                        <span className="mt-1.5 flex items-center gap-1.5">
                          <CategoryBadge category={call.category} />
                          <StatusBadge status={call.status} />
                          {call.bookingId ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-success">
                              <CalendarCheck2 size={10} /> Booked
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="flex h-[calc(100vh-238px)] min-h-[540px] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {detailLoading && selectedId ? (
            <DetailSkeleton />
          ) : detailError ? (
            <EmptyState
              icon={PhoneOff}
              title="Could not load this call"
              description="It may have been removed. Pick another call from the list."
            />
          ) : !detail ? (
            <EmptyState
              icon={PhoneCall}
              title="Select a call"
              description="Pick a call on the left to see the summary, transcript and what the AI promised."
            />
          ) : (
            <CallDetailPanel
              call={detail.call}
              timezone={timezone}
              onStatusChange={(next) =>
                updateStatus(detail.call.id, next)
              }
              onFakeAction={(label) =>
                toast(`${label} is not connected in this demo.`, "info")
              }
            />
          )}
        </section>
      </div>
    </>
  );
}

function SectionLabel({
  icon: Icon,
  children,
}: {
  icon: typeof Sparkles;
  children: React.ReactNode;
}) {
  return (
    <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-muted">
      <Icon size={12} className="text-amber-deep" />
      {children}
    </p>
  );
}

function CallDetailPanel({
  call,
  timezone,
  onStatusChange,
  onFakeAction,
}: {
  call: CallDetail;
  timezone: string;
  onStatusChange: (status: "called_back" | "handled") => void;
  onFakeAction: (label: string) => void;
}) {
  return (
    <>
      <div className="border-b border-line/80 px-6 py-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-[13px] font-bold text-white">
              {initials(call.callerName)}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-ink">
                  {call.callerName ?? "Unknown caller"}
                </h2>
                <CategoryBadge category={call.category} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
                <span className="flex items-center gap-1.5">
                  <Phone size={11} />
                  {formatPhone(call.callerPhone)}
                </span>
                {call.address ? (
                  <span className="flex items-center gap-1.5">
                    <MapPin size={11} />
                    {call.address}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[11.5px] font-medium text-ink">
              {formatDateTime(call.startedAt, timezone)}
            </p>
            <p className="mt-0.5 text-[10.5px] text-muted">
              {formatDuration(call.durationSeconds)} ·{" "}
              {call.recordingUrl ? "Recording saved" : "No recording"}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onFakeAction("Calling")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink transition-colors hover:border-steel/40 hover:bg-paper"
          >
            <Phone size={12} /> Call back
          </button>
          <button
            type="button"
            onClick={() => onFakeAction("Texting")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink transition-colors hover:border-steel/40 hover:bg-paper"
          >
            <MessageSquare size={12} /> Text
          </button>
          <span className="flex-1" />
          <StatusBadge status={call.status} />
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto scroll-slim px-6 py-5">
        <div>
          <SectionLabel icon={Sparkles}>AI summary</SectionLabel>
          <p className="mt-2 rounded-xl border border-line bg-paper/60 px-4 py-3 text-[13px] leading-6 text-ink">
            {call.aiSummary ?? "No summary was captured."}
          </p>
        </div>

        <div className="rounded-xl border border-amber/30 bg-amber-soft/50 px-4 py-3.5">
          <SectionLabel icon={Flag}>
            What the AI promised the caller
          </SectionLabel>
          <p className="mt-2 text-[13px] leading-6 text-ink">
            {call.promisedNextStep ?? "Nothing was promised."}
          </p>
        </div>

        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
            call.consentNoticePlayed
              ? "border-line bg-surface"
              : "border-danger/30 bg-danger-soft"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {call.consentNoticePlayed ? (
              <CheckCircle2 size={17} className="text-success" />
            ) : (
              <XCircle size={17} className="text-danger" />
            )}
            <div>
              <p className="text-[12.5px] font-semibold text-ink">
                Recording notice{" "}
                {call.consentNoticePlayed ? "played" : "not on file"}
              </p>
              <p className="text-[10.5px] text-muted">
                Florida requires all-party consent before recording.
              </p>
            </div>
          </div>
          {call.consentNoticePlayed ? (
            <span className="rounded bg-success-soft px-2 py-1 text-[9.5px] font-bold uppercase tracking-[0.08em] text-success">
              Consent
            </span>
          ) : null}
        </div>

        <div>
          <SectionLabel icon={PhoneCall}>Recording</SectionLabel>
          <div className="mt-2">
            <AudioPlayer
              src={call.recordingUrl}
              durationSeconds={call.durationSeconds}
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <SectionLabel icon={MessageSquare}>Transcript</SectionLabel>
            <span className="text-[10.5px] text-muted/70">
              {call.transcript.length} turns
            </span>
          </div>
          <div className="mt-2.5">
            <Transcript turns={call.transcript} timezone={timezone} />
          </div>
        </div>

        {call.booking ? (
          <div>
            <SectionLabel icon={CalendarCheck2}>Linked booking</SectionLabel>
            <Link
              href={`/bookings?booking=${call.booking.id}`}
              className="group mt-2 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:border-steel/30 hover:bg-paper/60"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-success-soft text-success">
                <CalendarCheck2 size={15} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold text-ink">
                  {call.booking.jobType}
                </span>
                <span className="block text-[11px] text-muted">
                  {formatDayHeading(call.booking.slotStart, timezone)} at{" "}
                  {formatTime(call.booking.slotStart, timezone)}
                </span>
              </span>
              <ArrowUpRight
                size={15}
                className="text-muted transition-colors group-hover:text-steel"
              />
            </Link>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between border-t border-line/80 bg-surface px-6 py-3.5">
        <p className="text-[11px] text-muted">
          Marking handled clears this from the urgent banner.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={call.status !== "new"}
            onClick={() => onStatusChange("called_back")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-[11.5px] font-semibold text-ink transition-colors hover:border-steel/40 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PhoneCall size={12} /> Mark called back
          </button>
          <button
            type="button"
            disabled={call.status === "handled"}
            onClick={() => onStatusChange("handled")}
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3 py-2 text-[11.5px] font-semibold text-white transition-colors hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Check size={12} /> Mark handled
          </button>
        </div>
      </div>
    </>
  );
}
