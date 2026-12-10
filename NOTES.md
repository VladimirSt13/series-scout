# Notes

## Plan: heading, search input and button on the TV show search page

### Context

`src/App.tsx` returned `null`. The first part of the search page is needed: a heading, a search input and a search button. The TVmaze API request is a separate next task. For now the form only passes the query to a callback, and `App` keeps it in state.

User decisions:

- UI text is in Ukrainian.
- The button calls `onSearch(query)`; `App` stores the last query.
- Empty query (after `trim()`): the button is disabled and Enter does nothing.
- Button: `Search` icon (lucide-react) + text.

### Steps

1. Add shadcn components (the CLI is named in the README):
   `npx shadcn@latest add button input`
   → creates `src/components/ui/button.tsx`, `src/components/ui/input.tsx`.
2. Create `src/components/search-form.tsx`:
   - `<form role="search">` with `onSubmit` (`preventDefault`), so Enter works.
   - Controlled `Input`: `type="search"`, `name="q"`, placeholder «Назва серіалу…», `aria-label="Назва серіалу"`.
   - `Button type="submit"` with the `Search` icon (`aria-hidden`) and the text «Шукати»; disabled when `query.trim() === ''`.
   - Props: `onSearch: (query: string) => void`; passes `query.trim()`.
3. Update `src/App.tsx`:
   - `<main>` with a centered container (Tailwind, `mx-auto max-w-2xl p-6`).
   - `<h1>` «SeriesScout» + subtitle «Пошук серіалів у базі TVmaze».
   - Search state in `App`; `<SearchForm onSearch={...} />`.
   - Below the form, `<p aria-live="polite">` with «Запит: «…»» when there is a query. It shows that the button works before the API is connected.
4. `index.html`: `lang="en"` → `lang="uk"`.
5. Write this plan to `NOTES.md`.

### Verification

- `npm run lint`, `npm run build`, `npm run format:check`.
- `npm run dev`, then in the browser:
  - the button is disabled for an empty input and for spaces only;
  - after typing, the button is enabled; Enter and click show «Запит: «…»» with trimmed spaces;
  - light and dark themes (OS setting) are readable.
- The project has no test framework, so there are no automated tests.

### Decisions made without asking

- The form is a separate file, `src/components/search-form.tsx` (the `@/components` alias already exists in `components.json`).
- The name «SeriesScout» in the heading is not translated.
- The «Запит: …» line is temporary. Remove it when search results appear.
- `lang="uk"` in `index.html`, because the UI is in Ukrainian.

### Changes after code review

- A repeated search for the same text is a new search: `App` stores `{ query, id }`, and `id` grows on every submit. The TVmaze request should depend on `id`, so a retry works.
- The «Запит: …» line disappears when the user empties the input (`onClear`).
- The button uses `aria-disabled` instead of `disabled`, so it stays in the tab order. A screen-reader-only hint, linked with `aria-describedby`, explains that a show name is required.
