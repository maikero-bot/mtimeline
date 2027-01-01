# mtimeline

An interactive timeline of Marvel comics events and crossovers from 1982 to today. Years run sideways on a computer and down the page on a phone.

## Run it

```
npm install
npm run dev        # local site
npm test           # data and filter tests
npm run build      # static site in dist/
npm run deploy     # build, then publish to Cloudflare with wrangler
```

[UPDATING.md](UPDATING.md) has the steps of the monthly data update.

`npm run preview:file` also writes the whole site to one file, `preview/index.html`.

## The data

Everything on the timeline comes from `src/events.json`. To add or fix an event, edit that file, keep it sorted by start month, and run `npm test`. `src/types.ts` describes each field.

- **tier** is the size of the event: `company`, `line` or `minor`.
- **line** and **universe** decide the lane.
- **start** and **end** are cover months. **startBasis** and **endBasis** say how sure each one is, and the detail panel tells the reader when a month is worked out or estimated.

Left out on purpose: story arcs that stayed in one series, stand-alone limited series with no tie-ins (except those that carry a universe of their own, such as Marvel Zombies), and most crossovers with other publishers.

Most dates come from Wikipedia's [list of Marvel crossover events](https://en.wikipedia.org/wiki/Major_events_of_the_Marvel_Universe) and each event's own page. This is an unofficial fan project.

`src/issues.json` lists the issues connected to each event, with their part in it. The facts (series, number, role) come from the [Marvel Database wiki](https://marvel.fandom.com). Events it doesn't cover show only their main issues.

`src/covers.json` holds one cover address per event, from [Comic Vine](https://comicvine.gamespot.com). To fill it, run `node scripts/covers.mjs` with `COMIC_VINE_KEY` set. The key stays on your machine and is never part of the site. Comic Vine allows non-commercial use only and asks for a link back.
