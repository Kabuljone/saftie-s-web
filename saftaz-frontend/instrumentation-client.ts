/*
 * Browser Sentry. Only loaded when NEXT_PUBLIC_SENTRY_DSN is set at build time;
 * otherwise this file is a no-op and the SDK is never downloaded.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      dsn,
      environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
      tracesSampleRate: 0.1,
    });
  });
}
