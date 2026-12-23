# Vanta

Studio site for Vanta, a web studio in Lebanon. English and Arabic (RTL), one page plus a contact form that posts to Telegram.

**Live:** [vantadevs.com](https://www.vantadevs.com) · **Stack:** Next.js 16 · React 19 · TypeScript · Tailwind v4

## Design: Darkroom

True black, one ink (`#f1f0eb`), one grey (`#8c8b86`), one rule colour (`#2b2b29`). Colour only appears when a client's screenshot develops.

- **Hero**: the Vanta mark drawn in ASCII light (`components/eclipse`).
- **Work**: each screenshot is shown as an ASCII negative (`components/darkroom`) that develops cell by cell into the real image: on hover or keyboard focus with a mouse, or as it reaches the middle of the screen on touch. Shadows develop first, as on paper. With reduced motion it switches instantly; without JS the plain screenshot shows.
- **Type**: Alexandria, one family whose Latin and Arabic were drawn together.

## Getting started

```bash
pnpm install
cp .env.example .env.local   # Telegram + Upstash keys
pnpm dev
```

`pnpm lint` and `pnpm build` are the gates; there is no test runner.

## Structure

```
proxy.ts                 # / and unknown paths -> /en or /ar (Accept-Language)
app/[lang]/              # root layout (lang, dir, metadata, JSON-LD), page, 404
app/api/telegram/        # contact form -> Telegram
components/site/         # Header, Hero, Work, Process, Studio, Contact, Footer
components/darkroom/     # ASCII-negative develop engine + plate
components/eclipse/      # hero mark engine
lib/content/{en,ar}.ts   # every visitor-facing string, same shape in both
lib/data/                # language-neutral facts: phones, URLs, projects
lib/lead.ts              # contact form rules, shared by form and API
```

## Editing content

Copy lives in `lib/content/en.ts` and `lib/content/ar.ts`; TypeScript fails the build if the Arabic file is missing a key. Phone numbers, URLs and project screenshots live in `lib/data/`.

To add a project: add the screenshot (1600×1000 webp) to `public/images/projects/`, an entry to `liveProjects` in `lib/data/projects.ts`, and its copy under `projects` in both content files.

## Environment

See `.env.example`: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (required for the form), Upstash keys (optional rate limit; fails open without them).

## Security — accepted advisories

`pnpm audit --prod` reports 2 High advisories against `next@16.2.11` (the latest 16.2.x release as of this note) that are **accepted, not fixed**:

- **`sharp <0.35.0`** (CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, CVE-2026-35591 — libvips) — bundled transitively inside `next` itself (its built-in image-optimization pipeline), not a direct dependency of this project. Non-reachable here: the site has no user image uploads anywhere, and `next.config.ts` sets no `images.remotePatterns` — nothing ever hands `sharp` an untrusted image to process.
- **`postcss <=8.5.11`** (arbitrary file read / info disclosure via attacker-controlled `sourceMappingURL` in CSS comments) — also bundled transitively inside `next` (a second, unaffected `postcss` copy already exists separately via `@tailwindcss/postcss`). Non-reachable here: this copy of postcss only runs at build time compiling `app/globals.css`; it's never invoked on the request path or on any user-supplied input.

Both versions are pinned inside `next`'s own dependency tree — no released `next` version has patched them yet. **Decision: do not force these via `pnpm.overrides`.** Overriding a version next bundles internally risks breaking its own image/CSS pipelines in ways that are hard to predict from outside, for advisories that aren't actually reachable in this app's threat model. Re-run `pnpm audit --prod` after each future `next` upgrade and remove this note once both clear.

## Before launch: needs client confirmation

Items marked `CONFIRM` in `lib/`, plus content questions for Ali:

- **Arabic copy**: all of `lib/content/ar.ts` needs a native read.
- **Founders**: Ali Khafaji and Ali Amir Husseini as co-founders and developers (confirmed by Ali, 2026-12-23). Check both portfolio URLs are live (`lib/data/site.ts`).
- **Process steps**: confirm the five steps in `lib/content/*` match how you actually work (for example, clients review designs before the build).
- **Sarah Boutique**: launch status, and the live URL if there is one (`lib/data/projects.ts`).
- **Karout Lex**: how much of the client's system may be described publicly.
- **Case-study permission**: every client named in `lib/data/projects.ts` has agreed to be shown (confirmed by Ali, 2026-12-23).
