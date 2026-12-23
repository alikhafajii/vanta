/*
 * Language-neutral studio facts. Anything a visitor reads lives in
 * lib/content/{en,ar}.ts; this file holds only names, numbers and URLs.
 */
export const site = {
  name: "Vanta",
  domain: "vantadevs.com",
  url: "https://www.vantadevs.com",
  email: "vantadevss@gmail.com",
  instagram: "https://instagram.com/vantadevs",
} as const;

export type WhatsAppLine = { number: string; href: string };

/** Primary line first. WhatsApp is the main sales channel. */
export const whatsappLines: WhatsAppLine[] = [
  { number: "+961 81 049 409", href: "https://wa.me/96181049409" },
  { number: "+961 76 845 834", href: "https://wa.me/96176845834" },
];

export const whatsapp = whatsappLines[0];

export type Founder = { id: "khafaji" | "husseini"; url: string };

// CONFIRM: both portfolio URLs are live and current.
export const founders: Founder[] = [
  { id: "khafaji", url: "https://www.alikhafaji.com" },
  { id: "husseini", url: "https://www.aliamirhusseini.com" },
];
