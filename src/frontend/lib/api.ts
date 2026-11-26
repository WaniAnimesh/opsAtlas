/**
 * API base URL for client-side simulator calls.
 * Inlined at build time from NEXT_PUBLIC_API_URL.
 */
export const HAS_CONFIGURED_API: boolean = Boolean(
  process.env["NEXT_PUBLIC_API_URL"] && process.env["NEXT_PUBLIC_API_URL"].trim().length > 0,
);

export const API_BASE_URL: string = (
  process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:3001"
).replace(/\/+$/, "");

/** Build an absolute API URL from a path such as "/api/v1/scenarios". */
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * True when running on a deployed static origin (e.g. Cloudflare Pages) without
 * an explicit API URL configured, so simulator calls execute immediately in the
 * browser without attempting unreachable localhost requests.
 */
export function preferLocalSimulator(): boolean {
  if (HAS_CONFIGURED_API) return false;
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host !== "localhost" && host !== "127.0.0.1" && host !== "";
}
