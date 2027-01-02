# mtimeline

Interactive timelines of Marvel and DC comics events and crossovers from 1982 to today, and of every comic that Marvel, DC, Image, IDW, Dark Horse, BOOM!, Dynamite and Titan have published. Years run sideways on a computer and down the page on a phone. The front page, "All", is one search box for everything. Marvel is at `/marvel/`, DC at `/dc/`, Image at `/image/`, the others at `/idw/`, `/darkhorse/`, `/boom/`, `/dynamite/` and `/titan/` (comics only, no events), and a switch in the header goes from one to the other. Old links such as `/#titles` lead to the Marvel page. `/dc/vertigo/` breaks out every title published under DC's Vertigo imprint. `/storylines/` has acclaimed runs in reading order, and a maker for your own.

## Run it

```
npm install
npm run dev        # the Marvel page, locally
npm run dev:home   # the front page
npm run dev:dc     # the DC page, locally
npm run dev:vertigo
npm run dev:image  # or any other page: npx vite --mode idw
npm run dev:storylines
npm run dev:authors
npm test           # data and filter tests
npm run build      # static site in dist/
npm run deploy     # scripts/deploy.sh: builds the latest main and puts it live (needs CLOUDFLARE_API_TOKEN)
```

[UPDATING.md](UPDATING.md) has the steps of the monthly data update.

`npm run preview:file` also writes each page to one file, such as `preview/dc/index.html`.

## One design

The pages are built from the same components. What differs is in the `site.ts` of `src/marvel`, `src/dc`, `src/vertigo` and `src/lists` (every publisher without events): names, wording, lanes, marks, universes, sources and data. The build picks one of them through the `site` import (see `vite.config.ts`). To change the design, change the shared code, and every page follows.

The front page is in `src/home/`. It searches the events of both publishers, the Vertigo titles, and the comics of every publisher that `src/pages.ts` marks with `all`. That list is also the switch in the header.

## Colors

The default is black, white and red, and follows the device. The other themes are in `src/themes.ts`, and a test checks that their text can be read. New parts of a page should use only the color variables at the top of `src/app.css`. A reader app that shows the site can choose the theme through `window.comicReader.getTheme()`, and the site's own list is then hidden.

## The Marvel data

Everything on the timeline comes from `src/events.json`. To add or fix an event, edit that file, keep it sorted by start month, and run `npm test`. `src/types.ts` describes each field.

- **tier** is the size of the event: `company`, `line` or `minor`.
- **line** and **universe** decide the lane.
- **start** and **end** are cover months. **startBasis** and **endBasis** say how sure each one is, and the detail panel tells the reader when a month is worked out or estimated.

Left out on purpose: story arcs that stayed in one series, stand-alone limited series with no tie-ins (except those that carry a universe of their own, such as Marvel Zombies), and most crossovers with other publishers.

Most dates come from Wikipedia's [list of Marvel crossover events](https://en.wikipedia.org/wiki/Major_events_of_the_Marvel_Universe) and each event's own page. This is an unofficial fan project.

