import * as Sentry from '@sentry/react';

/**
 * Starts error monitoring, tracing and Core Web Vitals. Without a DSN the app runs normally and
 * nothing is sent.
 *
 * browserTracingIntegration records LCP and INP in milliseconds and CLS without a unit. Do not
 * also report them with setMeasurement or the web-vitals package: each value would count twice.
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
        // Only the app's own API. Sign-in, upload and realtime requests belong to other services.
        shouldCreateSpanForRequest: (url) => url.includes('/api/v2/'),
      }),
    ],
    // Every visit is traced because this course project has little traffic. Lower it for a busy site.
    tracesSampleRate: 1,
    // The API does not continue traces, so no request carries trace headers.
    tracePropagationTargets: [],
    // SDK 11 collects these by default. The app needs none of them.
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    // Breadcrumbs of requests to other services would add their URLs to every error report.
    beforeBreadcrumb: (breadcrumb) => {
      const url: unknown = breadcrumb.data?.url;
      return typeof url === 'string' && !url.includes('/api/v2/') ? null : breadcrumb;
    },
  });
  return true;
}
