import type { Metadata, Viewport } from "next";
import { Alexandria } from "next/font/google";
import { notFound } from "next/navigation";
import { getDictionary } from "@/lib/content";
import { dirOf, hasLocale, locales } from "@/lib/i18n";
import { site, whatsappLines } from "@/lib/data/site";
import "../globals.css";

// One family for both scripts: Alexandria's Latin and Arabic were drawn
// together, so the two pages share a voice.
const alexandria = Alexandria({
  subsets: ["latin", "arabic"],
  variable: "--font-alexandria",
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    metadataBase: new URL(site.url),
    title: t.meta.title,
    description: t.meta.description,
    alternates: {
      canonical: `/${lang}`,
      languages: { en: "/en", ar: "/ar", "x-default": "/en" },
    },
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "any" },
        { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
        { url: "/android-chrome-192x192.png", type: "image/png", sizes: "192x192" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
    },
    verification: { google: "31nN3PoCaV0Z6pbEZig8b8qXPRwZW1nt69jdkK46t6I" },
    openGraph: {
      title: t.meta.title,
      description: t.meta.description,
      url: `/${lang}`,
      siteName: site.name,
      type: "website",
      locale: lang === "ar" ? "ar_LB" : "en_US",
      alternateLocale: lang === "ar" ? "en_US" : "ar_LB",
      // Latin-only artwork: the card is shared by both languages.
      images: [{ url: "/og/og-image.jpg", width: 1600, height: 843, alt: t.meta.ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title: t.meta.title,
      description: t.meta.description,
      images: ["/og/og-image.jpg"],
    },
    robots: { index: true, follow: true },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
  colorScheme: "dark",
};

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);

  const organization = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: site.name,
    url: site.url,
    logo: `${site.url}/brand/vanta-symbol.png`,
    image: `${site.url}/og/og-image.jpg`,
    description: t.meta.description,
    email: site.email,
    telephone: whatsappLines[0].number,
    areaServed: "LB",
    address: { "@type": "PostalAddress", addressCountry: "LB" },
    availableLanguage: ["en", "ar"],
    sameAs: [site.instagram],
  };

  return (
    <html lang={lang} dir={dirOf(lang)} className={alexandria.variable}>
      <head>
        <noscript>
          <style>{".darkroom-canvas{display:none}"}</style>
        </noscript>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }}
        />
      </head>
      <body className="bg-void text-print">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:bg-print focus:px-4 focus:py-2 focus:text-void"
        >
          {t.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
