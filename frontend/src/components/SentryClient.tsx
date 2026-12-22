'use client'

// Client-side error tracking → self-hosted GlitchTip (Sentry-compatible).
// Mounted in Providers so it loads on every page. Inert unless
// NEXT_PUBLIC_GLITCHTIP_DSN is set (inlined at build time).
import { useEffect } from 'react'

// Module-level guard so it initialises once per page load, not per render.
let started = false

const initSentry = () => {
  if (started) return

  const dsn = process.env.NEXT_PUBLIC_GLITCHTIP_DSN

  if (!dsn) return

  started = true

  // The library is large, so it downloads in the background instead of with the page.
  // Errors raised while it is on its way are kept here and reported once it is ready.
  const early: unknown[] = []
  const onError = (event: ErrorEvent) => early.push(event.error ?? event.message)
  const onRejection = (event: PromiseRejectionEvent) => early.push(event.reason)

  window.addEventListener('error', onError)
  window.addEventListener('unhandledrejection', onRejection)

  import('@sentry/browser')
    .then(Sentry => {
      Sentry.init({
        dsn,
        environment: process.env.NODE_ENV,
        tracesSampleRate: 0,

        // Drop noise that isn't actionable (extensions, transient network failures).
        ignoreErrors: [
          'ResizeObserver loop limit exceeded',
          'ResizeObserver loop completed with undelivered notifications',
          'Non-Error promise rejection captured',
          'Failed to fetch',
          'NetworkError when attempting to fetch resource',
          'Load failed'
        ]
      })

      early.forEach(error => Sentry.captureException(error))
    })
    .catch(() => {
      // Error tracking must never break the page
    })
    .finally(() => {
      window.removeEventListener('error', onError)
      window.removeEventListener('unhandledrejection', onRejection)
    })
}

const SentryClient = () => {
  // Initialise during hydration (earliest point), with an effect fallback.
  if (typeof window !== 'undefined') initSentry()
  useEffect(() => {
    initSentry()
  }, [])

  return null
}

export default SentryClient
