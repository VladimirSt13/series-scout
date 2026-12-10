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

## Feature 1

### Prompt

Створи сторінку-каталог з картками серіалів: на картці мають бути постер (зображення шоу з fallback-заглушкою, якщо постера немає), назва серіалу, рік старту та/або статус (наприклад, Running / Ended), рейтинг та жанри (або короткий опис, якщо жанрів немає).
Дані бери з TVMaze.
Документація API: https://www.tvmaze.com/api.
Стек: Vite, React, TypeScript, React Compiler, ESLint або Oxlint; стилізація — Tailwind CSS та компоненти shadcn/ui; усі тексти в інтерфейсі — англійською мовою.
Готово, коли на сторінці коректно відображаються картки серіалів з даними TVMaze, індикатор завантаження під час запиту та зрозуміле повідомлення про помилку у разі збою; перевіряється запуском dev-сервера, візуальним оглядом у браузері, а також перевіркою станів завантаження та помилки (наприклад, через throttling мережі або імітацію помилки запиту).
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 1» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan

#### Plan: TV show catalog with cards from TVMaze

##### Context

The page has a heading and a search form (`src/components/search-form.tsx`), but no TVMaze request. The texts are in Ukrainian. We need a catalog page with show cards: poster (with a fallback), name, start year and/or status, rating, and genres (or a short summary if there are no genres). The page must show a loading indicator and a clear error message.

User decisions:

- Without a query, the page shows the catalog (`GET /shows?page=N`). With a query, it shows search results (`GET /search/shows?q=`). The search form filters the catalog.
- All UI text is in English. Translate the existing texts; `index.html` gets `lang="en"`.
- The catalog has a «Load more» button that loads the next API page (250 shows per page).
- The summary (HTML in TVMaze) is shown as plain text (tags removed with `DOMParser`), clamped to 3 lines. No `dangerouslySetInnerHTML`.

##### Steps

1. Add shadcn components (CLI named in the README):
   `npx shadcn@latest add card badge skeleton alert`
   → `src/components/ui/{card,badge,skeleton,alert}.tsx`. No new npm packages are expected; if the CLI wants to add one, I stop and ask.
2. Create `src/lib/tvmaze.ts`:
   - Type `Show` with only the used fields: `id`, `name`, `premiered`, `status`, `rating.average`, `genres`, `summary`, `image` (`medium`, `original`), all nullable as in the API.
   - `fetchShowsPage(page, signal)` → `Show[]`. HTTP 404 means "no more pages" and returns `[]`.
   - `searchShows(query, signal)` → `Show[]` (unwraps `{ score, show }`).
   - Non-OK responses throw `TvmazeError` with the status. 429 gets the message "Too many requests. Wait a few seconds and try again."
   - `summaryToText(html)` → plain text via `DOMParser`.
3. Create `src/components/show-card.tsx`:
   - `Card` with poster `<img>` (`image.medium`, `alt` = show name, `loading="lazy"`, aspect ratio 2:3).
   - Fallback: if `image` is null or the image fails to load (`onError`), show a muted block with the lucide `Tv` icon and the text "No poster".
   - Name as `<h2>`.
   - Meta line: start year (from `premiered`) and status, joined with " · " (for example, "2013 · Ended"). Hidden if both are missing.
   - Rating: `Star` icon + `8.5`, or "No rating".
   - Genres as `Badge`s. Without genres: summary text with `line-clamp-3`. Without both: "No description".
