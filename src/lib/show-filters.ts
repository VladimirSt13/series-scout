import type { Show } from '@/lib/tvmaze'

export type ShowFilters = {
  /** A show matches when it has at least one of these genres (OR). */
  genres: string[]
  status: string | null
  language: string | null
  /** Premiere year range; both ends are inclusive, `null` means open. */
  yearFrom: number | null
  yearTo: number | null
}

export const DEFAULT_FILTERS: ShowFilters = {
  genres: [],
  status: null,
  language: null,
  yearFrom: null,
  yearTo: null,
}

export const SORT_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'rating-desc', label: 'Rating: High to Low' },
  { value: 'rating-asc', label: 'Rating: Low to High' },
  { value: 'name-asc', label: 'Name: A–Z' },
  { value: 'name-desc', label: 'Name: Z–A' },
  { value: 'premiered-desc', label: 'Premiered: Newest' },
  { value: 'premiered-asc', label: 'Premiered: Oldest' },
] as const

export type SortKey = (typeof SORT_OPTIONS)[number]['value']

export const DEFAULT_SORT: SortKey = 'default'

export function isSortKey(value: string): value is SortKey {
  return SORT_OPTIONS.some((option) => option.value === value)
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** The premiere year, or `null` when `premiered` is missing or invalid. */
export function premieredYear(show: Show): number | null {
  return show.premiered && ISO_DATE.test(show.premiered)
    ? Number(show.premiered.slice(0, 4))
    : null
}

function inYearRange(show: Show, from: number | null, to: number | null) {
  if (from === null && to === null) return true
  const year = premieredYear(show)
  if (year === null) return false
  return (from === null || year >= from) && (to === null || year <= to)
}

export function filterShows(shows: Show[], filters: ShowFilters): Show[] {
  const { genres, status, language, yearFrom, yearTo } = filters
  return shows.filter(
    (show) =>
      (genres.length === 0 ||
        (show.genres ?? []).some((genre) => genres.includes(genre))) &&
      (status === null || show.status === status) &&
      (language === null || show.language === language) &&
      inYearRange(show, yearFrom, yearTo),
  )
}

function sortValue(show: Show, sort: SortKey): string | number | null {
  if (sort.startsWith('rating')) {
    const rating = show.rating?.average
    return typeof rating === 'number' && Number.isFinite(rating) ? rating : null
  }
  if (sort.startsWith('premiered')) {
    // ISO dates compare correctly as strings.
    return premieredYear(show) === null ? null : show.premiered
  }
  const name = show.name?.trim()
  return name ? name : null
}

const collator = new Intl.Collator('en', {
  sensitivity: 'base',
  numeric: true,
})

/** Case- and accent-insensitive order for names and filter options. */
export const compareText = collator.compare

/**
 * Returns a new sorted array. Shows without a value go to the end in both
 * directions. Equal values keep the API order (the sort is stable).
 */
export function sortShows(shows: Show[], sort: SortKey): Show[] {
  if (sort === 'default') return shows
  const direction = sort.endsWith('-desc') ? -1 : 1
  const keyed = shows.map((show) => ({ show, value: sortValue(show, sort) }))
  keyed.sort((a, b) => {
    if (a.value === null || b.value === null) {
      if (a.value === b.value) return 0
      return a.value === null ? 1 : -1
    }
    const result =
      typeof a.value === 'number' && typeof b.value === 'number'
        ? a.value - b.value
        : sort.startsWith('name')
          ? collator.compare(String(a.value), String(b.value))
          : String(a.value) < String(b.value)
            ? -1
            : String(a.value) > String(b.value)
              ? 1
              : 0
    return result * direction
  })
  return keyed.map(({ show }) => show)
}

export type FilterOptions = {
  genres: string[]
  statuses: string[]
  languages: string[]
  /** Newest first. */
  years: number[]
}

function uniqueSorted(values: (string | null | undefined)[]): string[] {
  const set = new Set<string>()
  for (const value of values) if (value) set.add(value)
  return [...set].sort(collator.compare)
}

/** The genres, statuses and languages that exist in the loaded shows. */
export function getFilterOptions(shows: Show[]): FilterOptions {
  return {
    genres: uniqueSorted(shows.flatMap((show) => show.genres ?? [])),
    statuses: uniqueSorted(shows.map((show) => show.status)),
    languages: uniqueSorted(shows.map((show) => show.language)),
    years: [
      ...new Set(shows.map(premieredYear).filter((year) => year !== null)),
    ].sort((a, b) => b - a),
  }
}

/** True when at least one filter hides shows (the sort does not count). */
export function hasActiveFilter(filters: ShowFilters): boolean {
  return (
    filters.genres.length > 0 ||
    filters.status !== null ||
    filters.language !== null ||
    filters.yearFrom !== null ||
    filters.yearTo !== null
  )
}

/** True when "Reset" has something to reset: a filter or a non-default sort. */
export function hasActiveFilters(filters: ShowFilters, sort: SortKey): boolean {
  return hasActiveFilter(filters) || sort !== DEFAULT_SORT
}

export type FilterState = { filters: ShowFilters; sort: SortKey }

/** Reads the filters and the sort from a URL query string. */
export function readFilterState(search: string): FilterState {
  const params = new URLSearchParams(search)
  const sort = params.get('sort') ?? ''
  let yearFrom = readYear(params.get('from'))
  let yearTo = readYear(params.get('to'))
  if (yearFrom !== null && yearTo !== null && yearFrom > yearTo) {
    ;[yearFrom, yearTo] = [yearTo, yearFrom]
  }
  return {
    filters: {
      genres: [...new Set(params.getAll('genre').filter(Boolean))],
      status: params.get('status') || null,
      language: params.get('language') || null,
      yearFrom,
      yearTo,
    },
    sort: isSortKey(sort) ? sort : DEFAULT_SORT,
  }
}

function readYear(value: string | null): number | null {
  return value && /^\d{4}$/.test(value) ? Number(value) : null
}

/**
 * Writes the filters and the sort to the URL with `replaceState`, so they do
 * not add Back-button steps. Other params stay; default values are removed.
 */
export function writeFilterState({ filters, sort }: FilterState): void {
  const url = new URL(window.location.href)
  const params = url.searchParams
  params.delete('genre')
  for (const genre of filters.genres) params.append('genre', genre)
  setOrDelete(params, 'status', filters.status)
  setOrDelete(params, 'language', filters.language)
  setOrDelete(params, 'from', filters.yearFrom?.toString() ?? null)
  setOrDelete(params, 'to', filters.yearTo?.toString() ?? null)
  setOrDelete(params, 'sort', sort === DEFAULT_SORT ? null : sort)
  if (url.href !== window.location.href) {
    window.history.replaceState(window.history.state, '', url)
  }
}

function setOrDelete(
  params: URLSearchParams,
  name: string,
  value: string | null,
) {
  if (value === null) params.delete(name)
  else params.set(name, value)
}
