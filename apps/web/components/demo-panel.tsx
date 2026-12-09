"use client";

import {
  AlertTriangle,
  CalendarCheck2,
  Flame,
  Loader2,
  MessageSquareText,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useToast } from "@/components/toast";

type DemoType = "urgent" | "safety" | "routine" | "text";

const ACTIONS: Array<{
  type: DemoType;
  label: string;
  icon: typeof AlertTriangle;
  toast: string;
}> = [
  {
    type: "urgent",
    label: "Simulate urgent call",
    icon: AlertTriangle,
    toast: "Urgent call added. AC out, elderly homeowner, 94 degrees inside.",
  },
  {
    type: "safety",
    label: "Simulate safety call",
    icon: Flame,
    toast: "Safety call added. Homeowner smells gas.",
  },
  {
    type: "routine",
    label: "Simulate routine call",
    icon: CalendarCheck2,
    toast: "Routine call added. Maintenance visit booked.",
  },
  {
    type: "text",
    label: "Simulate incoming text",
    icon: MessageSquareText,
    toast: "Incoming text added. Customer asks about tomorrow.",
  },
];

export function DemoPanel() {
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const toast = useToast();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setVisible(params.get("demo") === "1");
  }, []);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 5000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  if (!visible) return null;

  const run = async (type: DemoType, message: string) => {
    setBusy(type);
    try {
      await api("/api/demo/simulate", {
        method: "POST",
        body: JSON.stringify({ type }),
      });
      toast(message);
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Demo action failed.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setBusy("reset");
    try {
      await api("/api/demo/reset", { method: "POST" });
      toast("Demo data reset to the seeded overnight.");
      setConfirmReset(false);
    } catch (error) {
      toast(
        error instanceof Error ? error.message : "Reset failed.",
        "error",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {open ? (
        <div className="w-[332px] overflow-hidden rounded-2xl border border-navy-line bg-navy text-white shadow-lift animate-rise-in">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={14} className="text-amber" />
              <span className="text-[12.5px] font-semibold tracking-wide">
                Demo controls
              </span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/50">
                ?demo=1
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-white/50 hover:bg-white/10 hover:text-white"
              aria-label="Close demo controls"
            >
              <X size={14} />
            </button>
          </div>

          <div className="space-y-1.5 p-3">
            {ACTIONS.map((action) => {
              const Icon = action.icon;
              const loading = busy === action.type;
              return (
                <button
                  key={action.type}
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => run(action.type, action.toast)}
                  className="flex w-full items-center gap-2.5 rounded-lg bg-white/[0.07] px-3 py-2.5 text-left text-[12.5px] font-medium text-white/90 transition-colors hover:bg-white/[0.12] disabled:opacity-40"
                >
                  {loading ? (
                    <Loader2 size={15} className="animate-spin text-amber" />
                  ) : (
                    <Icon size={15} className="text-amber" />
                  )}
                  {action.label}
                </button>
              );
            })}

            <div className="pt-1.5">
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={reset}
                className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-[12.5px] font-medium transition-colors disabled:opacity-40 ${
                  confirmReset
                    ? "border-danger/60 bg-danger/20 text-white"
                    : "border-white/15 text-white/60 hover:bg-white/[0.07] hover:text-white/90"
                }`}
              >
                {busy === "reset" ? (
                  <Loader2 size={15} className="animate-spin text-amber" />
                ) : (
                  <RotateCcw size={15} />
                )}
                {confirmReset
                  ? "Click again to reset demo data"
                  : "Reset demo data"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-navy px-4 py-2.5 text-[12.5px] font-semibold text-white shadow-lift transition-transform hover:-translate-y-0.5"
        >
          <span className="h-2 w-2 rounded-full bg-amber animate-pulse-soft" />
          Demo controls
        </button>
      )}
    </div>
  );
}
