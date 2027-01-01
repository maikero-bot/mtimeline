# mtimeline

Interactive timelines of Marvel and DC comics events and crossovers from 1982 to today. Years run sideways on a computer and down the page on a phone. Marvel is the front page, DC is at `/dc/`, and a switch in the header goes from one to the other.

## Run it

```
npm install
npm run dev        # the Marvel page, locally
npm run dev:dc     # the DC page, locally
npm test           # data and filter tests
npm run build      # static site in dist/
npm run deploy     # build, then publish to Cloudflare with wrangler
```

[UPDATING.md](UPDATING.md) has the steps of the monthly data update.

`npm run preview:file` also writes each page to one file, `preview/index.html` and `preview/dc/index.html`.

## Two pages, one design

Both pages are built from the same components. What differs is in `src/marvel/site.ts` and `src/dc/site.ts`: names, lanes, marks, universes, sources and data. The build picks one of them through the `site` import (see `vite.config.ts`). To change the design, change the shared code, and both pages follow.

## The Marvel data

Everything on the timeline comes from `src/events.json`. To add or fix an event, edit that file, keep it sorted by start month, and run `npm test`. `src/types.ts` describes each field.

- **tier** is the size of the event: `company`, `line` or `minor`.
- **line** and **universe** decide the lane.
- **start** and **end** are cover months. **startBasis** and **endBasis** say how sure each one is, and the detail panel tells the reader when a month is worked out or estimated.

Left out on purpose: story arcs that stayed in one series, stand-alone limited series with no tie-ins (except those that carry a universe of their own, such as Marvel Zombies), and most crossovers with other publishers.

Most dates come from Wikipedia's [list of Marvel crossover events](https://en.wikipedia.org/wiki/Major_events_of_the_Marvel_Universe) and each event's own page. This is an unofficial fan project.

`src/issues.json` lists the issues connected to each event, with their part in it. The facts (series, number, role) come from the [Marvel Database wiki](https://marvel.fandom.com). Events it doesn't cover show only their main issues.

`src/covers.json` holds one cover address per event, from [Comic Vine](https://comicvine.gamespot.com). To fill it, run `node scripts/covers.mjs` with `COMIC_VINE_KEY` set. The key stays on your machine and is never part of the site. Comic Vine allows non-commercial use only and asks for a link back.

## The DC data

`src/dc/` holds the same files for DC: `events.json`, `issues.json` and `covers.json`. The fields mean the same.

- The list of events comes from Wikipedia's [history of DC crossover events](https://en.wikipedia.org/wiki/Publication_history_of_DC_Comics_crossover_events), Comic Vine's story arcs and the [DC Database wiki](https://dc.fandom.com).
- Cover months, writers, artists and connected issues come from the DC Database wiki's issue pages. Credits name up to four writers and artists of the main issues. The summaries are our own.
- Where the wiki doesn't say which issues are the main ones, the series that carries the event's name counts as the main one.

Left out on purpose: the yearly JLA and JSA team-ups before 1982, relaunches that were a new direction rather than a story (The New 52, Rebirth), crossovers with other publishers, and story arcs in one series, except for a few that Wikipedia lists among the crossovers.
