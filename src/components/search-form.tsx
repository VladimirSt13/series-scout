import { useId, useState, type FormEvent } from 'react'
import { Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type SearchFormProps = {
  onSearch: (query: string) => void
  /** Called when the user empties the input. */
  onClear?: () => void
}

export function SearchForm({ onSearch, onClear }: SearchFormProps) {
  const [query, setQuery] = useState('')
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

  return (
    <form role="search" onSubmit={handleSubmit} className="flex gap-2">
      <Input
        type="search"
        name="q"
        value={query}
        onChange={(event) => handleChange(event.target.value)}
        placeholder="Назва серіалу…"
        aria-label="Назва серіалу"
        autoComplete="off"
      />
      {/* aria-disabled instead of disabled keeps the button in the tab order. */}
      <Button
        type="submit"
        aria-disabled={isEmpty}
        aria-describedby={isEmpty ? hintId : undefined}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-primary"
      >
        <Search aria-hidden="true" data-icon="inline-start" />
        Шукати
      </Button>
      <span id={hintId} className="sr-only">
        Введіть назву серіалу, щоб почати пошук
      </span>
    </form>
  )
}
