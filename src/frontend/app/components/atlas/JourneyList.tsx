import Link from "next/link";
import type { ReactNode } from "react";
import { journeyHref } from "../../../lib/atlas/meta";
import type { Journey } from "../../../lib/atlas/types";
import { cardClass } from "../ui";

export function JourneyList({ journeys }: { journeys: Journey[] }): ReactNode {
  return (
    <ul className="mt-4 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2" data-testid="journey-list">
      {journeys.map((j) => {
        const minutes = j.estimatedMinutes ?? Math.max(6, j.steps.length * 2);
        return (
          <li key={j.id} className={cardClass(true, "group relative flex flex-col justify-between")}>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span className="font-mono">
                  {j.steps.length} steps{j.branchPoint ? " · Branching" : ""}
                </span>
                <span className="font-mono">~{minutes} min</span>
              </div>
              <h3 className="mt-2 mb-0 text-base font-semibold">
                <Link
                  href={journeyHref(j.id)}
                  className="text-fg no-underline after:absolute after:inset-0 group-hover:text-accent"
                >
                  {j.title}
                </Link>
              </h3>
              <p className="mt-1.5 mb-0 text-sm text-muted">{j.summary}</p>
            </div>
            <p className="mt-3 mb-0 text-xs font-medium text-accent">
              Follow journey <span aria-hidden="true">→</span>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
