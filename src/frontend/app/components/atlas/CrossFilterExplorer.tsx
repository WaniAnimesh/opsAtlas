"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { entityHref, TYPE_META, TYPE_ORDER } from "../../../lib/atlas/meta";
import type { EntityType } from "../../../lib/atlas/types";
import { TypeBadge } from "./primitives";
import { cardClass, cx } from "../ui";

export interface CrossFilterItem {
  id: string;
  title: string;
  type: EntityType;
  description: string;
  question?: string;
  domains: string[];
}

export interface CrossFilterDomain {
  id: string;
  title: string;
}

export function CrossFilterExplorer({
  items,
  domains,
}: {
  items: CrossFilterItem[];
  domains: CrossFilterDomain[];
}): ReactNode {
  const [selectedDomain, setSelectedDomain] = useState<string>("all");
  const [selectedTypes, setSelectedTypes] = useState<Set<EntityType>>(new Set());

  function toggleType(t: EntityType): void {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  }

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const domainOk = selectedDomain === "all" || item.domains.includes(selectedDomain);
      const typeOk = selectedTypes.size === 0 || selectedTypes.has(item.type);
      return domainOk && typeOk;
    });
  }, [items, selectedDomain, selectedTypes]);

  const hasFilters = selectedDomain !== "all" || selectedTypes.size > 0;

  return (
    <div className="mt-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="grid gap-4 md:grid-cols-[16rem_minmax(0,1fr)]">
        <div>
          <label htmlFor="cross-domain-select" className="block text-xs font-semibold tracking-wider text-muted uppercase">
            Axis 1 · Architectural Domain
          </label>
          <select
            id="cross-domain-select"
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="mt-2 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-fg"
          >
            <option value="all">All Domains ({domains.length})</option>
            {domains.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-xs font-semibold tracking-wider text-muted uppercase">
            Axis 2 · Artifact Type (multi-select)
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Filter by artifact type">
            {TYPE_ORDER.map((t) => {
              const active = selectedTypes.has(t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleType(t)}
                  className={cx(
                    "rounded-full border px-3 py-1 text-xs font-medium transition",
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-bg text-fg hover:border-accent hover:text-accent",
                  )}
                >
                  {TYPE_META[t].plural}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
        <span role="status" aria-live="polite">
          Showing <strong className="text-fg">{filtered.length}</strong> of {items.length} topics
        </span>
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setSelectedDomain("all");
              setSelectedTypes(new Set());
            }}
            className="font-semibold text-accent hover:underline"
          >
            Reset filters
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <p className="mt-4 mb-0 rounded-lg border border-line bg-bg p-4 text-sm text-muted">
          No topics match this domain and artifact-type combination yet. Try clearing one filter.
        </p>
      ) : (
        <ul className="mt-4 m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.slice(0, 18).map((item) => (
            <li key={item.id} className={cardClass(true, "group relative flex flex-col")}>
              <TypeBadge type={item.type} />
              <h3 className="mt-2.5 mb-0 text-sm font-semibold">
                <Link
                  href={entityHref(item)}
                  className="text-fg no-underline after:absolute after:inset-0 group-hover:text-accent"
                >
                  {item.title}
                </Link>
              </h3>
              <p className="mt-1 mb-0 line-clamp-2 text-xs text-muted">{item.question ?? item.description}</p>
            </li>
          ))}
        </ul>
      )}
      {filtered.length > 18 ? (
        <p className="mt-3 mb-0 text-xs text-muted">
          Showing top 18 matches. Narrow your domain or artifact-type filters to inspect more.
        </p>
      ) : null}
    </div>
  );
}
