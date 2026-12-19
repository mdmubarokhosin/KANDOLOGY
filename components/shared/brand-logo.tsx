"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  /** Text shown if the external logo image fails to load. */
  fallbackText: string;
  priority?: boolean;
}

/**
 * Official brand logo with graceful fallback: if the external CDN image
 * fails to load, a typographic brand mark is shown instead of a broken
 * image icon.
 */
export function BrandLogo({ src, alt, width, height, className, fallbackText, priority = false }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <span
        className={cn("font-bengali text-lg font-bold tracking-wide text-primary", className)}
        role="img"
        aria-label={alt}
      >
        {fallbackText}
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
