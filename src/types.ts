/**
 * How sure a month is.
 * listed: a source prints it as the cover month.
 * derived: the on-sale month plus two, which is how far Marvel's cover dates run ahead.
 * list: as Wikipedia's crossover list gives it, without saying if it is a cover or an on-sale month.
 * estimate: the source gives only the year, or one end of the run.
 * year: the issues carry no month at all.
 */
export type DateBasis = 'listed' | 'derived' | 'list' | 'estimate' | 'year'
export type Tier = 'company' | 'line' | 'minor'
export type Line = 'company' | 'avengers' | 'x-men' | 'spider-man' | 'cosmic' | 'other'
export type Universe = 'main' | 'ultimate' | 'new-ultimate' | 'marvel-2099' | 'midnight' | 'mc2' | 'new-universe' | 'heroes-reborn' | 'zombies'

export interface MarvelEvent {
  id: string
  name: string
  tier: Tier
  universe: Universe
  line: Line
  start: string
  end: string
  startBasis: DateBasis
  endBasis: DateBasis
  /** Days the first and the last main issue go on sale, once known. They decide if an event is announced or in progress. */
  onSale?: [first: string, last?: string]
  format: string
  core: string[]
  writers: string[]
  artists: string[]
  characters: string[]
  leadsInto: string[]
  summary: string
  source: string
  note?: string
}
