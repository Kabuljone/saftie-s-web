/** Username rules (docs/API_CONTRACT.md, phase 3): 3–20 chars of A–Z a–z 0–9 _ . */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_RE = /^[A-Za-z0-9_.]{3,20}$/;

/** Exact names nobody may pick (compared case-insensitively). */
export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'api',
  'deleted',
  'help',
  'me',
  'mod',
  'moderator',
  'null',
  'official',
  'owner',
  'root',
  'saftaz',
  'staff',
  'streamer',
  'support',
  'system',
  'undefined',
]);
/** Prefixes reserved against impersonation (e.g. "saftaz_official", "admin.bat"). */
export const RESERVED_PREFIXES = ['saftaz', 'admin', 'moderator', 'deleted'];

export type UsernameProblem = 'invalid' | 'reserved';

export function usernameProblem(name: string): UsernameProblem | null {
  if (!USERNAME_RE.test(name) || /^[.]|[.]$|\.\./.test(name)) return 'invalid';
  const lower = name.toLowerCase();
  if (RESERVED_USERNAMES.has(lower) || RESERVED_PREFIXES.some((p) => lower.startsWith(p))) return 'reserved';
  return null;
}

const CYRILLIC: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l',
  м: 'm', н: 'n', о: 'o', ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'kh', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: 'i', э: 'e', ю: 'yu', я: 'ya',
};

/**
 * Turns any display name (e.g. a Google name in Mongolian Cyrillic) into a username that
 * satisfies the rules, as a suggestion for the onboarding form. Not guaranteed unique.
 */
export function suggestUsername(raw: string): string {
  const latin = [...raw.normalize('NFKC').toLowerCase()].map((ch) => CYRILLIC[ch] ?? ch).join('');
  let name = latin
    .replace(/[^a-z0-9_.]+/g, '_')
    .replace(/[_.]{2,}/g, '_')
    .replace(/^[_.]+|[_.]+$/g, '')
    .slice(0, USERNAME_MAX)
    .replace(/[_.]+$/g, '');
  if (usernameProblem(name) === 'reserved') name = `${name.slice(0, USERNAME_MAX - 3)}_mn`;
  if (name.length < USERNAME_MIN || usernameProblem(name)) name = `viewer_${name}`.slice(0, USERNAME_MAX).replace(/[_.]+$/g, '');
  if (name.length < USERNAME_MIN || usernameProblem(name)) name = 'viewer';
  return name;
}
