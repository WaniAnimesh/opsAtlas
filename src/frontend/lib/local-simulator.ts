/**
 * Client-side deterministic incident simulation runtime & 6-dimension scoring engine.
 * Loads scenario definitions from `/scenarios-bundle.json` (generated from `content/`)
 * and persists sessions in `localStorage`, giving 100% static-site playability on
 * Cloudflare Pages with exact parity to the Worker API engine.
 */

import type { ScenarioDifficulty, ScenarioSummary } from "./scenarios";
import {
  ApiRequestError,
  type ActionOption,
  type DebriefResult,
  type EvidenceOption,
  type EvidenceResponse,
  type ReplayAlternative,
  type ReplayEvidenceRef,
  type ReplayStep,
  type RunScenarioState,
  type RunSession,
  type ScenarioBrief,
  type ScoreDimensionKey,
  type SessionOptions,
  type SessionStatus,
} from "./session-client";

interface Condition {
  field: string;
  operator: string;
  value: unknown;
}

interface StateEffect {
  field: string;
  value: unknown;
}

interface ScenarioActionDef {
  id: string;
  label: string;
  preconditions: Condition[];
  time_cost: number;
  effects: StateEffect[];
  side_effects: StateEffect[];
  delayed_effects: { delay: number; effect: StateEffect }[];
  reversible: boolean;
  rationale_options: string[];
}

interface ScenarioTransitionDef {
  from_state_id: string;
  trigger: string;
  guard: Condition | null;
  to_state_id: string;
  effects: StateEffect[];
  delayed_effects: { delay: number; effect: StateEffect }[];
}

interface EvidenceDef {
  id: string;
  category: string;
  type: string;
  time_cost: number;
  payload: unknown;
}

interface ScenarioDefinition {
  initial_state_id: string;
  states: Record<string, RunScenarioState>;
  actions: Record<string, ScenarioActionDef>;
  transitions: ScenarioTransitionDef[];
  evidence: Record<string, EvidenceDef>;
}

export interface BundledScenario {
  id: string;
  incident_slug: string;
  title: string;
  objective: string;
  difficulty: ScenarioDifficulty;
  est_duration_min: number;
  time_limit_min?: number;
  rubric_version: string;
  skill_tags: string[];
  version: string;
  definition: ScenarioDefinition;
}

interface TerminalMapping {
  outcome: string;
  recoveryFraction: number;
  debrief: string;
}

interface BundledRubric {
  version: string;
  maxScore: number;
  criteria: {
    diagnosticQuality: { minEvidenceBeforeMitigation: number };
    recoveryQuality: { unmappedTerminalFraction: number };
    communication: { actionKeywords: string[] };
  };
  terminalStates: Record<string, TerminalMapping>;
}

interface IncidentMeta {
  failure_domain: string;
  org: string;
  incident_date: string;
  related_decisions: string[];
}

export interface SimulatorBundle {
  scenarios: BundledScenario[];
  rubrics: Record<string, BundledRubric>;
  incidentMeta: Record<string, IncidentMeta>;
}

export interface LocalJournalEvent {
  sequencePos: number;
  simTime: number;
  eventType: "initial_state" | "action" | "evidence_request" | "pause" | "resume" | "abandon" | "timeout";
  actionId?: string;
  actionLabel?: string;
  rationale?: string;
  evidenceId?: string;
  evidenceType?: string;
  stateSnapshot: RunScenarioState;
  wallTime: string;
}

interface StoredLocalSession {
  id: string;
  scenarioId: string;
  scenarioVersion: string;
  rubricVersion: string;
  status: SessionStatus;
  startedAt: string;
  endedAt?: string;
  simTimeElapsed: number;
  scenario: BundledScenario;
  events: LocalJournalEvent[];
}

const STORAGE_KEY = "opsatlas.local_sim_sessions.v1";
const BUNDLE_URL = "/scenarios-bundle.json";
const MAX_STORED_SESSIONS = 30;
const MAX_ALT_DESC = 200;

export const LOCAL_SESSION_PREFIX = "local_";

let cachedBundle: SimulatorBundle | null = null;

