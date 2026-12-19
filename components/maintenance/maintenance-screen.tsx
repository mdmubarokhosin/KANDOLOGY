import Image from "next/image";
import Link from "next/link";
import { pickText, formatDateTime } from "@/lib/localization";
import { safeParseDate } from "@/lib/utils";
import { MAINTENANCE_DEFAULTS } from "@/lib/maintenance";
import { CountdownTimer } from "./countdown-timer";
import { cn } from "@/lib/utils";
import type { Content, Lang, MaintenanceConfig } from "@/lib/types";

interface MaintenanceScreenProps {
  content: Content;
  lang: Lang;
  /** True when rendered on the /maintenance route while mode is OFF (design preview). */
  preview?: boolean;
}

/** Premium full-screen maintenance experience — content from kandology.json. */
export function MaintenanceScreen({ content, lang, preview = false }: MaintenanceScreenProps) {
  const m: MaintenanceConfig = content.maintenance;
  const title = pickText(m.title, lang) || pickText(MAINTENANCE_DEFAULTS.title, lang);
  const message = pickText(m.message, lang) || pickText(MAINTENANCE_DEFAULTS.message, lang);
  const otherLang: Lang = lang === "bn" ? "en" : "bn";
  const titleOther = pickText(m.title, otherLang) || pickText(MAINTENANCE_DEFAULTS.title, otherLang);
  const logoAlt = pickText(content.branding.logoAlt, lang) || content.site.name;

  const endTs = m.showCountdown ? safeParseDate(m.estimatedEndTime) : null;
  const showCountdown = endTs !== null && endTs > Date.now();

  return (
    <div className="relative flex min-h-[80vh] items-center justify-center overflow-hidden px-4 py-16">
      {/* Background */}
      {m.coverImage && (
        <div aria-hidden="true" className="absolute inset-0">
          <Image src={m.coverImage} alt="" fill priority sizes="100vw" className="object-cover opacity-20 saturate-50" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/80 to-background" />
        </div>
      )}
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-40 h-[36rem] w-[36rem] animate-glow-pulse rounded-full bg-primary/20 blur-3xl motion-reduce:animate-none" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-48 -left-32 h-[40rem] w-[40rem] animate-glow-pulse rounded-full bg-secondary/80 blur-3xl motion-reduce:animate-none [animation-delay:3s]" />

      <div className="relative z-10 w-full max-w-2xl rounded-3xl border border-primary/25 bg-card/90 p-8 text-center shadow-2xl shadow-black/50 backdrop-blur md:p-12">
        {preview && (
          <p className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs font-medium text-primary">
            <i className="bi bi-eye" aria-hidden="true" />
            {lang === "bn" ? "প্রিভিউ মোড" : "Preview mode"} — {lang === "bn" ? "রক্ষণাবেক্ষণ মোড বন্ধ আছে" : "maintenance mode is off"}
          </p>
        )}

        {m.logo && (
          <Image src={m.logo} alt={logoAlt} width={200} height={200} className="mx-auto h-20 w-auto" priority />
        )}

        <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-full border border-destructive/40 bg-destructive/10 px-4 py-1.5 text-sm text-destructive">
          <span className="h-2 w-2 animate-pulse rounded-full bg-destructive motion-reduce:animate-none" />
          {lang === "bn" ? "সাময়িক রক্ষণাবেক্ষণ" : "Temporary maintenance"}
        </div>

        <h1 className="mt-5 text-3xl font-bold leading-tight md:text-4xl">{title}</h1>
        <p className="font-en mt-2 text-sm text-muted-foreground">{titleOther}</p>

        <p className="mx-auto mt-5 max-w-lg leading-8 text-foreground/85">{message}</p>

        {showCountdown && (
          <div className="mt-8">
            <p className="mb-3 text-sm text-muted-foreground">
              {lang === "bn" ? "আনুমানিক সমাপ্তি:" : "Estimated completion:"}{" "}
              <span className="text-foreground">{formatDateTime(m.estimatedEndTime, lang)}</span>
            </p>
            <CountdownTimer endTime={endTs} lang={lang} />
          </div>
        )}

        {m.showSocialLinks && content.socialLinks.length > 0 && (
          <div className="mt-8">
            <p className="mb-3 text-sm text-muted-foreground">{lang === "bn" ? "আমাদের ফলো করুন" : "Follow us"}</p>
            <div className="flex justify-center gap-2.5">
              {content.socialLinks.map((social) => (
                <a
                  key={social.id}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.platform}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/60 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <i className={cn("bi", social.icon)} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        )}

        {m.showContact && content.contact.email && (
          <p className="mt-6 text-sm text-muted-foreground">
            <i className="bi bi-envelope me-1.5" aria-hidden="true" />
            <a href={`mailto:${content.contact.email}`} className="text-primary hover:underline">
              {content.contact.email}
            </a>
          </p>
        )}

        <p className="mt-8 text-xs text-muted-foreground">
          <Link href={`/${lang}`} className="underline-offset-2 hover:underline">
            {content.site.name} — {lang === "bn" ? "হোমপেজ" : "Homepage"}
          </Link>
        </p>
      </div>
    </div>
  );
}
