"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { formatFailureDomain } from "../../../../lib/failure-domains";
import { addProgress, getBrowserStore } from "../../../../lib/local-progress";
import {
  ApiRequestError,
  createSession,
  fetchScenarioBrief,
  type ScenarioBrief,
} from "../../../../lib/session-client";
import { buttonClass, cardClass, Chip, Notice } from "../../../components/ui";

export interface BriefStaticEnrichment {
  timeLimitMin?: number;
  incidentSlug?: string;
  failureDomain?: string;
  initialAlerts?: string[];
  initialImpact?: string;
  relatedDecisions?: { id: string; title: string; href: string }[];
}

type LoadState =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error"; message: string }
  | { kind: "ready"; brief: ScenarioBrief };

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function BriefClient({
  scenarioId,
  enrichment,
}: {
  scenarioId: string;
  enrichment?: BriefStaticEnrichment;
}): ReactNode {
  const router = useRouter();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchScenarioBrief(scenarioId).then(
      (brief) => !cancelled && setState({ kind: "ready", brief }),
      (err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiRequestError && err.status === 404) {
          setState({ kind: "not-found" });
        } else {
          setState({
            kind: "error",
            message: err instanceof Error ? err.message : "Failed to load the scenario.",
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [scenarioId]);

  async function onStart(title: string): Promise<void> {
    setStartError(null);
    setStarting(true);
    try {
      const { sessionId } = await createSession(scenarioId);
      try {
        addProgress(getBrowserStore(), {
          sessionKey: sessionId,
          scenarioId,
          scenarioTitle: title,
          startedAt: new Date().toISOString(),
        });
      } catch {
        // History is best-effort and must not block the session.
      }
      router.push(
        `/simulator/${encodeURIComponent(scenarioId)}/run/?session=${encodeURIComponent(sessionId)}`,
      );
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Failed to start the session.");
      setStarting(false);
    }
  }

  if (state.kind === "loading") {
    return (
      <p role="status" aria-live="polite" className="text-muted">
        Loading scenario…
      </p>
    );
  }

  if (state.kind === "not-found") {
    return (
      <div role="alert" className={cardClass(false, "bg-surface")}>
        <h1 className="m-0 text-2xl font-semibold">Scenario not found</h1>
        <p className="mt-2 mb-0">
          <Link href="/simulator/" className={`underline ${focusRing}`}>
            Back to scenarios
          </Link>
        </p>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <Notice role="alert" tone="danger">
        {state.message}
      </Notice>
    );
  }

  const { brief } = state;
  const failureDomain = brief.failure_domain ?? enrichment?.failureDomain;
  const timeLimit = brief.time_limit_min ?? enrichment?.timeLimitMin;
  const alerts = brief.initial_alerts ?? enrichment?.initialAlerts ?? [];
  const impact = brief.initial_impact ?? enrichment?.initialImpact;
  const incidentSlug = brief.incident_slug ?? enrichment?.incidentSlug;
  const relatedDecisions = enrichment?.relatedDecisions ?? [];

  return (
    <article aria-labelledby="brief-title" className="grid gap-6">
      <div>
        <Link href="/simulator/" className={`text-sm font-medium text-accent underline-offset-4 hover:underline ${focusRing}`}>
          ← Back to scenarios
        </Link>
      </div>

      <div className={cardClass(false, "hero-backdrop p-6 sm:p-8")}>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="info">Mission Brief</Chip>
          {failureDomain ? <Chip tone="neutral">{formatFailureDomain(failureDomain)}</Chip> : null}
        </div>
        <h1 id="brief-title" className="mt-3 mb-0 text-3xl font-bold tracking-tight">
          {brief.title}
        </h1>
        <p className="mt-3 mb-0 max-w-3xl text-base text-muted">{brief.objective}</p>

        <dl className="mt-6 mb-0 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Difficulty</dt>
            <dd className="mt-1 m-0 font-semibold capitalize text-fg">{brief.difficulty}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Estimated duration</dt>
            <dd className="mt-1 m-0 font-mono text-sm font-semibold text-fg">{brief.est_duration_min} minutes</dd>
          </div>
          {timeLimit ? (
            <div>
              <dt className="text-xs font-semibold tracking-wider text-muted uppercase">Simulated time budget</dt>
              <dd className="mt-1 m-0 font-mono text-sm font-semibold text-fg">{timeLimit} min limit</dd>
            </div>
          ) : null}
        </dl>

        {brief.skill_tags.length > 0 ? (
          <div className="mt-5">
            <p className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">Skills practiced</p>
            <ul className="mt-2 m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Skill tags">
              {brief.skill_tags.map((tag) => (
                <li key={tag} className="rounded-md border border-line bg-bg px-2.5 py-0.5 font-mono text-xs text-fg">
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => void onStart(brief.title)}
            disabled={starting}
            aria-label={`Start session for ${brief.title}`}
            className={buttonClass("primary", `px-6 py-2.5 text-base ${focusRing}`)}
          >
            {starting ? "Starting…" : "Start session →"}
          </button>
          <span className="text-xs text-muted">
            Simulated clock advances only when you gather evidence or take actions.
          </span>
        </div>

        {startError !== null ? (
          <Notice role="alert" tone="danger" className="mt-4 text-sm">
            {startError}
          </Notice>
        ) : null}
      </div>

      {alerts.length > 0 || impact ? (
        <Notice tone="danger" className="p-5">
          <p className="m-0 text-xs font-semibold tracking-wider text-danger uppercase">Opening Pager Alert</p>
          {impact ? <p className="mt-2 mb-0 text-sm font-medium text-fg">{impact}</p> : null}
          {alerts.length > 0 ? (
            <ul className="mt-3 m-0 flex list-none flex-wrap gap-2 p-0">
              {alerts.map((alert) => (
                <li
                  key={alert}
                  className="rounded border border-danger/40 bg-bg px-2.5 py-0.5 font-mono text-xs font-semibold text-danger"
                >
                  {alert}
                </li>
              ))}
            </ul>
          ) : null}
        </Notice>
      ) : null}

      {relatedDecisions.length > 0 || incidentSlug ? (
        <div className={cardClass(false, "bg-surface")}>
          <h2 className="m-0 text-base font-semibold text-fg">Architecture Context &amp; Reference Material</h2>
          {relatedDecisions.length > 0 ? (
            <div className="mt-3">
              <p className="m-0 text-xs font-medium text-muted">Related OpsAtlas Decisions:</p>
              <ul className="mt-2 m-0 flex list-none flex-wrap gap-2 p-0">
                {relatedDecisions.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={d.href}
                      className="inline-block rounded-lg border border-border bg-bg px-3 py-1 text-xs font-medium text-accent no-underline hover:border-accent hover:bg-accent-soft"
                    >
                      {d.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {incidentSlug ? (
            <p className="mt-4 mb-0 text-xs text-muted">
              Based on a documented outage (spoiler warning):{" "}
              <Link href={`/incidents/${encodeURIComponent(incidentSlug)}/`} className="font-semibold text-accent">
                Read the incident postmortem →
              </Link>
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
