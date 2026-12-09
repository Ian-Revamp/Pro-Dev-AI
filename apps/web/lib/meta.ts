import type { CallStatus, Category, ConversationMode } from "./types";

export const CATEGORY_META: Record<
  Category,
  { label: string; badge: string; dot: string; soft: string }
> = {
  urgent: {
    label: "Urgent",
    badge: "bg-amber text-navy",
    dot: "bg-amber",
    soft: "bg-amber-soft text-amber-deep",
  },
  safety: {
    label: "Safety",
    badge: "bg-danger-solid text-white",
    dot: "bg-danger",
    soft: "bg-danger-soft text-danger",
  },
  routine: {
    label: "Routine",
    badge: "bg-navy text-white",
    dot: "bg-navy",
    soft: "bg-steel-soft text-steel",
  },
  question: {
    label: "Question",
    badge: "bg-chip text-ink",
    dot: "bg-muted",
    soft: "bg-chip text-ink",
  },
  spam: {
    label: "Spam",
    badge: "bg-chip text-muted",
    dot: "bg-muted",
    soft: "bg-chip text-muted",
  },
};

export const STATUS_META: Record<
  CallStatus,
  { label: string; className: string; dot: string }
> = {
  new: {
    label: "Needs attention",
    className: "bg-amber-soft text-amber-deep",
    dot: "bg-amber",
  },
  called_back: {
    label: "Called back",
    className: "bg-steel-soft text-steel",
    dot: "bg-steel",
  },
  handled: {
    label: "Handled",
    className: "bg-success-soft text-success",
    dot: "bg-success",
  },
};

export const MODE_META: Record<
  ConversationMode,
  { label: string; className: string }
> = {
  ai: {
    label: "AI",
    className: "bg-steel-soft text-steel border-steel-line",
  },
  staff: {
    label: "Staff",
    className: "bg-amber-soft text-amber-deep border-amber/30",
  },
};
