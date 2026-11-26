import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  abandonLocalSession,
  applyLocalAction,
  createLocalSession,
  getLocalDebrief,
  getLocalReplayStep,
  getLocalRunSession,
  getLocalScenarioBrief,
  getLocalSessionOptions,
  isLocalSessionId,
  listLocalScenarios,
  pauseLocalSession,
  requestLocalEvidence,
  resumeLocalSession,
  setSimulatorBundleForTest,
  type SimulatorBundle,
} from "./local-simulator";

const bundlePath = path.resolve(process.cwd(), "public/scenarios-bundle.json");
const bundle = JSON.parse(readFileSync(bundlePath, "utf8")) as SimulatorBundle;

beforeEach(() => {
  localStorage.clear();
  setSimulatorBundleForTest(bundle);
});

afterEach(() => {
  setSimulatorBundleForTest(null);
});

describe("local-simulator deterministic engine", () => {
  it("lists all 6 bundled scenarios with failure domains and loads briefs", async () => {
    const scenarios = await listLocalScenarios();
    expect(scenarios).toHaveLength(6);
    expect(scenarios.map((s) => s.id)).toContain("scenario-cloudflare-waf-2019");
    expect(scenarios.map((s) => s.id)).toContain("scenario-github-split-brain-2018");
    expect(scenarios.map((s) => s.id)).toContain("scenario-ai-rag-leakage-v1");

    const brief = await getLocalScenarioBrief("scenario-cloudflare-waf-2019");
    expect(brief.failure_domain).toBe("cpu-exhaustion");
    expect(brief.initial_alerts?.length).toBeGreaterThan(0);
  });

  it("plays Cloudflare WAF scenario to clean mitigation with full 6-dimension debrief and replay", async () => {
    const { sessionId } = await createLocalSession("scenario-cloudflare-waf-2019");
    expect(isLocalSessionId(sessionId)).toBe(true);

    // Gather evidence before acting
    const ev = requestLocalEvidence(sessionId, "ev-recent-deployments");
    expect(ev.status).toBe("available");
    expect(ev.payload).toBeTruthy();

    // Pause and resume works cleanly
    pauseLocalSession(sessionId);
    expect(getLocalRunSession(sessionId).status).toBe("paused");
    resumeLocalSession(sessionId);
    expect(getLocalRunSession(sessionId).status).toBe("active");

    // Declare SEV1 -> Activate kill switch -> Roll back & canary
    applyLocalAction(
      sessionId,
      "action-declare-sev1",
      "Global 502 outage requires immediate customer transparency and cross-team coordination",
    );
    applyLocalAction(
      sessionId,
      "action-activate-waf-kill-switch",
      "Flamegraph and deploy log confirm WAF regex backtracking is exhausting CPU; bypassing WAF restores global HTTP traffic immediately",
    );
    expect(getLocalRunSession(sessionId).state.id).toBe("state-waf-bypassed");

    const opts = getLocalSessionOptions(sessionId);
    const rollback = opts.actions.find((a) => a.id === "action-rollback-regex-and-canary");
    expect(rollback?.available).toBe(true);

    applyLocalAction(
      sessionId,
      "action-rollback-regex-and-canary",
      "Removing the catastrophic-backtracking regex restores full WAF security without risking another global CPU spike",
    );

    const concluded = getLocalRunSession(sessionId);
    expect(concluded.status).toBe("completed");
    expect(concluded.state.id).toBe("state-mitigated");

    const debrief = await getLocalDebrief(sessionId);
    expect(debrief.terminalOutcome).toBe("mitigated");
    expect(debrief.scores.diagnosticQuality).toBe(10);
    expect(debrief.scores.riskManagement).toBe(10);
    expect(debrief.scores.recoveryQuality).toBe(10);
    expect(debrief.scores.communication).toBe(10);
    expect(debrief.scores.learningReflection).toBe(10);

    const step0 = getLocalReplayStep(sessionId, 0);
    expect(step0.totalSteps).toBe(4);
    expect(step0.eventType).toBe("evidence_request");
    expect(step0.evidenceId).toBe("ev-recent-deployments");
  });

  it("branches GitHub MySQL split-brain scenario into data-loss-recovery on forced cutover", async () => {
    const { sessionId } = await createLocalSession("scenario-github-split-brain-2018");
    // Reckless forced cutover without reading evidence
    applyLocalAction(
      sessionId,
      "action-force-cutover-us-west",
      "Fastest path to green status indicators",
    );

    const debrief = await getLocalDebrief(sessionId);
    expect(debrief.terminalOutcome).toBe("data-loss-recovery");
    expect(debrief.scores.recoveryQuality).toBe(5.5);
    expect(debrief.scores.diagnosticQuality).toBe(0);
    expect(debrief.scores.riskManagement).toBe(0);
  });

  it("supports abandoning an active session and debriefing it", async () => {
    const { sessionId } = await createLocalSession("scenario-ai-rag-leakage-v1");
    abandonLocalSession(sessionId);
    const debrief = await getLocalDebrief(sessionId);
    expect(debrief.sessionStatus).toBe("abandoned");
    expect(debrief.scores.recoveryQuality).toBe(0);
  });
});
