"use client";

/**
 * Client components that read and write reading progress (lib/reading-progress).
 * They render a neutral "not started" state on the server and update after hydration.
 */
import { useEffect, type ReactNode } from "react";
import { getBrowserStore } from "../../../lib/local-progress";
import { markVisited, useVisited } from "../../../lib/reading-progress";
import { ProgressBar } from "../ui";

/** Records the current Atlas page as visited. Renders nothing. */
export function MarkVisited({ id }: { id: string }): null {
  useEffect(() => {
    markVisited(getBrowserStore(), id);
  }, [id]);
  return null;
}

export interface JourneyProgress {
  visited: ReadonlySet<string>;
  done: number;
  total: number;
  /** Index of the first step not yet opened; -1 when every step was opened. */
  nextIndex: number;
}

/** How many of `stepIds` this browser has opened. */
export function useJourneyProgress(stepIds: readonly string[]): JourneyProgress {
  const visited = useVisited();
  const done = stepIds.filter((id) => visited.has(id)).length;
  const nextIndex = stepIds.findIndex((id) => !visited.has(id));
  return { visited, done, total: stepIds.length, nextIndex };
}

/** Compact "3 of 11 explored" indicator for journey cards. */
export function JourneyProgressBadge({ stepIds }: { stepIds: readonly string[] }): ReactNode {
  const { done, total } = useJourneyProgress(stepIds);
  return (
    <div className="mt-auto pt-4">
      <p className="m-0 mb-1.5 flex justify-between text-xs text-muted">
        <span>{done === 0 ? `${total} steps` : done === total ? "Completed" : `${done} of ${total} explored`}</span>
        {done > 0 && done < total ? <span>{Math.round((done / total) * 100)}%</span> : null}
      </p>
      <ProgressBar value={done} max={total} tone={done === total ? "success" : "info"} />
    </div>
  );
}
