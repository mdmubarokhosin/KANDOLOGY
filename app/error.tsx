"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Root error boundary. Client-side runtime errors render here instead
 * of a blank screen; the visitor can retry or go home.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center p-6 text-foreground">
        <div className="max-w-md space-y-5 text-center">
          <i className="bi bi-bug text-4xl text-destructive" aria-hidden="true" />
          <h1 className="text-2xl font-bold">কিছু একটা সমস্যা হয়েছে</h1>
          <p className="text-sm leading-7 text-muted-foreground">
            দুঃখিত — পেজটি দেখানোর সময় একটি ত্রুটি ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।
            <span className="mt-1 block font-en opacity-80">Something went wrong. Please try again.</span>
          </p>
          {error.digest && <p className="text-xs text-muted-foreground/70">Ref: {error.digest}</p>}
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={reset} className="gap-2">
              <i className="bi bi-arrow-clockwise" aria-hidden="true" />
              আবার চেষ্টা করুন
            </Button>
            <Button asChild variant="outline" className="gap-2 border-primary/50 hover:bg-primary/10 hover:text-primary">
              <Link href="/bn">
                <i className="bi bi-house" aria-hidden="true" />
                হোমে ফিরুন
              </Link>
            </Button>
          </div>
        </div>
    </div>
  );
}
