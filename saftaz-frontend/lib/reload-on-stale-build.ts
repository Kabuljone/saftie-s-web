/**
 * After a new deploy, a page that was already open asks for the previous build's JS chunks,
 * which no longer exist ("ChunkLoadError"; Safari: "Importing a module script failed").
 * Reloading once fetches the new build. Guarded so it can never loop.
 */
const STALE_BUILD =
  /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module|Importing a module script failed|error loading dynamically imported module|Failed to load chunk/i;

const KEY = "saftaz.reloadedForStaleBuild";

export function isStaleBuildError(error: unknown): boolean {
  if (!error) return false;
  const e = error as { name?: string; message?: string };
  return STALE_BUILD.test(`${e.name ?? ""} ${e.message ?? String(error)}`);
}

/** Reloads the page once (per 30 s) if `error` is a stale-build error. Returns true when a reload was started. */
export function reloadIfStaleBuild(error: unknown): boolean {
  if (typeof window === "undefined" || !isStaleBuildError(error)) return false;
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // storage unavailable (private mode): still reload once; the browser won't loop because the new build loads
  }
  window.location.reload();
  return true;
}

/** Full reload: always recovers from a stale build, unlike re-rendering the same broken tree. */
export function hardReload() {
  window.location.reload();
}

/** Local/test builds only (NEXT_PUBLIC_DEV_LOGIN=true): show the technical error so a phone screenshot explains it. */
export function errorDetails(error: unknown): string | null {
  if (process.env.NEXT_PUBLIC_DEV_LOGIN !== "true" || !error) return null;
  const e = error as { name?: string; message?: string; digest?: string };
  return [e.name, e.message ?? String(error), e.digest && `digest ${e.digest}`].filter(Boolean).join(" · ").slice(0, 400);
}