export function isLocalSessionId(sessionId: string): boolean {
  return sessionId.startsWith(LOCAL_SESSION_PREFIX);
}

export function setSimulatorBundleForTest(bundle: SimulatorBundle | null): void {
  cachedBundle = bundle;
}

export async function loadSimulatorBundle(signal?: AbortSignal): Promise<SimulatorBundle> {
  if (cachedBundle) return cachedBundle;
  const init: RequestInit = { headers: { Accept: "application/json" } };
  if (signal) init.signal = signal;
  const res = await fetch(BUNDLE_URL, init);
  if (!res.ok) {
    throw new Error(`Failed to load simulator scenarios bundle (${res.status}).`);
  }
  const data = (await res.json()) as SimulatorBundle;
  cachedBundle = data;
  return data;
}

function readSessions(): Record<string, StoredLocalSession> {
  if (typeof window === "undefined" || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredLocalSession>;
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeSessions(map: Record<string, StoredLocalSession>): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const entries = Object.values(map).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const trimmed = Object.fromEntries(entries.slice(0, MAX_STORED_SESSIONS).map((s) => [s.id, s]));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota issues.
  }
}

function getStoredSession(sessionId: string): StoredLocalSession {
  const session = readSessions()[sessionId];
  if (!session) {
    throw new ApiRequestError(404, "Session not found.", "SESSION_NOT_FOUND");
  }
  return session;
}

