import { Sparkles, UserRound } from "lucide-react";
import { CATEGORY_META, MODE_META, STATUS_META } from "@/lib/meta";
import type { CallStatus, Category, ConversationMode } from "@/lib/types";

export function CategoryBadge({
  category,
  className = "",
}: {
  category: Category | null;
  className?: string;
}) {
  if (!category) return null;
  const meta = CATEGORY_META[category];
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-[3px] text-[10.5px] font-semibold uppercase tracking-[0.06em] ${meta.badge} ${className}`}
    >
      {meta.label}
    </span>
  );
}

export function StatusBadge({ status }: { status: CallStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function ModeBadge({ mode }: { mode: ConversationMode }) {
  const meta = MODE_META[mode];
  const Icon = mode === "ai" ? Sparkles : UserRound;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-[2px] text-[10.5px] font-semibold uppercase tracking-[0.05em] ${meta.className}`}
    >
      <Icon size={10} strokeWidth={2.5} />
      {meta.label}
    </span>
  );
}
