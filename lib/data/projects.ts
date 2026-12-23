/*
 * Shipped and in-progress work: facts only, from the project repos and the
 * live sites. Screenshots are the live homepages, December 2026. Visitor-facing
 * text for each slug lives in lib/content/{en,ar}.ts under `projects`.
 */
export type ProjectSlug =
  | "umb-insurance"
  | "eid-electric"
  | "ameen-ftouni"
  | "ek-constructions"
  | "sarah-boutique"
  | "karout-lex";

export type LiveProject = {
  slug: ProjectSlug;
  url: string;
  /** Hostname shown in the "visit" link. */
  host: string;
  image: string;
  year: string;
};

export const liveProjects: LiveProject[] = [
  {
    slug: "umb-insurance",
    url: "https://www.umbrokerage.com",
    host: "umbrokerage.com",
    image: "/images/projects/umb-insurance.webp",
    year: "2026",
  },
  {
    slug: "eid-electric",
    url: "https://www.electriceid.com",
    host: "electriceid.com",
    image: "/images/projects/eid-electric.webp",
    year: "2026",
  },
  {
    slug: "ameen-ftouni",
    url: "https://ameenftouni.com",
    host: "ameenftouni.com",
    image: "/images/projects/ameen-ftouni.webp",
    year: "2026",
  },
  {
    slug: "ek-constructions",
    url: "https://ekconstructionsau.com",
    host: "ekconstructionsau.com",
    image: "/images/projects/ek-constructions.webp",
    year: "2026",
  },
];

// CONFIRM: Sarah Boutique launch status; how much of Karout Lex may be described.
export const inProgress: ProjectSlug[] = ["sarah-boutique", "karout-lex"];

/** Screenshot intrinsic size (all covers share it). */
export const SHOT = { width: 1600, height: 1000 } as const;
