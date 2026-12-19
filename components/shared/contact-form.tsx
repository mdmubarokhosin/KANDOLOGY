"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Lang, UiStrings } from "@/lib/types";

interface ContactFormProps {
  lang: Lang;
  ui: UiStrings;
  fallbackEmail: string;
}

type FormState = "idle" | "sending" | "success" | "not-configured" | "error";
type FieldErrors = { name?: string; email?: string; message?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Contact form. Client-side validation with per-field, accessible error
 * messages; it only reports SUCCESS when a real backend is configured
 * (CONTACT_WEBHOOK_URL) — otherwise it honestly tells the visitor and
 * shows the direct email address. Status colors adapt to light & dark.
 */
export function ContactForm({ lang, ui, fallbackEmail }: ContactFormProps) {
  const [state, setState] = useState<FormState>("idle");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const labels = {
    nameRequired: lang === "bn" ? "নাম দিতে হবে।" : "Please enter your name.",
    emailRequired: lang === "bn" ? "ইমেইল দিতে হবে।" : "Please enter your email.",
    emailInvalid: lang === "bn" ? "সঠিক ইমেইল ঠিকানা দিন।" : "Please enter a valid email address.",
    messageRequired: lang === "bn" ? "বার্তা লিখতে হবে।" : "Please write a message.",
  };

  function validate(values: { name: string; email: string; message: string }): FieldErrors {
    const errors: FieldErrors = {};
    if (!values.name) errors.name = labels.nameRequired;
    if (!values.email) errors.email = labels.emailRequired;
    else if (!EMAIL_RE.test(values.email)) errors.email = labels.emailInvalid;
    if (!values.message) errors.message = labels.messageRequired;
    return errors;
  }

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const values = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
    };

    const errors = validate(values);
    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) {
      const firstInvalid = form.querySelector<HTMLElement>("[aria-invalid='true']");
      firstInvalid?.focus();
      return;
    }

    setState("sending");
    setErrorDetail(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          email: values.email,
          subject: String(data.get("subject") ?? "").trim(),
          message: values.message,
          website: data.get("website"),
        }),
      });
      if (res.status === 501) {
        setState("not-configured");
        return;
      }
      if (!res.ok) {
        setState("error");
        return;
      }
      setState("success");
      form.reset();
    } catch (err) {
      setState("error");
      setErrorDetail(err instanceof Error ? err.message : null);
    }
  }

  const fieldAria = (field: keyof FieldErrors, describedById: string) => ({
    "aria-invalid": fieldErrors[field] ? true : undefined,
    "aria-describedby": fieldErrors[field] ? describedById : undefined,
  });

  const errorText = (field: keyof FieldErrors, id: string) =>
    fieldErrors[field] ? (
      <p id={id} className="flex items-center gap-1.5 text-xs font-medium text-destructive" role="alert">
        <i className="bi bi-exclamation-circle" aria-hidden="true" />
        {fieldErrors[field]}
      </p>
    ) : null;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="cf-name" className="text-sm font-medium">
            {ui.contactFormName} <span className="text-destructive" aria-hidden="true">*</span>
          </label>
          <Input
            id="cf-name"
            name="name"
            required
            maxLength={120}
            autoComplete="name"
            className={cn(fieldErrors.name && "border-destructive focus-visible:ring-destructive")}
            onChange={() => clearFieldError("name")}
            {...fieldAria("name", "cf-name-error")}
          />
          {errorText("name", "cf-name-error")}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="cf-email" className="text-sm font-medium">
            {ui.contactFormEmail} <span className="text-destructive" aria-hidden="true">*</span>
          </label>
          <Input
            id="cf-email"
            name="email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            className={cn(fieldErrors.email && "border-destructive focus-visible:ring-destructive")}
            onChange={() => clearFieldError("email")}
            {...fieldAria("email", "cf-email-error")}
          />
          {errorText("email", "cf-email-error")}
        </div>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="cf-subject" className="text-sm font-medium">
          {ui.contactFormSubject}
        </label>
        <Input id="cf-subject" name="subject" maxLength={200} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="cf-message" className="text-sm font-medium">
          {ui.contactFormMessage} <span className="text-destructive" aria-hidden="true">*</span>
        </label>
        <Textarea
          id="cf-message"
          name="message"
          required
          rows={6}
          maxLength={5000}
          className={cn(fieldErrors.message && "border-destructive focus-visible:ring-destructive")}
          onChange={() => clearFieldError("message")}
          {...fieldAria("message", "cf-message-error")}
        />
        {errorText("message", "cf-message-error")}
      </div>

      {state === "success" && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-600/40 bg-emerald-600/10 px-4 py-3 text-sm font-medium text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">
          <i className="bi bi-check-circle" aria-hidden="true" />
          {ui.contactFormSuccess}
        </p>
      )}
      {state === "not-configured" && (
        <p className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-600/40 bg-amber-600/10 px-4 py-3 text-sm font-medium text-amber-800 dark:border-yellow-500/50 dark:bg-yellow-500/10 dark:text-yellow-200" role="status">
          <i className="bi bi-info-circle" aria-hidden="true" />
          <span>{ui.contactFormNotConfigured}</span>
          <a href={`mailto:${fallbackEmail}`} className="font-semibold underline underline-offset-2">
            {fallbackEmail}
          </a>
        </p>
      )}
      {state === "error" && (
        <p className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive dark:text-red-300" role="alert">
          <i className="bi bi-x-circle" aria-hidden="true" />
          {ui.contactFormError}
          {errorDetail && <span className="text-xs opacity-70">({errorDetail})</span>}
        </p>
      )}

      {/* Honeypot — hidden from humans; bots that fill it are silently dropped. */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="cf-website">Website</label>
        <input id="cf-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <Button type="submit" size="lg" disabled={state === "sending"} className="gap-2">
        <i className="bi bi-send" aria-hidden="true" />
        {state === "sending" ? ui.contactFormSending : ui.contactFormSend}
      </Button>
    </form>
  );
}
