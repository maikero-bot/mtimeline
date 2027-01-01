import dc from './dc.html'
import marvel from './page.html'

const PAGES = { '/': marvel, '/dc/': dc }
export default {
  fetch(request) {
    const { pathname, origin } = new URL(request.url)
    if (pathname === '/dc') return Response.redirect(`${origin}/dc/`, 301)
    const page = PAGES[pathname]
    if (!page) return new Response('Not found', { status: 404 })
    return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } })
  },
}
