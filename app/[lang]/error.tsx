"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Error boundary for the [lang] segment — bilingual retry/home actions.
 */
export default function LangError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
      <p className="font-en text-6xl font-bold text-destructive/80">Oops!</p>
      <h1 className="mt-4 text-2xl font-bold md:text-3xl">
        কিছু একটা সমস্যা হয়েছে
        <span className="mt-1 block font-en text-base font-normal text-muted-foreground">Something went wrong</span>
      </h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
        পেজটি দেখানোর সময় একটি ত্রুটি ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।
        <span className="block font-en text-xs opacity-80">An error occurred while rendering this page. Please retry.</span>
      </p>
      {error.digest && <p className="mt-2 text-xs text-muted-foreground/70">Ref: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset} className="gap-2">
          <i className="bi bi-arrow-clockwise" aria-hidden="true" />
          আবার চেষ্টা / Retry
        </Button>
        <Link
          href="/bn"
          className="inline-flex items-center gap-2 rounded-lg border border-primary/50 px-5 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
        >
          <i className="bi bi-house" aria-hidden="true" />
          হোম / Home
        </Link>
      </div>
    </div>
  );
}