`src/issues.json` lists the issues connected to each event, with their part in it. The facts (series, number, role) come from the [Marvel Database wiki](https://marvel.fandom.com). Events it doesn't cover show only their main issues.

`src/covers.json` holds one cover address per event, from [Comic Vine](https://comicvine.gamespot.com). To fill it, run `node scripts/covers.mjs` with `COMIC_VINE_KEY` set. The key stays on your machine and is never part of the site. Comic Vine allows non-commercial use only and asks for a link back.

`node scripts/title-covers.mjs` finds the first issue's cover for every Vertigo, Marvel, DC and Image title. It writes `src/vertigo/covers.json` and `scripts/comics/covers/`, and its first lines say how to run it. Comic Vine comes first, and Metron fills the gaps. `pack.py` puts the Marvel, DC and Image ones next to the comics, and a title's page shows its cover. Metron holds no license for the cover images it shows.

## The DC data

`src/dc/` holds the same files for DC: `events.json`, `issues.json` and `covers.json`. The fields mean the same.

- The list of events comes from Wikipedia's [history of DC crossover events](https://en.wikipedia.org/wiki/Publication_history_of_DC_Comics_crossover_events), Comic Vine's story arcs and the [DC Database wiki](https://dc.fandom.com).
- Cover months, writers, artists and connected issues come from the DC Database wiki's issue pages. Credits name up to four writers and artists of the main issues. The summaries are our own.
- Where the wiki doesn't say which issues are the main ones, the series that carries the event's name counts as the main one.

Left out on purpose: the yearly JLA and JSA team-ups before 1982, relaunches that were a new direction rather than a story (The New 52, Rebirth), crossovers with other publishers, and story arcs in one series, except for a few that Wikipedia lists among the crossovers.

## The Vertigo data

`src/vertigo/titles.json` has one entry per title, with the fields of an event. Lanes are formats (`line`) and the filter also has families of titles (`universe`).

- The list of titles, issue ranges and dates come from Wikipedia's [list of Vertigo publications](https://en.wikipedia.org/wiki/List_of_Vertigo_Comics_publications), compared with the [DC Database wiki](https://dc.fandom.com). A date is `listed` when the wiki's cover month agrees and `list` when only Wikipedia gives it. Where the two are more than a month apart, the title's note says so.
- Writers and artists are the four with the most issues, from the wiki's issue pages, or from Wikipedia where the wiki has none. A few samplers name nobody.
- Some titles (previews and special editions above all), the dates of most graphic novels and some credits come from the [Grand Comics Database](https://www.comics.org/), April 2026 data, used and adapted under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The page says so too.
- Series that began elsewhere and moved to Vertigo, such as The Sandman, count from their first issue under the name.
- Announced titles without a date have the basis `none`. They sit in the middle of 2027 only so that they can be found.

Left out on purpose: collected editions, softcover, deluxe or omnibus reissues of Vertigo's own books, and The Sandman Universe titles published by DC Black Label.

## Iconic Storylines

`src/storylines/` is the page of acclaimed runs. Each is a list of chapters, and each chapter a list of issues in reading order, across any number of series. `#<id>` shows a storyline as a timeline, `#<id>-list` as a list.

- To add or change one, edit `scripts/storylines.json` and run `python3 scripts/storylines.py comics.sqlite` (the file that `extract.py` makes). It writes `src/storylines/stories.json` and stops when an issue doesn't exist. Issue facts come from the [Grand Comics Database](https://www.comics.org/), and the order of series that ran side by side is the order they went on sale.
- The runs with a `rank` were picked from [CBR's 2024 reader poll](https://www.cbr.com/2024-top-comic-books-runs-of-all-time-the-master-list/), which gives each its rank. The others were asked for. The summaries are our own. Issues by other writers in the middle of a run are left out.
- Covers: `node scripts/covers.mjs --storylines`, with the wanted issues in `scripts/covers-wanted-storylines.json`.
- Storylines that a reader makes are kept in their browser only (`localStorage`, key `timeline-storylines`). Share turns one into a link that holds all of it, and nothing is sent to a server. `#add-<publisher>-<series>[-<issue>]` puts a comic into one, which is what "Add to a storyline" on the other pages does.

## Every comic

"Marvel", "DC", "Image" and the names under "More publishers" in the header are the lists of every comic. The first two live on the same pages as the events (`src/comics/`), at `#titles` (a bar per title), `#az` (every title from A to Z, with each run and its years), `#all` (every month in a row), and `#date` (everything from one year, or one month of it). `#date-1991`, `#date-1991-04`, `#all-1991-04`, `#title-<id>`, `#character-<id>` and `#creator-<id>` open one thing.

Authors have a page of their own at `/authors/` (`src/authors/`), for all publishers at once: everyone who wrote a comic, `#author-<id>` for one person's timeline with a section per publisher, and `#author-<id>-list` for the same by title. Every author link and search result leads there, and so do the older addresses on the publishers' pages. People who never wrote, such as artists, have a page there with all their work. A comic by two publishers is in both sections and counts once.

The data comes from the [Grand Comics Database™](https://www.comics.org/) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Both must stay named and linked on the page. The packed files are too big for this repository, so they are made by three scripts and kept in a Cloudflare D1 database, which the Worker hands out under `/data/`:

```
python3 scripts/comics/extract.py <database dump> comics.sqlite <date of the dump>
python3 scripts/comics/metron.py comics.sqlite metron-issues.json   # comics newer than the dump
python3 scripts/comics/pack.py comics.sqlite data/out     # npm run dev reads this folder too
python3 scripts/comics/upload.py data/out                 # sends only what changed
```

- Comics newer than the dump come from [Metron](https://metron.cloud), which is also under CC BY-SA 4.0 and must be named and linked. `metron.py` matches its series, characters and creators to the older ones. It learns from comics that both have, and otherwise goes by name: a bare name is the best known character who has it. About nine in ten names match correctly by name alone.
- US editions in English, and British ones for Titan, which is a British publisher. Collected editions, books other than graphic novels, and variant covers are left out.
- Image counts everything it published, whichever studio made it. Studios and partners with a name of their own, such as Top Cow, Skybound and Shadowline, are imprints when that name is on at least half of a series. A few specials that Top Cow, WildStorm, Homage and Extreme put out under their own names in those years are in too. The database has no such mark for WildStorm's or Extreme's ordinary series, so those have no imprint. What they published after leaving Image is not here, except WildStorm's with DC.
- Image's records often don't say whether a book is a collected edition, so `extract.py` has two short lists of books sorted by hand. About 600 Image comics have no date in the source. They sit, without a month, in the year of the issue before or after them in their series.
- The publishers after Image also have books that were the first edition in English, such as manga volumes. `old_books()` in `extract.py` tells them from collected editions: by the reprints that the database marks, or else by the title. It can be wrong either way for books that the database says little about. Archaia's and Top Shelf's books from before BOOM! and IDW bought them are not here. Titan's include its British magazines with reprints of The Simpsons, Star Wars and DC comics.
- Comics without a date sit in the year of their neighbours for these publishers too.
- To add a publisher: `COMPANY`, `TOO` and `LINES` in `extract.py`, `COMPANIES` in `pack.py`, `src/pages.ts`, `src/lists/site.ts`, `scripts/pages.mjs`, `scripts/worker/worker.js`, a folder with its `index.html`, and the tests in `package.json`. Upload its data before the deploy.
- A comic sits in its cover month, or only in its year when that is all the source has.
- An appearance is a story that lists the character. Covers and reprints don't count. About a fifth of the comics have no character list.
- An author is anyone credited as writer of a story. A story that the source links to an earlier comic on these lists is a reprint, and the author pages leave it out unless asked. Other creator pages include reprints.
- Characters that share a name stay apart. Where the source gives a bare name such as "Batman", it goes to the character who has at least 95% of the identified uses of it in the three years either side, and the page says how many were placed that way. Otherwise it counts for nobody in particular.
