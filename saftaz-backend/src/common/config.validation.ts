/** Fail fast on missing or weak configuration. */
export function validateConfig(env: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];
  const prod = env.NODE_ENV === 'production';
  if (!env.DATABASE_URL) errors.push('DATABASE_URL is required');
  if (!env.JWT_SECRET) errors.push('JWT_SECRET is required');
  else if (prod && String(env.JWT_SECRET).length < 32) errors.push('JWT_SECRET must be at least 32 characters in production');
  if (prod) {
    if (!env.ENCRYPTION_KEY) errors.push('ENCRYPTION_KEY is required in production');
    if (!env.FRONTEND_URL) errors.push('FRONTEND_URL is required in production');
    else if (!String(env.FRONTEND_URL).split(',').every((u) => /^https:\/\//.test(u.trim()))) {
      errors.push('FRONTEND_URL must use https:// in production');
    }
    if (!env.COOKIE_DOMAIN) errors.push('COOKIE_DOMAIN is required in production (e.g. .saftaz.mn)');
    if (env.DEV_LOGIN_ENABLED === 'true') errors.push('DEV_LOGIN_ENABLED must not be true in production');
  }
  const trustProxy = env.TRUST_PROXY;
  if (trustProxy !== undefined && trustProxy !== '' && !/^(true|false|\d+|[\w.:/, -]+)$/.test(String(trustProxy))) {
    errors.push('TRUST_PROXY must be a hop count, true/false, or a list of trusted proxy addresses');
  }
  if (errors.length) throw new Error(`Invalid configuration:\n - ${errors.join('\n - ')}`);
  return env;
}
