/**
 * Route-level loading UI — branded spinner shown between server renders.
 * Respects prefers-reduced-motion (animation is disabled via utility).
 */
export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite">
      <span className="relative flex h-14 w-14 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/20 motion-reduce:animate-none" aria-hidden="true" />
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-xl text-primary motion-safe:animate-pulse motion-reduce:animate-none">
          <i className="bi bi-compass" aria-hidden="true" />
        </span>
      </span>
      <p className="text-sm text-muted-foreground">লোড হচ্ছে…</p>
      <span className="sr-only">Loading</span>
    </div>
  );
}
