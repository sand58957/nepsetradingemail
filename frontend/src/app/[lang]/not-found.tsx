// Component Imports
import NotFound from '@views/NotFound'

/**
 * Renders when any segment under /[lang]/* calls `notFound()` (e.g. our
 * [...not-found]/page.tsx catch-all). Next.js automatically returns HTTP 404
 * for this boundary, so unknown URLs no longer produce soft-404s.
 *
 * Next.js also sends this boundary with every page under /[lang]. Wrapping it in
 * Providers made each of them download the theme a second time, so don't.
 */
const NotFoundBoundary = () => <NotFound />

export default NotFoundBoundary
