import { useId } from 'react'
import { ArrowUpDown, ChevronDown, RotateCcw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  compareText,
  hasActiveFilters,
  isSortKey,
  SORT_OPTIONS,
  type FilterOptions,
  type ShowFilters,
  type SortKey,
} from '@/lib/show-filters'

/**
 * Radix Select does not allow `''` as an item value, so "All" is `all`.
 * Data values get a prefix, so a status or language named "all" cannot
 * collide with it.
 */
const ALL = 'all'
const toItemValue = (value: string) => `value:${value}`
const fromItemValue = (itemValue: string): string | null =>
  itemValue === ALL ? null : itemValue.slice('value:'.length)

/** Keeps a selected value visible even when the loaded shows lack it. */
function withSelected(options: string[], selected: (string | null)[]) {
  const missing = selected.filter(
    (value): value is string => value !== null && !options.includes(value),
  )
  return missing.length === 0
    ? options
    : [...options, ...missing].sort(compareText)
}

/** Like `withSelected`, for years (newest first). */
function withSelectedYear(years: number[], selected: number | null) {
  return selected === null || years.includes(selected)
    ? years
    : [...years, selected].sort((a, b) => b - a)
}

type YearSelectProps = {
  id: string
  label: string
  value: number | null
  years: number[]
  onChange: (year: number | null) => void
}

function YearSelect({ id, label, value, years, onChange }: YearSelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value === null ? ALL : String(value)}
        onValueChange={(next) => onChange(next === ALL ? null : Number(next))}
      >
        <SelectTrigger id={id} className="w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          position="popper"
          align="start"
          className="max-h-[min(var(--radix-select-content-available-height),20rem)]"
        >
          <SelectItem value={ALL}>Any year</SelectItem>
          {years.map((year) => (
            <SelectItem key={year} value={String(year)}>
              {year}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function genreLabel(genres: string[]): string {
  if (genres.length === 0) return 'All genres'
  if (genres.length === 1) return genres[0]
  return `${genres.length} genres`
}

type FilterPanelProps = {
  filters: ShowFilters
  sort: SortKey
  options: FilterOptions
  onFiltersChange: (filters: ShowFilters) => void
  onSortChange: (sort: SortKey) => void
  onReset: () => void
}

export function FilterPanel({
  filters,
  sort,
  options,
  onFiltersChange,
  onSortChange,
  onReset,
}: FilterPanelProps) {
  const id = useId()
  const active = hasActiveFilters(filters, sort)
  const genres = withSelected(options.genres, filters.genres)
  const statuses = withSelected(options.statuses, [filters.status])
  const languages = withSelected(options.languages, [filters.language])
  const yearsFrom = withSelectedYear(options.years, filters.yearFrom)
  const yearsTo = withSelectedYear(options.years, filters.yearTo)

  function toggleGenre(genre: string, checked: boolean) {
    onFiltersChange({
      ...filters,
      genres: checked
        ? [...filters.genres, genre]
        : filters.genres.filter((value) => value !== genre),
    })
  }

  return (
    <div
      role="group"
      aria-label="Filter and sort shows"
      className="flex flex-wrap items-end gap-x-3 gap-y-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-genre`}>Genre</Label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              id={`${id}-genre`}
              variant="outline"
              className="w-40 justify-between font-normal"
            >
              <span className="truncate">{genreLabel(filters.genres)}</span>
              <ChevronDown
                aria-hidden="true"
                data-icon="inline-end"
                className="text-muted-foreground"
              />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="max-h-[min(var(--radix-dropdown-menu-content-available-height),20rem)] min-w-48"
          >
            {genres.length === 0 ? (
              <DropdownMenuItem disabled>No genres available</DropdownMenuItem>
            ) : (
              genres.map((genre) => (
                <DropdownMenuCheckboxItem
                  key={genre}
                  checked={filters.genres.includes(genre)}
                  onCheckedChange={(checked) => toggleGenre(genre, checked)}
                  // Keep the menu open, so the user can check several genres.
                  onSelect={(event) => event.preventDefault()}
                >
                  {genre}
                </DropdownMenuCheckboxItem>
              ))
            )}
            {filters.genres.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => onFiltersChange({ ...filters, genres: [] })}
                >
                  Clear genres
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-status`}>Status</Label>
        <Select
          value={filters.status === null ? ALL : toItemValue(filters.status)}
          onValueChange={(value) =>
            onFiltersChange({ ...filters, status: fromItemValue(value) })
          }
        >
          <SelectTrigger id={`${id}-status`} className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value={ALL}>All statuses</SelectItem>
            {statuses.map((status) => (
              <SelectItem key={status} value={toItemValue(status)}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-language`}>Language</Label>
        <Select
          value={
            filters.language === null ? ALL : toItemValue(filters.language)
          }
          onValueChange={(value) =>
            onFiltersChange({ ...filters, language: fromItemValue(value) })
          }
        >
          <SelectTrigger id={`${id}-language`} className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value={ALL}>All languages</SelectItem>
            {languages.map((language) => (
              <SelectItem key={language} value={toItemValue(language)}>
                {language}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <YearSelect
        id={`${id}-year-from`}
        label="Premiered from"
        value={filters.yearFrom}
        // "From" cannot be after "To".
        years={yearsFrom.filter(
          (year) => filters.yearTo === null || year <= filters.yearTo,
        )}
        onChange={(yearFrom) => onFiltersChange({ ...filters, yearFrom })}
      />
      <YearSelect
        id={`${id}-year-to`}
        label="Premiered to"
        value={filters.yearTo}
        years={yearsTo.filter(
          (year) => filters.yearFrom === null || year >= filters.yearFrom,
        )}
        onChange={(yearTo) => onFiltersChange({ ...filters, yearTo })}
      />

      <div className="flex flex-col gap-1.5 sm:ml-auto">
        <Label htmlFor={`${id}-sort`} className="gap-1.5">
          <ArrowUpDown aria-hidden="true" className="size-3.5" />
          Sort by
        </Label>
        <Select
          value={sort}
          onValueChange={(value) => {
            if (isSortKey(value)) onSortChange(value)
          }}
        >
          <SelectTrigger id={`${id}-sort`} className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* aria-disabled instead of disabled keeps the button in the tab order. */}
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          if (active) onReset()
        }}
        aria-disabled={!active}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent"
      >
        <RotateCcw aria-hidden="true" data-icon="inline-start" />
        Reset
      </Button>
    </div>
  )
}
