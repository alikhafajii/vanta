# Architecture

## What this system does

Vanta's studio site. One page per language (`/en`, `/ar`) showing the hero
mark, live client work, the process, the two founders, and a contact section.
The only server logic is the contact form: POST to `/api/telegram`, which
forwards the enquiry to a Telegram chat. No database; the chat is the lead log.

## Shape

- `proxy.ts`: locale redirect (Accept-Language, default `en`). Skips `api`,
  `_next` and any path with a file extension.
- `app/[lang]/layout.tsx`: root layout, statically generated for both
  locales (`dynamicParams = false`). Sets `lang`, `dir`, metadata with
  hreflang alternates, and the `ProfessionalService` JSON-LD.
- `app/[lang]/page.tsx`: server-composes `components/site/*` from the
  locale's dictionary. Only two client islands: `EclipseAscii` (hero) and
  `DevelopPlate` (one per project), plus `ContactForm`.
- Lead flow: `ContactForm` validates with `lib/lead.ts` → POST JSON
  `{ lead, locale, startedAt, honeypot }` → route checks same-origin, rate
  limit, honeypot, timing trap, shape and the same `invalidField` rule → Telegram
  `sendMessage`. Errors return codes (`name`, `reach`, `rate`, `server`…) that
  the form maps to localized copy.

## Darkroom engine (`components/darkroom/develop.ts`)

- Samples the screenshot at 3×5 points per character cell; glyph weight is
  edge strength plus local contrast (integral-image mean), normalized per
  image at the 98.5th percentile, so flat fields drop to black on any theme.
- Strong, coherent edges (structure tensor) get `- | / \`; the rest use a
  density ramp. Glyphs come from a pre-rendered atlas (12 brightness levels).
- Develop order follows the darkness of the positive (shadows first) plus
  noise. Cells are bucketed by progress so a frame changes fill state 8 times,
  not per cell. Developed cells are cleared, letting the real `<img>` below
  show; at rest the engine stops its rAF loop.
- Built lazily when the plate is within half a viewport; ResizeObserver
  re-lays-out; reduced motion switches instantly.

## Boundaries

- The API route never logs the raw error object or the Telegram URL.
- Server and client validation share `lib/lead.ts`; never reimplement it.
- Copy never goes in components; facts never go in the content files twice.
