"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { formatFailureDomain } from "../../../lib/failure-domains";
import { getBrowserStore, readProgress } from "../../../lib/local-progress";
import { fetchScenarios } from "../../../lib/scenarios";
import type { ScenarioDifficulty, ScenarioSummary } from "../../../lib/scenarios";
import { cardClass, Chip, cx, Notice } from "../../components/ui";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; scenarios: ScenarioSummary[] };

export const DIFFICULTY_LABELS: Record<ScenarioDifficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const DIFFICULTY_LEVEL: Record<ScenarioDifficulty, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

const DIFFICULTY_ORDER: ScenarioDifficulty[] = ["beginner", "intermediate", "advanced"];

function ScenarioCard({
  scenario,
  attempted,
}: {
  scenario: ScenarioSummary;
  attempted: boolean;
}): ReactNode {
  const level = DIFFICULTY_LEVEL[scenario.difficulty];
  const label = DIFFICULTY_LABELS[scenario.difficulty];
  const difficultyTone =
    scenario.difficulty === "beginner"
      ? "success"
      : scenario.difficulty === "intermediate"
        ? "warning"
        : "danger";

  return (
    <li>
      <Link
        href={`/simulator/${scenario.id}/brief/`}
        className={cardClass(
          true,
          "flex h-full flex-col justify-between text-fg no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        )}
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={difficultyTone}>
                <span>Difficulty: {label}</span>
                <span aria-hidden="true" className="ml-1 font-mono text-[10px]">
                  {"●".repeat(level)}
                  {"○".repeat(3 - level)}
                </span>
              </Chip>
              {scenario.failure_domain ? (
                <Chip tone="neutral">{formatFailureDomain(scenario.failure_domain)}</Chip>
              ) : null}
            </div>
            <span className="font-mono text-xs text-muted">{scenario.est_duration_min} min</span>
          </div>

          <h2 className="mt-3 mb-1.5 text-lg font-semibold text-fg">{scenario.title}</h2>
          <p className="mb-3 text-sm text-muted">{scenario.objective}</p>
        </div>

        <div>
          {scenario.skill_tags.length > 0 ? (
            <ul aria-label="Skills" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {scenario.skill_tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-muted"
                >
                  {tag}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs">
            <span className="font-semibold text-accent">Launch mission brief →</span>
            {attempted ? (
              <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">
                Previously attempted
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </li>
  );
}

export function ScenarioCatalog(): ReactNode {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [difficultyFilter, setDifficultyFilter] = useState<ScenarioDifficulty | "all">("all");
  const [domainFilter, setDomainFilter] = useState<string>("all");
  const [attemptedIds] = useState<Set<string>>(() => {
    try {
      return new Set(readProgress(getBrowserStore()).map((p) => p.scenarioId));
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    fetchScenarios(controller.signal).then(
      (scenarios) => {
        if (!controller.signal.aborted) setState({ kind: "ready", scenarios });
      },
      () => {
        if (!controller.signal.aborted) setState({ kind: "error" });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const scenarios = useMemo(
    () => (state.kind === "ready" ? state.scenarios : []),
    [state],
  );

  const domains = useMemo(
    () =>
      [...new Set(scenarios.map((s) => s.failure_domain).filter((d): d is string => Boolean(d)))].sort(),
    [scenarios],
  );

  const filtered = useMemo(
    () =>
      scenarios.filter((s) => {
        const diffOk = difficultyFilter === "all" || s.difficulty === difficultyFilter;
        const domOk = domainFilter === "all" || s.failure_domain === domainFilter;
        return diffOk && domOk;
      }),
    [scenarios, difficultyFilter, domainFilter],
  );

  if (state.kind === "loading") {
    return (
      <p role="status" aria-live="polite" className="text-muted">
        Loading scenarios…
      </p>
    );
  }

  if (state.kind === "error") {
    return (
      <Notice role="alert" tone="danger">
        <p className="mb-3">Scenarios could not be loaded. Check your connection and try again.</p>
        <button
          type="button"
          onClick={retry}
          className="rounded-lg border border-border bg-bg px-4 py-2 text-sm font-semibold hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Retry
        </button>
      </Notice>
    );
  }

  if (scenarios.length === 0) {
    return <p>Scenarios are coming soon. Check back shortly for new incident simulations.</p>;
  }

  const showFilters = scenarios.length > 1;

  return (
    <div>
      {showFilters ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface p-3.5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by difficulty">
            <span className="mr-1 text-xs font-semibold text-muted uppercase">Difficulty:</span>
            <button
              type="button"
              aria-pressed={difficultyFilter === "all"}
              onClick={() => setDifficultyFilter("all")}
              className={cx(
                "rounded-full border px-3 py-1 text-xs font-semibold transition",
                difficultyFilter === "all"
                  ? "border-accent bg-accent text-white"
                  : "border-border bg-bg text-fg hover:border-accent hover:text-accent",
              )}
            >
              All ({scenarios.length})
            </button>
            {DIFFICULTY_ORDER.map((diff) => {
              const count = scenarios.filter((s) => s.difficulty === diff).length;
              if (count === 0) return null;
              const active = difficultyFilter === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDifficultyFilter(diff)}
                  className={cx(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-bg text-fg hover:border-accent hover:text-accent",
                  )}
                >
                  {DIFFICULTY_LABELS[diff]} ({count})
                </button>
              );
            })}
          </div>

          {domains.length > 1 ? (
            <div className="flex items-center gap-2">
              <label htmlFor="sim-domain-filter" className="text-xs font-semibold text-muted uppercase">
                Failure domain:
              </label>
              <select
                id="sim-domain-filter"
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value)}
                className="rounded-lg border border-border bg-bg px-2.5 py-1 text-xs font-medium text-fg"
              >
                <option value="all">All domains</option>
                {domains.map((d) => (
                  <option key={d} value={d}>
                    {formatFailureDomain(d)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <Notice tone="neutral">
          <p className="m-0 text-sm text-muted">
            No scenarios match these filters.{" "}
            <button
              type="button"
              onClick={() => {
                setDifficultyFilter("all");
                setDomainFilter("all");
              }}
              className="font-semibold text-accent underline"
            >
              Reset filters
            </button>
          </p>
        </Notice>
      ) : (
        <ul aria-label="Scenarios" className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2">
          {filtered.map((s) => (
            <ScenarioCard key={s.id} scenario={s} attempted={attemptedIds.has(s.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}
