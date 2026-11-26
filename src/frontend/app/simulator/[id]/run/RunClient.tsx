"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  abandonRunSession,
  ApiRequestError,
  fetchRunSession,
  fetchSessionOptions,
  pauseRunSession,
  requestEvidence,
  resumeRunSession,
  submitAction,
  type ActionOption,
  type EvidenceResponse,
  type RunSession,
  type SessionOptions,
} from "../../../../lib/session-client";
import { buttonClass, cardClass, Chip, cx, Notice, ProgressBar } from "../../../components/ui";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const TERMINAL = new Set(["completed", "abandoned", "timed_out"]);

type Load =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "fatal"; message: string }
  | { kind: "ready"; session: RunSession; options: SessionOptions };

function ConfirmDialog({
  action,
  rationale,
  onConfirm,
  onCancel,
}: {
  action: ActionOption;
  rationale: string;
  onConfirm: () => void;
  onCancel: () => void;
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    return () => previous?.focus();
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>): void {
    if (e.key === "Escape") {
      e.stopPropagation();
      onCancel();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>("button") ?? []);
    const first = items[0];
    const last = items[items.length - 1];
    if (first === undefined || last === undefined) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-fg/50 px-4">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
        onKeyDown={onKeyDown}
        className="w-full max-w-md rounded-xl border border-danger/40 bg-bg p-6 shadow-lift"
      >
        <Chip tone="danger">Irreversible Action</Chip>
        <h2 id="confirm-title" className="mt-2 mb-0 text-lg font-semibold text-fg">
          Confirm irreversible action: {action.label}
        </h2>
        <div id="confirm-desc" className="mt-3 text-sm text-fg">
          <p className="m-0">This action is irreversible and cannot be undone.</p>
          <p className="mt-3 mb-1 font-medium">It modifies these state attributes:</p>
          <ul className="m-0 list-disc pl-6 font-mono text-xs text-muted">
            {(action.modifiedAttributes ?? []).map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          {rationale !== "" ? (
            <p className="mt-3 mb-0 rounded-lg border border-line bg-surface p-2.5 text-xs">
              <strong className="text-fg">Rationale:</strong> {rationale}
            </p>
          ) : null}
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className={buttonClass("secondary", focusRing)}>
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className={buttonClass("primary", focusRing)}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

function healthVisual(status: string): { dot: string; tone: "success" | "warning" | "danger" | "neutral" } {
  const s = status.toLowerCase();
  if (s === "healthy" || s === "ok") return { dot: "bg-success", tone: "success" };
  if (s === "degraded" || s === "warning") return { dot: "bg-warning", tone: "warning" };
  if (s === "down" || s === "critical" || s === "failed") return { dot: "bg-danger", tone: "danger" };
  return { dot: "bg-muted", tone: "neutral" };
}

function EvidencePayloadView({ payload }: { payload: unknown }): ReactNode {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return <pre className="mt-2 overflow-auto rounded-lg bg-surface p-3 font-mono text-xs">{JSON.stringify(payload, null, 2)}</pre>;
  }
  const obj = payload as Record<string, unknown>;
  const description = typeof obj["description"] === "string" ? obj["description"] : null;
  const entries = Array.isArray(obj["entries"]) ? obj["entries"].map(String) : null;
  const tableRows = (
    Array.isArray(obj["data_points"])
      ? obj["data_points"]
      : Array.isArray(obj["clusters"])
        ? obj["clusters"]
        : Array.isArray(obj["changes"]) && typeof obj["changes"][0] === "object"
          ? obj["changes"]
          : null
  ) as Record<string, unknown>[] | null;

  const listKeys = ["dependents", "signals", "paths", "policy", "changes"].filter(
    (k) => Array.isArray(obj[k]) && typeof (obj[k] as unknown[])[0] === "string",
  );
  const scalarMeta = Object.entries(obj).filter(
    ([k, v]) =>
      k !== "description" &&
      (typeof v === "string" || typeof v === "number" || typeof v === "boolean"),
  );

  return (
    <div className="mt-2.5 grid gap-2.5 rounded-lg border border-line bg-bg p-3 text-xs">
      {description ? <p className="m-0 font-medium text-fg">{description}</p> : null}

      {scalarMeta.length > 0 ? (
        <dl className="m-0 grid grid-cols-1 gap-1.5 border-t border-line pt-2 sm:grid-cols-2">
          {scalarMeta.map(([k, v]) => (
            <div key={k} className="flex flex-wrap gap-1">
              <dt className="font-mono text-muted">{k}:</dt>
              <dd className="m-0 font-mono font-semibold text-fg">{String(v)}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {tableRows && tableRows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left font-mono text-[11px]">
            <thead>
              <tr>
                {Object.keys(tableRows[0]!).map((col) => (
                  <th key={col} className="border-b border-line px-2 py-1 text-muted">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row, idx) => (
                <tr key={idx}>
                  {Object.values(row).map((val, cIdx) => (
                    <td key={cIdx} className="border-b border-line/60 px-2 py-1 text-fg">
                      {String(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {entries && entries.length > 0 ? (
        <div className="rounded-md border border-line bg-surface p-2.5 font-mono text-[11px] leading-relaxed text-fg">
          {entries.map((line, i) => (
            <div key={i} className="whitespace-pre-wrap">
              {line}
            </div>
          ))}
        </div>
      ) : null}

      {listKeys.map((k) => (
        <ul key={k} className="m-0 grid list-disc gap-1 pl-4 text-fg">
          {(obj[k] as string[]).map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ))}
    </div>
  );
}

export function RunClient({
  scenarioId,
  scenarioTitle,
  timeLimitMin,
}: {
  scenarioId: string;
  scenarioTitle?: string;
  timeLimitMin?: number;
}): ReactNode {
  const router = useRouter();
  const sessionId = useSearchParams().get("session");
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState<ActionOption | null>(null);
  const [results, setResults] = useState<Record<string, EvidenceResponse>>({});

  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  /** Fetches the session view; pure with respect to component state. */
  const fetchLoad = useCallback(async (): Promise<Load | "terminal"> => {
    if (sessionId === null || sessionId === "") return { kind: "not-found" };
    try {
      const [session, options] = await Promise.all([
        fetchRunSession(sessionId),
        fetchSessionOptions(sessionId),
      ]);
      if (TERMINAL.has(session.status)) {
        routerRef.current.push(
          `/simulator/${encodeURIComponent(scenarioId)}/debrief/?session=${encodeURIComponent(sessionId)}`,
        );
        return "terminal";
      }
      return { kind: "ready", session, options };
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) return { kind: "not-found" };
      return {
        kind: "fatal",
        message: err instanceof Error ? err.message : "Failed to load the session.",
      };
    }
  }, [sessionId, scenarioId]);

  const refresh = useCallback(async (): Promise<void> => {
    const next = await fetchLoad();
    if (next !== "terminal") setLoad(next);
  }, [fetchLoad]);

  useEffect(() => {
    let cancelled = false;
    void fetchLoad().then((next) => {
      if (!cancelled && next !== "terminal") setLoad(next);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchLoad]);

  async function run(op: (id: string) => Promise<unknown>): Promise<void> {
    if (sessionId === null) {
      setLoad({ kind: "not-found" });
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await op(sessionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The request failed.");
    }
    await refresh();
    setBusy(false);
  }

  if (load.kind === "loading") {
    return (
      <p role="status" aria-live="polite" className="text-muted">
        Loading session…
      </p>
    );
  }
  if (load.kind === "not-found") {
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
  }
  if (load.kind === "fatal") {
    return (
      <Notice role="alert" tone="danger">
        {load.message}
      </Notice>
    );
  }

  const { session, options } = load;
  const paused = session.status === "paused";
  const disabled = paused || busy;
  const s = session.state;
  const title = session.scenarioTitle ?? scenarioTitle ?? "Incident simulation";
  const budget = session.timeLimitMin ?? timeLimitMin;
  const hasDown = Object.values(s.service_health).some((v) => v.toLowerCase() === "down");
  const hasDegraded = Object.values(s.service_health).some((v) => v.toLowerCase() === "degraded");
  const impactTone = hasDown ? "danger" : hasDegraded ? "warning" : "success";

  const rationaleFor = (a: ActionOption): string =>
    rationales[a.id] ?? a.rationale_options[0] ?? "";
  const doAction = (a: ActionOption): void => {
    void run((id) => submitAction(id, a.id, rationaleFor(a)));
  };

  return (
    <div className="grid gap-6">
      {/* Top Operations HUD */}
      <header className={cardClass(false, "bg-surface p-4 sm:p-5")}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone={paused ? "warning" : "info"}>
                <span role="status" aria-live="polite">
                  {paused ? "Paused" : "Active"}
                </span>
              </Chip>
              <span className="font-mono text-xs text-muted">State: {s.id}</span>
            </div>
            <h1 className="mt-2 mb-0 text-2xl font-bold tracking-tight">{title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {paused ? (
              <button
                type="button"
                className={buttonClass("primary", focusRing)}
                disabled={busy}
                onClick={() => void run((id) => resumeRunSession(id))}
              >
                Resume
              </button>
            ) : (
              <button
                type="button"
                className={buttonClass("secondary", focusRing)}
                disabled={busy}
                onClick={() => void run((id) => pauseRunSession(id))}
              >
                Pause
              </button>
            )}
            <button
              type="button"
              className={buttonClass("danger", focusRing)}
              disabled={busy}
              onClick={() => void run((id) => abandonRunSession(id))}
            >
              Abandon
            </button>
          </div>
        </div>

        <div className="mt-4 border-t border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span id="sim-time-label" className="font-medium text-muted">
              Simulated time (not wall-clock time)
            </span>
            <span role="timer" aria-labelledby="sim-time-label" className="font-mono font-semibold text-fg">
              {session.simTimeElapsed} min{budget ? ` / ${budget} min limit` : ""}
            </span>
          </div>
          {budget ? (
            <div className="mt-2">
              <ProgressBar
                value={session.simTimeElapsed}
                max={budget}
                tone={session.simTimeElapsed >= budget * 0.8 ? "info" : "info"}
              />
            </div>
          ) : null}
        </div>
      </header>

      {error !== null ? (
        <Notice role="alert" tone="danger" className="text-sm">
          {error}
        </Notice>
      ) : null}

      {/* Two-Column War Room */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Left Column: Live System Telemetry & Journal */}
        <div className="grid content-start gap-5">
          <section aria-labelledby="state-h" className={cardClass(false, "grid gap-5")}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="state-h" className="m-0 text-lg font-semibold">
                Live System Telemetry
              </h2>
            </div>

            <Notice tone={impactTone}>
              <h3 className="m-0 text-xs font-semibold tracking-wider uppercase">Customer impact</h3>
              <p className="mt-1 mb-0 text-sm font-medium">{s.customer_impact}</p>
            </Notice>

            <div>
              <h3 className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">Service health</h3>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(s.service_health).map(([svc, val]) => {
                  const vis = healthVisual(val);
                  return (
                    <div
                      key={svc}
                      className="flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                    >
                      <span className="font-mono text-xs font-medium text-fg">{svc}</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize">
                        <span aria-hidden="true" className={cx("inline-block h-2 w-2 rounded-full", vis.dot)} />
                        {val}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">Metrics</h3>
              <dl className="mt-2 mb-0 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(s.metrics).map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-line bg-surface px-3 py-2">
                    <dt className="truncate font-mono text-[11px] text-muted">{k}</dt>
                    <dd className="mt-0.5 m-0 font-mono text-base font-bold text-fg">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <h3 className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">Active alerts</h3>
              {s.active_alerts.length === 0 ? (
                <p className="mt-2 mb-0 text-sm text-muted">None</p>
              ) : (
                <ul className="mt-2 m-0 flex list-none flex-wrap gap-2 p-0">
                  {s.active_alerts.map((alert) => (
                    <li
                      key={alert}
                      className="rounded-md border border-danger/30 bg-danger-soft px-2.5 py-1 font-mono text-xs font-semibold text-danger"
                    >
                      {alert}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {session.journal && session.journal.length > 0 ? (
            <section aria-labelledby="journal-h" className={cardClass(false, "bg-surface")}>
              <h2 id="journal-h" className="m-0 text-base font-semibold">
                Incident Timeline Journal
              </h2>
              <ol className="mt-3 m-0 grid list-none gap-2.5 p-0 text-xs">
                {session.journal.map((entry) => (
                  <li key={entry.sequencePos} className="rounded-lg border border-line bg-bg p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-fg">
                        {entry.eventType === "action" ? "Action" : "Evidence"}: {entry.label}
                      </span>
                      <span className="font-mono text-muted">T+{entry.simTime}m</span>
                    </div>
                    {entry.rationale ? (
                      <p className="mt-1 mb-0 text-muted">Rationale: {entry.rationale}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        {/* Right Column: Diagnostics & Response Actions */}
        <div className="grid content-start gap-5">
          <section aria-labelledby="evidence-h" className={cardClass(false)}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="evidence-h" className="m-0 text-lg font-semibold">
                Gather Evidence
              </h2>
              <span className="text-xs text-muted">Inspect telemetry before acting</span>
            </div>
            {options.evidence.length === 0 ? (
              <p className="mt-3 mb-0 text-sm text-muted">No additional evidence available in this state.</p>
            ) : (
              <ul className="mt-3 m-0 grid list-none gap-3 p-0">
                {options.evidence.map((ev) => {
                  const result = results[ev.id];
                  return (
                    <li key={ev.id} className="rounded-xl border border-line bg-surface p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Chip tone="info">{ev.type}</Chip>
                          <Chip tone="neutral">{ev.category}</Chip>
                          {ev.requested ? <Chip tone="success">Requested</Chip> : null}
                        </div>
                        <span className="font-mono text-xs text-muted">{ev.time_cost} min</span>
                      </div>
                      <button
                        type="button"
                        disabled={disabled}
                        className={buttonClass("secondary", `mt-2.5 w-full justify-between text-xs ${focusRing}`)}
                        onClick={() =>
                          void run(async (id) => {
                            const r = await requestEvidence(id, ev.id);
                            setResults((prev) => ({ ...prev, [ev.id]: r }));
                          })
                        }
                      >
                        <span>
                          Request {ev.id} ({ev.type}, {ev.time_cost} min)
                        </span>
                        <span aria-hidden="true">→</span>
                      </button>
                      {result === undefined ? null : result.status === "unavailable" ? (
                        <p className="mt-2 mb-0 text-xs text-danger">Evidence {ev.id} is unavailable.</p>
                      ) : (
                        <EvidencePayloadView payload={result.payload} />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="actions-h" className={cardClass(false)}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="actions-h" className="m-0 text-lg font-semibold">
                Response Actions
              </h2>
              <span className="text-xs text-muted">Choose rationale &amp; execute</span>
            </div>
            <ul className="mt-3 m-0 grid list-none gap-3 p-0">
              {options.actions.map((a) => (
                <li
                  key={a.id}
                  className={cx(
                    "rounded-xl border p-3.5",
                    a.available ? "border-line bg-bg" : "border-line/70 bg-surface/60 opacity-80",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-fg">{a.label}</span>
                    <div className="flex items-center gap-1.5">
                      <Chip tone={a.reversible ? "neutral" : "danger"}>
                        {a.reversible ? "Reversible" : "Irreversible"}
                      </Chip>
                      <span className="font-mono text-xs text-muted">{a.time_cost} min</span>
                    </div>
                  </div>

                  {a.rationale_options.length > 0 ? (
                    <label className="mt-2.5 block text-xs font-medium text-muted">
                      Rationale for {a.label}
                      <select
                        value={rationaleFor(a)}
                        disabled={disabled}
                        onChange={(e) => setRationales({ ...rationales, [a.id]: e.target.value })}
                        className={`mt-1 block w-full rounded-lg border border-border bg-bg p-2 text-xs text-fg ${focusRing}`}
                      >
                        {a.rationale_options.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  <button
                    type="button"
                    disabled={disabled || !a.available}
                    aria-describedby={a.available ? undefined : `unmet-${a.id}`}
                    onClick={() => (a.reversible ? doAction(a) : setConfirming(a))}
                    className={buttonClass(
                      a.reversible ? "secondary" : "primary",
                      `mt-3 w-full text-xs ${focusRing}`,
                    )}
                  >
                    Perform {a.label}
                  </button>

                  {!a.available ? (
                    <p id={`unmet-${a.id}`} className="mt-2 mb-0 font-mono text-[11px] text-muted">
                      Unavailable: {a.unmetPreconditions.join("; ")}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {confirming !== null ? (
        <ConfirmDialog
          action={confirming}
          rationale={rationaleFor(confirming)}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            const a = confirming;
            setConfirming(null);
            doAction(a);
          }}
        />
      ) : null}
    </div>
  );
}
