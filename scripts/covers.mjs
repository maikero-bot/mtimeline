// Finds one cover per event on Comic Vine and writes src/covers.json.
//
//   COMIC_VINE_KEY=... node scripts/covers.mjs [event-id ...]
//
// The key is read from the environment and never printed or saved. Found covers are kept, so the
// script can be stopped and run again. Comic Vine allows 200 requests per resource an hour.
import { readFileSync, writeFileSync } from 'node:fs'

const key = process.env.COMIC_VINE_KEY
if (!key) {
  console.error('Set COMIC_VINE_KEY first.')
  process.exit(1)
}
const OUT = new URL('../src/covers.json', import.meta.url)
const wanted = JSON.parse(readFileSync(new URL('./covers-wanted.json', import.meta.url), 'utf8'))
const covers = JSON.parse(readFileSync(OUT, 'utf8'))
const only = process.argv.slice(2)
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
  return body.results
}

const seen = new Map()
async function volumes(series) {
  if (!seen.has(series)) {
    // A filter splits on commas, colons and bars, so search by the longest plain part of the name.
    const plain = series.split(/[,:|]/).map((s) => s.trim().replace(/^The /, '')).sort((a, b) => b.length - a.length)[0]
    seen.set(series, await get('volumes', { filter: `name:${plain}`, sort: 'date_added:asc', field_list: 'id,name,start_year,publisher' }))
  }
  return seen.get(series).filter((v) => norm(v.name) === norm(series) && /marvel|epic|icon/i.test(v.publisher?.name ?? ''))
}

async function find([series, number, ym]) {
  const year = Number(ym.slice(0, 4))
  const ids = (await volumes(series)).filter((v) => !(Number(v.start_year) > year + 1)).map((v) => v.id)
  if (!ids.length) return null
  const list = await get('issues', { filter: `volume:${ids.slice(0, 20).join('|')},issue_number:${number}`, field_list: 'image,issue_number,cover_date,site_detail_url,volume' })
  const far = (i) => (i.cover_date ? Math.abs(month(i.cover_date) - month(ym)) : 99)
  const best = list.filter((i) => i.issue_number === number && i.image?.medium_url && far(i) <= 3).sort((a, b) => far(a) - far(b))[0]
  return best && { issue: `${series} #${number}`, image: best.image.medium_url, page: best.site_detail_url }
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
