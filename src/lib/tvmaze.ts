const API_URL = 'https://api.tvmaze.com'

/** The subset of the TVMaze show object that the app uses. */
export type Show = {
  id: number
  name: string
  /** ISO date, for example "2013-06-24". */
  premiered: string | null
  /** For example "Running", "Ended", "To Be Determined". */
  status: string | null
  rating: { average: number | null } | null
  genres: string[]
  /** HTML. */
  summary: string | null
  image: { medium: string; original: string } | null
  /** The show page on tvmaze.com. */
  url: string
  language: string | null
  /** ISO date. */
  ended: string | null
  /** Minutes. */
  runtime: number | null
  /** Minutes. */
  averageRuntime: number | null
  /** A TV network, for example HBO. */
  network: { name: string; country: { name: string } | null } | null
  /** A streaming service, for example Netflix. */
  webChannel: { name: string } | null
}

type Image = { medium: string; original: string } | null

/** One cast entry: an actor and the character they play. */
export type CastMember = {
  person: { id: number; name: string; image: Image }
  /** Can be missing in the API data, so check it before use. */
  character: { id: number; name: string | null; image: Image } | null
}

export type Season = {
  id: number
  number: number
  name: string | null
  /** Number of episodes; null when TVMaze does not know it yet. */
  episodeOrder: number | null
  /** ISO date. */
  premiereDate: string | null
  /** ISO date. */
  endDate: string | null
}

export type ShowExtras = {
  cast: CastMember[]
  seasons: Season[]
}

export class TvmazeError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'TvmazeError'
    this.status = status
  }
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, { signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new TvmazeError(
      0,
      'Could not reach TVMaze. Check your internet connection and try again.',
    )
  }

  if (!response.ok) {
    throw new TvmazeError(
      response.status,
      response.status === 429
        ? 'Too many requests. Wait a few seconds and try again.'
        : `TVMaze returned an error (HTTP ${response.status}). Try again later.`,
    )
  }

  try {
    return (await response.json()) as T
  } catch (error) {
    if (signal?.aborted) throw error
    throw unexpectedResponse(response.status)
  }
}

function unexpectedResponse(status: number): TvmazeError {
  return new TvmazeError(
    status,
    'TVMaze sent an unexpected response. Try again later.',
  )
}

/**
 * Loads one page of the show index (up to 250 shows).
 * Returns an empty array after the last page: TVMaze answers it with HTTP 404.
 */
export async function fetchShowsPage(
  page: number,
  signal?: AbortSignal,
): Promise<Show[]> {
  try {
    const shows = await request<unknown>(`/shows?page=${page}`, signal)
    if (!Array.isArray(shows)) throw unexpectedResponse(200)
    return shows as Show[]
  } catch (error) {
    if (error instanceof TvmazeError && error.status === 404) return []
    throw error
  }
}

/** Searches shows by name. TVMaze returns at most 10 results. */
export async function searchShows(
  query: string,
  signal?: AbortSignal,
): Promise<Show[]> {
  const results = await request<unknown>(
    `/search/shows?q=${encodeURIComponent(query)}`,
    signal,
  )
  if (!Array.isArray(results)) throw unexpectedResponse(200)
  return (results as { score: number; show: Show }[]).map(
    (result) => result.show,
  )
}

/** Loads the cast and the seasons of one show in a single request. */
export async function fetchShowExtras(
  id: number,
  signal?: AbortSignal,
): Promise<ShowExtras> {
  const show = await request<unknown>(
    `/shows/${id}?embed[]=cast&embed[]=seasons`,
    signal,
  )
  if (typeof show !== 'object' || show === null) {
    throw unexpectedResponse(200)
  }
  const embedded = (show as { _embedded?: Record<string, unknown> })._embedded
  const cast = embedded?.cast
  const seasons = embedded?.seasons
  return {
    cast: Array.isArray(cast) ? (cast as CastMember[]) : [],
    seasons: Array.isArray(seasons) ? (seasons as Season[]) : [],
  }
}

/** Converts the HTML summary to plain text without rendering it. */
export function summaryToText(html: string | null): string {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}