4. Create `src/components/show-results.tsx` (props: `query: string | null`):
   - States: `loading` | `success` | `error`; plus `shows`, `nextPage`, `hasMore`, `loadMoreStatus`.
   - The first request runs in `useEffect` with `AbortController`; state is set only in the `then`/`catch` callbacks. `App` gives the component `key={search?.id ?? 'catalog'}`, so a new search resets the state.
   - Loading: a grid of skeleton cards, `aria-busy="true"`, and a screen-reader text "Loading shows…" in `role="status"`.
   - Error: `Alert` (destructive) with the title "Couldn't load shows", the error message, and a "Try again" button. The retry restarts the request (counter in state).
   - Empty result: "No shows found for “…”."
   - Grid: `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`.
   - Catalog only: «Load more» button under the grid, with a `Loader2` spinner and "Loading…" while it loads. A load-more error shows an inline alert with "Try again"; loaded cards stay. When a page returns `[]`, the button is hidden.
   - Search results: no «Load more» (the search endpoint returns at most 10 results).
5. Update `src/App.tsx`:
   - Container `max-w-6xl`.
   - Subtitle: "Browse and search TV shows from TVMaze".
   - Remove the temporary «Запит: …» line (the earlier plan said to remove it when results appear).
   - Render `<ShowResults key={…} query={search?.query ?? null} />` under the form.
6. Translate `src/components/search-form.tsx`: placeholder "Show name…", `aria-label` "Show name", button "Search", hint "Enter a show name to search". Behavior stays the same.
7. `index.html`: `lang="uk"` → `lang="en"`.
8. Add a TVMaze attribution line in the footer: "Data from TVMaze" with a link to https://www.tvmaze.com (the API licence, CC BY-SA, requires attribution).

##### Verification

- `npm run lint`, `npm run build`, `npm run format:check`.
- The project has no test framework, so there are no automated tests.
- `npm run dev`, then in Chrome (Claude in Chrome):
  - The catalog cards show a poster, name, year/status, rating, genres or summary. Find a card without a poster or genres, or check the fallback by changing the `src` of one image to a broken URL in the page.
  - Search ("girls"): results replace the catalog; clearing the input returns the catalog.
  - «Load more» adds cards.
  - Loading state: patch `window.fetch` in the page with a 5 s delay, then submit a search → skeletons are visible.
  - Error state: patch `window.fetch` to reject or return 500, submit a search → the error alert is visible; restore `fetch` and click "Try again" → cards appear. The same for «Load more».
  - Read the browser console and report errors.
- Not checked automatically: the very first page load in the loading/error state (the fetch patch applies only after the page loads); the user can check it with DevTools → Network → throttling / request blocking.

##### Decisions made without asking

- Data fetching is plain `fetch` + `useEffect`, no new library (TanStack Query etc.), to avoid a new dependency.
- Search results have no pagination, because the API returns at most 10 results.
- HTTP 404 from `/shows?page=N` means the end of the list, as the TVMaze docs describe.
- A TVMaze attribution footer, because the API licence requires it.

### Changes during implementation

- `badge.tsx` (generated by shadcn) no longer exports `badgeVariants`. The export broke `react-refresh/only-export-components`, and nothing uses it.
- After a «Load more» error, the «Load more» button itself becomes «Try again» (under the alert), instead of a second button inside the alert.

### Changes after code review

- Screen readers: `App` has one live region (`role="status"`) that never remounts. `ShowResults` sends the state text to it with `onStatusChange`. The `role="status"` elements inside `ShowResults` are removed, because they mounted together with their text and may not be announced.
- Focus: after «Try again», focus moves to the results container (`tabIndex={-1}`). When «Load more» reaches the end, focus moves to the new «You've reached the end of the catalog.» text (`flushSync`, so the element exists before `focus()`).
- `tvmaze.ts`: a response that is not JSON, or not an array, throws `TvmazeError` with «TVMaze sent an unexpected response. Try again later.». Errors that are not `TvmazeError` show a generic message, not the raw `error.message`.
- «Load more» uses an `AbortController`. It is aborted when a new search remounts `ShowResults`.
- End of the catalog: a visible message and a live-region text («N shows. No more shows to load.»).
- Long catalogs: grid items have `content-visibility: auto`. React Compiler already memoizes `summaryToText` per card (checked in the compiled output). No virtualization, to avoid a new layer.
