export const site = {
  name: "VANTA",
  /** The wordmark, rendered letter-by-letter — the "A" is the signature apex (Λ). */
  wordmark: ["V", "Λ", "N", "T", "Λ"] as const,
  domain: "www.vantadevs.com",
  url: "https://www.vantadevs.com",
  email: "vantadevss@gmail.com",
  tagline: "A creative digital studio.",
  description:
    "We build in the dark. VANTA is a web studio in Lebanon making bespoke, bilingual websites for brands that intend to be remembered.",
} as const;

export const hero = {
  headlineLead: "We build in the",
  headlineEmphasis: "dark.",
  body: "Bespoke websites for brands that intend to be remembered. Bilingual, fast, and built with uncommon precision.",
  primaryCta: "Start a Project",
  whatsappCta: "WhatsApp us",
  artLabel: "The VANTA mark, drawn in light",
} as const;

export const studio = {
  location: "Lebanon · Worldwide",
  availability: "Taking projects for 2027",
} as const;

/** Primary WhatsApp line (main sales channel). */
export const whatsapp = {
  number: "+961 81 049 409",
  href: "https://wa.me/96181049409",
} as const;

/** Every WhatsApp line, for the footer and contact blocks. */
export const whatsappLines = [
  whatsapp,
  { number: "+961 76 845 834", href: "https://wa.me/96176845834" },
] as const;

export type NavItem = { label: string; href: string; index: string };

export const nav: NavItem[] = [
  { label: "Work", href: "#work", index: "01" },
  { label: "Services", href: "#services", index: "02" },
  { label: "About", href: "#about", index: "03" },
  { label: "Origin", href: "#origin", index: "04" },
  { label: "Contact", href: "#contact", index: "05" },
];

export type Social = { label: string; handle: string; href: string };

export const socials: Social[] = [
  {
    label: "Instagram",
    handle: "@vantadevs",
    href: "https://instagram.com/vantadevs",
  },
  { label: "WhatsApp", handle: "Chat", href: whatsapp.href },
];
