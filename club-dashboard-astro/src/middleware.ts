import type { MiddlewareHandler } from 'astro';

/**
 * Two jobs, both on every server response.
 *
 * 1. THROWN REDIRECTS. The page guards in src/lib/auth.ts (requireSession /
 * requireApproved / requireOfficer) THROW an Astro.redirect Response from page
 * frontmatter. Astro 5 only honors a *returned* Response from frontmatter
 * (runtime/server/render/astro/render.js checks `factoryResult instanceof
 * Response`); a thrown one falls through to the generic error handler in
 * core/app/index.js and renders the 500 page. So without this middleware a
 * signed-out visitor to any guarded page gets an error page instead of the
 * /login redirect.
 *
 * Catching here is safe: the guards throw during frontmatter, which runs to
 * completion before the response stream is constructed, so nothing has been
 * written to the client when the Response surfaces.
 *
 * 2. NO INDEXING. Every page, API answer and meeting activity carries
 * `X-Robots-Tag` — the header form of the `<meta name="robots">` tag the
 * pages also set, and the only form that covers the activities' raw HTML and
 * JSON. public/robots.txt asks crawlers (AI ones by name) to stay out.
 * These are requests well-behaved crawlers honor, not access control: sign-in
 * and RLS are the protection. vercel.json sets the same header for the static
 * files this middleware never sees.
 */
const ROBOTS_DIRECTIVES = 'noindex, nofollow, noarchive, nosnippet, noimageindex';

function withRobotsHeader(response: Response): Response {
  try {
    response.headers.set('X-Robots-Tag', ROBOTS_DIRECTIVES);
    return response;
  } catch {
    // Response.redirect() and fetch() responses have immutable headers.
    const copy = new Response(response.body, response);
    copy.headers.set('X-Robots-Tag', ROBOTS_DIRECTIVES);
    return copy;
  }
}

export const onRequest: MiddlewareHandler = async (_context, next) => {
  try {
    return withRobotsHeader(await next());
  } catch (error) {
    if (error instanceof Response) return withRobotsHeader(error);
    throw error;
  }
};
