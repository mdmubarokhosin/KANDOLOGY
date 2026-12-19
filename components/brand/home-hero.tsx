"use client";

import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/brand-logo";
import type { Lang } from "@/lib/types";

interface HomeHeroProps {
  lang: Lang;
  logo: string;
  logoAlt: string;
  siteNameBn: string;
  coverImage: string;
  titleBn: string;
  subtitle: string;
  taglineEn: string;
  description: string;
  ctaPrimary: { label: string; href: string };
  ctaSecondary: { label: string; href: string };
}

/** Cinematic homepage hero with animated typography and glowing background. */
export function HomeHero({
  lang,
  logo,
  logoAlt,
  siteNameBn,
  coverImage,
  titleBn,
  subtitle,
  taglineEn,
  description,
  ctaPrimary,
  ctaSecondary,
}: HomeHeroProps) {
  const reducedMotion = useReducedMotion();
  const words = titleBn.split(" ");
  const variants = {
    hidden: { opacity: 0, y: 26 },
    show: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: { delay: 0.25 + i * 0.14, duration: 0.7, ease: [0.21, 0.47, 0.32, 0.98] as const },
    }),
  };

  return (
    <section className="relative flex min-h-[88vh] items-center justify-center overflow-hidden">
      {coverImage && (
        <div className="absolute inset-0" aria-hidden="true">
          <Image src={coverImage} alt="" fill priority sizes="100vw" className="object-cover opacity-35 saturate-[.6]" />
          <div className="hero-gradient-overlay absolute inset-0" />
        </div>
      )}
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 right-0 h-[34rem] w-[34rem] animate-glow-pulse rounded-full bg-primary/25 blur-3xl motion-reduce:animate-none" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-52 left-0 h-[38rem] w-[38rem] animate-glow-pulse rounded-full bg-secondary/90 blur-3xl motion-reduce:animate-none [animation-delay:3.5s]" />

      <div className="relative z-10 container flex flex-col items-center py-24 text-center">
        {logo && (
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, scale: 0.86 }}
            animate={reducedMotion ? undefined : { opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
          >
            <BrandLogo
              src={logo}
              alt={logoAlt}
              fallbackText={siteNameBn}
              width={280}
              height={280}
              priority
              className="h-20 w-auto drop-shadow-[0_10px_30px_rgba(245,184,46,0.25)] md:h-24"
            />
          </motion.div>
        )}

        <h1 className="mt-8 max-w-3xl text-balance text-4xl font-bold leading-[1.25] md:text-6xl md:leading-[1.2]">
          {words.map((word, i) => (
            <motion.span
              key={i}
              custom={i}
              variants={reducedMotion ? undefined : variants}
              initial={reducedMotion ? undefined : "hidden"}
              animate={reducedMotion ? undefined : "show"}
              className="mx-1.5 inline-block text-gradient-brand"
            >
              {word}
            </motion.span>
          ))}
        </h1>

        <motion.p
          initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.6 }}
          className="mt-5 text-lg font-medium text-foreground/90 md:text-xl"
        >
          {subtitle}
        </motion.p>

        <motion.p
          initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ delay: 0.95, duration: 0.6 }}
          className="font-en mt-1.5 text-sm italic text-muted-foreground"
        >
          {taglineEn}
        </motion.p>

        <motion.p
          initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ delay: 1.1, duration: 0.6 }}
          className="mt-6 max-w-2xl text-pretty leading-8 text-muted-foreground"
        >
          {description}
        </motion.p>

        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, y: 18 }}
          animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ delay: 1.25, duration: 0.6 }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
        >
          <Button asChild size="xl" className="gap-2 shadow-lg shadow-primary/25">
            <a href={ctaPrimary.href} hrefLang={lang === "bn" ? "bn-BD" : "en"}>
              {ctaPrimary.label}
              <i className="bi bi-arrow-right text-sm" aria-hidden="true" />
            </a>
          </Button>
          <Button asChild size="xl" variant="outline" className="gap-2 border-primary/50 hover:bg-primary/10 hover:text-primary">
            <a href={ctaSecondary.href} hrefLang={lang === "bn" ? "bn-BD" : "en"}>
              <i className="bi bi-compass" aria-hidden="true" />
              {ctaSecondary.label}
            </a>
          </Button>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.8, duration: 0.8 }}
          className="mt-16 flex flex-col items-center text-muted-foreground"
          aria-hidden="true"
        >
          <span className="text-[11px] uppercase tracking-[0.2em]">{lang === "bn" ? "নিচে দেখুন" : "Scroll"}</span>
          <i className="bi bi-chevron-double-down mt-1.5 animate-scroll-hint text-xl text-primary motion-reduce:animate-none" />
        </motion.div>
      </div>
    </section>
  );
}
