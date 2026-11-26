"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { MAX_QUERY_LENGTH, searchDocs, type SearchDoc, type SearchDocType } from "../../../lib/atlas/search";
import { TypeBadge } from "../atlas/primitives";
import { cx } from "../ui";

const GROUP_ORDER: SearchDocType[] = [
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

const QUICK_PROMPTS = ["Kafka vs RabbitMQ", "microservices", "retry storm", "RAG vs fine-tuning", "pgvector"];

export function HeroSearch({ docs }: { docs: SearchDoc[] }): ReactNode {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(e: MouseEvent): void {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const grouped = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const hits = searchDocs(docs, trimmed).slice(0, 10).map((r) => r.doc);
    const map = new Map<SearchDocType, SearchDoc[]>();
    for (const h of hits) {
      const list = map.get(h.type) ?? [];
      list.push(h);
      map.set(h.type, list);
    }
    return GROUP_ORDER.filter((t) => map.has(t)).map((t) => {
      const items = map.get(t)!;
      return { type: t, label: items[0]!.typeLabel, items };
    });
  }, [docs, query]);

  const ordered = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  function handleSubmit(e: FormEvent): void {
    e.preventDefault();
    const target = activeIndex >= 0 ? ordered[activeIndex] : undefined;
    if (target) {
      setOpen(false);
      router.push(target.href);
      return;
    }
    const q = query.trim();
    router.push(q ? `/search/?q=${encodeURIComponent(q)}` : "/search/");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>): void {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (ordered.length > 0 ? (i + 1) % ordered.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (ordered.length > 0 ? (i <= 0 ? ordered.length - 1 : i - 1) : -1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  const showDropdown = open && query.trim().length > 0;

  return (
    <div ref={containerRef} className="relative mt-6 max-w-2xl">
      <form
        action="/search/"
        method="get"
        role="search"
        aria-label="Search the Atlas"
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-xl border border-border bg-bg p-1.5 shadow-card focus-within:border-accent"
      >
        <label htmlFor="hero-search" className="sr-only">
          Search architecture decisions, technologies, incidents, or failure patterns
        </label>
        <span aria-hidden="true" className="pl-2.5 text-muted">
          ⌕
        </span>
        <input
          id="hero-search"
          name="q"
          type="search"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls="hero-search-listbox"
          aria-activedescendant={activeIndex >= 0 && ordered[activeIndex] ? `hero-opt-${ordered[activeIndex]!.id}` : undefined}
          maxLength={MAX_QUERY_LENGTH}
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(-1);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Try: 'Kafka vs RabbitMQ', 'microservices', 'retry storm'..."
          className="w-full border-0 bg-transparent px-1 py-2 text-sm text-fg outline-none placeholder:text-muted sm:text-base"
        />
        <button
          type="submit"
          className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#043f8a]"
        >
          Search
        </button>
      </form>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <span>Try:</span>
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => {
              setQuery(prompt);
              setActiveIndex(-1);
              setOpen(true);
            }}
            className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-fg transition hover:border-accent hover:bg-accent-soft hover:text-accent"
          >
            {prompt}
          </button>
        ))}
      </div>

      {showDropdown ? (
        <div
          id="hero-search-listbox"
          role="listbox"
          aria-label="Autocomplete search results"
          className="absolute left-0 right-0 top-full z-30 mt-2 max-h-96 overflow-y-auto rounded-xl border border-line bg-bg p-3 shadow-lift"
        >
          {grouped.length === 0 ? (
            <p className="m-0 px-2 py-3 text-sm text-muted">
              No instant matches for &ldquo;{query.trim()}&rdquo;. Press Enter to view all search results.
            </p>
          ) : (
            <div className="grid gap-3">
              {grouped.map((group) => (
                <div key={group.type}>
                  <p className="m-0 px-2 pb-1 text-xs font-semibold tracking-wider text-muted uppercase">{group.label}</p>
                  <ul className="m-0 grid list-none gap-1 p-0">
                    {group.items.map((item) => {
                      const idx = ordered.findIndex((x) => x.id === item.id);
                      const selected = idx === activeIndex;
                      return (
                        <li key={item.id} id={`hero-opt-${item.id}`} role="option" aria-selected={selected}>
                          <Link
                            href={item.href}
                            onClick={() => setOpen(false)}
                            onMouseEnter={() => setActiveIndex(idx)}
                            className={cx(
                              "flex items-center justify-between gap-3 rounded-lg px-3 py-2 no-underline",
                              selected ? "bg-accent-soft text-accent" : "text-fg hover:bg-surface",
                            )}
                          >
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-semibold">{item.title}</span>
                              <span className="block truncate text-xs text-muted">{item.question ?? item.description}</span>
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
      ) : null}
    </div>
  );
}
