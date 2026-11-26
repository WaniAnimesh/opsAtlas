"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { entityHref, journeyHref } from "../../../lib/atlas/meta";
import type { EntityType, Journey } from "../../../lib/atlas/types";
import { TypeBadge } from "../atlas/primitives";
import { buttonClass, cardClass, cx, Notice } from "../ui";

export interface JourneyPreviewStep {
  id: string;
  type: EntityType;
  title: string;
  why: string;
  phase?: string;
  exitCondition?: string;
}

export interface JourneyPreviewBranch {
  id: string;
  label: string;
  condition: string;
  recommendedFor: string;
  exitCondition?: string;
  steps: JourneyPreviewStep[];
}

export interface BranchingJourneyPreview {
  journey: Journey;
  sharedSteps: JourneyPreviewStep[];
  branchPrompt?: string;
  branches: JourneyPreviewBranch[];
}

function groupByPhase(steps: JourneyPreviewStep[]): { phase: string; steps: JourneyPreviewStep[] }[] {
  const groups: { phase: string; steps: JourneyPreviewStep[] }[] = [];
  for (const s of steps) {
    const label = s.phase ?? "Steps";
    const last = groups.at(-1);
    if (last && last.phase === label) last.steps.push(s);
    else groups.push({ phase: label, steps: [s] });
  }
  return groups;
}

export function BranchingJourneyWidget({ preview }: { preview: BranchingJourneyPreview }): ReactNode {
  const [selectedBranchId, setSelectedBranchId] = useState<string>(preview.branches[0]?.id ?? "");
  const activeBranch = preview.branches.find((b) => b.id === selectedBranchId) ?? preview.branches[0];
  const visibleSteps = [...preview.sharedSteps, ...(activeBranch?.steps ?? [])];
  const [selectedStepId, setSelectedStepId] = useState<string>(visibleSteps[0]?.id ?? "");

  const selectedStep = visibleSteps.find((s) => s.id === selectedStepId) ?? visibleSteps[0];
  const phases = groupByPhase(visibleSteps);

  function selectBranch(branchId: string): void {
    setSelectedBranchId(branchId);
    const branch = preview.branches.find((b) => b.id === branchId);
    if (branch?.steps[0]) {
      setSelectedStepId(branch.steps[0].id);
    }
  }

  return (
    <section aria-labelledby="journey-heading" className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="m-0 text-xs font-semibold tracking-wider text-accent uppercase">Interactive Branching Journey</p>
          <h2 id="journey-heading" className="mt-1 mb-0 text-2xl font-semibold tracking-tight">
            Decision Journey: &ldquo;I Need to Scale My System&rdquo;
          </h2>
          <p className="mt-1.5 mb-0 max-w-3xl text-sm text-muted">{preview.journey.summary}</p>
        </div>
        <Link href={journeyHref(preview.journey.id)} className={buttonClass("secondary")}>
          Open full journey guide <span aria-hidden="true">→</span>
        </Link>
      </div>

      {preview.branches.length > 0 ? (
        <div className="mt-5 rounded-xl border border-line bg-surface p-4">
          <p className="m-0 text-sm font-semibold text-fg">
            {preview.branchPrompt ?? "Choose your bottleneck after Step 2 (Monolith vs Microservices):"}
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Scaling journey branch">
            {preview.branches.map((branch) => {
              const active = branch.id === activeBranch?.id;
              return (
                <button
                  key={branch.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => selectBranch(branch.id)}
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
                        Active path
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-xs text-muted">{branch.condition}</span>
                  <span className="mt-1.5 block text-xs font-medium text-fg">Best for: {branch.recommendedFor}</span>
                </button>
              );
            })}
          </div>
          {activeBranch?.exitCondition ? (
            <Notice tone="info" className="mt-3 text-xs">
              <strong>Exit condition:</strong> {activeBranch.exitCondition}
            </Notice>
          ) : null}
        </div>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" data-testid="journey-preview">
        <div className="grid gap-3">
          {phases.map((group) => (
            <div key={group.phase} className="rounded-xl border border-line bg-bg p-3.5">
              <p className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">{group.phase}</p>
              <ol className="mt-2.5 m-0 flex list-none flex-wrap items-center gap-2 p-0">
                {group.steps.map((step, idx) => {
                  const isSelected = selectedStep?.id === step.id;
                  return (
                    <li key={step.id} className="flex items-center gap-2">
                      {idx > 0 ? (
                        <span aria-hidden="true" className="text-xs text-muted">
                          →
                        </span>
                      ) : null}
                      <button
                        type="button"
                        aria-expanded={isSelected}
                        aria-controls="journey-step-detail"
                        onClick={() => setSelectedStepId(step.id)}
                        className={cx(
                          "rounded-lg border px-3 py-1.5 text-sm font-medium transition",
                          isSelected
                            ? "border-accent bg-accent text-white"
                            : "border-border bg-surface text-fg hover:border-accent hover:bg-accent-soft hover:text-accent",
                        )}
                      >
                        {step.title}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>

        {selectedStep ? (
          <div id="journey-step-detail" aria-live="polite" className={cardClass(false, "flex flex-col justify-between bg-surface")}>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <TypeBadge type={selectedStep.type} />
                {selectedStep.phase ? (
                  <span className="font-mono text-xs text-muted">{selectedStep.phase}</span>
                ) : null}
              </div>
              <h3 className="mt-3 mb-0 text-lg font-semibold text-fg">{selectedStep.title}</h3>
              <p className="mt-2 mb-0 text-sm text-fg">{selectedStep.why}</p>
              {selectedStep.exitCondition ? (
                <Notice tone="warning" className="mt-3 text-xs">
                  <strong>Stop &amp; simplify check:</strong> {selectedStep.exitCondition}
                </Notice>
              ) : null}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
              <Link href={entityHref(selectedStep)} className={buttonClass("primary")}>
                Read {selectedStep.title} <span aria-hidden="true">→</span>
              </Link>
              <span className="text-xs text-muted">Tap any step to inspect tradeoffs</span>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
