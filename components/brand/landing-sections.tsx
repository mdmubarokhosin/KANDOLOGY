import Image from "next/image";
import Link from "next/link";
import { SectionHeading } from "@/components/shared/section-heading";
import { Reveal, RevealStagger, RevealItem } from "@/components/animations/reveal";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ContactForm } from "@/components/shared/contact-form";
import { pickText, localizedPath } from "@/lib/localization";
import { cn } from "@/lib/utils";
import { getActiveCategories } from "@/lib/categories";
import type { Content, FaqItem, Lang, LandingSection } from "@/lib/types";

/** Landing page section renderer — driven by pages.*.sections in kandology.json. */
export function LandingSections({
  content,
  lang,
  page,
}: {
  content: Content;
  lang: Lang;
  page: "about" | "story" | "purpose" | "mission" | "vision" | "categories" | "philosophy" | "values" | "community" | "faq" | "contact";
}) {
  const landing = content.pages?.[page];
  if (!landing) return null;
  const sections = (landing.sections ?? []).filter((s) => s.enabled !== false);
  return (
    <>
      {sections.map((section, index) => (
        <LandingSectionView key={section.id} section={section} content={content} lang={lang} index={index} />
      ))}
    </>
  );
}

function LandingSectionView({ section, content, lang, index }: { section: LandingSection; content: Content; lang: Lang; index: number }) {
  const title = pickText(section.title, lang);
  const subtitle = pickText(section.subtitle, lang);
  const body = pickText(section.body, lang);
  const alternating = index % 2 === 1;

  switch (section.type) {
    case "hero":
      return (
        <section className="relative overflow-hidden py-20 md:py-28">
          {section.image && (
            <div className="absolute inset-0" aria-hidden="true">
              <Image src={section.image} alt="" fill priority sizes="100vw" className="object-cover opacity-20 saturate-50" />
              <div className="absolute inset-0 bg-gradient-to-b from-background/50 via-background/75 to-background" />
            </div>
          )}
          <div aria-hidden="true" className="pointer-events-none absolute -top-32 right-0 h-96 w-96 animate-glow-pulse rounded-full bg-primary/20 blur-3xl motion-reduce:animate-none" />
          <div className="container relative z-10 max-w-3xl text-center">
            <Reveal>
              <h1 className="text-balance text-4xl font-bold leading-tight md:text-5xl">{title}</h1>
              {subtitle && <p className="mt-4 text-lg text-primary/90">{subtitle}</p>}
              {body && <p className="mx-auto mt-5 max-w-2xl leading-8 text-muted-foreground">{body}</p>}
            </Reveal>
          </div>
        </section>
      );

    case "richText":
      return (
        <section className={cn("py-14", alternating && "bg-card/40")}>
          <div className="container max-w-3xl">
            <Reveal>
              {title && (
                <h2 className="mb-6 text-2xl font-bold md:text-3xl">
                  <span className="me-2 inline-block h-6 w-1.5 rounded-full bg-primary align-middle" aria-hidden="true" />
                  {title}
                </h2>
              )}
              {subtitle && <p className="mb-4 text-primary/90">{subtitle}</p>}
              <div className="space-y-5">
                {(section.paragraphs ?? []).map((paragraph, i) => (
                  <p key={i} className="text-pretty leading-8 text-foreground/90">
                    {pickText(paragraph, lang)}
                  </p>
                ))}
                {!section.paragraphs && body && <p className="text-pretty leading-8 text-foreground/90">{body}</p>}
              </div>
            </Reveal>
          </div>
        </section>
      );

    case "features":
      return (
        <section className={cn("py-14", alternating && "bg-card/40")}>
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(section.items ?? []).map((item, i) => {
                const inner = (
                  <div className="flex h-full flex-col items-center gap-2.5 rounded-xl border border-border bg-card p-5 text-center transition-all hover:-translate-y-1 hover:border-primary/40">
                    {item.icon && (
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-xl text-primary" aria-hidden="true">
                        <i className={cn("bi", item.icon.replace(/^bi\s+/, ""))} />
                      </span>
                    )}
                    <h3 className="text-base font-semibold leading-snug">{pickText(item.title, lang)}</h3>
                    {item.description && <p className="text-sm leading-6 text-muted-foreground">{pickText(item.description, lang)}</p>}
                  </div>
                );
                return (
                  <RevealItem key={item.id ?? i} className="h-full">
                    {item.href ? (
                      <Link href={localizedPath(item.href, lang)} className="block h-full">
                        {inner}
                      </Link>
                    ) : (
                      inner
                    )}
                  </RevealItem>
                );
              })}
            </RevealStagger>
          </div>
        </section>
      );

    case "imageText":
      return (
        <section className="py-14">
          <div className="container grid items-center gap-10 md:grid-cols-2 md:gap-14">
            <Reveal className={cn(section.imageSide === "right" ? "md:order-1" : "md:order-2")}>
              <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
              <p className="mt-4 leading-8 text-muted-foreground">{body}</p>
              {section.cta && (
                <Button asChild variant="outline" className="mt-6 gap-2 border-primary/50 hover:bg-primary/10 hover:text-primary">
                  <a href={localizedPath(section.cta.href, lang)}>
                    {pickText(section.cta.label, lang)}
                    <i className="bi bi-arrow-right text-sm" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </Reveal>
            {section.image && (
              <Reveal delay={0.12} className={cn(section.imageSide === "right" ? "md:order-2" : "md:order-1")}>
                <div className="overflow-hidden rounded-2xl border border-border glow-ring">
                  <Image src={section.image} alt={title || ""} width={800} height={533} className="aspect-[3/2] w-full object-cover" sizes="(max-width: 768px) 100vw, 560px" />
                </div>
              </Reveal>
            )}
          </div>
        </section>
      );

    case "values":
      return (
        <section className={cn("py-14", alternating && "bg-card/40")}>
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(section.items ?? []).map((item, i) => (
                <RevealItem key={item.id ?? i} className="h-full">
                  <div className="h-full rounded-xl border border-border bg-card p-5 text-center transition-colors hover:border-primary/40">
                    {item.icon && <i className={cn("bi mx-auto mb-3 block w-fit text-2xl text-primary", item.icon.replace(/^bi\s+/, ""))} aria-hidden="true" />}
                    <h3 className="text-base font-semibold">{pickText(item.title, lang)}</h3>
                    {item.description && <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{pickText(item.description, lang)}</p>}
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>
      );

    case "quote":
      return (
        <section className="py-14">
          <div className="container max-w-3xl">
            <Reveal>
              <blockquote className="rounded-2xl border border-primary/25 bg-card px-8 py-10 text-center">
                <i className="bi bi-quote mb-3 block text-4xl text-primary" aria-hidden="true" />
                <p className="text-pretty text-xl leading-9 text-foreground/95">{body}</p>
              </blockquote>
            </Reveal>
            {section.cta && (
              <div className="mt-6 text-center">
                <Button asChild variant="outline" className="gap-2 border-primary/50 hover:bg-primary/10 hover:text-primary">
                  <a href={localizedPath(section.cta.href, lang)}>
                    {pickText(section.cta.label, lang)}
                    <i className="bi bi-arrow-right text-sm" aria-hidden="true" />
                  </a>
                </Button>
              </div>
            )}
          </div>
        </section>
      );

    case "steps":
      return (
        <section className={cn("py-14", alternating && "bg-card/40")}>
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="mx-auto grid max-w-4xl gap-4 md:grid-cols-3">
              {(section.items ?? []).map((item, i) => (
                <RevealItem key={item.id ?? i} className="h-full">
                  <div className="h-full rounded-xl border border-border bg-card p-5 text-center">
                    {item.icon && <i className={cn("bi mx-auto mb-3 block w-fit text-2xl text-primary", item.icon.replace(/^bi\s+/, ""))} aria-hidden="true" />}
                    <h3 className="text-base font-semibold leading-snug">{pickText(item.title, lang)}</h3>
                    {item.description && <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{pickText(item.description, lang)}</p>}
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>
      );

    case "timeline": {
      const chapters = section.timelineItems ?? [];
      return (
        <section className={cn("py-14", alternating && "bg-card/40")}>
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <div className="relative mx-auto max-w-3xl">
              <span className="absolute inset-y-0 start-[19px] w-px bg-border md:start-[27px]" aria-hidden="true" />
              <RevealStagger className="space-y-8">
                {chapters.map((chapter, i) => (
                  <RevealItem key={chapter.id ?? i}>
                    <div className="flex gap-5">
                      <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-card text-primary md:h-14 md:w-14">
                        <i className={cn("bi text-lg", chapter.icon ?? "bi-bookmark-star")} aria-hidden="true" />
                      </span>
                      <div className="flex-1 rounded-xl border border-border bg-card p-5 text-center">
                        {chapter.label && (
                          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-primary">{pickText(chapter.label, lang)}</p>
                        )}
                        <h3 className="text-lg font-semibold leading-snug">{pickText(chapter.title, lang)}</h3>
                        {chapter.description && (
                          <p className="mt-2 leading-7 text-muted-foreground">{pickText(chapter.description, lang)}</p>
                        )}
                      </div>
                    </div>
                  </RevealItem>
                ))}
              </RevealStagger>
            </div>
          </div>
        </section>
      );
    }

    case "categories": {
      const categories = getActiveCategories(content);
      return (
        <section className="py-14">
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <RevealItem key={category.id}>
                  <div className="group flex h-full flex-col items-center gap-2 rounded-xl border border-border bg-card p-5 text-center transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
                    {category.image && (
                      <div className="relative mb-2 aspect-[5/2] w-full overflow-hidden rounded-lg">
                        <Image src={category.image} alt={pickText(category.name, lang)} fill className="object-cover" sizes="(max-width: 768px) 100vw, 400px" />
                      </div>
                    )}
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundColor: `${category.color ?? "#F5B82E"}1f`, color: category.color ?? "#F5B82E" }}
                      aria-hidden="true"
                    >
                      <i className={cn("bi", category.icon.replace(/^bi\s+bi-/, "bi-"))} />
                    </span>
                    <h3 className="mt-1 text-lg font-semibold leading-snug">{pickText(category.name, lang)}</h3>
                    <p className="font-en text-xs text-muted-foreground">{pickText(category.name, lang === "bn" ? "en" : "bn")}</p>
                    <p className="text-sm leading-6 text-muted-foreground">{pickText(category.description, lang)}</p>
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>
      );
    }

    case "faq": {
      const faqItems = ((content.pages?.faq as { items?: FaqItem[] } | undefined)?.items ?? []) as FaqItem[];
      // Group by optional bilingual category label (order of first appearance).
      const groups: { label: string; items: FaqItem[] }[] = [];
      for (const item of faqItems) {
        const label = pickText(item.category, lang) || (lang === "bn" ? "সাধারণ" : "General");
        const existing = groups.find((g) => g.label === label);
        if (existing) existing.items.push(item);
        else groups.push({ label, items: [item] });
      }
      return (
        <section className="py-14">
          <div className="container max-w-3xl">
            <SectionHeading lang={lang} title={title || (lang === "bn" ? "সাধারণ জিজ্ঞাসা" : "Frequently Asked Questions")} subtitle={subtitle} align="center" />
            {groups.map((group, gi) => (
              <Reveal key={gi} delay={gi * 0.05} className="mt-8 first:mt-0">
                {groups.length > 1 && (
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-primary">
                    <i className="bi bi-bookmark-star" aria-hidden="true" />
                    {group.label}
                  </h3>
                )}
                <Accordion type="single" collapsible className="w-full">
                  {group.items.map((item) => (
                    <AccordionItem key={item.id} value={item.id}>
                      <AccordionTrigger>{pickText(item.question, lang)}</AccordionTrigger>
                      <AccordionContent className="leading-7">{pickText(item.answer, lang)}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </Reveal>
            ))}
          </div>
        </section>
      );
    }

    case "contact":
      return (
        <section className="py-14">
          <div className="container max-w-4xl">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <Reveal>
              <div className="grid gap-6 md:grid-cols-[1fr_1.3fr]">
                <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-center">
                  {content.contact.email && (
                    <p className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
                      <i className="bi bi-envelope text-primary" aria-hidden="true" />
                      <a href={`mailto:${content.contact.email}`} className="break-all hover:text-primary hover:underline">
                        {content.contact.email}
                      </a>
                    </p>
                  )}
                  {content.contact.address && (
                    <p className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
                      <i className="bi bi-geo-alt text-primary" aria-hidden="true" />
                      {pickText(content.contact.address, lang)}
                    </p>
                  )}
                  {content.contact.responseTime && (
                    <p className="flex min-w-0 flex-wrap items-start justify-center gap-x-3 gap-y-1 text-sm">
                      <i className="bi bi-clock-history mt-0.5 text-primary" aria-hidden="true" />
                      <span>{pickText(content.contact.responseTime, lang)}</span>
                    </p>
                  )}
                  {content.contact.facebookPage && (
                    <p className="flex min-w-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
                      <i className="bi bi-facebook text-primary" aria-hidden="true" />
                      <a href={content.contact.facebookPage} target="_blank" rel="noopener noreferrer" className="hover:text-primary hover:underline">
                        {lang === "bn" ? "ফেসবুক পেজ" : "Facebook page"}
                      </a>
                    </p>
                  )}
                </div>
                <div className="rounded-xl border border-border bg-card p-6">
                  <ContactForm lang={lang} ui={content.ui[lang]} fallbackEmail={content.contact.email} />
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      );

    case "social":
      return (
        <section className={cn("py-14", alternating && "bg-card/40")}>
          <div className="container text-center">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="flex flex-wrap justify-center gap-3">
              {content.socialLinks.map((social) => (
                <RevealItem key={social.id}>
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-full border border-border bg-card px-5 py-3 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary"
                  >
                    <i className={cn("bi text-lg", social.icon)} aria-hidden="true" />
                    {social.platform}
                  </a>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>
      );

    case "cta":
      return (
        <section className="py-16">
          <div className="container">
            <Reveal className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-secondary/70 to-card p-8 text-center md:p-12">
              <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/15 blur-3xl" />
              <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
              {body && <p className="mx-auto mt-3 max-w-2xl leading-8 text-muted-foreground">{body}</p>}
              {section.cta && (
                <Button asChild size="lg" className="mt-7 gap-2 shadow-lg shadow-primary/25">
                  <a href={localizedPath(section.cta.href, lang)}>
                    {pickText(section.cta.label, lang)}
                    <i className="bi bi-arrow-right text-sm" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </Reveal>
          </div>
        </section>
      );

    default:
      return null;
  }
}
