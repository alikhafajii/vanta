export type ProjectMetric = {
  value: string;
  label: string;
};

export type Project = {
  slug: string;
  title: string;
  client: string;
  discipline: string;
  year: string;
  services: string[];
  summary: string;
  /** Generative cover treatment — dark duotone; `accent` tints it ultraviolet. */
  cover: { from: string; to: string; accent?: boolean; image?: string };
  status?: "live" | "in-progress";
  url?: string;
  /** Facts only (from the shipped work). Never prices, never invented stats. */
  metrics?: ProjectMetric[];
};

/*
 * Case studies. Every fact here comes from the project repos and the live
 * sites (covers are screenshots of the live homepages, Dec 2026). Lines
 * marked CONFIRM need Ali's sign-off before launch; see README "Before launch".
 */
export const projects: Project[] = [
  {
    slug: "umb-insurance",
    title: "UMB Insurance",
    client: "UMB Insurance & Reinsurance",
    discipline: "Insurance · Lebanon",
    year: "2026",
    services: ["Web Design", "Development", "EN / AR", "Admin Panel", "SEO"],
    summary:
      "A bilingual rebuild of a Lebanese insurance broker's old WordPress site. Visitors tap what they want to protect, and the request lands with an advisor by email or WhatsApp. Fifteen insurance lines, each with its own page in English and Arabic.",
    cover: { from: "#0d1a33", to: "#05080f", image: "/images/projects/umb-insurance.webp" },
    status: "live",
    url: "https://www.umbrokerage.com",
    metrics: [
      { value: "EN / AR", label: "Bilingual, RTL" },
      { value: "15", label: "Insurance lines" },
      { value: "Admin", label: "Client-managed logos" },
    ],
  },
  {
    slug: "ameen-ftouni",
    title: "Ameen Ftouni",
    client: "Ameen Ftouni",
    discipline: "Economist · Personal brand",
    year: "2026",
    services: ["Web Design", "Development", "CMS", "Cloudflare"],
    summary:
      "An editorial identity site for an economist and financial strategist, with a small CMS for articles, meetings, videos and enquiries. Served from Cloudflare's edge.",
    cover: { from: "#1c2233", to: "#07090e", image: "/images/projects/ameen-ftouni.webp" },
    status: "live",
    url: "https://ameenftouni.com",
    metrics: [
      { value: "CMS", label: "Articles · videos" },
      { value: "Edge", label: "Cloudflare Workers" },
    ],
  },
  {
    slug: "eid-electric",
    title: "Eid Electric",
    client: "Eid Electric Co.",
    discipline: "Manufacturing · Lebanon",
    year: "2026",
    services: ["Web Design", "Development", "EN / AR", "Product Catalogue", "Admin Panel"],
    summary:
      "The group site for Eid Electric and its two Lebanese factories: United Cables, for wire and cable, and Oranos, for plastic conduit and boxes. A bilingual product catalogue the client edits from their own admin, with every change kept in history.",
    cover: { from: "#2a0d0d", to: "#0d0505", image: "/images/projects/eid-electric.webp" },
    status: "live",
    url: "https://www.electriceid.com",
    metrics: [
      { value: "EN / AR", label: "Bilingual, RTL" },
      { value: "2", label: "Factories, one site" },
      { value: "Admin", label: "Catalogue + history" },
    ],
  },
  {
    slug: "ek-constructions",
    title: "EK Constructions",
    client: "EK Constructions",
    discipline: "Construction · Sydney",
    year: "2026",
    services: ["Web Design", "Development", "SEO"],
    summary:
      "A site for an aluminium, glass and steel builder working across Sydney and Greater NSW: services, gallery and materials, with quote requests by form or WhatsApp.",
    cover: { from: "#1b2226", to: "#0a0e10", image: "/images/projects/ek-constructions.webp" },
    status: "live",
    url: "https://ekconstructionsau.com",
  },
  {
    // CONFIRM: launch status and whether a live URL exists.
    slug: "sarah-boutique",
    title: "Sarah Boutique",
    client: "Sarah Boutique",
    discipline: "Fashion · Ain Baal",
    year: "2026",
    services: ["Web Design", "Development", "Light / Dark"],
    summary:
      "A single-page site for a modest-fashion boutique in Ain Baal, South Lebanon: collections, lookbook and story, in matching light and dark themes built from the brand's own mockups.",
    cover: { from: "#2a1724", to: "#0e080c", accent: true },
    status: "in-progress",
  },
  {
    // CONFIRM: how much of the client's system may be described publicly.
    slug: "karout-lex",
    title: "Karout Lex",
    client: "Karout Lex",
    discipline: "Wholesale · Kitchenware",
    year: "2026",
    services: ["Mobile App", "Admin", "Website", "ERP Integration"],
    summary:
      "Wholesale ordering for a Lebanese kitchenware business: a mobile app, an admin and a website, all reading from the client's existing ERP so stock and prices stay in one place.",
    cover: { from: "#1d1f24", to: "#0b0c0e" },
    status: "in-progress",
  },
];
