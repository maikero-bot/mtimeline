import authors from './authors.html'
import boom from './boom.html'
import darkhorse from './darkhorse.html'
import dc from './dc.html'
import dynamite from './dynamite.html'
import home from './home.html'
import idw from './idw.html'
import image from './image.html'
import marvel from './marvel.html'
import storylines from './storylines.html'
import titan from './titan.html'
import vertigo from './vertigo.html'

const LISTS = { marvel, dc, image, idw, darkhorse, boom, dynamite, titan }
const PAGES = { '/': home, '/dc/vertigo/': vertigo, '/authors/': authors, '/storylines/': storylines, ...Object.fromEntries(Object.entries(LISTS).map(([key, page]) => [`/${key}/`, page])) }
// The files that scripts/comics/pack.py makes, kept in a database by scripts/comics/upload.py.
const DATA = new RegExp(`^/data/((?:${Object.keys(LISTS).join('|')})/.{1,80})\\.json$`)
const JSON_TYPE = { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff' }

async function data(path, db) {
  let key
  try {
    key = decodeURIComponent(path)
  } catch {
    return new Response('Not found', { status: 404 })
  }
  const row = await db.prepare('SELECT body FROM file WHERE key = ?').bind(key).first()
  if (!row) return new Response('null', { status: 404, headers: { ...JSON_TYPE, 'cache-control': 'public, max-age=300' } })
  return new Response(row.body, { headers: { ...JSON_TYPE, 'cache-control': 'public, max-age=86400' } })
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url)
    const file = DATA.exec(pathname)
    if (file) return data(file[1], env.COMICS)
    if (PAGES[`${pathname}/`]) return Response.redirect(`${origin}${pathname}/`, 301)
    const page = PAGES[pathname]
    if (!page) return new Response('Not found', { status: 404 })
    return new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff' } })
  },
}
