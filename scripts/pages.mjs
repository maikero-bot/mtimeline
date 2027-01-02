// Every page of the site: the mode it is built with, and its HTML file. The home page comes first, as its build clears dist.
export const PAGES = {
  home: 'index.html',
  marvel: 'marvel/index.html',
  dc: 'dc/index.html',
  vertigo: 'dc/vertigo/index.html',
  storylines: 'storylines/index.html',
  authors: 'authors/index.html',
}
/** Publishers with every comic and no events. They share src/lists/site.ts. */
export const LISTS = ['image', 'idw', 'darkhorse', 'boom', 'dynamite', 'titan']
for (const key of LISTS) PAGES[key] = `${key}/index.html`
