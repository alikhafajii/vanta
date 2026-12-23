import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales, type Locale } from "@/lib/i18n";

/** Arabic browsers land on /ar; everyone else on /en. */
function preferredLocale(request: NextRequest): Locale {
  const header = request.headers.get("accept-language") ?? "";
  const ranked = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.toLowerCase().split("-")[0], q: q ? Number(q) : 1 };
    })
    .filter((entry) => entry.lang && Number.isFinite(entry.q))
    .sort((a, b) => b.q - a.q);
  const match = ranked.find((entry) =>
    (locales as readonly string[]).includes(entry.lang),
  );
  return (match?.lang as Locale | undefined) ?? defaultLocale;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocale) return;

  // The old multi-step intake was replaced by the contact section.
  const target =
    pathname === "/start-project" ? "/#contact" : pathname === "/" ? "" : pathname;
  const [path, hash] = target.split("#");
  const url = request.nextUrl.clone();
  url.pathname = `/${preferredLocale(request)}${path}`;
  if (hash) url.hash = hash;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip API, Next internals and any file with an extension (public assets,
  // robots.txt, sitemap.xml, llms.txt, icons).
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
