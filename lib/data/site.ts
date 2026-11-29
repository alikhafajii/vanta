export const site = {
  name: "VANTA",
  wordmark: "VΛNTΛ",
  domain: "www.vantadevs.com",
  url: "https://www.vantadevs.com",
  email: "vantadevss@gmail.com",
  tagline: "A creative digital studio.",
  description:
    "VANTA — a creative digital studio. New site coming soon. Reach us on WhatsApp.",
} as const;

export type WhatsAppContact = { number: string; href: string };

export const whatsapp: WhatsAppContact[] = [
  { number: "+961 81 049 409", href: "https://wa.me/96181049409" },
  { number: "+961 76 845 834", href: "https://wa.me/96176845834" },
];

export const comingSoon = {
  eyebrow: "A creative digital studio",
  headline: ["Shh.", "We’re making something loud."],
  contactLabel: "Talk to us on WhatsApp",
} as const;

export const socials = [
  { label: "Instagram", href: "https://instagram.com/vantadevs" },
  ...whatsapp.map((contact) => ({ label: "WhatsApp", href: contact.href })),
] as const;
