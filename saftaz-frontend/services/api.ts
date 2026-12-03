import { serverApiUrl, siteConfig } from "@/lib/config";
import type { ApiEnvelope, PageMeta, Paginated } from "@/types";

/** HTTP error returned by the SAFTAZ API (the server answered). */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors?: unknown[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** The API could not be reached at all (offline, DNS, CORS, timeout). */
export class ApiUnavailableError extends Error {
  constructor(cause?: unknown) {
    super("SAFTAZ API-тай холбогдож чадсангүй");
    this.name = "ApiUnavailableError";
    this.cause = cause;
  }
}

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions extends Omit<RequestInit, "body"> {
  query?: Query;
  body?: unknown;
  timeoutMs?: number;
}

/** Build an API URL. `publicUrl` forces the browser-facing base (e.g. OAuth redirects). */
export function buildUrl(path: string, query?: Query, publicUrl = false) {
  const base = publicUrl ? siteConfig.apiUrl : serverApiUrl();
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

/** Typed fetch against the SAFTAZ REST API. Unwraps the `{ success, data, message, meta }` envelope. */
export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const { query, body, timeoutMs = typeof window === "undefined" ? 2500 : 6000, headers, ...init } = opts;
  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), {
      ...init,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: init.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new ApiUnavailableError(err);
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await res.json()) as ApiEnvelope<T>;
  } catch {
    // non-JSON body (e.g. 502 from proxy)
  }

  if (!res.ok || !json || json.success === false) {
    // A gateway error without our JSON envelope means the API itself is down;
    // a 502–504 that carries the envelope is a real answer from the API (e.g. 503 "R2 not configured").
    if (res.status >= 502 && res.status <= 504 && !json) throw new ApiUnavailableError(res.status);
    throw new ApiError(json?.message ?? res.statusText ?? "Алдаа гарлаа", res.status, json?.errors);
  }
  return json;
}

export async function apiGet<T>(path: string, query?: Query, init?: RequestOptions) {
  return (await apiRequest<T>(path, { ...init, method: "GET", query })).data;
}

export async function apiGetPage<T>(path: string, query?: Query, init?: RequestOptions): Promise<Paginated<T>> {
  const env = await apiRequest<T[]>(path, { ...init, method: "GET", query });
  const items = env.data ?? [];
  const meta: PageMeta = env.meta ?? { page: 1, limit: items.length, total: items.length, totalPages: 1 };
  return { items, meta };
}

export function paginate<T>(all: T[], page: number, limit: number): Paginated<T> {
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const p = Math.min(Math.max(1, page), totalPages);
  return { items: all.slice((p - 1) * limit, p * limit), meta: { page: p, limit, total, totalPages } };
}

export const authUrl = (provider: "google" | "discord") => buildUrl(`/auth/${provider}`, undefined, true);
