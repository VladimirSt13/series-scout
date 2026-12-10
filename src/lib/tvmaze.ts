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

/** Converts the HTML summary to plain text without rendering it. */
export function summaryToText(html: string | null): string {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}
