"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  isPopupWithinSchedule,
  popupMatchesPath,
  shouldShowPopup,
  sortPopups,
  loadPopupState,
  markPopupShown,
  markPopupDismissed,
} from "@/lib/notices";
import { pickText, localizedPath } from "@/lib/localization";
import { cn } from "@/lib/utils";
import { useReducedMotion } from "motion/react";
import type { Lang, PopupNotice, PopupNoticesConfig, UiStrings } from "@/lib/types";

const TYPE_STYLES: Record<PopupNotice["type"], { accent: string; icon: string }> = {
  announcement: { accent: "text-primary", icon: "bi bi-megaphone" },
  important: { accent: "text-destructive", icon: "bi bi-exclamation-triangle" },
  promotional: { accent: "text-primary", icon: "bi bi-stars" },
  maintenance: { accent: "text-destructive", icon: "bi bi-tools" },
};

/**
 * JSON-controlled popup notice manager.
 * - One popup at a time, highest priority first.
 * - Frequency rules (once / session / every-visit / daily / interval),
 *   maxShowCount caps and dismissal memory live in browser storage only.
 * - Content always comes from kandology.json via the server.
 */
export function PopupNoticeManager({
  config,
  lang,
  ui,
}: {
  /** Popup configuration only — never the full content object. */
  config: PopupNoticesConfig;
  lang: Lang;
  ui: UiStrings;
}) {
  const pathname = usePathname() || `/${lang}`;
  const reducedMotion = useReducedMotion();
  const [activeNotice, setActiveNotice] = useState<PopupNotice | null>(null);
  const [open, setOpen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoCloseRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownThisRoute = useRef<string>("");

  const eligibleNotices = useMemo(() => {
    if (!config.enabled) return [];
    return sortPopups(config.items.filter((n) => n.enabled));
  }, [config]);

  useEffect(() => {
    // Re-evaluate eligibility on navigation. Never auto-open more than one popup per route render.
    if (shownThisRoute.current === pathname && activeNotice) return;

    if (timerRef.current) clearTimeout(timerRef.current);
    if (autoCloseRef.current) clearTimeout(autoCloseRef.current);

    const now = Date.now();
    const candidate = eligibleNotices.find((notice) => {
      if (!isPopupWithinSchedule(notice, now)) return false;
      if (!popupMatchesPath(notice, pathname, lang)) return false;
      const state = loadPopupState(notice.id);
      return shouldShowPopup(notice, state, now);
    });

    if (!candidate) {
      setActiveNotice(null);
      setOpen(false);
      return;
    }

    const delayMs = Math.max(0, (candidate.delaySeconds ?? 2) * 1000);
    timerRef.current = setTimeout(() => {
      markPopupShown(candidate.id);
      setActiveNotice(candidate);
      setOpen(true);
      shownThisRoute.current = pathname;
      if (candidate.autoCloseSeconds) {
        autoCloseRef.current = setTimeout(() => closePopup(candidate, false), candidate.autoCloseSeconds * 1000);
      }
    }, delayMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (autoCloseRef.current) clearTimeout(autoCloseRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, eligibleNotices, lang]);

  function closePopup(notice: PopupNotice, dismissed: boolean) {
    if (autoCloseRef.current) clearTimeout(autoCloseRef.current);
    if (dismissed) markPopupDismissed(notice.id);
    setOpen(false);
  }

  const notice = activeNotice;
  if (!notice) return null;

  const style = TYPE_STYLES[notice.type] ?? TYPE_STYLES.announcement;
  const title = pickText(notice.title, lang);
  const message = pickText(notice.message, lang);
  const buttonLabel = notice.button ? pickText(notice.button.label, lang) : "";
  const buttonHref = notice.button
    ? notice.button.url.startsWith("/")
      ? localizedPath(notice.button.url, lang)
      : notice.button.url
    : "";

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closePopup(notice, true);
      }}
    >
      <DialogContent
        position="bottom"
        className={cn("max-w-md", !reducedMotion && "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95")}
        onEscapeKeyDown={(e) => {
          if (!notice.dismissible) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (!notice.dismissible) e.preventDefault();
        }}
        onInteractOutside={(e) => {
          if (!notice.dismissible) e.preventDefault();
        }}
        aria-describedby={message || undefined}
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <span className={cn("inline-flex items-center gap-2 text-sm font-semibold", style.accent)}>
              <i className={cn(style.icon, "text-base")} aria-hidden="true" />
              {title}
            </span>
            {notice.dismissible && (
              <button
                type="button"
                onClick={() => closePopup(notice, true)}
                aria-label={ui.popupClose}
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <i className="bi bi-x-lg text-sm" aria-hidden="true" />
              </button>
            )}
          </div>

          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">{message}</DialogDescription>

          {notice.image && (
            <div className="flex justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={notice.image} alt={title} className="h-16 w-auto" loading="lazy" />
            </div>
          )}

          {message && <p className="text-sm leading-7 text-foreground/90">{message}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {notice.button?.enabled && buttonLabel && buttonHref ? (
              <Button asChild size="sm" onClick={() => closePopup(notice, true)}>
                <a href={buttonHref}>
                  {buttonLabel}
                  <i className="bi bi-arrow-right text-xs" aria-hidden="true" />
                </a>
              </Button>
            ) : (
              <span />
            )}
            {notice.dismissible && (
              <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => closePopup(notice, true)}>
                {ui.popupClose}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
