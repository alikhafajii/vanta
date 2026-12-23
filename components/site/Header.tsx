import Link from "next/link";
import type { Dictionary } from "@/lib/content";
import { otherLocale, type Locale } from "@/lib/i18n";
import { whatsapp } from "@/lib/data/site";
import { Wordmark } from "@/components/ui/Wordmark";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { wrap } from "./wrap";
import { cn } from "@/lib/utils";

export function Header({ lang, t }: { lang: Locale; t: Dictionary }) {
  const other = otherLocale(lang);
  const links = [
    { href: "#work", label: t.nav.work },
    { href: "#process", label: t.nav.process },
    { href: "#studio", label: t.nav.studio },
    { href: "#contact", label: t.nav.contact },
  ];
  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <div className={cn(wrap, "flex h-20 items-center gap-6")}>
        <Link href={`/${lang}`} className="me-auto py-2" aria-label="Vanta">
          {/* The wordmark is Latin in both languages, as the brand is. */}
          <Wordmark className="h-3.5" strokeWidth={3} title="Vanta" />
        </Link>
        <nav aria-label={t.nav.label} className="hidden lg:block">
          <ul className="flex gap-7 text-small">
            {links.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="text-fixer transition-colors hover:text-print">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Link
          href={`/${other}`}
          hrefLang={other}
          lang={other}
          aria-label={t.nav.switchLabel}
          className="text-small text-fixer transition-colors hover:text-print"
        >
          {t.nav.switchTo}
        </Link>
        <a
          href={whatsapp.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-full border border-graphite px-4 text-small transition-colors hover:border-print"
        >
          <WhatsAppIcon className="size-4" />
          <span>{t.nav.whatsapp}</span>
        </a>
      </div>
    </header>
  );
}
