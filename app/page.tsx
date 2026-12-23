import { EclipseAscii } from "@/components/eclipse/EclipseAscii";
import { site } from "@/lib/data/site";

export default function Home() {
  return (
    <main className="h-svh w-full bg-black">
      <h1 className="sr-only">
        {site.name}: {site.tagline}
      </h1>
      <EclipseAscii label={`${site.name} mark, drawn in light`} className="h-full w-full" />
    </main>
  );
}
