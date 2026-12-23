import Link from "next/link";
import { en } from "@/lib/content/en";
import { ar } from "@/lib/content/ar";
import { Wordmark } from "@/components/ui/Wordmark";

/*
 * not-found receives no params, so this page speaks both languages rather
 * than guess.
 */
export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-svh max-w-3xl flex-col justify-center gap-14 px-6 py-20">
      <Wordmark className="h-3.5" strokeWidth={3} title="Vanta" />
      {[
        { lang: "en", dir: "ltr", t: en },
        { lang: "ar", dir: "rtl", t: ar },
      ].map(({ lang, dir, t }) => (
        <section key={lang} lang={lang} dir={dir}>
          <h1 className="text-h2">{t.notFound.title}</h1>
          <p className="mt-3 text-fixer">{t.notFound.body}</p>
          <Link href={`/${lang}`} className="link-underline mt-5 inline-block py-1">
            {t.notFound.home}
          </Link>
        </section>
      ))}
    </main>
  );
}
