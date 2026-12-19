import { cn } from "@/lib/utils";
import { Reveal } from "@/components/animations/reveal";
import type { Lang } from "@/lib/types";

interface SectionHeadingProps {
  lang: Lang;
  title: string;
  subtitle?: string;
  align?: "left" | "center";
  className?: string;
  action?: { label: string; href: string };
}

/** Consistent section title with optional subtitle and "view all" action. */
export function SectionHeading({ lang, title, subtitle, align = "left", className, action }: SectionHeadingProps) {
  return (
    <Reveal className={cn("mb-8 flex flex-wrap items-end justify-between gap-4", align === "center" && "flex-col items-center text-center", className)}>
      <div className={cn(align === "center" && "flex flex-col items-center")}>
        <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          <span className="me-2 inline-block h-6 w-1.5 rounded-full bg-primary align-middle" aria-hidden="true" />
          {title}
        </h2>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">{subtitle}</p>}
      </div>
      {action && (
        <a
          href={action.href}
          hrefLang={lang === "bn" ? "bn-BD" : "en"}
          className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary/80"
        >
          {action.label}
          <i className="bi bi-arrow-right text-xs transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </a>
      )}
    </Reveal>
  );
}
