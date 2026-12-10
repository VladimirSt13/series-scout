import { useState } from 'react'

import { SearchForm } from '@/components/search-form'

type Search = {
  query: string
  /** Changes on every submit, so a repeated query is still a new search. */
  id: number
}

function App() {
  const [search, setSearch] = useState<Search | null>(null)

  function handleSearch(query: string) {
    setSearch((prev) => ({ query, id: (prev?.id ?? 0) + 1 }))
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          SeriesScout
        </h1>
        <p className="mt-1 text-muted-foreground">
          Пошук серіалів у базі TVmaze
        </p>
      </header>
      <SearchForm onSearch={handleSearch} onClear={() => setSearch(null)} />
      <p aria-live="polite" className="mt-4 text-sm text-muted-foreground">
        {/* A new key replaces the text node, so screen readers announce a repeated query again. */}
        {search && <span key={search.id}>Запит: «{search.query}»</span>}
      </p>
    </main>
  )
}

export default App
