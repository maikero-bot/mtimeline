import page from './page.html'
export default {
  fetch(request) {
    if (new URL(request.url).pathname !== '/') return new Response('Not found', { status: 404 })
    return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } })
  },
}
