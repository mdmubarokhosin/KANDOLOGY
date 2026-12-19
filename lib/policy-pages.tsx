import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/lib/content";
import { isLang, pickText, formatDate } from "@/lib/localization";
import { buildPageMetadata, breadcrumbJsonLd, JsonLd } from "@/lib/seo";
import { getPolicy } from "@/lib/validation";
import { Reveal } from "@/components/animations/reveal";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import type { Lang } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ lang: string }> };
type PolicyKey = "privacy" | "terms";

export async function policyMetadata(args: Params, policyId: PolicyKey): Promise<Metadata> {
  const { lang: rawLang } = await args.params;
  if (!isLang(rawLang)) notFound();
  const content = getContent();
  const page = content ? getPolicy(content, policyId) : null;
  if (!content || !page) return {};
  return buildPageMetadata({
    content,
    lang: rawLang,
    basePath: `/${policyId}`,
    title: pickText(page.title, rawLang),
    description: pickText(page.description, rawLang),
  });
}

export async function PolicyPageView({
  params,
  policyId,
}: {
  params: Params["params"];
  policyId: PolicyKey;
}) {
  const { lang: rawLang } = await params;
  if (!isLang(rawLang)) notFound();
  const lang: Lang = rawLang;
  const content = getContent();
  if (!content) return null;
  const page = getPolicy(content, policyId);
  if (!page) notFound();
  const ui = content.ui[lang];
  const title = pickText(page.title, lang);

  return (
    <div className="pb-16">
      <Breadcrumbs lang={lang} items={[{ label: title }]} />
      <JsonLd
        data={breadcrumbJsonLd(content, [
          { name: content.site.name, path: `/${lang}` },
          { name: title, path: `/${lang}/${policyId}` },
        ])}
      />

      <section className="border-b border-border bg-card/30 py-12 md:py-16">
        <div className="container max-w-3xl text-center">
          <Reveal>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <i className="bi bi-shield-check" aria-hidden="true" />
              {lang === "bn" ? "নীতিমালা" : "Policy"}
            </p>
            <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
            {page.updated && (
              <p className="mt-3 text-sm text-muted-foreground">
                {ui.policyLastUpdated}: {formatDate(page.updated, lang)}
              </p>
            )}
          </Reveal>
        </div>
      </section>

      <div className="container max-w-3xl space-y-10 pt-10 md:pt-14">
        {page.sections.map((section, index) => (
          <Reveal key={section.id} delay={Math.min(index * 0.05, 0.3)}>
            <section>
              <h2 className="text-xl font-bold md:text-2xl">
                <span className="me-2 inline-block h-5 w-1.5 rounded-full bg-primary align-middle" aria-hidden="true" />
                {pickText(section.heading, lang)}
              </h2>
              <p className="mt-3 leading-8 text-foreground/85">{pickText(section.body, lang)}</p>
            </section>
          </Reveal>
        ))}

        <Reveal>
          <p className="rounded-xl border border-border bg-card p-5 text-sm leading-7 text-muted-foreground">
            {ui.policyAsk}
          </p>
        </Reveal>
      </div>
    </div>
  );
}
