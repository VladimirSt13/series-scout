import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { flushSync } from 'react-dom'
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react'
import { useWindowVirtualizer } from '@tanstack/react-virtual'

import { FilterPanel } from '@/components/filter-panel'
import { ShowCard } from '@/components/show-card'
import { ShowDetailsDialog } from '@/components/show-details-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  filterShows,
  getFilterOptions,
  hasActiveFilter,
  sortShows,
  type FilterOptions,
  type ShowFilters,
  type SortKey,
} from '@/lib/show-filters'
import {
  fetchShowsPage,
  searchShows,
  TvmazeError,
  type Show,
} from '@/lib/tvmaze'

const GRID_CLASS = 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4'
const SKELETON_COUNT = 8
const ESTIMATED_ROW_SIZE = 560
const NO_SHOWS: Show[] = []
const NO_OPTIONS: FilterOptions = {
  genres: [],
  statuses: [],
  languages: [],
  years: [],
}
/**
 * The browser skips layout and paint for cards far outside the viewport,
 * so a long catalog stays fast after many "Load more" clicks.
 */
const CARD_ITEM_CLASS =
  '[content-visibility:auto] [contain-intrinsic-size:auto_480px]'

function subscribeToGridColumns(onChange: () => void) {
  window.addEventListener('resize', onChange)
  return () => window.removeEventListener('resize', onChange)
}

function getGridColumns() {
  if (window.innerWidth >= 1024) return 4
  if (window.innerWidth >= 640) return 3
  return 2
}

type ResultsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | {
      status: 'success'
      shows: Show[]
      nextPage: number
      hasMore: boolean
      /** True after "Load more" found no more pages. */
      reachedEnd: boolean
    }

type LoadMoreState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }

function errorMessage(error: unknown): string {
  return error instanceof TvmazeError
    ? error.message
    : 'Something went wrong. Try again.'
}

/**
 * "1 show" / "2 shows", or "1 result for “…”" / "2 results for “…”".
 * With `total`, the count is "3 of 250 shows".
 */
function countLabel(
  count: number,
  query: string | null,
  total: number | null = null,
): string {
  const n = total === null ? count : total
  const prefix = total === null ? `${count}` : `${count} of ${total}`
  if (query) return `${prefix} ${n === 1 ? 'result' : 'results'} for “${query}”`
  return `${prefix} ${n === 1 ? 'show' : 'shows'}`
}

/** The text under "No shows match your filters". */
function noneMatchText(count: number, query: string | null): string {
  if (count === 1) {
    return query
      ? `The only result for “${query}” does not match the selected filters.`
      : 'The only show loaded so far does not match the selected filters.'
  }
  return query
    ? `None of the ${count} results for “${query}” match the selected filters.`
    : `None of the ${count} shows loaded so far match the selected filters.`
}

function statusMessage(
  query: string | null,
  results: ResultsState,
  loadMore: LoadMoreState,
  visibleCount: number,
  filtered: boolean,
): string {
  if (results.status === 'loading') return 'Loading shows…'
  if (results.status === 'error') {
    return `Couldn't load shows. ${results.message}`
  }
  if (loadMore.status === 'loading') return 'Loading more shows…'
  if (loadMore.status === 'error') {
    return `Couldn't load more shows. ${loadMore.message}`
  }
  const count = results.shows.length
  const suffix = results.reachedEnd ? ' No more shows to load.' : ''
  if (count === 0) {
    return query
      ? `No shows found for “${query}”.${suffix}`
      : `No shows found.${suffix}`
  }
  if (visibleCount === 0) return `No shows match your filters.${suffix}`
  const label = countLabel(visibleCount, query, filtered ? count : null)
  return `${label}.${suffix}`
}

type ShowResultsProps = {
  /** `null` shows the catalog; a string shows search results. */
  query: string | null
  /**
   * Receives a short text about the current state. The parent writes it
   * into a live region that does not remount, so screen readers announce it.
   */
  onStatusChange: (message: string) => void
  filters: ShowFilters
  sort: SortKey
  onFiltersChange: (filters: ShowFilters) => void
  onSortChange: (sort: SortKey) => void
  /** Resets the filters and the sort (not the search query). */
  onReset: () => void
}

/**
 * Give this component a new `key` for every new search, so its state resets.
 */
