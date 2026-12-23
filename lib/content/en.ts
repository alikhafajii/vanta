import type { ProjectSlug } from "@/lib/data/projects";

export type ProjectCopy = {
  name: string;
  sector: string;
  summary: string;
  facts: string[];
};

/** English copy. Arabic (ar.ts) must match this shape exactly. */
export const en = {
  meta: {
    title: "Vanta: websites for businesses in Lebanon",
    description:
      "Vanta is a web studio in Lebanon. We design and build websites in English and Arabic, fast on a phone, with your own admin when you need one.",
    ogAlt: "The Vanta mark",
  },
  skip: "Skip to content",
  nav: {
    label: "Main",
    work: "Work",
    process: "How we work",
    studio: "Studio",
    contact: "Contact",
    switchTo: "العربية",
    switchLabel: "اقرأ الموقع بالعربية",
    whatsapp: "WhatsApp",
  },
  hero: {
    title: "We design and build websites for businesses in Lebanon.",
    body: "In English and Arabic from the first sketch, fast on a phone, and handed over with your own admin when you need one.",
    whatsapp: "Message us on WhatsApp",
    write: "Write to us",
    artLabel: "The Vanta mark, drawn in light",
  },
  work: {
    title: "Sites we've launched",
    hintHover:
      "Each one starts as a negative. Point at it, or tab to it, to develop the print.",
    hintScroll: "Each one starts as a negative and develops as it reaches the middle of your screen.",
    visit: "Visit",
    shotAlt: "Homepage of",
    inProgressTitle: "In progress",
  },
  projects: {
    "umb-insurance": {
      name: "UMB Insurance",
      sector: "Insurance broker, Lebanon",
      summary:
        "A bilingual rebuild of a Lebanese insurance broker's old WordPress site. Visitors tap what they want to protect, and the request reaches an advisor by email or WhatsApp.",
      facts: [
        "English and Arabic",
        "15 insurance lines, a page for each",
        "Admin for partner logos",
      ],
    },
    "eid-electric": {
      name: "Eid Electric",
      sector: "Manufacturing, Lebanon",
      summary:
        "The group site for Eid Electric and its two Lebanese factories: United Cables for wire and cable, and Oranos for plastic conduit and boxes.",
      facts: [
        "English and Arabic",
        "Two factories, one site",
        "Product catalogue the client edits, with change history",
      ],
    },
    "ameen-ftouni": {
      name: "Ameen Ftouni",
      sector: "Economist, personal site",
      summary:
        "An editorial site for an economist and financial strategist, with a small content system for articles, meetings, videos and enquiries.",
      facts: ["Articles and videos managed by the client", "Served from Cloudflare's network"],
    },
    "ek-constructions": {
      name: "EK Constructions",
      sector: "Construction, Sydney",
      summary:
        "A site for an aluminium, glass and steel builder working across Sydney and Greater NSW: services, gallery and materials, with quote requests by form or WhatsApp.",
      facts: ["Quote requests by form or WhatsApp", "Search-ready service pages"],
    },
    "sarah-boutique": {
      name: "Sarah Boutique",
      sector: "Modest fashion, Ain Baal",
      summary:
        "A one-page site for a modest-fashion boutique in South Lebanon, in light and dark themes drawn from the brand's own mockups.",
      facts: [],
    },
    "karout-lex": {
      name: "Karout Lex",
      sector: "Kitchenware wholesale",
      summary:
        "Wholesale ordering for a Lebanese kitchenware business: a phone app, an admin and a website, all reading stock and prices from the client's existing ERP.",
      facts: [],
    },
  } satisfies Record<ProjectSlug, ProjectCopy>,
  process: {
    title: "How we work",
    steps: [
      {
        title: "We talk",
        body: "Send us a WhatsApp message or the form below. We ask about your business, who you sell to, and what the site has to do.",
      },
      {
        title: "Design",
        body: "We design the pages around the one thing you want visitors to do next, in both languages, and you review them before we build.",
      },
      {
        title: "Build",
        body: "English and Arabic as equals, right-to-left done properly, and fast on mobile data. If you need to edit products or articles, you get your own admin.",
      },
      {
        title: "Launch",
        body: "Domain, hosting, search setup and WhatsApp links, handled end to end.",
      },
      {
        title: "Care",
        body: "After launch we stay on for updates and small changes.",
      },
    ],
  },
  studio: {
    title: "Two developers in Lebanon",
    body: "The name comes from Vantablack, a material that absorbs almost all visible light. We work by the same rule: take away whatever distracts, until your business is what people see.",
    founders: {
      khafaji: { name: "Ali Khafaji", role: "Co-founder, developer" },
      husseini: { name: "Ali Amir Husseini", role: "Co-founder, developer" },
    },
    portfolio: "Portfolio",
  },
  contact: {
    title: "Tell us about your business",
    body: "WhatsApp is the fastest way to reach us. If you'd rather write, the form sends straight to our phones.",
    whatsappLabel: "WhatsApp",
    emailLabel: "Email",
    form: {
      name: "Your name",
      business: "Business",
      reach: "WhatsApp number or email",
      reachHint: "So we can reply.",
      need: "What do you need?",
      needHint: "A new site, a rebuild, an Arabic version, anything.",
      send: "Send",
      sending: "Sending",
      sent: "Sent. We'll reply on the number or email you gave us.",
      sendAnother: "Send another",
      errors: {
        name: "Add your name.",
        business: "Add your business name.",
        reach: "Add a phone number or an email address we can reply to.",
        need: "Tell us a little about what you need.",
        rate: "Too many messages from this connection. Try again in a few minutes, or use WhatsApp.",
        server: "The message didn't send. Try again, or use WhatsApp.",
      },
    },
  },
  footer: {
    location: "Lebanon",
    rights: "Vanta",
    instagram: "Instagram",
  },
  notFound: {
    title: "This page doesn't exist.",
    body: "The link may be old, or the address mistyped.",
    home: "Go to the homepage",
  },
};

export type Dictionary = typeof en;
