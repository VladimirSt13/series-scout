import { useEffect, useState } from 'react'

import { SearchForm } from '@/components/search-form'
import { ShowResults } from '@/components/show-results'
import { ThemeToggle } from '@/components/theme-toggle'
import {
  DEFAULT_FILTERS,
  DEFAULT_SORT,
  readFilterState,
  writeFilterState,
  type FilterState,
} from '@/lib/show-filters'

type Search = {
  query: string
  /** Changes on every submit, so a repeated query is still a new search. */
  id: number
}

function App() {
  const [search, setSearch] = useState<Search | null>(null)
  const [status, setStatus] = useState('')
  /** Kept here, so a new search (which remounts ShowResults) keeps it. */
  const [filterState, setFilterState] = useState<FilterState>(() =>
    readFilterState(window.location.search),
  )

  useEffect(() => {
    writeFilterState(filterState)
  }, [filterState])

  function handleSearch(query: string) {
    setSearch((prev) => ({ query, id: (prev?.id ?? 0) + 1 }))
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            SeriesScout
          </h1>
          <p className="mt-1 text-muted-foreground">
            Browse and search TV shows from TVMaze
          </p>
        </div>
        <ThemeToggle />
      </header>
      <div className="max-w-2xl">
        <SearchForm onSearch={handleSearch} onClear={() => setSearch(null)} />
      </div>
      {/* This live region never remounts, so screen readers announce every change. */}
      <p role="status" className="sr-only">
        {status}
      </p>
      {/* A new key resets the results state for every new search. */}
      <ShowResults
        key={search ? `search-${search.id}` : 'catalog'}
        query={search?.query ?? null}
        onStatusChange={setStatus}
        filters={filterState.filters}
        sort={filterState.sort}
        onFiltersChange={(filters) =>
          setFilterState((prev) => ({ ...prev, filters }))
        }
        onSortChange={(sort) => setFilterState((prev) => ({ ...prev, sort }))}
        onReset={() =>
          setFilterState({ filters: DEFAULT_FILTERS, sort: DEFAULT_SORT })
        }
      />
      <footer className="mt-10 text-sm text-muted-foreground">
        Data from{' '}
        <a
          href="https://www.tvmaze.com"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          TVMaze
        </a>
      </footer>
    </main>
  )
}

export default App
