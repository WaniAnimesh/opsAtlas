/** Loading, error and not-found states shared by the simulator pages. */
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass, Notice } from "../../components/ui";

export function LoadingState({ children }: { children: ReactNode }): ReactNode {
  return (
    <p role="status" aria-live="polite" className="flex items-center gap-3 py-10 text-muted">
      <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-accent" />
      {children}
    </p>
  );
}

export function ErrorState({ message, action }: { message: string; action?: ReactNode }): ReactNode {
  return (
    <Notice tone="danger" role="alert" className="my-6">
      <p className="m-0">{message}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </Notice>
  );
}

/** "X not found" with a way back to the scenario catalog. */
export function NotFoundState({ title, hint }: { title: string; hint: string }): ReactNode {
  return (
    <div role="alert" className="py-10">
      <h1 className="m-0 text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-muted">{hint}</p>
      <p className="mt-4">
        <Link href="/simulator/" className={buttonClass("secondary")}>
          Back to scenarios
        </Link>
      </p>
    </div>
  );
}

/** Small "← Back to scenarios" link shown above simulator pages. */
export function BackToScenarios(): ReactNode {
  return (
    <p className="m-0 mb-4 text-sm">
      <Link href="/simulator/" className="text-muted no-underline hover:text-accent hover:underline">
        ← Back to scenarios
      </Link>
    </p>
  );
}
