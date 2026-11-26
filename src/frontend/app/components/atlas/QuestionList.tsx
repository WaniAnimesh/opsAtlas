import Link from "next/link";
import type { ReactNode } from "react";
import type { QuestionLink } from "../../../lib/atlas/load";
import { TypeBadge } from "./primitives";
import { cardClass } from "../ui";

/** Grid of problem-oriented questions; resolve them with `entryQuestionLinks()`. */
export function QuestionList({ links, testId = "question-list" }: { links: QuestionLink[]; testId?: string }): ReactNode {
  return (
    <ul className="mt-4 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3" data-testid={testId}>
      {links.map((l) => (
        <li key={l.question} className={cardClass(true, "group relative flex flex-col justify-between")}>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <TypeBadge type={l.entityType} />
              <span className="font-mono text-xs text-muted">~{l.readMinutes} min</span>
            </div>
            <h3 className="mt-3 mb-0 text-base font-semibold">
              <Link href={l.href} className="text-fg no-underline after:absolute after:inset-0 group-hover:text-accent">
                {l.question}
              </Link>
            </h3>
          </div>
          <span aria-hidden="true" className="mt-3 inline-block text-xs font-medium text-accent">
            Explore →
          </span>
        </li>
      ))}
    </ul>
  );
}
