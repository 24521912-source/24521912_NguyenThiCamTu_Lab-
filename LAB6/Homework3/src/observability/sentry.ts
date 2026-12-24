import * as Sentry from '@sentry/react';

const FIRESTORE_ORIGIN = 'https://firestore.googleapis.com/';

/**
 * Starts error monitoring, tracing and Core Web Vitals. Without a DSN the app
 * runs normally and nothing is sent.
 *
 * browserTracingIntegration records LCP and INP in milliseconds and CLS without
 * a unit. Do not also report them with setMeasurement or the web-vitals package,
 * because every value would then be counted twice.
 *
 * Good targets: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1, judged on the 75th
 * percentile of real visits and not on one session.
 */
export function initSentry(env: ImportMetaEnv): boolean {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return false;

  Sentry.init({
    dsn,
    environment: env.VITE_SENTRY_ENVIRONMENT || env.MODE,
    release: env.VITE_SENTRY_RELEASE || undefined,
    integrations: [
      Sentry.browserTracingIntegration({
        // The realtime channel is one long request. Tracing it would hide the page load in noise.
        shouldCreateSpanForRequest: (url) => !url.startsWith(FIRESTORE_ORIGIN),
      }),
    ],
    // Every visit is traced because this course project has little traffic. Lower it for a busy site.
    tracesSampleRate: 1,
    // The app has no API of its own, so no request may carry trace headers.
    tracePropagationTargets: [],
    // SDK 11 collects these by default. The dashboard needs none of them.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
    },
  });
  return true;
}
