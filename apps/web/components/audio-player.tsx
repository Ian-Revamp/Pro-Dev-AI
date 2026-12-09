"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { clockLabel } from "@/lib/format";

const BARS = Array.from({ length: 54 }, (_, index) => {
  const wave = Math.abs(Math.sin(index * 1.7));
  const wave2 = Math.abs(Math.cos(index * 0.53));
  return 5 + Math.round(wave * 16 + wave2 * 7);
});

export function AudioPlayer({
  src,
  durationSeconds,
}: {
  src: string | null;
  durationSeconds: number;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(durationSeconds || 0);

  useEffect(() => {
    setPlaying(false);
    setCurrent(0);
    setDuration(durationSeconds || 0);
  }, [src, durationSeconds]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play();
    else audio.pause();
  };

  const seek = (event: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    setCurrent(ratio * duration);
  };

  const progress = duration ? Math.min(1, current / duration) : 0;

  return (
    <div className="rounded-xl border border-line bg-paper/60 p-3.5">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={toggle}
          disabled={!src}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy text-white transition-colors hover:bg-navy-soft disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={playing ? "Pause recording" : "Play recording"}
        >
          {playing ? (
            <Pause size={16} fill="currentColor" />
          ) : (
            <Play size={16} fill="currentColor" className="ml-0.5" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div
            className="flex h-8 cursor-pointer items-center gap-[2.5px]"
            onClick={seek}
            role="presentation"
          >
            {BARS.map((height, index) => {
              const active = index / BARS.length <= progress;
              return (
                <span
                  key={index}
                  className={`w-full rounded-full transition-colors ${
                    active ? "bg-amber" : "bg-line-strong"
                  }`}
                  style={{ height }}
                />
              );
            })}
          </div>
          <div className="mt-1 flex items-center justify-between text-[10.5px] font-medium tabular-nums text-muted">
            <span>{clockLabel(current)}</span>
            <span>{clockLabel(duration)}</span>
          </div>
        </div>
      </div>
      {src ? (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setCurrent(0);
          }}
          onTimeUpdate={(event) =>
            setCurrent(event.currentTarget.currentTime)
          }
          onLoadedMetadata={(event) => {
            if (Number.isFinite(event.currentTarget.duration)) {
              setDuration(event.currentTarget.duration);
            }
          }}
        />
      ) : null}
    </div>
  );
}
