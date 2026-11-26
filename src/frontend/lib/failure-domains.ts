/**
 * Controlled vocabulary and human-readable labels for incident failure domains,
 * plus date and duration formatting helpers shared across client and server UI.
 */

export const FAILURE_DOMAIN_LABELS: Readonly<Record<string, string>> = {
  "resource-exhaustion": "Resource Exhaustion",
  "thread-limit": "Thread Limit",
  "cascading-failure": "Cascading Failure",
  "retry-storm": "Retry Storm",
  "cpu-exhaustion": "CPU Exhaustion",
  "network-config": "Network Config",
  "database-failover": "Database Failover",
  "dns-outage": "DNS Outage",
  "deployment-rollout": "Deployment Rollout",
  "certificate-expiry": "Certificate Expiry",
  "capacity-exhaustion": "Capacity Exhaustion",
};

const ACRONYMS = new Set(["cpu", "dns", "api", "sql", "tls", "ssl", "waf", "cdn", "aws", "gcp", "os", "oom"]);

/** Converts a kebab-case failure-domain slug into a clean display label. */
export function formatFailureDomain(slug: string): string {
  const known = FAILURE_DOMAIN_LABELS[slug];
  if (known) return known;
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => (ACRONYMS.has(part.toLowerCase()) ? part.toUpperCase() : part[0]!.toUpperCase() + part.slice(1)))
    .join(" ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats an ISO date ("2020-11-25") as "Nov 2020". */
export function formatIncidentDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const month = MONTHS[monthIdx];
  return month ? `${month} ${year}` : isoDate;
}

/** Formats duration in minutes into a concise label like "~27m" or "~17h". */
export function formatDuration(minutes?: number): string | null {
  if (!minutes || minutes <= 0) return null;
  if (minutes < 60) return `~${minutes}m outage`;
  const hours = minutes / 60;
  const rounded = hours >= 10 ? Math.round(hours) : Math.round(hours * 10) / 10;
  return `~${rounded}h outage`;
}
