import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass, cardClass } from "../ui";

export interface GraphSpotlightProps {
  entityCount: number;
  relationCount: number;
}

const PREVIEW_NODES = [
  { id: "monolith-vs-microservices", label: "Monolith vs Microservices", href: "/decisions/monolith-vs-microservices/", x: 190, y: 42, fill: "#0550ae" },
  { id: "modular-monolith", label: "Modular Monolith", href: "/patterns/modular-monolith/", x: 64, y: 126, fill: "#8a5a00" },
  { id: "kubernetes", label: "Kubernetes", href: "/technologies/kubernetes/", x: 316, y: 126, fill: "#1a7f37" },
  { id: "premature-microservices", label: "Premature Microservices", href: "/failure-patterns/premature-microservices/", x: 190, y: 198, fill: "#b42318" },
  { id: "opentelemetry", label: "OpenTelemetry", href: "/technologies/opentelemetry/", x: 324, y: 204, fill: "#1a7f37" },
];

const PREVIEW_EDGES = [
  { x1: 190, y1: 42, x2: 64, y2: 126, label: "alternative to" },
  { x1: 190, y1: 42, x2: 316, y2: 126, label: "leads to" },
  { x1: 190, y1: 42, x2: 190, y2: 198, label: "introduces risk" },
  { x1: 316, y1: 126, x2: 324, y2: 204, label: "requires" },
  { x1: 64, y1: 126, x2: 190, y2: 198, label: "prevents" },
];

export function GraphSpotlight({ entityCount, relationCount }: GraphSpotlightProps): ReactNode {
  return (
    <section aria-labelledby="graph-spotlight-heading" className="mt-14">
      <div className={cardClass(false, "hero-backdrop grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]")}>
        <div>
          <p className="m-0 text-xs font-semibold tracking-wider text-accent uppercase">Interactive Explorer</p>
          <h2 id="graph-spotlight-heading" className="mt-1 mb-0 text-2xl font-semibold tracking-tight">
            Explore the Architecture Knowledge Graph
          </h2>
          <p className="mt-2 mb-0 text-sm text-muted sm:text-base">
            Every architectural decision introduces second-order dependencies and failure modes. Inspect{" "}
            <strong className="text-fg">{entityCount} interconnected topics</strong> and{" "}
            <strong className="text-fg">{relationCount} typed relationships</strong> across decision, technology,
            operational, and failure families.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link href="/graph/" className={buttonClass("primary")}>
              Open Interactive Graph <span aria-hidden="true">→</span>
            </Link>
            <Link href="/domains/knowledge-graph/" className={buttonClass("ghost")}>
              View relationship taxonomy
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-line bg-bg p-3 shadow-card">
          <svg
            viewBox="0 0 400 236"
            className="h-auto w-full"
            role="img"
            aria-label="Preview of OpsAtlas knowledge graph showing Monolith vs Microservices connected to Modular Monolith, Kubernetes, Premature Microservices, and OpenTelemetry"
          >
            {PREVIEW_EDGES.map((e) => (
              <g key={`${e.x1}-${e.y1}-${e.x2}-${e.y2}`}>
                <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="#818b98" strokeWidth="1.5" strokeDasharray="3 3" />
              </g>
            ))}
            {PREVIEW_NODES.map((n) => (
              <a key={n.id} href={n.href}>
                <g className="cursor-pointer">
                  <circle cx={n.x} cy={n.y} r="10" fill={n.fill} stroke="#ffffff" strokeWidth="2.5" />
                  <rect
                    x={Math.max(6, Math.min(276, n.x - 62))}
                    y={n.y + 13}
                    width="124"
                    height="20"
                    rx="6"
                    fill="#f6f8fa"
                    stroke="#d8dee4"
                  />
                  <text
                    x={Math.max(68, Math.min(338, n.x))}
                    y={n.y + 26}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill="#1f2328"
                  >
                    {n.label}
                  </text>
                </g>
              </a>
            ))}
          </svg>
        </div>
      </div>
    </section>
  );
}
