// Refreshes src/issues.json from the Marvel Database wiki, for recent and upcoming events only.
//
//   node scripts/issues.mjs                              every event that ended less than a year ago, or hasn't yet
//   node scripts/issues.mjs hulk-war-2027                one event, looked up under its known wiki page
//   node scripts/issues.mjs "hulk-war-2027=Hulk War"     one event, under the wiki page you name
//
// It prints the dates of each event's main issues, to compare with events.json, and adds the covers to
// look for to covers-wanted.json. A list that would lose many issues is not saved, since that
// usually means that the wiki page is being edited or was damaged.
import { readFileSync, writeFileSync } from 'node:fs'

// Fandom's terms of use (revised December 19, 2025) bar automated access without its written permission.
// Remove this only if the owner has that permission, or once the script reads another source.
console.error('Paused: the wiki does not allow automated access. See UPDATING.md.')
process.exit(1)

const at = (p) => new URL(p, import.meta.url)
const load = (p) => JSON.parse(readFileSync(at(p), 'utf8'))
const save = (p, data) => writeFileSync(at(p), `{\n${Object.entries(data).map(([k, v]) => `${JSON.stringify(k)}: ${spaced(v)}`).join(',\n')}\n}\n`)
/** One event to a line, spaced the way the files already are. */
const spaced = (v) =>
  Array.isArray(v) ? `[${v.map(spaced).join(', ')}]` : v && typeof v === 'object' ? `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${spaced(x)}`).join(', ')}}` : JSON.stringify(v)

const events = load('../src/events.json')
const issues = load('../src/issues.json')
const covers = load('../src/covers.json')
const wanted = load('covers-wanted.json')

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const month = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1
const label = (m) => `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`
const now = new Date().getFullYear() * 12 + new Date().getMonth()

async function api(params) {
  const body = new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', ...params })
  await new Promise((r) => setTimeout(r, 500))
  const res = await fetch('https://marvel.fandom.com/api.php', { method: 'POST', body, headers: { 'User-Agent': 'events-timeline/1.0' } })
  if (!res.ok) throw new Error(`The wiki answered ${res.status}`)
  const json = await res.json()
  if (json.error) throw new Error(`The wiki: ${json.error.info}`)
  return json
}
async function members(category) {
  const out = []
  for (let more = {}; more; ) {
    const r = await api({ list: 'categorymembers', cmtitle: `Category:${category}`, cmlimit: '500', ...more })
    out.push(...r.query.categorymembers.map((m) => m.title))
    more = r.continue
  }
  return out
}
/** Page text by the title that was asked for. Missing pages are left out. */
async function texts(titles) {
  const out = new Map()
  for (let k = 0; k < titles.length; k += 40) {
    const some = titles.slice(k, k + 40)
    const pages = new Map()
    const to = new Map()
    for (let more = {}; more; ) {
      const r = await api({ titles: some.join('|'), prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', ...more })
      for (const a of [...(r.query.normalized ?? []), ...(r.query.redirects ?? [])]) to.set(a.from, a.to)
      for (const p of r.query.pages) if (p.revisions) pages.set(p.title, p.revisions[0].slots.main.content)
      more = r.continue
    }
    for (const t of some) {
      const page = pages.get(to.get(to.get(t) ?? t) ?? to.get(t) ?? t)
      if (page) out.set(t, page)
    }
  }
  return out
}

const ISSUE = /^(.+) Vol (\d+) (\S+)$/
/** Reprints, guides and the like, which aren't part of the story. */
const SKIP = /\b(TPB|HC|Omnibus|Handbook|Sketchbook|Collection|Collected|True Believers|Facsimile|Script ?Book|Poster ?Book|Spotlight|Must Have|Director'?s Cut|Treasury|Magazine|Companion|Previews?|Digest|Masterworks|Complete|Infinite Comic|Files|Modern Era|Gallery|Milestone|Essential|Panini|Official Index|Screenplay|Saga|Checklist|Marvel Age|Wizard|Reading Chronology|Encyclopedia|Chronicles|Ashcan|Marvel Renown)\b/i
const norm = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/ - /g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().replace(/^the /, '')
const spread = (s) =>
  s.split(',').map((p) => p.trim()).filter(Boolean).flatMap((p) => {
    const m = p.match(/^(\d+)-(\d+)$/)
    return m ? Array.from({ length: +m[2] - +m[1] + 1 }, (_, i) => String(+m[1] + i)) : [p]
  })
function pack(list) {
  const out = []
  for (const n of list) {
    const last = out.at(-1)
    if (/^\d+$/.test(n) && last?.[1] === Number(n) - 1) last[1] = Number(n)
    else out.push([n, /^\d+$/.test(n) ? Number(n) : null])
  }
  return out.map(([a, b]) => (b === null || String(b) === a ? a : `${a}-${b}`)).join(', ')
}

function roleOf(heading) {
  if (/road to|prelude|prolog|lead|countdown|prior|before|build/i.test(heading)) return 'prelude'
  if (/after|epilog|fallout|conclusion|consequence|post/i.test(heading)) return 'after'
  if (/handbook|collect|trade|reference|sketch|recommend|see also|variant|guide|spotlight|magazine|reprint/i.test(heading)) return null
  return 'tie'
}
/** Issue pages linked in a piece of wikitext. "|to=5" makes one link stand for several issues. */
function links(text) {
  const out = []
  const plain = text.replace(/^[^|{[]*\.(jpg|png|jpeg|gif)\|/i, '')
  for (const [, , inner] of plain.matchAll(/\{\{(cl|cvd|sl|sld|cid)\|([^{}]+)\}\}/gi)) {
    const [page, ...rest] = inner.split('|')
    const to = rest.find((x) => /^\s*to\s*=/.test(x))?.split('=')[1].trim()
    out.push([page.trim().replace(/_/g, ' '), to])
  }
  for (const [, page] of plain.matchAll(/\[\[([^\]|#]+ Vol \d+ [^\]|#\s]+)(?:\||\]\])/g)) out.push([page.trim(), undefined])
  return out.flatMap(([page, to]) => {
    const m = page.match(ISSUE)
    if (!m) return []
    if (!/^\d+$/.test(to ?? '') || !/^\d+$/.test(m[3]) || +to < +m[3] || +to - +m[3] > 60) return [page]
    return Array.from({ length: +to - +m[3] + 1 }, (_, i) => `${m[1]} Vol ${m[2]} ${+m[3] + i}`)
  })
}
/** The part each issue plays, as far as the event's page says. The first one that is named wins. */
function roles(page) {
  const out = new Map()
  const add = (role, text) => links(text).forEach((t) => out.has(t) || out.set(t, role))
  const field = (name) => page.match(new RegExp(`\\n\\| *${name} *=([\\s\\S]*?)(?=\\n\\| *[A-Z]\\w* *=|\\n\\}\\}|$)`))?.[1] ?? ''
  for (const [, p] of page.matchAll(/\| *Part\d+ *= *([^\n|]+)/g)) if (ISSUE.test(p.trim())) out.set(p.trim(), 'core')
  for (const line of field('Prelude').split('\n')) add('prelude', line)
  for (const line of field('Aftermath').split('\n')) add('after', line)
  let role = 'tie'
  for (const line of field('TieIns').split('\n')) {
    const h = !/\{\{c/.test(line) && line.match(/^\s*(?:=+|;|'''+)\s*(.+?)\s*(?:=+|'''+|:)?\s*$/)
    if (h) role = roleOf(h[1])
    else if (role) add(role, line)
  }
  return out
}

const dated = new Map()
async function dates(titles) {
  const todo = [...new Set(titles)].filter((t) => !dated.has(t))
  const found = await texts(todo)
  for (const t of todo) {
    const w = found.get(t)
    const y = w?.match(/\| *Year *= *(\d{4})/)?.[1]
    const m = w?.match(/\| *Month *= *(\w+)/)?.[1]
    const n = m === undefined ? -1 : /^\d+$/.test(m) ? +m - 1 : MONTHS.indexOf(m.slice(0, 3).toLowerCase())
    const sale = w?.match(/\| *ReleaseDate *= *(\w+ \d+, \d{4})/)?.[1]
    dated.set(t, {
      exists: !!w,
      cover: y && n >= 0 ? +y * 12 + n : null,
      year: y ? +y : null,
      sale: sale ? new Date(`${sale} UTC`).toISOString().slice(0, 10) : null,
    })
  }
}

async function look(e, page) {
  const text = (await texts([page])).get(page)
  if (!text) return { why: `the wiki has no page "${page}"` }
  const said = roles(text)
  const all = [...new Set([...said.keys(), ...(await members(page))])].filter((t) => ISSUE.test(t) && !SKIP.test(t.match(ISSUE)[1]))
  await dates(all)
  const s = month(e.start)
  const t = month(e.end)
  const numbered = new Map()
  const plain = new Set()
  for (const c of e.core) {
    const [, series, n] = c.match(/^(.*?)(?: #(.+))?$/)
    if (n) numbered.set(norm(series), new Set(spread(n)))
    else plain.add(norm(series))
  }
  const parts = [...said.values()].includes('core')
  const items = []
  const far = []
  for (const full of all) {
    const [, series, vol, n] = full.match(ISSUE)
    const { exists, cover, sale } = dated.get(full)
    if (!exists) continue
    let role = said.get(full)
    if (role !== 'core' && (cover === null || cover > t + 30 || cover < s - 18)) { far.push(full); continue }
    if (numbered.get(norm(series))?.has(n) && (cover === null || (cover >= s - 4 && cover <= t + 4))) role = 'core'
    else if (role === undefined) role = plain.has(norm(series)) && !parts && cover >= s && cover <= t ? 'core' : cover < s - 1 ? 'prelude' : cover > t + 2 ? 'after' : 'tie'
    items.push({ role, series, vol, n, cover, sale })
  }
  // Main issues that the wiki has no page for yet stay on the list.
  const have = new Set(items.filter((i) => i.role === 'core').map((i) => `${norm(i.series)} ${i.n}`))
  for (const c of e.core) {
    const m = c.match(/^(.*?) #(.+)$/)
    for (const n of m ? spread(m[2]) : []) if (!have.has(`${norm(m[1])} ${n}`)) items.push({ role: 'core', series: m[1], vol: items.find((i) => norm(i.series) === norm(m[1]))?.vol ?? '1', n, cover: null, sale: null })
  }
  if (!items.length) return { why: 'the wiki lists no issues' }

  const vols = [...new Set(items.map((i) => `${i.series} Vol ${i.vol}`))]
  await dates(vols.map((v) => `${v} 1`))
  const names = new Map()
  for (const i of items) names.set(i.series, (names.get(i.series) ?? new Set()).add(i.vol))
  const order = (n) => [/^\d/.test(n) ? 1 : 0, parseFloat(n) || 0]
  const runs = []
  for (const role of ['prelude', 'core', 'tie', 'after']) {
    const groups = new Map()
    for (const i of items.filter((x) => x.role === role).sort((a, b) => (a.cover ?? 1e6) - (b.cover ?? 1e6))) {
      const k = `${i.series} Vol ${i.vol}`
      groups.set(k, [...(groups.get(k) ?? []), i])
    }
    for (const [k, list] of groups) {
      const { series, vol } = list[0]
      const nums = [...new Set(list.map((i) => i.n))].sort((a, b) => order(a)[0] - order(b)[0] || order(a)[1] - order(b)[1] || (a < b ? -1 : 1))
      const known = list.filter((i) => i.cover !== null).map((i) => i.cover)
      runs.push([role, names.get(series).size > 1 ? `${series} (volume ${vol})` : series, pack(nums), dated.get(`${k} 1`).year, known.length ? Math.floor(Math.min(...known) / 12) : null])
    }
  }
  const core = items.filter((i) => i.role === 'core')
  return { runs, core, items, far }
}

const count = (runs) => runs.reduce((n, r) => n + spread(r[2]).length, 0)
const args = process.argv.slice(2).map((a) => a.split(/=(.*)/s).slice(0, 2))
const todo = args.length
  ? args.map(([id, page]) => [events.find((e) => e.id === id) ?? id, page ?? issues[id]?.page])
  : events.filter((e) => month(e.end) > now - 12).map((e) => [e, issues[e.id]?.page])
let failed = false
for (const [e, page] of todo) {
  if (typeof e === 'string') { console.log(`${e}: not in events.json`); failed = true; continue }
  if (!page) { console.log(`${e.id}: no wiki page known. Name one with "${e.id}=Page title".`); continue }
  let r
  try {
    r = await look(e, page)
  } catch (err) {
    console.log(`${e.id}: not checked. ${err.message}`)
    failed = true
    continue
  }
  if (r.why) { console.log(`${e.id}: left as it is, because ${r.why}.`); continue }
  const before = issues[e.id] ? count(issues[e.id].runs) : 0
  const after = count(r.runs)
  if (after < before * 0.8) { console.log(`${e.id}: NOT SAVED. The list would shrink from ${before} to ${after} issues. Look at the wiki page "${page}".`); failed = true; continue }
  const was = JSON.stringify(issues[e.id])
  issues[e.id] = { page, runs: r.runs }
  console.log(`${e.id}: ${was === JSON.stringify(issues[e.id]) ? `no change, ${after} issues` : `${before} to ${after} issues, changed`}`)
  const c = r.core.filter((i) => i.cover !== null).sort((a, b) => a.cover - b.cover)
  const sale = r.core.map((i) => i.sale).filter(Boolean).sort()
  if (c.length) console.log(`  main issues: cover ${label(c[0].cover)} to ${label(c.at(-1).cover)}, on sale ${sale[0] ?? '?'} to ${sale.at(-1) ?? '?'}, ${r.core.length - c.length} without a date yet. events.json says ${e.start} to ${e.end}, on sale ${e.onSale?.join(' to ') ?? 'not given'}.`)
  if (r.far.length) console.log(`  left out, with no date near the event: ${r.far.slice(0, 8).join('; ')}`)

  if (!covers[e.id]) {
    const close = (s) => (norm(e.name).includes(norm(s)) || norm(s).includes(norm(e.name)) ? 0 : 1)
    const list = []
    for (const i of r.items.filter((x) => x.role === 'core' || x.role === 'tie').sort((a, b) => (a.role === 'core' ? 0 : 1) - (b.role === 'core' ? 0 : 1) || close(a.series) - close(b.series) || (a.cover ?? 1e6) - (b.cover ?? 1e6) || parseFloat(a.n) - parseFloat(b.n)))
      if (i.cover !== null && !list.some((w) => w[0] === i.series)) list.push([i.series, i.n, label(i.cover)])
    if (list.length) wanted[e.id] = list.slice(0, 3)
  }
}
const inOrder = (data) => Object.fromEntries(events.filter((e) => data[e.id]).map((e) => [e.id, data[e.id]]))
save('../src/issues.json', inOrder(issues))
save('covers-wanted.json', inOrder(wanted))
if (failed) process.exitCode = 1
