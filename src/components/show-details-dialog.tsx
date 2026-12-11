import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { AlertCircle, ExternalLink, Loader2, Star, User } from 'lucide-react'

import { ShowPoster } from '@/components/show-card'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  fetchShowExtras,
  summaryToText,
  TvmazeError,
  type CastMember,
  type Season,
  type Show,
  type ShowExtras,
} from '@/lib/tvmaze'

/** The number of cast members shown before "Show all". */
const CAST_PREVIEW_COUNT = 12

const dateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})

/** Trimmed text, or null for null, undefined and blank strings. */
function text(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

/** "2013-06-24" → "Jun 24, 2013"; null for a missing or invalid date. */
function formatDate(value: string | null): string | null {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return null
  const [year, month, day] = [match[1], match[2], match[3]].map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  // Date.UTC rolls "2013-02-30" over to Mar 2; such a date is invalid.
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  return valid ? dateFormat.format(date) : null
}

/** "2013-06-24" → "2013"; null for a missing date. */
function yearOf(value: string | null): string | null {
  return value?.match(/^\d{4}/)?.[0] ?? null
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

function errorMessage(error: unknown): string {
  return error instanceof TvmazeError
    ? error.message
    : 'Something went wrong. Try again.'
}

type DetailRow = { label: string; value: ReactNode }

function detailRows(show: Show): DetailRow[] {
  const rows: (DetailRow | null)[] = []
  const rating = show.rating?.average

  rows.push({
    label: 'Rating',
    value:
      rating != null ? (
        <span className="flex items-center gap-1">
          <Star aria-hidden="true" className="size-4 fill-rating text-rating" />
          {rating.toFixed(1)}
        </span>
      ) : (
        <span className="text-muted-foreground">No rating</span>
      ),
  })

  const status = text(show.status)
  rows.push(status ? { label: 'Status', value: status } : null)

  const premiered = formatDate(show.premiered)
  rows.push(premiered ? { label: 'Premiered', value: premiered } : null)

  const ended = formatDate(show.ended)
  rows.push(ended ? { label: 'Ended', value: ended } : null)

  // A repeated genre would give duplicate React keys.
  const genres = [
    ...new Set((show.genres ?? []).map(text).filter((genre) => genre !== null)),
  ]
  rows.push(
    genres.length > 0
      ? {
          label: 'Genres',
          value: (
            <ul className="flex flex-wrap gap-1">
              {genres.map((genre) => (
                <li key={genre}>
                  <Badge variant="secondary">{genre}</Badge>
                </li>
              ))}
            </ul>
          ),
        }
      : null,
  )

  const language = text(show.language)
  rows.push(language ? { label: 'Language', value: language } : null)

  const runtime = show.runtime ?? show.averageRuntime
  rows.push(
    runtime != null && runtime > 0
      ? { label: 'Runtime', value: `${runtime} min` }
      : null,
  )

  const network = text(show.network?.name)
  const country = text(show.network?.country?.name)
  const webChannel = text(show.webChannel?.name)
  if (network) {
    rows.push({
      label: 'Network',
      value: country ? `${network} (${country})` : network,
    })
  } else if (webChannel) {
    rows.push({ label: 'Streaming', value: webChannel })
  }

  return rows.filter((row) => row !== null)
}

function CastPhoto({ member }: { member: CastMember }) {
  const [failed, setFailed] = useState(false)
  const src = member.person.image?.medium ?? member.character?.image?.medium

  if (!src || failed) {
    return (
      <div className="flex aspect-3/4 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <User aria-hidden="true" className="size-8" />
      </div>
    )
  }

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="aspect-3/4 w-full rounded-md bg-muted object-cover"
    />
  )
}

function CastList({ cast }: { cast: CastMember[] }) {
  const [expanded, setExpanded] = useState(false)
  const members = cast.filter((member) => text(member.person?.name))

  if (members.length === 0) {
    return <p className="text-muted-foreground">No cast information.</p>
  }

  const visible = expanded ? members : members.slice(0, CAST_PREVIEW_COUNT)

  return (
    <>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
        {visible.map((member, index) => {
          const character = text(member.character?.name)
          return (
            <li key={`${index}-${member.person.id}`}>
              <CastPhoto member={member} />
              <p className="mt-1 leading-snug font-medium">
                {member.person.name}
              </p>
              {character && (
                <p className="text-xs leading-snug text-muted-foreground">
                  as {character}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      {members.length > CAST_PREVIEW_COUNT && (
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? 'Show less' : `Show all ${members.length}`}
        </Button>
      )}
    </>
  )
}

function seasonDetails(season: Season): string {
  const parts: string[] = []
  if (season.episodeOrder != null && season.episodeOrder > 0) {
    parts.push(plural(season.episodeOrder, 'episode'))
  }
  const start = yearOf(season.premiereDate)
  const end = yearOf(season.endDate)
  const single = start ?? end
  if (start && end && start !== end) parts.push(`${start}–${end}`)
  else if (single) parts.push(single)
  return parts.join(' · ')
}

function SeasonList({ seasons }: { seasons: Season[] }) {
  const items = seasons.filter((season) => Number.isFinite(season.number))

  if (items.length === 0) {
    return <p className="text-muted-foreground">No season information.</p>
  }

  return (
    <ul className="divide-y rounded-lg ring-1 ring-foreground/10">
      {items.map((season) => {
        const details = seasonDetails(season)
        return (
          <li
            key={season.id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 py-2"
          >
            <span className="font-medium">Season {season.number}</span>
            {details && (
              <span className="text-muted-foreground">{details}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

type ExtrasState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; extras: ShowExtras }

/**
 * Cast and seasons of one show. Give it `key={show.id}`, so a new show
 * starts with a fresh state.
 */
type ShowExtrasSectionProps = {
  showId: number
  /** Moves focus to a stable place: "Try again" disappears on retry. */
  onRetry: () => void
}

function extrasStatusText(state: ExtrasState): string {
  if (state.status === 'loading') return 'Loading cast and seasons…'
  if (state.status === 'error') {
    return `Couldn't load cast and seasons. ${state.message}`
  }
  return 'Cast and seasons loaded.'
}

function ShowExtrasSection({ showId, onRetry }: ShowExtrasSectionProps) {
  const [state, setState] = useState<ExtrasState>({ status: 'loading' })
  /** Changes on "Try again", so the effect runs the request again. */
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    // Aborted when the show changes or the dialog closes, so a late
    // response for an old show never replaces the current data.
    const controller = new AbortController()
    fetchShowExtras(showId, controller.signal)
      .then((extras) => {
        if (!controller.signal.aborted) setState({ status: 'success', extras })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({ status: 'error', message: errorMessage(error) })
      })
    return () => controller.abort()
  }, [showId, attempt])

  function retry() {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
    onRetry()
  }

  return (
    <>
      {/*
       * A short live-region text instead of a live region around the content,
       * so screen readers do not read the whole cast list.
       */}
      <p role="status" className="sr-only">
        {extrasStatusText(state)}
      </p>
      <ExtrasContent state={state} onRetry={retry} />
    </>
  )
}

function ExtrasContent({
  state,
  onRetry,
}: {
  state: ExtrasState
  onRetry: () => void
}) {
  if (state.status === 'loading') {
    return (
      <div
        aria-busy="true"
        className="flex items-center gap-2 text-muted-foreground"
      >
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        Loading cast and seasons…
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>Couldn't load cast and seasons</AlertTitle>
        <AlertDescription>
          <p>{state.message}</p>
          <Button variant="outline" className="mt-2" onClick={onRetry}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <>
      <section aria-labelledby="show-cast-heading">
        <h3
          id="show-cast-heading"
          className="mb-3 font-heading text-base font-medium"
        >
          Cast
        </h3>
        <CastList cast={state.extras.cast} />
      </section>
      <section aria-labelledby="show-seasons-heading">
        <h3
          id="show-seasons-heading"
          className="mb-3 font-heading text-base font-medium"
        >
          Seasons
        </h3>
        <SeasonList seasons={state.extras.seasons} />
      </section>
    </>
  )
}

type ShowDetailsDialogProps = {
  /** The last selected show. It stays set while the dialog closes. */
  show: Show | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * The element that opened the dialog. Radix returns focus only to its own
   * DialogTrigger, so this dialog returns focus here on close.
   */
  triggerRef: RefObject<HTMLElement | null>
}

export function ShowDetailsDialog({
  show,
  open,
  onOpenChange,
  triggerRef,
}: ShowDetailsDialogProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  if (!show) return null

  const summary = summaryToText(show.summary)
  const url = text(show.url)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] grid-rows-[minmax(0,1fr)] gap-0 p-0 sm:max-w-3xl"
        onOpenAutoFocus={(event) => {
          // Start at the top, not on the first link inside the dialog.
          // The scroll area gets focus, so arrow keys scroll it.
          event.preventDefault()
          scrollRef.current?.focus()
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          triggerRef.current?.focus({ preventScroll: true })
        }}
      >
        <div
          ref={scrollRef}
          tabIndex={-1}
          className="flex flex-col gap-6 overflow-y-auto p-6 outline-none"
        >
          <div className="grid gap-6 sm:grid-cols-[180px_1fr]">
            <div className="mx-auto w-40 overflow-hidden rounded-lg sm:w-full">
              <ShowPoster show={show} />
            </div>
            <div className="flex flex-col gap-4">
              <DialogHeader className="pr-8">
                <DialogTitle className="text-xl leading-snug font-semibold">
                  {show.name}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Details, cast and seasons for {show.name}.
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2">
                {detailRows(show).map((row) => (
                  <div key={row.label} className="contents">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
              {url && (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-fit items-center gap-1 underline underline-offset-4 hover:text-muted-foreground"
                >
                  View on TVMaze
                  <ExternalLink aria-hidden="true" className="size-4" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              )}
            </div>
          </div>

          <section aria-labelledby="show-summary-heading">
            <h3
              id="show-summary-heading"
              className="mb-2 font-heading text-base font-medium"
            >
              Summary
            </h3>
            <p className="leading-relaxed">
              {summary || (
                <span className="text-muted-foreground">
                  No description available.
                </span>
              )}
            </p>
          </section>

          <ShowExtrasSection
            key={show.id}
            showId={show.id}
            onRetry={() => scrollRef.current?.focus({ preventScroll: true })}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}
