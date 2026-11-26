"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { EntityType } from "../../../lib/atlas/types";
import { TypeBadge } from "../../components/atlas/primitives";
import { useJourneyProgress } from "../../components/progress/JourneyProgress";
import { buttonClass, cardClass, cx, Notice, ProgressBar } from "../../components/ui";

export interface JourneyStepView {
  id: string;
  type: EntityType;
  title: string;
  href: string;
  /** The entity's decision question or description. */
  blurb: string;
  /** Why this step follows the previous one. */
  why: string;
  phase?: string;
  exitCondition?: string;
}

export interface JourneyBranchView {
  id: string;
  label: string;
  condition: string;
  recommendedFor: string;
  exitCondition?: string;
  steps: JourneyStepView[];
}

export interface JourneyStepsProps {
  sharedSteps: JourneyStepView[];
  branchPrompt?: string;
  branches?: JourneyBranchView[];
  exitCriteria?: string[];
}

/** Journey timeline with device-local progress, explicit exit conditions, and optional branching paths. */
export function JourneySteps({ sharedSteps, branchPrompt, branches = [], exitCriteria = [] }: JourneyStepsProps): ReactNode {
  const [selectedBranchId, setSelectedBranchId] = useState<string>(branches[0]?.id ?? "");
  const activeBranch = branches.find((b) => b.id === selectedBranchId) ?? branches[0];
  const steps = branches.length > 0 ? [...sharedSteps, ...(activeBranch?.steps ?? [])] : sharedSteps;

  const { visited: visitedIds, done, total, nextIndex } = useJourneyProgress(steps.map((s) => s.id));
  const next = nextIndex >= 0 ? steps[nextIndex] : undefined;
  const complete = total > 0 && done === total;

  return (
    <>
      {exitCriteria.length > 0 ? (
        <Notice tone="info" role="note" className="mb-6">
          <p className="m-0 text-sm font-semibold text-fg">When to exit early (choose the simpler architecture)</p>
          <ul className="mt-2 mb-0 grid gap-1 pl-5 text-sm">
            {exitCriteria.map((criterion) => (
              <li key={criterion}>{criterion}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <section aria-label="Your progress" className={cardClass(false, "mb-8 bg-surface")}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-56 flex-1">
            <p className="m-0 text-sm font-semibold">
              {complete ? "Journey complete" : done === 0 ? "Not started yet" : `${done} of ${total} steps explored`}
            </p>
            <div className="mt-2 max-w-md">
              <ProgressBar value={done} max={total} label="Journey progress" tone={complete ? "success" : "info"} />
            </div>
            <p className="mt-2 mb-0 text-xs text-muted">Progress is saved only in this browser.</p>
          </div>
          {next ? (
            <Link href={next.href} className={buttonClass("primary")}>
              {done === 0 ? "Start with step 1" : `Continue with step ${nextIndex + 1}`}
              <span aria-hidden="true">→</span>
            </Link>
          ) : null}
        </div>
      </section>

      {branches.length > 0 ? (
        <section aria-label="Branch selection" className="mb-8 rounded-xl border border-line bg-surface p-4">
          <p className="m-0 text-sm font-semibold text-fg">{branchPrompt ?? "Choose the path that matches your bottleneck:"}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Decision journey branch">
            {branches.map((branch) => {
              const active = branch.id === activeBranch?.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedBranchId(branch.id)}
                  className={cx(
                    "rounded-xl border p-3.5 text-left transition",
                    active
                      ? "border-accent bg-bg shadow-card ring-1 ring-accent"
                      : "border-line bg-bg/70 hover:border-accent/50",
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-fg">{branch.label}</span>
                    {active ? (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                        Selected
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-xs text-muted">{branch.condition}</span>
                  <span className="mt-1.5 block text-xs font-medium text-fg">Recommended for: {branch.recommendedFor}</span>
                </button>
              );
            })}
          </div>
          {activeBranch?.exitCondition ? (
            <Notice tone="warning" className="mt-3 text-xs">
              <strong>Branch exit condition:</strong> {activeBranch.exitCondition}
            </Notice>
          ) : null}
        </section>
      ) : null}

      <ol className="m-0 grid list-none gap-0 p-0" data-testid="journey-steps">
        {steps.map((s, i) => {
          const isNext = next?.id === s.id;
          const visited = visitedIds.has(s.id);
          return (
            <li key={s.id} className="relative pb-8 pl-12 last:pb-0">
              {i < steps.length - 1 ? (
                <span aria-hidden="true" className="absolute top-8 bottom-0 left-[0.9rem] w-px bg-line" />
              ) : null}
              <span
                aria-hidden="true"
                className={cx(
                  "absolute top-0 left-0 flex h-8 w-8 items-center justify-center rounded-full border-2 font-mono text-xs font-semibold",
                  visited ? "border-success bg-success text-white" : isNext ? "border-accent bg-accent text-white" : "border-line bg-bg text-muted",
                )}
              >
                {visited ? "✓" : i + 1}
              </span>
              <p className="m-0 pt-1 text-sm text-muted">
                <span className="sr-only">
                  Step {i + 1}
                  {visited ? ", explored" : ""}.{" "}
                </span>
                {s.phase ? <span className="mr-2 font-mono text-xs text-accent">{s.phase} ·</span> : null}
                <span className="font-medium text-fg">{i === 0 ? "Start here" : "Why this comes next"}:</span> {s.why}
              </p>
              <div className={cardClass(true, cx("relative mt-3", isNext && "border-accent/50"))}>
                <div className="flex flex-wrap items-center gap-2">
                  <TypeBadge type={s.type} />
                  {isNext ? <span className="text-xs font-semibold text-accent">Up next</span> : null}
                </div>
                <h2 className="mt-2 mb-0 text-lg font-semibold">
                  <Link href={s.href} className="text-fg no-underline after:absolute after:inset-0 hover:text-accent">
                    {s.title}
                  </Link>
                </h2>
                <p className="mt-1 mb-0 text-sm text-muted">{s.blurb}</p>
              </div>
              {s.exitCondition ? (
                <Notice tone="warning" className="mt-2.5 text-xs">
                  <strong>Exit check:</strong> {s.exitCondition}
                </Notice>
              ) : null}
            </li>
          );
        })}
      </ol>
    </>
  );
}