function saveStoredSession(session: StoredLocalSession): void {
  const map = readSessions();
  map[session.id] = session;
  writeSessions(map);
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function readField(state: RunScenarioState, field: string): unknown {
  let cur: unknown = state;
  for (const seg of field.split(".")) {
    if (typeof cur !== "object" || cur === null) return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

function applyEffect(state: RunScenarioState, effect: StateEffect): void {
  const parts = effect.field.split(".");
  if (parts.length === 0) return;
  let target = state as unknown as Record<string, unknown>;
  for (const seg of parts.slice(0, -1)) {
    if (typeof target[seg] !== "object" || target[seg] === null) {
      target[seg] = {};
    }
    target = target[seg] as Record<string, unknown>;
  }
  const last = parts[parts.length - 1];
  if (last) target[last] = clone(effect.value);
}

function evaluateCondition(state: RunScenarioState, c: Condition): boolean {
  const actual = readField(state, c.field);
  const op = c.operator.toLowerCase();
  switch (op) {
    case "eq":
    case "equal":
    case "equals":
    case "===":
      return JSON.stringify(actual) === JSON.stringify(c.value);
    case "neq":
    case "not_eq":
    case "!==":
      return JSON.stringify(actual) !== JSON.stringify(c.value);
    case "gt":
      return typeof actual === "number" && typeof c.value === "number" && actual > c.value;
    case "gte":
    case "ge":
      return typeof actual === "number" && typeof c.value === "number" && actual >= c.value;
    case "lt":
      return typeof actual === "number" && typeof c.value === "number" && actual < c.value;
    case "lte":
    case "le":
      return typeof actual === "number" && typeof c.value === "number" && actual <= c.value;
    case "in":
      return Array.isArray(c.value) && c.value.some((v) => JSON.stringify(actual) === JSON.stringify(v));
    case "not_in":
      return Array.isArray(c.value) && !c.value.some((v) => JSON.stringify(actual) === JSON.stringify(v));
    case "contains":
      return typeof actual === "string" && typeof c.value === "string"
        ? actual.includes(c.value)
        : Array.isArray(actual) && actual.includes(c.value);
    case "exists":
      return actual !== undefined;
    case "not_exists":
      return actual === undefined;
    default:
      return false;
  }
}

function unmetPreconditions(state: RunScenarioState, action: ScenarioActionDef): string[] {
  return action.preconditions
    .filter((c) => !evaluateCondition(state, c))
    .map((c) => `${c.field} ${c.operator} ${JSON.stringify(c.value)}`);
}

function currentState(session: StoredLocalSession): RunScenarioState {
  const last = session.events[session.events.length - 1];
  return clone(last ? last.stateSnapshot : session.scenario.definition.states[session.scenario.definition.initial_state_id]!);
}

function generateLocalKey(): string {
  const rand =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return `${LOCAL_SESSION_PREFIX}${rand}`;
}

function checkTimeout(session: StoredLocalSession, state: RunScenarioState): void {
  const limit = session.scenario.time_limit_min;
  if (limit !== undefined && session.status === "active" && session.simTimeElapsed > limit) {
    session.status = "timed_out";
    session.endedAt = new Date().toISOString();
    session.events.push({
      sequencePos: session.events.length,
      simTime: session.simTimeElapsed,
      eventType: "timeout",
      stateSnapshot: clone(state),
      wallTime: session.endedAt,
    });
  }
}

/* ----------------------------- Public API -------------------------------- */

export async function listLocalScenarios(signal?: AbortSignal): Promise<ScenarioSummary[]> {
  const bundle = await loadSimulatorBundle(signal);
  return bundle.scenarios.map((s) => {
    const meta = bundle.incidentMeta[s.incident_slug];
    return {
      id: s.id,
      incident_slug: s.incident_slug,
      title: s.title,
      objective: s.objective,
      difficulty: s.difficulty,
      est_duration_min: s.est_duration_min,
      ...(s.time_limit_min !== undefined ? { time_limit_min: s.time_limit_min } : {}),
      ...(meta?.failure_domain ? { failure_domain: meta.failure_domain } : {}),
      skill_tags: [...s.skill_tags],
      version: s.version,
    };
  });
}

export async function getLocalScenarioBrief(id: string): Promise<ScenarioBrief> {
  const bundle = await loadSimulatorBundle();
  const s = bundle.scenarios.find((x) => x.id === id);
  if (!s) {
    throw new ApiRequestError(404, `Scenario "${id}" was not found.`, "SCENARIO_NOT_FOUND");
  }
  const initState = s.definition.states[s.definition.initial_state_id];
  const meta = bundle.incidentMeta[s.incident_slug];
  return {
    id: s.id,
    title: s.title,
    objective: s.objective,
    difficulty: s.difficulty,
    est_duration_min: s.est_duration_min,
    ...(s.time_limit_min !== undefined ? { time_limit_min: s.time_limit_min } : {}),
    incident_slug: s.incident_slug,
    ...(meta?.failure_domain ? { failure_domain: meta.failure_domain } : {}),
    ...(initState ? { initial_alerts: [...initState.active_alerts], initial_impact: initState.customer_impact } : {}),
    ...(meta?.related_decisions ? { related_decisions: [...meta.related_decisions] } : {}),
    skill_tags: [...s.skill_tags],
    version: s.version,
  };
}

export async function createLocalSession(
  scenarioId: string,
  _scenarioVersion?: string,
): Promise<{ sessionId: string }> {
  const bundle = await loadSimulatorBundle();
  const scenario = bundle.scenarios.find((x) => x.id === scenarioId);
  if (!scenario) {
    throw new ApiRequestError(404, `Scenario "${scenarioId}" was not found.`, "SCENARIO_NOT_FOUND");
  }
  const initState = scenario.definition.states[scenario.definition.initial_state_id];
  if (!initState) {
    throw new ApiRequestError(404, "Initial state missing.", "SCENARIO_VERSION_NOT_FOUND");
  }
  const sessionId = generateLocalKey();
  const now = new Date().toISOString();
  const stored: StoredLocalSession = {
    id: sessionId,
    scenarioId: scenario.id,
    scenarioVersion: scenario.version,
    rubricVersion: scenario.rubric_version,
    status: "active",
    startedAt: now,
    simTimeElapsed: 0,
    scenario: clone(scenario),
    events: [
      {
        sequencePos: 0,
        simTime: 0,
        eventType: "initial_state",
        stateSnapshot: clone(initState),
        wallTime: now,
      },
    ],
  };
  saveStoredSession(stored);
  return { sessionId };
}

export function getLocalRunSession(sessionId: string): RunSession {
  const s = getStoredSession(sessionId);
  return {
    id: s.id,
    status: s.status,
    simTimeElapsed: s.simTimeElapsed,
    ...(s.scenario.time_limit_min !== undefined ? { timeLimitMin: s.scenario.time_limit_min } : {}),
    scenarioTitle: s.scenario.title,
    state: currentState(s),
    journal: s.events
      .filter((e) => e.eventType === "action" || e.eventType === "evidence_request")
      .map((e) => ({
        sequencePos: e.sequencePos,
        simTime: e.simTime,
        eventType: e.eventType as "action" | "evidence_request",
        label: e.eventType === "action" ? (e.actionLabel ?? e.actionId ?? "") : (e.evidenceId ?? ""),
        ...(e.rationale ? { rationale: e.rationale } : {}),
      })),
  };
}

export function getLocalSessionOptions(sessionId: string): SessionOptions {
  const s = getStoredSession(sessionId);
  const state = currentState(s);
  const def = s.scenario.definition;

  const actions: ActionOption[] = Object.values(def.actions).map((a) => {
    const unmet = unmetPreconditions(state, a);
    return {
      id: a.id,
      label: a.label,
      time_cost: a.time_cost,
      reversible: a.reversible,
      rationale_options: [...a.rationale_options],
      available: unmet.length === 0,
      unmetPreconditions: unmet,
      ...(a.reversible
        ? {}
        : { modifiedAttributes: [...new Set([...a.effects, ...a.side_effects].map((e) => e.field))] }),
    };
  });

  const requestedIds = new Set(
    s.events.filter((e) => e.eventType === "evidence_request" && e.evidenceId).map((e) => e.evidenceId!),
  );
  const evidence: EvidenceOption[] = [];
  for (const id of state.evidence_available) {
    const ev = def.evidence[id];
    if (!ev) continue;
    evidence.push({
      id: ev.id,
      type: ev.type,
      category: ev.category,
      time_cost: ev.time_cost,
      requested: requestedIds.has(ev.id),
    });
  }

  return { sessionId: s.id, status: s.status, stateId: state.id, actions, evidence };
}

export function applyLocalAction(sessionId: string, actionId: string, rationale: string): void {
  const s = getStoredSession(sessionId);
  if (s.status !== "active") {
    throw new ApiRequestError(409, "Session is not active.", "SESSION_NOT_ACTIVE");
  }
  const state = currentState(s);
  const def = s.scenario.definition;
  const action = def.actions[actionId];
  if (!action) {
    throw new ApiRequestError(400, `Action "${actionId}" not found.`, "INVALID_INPUT");
  }
  const unmet = unmetPreconditions(state, action);
  if (unmet.length > 0) {
    throw new ApiRequestError(409, `Precondition failed: ${unmet.join("; ")}`, "ACTION_PRECONDITION_FAILED");
  }

  const transition = def.transitions.find(
    (t) => t.from_state_id === state.id && t.trigger === action.id && (t.guard === null || evaluateCondition(state, t.guard)),
  );
  const nextState = clone(
    transition ? (def.states[transition.to_state_id] ?? { ...state, id: transition.to_state_id }) : state,
  );
  for (const eff of action.effects) applyEffect(nextState, eff);
  for (const eff of action.side_effects) applyEffect(nextState, eff);
  for (const eff of transition?.effects ?? []) applyEffect(nextState, eff);

  const simTimeAfter = s.simTimeElapsed + action.time_cost;
  const now = new Date().toISOString();
  s.simTimeElapsed = simTimeAfter;
  s.events.push({
    sequencePos: s.events.length,
    simTime: simTimeAfter,
    eventType: "action",
    actionId: action.id,
    actionLabel: action.label,
    rationale,
    stateSnapshot: nextState,
    wallTime: now,
  });

  if (nextState.is_terminal) {
    s.status = "completed";
    s.endedAt = now;
  } else {
    checkTimeout(s, nextState);
  }
  saveStoredSession(s);
}

export function requestLocalEvidence(sessionId: string, evidenceId: string): EvidenceResponse {
  const s = getStoredSession(sessionId);
  if (s.status !== "active") {
    throw new ApiRequestError(409, "Session is not active.", "SESSION_NOT_ACTIVE");
  }
  const state = currentState(s);
  const ev = s.scenario.definition.evidence[evidenceId];
  const available = Boolean(ev && state.evidence_available.includes(evidenceId));
  const simTimeAfter = s.simTimeElapsed + (available && ev ? ev.time_cost : 0);
  const now = new Date().toISOString();
  s.simTimeElapsed = simTimeAfter;
  s.events.push({
    sequencePos: s.events.length,
    simTime: simTimeAfter,
    eventType: "evidence_request",
    evidenceId,
    ...(ev ? { evidenceType: ev.type } : {}),
    stateSnapshot: clone(state),
    wallTime: now,
  });
  checkTimeout(s, state);
  saveStoredSession(s);
  return available && ev
    ? { evidenceId, status: "available", payload: clone(ev.payload) }
    : { evidenceId, status: "unavailable" };
}

export function pauseLocalSession(sessionId: string): void {
  const s = getStoredSession(sessionId);
  if (s.status === "active") {
    s.status = "paused";
    s.events.push({
      sequencePos: s.events.length,
      simTime: s.simTimeElapsed,
      eventType: "pause",
      stateSnapshot: currentState(s),
      wallTime: new Date().toISOString(),
    });
    saveStoredSession(s);
  }
}

export function resumeLocalSession(sessionId: string): void {
  const s = getStoredSession(sessionId);
  if (s.status === "paused") {
    s.status = "active";
    s.events.push({
      sequencePos: s.events.length,
      simTime: s.simTimeElapsed,
      eventType: "resume",
      stateSnapshot: currentState(s),
      wallTime: new Date().toISOString(),
    });
    saveStoredSession(s);
  }
}

export function abandonLocalSession(sessionId: string): void {
  const s = getStoredSession(sessionId);
  if (s.status === "active" || s.status === "paused") {
    const now = new Date().toISOString();
    s.status = "abandoned";
    s.endedAt = now;
    s.events.push({
      sequencePos: s.events.length,
      simTime: s.simTimeElapsed,
      eventType: "abandon",
      stateSnapshot: currentState(s),
      wallTime: now,
    });
    saveStoredSession(s);
  }
}

/* --------------------- 6-Dimension Rubric Scoring ------------------------ */

const LABELS: Record<ScoreDimensionKey, string> = {
  impactControl: "Impact Control",
  diagnosticQuality: "Diagnostic Quality",
  riskManagement: "Risk Management",
  recoveryQuality: "Recovery Quality",
  communication: "Communication",
  learningReflection: "Learning/Reflection",
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

export async function getLocalDebrief(sessionId: string): Promise<DebriefResult> {
  const s = getStoredSession(sessionId);
  if (s.status === "active" || s.status === "paused") {
    throw new ApiRequestError(
      409,
      "The session must be completed, abandoned or timed out before a debrief.",
      "SESSION_NOT_CONCLUDED",
    );
  }
  const bundle = await loadSimulatorBundle();
  const rubric: BundledRubric = bundle.rubrics[s.rubricVersion] ?? {
    version: "1.0.0",
    maxScore: 10,
    criteria: {
      diagnosticQuality: { minEvidenceBeforeMitigation: 1 },
      recoveryQuality: { unmappedTerminalFraction: 1 },
      communication: { actionKeywords: ["declare", "notify", "page", "escalate", "communicate", "announce"] },
    },
    terminalStates: {
      "state-mitigated": {
        outcome: "mitigated",
        recoveryFraction: 1,
        debrief: "The incident was mitigated and services returned to a healthy state.",
      },
    },
  };

  const max = rubric.maxScore;
  const def = s.scenario.definition;
  const limit = s.scenario.time_limit_min ?? s.scenario.est_duration_min;
  const finalState = currentState(s);

  // 1. Impact Control
  let impactControl = 0;
  let impactFeedback = "Session timed out before mitigation completed.";
  if (s.status !== "timed_out") {
    const ratio = limit > 0 ? Math.max(0, 1 - s.simTimeElapsed / limit) : 0;
    impactControl = round2(Math.min(max, Math.max(0, ratio * max)));
    impactFeedback = `Concluded in ${s.simTimeElapsed} of ${limit} simulated minutes.`;
  }

  // 2. Diagnostic Quality
  const minEv = rubric.criteria.diagnosticQuality.minEvidenceBeforeMitigation;
  let evidenceBeforeMitigation = 0;
  let sawMitigation = false;
  for (const ev of s.events) {
    if (ev.eventType === "evidence_request" && !sawMitigation) {
      evidenceBeforeMitigation += 1;
    } else if (ev.eventType === "action" && ev.actionId) {
      const a = def.actions[ev.actionId];
      if (a && a.effects.length > 0) {
        sawMitigation = true;
      }
    }
  }
  const diagnosticQuality = round2(Math.min(1, evidenceBeforeMitigation / Math.max(1, minEv)) * max);
  const diagnosticFeedback =
    evidenceBeforeMitigation >= minEv
      ? `Gathered ${evidenceBeforeMitigation} evidence item(s) before taking mitigating actions.`
      : "Mitigated before gathering telemetry; check metrics, logs, and change history first.";

  // 3. Risk Management
  let evidenceSeen = 0;
  let irrevCount = 0;
  let safeIrrev = 0;
  for (const ev of s.events) {
    if (ev.eventType === "evidence_request") {
      evidenceSeen += 1;
    } else if (ev.eventType === "action" && ev.actionId) {
      const a = def.actions[ev.actionId];
      if (a && !a.reversible) {
        irrevCount += 1;
        if (evidenceSeen > 0) safeIrrev += 1;
      }
    }
  }
  const riskManagement = irrevCount === 0 ? max : round2((safeIrrev / irrevCount) * max);
  const riskFeedback =
    irrevCount === 0
      ? "No irreversible actions were taken during this session."
      : safeIrrev === irrevCount
        ? `All ${irrevCount} irreversible action(s) were backed by prior evidence.`
        : `${irrevCount - safeIrrev} irreversible action(s) were executed before gathering evidence.`;

  // 4. Recovery Quality
  const mapping = finalState.is_terminal ? rubric.terminalStates[finalState.id] : undefined;
  let recoveryQuality = 0;
  let recoveryFeedback = "Session ended before reaching a terminal recovery state.";
  if (finalState.is_terminal) {
    const fraction = mapping ? mapping.recoveryFraction : rubric.criteria.recoveryQuality.unmappedTerminalFraction;
    recoveryQuality = round2(fraction * max);
    recoveryFeedback = mapping ? mapping.debrief : "Reached a terminal state.";
  }

  // 5. Communication
  const keywords = rubric.criteria.communication.actionKeywords;
  const commActions = s.events.filter((e) => {
    if (e.eventType !== "action" || !e.actionId) return false;
    const text = `${e.actionId} ${e.actionLabel ?? ""}`.toLowerCase();
    return keywords.some((kw) => text.includes(kw));
  });
  const commWithRationale = commActions.filter((e) => (e.rationale ?? "").trim().length > 0).length;
  const communication = commActions.length === 0 ? 0 : round2((commWithRationale / commActions.length) * max);
  const commFeedback =
    commActions.length > 0
      ? `Executed ${commActions.length} incident communication/declaration action(s) with rationale.`
      : "No incident declaration or stakeholder communication action was taken.";

  // 6. Learning / Reflection
  const actionEvents = s.events.filter((e) => e.eventType === "action" && e.actionId);
  const matchedRationales = actionEvents.filter((e) => {
    const a = def.actions[e.actionId!];
    return a ? a.rationale_options.includes(e.rationale ?? "") : false;
  }).length;
  const learningReflection =
    actionEvents.length === 0 ? 0 : round2((matchedRationales / actionEvents.length) * max);
  const learningFeedback =
    actionEvents.length === 0
      ? "No actions were recorded to evaluate rationale quality."
      : `${matchedRationales} of ${actionEvents.length} action(s) recorded structured rationales.`;

  return {
    sessionId: s.id,
    scenarioId: s.scenarioId,
    scenarioVersion: s.scenarioVersion,
    sessionStatus: s.status,
    endedAt: s.endedAt ?? new Date().toISOString(),
    incidentSlug: s.scenario.incident_slug,
    maxScore: max,
    scores: {
      impactControl,
      diagnosticQuality,
      riskManagement,
      recoveryQuality,
      communication,
      learningReflection,
    },
    labels: { ...LABELS },
    feedback: {
      impactControl: impactFeedback,
      diagnosticQuality: diagnosticFeedback,
      riskManagement: riskFeedback,
      recoveryQuality: recoveryFeedback,
      communication: commFeedback,
      learningReflection: learningFeedback,
    },
    terminalOutcome: mapping?.outcome ?? (finalState.is_terminal ? "completed" : null),
    terminalDebrief: mapping?.debrief ?? null,
  };
}

export function getLocalReplayStep(sessionId: string, stepIndex: number): ReplayStep {
  const s = getStoredSession(sessionId);
  const def = s.scenario.definition;
  const decisionEvents = s.events.filter((e) => e.eventType === "action" || e.eventType === "evidence_request");
  if (decisionEvents.length === 0) {
    return {
      step: 0,
      totalSteps: 0,
      sequencePos: 0,
      eventType: "action",
      simTime: 0,
      actionId: null,
      evidenceId: null,
      state: currentState(s),
      revealedEvidence: [],
      unrequestedEvidence: [],
      alternatives: [],
      noAlternativesNote: "No decisions were recorded in this session.",
    };
  }
  const idx = Math.max(0, Math.min(decisionEvents.length - 1, stepIndex));
  const entry = decisionEvents[idx]!;
  // Find state snapshot right before this event.
  const prevIdx = s.events.findIndex((e) => e.sequencePos === entry.sequencePos) - 1;
  const stateBefore = prevIdx >= 0 ? s.events[prevIdx]!.stateSnapshot : currentState(s);

  const requestedBefore = new Set(
    decisionEvents
      .slice(0, idx)
      .filter((e) => e.eventType === "evidence_request" && e.evidenceId)
      .map((e) => e.evidenceId!),
  );
  const toRef = (id: string): ReplayEvidenceRef | null => {
    const ev = def.evidence[id];
    return ev ? { evidenceId: ev.id, category: ev.category, type: ev.type } : null;
  };
  const revealedEvidence = [...requestedBefore].map(toRef).filter((x): x is ReplayEvidenceRef => x !== null);
  const unrequestedEvidence = stateBefore.evidence_available
    .filter((id) => !requestedBefore.has(id) && id !== entry.evidenceId)
    .map(toRef)
    .filter((x): x is ReplayEvidenceRef => x !== null);

  const alternatives: ReplayAlternative[] = [];
  for (const a of Object.values(def.actions)) {
    if (a.id === entry.actionId) continue;
    if (unmetPreconditions(stateBefore, a).length === 0) {
      alternatives.push({
        kind: "action",
        id: a.id,
        label: a.label,
        description: `${a.reversible ? "Reversible" : "Irreversible"} action (${a.time_cost} min). ${a.rationale_options[0] ?? ""}`.slice(
          0,
          MAX_ALT_DESC,
        ),
      });
    }
  }
  for (const ev of unrequestedEvidence.slice(0, 2)) {
    alternatives.push({
      kind: "evidence",
      id: ev.evidenceId,
      label: `Request ${ev.evidenceId}`,
      description: `Gather ${ev.type} evidence (${ev.category}) to inform the next mitigation.`,
    });
  }

  return {
    step: idx,
    totalSteps: decisionEvents.length,
    sequencePos: entry.sequencePos,
    eventType: entry.eventType as "action" | "evidence_request",
    simTime: entry.simTime,
    actionId: entry.actionId ?? null,
    evidenceId: entry.evidenceId ?? null,
    state: clone(stateBefore),
    revealedEvidence,
    unrequestedEvidence,
    alternatives,
    noAlternativesNote: alternatives.length === 0 ? "No other actions or evidence were available at this step." : null,
  };
}
