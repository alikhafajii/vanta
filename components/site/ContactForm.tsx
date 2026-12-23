"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import type { Dictionary } from "@/lib/content";
import type { Locale } from "@/lib/i18n";
import {
  HONEYPOT_FIELD,
  LEAD_FIELDS,
  LEAD_LIMITS,
  invalidField,
  type Lead,
  type LeadField,
} from "@/lib/lead";
import { cn } from "@/lib/utils";

type Status = "idle" | "sending" | "sent";
type ErrorKey = LeadField | "rate" | "server";

const empty: Lead = { name: "", business: "", reach: "", need: "" };

export function ContactForm({
  lang,
  copy,
}: {
  lang: Locale;
  copy: Dictionary["contact"]["form"];
}) {
  const id = useId();
  const [lead, setLead] = useState<Lead>(empty);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<ErrorKey | null>(null);
  const startedAt = useRef<number | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Partial<Record<LeadField, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const doneRef = useRef<HTMLParagraphElement>(null);

  const update = (field: LeadField, value: string) => {
    startedAt.current ??= Date.now();
    setLead((prev) => ({ ...prev, [field]: value }));
    if (error === field) setError(null);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const failed = invalidField(lead);
    if (failed) {
      setError(failed);
      fieldRefs.current[failed]?.focus();
      return;
    }
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/telegram", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead,
          locale: lang,
          startedAt: startedAt.current ?? Date.now(),
          [HONEYPOT_FIELD]: honeypot.current?.value ?? "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        setStatus("sent");
        setLead(empty);
        startedAt.current = null;
        requestAnimationFrame(() => doneRef.current?.focus());
        return;
      }
      const code = data.error as ErrorKey | undefined;
      setError(code && (LEAD_FIELDS as string[]).concat("rate").includes(code) ? code : "server");
    } catch {
      setError("server");
    }
    setStatus("idle");
  }

  if (status === "sent") {
    return (
      <div className="border-t border-graphite pt-8">
        <p ref={doneRef} tabIndex={-1} role="status" className="text-lead outline-none">
          {copy.sent}
        </p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="link-underline mt-6 py-1"
        >
          {copy.sendAnother}
        </button>
      </div>
    );
  }

  const fields: { name: LeadField; label: string; hint?: string; type?: string; auto?: string; area?: boolean }[] = [
    { name: "name", label: copy.name, auto: "name" },
    { name: "business", label: copy.business, auto: "organization" },
    { name: "reach", label: copy.reach, hint: copy.reachHint, auto: "tel" },
    { name: "need", label: copy.need, hint: copy.needHint, area: true },
  ];

  const globalError = error === "rate" || error === "server" ? copy.errors[error] : null;

  return (
    <form onSubmit={submit} noValidate className="grid gap-7">
      {fields.map((field) => {
        const fid = `${id}-${field.name}`;
        const hintId = field.hint ? `${fid}-hint` : undefined;
        const errId = `${fid}-error`;
        const invalid = error === field.name;
        const described = [hintId, invalid ? errId : undefined].filter(Boolean).join(" ") || undefined;
        const shared = {
          id: fid,
          name: field.name,
          value: lead[field.name],
          maxLength: LEAD_LIMITS[field.name],
          required: true,
          "aria-invalid": invalid || undefined,
          "aria-describedby": described,
          className: cn(
            "w-full border-b bg-transparent py-2.5 text-print outline-none transition-colors",
            "focus:border-print",
            invalid ? "border-print" : "border-graphite",
          ),
        };
        return (
          <div key={field.name}>
            <label htmlFor={fid} className="block text-small text-fixer">
              {field.label}
            </label>
            {field.area ? (
              <textarea
                {...shared}
                ref={(el) => {
                  fieldRefs.current[field.name] = el;
                }}
                rows={4}
                onChange={(e) => update(field.name, e.target.value)}
                className={cn(shared.className, "resize-y")}
              />
            ) : (
              <input
                {...shared}
                ref={(el) => {
                  fieldRefs.current[field.name] = el;
                }}
                type="text"
                autoComplete={field.auto}
                dir={field.name === "reach" ? "auto" : undefined}
                onChange={(e) => update(field.name, e.target.value)}
              />
            )}
            {field.hint && (
              <p id={hintId} className="mt-1.5 text-small text-fixer">
                {field.hint}
              </p>
            )}
            {invalid && (
              <p id={errId} className="mt-1.5 text-small font-normal text-print">
                {copy.errors[field.name]}
              </p>
            )}
          </div>
        );
      })}

      {/* Bot trap: hidden from people and assistive tech. */}
      <div aria-hidden="true" className="absolute -start-[9999px] size-px overflow-hidden">
        <label>
          Leave empty
          <input ref={honeypot} type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-5">
        <button
          type="submit"
          disabled={status === "sending"}
          className="inline-flex h-12 items-center rounded-full bg-print px-8 font-normal text-void transition-opacity hover:opacity-85 disabled:opacity-60"
        >
          {status === "sending" ? copy.sending : copy.send}
        </button>
        <p role="alert" className="text-small text-print">
          {globalError}
        </p>
      </div>
    </form>
  );
}
