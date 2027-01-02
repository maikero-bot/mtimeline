// Finds one cover per event on Comic Vine and writes src/covers.json, src/dc/covers.json with --dc, or
// src/storylines/covers.json with --storylines.
//
//   COMIC_VINE_KEY=... node scripts/covers.mjs [--dc | --storylines] [event-id ...]
//
// The key is read from the environment and never printed or saved. Found covers are kept, so the
// script can be stopped and run again. Comic Vine allows 200 requests per resource an hour.
import { readFileSync, writeFileSync } from 'node:fs'

const key = process.env.COMIC_VINE_KEY
if (!key) {
  console.error('Set COMIC_VINE_KEY first.')
  process.exit(1)
}
const dc = process.argv.includes('--dc')
const lines = process.argv.includes('--storylines')
const OUT = new URL(lines ? '../src/storylines/covers.json' : dc ? '../src/dc/covers.json' : '../src/covers.json', import.meta.url)
const wanted = JSON.parse(readFileSync(new URL(lines ? './covers-wanted-storylines.json' : dc ? './covers-wanted-dc.json' : './covers-wanted.json', import.meta.url), 'utf8'))
const covers = JSON.parse(readFileSync(OUT, 'utf8'))
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const norm = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^the /, '')
const month = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7))

class Limit extends Error {}

async function get(resource, params) {
  const url = new URL(`https://comicvine.gamespot.com/api/${resource}/`)
  url.search = new URLSearchParams({ api_key: key, format: 'json', limit: '100', ...params }).toString()
  await sleep(1100)
  const res = await fetch(url, { headers: { 'User-Agent': 'events-timeline-covers/1.0' } }).catch(() => {
    // The original error can hold the address, and with it the key.
    throw new Error(`No answer from Comic Vine (${resource})`)
  })
  if (res.status === 420 || res.status === 429) throw new Limit()
  if (!res.ok) throw new Error(`Comic Vine answered ${res.status} (${resource})`)
  const body = await res.json()
  if (body.status_code === 107) throw new Limit()
  if (body.status_code !== 1) throw new Error(`Comic Vine: ${body.error} (${resource})`)
  return body
}

// Names that Comic Vine spells differently.
const ALIAS = {
  'Marvel Zombies vs. The Army of Darkness': 'Marvel Zombies/Army of Darkness',
  'Invasion!': 'Invasion',
  'JSA Returns: Adventure Comics': 'Adventure Comics',
  'Final Crisis: Legion of 3 Worlds': 'Final Crisis: Legion of Three Worlds',
  'Timestorm 2009-2099': 'Timestorm 2009/2099',
}

/** What Comic Vine shows for an issue with no cover. */
const BLANK = /6373148-blank\.png$/

const searches = new Map()
async function search(name) {
  if (!searches.has(name)) {
    // Common names such as Spider-Man match over a thousand volumes, 100 to a page.
    const all = []
    for (let page = 0; page < 20; page++) {
      const body = await get('volumes', { filter: `name:${name}`, sort: 'date_added:asc', offset: String(page * 100), field_list: 'id,name,start_year,publisher' })
      all.push(...body.results)
      if (!body.results.length || all.length >= body.number_of_total_results) break
    }
    searches.set(name, all)
  }
  return searches.get(name)
}

async function volumes(series) {
  // A filter splits on commas, colons and bars, so search by the longest plain part of the name.
  const parts = series.split(/[,:|]/).map((s) => s.trim()).sort((a, b) => b.length - a.length)
  const bare = parts[0].replace(/^The /, '')
  const same = (list) => list.filter((v) => norm(v.name) === norm(series) && (lines ? /marvel|dc comics|vertigo/i : dc ? /dc comics|vertigo|wildstorm|milestone|impact|black label/i : /marvel|epic|icon/i).test(v.publisher?.name ?? ''))
  const found = same(await search(bare.length < 5 ? parts[0] : bare))
  // Comic Vine may put the colon elsewhere, so try the other part too.
  return found.length || parts.length < 2 ? found : same(await search(parts[1]))
}

async function find([name, number, ym]) {
  const series = ALIAS[name] ?? name
  const year = Number(ym.slice(0, 4))
  const ids = (await volumes(series))
    .filter((v) => !(Number(v.start_year) > year + 1))
    .sort((a, b) => Number(b.start_year) - Number(a.start_year))
    .map((v) => v.id)
  if (!ids.length) return null
  // "5 (printed as #4)" and "22.NOW" can be listed under either number.
  const numbers = [...new Set([number, number.match(/printed as #(\S+?)\)/)?.[1], number.match(/^\d+/)?.[0]].filter(Boolean))]
  const far = (i) => (i.cover_date ? Math.abs(month(i.cover_date) - month(ym)) : 99)
  // Annuals are often dated only by year, which the wanted list stores as January.
  const near = (i) => far(i) <= (number === '1' ? 5 : 3) || (/Annual/.test(series) && ym.endsWith('-01') && i.cover_date?.startsWith(ym.slice(0, 4)))
  for (const n of numbers) {
    const { results } = await get('issues', { filter: `volume:${ids.slice(0, 60).join('|')},issue_number:${n}`, field_list: 'image,issue_number,cover_date,site_detail_url,volume' })
    const best = results.filter((i) => i.issue_number === n && i.image?.medium_url && !BLANK.test(i.image.medium_url) && near(i)).sort((a, b) => far(a) - far(b))[0]
    if (best) return { issue: `${name} #${n}`, image: best.image.medium_url, page: best.site_detail_url }
  }
  return null
}

const missed = []
let stopped = false
for (const [id, options] of Object.entries(wanted)) {
  if (only.length ? !only.includes(id) : covers[id]) continue
  try {
    let hit = null
    for (const o of options) if ((hit = await find(o))) break
    if (hit) {
      covers[id] = hit
      const sorted = Object.fromEntries(Object.keys(wanted).filter((k) => covers[k]).map((k) => [k, covers[k]]))
      writeFileSync(OUT, `{\n${Object.entries(sorted).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`)
      console.log(`${id}: ${hit.issue}`)
    } else missed.push(id)
  } catch (err) {
    if (err instanceof Limit) {
      stopped = true
      break
    }
    console.error(`${id}: ${err.message}`)
    missed.push(id)
  }
}
console.log(`\n${Object.keys(covers).length} of ${Object.keys(wanted).length} covers.`)
if (missed.length) console.log(`No match: ${missed.join(', ')}`)
if (stopped) console.log('Reached the hourly limit. Run it again in an hour to carry on.')
