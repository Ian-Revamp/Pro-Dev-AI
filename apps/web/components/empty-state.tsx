import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "px-6 py-12" : "px-6 py-20"
      }`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-paper text-muted">
        <Icon size={22} strokeWidth={1.7} />
      </div>
      <p className="mt-4 text-[15px] font-semibold text-ink">{title}</p>
      {description ? (
        <p className="mt-1 max-w-[320px] text-[13px] leading-5 text-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
