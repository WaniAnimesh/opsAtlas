"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { addProgress, getBrowserStore, readProgress } from "../../../../lib/local-progress";
import {
  ApiRequestError,
  SCORE_DIMENSION_KEYS,
  createSession,
  fetchDebrief,
  fetchReplayStep,
  type DebriefResult,
  type ReplayEvidenceRef,
  type ReplayStep,
} from "../../../../lib/session-client";
import { buttonClass, cardClass, Chip, Notice, ProgressBar } from "../../../components/ui";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type Load =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "not-concluded"; message: string }
  | { kind: "error"; message: string }
  | { kind: "ready"; debrief: DebriefResult };

function outcomeStyle(outcome: string | null, status: string): { label: string; tone: "success" | "warning" | "danger" | "neutral" } {
  if (status === "timed_out") return { label: "Timed Out", tone: "danger" };
  if (status === "abandoned") return { label: "Abandoned", tone: "neutral" };
  switch (outcome) {
    case "mitigated":
    case "resolved":
      return { label: "Clean Mitigation", tone: "success" };
    case "partial-recovery":
      return { label: "Partial Recovery", tone: "warning" };
    case "data-loss-recovery":
      return { label: "Recovered With Data Loss", tone: "warning" };
    case "escalated":
      return { label: "Escalated Outage", tone: "danger" };
    default:
      return { label: outcome ?? "Session Concluded", tone: "neutral" };
  }
}

