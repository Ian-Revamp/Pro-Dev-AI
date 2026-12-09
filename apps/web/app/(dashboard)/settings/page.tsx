"use client";

import {
  Building2,
  CalendarClock,
  Clock3,
  Info,
  MessageSquareText,
  Moon,
  MoonStar,
  Plus,
  Save,
  Sun,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { useAuth } from "@/components/auth-provider";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/skeleton";
import { useTheme } from "@/components/theme-provider";
import { useToast } from "@/components/toast";
import { api, fetcher } from "@/lib/api";
import type { Contractor } from "@/lib/types";

type FormState = {
  name: string;
  phone: string;
  serviceArea: string;
  afterHoursStart: string;
  afterHoursEnd: string;
  greeting: string;
  jobTypes: string[];
  bookingSlotMinutes: string;
};

const EMPTY: FormState = {
  name: "",
  phone: "",
  serviceArea: "",
  afterHoursStart: "17:30",
  afterHoursEnd: "08:00",
  greeting: "",
  jobTypes: [],
  bookingSlotMinutes: "60",
};

function toForm(contractor: Contractor): FormState {
  return {
    name: contractor.name,
    phone: contractor.phone,
    serviceArea: contractor.serviceArea,
    afterHoursStart: contractor.afterHoursStart,
    afterHoursEnd: contractor.afterHoursEnd,
    greeting: contractor.greeting,
    jobTypes: contractor.jobTypes,
    bookingSlotMinutes: String(contractor.bookingSlotMinutes),
  };
}

export default function SettingsPage() {
  const { updateContractor } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const { data, error, isLoading, mutate } = useSWR<{
    contractor: Contractor;
  }>("/api/settings", fetcher);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [snapshot, setSnapshot] = useState<FormState>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [jobTypeDraft, setJobTypeDraft] = useState("");

  useEffect(() => {
    if (data?.contractor) {
      const next = toForm(data.contractor);
      setForm(next);
      setSnapshot(next);
    }
  }, [data]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const addJobType = () => {
    const value = jobTypeDraft.trim();
    if (!value) return;
    if (form.jobTypes.includes(value)) {
      setJobTypeDraft("");
      return;
    }
    set("jobTypes", [...form.jobTypes, value]);
    setJobTypeDraft("");
  };

  const dirty = JSON.stringify(form) !== JSON.stringify(snapshot);

  const save = async () => {
    setSaving(true);
    try {
      const response = await api<{ contractor: Contractor }>("/api/settings", {
        method: "PUT",
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          serviceArea: form.serviceArea,
          afterHoursStart: form.afterHoursStart,
          afterHoursEnd: form.afterHoursEnd,
          greeting: form.greeting,
          jobTypes: form.jobTypes,
          bookingSlotMinutes: Number(form.bookingSlotMinutes),
        }),
      });
      const next = toForm(response.contractor);
      setForm(next);
      setSnapshot(next);
      updateContractor(response.contractor);
      toast("Settings saved.");
    } catch (saveError) {
      toast(
        saveError instanceof Error
          ? saveError.message
          : "Could not save settings.",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <>
        <PageHeader title="Settings" />
        <div className="max-w-[820px] space-y-5">
          {[0, 1, 2].map((item) => (
            <Skeleton key={item} className="h-[210px] w-full rounded-2xl" />
          ))}
        </div>
      </>
    );
  }

  if (error || !data) {
    return (
      <>
        <PageHeader title="Settings" />
        <div className="max-w-[820px] rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
          <p className="text-[14px] font-semibold text-ink">
            Could not load settings
          </p>
          <button
            type="button"
            onClick={() => void mutate()}
            className="mt-3 rounded-lg bg-navy px-4 py-2 text-[12.5px] font-semibold text-white"
          >
            Try again
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your business details and how the AI answers."
        actions={
          <button
            type="button"
            onClick={() => void save()}
            disabled={saving || !dirty}
            className="inline-flex items-center gap-1.5 rounded-xl bg-navy px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Save size={13} />
            {saving ? "Saving" : dirty ? "Save changes" : "Saved"}
          </button>
        }
      />

      <div className="max-w-[820px] space-y-5 pb-12">
        <Section
          icon={theme === "dark" ? Moon : Sun}
          title="Appearance"
          description="How the dashboard looks on this device."
        >
          <div className="flex items-center justify-between gap-6">
            <p className="max-w-[430px] text-[12px] leading-5 text-muted">
              Dark mode is easier on the eyes for late-night reviews. The choice
              applies right away and is saved in this browser.
            </p>
            <div className="flex shrink-0 rounded-xl border border-line bg-paper/60 p-1">
              {(
                [
                  { value: "light", label: "Light", icon: Sun },
                  { value: "dark", label: "Dark", icon: Moon },
                ] as const
              ).map((option) => {
                const Icon = option.icon;
                const active = theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(option.value)}
                    className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-medium transition-colors ${
                      active
                        ? "bg-surface text-ink shadow-sm ring-1 ring-line"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon size={13} />
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Section>

        <Section
          icon={Building2}
          title="Business"
          description="What the AI says the company is, and where you work."
        >
          <div className="grid grid-cols-2 gap-4">
            <Field label="Business name">
              <input
                value={form.name}
                onChange={(event) => set("name", event.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Office phone">
              <input
                value={form.phone}
                onChange={(event) => set("phone", event.target.value)}
                className={INPUT}
              />
            </Field>
          </div>
          <Field
            label="Service area"
            hint="Cities and neighborhoods the AI can promise a visit to."
            className="mt-4"
          >
            <textarea
              value={form.serviceArea}
              onChange={(event) => set("serviceArea", event.target.value)}
              rows={2}
              className={`${INPUT} resize-none`}
            />
          </Field>
        </Section>

        <Section
          icon={MoonStar}
          title="After hours"
          description="When the AI answers instead of the office."
        >
          <div className="grid grid-cols-3 gap-4">
            <Field label="Opens at">
              <input
                type="time"
                value={form.afterHoursStart}
                onChange={(event) =>
                  set("afterHoursStart", event.target.value)
                }
                className={INPUT}
              />
            </Field>
            <Field label="Closes at">
              <input
                type="time"
                value={form.afterHoursEnd}
                onChange={(event) => set("afterHoursEnd", event.target.value)}
                className={INPUT}
              />
            </Field>
            <Field label="Timezone">
              <div className="flex h-[42px] items-center gap-2 rounded-xl border border-line bg-paper/60 px-3.5 text-[13px] text-muted">
                <Clock3 size={13} />
                Eastern (America/New York)
              </div>
            </Field>
          </div>
        </Section>

        <Section
          icon={MessageSquareText}
          title="Answering"
          description="The greeting and the kinds of jobs you take."
        >
          <Field
            label="Greeting"
            hint="Played after the Florida recording notice."
          >
            <textarea
              value={form.greeting}
              onChange={(event) => set("greeting", event.target.value)}
              rows={3}
              className={`${INPUT} resize-none leading-6`}
            />
          </Field>

          <div className="mt-4">
            <p className="mb-1.5 text-[12px] font-medium text-ink">Job types</p>
            <div className="flex flex-wrap gap-1.5">
              {form.jobTypes.map((jobType) => (
                <span
                  key={jobType}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-paper/60 py-1 pl-2.5 pr-1.5 text-[11.5px] font-medium text-ink"
                >
                  {jobType}
                  <button
                    type="button"
                    onClick={() =>
                      set(
                        "jobTypes",
                        form.jobTypes.filter((item) => item !== jobType),
                      )
                    }
                    className="rounded p-0.5 text-muted hover:bg-surface hover:text-ink"
                    aria-label={`Remove ${jobType}`}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
              {form.jobTypes.length === 0 ? (
                <span className="text-[11.5px] text-muted">
                  No job types yet.
                </span>
              ) : null}
            </div>
            <div className="mt-2.5 flex w-[320px] items-center gap-2">
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2">
                <Wrench size={13} className="text-muted" />
                <input
                  value={jobTypeDraft}
                  onChange={(event) => setJobTypeDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addJobType();
                    }
                  }}
                  placeholder="Add a job type"
                  className="w-full bg-transparent text-[12px] outline-none placeholder:text-muted/60"
                />
              </div>
              <button
                type="button"
                onClick={addJobType}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-2 text-[11.5px] font-semibold text-ink hover:bg-paper"
              >
                <Plus size={12} /> Add
              </button>
            </div>
          </div>
        </Section>

        <Section
          icon={CalendarClock}
          title="Booking slots"
          description="How long each booked job holds on the calendar."
        >
          <Field label="Appointment length" className="w-[260px]">
            <select
              value={form.bookingSlotMinutes}
              onChange={(event) =>
                set("bookingSlotMinutes", event.target.value)
              }
              className={INPUT}
            >
              {["30", "45", "60", "90", "120"].map((value) => (
                <option key={value} value={value}>
                  {value} minutes
                </option>
              ))}
            </select>
          </Field>
        </Section>

        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface/60 px-4 py-3 text-[11.5px] leading-5 text-muted">
          <Info size={14} className="mt-0.5 shrink-0 text-muted/70" />
          Changes save to the database. In this demo they do not change the
          AI&apos;s behavior or the live phone number.
        </div>
      </div>
    </>
  );
}

const INPUT =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-[10px] text-[13px] text-ink outline-none transition-colors placeholder:text-muted/60 focus:border-steel/40 focus:ring-4 focus:ring-steel/10";

function Section({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof Building2;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <header className="flex items-start gap-3 border-b border-line/70 px-6 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-soft text-amber-deep">
          <Icon size={15} />
        </span>
        <div>
          <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">{description}</p>
        </div>
      </header>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[12px] font-medium text-ink">
        {label}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[10.5px] text-muted">{hint}</span>
      ) : null}
    </label>
  );
}