export function ShowResults({
  query,
  onStatusChange,
  filters,
  sort,
  onFiltersChange,
  onSortChange,
  onReset,
}: ShowResultsProps) {
  const [results, setResults] = useState<ResultsState>({ status: 'loading' })
  const [loadMore, setLoadMore] = useState<LoadMoreState>({ status: 'idle' })
  /** Changes on "Try again", so the effect runs the request again. */
  const [attempt, setAttempt] = useState(0)
  /** The last opened show. It stays set while the dialog closes. */
  const [selected, setSelected] = useState<Show | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  /** The card button that opened the dialog; it gets focus back on close. */
  const dialogTriggerRef = useRef<HTMLElement | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLUListElement>(null)
  const endRef = useRef<HTMLParagraphElement>(null)
  const loadMoreController = useRef<AbortController | null>(null)
  const [scrollMargin, setScrollMargin] = useState(0)
  const columns = useSyncExternalStore(
    subscribeToGridColumns,
    getGridColumns,
    () => 2,
  )

  const loadedShows = results.status === 'success' ? results.shows : NO_SHOWS
  const visibleShows = useMemo(
    () => sortShows(filterShows(loadedShows, filters), sort),
    [filters, loadedShows, sort],
  )
  const showRows = useMemo(() => {
    const rows: Show[][] = []
    for (let index = 0; index < visibleShows.length; index += columns) {
      rows.push(visibleShows.slice(index, index + columns))
    }
    return rows
  }, [columns, visibleShows])
  const rowVirtualizer = useWindowVirtualizer({
    count: showRows.length,
    estimateSize: () => ESTIMATED_ROW_SIZE,
    getItemKey: (index) => showRows[index]?.[0]?.id ?? index,
    overscan: 3,
    scrollMargin,
  })
  const virtualRows = rowVirtualizer.getVirtualItems()
  const filtered = hasActiveFilter(filters)
  const options =
    results.status === 'success' ? getFilterOptions(results.shows) : NO_OPTIONS

  const message = statusMessage(
    query,
    results,
    loadMore,
    visibleShows.length,
    filtered,
  )

  useEffect(() => {
    onStatusChange(message)
  }, [message, onStatusChange])

  useLayoutEffect(() => {
    function updateScrollMargin() {
      const grid = gridRef.current
      if (!grid) return
      const next = window.scrollY + grid.getBoundingClientRect().top
      setScrollMargin((current) => (current === next ? current : next))
    }

    updateScrollMargin()
    window.addEventListener('resize', updateScrollMargin)
    const resizeObserver =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(updateScrollMargin)
    if (containerRef.current) resizeObserver?.observe(containerRef.current)

    return () => {
      window.removeEventListener('resize', updateScrollMargin)
      resizeObserver?.disconnect()
    }
  }, [columns, results.status, visibleShows.length])

  useEffect(() => {
    const controller = new AbortController()
    const request = query
      ? searchShows(query, controller.signal)
      : fetchShowsPage(0, controller.signal)

    request
      .then((shows) =>
        setResults({
          status: 'success',
          shows,
          nextPage: 1,
          // TVMaze search returns at most 10 results and has no paging.
          hasMore: query === null && shows.length > 0,
          reachedEnd: false,
        }),
      )
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setResults({ status: 'error', message: errorMessage(error) })
      })

    return () => controller.abort()
  }, [query, attempt])

  // Cancel a running "Load more" request when a new search replaces this component.
  useEffect(() => () => loadMoreController.current?.abort(), [])

  function retry() {
    setResults({ status: 'loading' })
    setAttempt((value) => value + 1)
    // The focused "Try again" button disappears; keep focus in the results area.
    containerRef.current?.focus({ preventScroll: true })
  }

  function resetFilters() {
    onReset()
    // The focused "Reset filters" button disappears; keep focus in the results area.
    containerRef.current?.focus({ preventScroll: true })
  }

  function openDetails(show: Show, trigger: HTMLElement) {
    dialogTriggerRef.current = trigger
    setSelected(show)
    setDialogOpen(true)
  }

  async function handleLoadMore() {
    if (results.status !== 'success' || loadMore.status === 'loading') return
    const page = results.nextPage
    const controller = new AbortController()
    loadMoreController.current = controller
    setLoadMore({ status: 'loading' })
    try {
      const shows = await fetchShowsPage(page, controller.signal)
      const reachedEnd = shows.length === 0
      flushSync(() => {
        setResults((prev) =>
          prev.status === 'success'
            ? {
                ...prev,
                shows: [...prev.shows, ...shows],
                nextPage: page + 1,
                hasMore: !reachedEnd,
                reachedEnd,
              }
            : prev,
        )
        setLoadMore({ status: 'idle' })
      })
      // The focused "Load more" button is gone; move focus to the end message.
      if (reachedEnd) endRef.current?.focus()
    } catch (error) {
      if (controller.signal.aborted) return
      setLoadMore({ status: 'error', message: errorMessage(error) })
    }
  }

  return (
    <div className="mt-4">
      <FilterPanel
        filters={filters}
        sort={sort}
        options={options}
        onFiltersChange={onFiltersChange}
        onSortChange={onSortChange}
        onReset={onReset}
      />
      <div ref={containerRef} tabIndex={-1} className="mt-6 outline-none">
        {results.status === 'loading' ? (
          <section aria-busy="true" aria-label="Loading shows">
            <ul aria-hidden="true" className={GRID_CLASS}>
              {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                <li key={index}>
                  <Card className="h-full pt-0">
                    <Skeleton className="aspect-2/3 w-full rounded-none" />
                    <CardContent className="flex flex-col gap-2">
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-4 w-1/4" />
                      <Skeleton className="h-5 w-2/3" />
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        ) : results.status === 'error' ? (
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Couldn't load shows</AlertTitle>
            <AlertDescription>
              <p>{results.message}</p>
              <Button variant="outline" className="mt-2" onClick={retry}>
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {results.shows.length === 0 ? (
              <div className="py-10 text-center">
                <h2 className="font-heading text-lg font-medium">
                  No shows found
                </h2>
                {query && (
                  <p className="mt-1 text-muted-foreground">
                    Nothing matches “{query}”. Check the spelling or try another
                    name.
                  </p>
                )}
              </div>
            ) : (
              <section aria-label={query ? 'Search results' : 'Show catalog'}>
                {visibleShows.length === 0 ? (
                  <div className="py-10 text-center">
                    <h2 className="font-heading text-lg font-medium">
                      No shows match your filters
                    </h2>
                    <p className="mt-1 text-muted-foreground">
                      {noneMatchText(results.shows.length, query)} Try other
                      filters or reset them.
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={resetFilters}
                    >
                      <RotateCcw aria-hidden="true" data-icon="inline-start" />
                      Reset filters
                    </Button>
                  </div>
                ) : (
                  <>
                    <p className="mb-4 text-sm text-muted-foreground">
                      {countLabel(
                        visibleShows.length,
                        query,
                        filtered ? results.shows.length : null,
                      )}
                    </p>
                    <ul
                      ref={gridRef}
                      aria-label={query ? 'Search results' : 'Show catalog'}
                      className="relative m-0 list-none p-0"
                      style={{ height: rowVirtualizer.getTotalSize() }}
                    >
                      {virtualRows.map((virtualRow) => {
                        const rowShows = showRows[virtualRow.index] ?? []
                        const firstShowIndex = virtualRow.index * columns

                        return (
                          <li
                            key={virtualRow.key}
                            aria-label={`Shows ${firstShowIndex + 1} to ${firstShowIndex + rowShows.length}`}
                            data-index={virtualRow.index}
                            ref={rowVirtualizer.measureElement}
                            className="absolute top-0 left-0 w-full pb-4"
                            style={{
                              transform: `translateY(${virtualRow.start - scrollMargin}px)`,
                            }}
                          >
                            <ul
                              aria-label={`Shows ${firstShowIndex + 1} to ${firstShowIndex + rowShows.length}`}
                              className={GRID_CLASS}
                            >
                              {rowShows.map((show, rowIndex) => (
                                <li
                                  key={show.id}
                                  aria-posinset={firstShowIndex + rowIndex + 1}
                                  aria-setsize={visibleShows.length}
                                  className={CARD_ITEM_CLASS}
                                >
                                  <ShowCard
                                    show={show}
                                    onSelect={openDetails}
                                  />
                                </li>
                              ))}
                            </ul>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}
                <ShowDetailsDialog
                  show={selected}
                  open={dialogOpen}
                  onOpenChange={setDialogOpen}
                  triggerRef={dialogTriggerRef}
                />
              </section>
            )}

            {loadMore.status === 'error' && (
              <Alert variant="destructive" className="mt-6">
                <AlertCircle aria-hidden="true" />
                <AlertTitle>Couldn't load more shows</AlertTitle>
                <AlertDescription>
                  <p>{loadMore.message}</p>
                </AlertDescription>
              </Alert>
            )}

            {results.hasMore && (
              <div className="mt-6 flex justify-center">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleLoadMore}
                  aria-disabled={loadMore.status === 'loading'}
                >
                  {loadMore.status === 'loading' ? (
                    <>
                      <Loader2
                        aria-hidden="true"
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                      Loading…
                    </>
                  ) : loadMore.status === 'error' ? (
                    'Try again'
                  ) : (
                    'Load more'
                  )}
                </Button>
              </div>
            )}

            {results.reachedEnd && (
              <p
                ref={endRef}
                tabIndex={-1}
                className="mt-6 text-center text-sm text-muted-foreground outline-none"
              >
                You've reached the end of the catalog.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
