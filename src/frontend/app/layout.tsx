import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { buildQuickSearchDocs } from "../lib/atlas/load";
import { FOOTER_COLUMNS } from "../lib/nav";
import { SiteHeader } from "./components/SiteHeader";
import "./globals.css";

const SITE_URL = process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://opsatlas-2pl.pages.dev";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "OpsAtlas · Cloud Architecture Decision Atlas",
    template: "%s | OpsAtlas",
  },
  description:
    "Decision-centric cloud architecture & postmortem intelligence. Navigate architecture tradeoffs, explore real-world incidents, and practice responses in an interactive simulator.",
  openGraph: {
    type: "website",
    siteName: "OpsAtlas",
    title: "OpsAtlas · Cloud Architecture Decision Atlas",
    description:
      "Navigate architecture decisions, understand tradeoffs, learn from real incidents, and explore the cloud architecture knowledge graph.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "OpsAtlas · Cloud Architecture Decision Atlas",
    description:
      "Decision-centric cloud architecture & postmortem intelligence for engineers and architects.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: ReactNode }): ReactNode {
  const quickSearchDocs = buildQuickSearchDocs();

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-bg text-fg font-sans antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-4 focus:py-2"
        >
          Skip to main content
        </a>
        <SiteHeader searchDocs={quickSearchDocs} />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <footer className="mt-16 border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Link href="/" className="font-mono text-lg font-bold text-fg no-underline">
                  OpsAtlas
                </Link>
                <p className="mt-2 mb-0 text-sm text-muted">
                  OpsAtlas — Decision-centric cloud architecture &amp; postmortem intelligence.
                </p>
              </div>
              {FOOTER_COLUMNS.map((col) => (
                <div key={col.heading}>
                  <h2 className="m-0 text-xs font-semibold tracking-wider text-fg uppercase">{col.heading}</h2>
                  <ul className="mt-3 m-0 grid list-none gap-2 p-0 text-sm">
                    {col.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} className="text-muted no-underline hover:text-accent hover:underline">
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-6 text-xs text-muted">
              <span>Free, open, source-cited architecture decisions and postmortems.</span>
              <Link href="/search/" className="text-accent">
                Search the Atlas
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
