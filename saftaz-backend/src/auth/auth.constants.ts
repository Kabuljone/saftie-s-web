export const ACCESS_COOKIE = 'saftaz_at';
export const REFRESH_COOKIE = 'saftaz_rt';
export const OAUTH_STATE_COOKIE = 'saftaz_oauth_state';
/** Random per-browser id; a user's trusted devices are SHA-256 hashes of it. */
export const DEVICE_COOKIE = 'saftaz_did';
export const DEVICE_TTL_SECONDS = 365 * 24 * 60 * 60;
/** Longest a session can live, active or not (the access token lives as long; the DB row decides). */
export const SESSION_MAX_SECONDS = 12 * 60 * 60;
/** Kept for refresh-token clients; capped by the session's own expiry. */
export const ACCESS_TTL_SECONDS = SESSION_MAX_SECONDS;
export const REFRESH_TTL_SECONDS = SESSION_MAX_SECONDS;
