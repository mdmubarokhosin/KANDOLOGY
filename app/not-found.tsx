import Link from "next/link";
import { getContent } from "@/lib/content";
import { pickText } from "@/lib/localization";
/**
 * 404 page for the [lang] segment. The language of the failed URL is not
 * reliably available here, so the page renders bilingually (Bangla first,
 * English second) with links for both homepages.
 */
export default function NotFound() {
  const content = getContent();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
      <p className="font-en text-7xl font-bold text-primary/90">404</p>
      <h1 className="mt-4 text-2xl font-bold md:text-3xl">
        {content
          ? pickText({ bn: "পাতাটি খুঁজে পাওয়া যায়নি", en: "Page not found" }, "bn")
          : "404"}
        <span className="mt-1 block font-en text-base font-normal text-muted-foreground">Page not found</span>
      </h1>
      <p className="mt-3 max-w-md text-sm leading-7 text-muted-foreground">
        ঠিকানা ভুল হতে পারে অথবা পাতাটি সরানো হয়েছে।
        <span className="block font-en text-xs opacity-80">
          The address may be wrong or the page may have moved.
        </span>
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/bn"
          hrefLang="bn-BD"
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <i className="bi bi-house" aria-hidden="true" />
          হোমে ফিরুন
        </Link>
        <Link
          href="/en"
          hrefLang="en"
          className="font-en inline-flex items-center gap-2 rounded-lg border border-primary/50 px-5 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
        >
          <i className="bi bi-house" aria-hidden="true" />
          Back to home
        </Link>
        <Link
          href="/bn/categories"
          className="inline-flex items-center gap-2 rounded-lg border border-border px-5 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <i className="bi bi-compass" aria-hidden="true" />
          বিভাগসমূহ / Categories
        </Link>
      </div>
    </div>
  );
}
