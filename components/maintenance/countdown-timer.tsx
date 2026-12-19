"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/lib/types";

interface CountdownTimerProps {
  /** Target epoch ms. */
  endTime: number;
  lang: Lang;
}

/** Maintenance countdown — plain JS, no animation library. */
export function CountdownTimer({ endTime, lang }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(() => Math.max(0, endTime - Date.now()));

  useEffect(() => {
    const tick = () => setRemaining(Math.max(0, endTime - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endTime]);

  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  const units: { value: string; label: string }[] = [
    { value: String(days), label: lang === "bn" ? "দিন" : "days" },
    { value: pad(hours), label: lang === "bn" ? "ঘণ্টা" : "hours" },
    { value: pad(minutes), label: lang === "bn" ? "মিনিট" : "min" },
    { value: pad(seconds), label: lang === "bn" ? "সেকেন্ড" : "sec" },
  ];

  return (
    <div className="flex items-center justify-center gap-2.5" role="timer" aria-live="off">
      {units.map((unit) => (
        <div key={unit.label} className="flex min-w-16 flex-col items-center rounded-xl border border-primary/30 bg-card/70 px-3 py-2.5 backdrop-blur">
          <span className="font-en text-2xl font-bold tabular-nums text-primary">{unit.value}</span>
          <span className="mt-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">{unit.label}</span>
        </div>
      ))}
    </div>
  );
}
