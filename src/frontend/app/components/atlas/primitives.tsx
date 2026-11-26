import Link from "next/link";
import type { ReactNode } from "react";
import { entityHref, TYPE_COLOR, TYPE_META } from "../../../lib/atlas/meta";
import type { AtlasEntity, EntityType, Text } from "../../../lib/atlas/types";
import { cardClass } from "../ui";

/** Fields every entity card needs; also the shape of the per-page entity lookup. */
export type EntitySummary = Pick<AtlasEntity, "id" | "type" | "title" | "description" | "question">;

const JOURNEY_COLOR = "#0550ae";
const INCIDENT_COLOR = "#b42318";

export function TypeBadge({ type }: { type: EntityType | "journey" | "incident" }): ReactNode {
  const label = type === "journey" ? "Decision Journey" : type === "incident" ? "Incident" : TYPE_META[type].label;
  const color = type === "journey" ? JOURNEY_COLOR : type === "incident" ? INCIDENT_COLOR : TYPE_COLOR[type];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-bg px-2.5 py-0.5 text-xs font-medium text-fg"
      data-testid="type-badge"
    >
      <span aria-hidden="true" className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

export function TextBlock({ value }: { value: Text }): ReactNode {
  if (typeof value === "string") return <p className="my-2 max-w-prose">{value}</p>;
  return (
    <ul className="my-2 grid max-w-prose list-disc gap-1.5 pl-5 marker:text-accent">
      {value.map((v) => (
        <li key={v}>{v}</li>
      ))}
    </ul>
  );
}

export function EntityCard({ entity, note, label }: { entity: EntitySummary; note?: string; label?: string }): ReactNode {
  return (
    <li className={cardClass(true, "group relative flex flex-col")} data-testid="entity-card">
      <div className="flex flex-wrap items-center gap-2">
        <TypeBadge type={entity.type} />
        {label ? <span className="text-xs font-medium text-muted">{label}</span> : null}
      </div>
      <h3 className="mt-3 mb-0 text-base font-semibold">
        {/* The stretched link makes the whole card clickable while keeping one link per card. */}
        <Link href={entityHref(entity)} className="text-fg no-underline after:absolute after:inset-0 group-hover:text-accent">
          {entity.title}
        </Link>
      </h3>
      <p className="mt-1.5 mb-0 text-sm text-muted">{note ?? entity.question ?? entity.description}</p>
    </li>
  );
}

export function CardGrid({ children }: { children: ReactNode }): ReactNode {
  return <ul className="mt-4 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>;
}

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }): ReactNode {
  return (
    <nav aria-label="Breadcrumb" className="mb-6 text-sm">
      <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-muted">
        {items.map((c, i) => (
          <li key={`${c.label}-${i}`} className="flex items-center gap-1.5">
            {i > 0 ? (
              <span aria-hidden="true" className="text-line">
                /
              </span>
            ) : null}
            {c.href ? (
              <Link href={c.href} className="text-muted no-underline hover:text-accent hover:underline">
                {c.label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-fg">
                {c.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PageHeader({
  eyebrow,
  title,
  lead,
  children,
}: {
  eyebrow?: ReactNode;
  title: string;
  lead?: string;
  children?: ReactNode;
}): ReactNode {
  return (
    <header className="mb-8">
      {eyebrow ? <div className="mb-3 flex flex-wrap items-center gap-2">{eyebrow}</div> : null}
      <h1 className="m-0 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      {lead ? <p className="mt-3 mb-0 max-w-3xl text-lg text-muted">{lead}</p> : null}
      {children}
    </header>
  );
}

/** Section heading with an optional one-line explanation underneath. */
export function SectionHeading({ id, title, hint }: { id: string; title: string; hint?: string }): ReactNode {
  return (
    <div className="mb-1">
      <h2 id={id} className="m-0 text-xl font-semibold tracking-tight">
        {title}
      </h2>
      {hint ? <p className="mt-1 mb-0 text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
