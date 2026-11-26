import Link from "next/link";
import type { ReactNode } from "react";
import type { IncidentSummary } from "../../../lib/content";
import { formatDuration, formatFailureDomain, formatIncidentDate } from "../../../lib/failure-domains";

export const MAX_CARD_TAGS = 3;

export function IncidentCard({
  incident,
  onSelectDomain,
}: {
  incident: IncidentSummary;
  onSelectDomain?: (domain: string) => void;
}): ReactNode {
  const tags = incident.skill_tags.slice(0, MAX_CARD_TAGS);
  const dateLabel = formatIncidentDate(incident.incident_date);
  const impactLabel = incident.impact_summary ?? formatDuration(incident.duration_minutes);
  const domainLabel = formatFailureDomain(incident.failure_domain);

  return (
    <article className="rounded-xl border border-line bg-bg p-5 shadow-card transition hover:border-accent/40 focus-within:ring-2 focus-within:ring-focus">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="font-medium text-fg">{incident.org}</span>
        <div className="flex items-center gap-2">
          <time dateTime={incident.incident_date} className="font-mono">
            {dateLabel}
          </time>
          {impactLabel ? <span>· {impactLabel}</span> : null}
        </div>
      </div>

      <h2 className="mt-2 mb-0 text-lg font-semibold">
        <Link
          href={`/incidents/${incident.slug}/`}
          className="rounded text-accent underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-focus"
        >
          {incident.title}
        </Link>
      </h2>

      <dl className="mt-2.5 mb-0 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm text-muted">
        <div className="flex items-center gap-1.5">
          <dt>Provider:</dt>
          <dd className="m-0 text-fg">{incident.org}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt>Failure domain:</dt>
          <dd className="m-0">
            {onSelectDomain ? (
              <button
                type="button"
                onClick={() => onSelectDomain(incident.failure_domain)}
                className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-fg transition hover:border-accent hover:bg-accent-soft hover:text-accent"
              >
                {domainLabel}
              </button>
            ) : (
              <Link
                href={`/incidents/?domain=${encodeURIComponent(incident.failure_domain)}`}
                className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-fg no-underline transition hover:border-accent hover:bg-accent-soft hover:text-accent"
              >
                {domainLabel}
              </Link>
            )}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt>Severity:</dt>
          <dd className="m-0 font-mono text-xs uppercase text-fg">{incident.severity}</dd>
        </div>
      </dl>

      {tags.length > 0 && (
        <ul aria-label="Skill tags" className="mt-3 mb-0 flex list-none flex-wrap gap-2 p-0">
          {tags.map((tag) => (
            <li key={tag} className="rounded border border-line bg-surface px-2 py-0.5 font-mono text-xs text-muted">
              {tag}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs font-semibold">
        <Link href={`/incidents/${incident.slug}/`} className="text-accent underline-offset-4 hover:underline">
          Read Postmortem →
        </Link>
        {incident.simulator_scenario_id ? (
          <Link
            href={`/simulator/${incident.simulator_scenario_id}/brief/`}
            className="rounded-md bg-accent-soft px-2.5 py-1 text-accent no-underline hover:bg-accent hover:text-white"
          >
            Play in Simulator
          </Link>
        ) : null}
      </div>
    </article>
  );
}
