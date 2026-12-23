import { notFound } from "next/navigation";

/** Any unknown path under a language renders that language's 404. */
export default function Rest() {
  notFound();
}
