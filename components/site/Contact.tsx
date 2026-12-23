import type { Dictionary } from "@/lib/content";
import type { Locale } from "@/lib/i18n";
import { site, whatsappLines } from "@/lib/data/site";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { ContactForm } from "./ContactForm";
import { wrap } from "./wrap";
import { cn } from "@/lib/utils";

export function Contact({ lang, t }: { lang: Locale; t: Dictionary }) {
  return (
    <section id="contact" aria-labelledby="contact-title" className="relative py-24 sm:py-36">
      <div className={cn(wrap, "grid gap-14 lg:grid-cols-12 lg:gap-10")}>
        <div className="lg:col-span-5">
          <h2 id="contact-title" className="text-h2">
            {t.contact.title}
          </h2>
          <p className="mt-7 max-w-[44ch] text-lead text-fixer">{t.contact.body}</p>

          <ul className="mt-10 border-t border-graphite">
            {whatsappLines.map((line) => (
              <li key={line.href} className="border-b border-graphite">
                <a
                  href={line.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-4 py-5"
                >
                  <WhatsAppIcon className="size-6 shrink-0" />
                  <span className="sr-only">{t.contact.whatsappLabel}</span>
                  <span dir="ltr" className="text-h3 tabular-nums transition-colors group-hover:text-fixer">
                    {line.number}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-small text-fixer">
            {t.contact.emailLabel}{" "}
            <a href={`mailto:${site.email}`} className="link-underline text-print">
              {site.email}
            </a>
          </p>
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <ContactForm lang={lang} copy={t.contact.form} />
        </div>
      </div>
    </section>
  );
}
