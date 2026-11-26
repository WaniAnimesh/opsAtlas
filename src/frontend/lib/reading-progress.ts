/**
 * Reading progress: the Atlas pages this browser has opened, used to show
 * progress through decision journeys. Like Local_Progress it lives only in
 * this browser's localStorage and is never sent anywhere.
 *
 * Client-only at runtime (the hook reads localStorage), but importing the
 * module on the server is safe: the server snapshot is always empty.
 */
import { useMemo, useSyncExternalStore } from "react";
import { ATLAS_ID_PATTERN } from "./atlas/validate";
import { getBrowserStore, type ProgressStore } from "./local-progress";

export const READING_PROGRESS_KEY = "opsatlas.readingProgress.v1";
export const MAX_VISITED = 500;
const STORAGE_VERSION = 1;

/** Never throws. Missing, unparsable or wrong-version data yields []. */
export function readVisited(store: ProgressStore): string[] {
  return parseVisited(safeGet(store));
}

/** Records one entity id. Idempotent; keeps the most recent MAX_VISITED ids. */
export function markVisited(store: ProgressStore, id: string): void {
  if (!ATLAS_ID_PATTERN.test(id)) return;
  const current = readVisited(store);
  if (current.includes(id)) return;
  const next = [...current, id].slice(-MAX_VISITED);
  try {
    store.setItem(READING_PROGRESS_KEY, JSON.stringify({ version: STORAGE_VERSION, visited: next }));
  } catch {
    return; // Progress is best-effort; a full or blocked store must not break the page.
  }
  notify();
}

export function clearVisited(store: ProgressStore): void {
  try {
    store.removeItem(READING_PROGRESS_KEY);
  } catch {
    // ignore: nothing to clear
  }
  notify();
}

function safeGet(store: ProgressStore): string {
  try {
    return store.getItem(READING_PROGRESS_KEY) ?? "";
  } catch {
    return "";
  }
}

function parseVisited(raw: string): string[] {
  if (raw === "") return [];
  try {
    const parsed = JSON.parse(raw) as { version?: unknown; visited?: unknown } | null;
    if (parsed?.version !== STORAGE_VERSION || !Array.isArray(parsed.visited)) return [];
    return parsed.visited.filter((v): v is string => typeof v === "string" && ATLAS_ID_PATTERN.test(v));
  } catch {
    return [];
  }
}

/* ------------------------------ React binding ------------------------------ */

const listeners = new Set<() => void>();

function notify(): void {
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Other tabs write through localStorage; pick those changes up too.
  const onStorage = (e: StorageEvent): void => {
    if (e.key === null || e.key === READING_PROGRESS_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The ids of visited Atlas pages. Empty during server rendering and before hydration. */
export function useVisited(): ReadonlySet<string> {
  // The raw string is a stable snapshot: it only changes when the stored value changes.
  const raw = useSyncExternalStore(
    subscribe,
    () => safeGet(getBrowserStore()),
    () => "",
  );
  return useMemo(() => new Set(parseVisited(raw)), [raw]);
}
