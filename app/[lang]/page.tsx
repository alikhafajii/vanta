import { notFound } from "next/navigation";
import { getDictionary } from "@/lib/content";
import { hasLocale } from "@/lib/i18n";
import { Header } from "@/components/site/Header";
import { Hero } from "@/components/site/Hero";
import { Work } from "@/components/site/Work";
import { Process } from "@/components/site/Process";
import { Studio } from "@/components/site/Studio";
import { Contact } from "@/components/site/Contact";
import { Footer } from "@/components/site/Footer";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <>
      <Header lang={lang} t={t} />
      <main id="main">
        <Hero t={t} />
        <Work t={t} />
        <Process t={t} />
        <Studio t={t} />
        <Contact lang={lang} t={t} />
      </main>
      <Footer t={t} />
    </>
  );
}
