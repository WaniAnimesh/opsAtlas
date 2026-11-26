"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { MAX_QUERY_LENGTH, searchDocs, type SearchDoc, type SearchDocType } from "../../lib/atlas/search";
import { PRIMARY_NAV_ITEMS, type NavItem } from "../../lib/nav";
import { TypeBadge } from "./atlas/primitives";
import { cx } from "./ui";

const TYPE_GROUP_ORDER: SearchDocType[] = [
  "decision",
  "comparison",
  "journey",
  "incident",
  "failure-pattern",
  "technology",
  "pattern",
  "case-study",
  "review",
  "framework",
  "concept",
];

function groupResults(docs: SearchDoc[]): { type: SearchDocType; label: string; items: SearchDoc[] }[] {
  const byType = new Map<SearchDocType, SearchDoc[]>();
  for (const d of docs) {
    const arr = byType.get(d.type) ?? [];
    arr.push(d);
    byType.set(d.type, arr);
  }
  return TYPE_GROUP_ORDER.filter((t) => byType.has(t)).map((t) => {
    const items = byType.get(t)!;
    return { type: t, label: items[0]!.typeLabel, items };
  });
}

export function SiteHeader({ searchDocs: docs }: { searchDocs: SearchDoc[] }): ReactNode {
  const pathname = usePathname();
  const router = useRouter();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const headerRef = useRef<HTMLElement>(null);
  const paletteInputRef = useRef<HTMLInputElement>(null);

  // Global Cmd+K / Ctrl+K shortcut and Escape handler.
  useEffect(() => {
    function onKeyDown(e: globalThis.KeyboardEvent): void {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        setOpenMenu(null);
        setActiveIndex(0);
      } else if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
        setPaletteOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close open dropdown on outside click.
  useEffect(() => {
    if (!openMenu) return;
    function onPointerDown(e: MouseEvent): void {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [openMenu]);

  // Focus palette input when opened.
  useEffect(() => {
    if (paletteOpen) {
      const id = setTimeout(() => paletteInputRef.current?.focus(), 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [paletteOpen]);

  const flatResults = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      // Quick-jump defaults across core entity types when empty.
      const preferred = [
        "monolith-vs-microservices",
        "should-you-adopt-kubernetes",
        "sql-vs-nosql",
        "journey-scale-my-system",
        "incident-aws-us-east-1-2020-kinesis",
        "retry-storms",
      ];
      return preferred
        .map((id) => docs.find((d) => d.id === id))
        .filter((d): d is SearchDoc => d !== undefined);
    }
    return searchDocs(docs, trimmed).slice(0, 12).map((r) => r.doc);
  }, [docs, query]);

  const grouped = useMemo(() => groupResults(flatResults), [flatResults]);
  const orderedResults = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  function onPaletteKeyDown(e: KeyboardEvent<HTMLInputElement>): void {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (orderedResults.length > 0 ? (i + 1) % orderedResults.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (orderedResults.length > 0 ? (i - 1 + orderedResults.length) % orderedResults.length : 0));
    } else if (e.key === "Enter") {
      const target = orderedResults[activeIndex];
      if (target) {
        e.preventDefault();
        setPaletteOpen(false);
        router.push(target.href);
      } else if (query.trim()) {
        e.preventDefault();
        setPaletteOpen(false);
        router.push(`/search/?q=${encodeURIComponent(query.trim())}`);
      }
    }
  }

  function isActiveItem(item: NavItem): boolean {
    if (item.href && pathname) return pathname === item.href || pathname.startsWith(item.href);
    if (item.children && pathname) return item.children.some((c) => pathname.startsWith(c.href));
    return false;
  }

  return (
    <>
      <header ref={headerRef} className="sticky top-0 z-40 border-b border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex shrink-0 items-baseline gap-2.5 text-fg no-underline">
            <span className="font-mono text-lg font-bold tracking-tight">OpsAtlas</span>
            <span className="hidden text-xs font-medium text-muted lg:inline">Cloud Architecture Decision Atlas</span>
          </Link>

          <nav aria-label="Primary" className="hidden md:block">
            <ul className="m-0 flex list-none items-center gap-1 p-0">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const active = isActiveItem(item);
                if (item.children) {
                  const expanded = openMenu === item.id;
                  return (
                    <li key={item.id} className="relative">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={`nav-menu-${item.id}`}
                        onClick={() => setOpenMenu(expanded ? null : item.id)}
                        className={cx(
                          "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                          active || expanded ? "bg-accent-soft text-accent" : "text-fg hover:bg-surface hover:text-accent",
                        )}
                      >
                        {item.label}
                        <span aria-hidden="true" className={cx("text-xs transition-transform", expanded && "rotate-180")}>
                          ▾
                        </span>
                      </button>
                      {expanded ? (
                        <div
                          id={`nav-menu-${item.id}`}
                          className="absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-line bg-bg p-2 shadow-lift"
                        >
                          <ul className="m-0 grid list-none gap-1 p-0">
                            {item.children.map((child) => (
                              <li key={child.href}>
                                <Link
                                  href={child.href}
                                  onClick={() => setOpenMenu(null)}
                                  className="block rounded-lg px-3 py-2 text-fg no-underline transition hover:bg-accent-soft"
                                >
                                  <span className="block text-sm font-semibold text-fg">{child.label}</span>
                                  <span className="block text-xs text-muted">{child.description}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </li>
                  );
                }

                return (
                  <li key={item.id}>
                    <Link
                      href={item.href!}
                      className={cx(
                        "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium no-underline transition-colors",
                        active ? "bg-accent-soft text-accent" : "text-fg hover:bg-surface hover:text-accent",
                      )}
                    >
                      {item.label}
                      {item.badge ? (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPaletteOpen(true);
                setActiveIndex(0);
              }}
              aria-label="Search the Atlas (Ctrl+K)"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm text-muted transition hover:border-accent hover:text-fg"
            >
              <span aria-hidden="true">⌕</span>
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden sm:inline">⌘K</kbd>
            </button>

            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex items-center rounded-lg border border-border bg-bg px-2.5 py-1.5 text-sm font-medium text-fg md:hidden"
            >
              {mobileOpen ? "Close" : "Menu"}
            </button>
          </div>
        </div>

        {mobileOpen ? (
          <nav id="mobile-nav" aria-label="Mobile navigation" className="border-t border-line bg-surface px-4 py-4 md:hidden">
            <ul className="m-0 grid list-none gap-4 p-0">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  {item.children ? (
                    <div>
                      <p className="m-0 text-xs font-semibold tracking-wider text-muted uppercase">{item.label}</p>
                      <ul className="mt-1.5 grid list-none gap-1 p-0">
                        {item.children.map((child) => (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              onClick={() => setMobileOpen(false)}
                              className="block rounded-md px-2 py-1.5 text-sm font-medium text-fg no-underline hover:bg-accent-soft hover:text-accent"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <Link
                      href={item.href!}
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold text-fg no-underline hover:bg-accent-soft hover:text-accent"
                    >
                      {item.label}
                      {item.badge ? (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>

      {paletteOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick search"
          className="fixed inset-0 z-50 flex items-start justify-center bg-fg/40 px-4 pt-16 sm:pt-24"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPaletteOpen(false);
          }}
        >
          <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-line bg-bg shadow-lift">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <label htmlFor="cmd-palette-input" className="sr-only">
                Search decisions, technologies, incidents, and failure patterns
              </label>
              <span aria-hidden="true" className="text-muted">
                ⌕
              </span>
              <input
                ref={paletteInputRef}
                id="cmd-palette-input"
                type="search"
                role="combobox"
                aria-expanded={orderedResults.length > 0}
                aria-controls="cmd-palette-results"
                aria-activedescendant={orderedResults[activeIndex] ? `cmd-opt-${orderedResults[activeIndex]!.id}` : undefined}
                value={query}
                maxLength={MAX_QUERY_LENGTH}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onPaletteKeyDown}
                placeholder="Try: 'Kafka vs RabbitMQ', 'microservices', 'retry storm'..."
                className="w-full border-0 bg-transparent text-base text-fg outline-none placeholder:text-muted"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="rounded border border-line px-2 py-0.5 text-xs text-muted hover:text-fg"
              >
                Esc
              </button>
            </div>

            <div id="cmd-palette-results" role="listbox" aria-label="Search suggestions" className="max-h-96 overflow-y-auto p-3">
              {grouped.length === 0 ? (
                <p className="m-0 px-2 py-4 text-sm text-muted">
                  No direct matches for &ldquo;{query.trim()}&rdquo;. Press Enter to open full search.
                </p>
              ) : (
                <div className="grid gap-3">
                  {!query.trim() ? (
                    <p className="m-0 px-2 text-xs font-semibold tracking-wider text-muted uppercase">
                      Popular starting points
                    </p>
                  ) : null}
                  {grouped.map((group) => (
                    <div key={group.type}>
                      <p className="m-0 px-2 pb-1 text-xs font-semibold tracking-wider text-muted uppercase">
                        {group.label}
                      </p>
                      <ul className="m-0 grid list-none gap-1 p-0">
                        {group.items.map((item) => {
                          const idx = orderedResults.findIndex((x) => x.id === item.id);
                          const selected = idx === activeIndex;
                          return (
                            <li
                              key={item.id}
                              id={`cmd-opt-${item.id}`}
                              role="option"
                              aria-selected={selected}
                            >
                              <Link
                                href={item.href}
                                onClick={() => setPaletteOpen(false)}
                                onMouseEnter={() => setActiveIndex(idx)}
                                className={cx(
                                  "flex items-center justify-between gap-3 rounded-lg px-3 py-2 no-underline",
                                  selected ? "bg-accent-soft text-accent" : "text-fg hover:bg-surface",
                                )}
                              >
                                <div className="min-w-0">
                                  <span className="block truncate text-sm font-semibold">{item.title}</span>
                                  <span className="block truncate text-xs text-muted">
                                    {item.question ?? item.description}
                                  </span>
                                </div>
                                <TypeBadge type={item.type} />
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-surface px-4 py-2 text-xs text-muted">
              <span>Use ↑/↓ to navigate, Enter to open</span>
              <Link
                href={query.trim() ? `/search/?q=${encodeURIComponent(query.trim())}` : "/search/"}
                onClick={() => setPaletteOpen(false)}
                className="font-medium text-accent"
              >
                Open full search page →
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
