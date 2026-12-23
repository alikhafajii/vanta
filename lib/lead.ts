/*
 * The contact form's shape and rules, shared by the form (client) and
 * /api/telegram (server) so the two can't drift.
 */
export type Lead = {
  name: string;
  business: string;
  reach: string;
  need: string;
};

export type LeadField = keyof Lead;

export const LEAD_FIELDS: LeadField[] = ["name", "business", "reach", "need"];

export const LEAD_LIMITS: Record<LeadField, number> = {
  name: 100,
  business: 120,
  reach: 120,
  need: 2000,
};

/** Hidden field a person never fills. */
export const HONEYPOT_FIELD = "website_url_confirm";

/** Anything faster than this from first keystroke to send is a bot. */
export const MIN_ELAPSED_MS = 3000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isReach(value: string): boolean {
  if (EMAIL.test(value)) return true;
  // Accept Arabic-Indic and Persian digits as typed on Arabic keyboards.
  const digits = value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s()+\-.]/g, "");
  return /^\d{7,15}$/.test(digits);
}

/** Returns the first field that fails, or null when the lead is valid. */
export function invalidField(lead: Lead): LeadField | null {
  for (const field of LEAD_FIELDS) {
    const value = lead[field].trim();
    if (value.length === 0 || value.length > LEAD_LIMITS[field]) return field;
    if (field !== "need" && /[\r\n]/.test(value)) return field;
    if (field === "reach" && !isReach(value)) return field;
  }
  return null;
}

export function isLead(value: unknown): value is Lead {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return LEAD_FIELDS.every((field) => typeof record[field] === "string");
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildTelegramMessage(lead: Lead, locale: string): string {
  const line = (label: string, value: string) =>
    `<b>${label}:</b> ${escapeHtml(value.trim())}`;
  return [
    "<b>New enquiry from vantadevs.com</b>",
    "",
    line("Name", lead.name),
    line("Business", lead.business),
    line("Reach", lead.reach),
    line("Page", locale === "ar" ? "Arabic" : "English"),
    "",
    "<b>What they need:</b>",
    escapeHtml(lead.need.trim()),
  ].join("\n");
}
