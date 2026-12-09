import { Sparkles } from "lucide-react";
import { formatTime } from "@/lib/format";
import type { TranscriptTurn } from "@/lib/types";

export function Transcript({
  turns,
  timezone,
}: {
  turns: TranscriptTurn[];
  timezone: string;
}) {
  if (!turns.length) {
    return (
      <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-[12.5px] text-muted">
        No transcript was captured for this call.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {turns.map((turn, index) => {
        const isAi = turn.speaker === "ai";
        return (
          <div
            key={`${index}-${turn.speaker}`}
            className={`flex ${isAi ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-[1.6] ${
                isAi
                  ? "rounded-br-md bg-navy text-white/95 dark:bg-[#1B2E4B]"
                  : "rounded-bl-md border border-line bg-surface text-ink"
              }`}
            >
              <div
                className={`mb-1 flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] ${
                  isAi ? "text-amber" : "text-muted"
                }`}
              >
                {isAi ? (
                  <>
                    <Sparkles size={10} /> AI
                  </>
                ) : (
                  "Caller"
                )}
                {turn.at ? (
                  <span
                    className={`font-normal normal-case tracking-normal ${
                      isAi ? "text-white/40" : "text-muted/70"
                    }`}
                  >
                    {formatTime(turn.at, timezone)}
                  </span>
                ) : null}
              </div>
              {turn.text}
            </div>
          </div>
        );
      })}
    </div>
  );
}
