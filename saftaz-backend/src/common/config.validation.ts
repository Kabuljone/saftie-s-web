/** Fail fast on missing or weak configuration. */
export function validateConfig(env: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];
  const prod = env.NODE_ENV === 'production';
  if (!env.DATABASE_URL) errors.push('DATABASE_URL is required');
  if (!env.JWT_SECRET) errors.push('JWT_SECRET is required');
  else if (prod && String(env.JWT_SECRET).length < 32) errors.push('JWT_SECRET must be at least 32 characters in production');
  if (prod && !env.ENCRYPTION_KEY) errors.push('ENCRYPTION_KEY is required in production');
  if (prod && !env.FRONTEND_URL) errors.push('FRONTEND_URL is required in production');
  if (prod && env.DEV_LOGIN_ENABLED === 'true') errors.push('DEV_LOGIN_ENABLED must not be true in production');
  if (errors.length) throw new Error(`Invalid configuration:\n - ${errors.join('\n - ')}`);
  return env;
}
