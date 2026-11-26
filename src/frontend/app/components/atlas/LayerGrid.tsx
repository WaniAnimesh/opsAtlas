"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { CLUSTER_META, CLUSTER_ORDER, layerHref } from "../../../lib/atlas/meta";
import type { Layer, LayerCluster } from "../../../lib/atlas/types";
import { cardClass, Chip, cx } from "../ui";

type ClusterFilter = "all" | Exclude<LayerCluster, "interactive-tool">;

const MATURITY_THRESHOLD = 5;

export function LayerGrid({
  layers,
  counts,
  showClusterTabs = true,
}: {
  layers: Layer[];
  counts: Record<string, number>;
  showClusterTabs?: boolean;
}): ReactNode {
  const [filter, setFilter] = useState<ClusterFilter>("all");

  // Pull interactive visualization tools (Knowledge Graph) out of the domain/artifact grid.
  const catalogLayers = layers.filter((l) => l.axis !== "tool");
  const visibleClusters = filter === "all" ? CLUSTER_ORDER : [filter];

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {showClusterTabs ? (
          <div role="tablist" aria-label="Filter domains by cluster" className="flex flex-wrap gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              onClick={() => setFilter("all")}
              className={cx(
                "rounded-full border px-3 py-1 text-xs font-semibold transition",
                filter === "all"
                  ? "border-accent bg-accent text-white"
                  : "border-border bg-bg text-fg hover:border-accent hover:text-accent",
              )}
            >
              All ({catalogLayers.length})
            </button>
            {CLUSTER_ORDER.map((cluster) => {
              const count = catalogLayers.filter((l) => l.cluster === cluster).length;
              const active = filter === cluster;
              return (
                <button
                  key={cluster}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(cluster)}
                  className={cx(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition",
                    active
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-bg text-fg hover:border-accent hover:text-accent",
                  )}
                >
                  {CLUSTER_META[cluster].label} ({count})
                </button>
              );
            })}
          </div>
        ) : null}
        <p className="m-0 text-xs text-muted">Topics may span multiple domains.</p>
      </div>

      <div className="mt-6 grid gap-8" data-testid="layer-grid">
        {visibleClusters.map((cluster) => {
          const items = catalogLayers.filter((l) => l.cluster === cluster);
          if (items.length === 0) return null;
          return (
            <div key={cluster}>
              <div className="mb-3">
                <h3 className="m-0 text-lg font-semibold text-fg">{CLUSTER_META[cluster].label}</h3>
                <p className="mt-0.5 mb-0 text-xs text-muted">{CLUSTER_META[cluster].description}</p>
              </div>
              <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((l) => {
                  const pageCount = counts[l.id] ?? 0;
                  const isGrowing = pageCount < MATURITY_THRESHOLD;
                  return (
                    <li key={l.id} className={cardClass(true, "group relative flex flex-col justify-between")}>
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs text-muted">
                            {l.axis === "domain" ? "Domain" : "Collection"}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {l.badge ? (
                              <Chip tone={l.badge === "Start Here" ? "info" : l.badge === "Core" ? "success" : "neutral"}>
                                {l.badge}
                              </Chip>
                            ) : null}
                            {isGrowing ? <Chip tone="warning">Growing</Chip> : null}
                          </div>
                        </div>
                        <h4 className="mt-2 mb-0 text-base font-semibold">
                          <Link
                            href={layerHref(l.id)}
                            className="text-fg no-underline after:absolute after:inset-0 group-hover:text-accent"
                          >
                            {l.title}
                          </Link>
                        </h4>
                        <p className="mt-1.5 mb-0 text-sm text-muted">{l.purpose}</p>
                      </div>
                      <p className="mt-3 mb-0 font-mono text-xs text-muted">
                        {pageCount} {pageCount === 1 ? "topic" : "topics"}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}
