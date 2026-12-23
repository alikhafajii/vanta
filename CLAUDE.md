# vanta

Vanta's own studio site: one bilingual page (EN/AR, RTL) in the "Darkroom"
direction, plus a contact form that forwards to Telegram.

## Stack

- Next.js 16.2.11 (App Router, Turbopack), React 19.2.4, TypeScript strict, `@/*` → repo root
- Tailwind CSS v4 (`@tailwindcss/postcss`), `clsx` + `tailwind-merge` (`cn()` in `lib/utils.ts`)
- No animation libraries: both canvas engines (`components/eclipse`, `components/darkroom`) are hand-written 2D canvas
- `@upstash/ratelimit` + `@upstash/redis` for the one API route
- pnpm 11

## Commands

`pnpm dev` / `pnpm build` / `pnpm start` / `pnpm lint`. No test runner; lint + build are the gates.

## Layout

- `proxy.ts` redirects `/` and any path without a locale to `/en` or `/ar`, and `/start-project` to `/{lang}#contact`
- `app/[lang]/layout.tsx` is the root layout (sets `lang`/`dir`); `app/[lang]/[...rest]` turns unknown paths into the bilingual 404
- `lib/content/{en,ar}.ts` hold every visitor-facing string; `ar` is typed against `en`
- `lib/data/*` hold language-neutral facts only (phones, URLs, project slugs/screenshots)
- `lib/lead.ts` is the contact form's validation, imported by both the form and `app/api/telegram/route.ts`

## Gotchas

- Rate limiter reads `UPSTASH_REDIS_REST_KV_REST_API_URL` / `_TOKEN` (KV-prefixed) and fails open without them
- `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` are required for the form; never log the Telegram URL or raw errors (token)
- The darkroom canvas starts opaque black via `.darkroom-canvas` and the engine makes it transparent on first draw; a `<noscript>` rule hides it so no-JS visitors see the screenshot
- Keep Arabic text out of OG images (Satori can't shape it); the OG card is Latin-only artwork

## Brain

Architecture and reasoning live in @docs/ARCHITECTURE.md.
