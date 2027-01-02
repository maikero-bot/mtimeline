# Monthly update

How to bring the timeline up to date with new events, newly connected issues and missing covers. It is written so that someone who has never seen this project can follow it. The owner has agreed to data updates going live without asking. Changes to design or features are not part of this and need their own go-ahead.

You need `COMIC_VINE_KEY` in the environment, and access to this repository, marvel.fandom.com, comicvine.gamespot.com and Cloudflare. Never print the key or write it to a file. Behind a proxy, put `NODE_USE_ENV_PROXY=1` before the `node` commands.

## Paused: the Marvel and DC Database wikis

Don't send automated requests to marvel.fandom.com or dc.fandom.com, through a script, the API or a page fetch. Fandom's [terms of use](https://www.fandom.com/terms-of-use) bar that without its written permission. Until there is another source for connected issues, skip every step below that uses a wiki or `scripts/issues.mjs`, and leave the issue lists that are already here as they are.

## Steps

1. Start from the latest `main` in a clean copy, on a new branch such as `update-2027-02`. Run `npm ci`.
2. **Look for new events.** Check at least two of these, and read what they say rather than relying on memory:
   - the newest pages in the wiki's [Events category](https://marvel.fandom.com/wiki/Category:Events), sorted by date through its API (`list=categorymembers`, `cmsort=timestamp`, `cmdir=desc`)
   - Wikipedia's [list of events](https://en.wikipedia.org/wiki/Major_events_of_the_Marvel_Universe)
   - Marvel's latest monthly solicitations, and news of announced events
3. **Add them to `src/events.json`**, sorted by start month. See "What belongs" and "How to fill it in" below. If there is a wiki page, load its issues with `node scripts/issues.mjs "event-id=Wiki page title"`. If there isn't one, add a line for its cover to `scripts/covers-wanted.json` by hand: series, issue number, cover month.
4. **Recheck announced and running events:** `node scripts/issues.mjs`. It refreshes the issue lists of every event that ended less than a year ago or hasn't ended, and prints the dates it found next to ours. Correct `start`, `end`, `onSale`, `core`, writers and artists where a source now says more. An event that was cancelled before its first issue stays, with a `note` that says so.
5. **Fetch missing covers:** `node scripts/covers.mjs`. Covers for unreleased issues often don't exist yet. Look at each new cover to see that it is the right comic. If it reaches the hourly limit, carry on without the rest. The next run picks them up.
6. **Check:** `node scripts/check-update.mjs`, then `npm test` and `npm run build`. If the check says STOP, find out why. Undo that part, or correct it. Use `--allow event-id` only for a correction to an older event that you confirmed in a source. Never loosen the check to get an update through.
7. If nothing changed, stop here and say so.
8. Commit, open a pull request that lists what changed, and merge it once the checks pass. Then, on the latest `main`, run `scripts/deploy.sh`.
9. Report in a few lines: new events, events that changed state or dates, issues and covers added, and anything you left out or weren't sure of.

If a source is down or looks wrong, leave what depends on it as it is, and say so in the report.

## What belongs

Company-wide events, crossovers within a line, and small crossovers of two or more series, or of linked one-shots. Left out: story arcs in one series, stand-alone limited series with no tie-ins, and crossovers with other companies' characters, such as Star Wars, Godzilla or DC.

## How to fill it in

- Use only facts that a source states. Leave a list empty rather than guess. Write the summary in your own words, in one or two sentences and under 320 characters.
- `start` and `end` are cover months. The wiki gives them for each issue (`listed`). If only an on-sale date is known, add two months (`derived`). If the end hasn't been given, use your best reading and mark `endBasis` as `estimate`.
- `onSale` holds the days that the first and last main issues go on sale. Leave the last one out until it is known.
- The **Announced** and **In progress** marks aren't stored. The page works them out from `onSale`, or from the cover months less two, each time it is opened. So they change by themselves between updates.
- `source` is the page you used, from one of the sites listed in `scripts/check-update.mjs`.

## DC

The DC page isn't part of the automatic monthly update. When the owner asks for a DC update, follow the same steps with these differences:

- The files are in `src/dc/`, and the covers to look for are in `scripts/covers-wanted-dc.json`.
- Look for new events on the [DC Database wiki](https://dc.fandom.com) and in Wikipedia's [history of DC crossover events](https://en.wikipedia.org/wiki/Publication_history_of_DC_Comics_crossover_events).
- `scripts/issues.mjs` only knows the Marvel wiki, so fill in DC issues by hand from the event's wiki page.
- Fetch covers with `node scripts/covers.mjs --dc`. It shares the hourly limit with Marvel's covers.

## Every comic: weekly

New comics of every publisher on the site come from [Metron](https://metron.cloud) every week, and go live by themselves. The owner agreed to that on January 1, 2027. Metron's data is under CC BY-SA 4.0. Its cover images aren't.

1. Get `metron-issues.json`. A weekly workflow outside this repository makes it, because the Metron key is kept there. Check that its `updated` day is this week.
2. Start from the output of `extract.py` for the newest copy of the Grand Comics Database, which holds every publisher. The owner's project keeps it as `all-comics/comics-eight-publishers-2026-04-15.sqlite.gz`. An older file lacks five of them. Use a fresh copy each time, as `metron.py` changes the file.
3. Run `python3 scripts/comics/metron.py comics.sqlite metron-issues.json`. Look at what it prints:
   - **names alone** should have at least ten right for each wrong.
   - **new comics** should be higher than last week's by roughly 20 to 40.
4. `python3 scripts/comics/pack.py comics.sqlite data/out`.
5. Find covers for the new titles: `NODE_USE_ENV_PROXY=1 node scripts/title-covers.mjs data/out <cache folder> 190 metron-issues.json`. The owner's project keeps the cache as `title-covers/cache`. It needs `COMIC_VINE_KEY` for Comic Vine's covers, and without it only adds Metron's. Covers that are already there stay. Each publisher's count should be the same as before or a little higher. If Comic Vine refuses, go on with what there is: the next week's run picks up the rest. Look at a few of the new covers, and commit `scripts/comics/covers/`.
6. Run `pack.py` again, so that it takes in the new covers, then `python3 scripts/comics/upload.py data/out`. The upload is live at once, without a deploy.
7. If a count fell or looks wrong, don't upload. Say so in the report.

A newer copy of the Grand Comics Database replaces Metron for the months it covers. It comes from <https://www.comics.org/download/> with a free account, or from the Library of Congress without one, though later. Run `extract.py` on it, then the steps above.

## Adding another timeline

`scripts/check-update.mjs` has a `TIMELINES` list. Add an entry with the new timeline's files and sources, and it gets the same checks.
