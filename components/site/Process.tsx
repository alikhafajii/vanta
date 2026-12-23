import type { Dictionary } from "@/lib/content";
import { wrap } from "./wrap";

/** A real sequence, so it is numbered. */
export function Process({ t }: { t: Dictionary }) {
  return (
    <section id="process" aria-labelledby="process-title" className="py-24 sm:py-36">
      <div className={wrap}>
        <h2 id="process-title" className="text-h2">
          {t.process.title}
        </h2>
        <ol className="mt-12 border-t border-graphite sm:mt-16">
          {t.process.steps.map((step, i) => (
            <li
              key={step.title}
              className="grid grid-cols-[3rem_1fr] gap-x-4 gap-y-2 border-b border-graphite py-7 sm:grid-cols-[5rem_1fr] lg:grid-cols-12 lg:gap-10 lg:py-9"
            >
              <span aria-hidden="true" className="text-h3 text-fixer tabular-nums lg:col-span-1">
                {i + 1}
              </span>
              <h3 className="text-h3 lg:col-span-4">{step.title}</h3>
              <p className="col-start-2 max-w-[58ch] text-fixer lg:col-span-7 lg:col-start-auto">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