function EvidenceList({ label, items }: { label: string; items: ReplayEvidenceRef[] }): ReactNode {
  return (
    <section aria-label={label} className="rounded-lg border border-line bg-bg p-3">
      <h4 className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">{label}</h4>
      {items.length === 0 ? (
        <p className="mt-1.5 mb-0 text-xs text-muted">None.</p>
      ) : (
        <ul className="mt-2 mb-0 grid list-disc gap-1 pl-4 text-xs text-fg">
          {items.map((e) => (
            <li key={e.evidenceId}>
              <span className="font-mono font-medium">{e.evidenceId}</span>{" "}
              <span className="text-muted">
                ({e.category}, {e.type})
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Replay({ sessionId }: { sessionId: string }): ReactNode {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState<ReplayStep | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchReplayStep(sessionId, index).then(
      (s) => {
        if (cancelled) return;
        setStep(s);
        setError(null);
      },
      (err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load the step.");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sessionId, index]);

  if (error !== null) {
    return (
      <Notice role="alert" tone="danger" className="text-sm">
        {error}
      </Notice>
    );
  }
  if (step === null) {
    return (
      <p role="status" className="text-sm text-muted">
        Loading replay…
      </p>
    );
  }
  if (step.totalSteps === 0) {
    return <p className="text-sm text-muted">No decisions were recorded in this session.</p>;
  }

  return (
    <div className={cardClass(false, "bg-surface")}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={buttonClass("secondary", `px-3 py-1 text-xs ${focusRing}`)}
            disabled={index <= 0}
            onClick={() => setIndex((i) => i - 1)}
          >
            Previous
          </button>
          <span className="font-mono text-xs font-semibold text-fg">
            Step {step.step + 1} of {step.totalSteps}
          </span>
          <button
            type="button"
            className={buttonClass("secondary", `px-3 py-1 text-xs ${focusRing}`)}
            disabled={index >= step.totalSteps - 1}
            onClick={() => setIndex((i) => i + 1)}
          >
            Next
          </button>
        </div>
        <span className="font-mono text-xs text-muted">Simulated time: {step.simTime} min</span>
      </div>

      <div aria-live="polite" className="mt-4 grid gap-4">
        <p className="m-0 text-sm font-semibold text-fg">
          {step.eventType === "action"
            ? `Action: ${step.actionId ?? ""}`
            : `Evidence request: ${step.evidenceId ?? ""}`}{" "}
          <span className="font-normal text-muted">at simulated time {step.simTime}</span>
        </p>

        <section aria-label="State at this step" className="rounded-lg border border-line bg-bg p-3.5 text-sm">
          <h4 className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">State</h4>
          <p className="mt-1.5 mb-0 font-mono text-xs text-muted">State: {step.state.id}</p>
          <p className="mt-1 mb-0 text-sm text-fg">Customer impact: {step.state.customer_impact}</p>
          <ul className="mt-2 mb-0 flex list-none flex-wrap gap-2 p-0 text-xs">
            {Object.entries(step.state.service_health).map(([k, v]) => (
              <li key={k} className="rounded border border-line bg-surface px-2 py-0.5 font-mono">
                {k}: {v}
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-3 sm:grid-cols-2">
          <EvidenceList label="Revealed evidence" items={step.revealedEvidence} />
          <EvidenceList label="Available but unrequested evidence" items={step.unrequestedEvidence} />
        </div>

        <section aria-label="Alternatives" className="rounded-lg border border-line bg-bg p-3.5">
          <h4 className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">Alternatives</h4>
          {step.alternatives.length === 0 ? (
            <p className="mt-1.5 mb-0 text-xs text-muted">
              {step.noAlternativesNote ?? "No alternatives are defined for this step."}
            </p>
          ) : (
            <ul className="mt-2 mb-0 grid list-disc gap-1.5 pl-4 text-xs text-fg">
              {step.alternatives.map((a) => (
                <li key={`${a.kind}:${a.id}`}>
                  <strong>{a.label}</strong>: {a.description}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export function DebriefClient({
  scenarioId,
  scenarioTitle,
  relatedDecisions = [],
}: {
  scenarioId: string;
  scenarioTitle?: string;
  relatedDecisions?: { id: string; title: string; href: string }[];
}): ReactNode {
  const router = useRouter();
  const sessionId = useSearchParams().get("session");
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (sessionId === null) {
      void Promise.resolve().then(() => !cancelled && setLoad({ kind: "not-found" }));
      return () => {
        cancelled = true;
      };
    }
    fetchDebrief(sessionId).then(
      (debrief) => !cancelled && setLoad({ kind: "ready", debrief }),
      (err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiRequestError) {
          if (err.status === 404) return setLoad({ kind: "not-found" });
          if (err.status === 409 && err.code === "SESSION_NOT_CONCLUDED") {
            return setLoad({ kind: "not-concluded", message: err.message });
          }
        }
        setLoad({
          kind: "error",
          message: err instanceof Error ? err.message : "Failed to load the debrief.",
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  async function onRetry(debrief: DebriefResult): Promise<void> {
    setRetryError(null);
    setRetrying(true);
    try {
      // Pin the version the finished session ran against.
      const { sessionId: newKey } = await createSession(scenarioId, debrief.scenarioVersion);
      try {
        const store = getBrowserStore();
        const title =
          readProgress(store).find((e) => e.sessionKey === sessionId)?.scenarioTitle ??
          scenarioTitle ??
          scenarioId;
        addProgress(store, {
          sessionKey: newKey,
          scenarioId,
          scenarioTitle: title,
          startedAt: new Date().toISOString(),
        });
      } catch {
        // History is best-effort and must not block the retry.
      }
      router.push(
        `/simulator/${encodeURIComponent(scenarioId)}/run/?session=${encodeURIComponent(newKey)}`,
      );
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : "Failed to start a new attempt.");
      setRetrying(false);
    }
  }

  const runHref = `/simulator/${encodeURIComponent(scenarioId)}/run/?session=${encodeURIComponent(sessionId ?? "")}`;

  switch (load.kind) {
    case "loading":
      return (
        <p role="status" className="text-muted">
          Loading debrief…
        </p>
      );
    case "not-found":
      return (
        <div role="alert" className={cardClass(false, "bg-surface")}>
          <h1 className="m-0 text-2xl font-semibold">Session not found</h1>
          <p className="mt-2 mb-0">
            <Link href="/simulator/" className={`underline ${focusRing}`}>
              Back to scenarios
            </Link>
          </p>
        </div>
      );
    case "not-concluded":
      return (
        <Notice role="alert" tone="warning">
          <p className="m-0">{load.message}</p>
          <p className="mt-2 mb-0">
            <Link href={runHref} className={`underline ${focusRing}`}>
              Back to the session
            </Link>
          </p>
        </Notice>
      );
    case "error":
      return (
        <Notice role="alert" tone="danger">
          {load.message}
        </Notice>
      );
    case "ready":
      break;
  }

  const { debrief } = load;
  const outcome = outcomeStyle(debrief.terminalOutcome, debrief.sessionStatus);

  return (
    <article aria-labelledby="debrief-title" className="grid gap-8">
      <Notice tone={outcome.tone} className="p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={outcome.tone}>{outcome.label}</Chip>
          {debrief.terminalOutcome !== null ? (
            <span className="font-mono text-xs text-muted">Outcome: {debrief.terminalOutcome}</span>
          ) : null}
        </div>
        <h1 id="debrief-title" className="mt-3 mb-0 text-3xl font-bold tracking-tight">
          Debrief{scenarioTitle ? `: ${scenarioTitle}` : ""}
        </h1>
        {debrief.terminalDebrief !== null ? (
          <p className="mt-2 mb-0 max-w-3xl text-sm text-fg">{debrief.terminalDebrief}</p>
        ) : null}
      </Notice>

      <section aria-labelledby="scores-h">
        <h2 id="scores-h" className="m-0 text-xl font-semibold">
          Scores across six independent dimensions
        </h2>
        <p className="mt-1 mb-0 text-xs text-muted">
          Each engineering skill is scored independently so strengths and blind spots stay visible.
        </p>
        <dl className="mt-4 mb-0 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SCORE_DIMENSION_KEYS.map((key) => {
            const val = debrief.scores[key];
            const high = val >= debrief.maxScore * 0.75;
            return (
              <div key={key} className={cardClass(false, "flex flex-col justify-between bg-bg p-4")}>
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-sm font-semibold text-fg">{debrief.labels[key]}</dt>
                    <span className="font-mono text-sm font-bold text-fg">
                      {val} / {debrief.maxScore}
                    </span>
                  </div>
                  <div className="mt-2">
                    <ProgressBar value={val} max={debrief.maxScore} tone={high ? "success" : "info"} />
                  </div>
                </div>
                <dd className="mt-3 m-0 text-xs text-muted">
                  <p className="m-0">{debrief.feedback[key]}</p>
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section aria-labelledby="replay-h">
        <h2 id="replay-h" className="mb-3 text-xl font-semibold">
          Decision replay
        </h2>
        {sessionId !== null ? <Replay sessionId={sessionId} /> : null}
      </section>

      <section aria-labelledby="next-steps-h" className={cardClass(false, "bg-surface")}>
        <h2 id="next-steps-h" className="m-0 text-base font-semibold">
          Continue learning
        </h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void onRetry(debrief)}
            disabled={retrying}
            className={buttonClass("primary", focusRing)}
          >
            {retrying ? "Starting…" : "Retry scenario"}
          </button>
          <Link href="/simulator/" className={buttonClass("secondary", focusRing)}>
            Explore more scenarios
          </Link>
          {debrief.incidentSlug !== "" ? (
            <Link
              href={`/incidents/${encodeURIComponent(debrief.incidentSlug)}/`}
              className={`text-sm font-semibold text-accent underline ${focusRing}`}
            >
              View the source incident →
            </Link>
          ) : null}
        </div>

        {relatedDecisions.length > 0 ? (
          <div className="mt-4 border-t border-line pt-4">
            <p className="m-0 text-xs font-semibold text-muted">Related Architecture Decisions:</p>
            <ul className="mt-2 mb-0 flex list-none flex-wrap gap-2 p-0">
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

        {retryError !== null ? (
          <Notice role="alert" tone="danger" className="mt-3 text-sm">
            {retryError}
          </Notice>
        ) : null}
      </section>
    </article>
  );
}
