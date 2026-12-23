export type Service = {
  index: string;
  title: string;
  description: string;
  capabilities: string[];
};

/** One offer, websites, told as the parts of a single engagement. */
export const services: Service[] = [
  {
    index: "01",
    title: "Design",
    description:
      "Art-directed sites built around your business, not a template. Every page is designed for the one thing you want visitors to do next.",
    capabilities: ["Art Direction", "Editorial Layout", "Mobile First", "Motion"],
  },
  {
    index: "02",
    title: "Bilingual Build",
    description:
      "English and Arabic as equals: proper right-to-left layouts, paired Arabic typefaces, and one place for all your copy so both languages stay in step.",
    capabilities: ["EN / AR", "Right-to-Left", "Next.js", "Content System"],
  },
  {
    index: "03",
    title: "Your Own Admin",
    description:
      "Change products, prices, photos and contacts yourself, from a private admin made for your site. No developer needed for everyday edits.",
    capabilities: ["Catalogues", "Articles", "Enquiries", "Edit History"],
  },
  {
    index: "04",
    title: "Search & Speed",
    description:
      "Fast on a phone over Lebanese mobile data, structured so Google and AI assistants understand who you are, and set up to turn visits into WhatsApp chats.",
    capabilities: ["SEO", "Core Web Vitals", "Structured Data", "WhatsApp"],
  },
  {
    index: "05",
    title: "Launch & Care",
    description:
      "Domain, hosting and launch handled end to end. After launch we stay on: updates, small changes and uptime, every month.",
    capabilities: ["Domain & DNS", "Hosting", "Maintenance", "Support"],
  },
];
