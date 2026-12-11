import { useState } from 'react'
import { Star, Tv } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { summaryToText, type Show } from '@/lib/tvmaze'

/** The show poster, or a "No poster" block when there is no image. */
export function ShowPoster({ show }: { show: Show }) {
  const [failed, setFailed] = useState(false)
  const src = show.image?.medium

  if (!src || failed) {
    return (
      <div className="flex aspect-2/3 flex-col items-center justify-center gap-2 bg-muted text-muted-foreground">
        <Tv aria-hidden="true" className="size-10" />
        {/* muted-foreground on muted is below 4.5:1 in the light theme. */}
        <span className="text-xs text-foreground">No poster</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={`${show.name} poster`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="aspect-2/3 w-full bg-muted object-cover"
    />
  )
}

type ShowCardProps = {
  show: Show
  /** Opens the show details. `trigger` gets focus back when they close. */
  onSelect: (show: Show, trigger: HTMLElement) => void
}

export function ShowCard({ show, onSelect }: ShowCardProps) {
  const year = show.premiered?.slice(0, 4)
  const meta = [year, show.status].filter(Boolean).join(' · ')
  const rating = show.rating?.average
  // A repeated genre would give duplicate React keys.
  const genres = [...new Set(show.genres)]
  const summary = genres.length === 0 ? summaryToText(show.summary) : ''

  return (
    <Card className="relative h-full pt-0 transition-shadow hover:ring-foreground/25 has-focus-visible:ring-2 has-focus-visible:ring-foreground">
      {/*
       * HTML does not allow the heading and the genre list inside a button,
       * so the button covers the whole card instead of wrapping it.
       */}
      <button
        type="button"
        aria-label={`View details: ${show.name}`}
        aria-haspopup="dialog"
        onClick={(event) => onSelect(show, event.currentTarget)}
        className="absolute inset-0 z-10 cursor-pointer rounded-xl outline-none"
      />
      <ShowPoster show={show} />
      <CardContent className="flex flex-1 flex-col gap-2">
        <h2 className="font-heading text-base leading-snug font-medium">
          {show.name}
        </h2>
        {meta && <p className="text-muted-foreground">{meta}</p>}
        <p className="flex items-center gap-1">
          {rating != null ? (
            <>
              <Star
                aria-hidden="true"
                className="size-4 fill-rating text-rating"
              />
              <span>
                <span className="sr-only">Rating: </span>
                {rating.toFixed(1)}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">No rating</span>
          )}
        </p>
        {genres.length > 0 ? (
          <ul className="flex flex-wrap gap-1" aria-label="Genres">
            {genres.map((genre) => (
              <li key={genre}>
                <Badge variant="secondary">{genre}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="line-clamp-3 text-muted-foreground">
            {summary || 'No description'}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
