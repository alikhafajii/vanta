import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import {
  HONEYPOT_FIELD,
  MIN_ELAPSED_MS,
  buildTelegramMessage,
  invalidField,
  isLead,
} from "@/lib/lead";
import { site } from "@/lib/data/site";

const TELEGRAM_API = "https://api.telegram.org";

const isString = (v: unknown): v is string => typeof v === "string";

// ── Same-origin guard ───────────────────────────────────────────────────────
// Derived so it works whether site.url is the apex or the www host.
const BASE_HOST = new URL(site.url).host.replace(/^www\./, "");
const ALLOWED_HOSTS = new Set([BASE_HOST, `www.${BASE_HOST}`]);

function hostFromHeader(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

function isLocalhost(host: string): boolean {
  const name = host.split(":")[0];
  return name === "localhost" || name === "127.0.0.1" || name === "0.0.0.0";
}

/**
 * Reject cross-origin POSTs. The Origin (or Referer) host must be the site
 * domain, localhost, or the host this request arrived on (keeps Vercel
 * previews working). No origin context at all is treated as untrusted.
 */
function isSameOrigin(req: Request): boolean {
  const originHost =
    hostFromHeader(req.headers.get("origin")) ??
    hostFromHeader(req.headers.get("referer"));
  if (!originHost) return false;

  const selfHost = req.headers.get("host");
  if (selfHost && originHost === selfHost) return true;
  if (isLocalhost(originHost)) return true;
  return ALLOWED_HOSTS.has(originHost);
}

// ── Rate limiter (Upstash) ──────────────────────────────────────────────────
// Null when Redis env is absent: the limit is skipped rather than blocking
// real people behind unconfigured infrastructure.
const redisUrl = process.env.UPSTASH_REDIS_REST_KV_REST_API_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_KV_REST_API_TOKEN;

const ratelimit =
  redisUrl && redisToken
    ? new Ratelimit({
        redis: new Redis({ url: redisUrl, token: redisToken }),
        limiter: Ratelimit.slidingWindow(5, "10 m"),
        prefix: "vanta:start-project",
        analytics: false,
      })
    : null;

/**
 * Client IP for the rate limiter. On Vercel `x-real-ip` is set by the edge
 * from the TCP peer and can't be spoofed; `x-forwarded-for` is a fallback for
 * local dev only (its first hop is caller-controlled).
 */
function clientIp(req: Request): string {
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first && first.length > 0 ? first : "shared";
}

/** Error codes map to localized copy on the client. */
function invalid(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/** Silent accept: looks like a bot, but never reveal why it was dropped. */
function silentOk() {
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    console.warn("[telegram] blocked: origin mismatch");
    return invalid("forbidden", 403);
  }

  // Fail open if Upstash is down rather than returning 500 to everyone.
  if (ratelimit) {
    try {
      const { success } = await ratelimit.limit(clientIp(req));
      if (!success) {
        console.warn("[telegram] blocked: rate limit exceeded");
        return invalid("rate", 429);
      }
    } catch (err) {
      console.error(
        "[telegram] rate limiter error (failing open):",
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    console.warn("[telegram] blocked: invalid JSON body");
    return invalid("invalid", 400);
  }

  if (typeof body !== "object" || body === null) {
    console.warn("[telegram] blocked: body is not an object");
    return invalid("invalid", 400);
  }

  const record = body as Record<string, unknown>;
  const { lead, startedAt, locale } = record;
  const honeypot = record[HONEYPOT_FIELD];

  // Bot trap: a filled hidden field means an automated submission. Accept with
  // 200 OK and send nothing — never signal to the bot that it was caught.
  if (isString(honeypot) && honeypot.trim() !== "") {
    console.warn("[telegram] silent drop: honeypot filled");
    return silentOk();
  }

  // Timing trap. Negative elapsed means the client clock is ahead of the
  // server (skew, not a bot); only small positive values are rejected.
  const elapsed =
    typeof startedAt === "number" && Number.isFinite(startedAt)
      ? Date.now() - startedAt
      : NaN;
  if (!Number.isFinite(elapsed) || (elapsed >= 0 && elapsed < MIN_ELAPSED_MS)) {
    console.warn(`[telegram] silent drop: timing trap (elapsed=${elapsed})`);
    return silentOk();
  }

  if (!isLead(lead)) {
    console.warn("[telegram] blocked: lead failed shape check");
    return invalid("invalid", 400);
  }

  // The same rule the form runs before sending.
  const failed = invalidField(lead);
  if (failed) {
    console.warn(`[telegram] blocked: invalid field ${failed}`);
    return invalid(failed, 422);
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.error(
      "[telegram] env missing: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not set",
    );
    return invalid("server", 500);
  }

  try {
    const res = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        text: buildTelegramMessage(lead, locale === "ar" ? "ar" : "en"),
      }),
    });

    if (!res.ok) {
      // Status only: the URL carries the token and is never logged.
      console.error(`[telegram] sendMessage failed: ${res.status}`);
      return invalid("server", 502);
    }
  } catch (err) {
    // Message only, never the raw error object (could surface the URL).
    console.error(
      "[telegram] fetch threw:",
      err instanceof Error ? err.message : String(err),
    );
    return invalid("server", 502);
  }

  return NextResponse.json({ ok: true });
}
