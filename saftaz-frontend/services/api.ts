import { serverApiUrl, siteConfig } from "@/lib/config";
import type { ApiEnvelope, PageMeta, Paginated } from "@/types";

/** HTTP error returned by the SAFTAZ API (the server answered). */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors?: unknown[],
    /** Machine-readable code from the API envelope, e.g. USERNAME_TAKEN. */
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const codeMessages: Record<string, string> = {
  USERNAME_INVALID: "Нэр 3–20 тэмдэгт байх ба зөвхөн латин үсэг, тоо, _ болон . агуулна.",
  USERNAME_TAKEN: "Энэ нэрийг өөр хүн аль хэдийн авсан байна.",
  USERNAME_RESERVED: "Энэ нэрийг ашиглах боломжгүй. Өөр нэр сонгоно уу.",
  ALREADY_ONBOARDED: "Бүртгэл аль хэдийн дууссан байна.",
  LAST_ADMIN: "Та сүүлчийн admin тул бүртгэлээ устгах боломжгүй. Эхлээд өөр хүнд admin эрх өгнө үү.",
  ONBOARDING_REQUIRED: "Эхлээд бүртгэлээ дуусгана уу.",
  EMAIL_TAKEN: "Энэ и-мэйлээр бүртгэл аль хэдийн үүссэн байна. Нэвтэрнэ үү.",
  INVALID_CREDENTIALS: "И-мэйл эсвэл нууц үг буруу байна.",
  PASSWORD_WEAK: "Нууц үг 8–128 тэмдэгт байх ба и-мэйлтэй ижил байж болохгүй.",
  ACCOUNT_LOCKED: "Олон удаа буруу оролдсон тул бүртгэл түр түгжигдлээ. 15 минутын дараа дахин оролдоно уу.",
  OTP_INVALID: "Код буруу байна.",
  OTP_EXPIRED: "Кодын хугацаа дууссан байна. Шинэ код авна уу.",
  OTP_TOO_MANY_ATTEMPTS: "Хэт олон удаа буруу код оруулсан. Эхнээс нь дахин оролдоно уу.",
  OTP_RESEND_TOO_SOON: "Шинэ код авахын өмнө түр хүлээнэ үү.",
  EMAIL_UNAVAILABLE: "И-мэйл илгээх үйлчилгээ одоогоор ажиллахгүй байна. Google эсвэл Discord-оор нэвтэрнэ үү.",
  SESSION_EXPIRED: "Таны нэвтрэлт дууссан байна. Дахин нэвтэрнэ үү.",
  OTP_DEVICE_MISMATCH: "Кодыг эхлүүлсэн төхөөрөмж дээрээ оруулна уу.",
  ACCOUNT_SUSPENDED: "Таны бүртгэл түр хаагдсан байна.",
};

/** Fired when any API call answers 401 SESSION_EXPIRED (idle timeout / session ended on the server). */
type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

export function onSessionExpired(listener: SessionExpiredListener) {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}

export const isSessionExpired = (err: unknown) => err instanceof ApiError && err.code === "SESSION_EXPIRED";

/** Mongolian, user-facing message for any error thrown by the API helpers. */
export function errorMessage(err: unknown, fallback = "Алдаа гарлаа. Дахин оролдоно уу.") {
  if (err instanceof ApiError) return (err.code && codeMessages[err.code]) || err.message || fallback;
  if (err instanceof ApiUnavailableError) return "Сервертэй холбогдож чадсангүй. Түр хүлээгээд дахин оролдоно уу.";
  return fallback;
}

export const isOnboardingRequired = (err: unknown) => err instanceof ApiError && err.code === "ONBOARDING_REQUIRED";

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

  if (res.status === 204) return { success: true, data: null as T, message: "" };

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
    if (res.status === 401 && json?.code === "SESSION_EXPIRED" && typeof window !== "undefined") {
      sessionExpiredListeners.forEach((l) => l());
    }
    throw new ApiError(json?.message ?? res.statusText ?? "Алдаа гарлаа", res.status, json?.errors, json?.code);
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
