import dc from './dc.html'
import marvel from './page.html'
import vertigo from './vertigo.html'

const PAGES = { '/': marvel, '/dc/': dc, '/dc/vertigo/': vertigo }
export default {
  fetch(request) {
    const { pathname, origin } = new URL(request.url)
    if (PAGES[`${pathname}/`]) return Response.redirect(`${origin}${pathname}/`, 301)
    const page = PAGES[pathname]
    if (!page) return new Response('Not found', { status: 404 })
    return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } })
  },
}
