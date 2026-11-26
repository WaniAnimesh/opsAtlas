"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { QuestionLink } from "../../../lib/atlas/load";
import { journeyHref } from "../../../lib/atlas/meta";
import type { Journey } from "../../../lib/atlas/types";
import { TypeBadge } from "../atlas/primitives";
import { cardClass, cx } from "../ui";

export interface StartHereTabsProps {
  questions: QuestionLink[];
  journeys: Journey[];
}

type TabKey = "questions" | "symptoms";

export function StartHereTabs({ questions, journeys }: StartHereTabsProps): ReactNode {
  const [tab, setTab] = useState<TabKey>("questions");

  return (
    <section aria-labelledby="start-heading" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="start-heading" className="m-0 text-2xl font-semibold tracking-tight">
            Where do you want to start?
          </h2>
          <p className="mt-1 mb-0 text-sm text-muted">
            Jump straight into a tradeoff comparison or diagnose a system symptom step by step.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Choose how to start"
          className="inline-flex rounded-lg border border-border bg-surface p-1"
        >
          <button
            id="tab-questions"
            type="button"
            role="tab"
            aria-selected={tab === "questions"}
            aria-controls="panel-questions"
            onClick={() => setTab("questions")}
            className={cx(
              "rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors",
              tab === "questions" ? "bg-accent text-white" : "text-fg hover:text-accent",
            )}
          >
            By Specific Question ({questions.length})
          </button>
          <button
            id="tab-symptoms"
            type="button"
            role="tab"
            aria-selected={tab === "symptoms"}
            aria-controls="panel-symptoms"
            onClick={() => setTab("symptoms")}
            className={cx(
              "rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors",
              tab === "symptoms" ? "bg-accent text-white" : "text-fg hover:text-accent",
            )}
          >
            By System Symptom ({journeys.length})
          </button>
        </div>
      </div>

      {tab === "questions" ? (
        <div id="panel-questions" role="tabpanel" aria-labelledby="tab-questions" className="mt-5">
          <ul
            className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="home-questions"
          >
            {questions.map((q) => (
              <li key={q.question} className={cardClass(true, "group relative flex flex-col justify-between")}>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <TypeBadge type={q.entityType} />
                    <span className="font-mono text-xs text-muted">~{q.readMinutes} min read</span>
                  </div>
                  <h3 className="mt-3 mb-0 text-base font-semibold">
                    <Link
                      href={q.href}
                      className="text-fg no-underline after:absolute after:inset-0 group-hover:text-accent"
                    >
                      {q.question}
                    </Link>
                  </h3>
                </div>
                <p className="mt-3 mb-0 text-xs font-medium text-accent">
                  Evaluate tradeoffs <span aria-hidden="true">→</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div id="panel-symptoms" role="tabpanel" aria-labelledby="tab-symptoms" className="mt-5">
          <ul
            className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2"
            data-testid="home-symptoms"
          >
            {journeys.map((j) => {
              const minutes = j.estimatedMinutes ?? Math.max(6, j.steps.length * 2);
              return (
                <li key={j.id} className={cardClass(true, "group relative flex flex-col justify-between")}>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-fg">
                        <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full bg-accent" />
                        {j.steps.length}-Step Journey{j.branchPoint ? " · Branching" : ""}
                      </span>
                      <span className="font-mono text-xs text-muted">~{minutes} min</span>
                    </div>
                    <h3 className="mt-3 mb-0 text-base font-semibold">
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
                    Start guided journey <span aria-hidden="true">→</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
