import Image from "next/image";
import Link from "next/link";
import { HomeHero } from "./home-hero";
import { SectionHeading } from "@/components/shared/section-heading";
import { Reveal, RevealStagger, RevealItem } from "@/components/animations/reveal";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { pickText, localizedPath } from "@/lib/localization";
import { cn } from "@/lib/utils";
import { getActiveCategories } from "@/lib/categories";
import type { Content, HomeSection, Lang } from "@/lib/types";

/** Homepage section renderer — driven by homepage.sections in kandology.json. */
export function HomepageSections({ content, lang }: { content: Content; lang: Lang }) {
  const sections = content.homepage.sections.filter((s) => s.enabled !== false);
  return (
    <>
      {sections.map((section, index) => (
        <HomepageSection key={section.id} section={section} content={content} lang={lang} position={index} />
      ))}
    </>
  );
}

function HomepageSection({ section, content, lang, position }: { section: HomeSection; content: Content; lang: Lang; position: number }) {
  const title = pickText(section.title, lang);
  const subtitle = pickText(section.subtitle, lang);
  const body = pickText(section.body, lang);
  const alternating = position % 2 === 1;
  const viewAll = lang === "bn" ? "সব দেখুন" : "View all";

  switch (section.type) {
    case "hero": {
      const primary = section.cta
        ? { label: pickText(section.cta.label, lang), href: localizedPath(section.cta.href, lang) }
        : { label: lang === "bn" ? "কাণ্ডোলজি ঘুরে দেখুন" : "Explore KANDOLOGY", href: `/${lang}/about` };
      const secondary = section.ctaSecondary
        ? { label: pickText(section.ctaSecondary.label, lang), href: localizedPath(section.ctaSecondary.href, lang) }
        : { label: lang === "bn" ? "আমরা যা কভার করি" : "What We Cover", href: `/${lang}/categories` };
      return (
        <HomeHero
          lang={lang}
          logo={content.branding.logo}
          logoAlt={pickText(content.branding.logoAlt, lang)}
          siteNameBn={content.site.nameBn}
          coverImage={section.image || content.branding.coverImages[0] || ""}
          titleBn={title}
          subtitle={subtitle}
          taglineEn={pickText(content.site.tagline, "en")}
          description={body}
          ctaPrimary={primary}
          ctaSecondary={secondary}
        />
      );
    }

    case "intro":
      return (
        <section className="py-16 md:py-24">
          <div className="container max-w-3xl text-center">
            <Reveal>
              <h2 className="text-3xl font-bold md:text-4xl">{title}</h2>
              <span className="mx-auto mt-4 block h-1 w-16 rounded-full bg-primary" aria-hidden="true" />
              {subtitle && <p className="mt-3 text-lg text-primary/90">{subtitle}</p>}
              <p className="mt-6 text-pretty text-lg leading-9 text-muted-foreground">{body}</p>
            </Reveal>
          </div>
        </section>
      );

    case "whatIs":
      return (
        <section className={cn("py-16 md:py-24", alternating && "bg-card/40")}>
          <div className="container grid items-center gap-10 md:grid-cols-2 md:gap-14">
            <Reveal className={cn(alternating ? "md:order-1" : "md:order-2")}>
              <h2 className="text-3xl font-bold md:text-4xl">{title}</h2>
              {subtitle && <p className="mt-3 text-lg text-primary/90">{subtitle}</p>}
              <p className="mt-5 leading-8 text-muted-foreground">{body}</p>
              {section.cta && (
                <Button asChild variant="outline" className="mt-6 gap-2 border-primary/50 hover:bg-primary/10 hover:text-primary">
                  <a href={localizedPath(section.cta.href, lang)}>
                    {pickText(section.cta.label, lang)}
                    <i className="bi bi-arrow-right text-sm" aria-hidden="true" />
                  </a>
                </Button>
              )}
            </Reveal>
            <Reveal delay={0.15} className={cn(alternating ? "md:order-2" : "md:order-1")}>
              {section.image && (
                <div className="relative overflow-hidden rounded-2xl border border-border glow-ring">
                  <Image
                    src={section.image}
                    alt={title}
                    width={800}
                    height={533}
                    className="aspect-[3/2] w-full object-cover"
                    sizes="(max-width: 768px) 100vw, 560px"
                  />
                </div>
              )}
            </Reveal>
          </div>
        </section>
      );

    case "storyPreview": {
      const storyPage = content.pages?.story;
      const chapters = (storyPage?.sections ?? [])
        .flatMap((s) => s.timelineItems ?? [])
        .slice(0, section.limit ?? 3);
      return (
        <section className={cn("py-16 md:py-24", alternating && "bg-card/40")}>
          <div className="container">
            <SectionHeading
              lang={lang}
              title={title}
              subtitle={subtitle}
              action={section.cta ? { label: pickText(section.cta.label, lang), href: localizedPath(section.cta.href, lang) } : undefined}
            />
            <RevealStagger className="grid gap-4 md:grid-cols-3">
              {chapters.map((chapter, i) => (
                <RevealItem key={chapter.id ?? i} className="h-full">
                  <div className="flex h-full flex-col items-center gap-2.5 rounded-xl border border-border bg-card p-6 text-center transition-all hover:-translate-y-1 hover:border-primary/40">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                      <i className={cn("bi text-base", chapter.icon ?? "bi-bookmark-star")} aria-hidden="true" />
                      {pickText(chapter.label, lang)}
                    </span>
                    <h3 className="text-lg font-semibold leading-snug">{pickText(chapter.title, lang)}</h3>
                    {chapter.description && <p className="text-sm leading-6 text-muted-foreground">{pickText(chapter.description, lang)}</p>}
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>
      );
    }

    case "purposeVision": {
      const items = (section.items ?? []).slice(0, 2);
      return (
        <section className="py-16 md:py-24">
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="grid gap-5 md:grid-cols-2">
              {items.map((item, i) => {
                const inner = (
                  <div className="flex h-full flex-col items-center gap-3 rounded-2xl border border-primary/25 bg-gradient-to-br from-card to-secondary/40 p-7 text-center transition-all hover:-translate-y-1 hover:border-primary/50 md:p-8">
                    {item.icon && (
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/15 text-xl text-primary" aria-hidden="true">
                        <i className={cn("bi", item.icon.replace(/^bi\s+/, ""))} />
                      </span>
                    )}
                    <h3 className="text-xl font-bold">{pickText(item.title, lang)}</h3>
                    {item.description && <p className="flex-1 leading-7 text-muted-foreground">{pickText(item.description, lang)}</p>}
                    {item.href && (
                      <span className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                        {lang === "bn" ? "আরও জানুন" : "Learn more"}
                        <i className="bi bi-arrow-right text-xs" aria-hidden="true" />
                      </span>
                    )}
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
    }

    case "missionHighlights":
      return (
        <section className={cn("py-16 md:py-24", alternating && "bg-card/40")}>
          <div className="container">
            <SectionHeading
              lang={lang}
              title={title}
              subtitle={subtitle}
              action={section.cta ? { label: pickText(section.cta.label, lang), href: localizedPath(section.cta.href, lang) } : undefined}
            />
            <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(section.items ?? []).map((item, i) => (
                <RevealItem key={item.id ?? i} className="h-full">
                  <div className="h-full rounded-xl border border-border bg-card p-5 text-center transition-colors hover:border-primary/40">
                    {item.icon && (
                      <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-xl text-primary" aria-hidden="true">
                        <i className={cn("bi", item.icon.replace(/^bi\s+/, ""))} />
                      </span>
                    )}
                    <h3 className="text-base font-semibold leading-snug">{pickText(item.title, lang)}</h3>
                    {item.description && <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{pickText(item.description, lang)}</p>}
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
            {body && (
              <Reveal className="mx-auto mt-8 max-w-3xl text-center">
                <p className="leading-8 text-muted-foreground">{body}</p>
              </Reveal>
            )}
          </div>
        </section>
      );

    case "coverage": {
      const categories = getActiveCategories(content);
      return (
        <section className="py-16 md:py-24">
          <div className="container">
            <SectionHeading
              lang={lang}
              title={title}
              subtitle={subtitle}
              action={section.cta ? { label: pickText(section.cta.label, lang), href: localizedPath(section.cta.href, lang) } : undefined}
            />
            <RevealStagger className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => (
                <RevealItem key={category.id}>
                  <div className="group flex h-full flex-col items-center gap-3 rounded-xl border border-border bg-card p-5 text-center transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl"
                      style={{ backgroundColor: `${category.color ?? "#F5B82E"}1f`, color: category.color ?? "#F5B82E" }}
                      aria-hidden="true"
                    >
                      <i className={cn("bi", category.icon.replace(/^bi\s+bi-/, "bi-"))} />
                    </span>
                    <div>
                      <h3 className="font-semibold leading-snug transition-colors group-hover:text-primary">
                        {pickText(category.name, lang)}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">{pickText(category.description, lang)}</p>
                    </div>
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>
      );
    }

    case "why":
    case "philosophy":
      return (
        <section className={cn("py-16 md:py-24", alternating && "bg-card/40")}>
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(section.items ?? []).map((item, i) => (
                <RevealItem key={item.id ?? i} className="h-full">
                  <div className="flex h-full flex-col items-center gap-2.5 rounded-xl border border-border bg-card p-5 text-center transition-all hover:-translate-y-1 hover:border-primary/40">
                    {item.icon && (
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-xl text-primary" aria-hidden="true">
                        <i className={cn("bi", item.icon.replace(/^bi\s+/, ""))} />
                      </span>
                    )}
                    <h3 className="text-base font-semibold leading-snug">{pickText(item.title, lang)}</h3>
                    {item.description && <p className="text-sm leading-6 text-muted-foreground">{pickText(item.description, lang)}</p>}
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
            {body && (
              <Reveal className="mx-auto mt-8 max-w-3xl text-center">
                <p className="leading-8 text-muted-foreground">{body}</p>
              </Reveal>
            )}
          </div>
        </section>
      );

    case "values": {
      const items = section.items ?? [];
      return (
        <section className="py-16 md:py-24">
          <div className="container">
            <SectionHeading lang={lang} title={title} subtitle={subtitle} align="center" />
            <RevealStagger className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
              {items.map((item, i) => (
                <RevealItem key={item.id ?? i}>
                  <div className="flex h-full flex-col items-center gap-2 rounded-xl border border-border bg-card p-5 text-center transition-colors hover:border-primary/40">
                    <i className={cn("bi text-2xl text-primary", item.icon ?? "bi-star")} aria-hidden="true" />
                    <h3 className="text-base font-semibold">{pickText(item.title, lang)}</h3>
                    {item.description && <p className="text-xs leading-5 text-muted-foreground">{pickText(item.description, lang)}</p>}
                  </div>
                </RevealItem>
              ))}
            </RevealStagger>
            {section.cta && (
              <Reveal className="mt-8 text-center">
                <Button asChild variant="outline" className="gap-2 border-primary/50 hover:bg-primary/10 hover:text-primary">
                  <a href={localizedPath(section.cta.href, lang)}>
                    {pickText(section.cta.label, lang)}
                    <i className="bi bi-arrow-right text-sm" aria-hidden="true" />
                  </a>
                </Button>
              </Reveal>
            )}
          </div>
        </section>
      );
    }

    case "community":
      return (
        <section className="py-16 md:py-24">
          <div className="container">
            <Reveal className="mx-auto max-w-3xl rounded-2xl border border-primary/25 bg-gradient-to-br from-card to-secondary/40 p-8 text-center md:p-10">
              <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
              {subtitle && <p className="mt-2 text-primary/90">{subtitle}</p>}
              <p className="mt-4 leading-8 text-muted-foreground">{body}</p>
              {section.cta && (
                <Button asChild className="mt-6 gap-2">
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

    case "social":
      return (
        <section className={cn("py-16 md:py-20", alternating && "bg-card/40")}>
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

    case "faqPreview": {
      const faqItems = (content.pages?.faq as { items?: { id: string; question: { bn?: string | null; en?: string | null }; answer: { bn?: string | null; en?: string | null } }[] } | undefined)?.items ?? [];
      const preview = faqItems.slice(0, section.limit ?? 4);
      if (preview.length === 0) return null;
      return (
        <section className="py-16 md:py-24">
          <div className="container max-w-3xl">
            <SectionHeading
              lang={lang}
              title={title}
              subtitle={subtitle}
              action={section.cta ? { label: pickText(section.cta.label, lang), href: localizedPath(section.cta.href, lang) } : { label: viewAll, href: `/${lang}/faq` }}
            />
            <Reveal>
              <Accordion type="single" collapsible className="w-full">
                {preview.map((item) => (
                  <AccordionItem key={item.id} value={item.id}>
                    <AccordionTrigger>{pickText(item.question, lang)}</AccordionTrigger>
                    <AccordionContent className="leading-7">{pickText(item.answer, lang)}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Reveal>
          </div>
        </section>
      );
    }

    case "finalCta":
      return (
        <section className="relative overflow-hidden py-20 md:py-28">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto h-72 w-72 -translate-y-1/2 rounded-full bg-primary/15 blur-3xl" />
          <div className="container relative text-center">
            <Reveal>
              <h2 className="text-3xl font-bold md:text-4xl">{title}</h2>
              <p className="mx-auto mt-4 max-w-xl text-muted-foreground">{body}</p>
              {section.cta && (
                <Button asChild size="xl" className="mt-8 gap-2 shadow-lg shadow-primary/25">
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
