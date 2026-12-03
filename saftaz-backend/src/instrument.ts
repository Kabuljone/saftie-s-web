/**
 * Sentry error monitoring. Imported first in main.ts so it can instrument everything
 * that loads after it. Does nothing unless SENTRY_DSN is set.
 *
 * No personal data is sent: no user fields, cookies, headers, request/response bodies,
 * query strings or SQL values.
 */
import * as Sentry from '@sentry/nestjs';

// Local development keeps SENTRY_DSN in .env; ConfigModule reads .env only later.
// (Existing environment variables are never overridden.)
try {
  process.loadEnvFile?.();
} catch {
  /* no .env file — normal in Docker / production */
}

const dsn = process.env.SENTRY_DSN?.trim();

if (dsn) {
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    tracesSampleRate: 0.1,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
  });
}

export const sentryEnabled = !!dsn;
