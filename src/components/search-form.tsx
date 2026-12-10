import {
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { Search, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type SearchFormProps = {
  onSearch: (query: string) => void
  /** Called when the user empties the input. */
  onClear?: () => void
}

export function SearchForm({ onSearch, onClear }: SearchFormProps) {
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const hintId = useId()
  const trimmedQuery = query.trim()
  const isEmpty = trimmedQuery === ''

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isEmpty) return
    onSearch(trimmedQuery)
  }

  function handleChange(value: string) {
    setQuery(value)
    if (value.trim() === '') onClear?.()
  }

  function clear() {
    setQuery('')
    onClear?.()
    inputRef.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // During IME composition, Escape only cancels the composition.
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && query !== '') {
      event.preventDefault()
      clear()
    }
  }

  return (
    <form role="search" onSubmit={handleSubmit} className="flex gap-2">
      <div className="relative flex-1">
        <Input
          ref={inputRef}
          type="search"
          name="q"
          value={query}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Show name…"
          aria-label="Show name"
          autoComplete="off"
          // Hide the native × of type="search": the form has its own clear button.
          className="pr-9 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {query !== '' && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={clear}
            aria-label="Clear search"
            className="absolute inset-y-0 right-0.5 my-auto"
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {/* aria-disabled instead of disabled keeps the button in the tab order. */}
      <Button
        type="submit"
        aria-disabled={isEmpty}
        aria-describedby={isEmpty ? hintId : undefined}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-primary"
      >
        <Search aria-hidden="true" data-icon="inline-start" />
        Search
      </Button>
      <span id={hintId} className="sr-only">
        Enter a show name to search
      </span>
    </form>
  )
}
