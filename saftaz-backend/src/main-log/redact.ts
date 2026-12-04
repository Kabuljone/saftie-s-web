/** Field names whose values must never be stored in the main log. */
const SECRET_KEY =
  /pass(word)?|secret|token|otp|^code$|^state$|authorization|cookie|signature|credential|api[-_]?key|uploadurl|^x-amz-/i;

export const REDACTED = '[REDACTED]';
const MAX_STRING = 2_000;
const MAX_ARRAY = 50;
const MAX_DEPTH = 6;
export const MAX_BODY_BYTES = 16 * 1024;

/** Removes ?code=/state=/token=… values from a URL string (OAuth redirects, presigned URLs). */
export function redactUrl(url: string): string {
  const q = url.indexOf('?');
  if (q < 0) return url;
  const params = new URLSearchParams(url.slice(q + 1));
  for (const key of [...params.keys()]) {
    if (SECRET_KEY.test(key)) params.set(key, REDACTED);
  }
  return `${url.slice(0, q)}?${params.toString()}`;
}

/**
 * Secret = string/number value under a secret-looking key. Booleans (`otpRequired`) and objects are
 * kept (objects are redacted field by field). `code` holding an error code (`SESSION_EXPIRED`) is kept.
 */
function isSecret(key: string, v: unknown): boolean {
  if (!SECRET_KEY.test(key) || (typeof v !== 'string' && typeof v !== 'number') || v === '') return false;
  if (/^code$/i.test(key) && typeof v === 'string' && /^[A-Z][A-Z0-9_]*$/.test(v)) return false;
  return true;
}

/** Deep copy with secrets replaced, long strings / arrays shortened. Safe for JSON storage. */
export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (typeof value === 'string') {
    const v = /^https?:\/\/\S+\?/.test(value) ? redactUrl(value) : value;
    return v.length > MAX_STRING ? `${v.slice(0, MAX_STRING)}…(${v.length} chars)` : v;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Buffer.isBuffer(value)) return `[binary ${value.length} bytes]`;
  if (depth >= MAX_DEPTH) return '[…]';
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ARRAY).map((v) => redact(v, depth + 1));
    if (value.length > MAX_ARRAY) items.push(`…(${value.length - MAX_ARRAY} more)`);
    return items;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = isSecret(k, v) ? REDACTED : redact(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

/** redact() and, when the result is still bigger than 16 KB, keep a cut string preview instead. */
export function redactBody(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return null;
  const clean = redact(value);
  const json = JSON.stringify(clean);
  if (json === undefined) return null;
  if (json.length <= MAX_BODY_BYTES) return clean;
  return { truncated: true, size: json.length, preview: json.slice(0, MAX_BODY_BYTES) };
}
