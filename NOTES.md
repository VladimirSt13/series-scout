# Нотатки

## Фіча 1: Каталог серіалів TVMaze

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

### Code review

У збереженому результаті `/code-review` (6 зауважень; `ba5658c3-8077-4d82-a2ce-6c81b0d45e1a.jsonl`, запис 529, 2026-12-10T20:39:09Z):

- **Виправлено:** скринрідери могли не оголошувати завантаження й результати, бо статусні елементи монтувалися вже з текстом; `App` тепер має постійний live region.
- **Виправлено:** фокус втрачався після «Try again» і після останнього «Load more»; його перенаправляють на результати або повідомлення про кінець.
- **Виправлено:** некоректний JSON/форма відповіді та мережеві помилки могли показувати технічний текст; клієнт перевіряє відповідь, кидає `TvmazeError` для неочікуваної форми й показує загальне повідомлення для інших помилок.
- **Виправлено:** запит «Load more» не скасовувався при новому пошуку; додано `AbortController`.
- **Виправлено:** кнопка «Load more» залишалася після фактичного кінця каталогу; порожня наступна сторінка тепер завершує каталог і показує статус.
- **Частково виправлено; віртуалізацію не було додано:** review попередив про сповільнення довгого каталогу через обробку описів і відсутність віртуалізації. Додано `content-visibility: auto` та підтверджено, що React Compiler мемоізує `summaryToText`; справжню віртуалізацію не додавали.

### After review

Після `/code-review` користувач у сесії F1 сказав: «виправляй все» (запис 544). Агент відповів, що виправляє всі шість пунктів. П’ять findings фактично виправлено; performance finding закрито лише частково: додано `content-visibility: auto` і мемоізаційне полегшення, але справжню віртуалізацію не реалізовано. Агент самостійно відкинув віртуалізацію як новий шар або залежність, прямо написавши, що рішення не погоджено з користувачем: у транскрипті немає підтвердження, що користувач спеціально обрав залишити віртуалізацію поза рамками. Тому unresolved-залишок — справжня віртуалізація довгого каталогу. Записуємо це часткове виконання, не перетворюючи його на повне.

### Browser check

- Відкрито каталог: відкрилась сторінка з 240 картками TVMaze.
- Перевірено першу картку: показано назву, рік/статус, рейтинг і жанри.
- Перевірено картку без постера: показано fallback «No poster».
- Імітовано затримку запиту: показано індикатор завантаження.
- Імітовано HTTP 500 початкового запиту: показано зрозуміле повідомлення про помилку.
- Натиснуто «Try again» після помилки початкового запиту: знову відобразились картки.
- Натиснуто «Load more»: кількість карток збільшилась до 485.
- Імітовано помилку «Load more» і натиснуто повторну спробу: завантаження завершилось коректно для перевірки цього стану.
- Перевірено консоль: помилок не зафіксовано.
- Пошук у цій фічі не перевірявся; він з’явився в окремій Фічі 2.
- Теми й модальне вікно деталей у цій фічі не перевірялися.

## Фіча 2: Пошук серіалів

### Prompt

Додай над каталогом поле пошуку за назвою серіалу (з можливістю очистити запит, усі тексти в інтерфейсі — англійською мовою).
Якщо пошук іде через API, використай наявну функцію запиту з файлу клієнта/сервісу TVMaze (або розшир її за потреби, узгодивши зі мною).
Коли нічого не знайдено, сторінка показує повідомлення про це.
Готово, коли сторінка показує відфільтровані/знайдені картки серіалів, коли результати є, та зрозуміле повідомлення про відсутність збігів (і початковий каталог або коректний стан після очищення поля), коли результатів немає; перевіряється запуском dev-сервера, візуальним оглядом у браузері, тестуванням пошуку за існуючою назвою, за неіснуючим запитом та очищенням пошуку, а також перевіркою станів завантаження і помилки.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 2» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan
#### Plan: clearable show search above the catalog

##### Context

Feature 1 already has most of this feature:

- The search form is above the catalog (`src/App.tsx`, `src/components/search-form.tsx`).
- The search uses the existing API function `searchShows` (`src/lib/tvmaze.ts`). It needs no change.
- Loading, error and "no results" states exist in `src/components/show-results.tsx`.
- When the input becomes empty, `onClear` returns the catalog.

Missing:

- A visible clear control. Now only Chrome's built-in × of `type="search"` clears the query, and other browsers may not show it.
- The "no results" message is one grey line without a hint.

All UI text stays in English.

##### Steps

1. Write the `Feature 2` section in `NOTES.md` (Prompt, Plan changes, Plan), as the prompt requires.
2. `src/components/search-form.tsx`:
   - Wrap the `Input` in a `relative flex-1` container.
   - Add a "Clear search" button inside the right edge of the input: shadcn `Button` `variant="ghost"` `size="icon-sm"`, lucide `X` icon (`aria-hidden`), `aria-label="Clear search"`, `type="button"`. It is shown only when the input has text.
   - Click: set the query to `''`, call `onClear`, and move focus back to the input (`useRef`).
   - Escape in the input does the same (only when the input has text).
   - Hide the native Chrome × (`[&::-webkit-search-cancel-button]:appearance-none`) so there are not two × buttons. Add right padding to the input so text does not go under the button.
   - Props and the submit behaviour stay the same.
3. `src/components/show-results.tsx`, empty search result:
   - Replace the single line with a small block: title "No shows found" and the text "Nothing matches “{query}”. Check the spelling or try another name."
   - The live-region text stays "No shows found for “…”.".
4. `src/lib/tvmaze.ts`: no change.

##### Verification

- `npm run lint`, `npm run build`, `npm run format:check`.
- No test framework in the project, so no automated tests.
- `npm run dev`, then in Chrome (Claude in Chrome):
  - Search for an existing name ("girls"): search result cards replace the catalog.
  - Search for a nonexistent query ("zzzxqqq"): the "No shows found" message.
  - Clear with the × button: the catalog returns, the input is empty and focused. The same with Escape and with deleting the text by hand.
  - Only one × is visible in the input.
  - Loading state: patch `window.fetch` with a 5 s delay, submit a search → skeletons.
  - Error state: patch `window.fetch` to return 500, submit a search → error alert; restore `fetch`, click "Try again" → cards.
  - Read the browser console and report errors.
- Not checked: other browsers (Firefox, Safari); screen-reader announcements by a real screen reader.

##### Decisions made without asking

- The search still starts on the Search button or Enter, not on every keystroke. This keeps the number of TVMaze requests low (the API limits the rate).
- After clearing, the catalog loads page 1 again (current behaviour). Pages loaded with "Load more" are not kept. Keeping them needs a change in how `App` mounts `ShowResults`.
- No "Clear search" button inside the "no results" message. The × in the input is enough, and a second button would need the query state to move from `SearchForm` to `App`.
- No change to the TVMaze client.

### Code review

У збереженому результаті `/code-review` (2 зауваження; `bff724bd-0a1d-47f1-a308-7e046f98d332.jsonl`, запис 384, 2026-12-10T21:02:39Z):

- **Виправлено:** Escape під час IME-композиції міг стерти весь запит; обробник тепер ігнорує Escape, коли `event.nativeEvent.isComposing`.
- **Виправлено:** для одного елемента використовується однина («1 show», «1 result for “…”») і у видимому лічильнику, і в live-region тексті. У записі зазначено, що ця помилка існувала до фічі 2.

### After review

Після `/code-review` користувач у сесії F2 сказав: «обидва» (запис 399), маючи на увазі два наведені review-findings. Обидва findings потім виправлено: Escape під IME-композицією більше не очищає запит, а однина для лічильників узгоджена в видимому тексті й live region.

### Browser check

- Із результатами: введено `girls`, натиснуто Enter — відобразились картки пошуку.
- Із результатами: введено `twin peaks` — у DOM і live region показано «1 result for “twin peaks”».
- Без результатів: введено `zzzxqqq` і надіслано пошук — показано окремий стан без збігів, зафіксовано знімок екрана.
- Без результатів: окремого DOM-текстового знімка повідомлення в транскрипті немає.
- Натиснуто Escape: поле очищено, повернулись 240 карток і фокус залишився в полі.
- Натиснуто «Clear search» для запиту `girls`: поле очищено, повернулись 240 карток і фокус залишився в полі.
- Перевірено консоль: зафіксовано лише інформаційні повідомлення Vite/React, помилок немає.

## Фіча 3: Світла й темна тема

### Prompt

Додай перемикач світлої і темної теми (з урахуванням системної теми prefers-color-scheme за замовчуванням, якщо користувач ще не робив вибір, та використанням семантичних CSS-змінних/токенів Tailwind і shadcn/ui без захардкоджених кольорів; усі тексти/підписи перемикача — англійською мовою).
Вибрана тема зберігається після перезавантаження сторінки (через localStorage та синхронізується з класом на <html> і властивістю color-scheme, без миготіння світлої теми при старті, якщо обрана темна).
Готово, коли у світлій та темній темах усі елементи інтерфейсу (фон сторінки, картки, поле пошуку, кнопки, тексти, рамки, стани завантаження та помилки) мають достатній контраст і виглядають узгоджено без «битих» кольорів, перемикач доступний з клавіатури та має коректний aria-label, а після перезавантаження сторінки обрана тема зберігається одразу при першому рендері; перевіряється запуском dev-сервера, візуальним оглядом обох тем у браузері, перемиканням режимів, перезавантаженням сторінки з перевіркою збереження стану та відсутності FOUC, а також перевіркою через build і lint.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 3» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan
#### Plan: light/dark theme toggle

##### Context

Now the theme follows only the OS setting: `src/index.css` uses `@custom-variant dark (@media (prefers-color-scheme: dark))` and a `@media` block with the dark tokens. The user cannot choose a theme. We need a toggle that:

- uses the system theme (`prefers-color-scheme`) until the user makes a choice;
- saves the choice in `localStorage` and applies it to `<html>` (class `dark` + `color-scheme`) before the first paint, so there is no flash of the light theme;
- uses only semantic tokens (shadcn CSS variables / Tailwind theme colors), no hard-coded colors;
- is keyboard-accessible, has a correct `aria-label`, and all its text is in English.

User decisions:

- One icon button (Sun/Moon) that switches light ↔ dark. No "System" option in the UI; the system theme applies only while nothing is saved.
- The rating star gets a new semantic token `--rating` instead of `fill-amber-400 text-amber-400`.

##### Steps

1. Write the `Feature 3` section in `NOTES.md` (Prompt, Plan changes, Plan), as the prompt requires.
2. `src/index.css`:
   - Change the dark variant to class-based: `@custom-variant dark (&:where(.dark, .dark *));`.
   - `:root` gets `color-scheme: light;` (instead of `light dark`).
   - Replace `@media (prefers-color-scheme: dark) { :root { … } }` with `.dark { color-scheme: dark; …same tokens… }`. Token values do not change.
   - Add `--rating` to `:root` (amber-600, `oklch(0.666 0.179 58.318)`, ≥ 3:1 on white for an icon) and to `.dark` (amber-400, `oklch(0.828 0.189 84.429)`), and `--color-rating: var(--rating);` in `@theme inline`.
3. `index.html`: a small inline blocking `<script>` in `<head>` (before the module script):
   - read `localStorage.getItem('theme')` in `try/catch` (storage can be blocked);
   - if it is `'light'` or `'dark'`, use it; else use `matchMedia('(prefers-color-scheme: dark)').matches`;
   - `document.documentElement.classList.toggle('dark', isDark)` and `document.documentElement.style.colorScheme = isDark ? 'dark' : 'light'`.
   This runs before the first paint, so a saved dark theme shows immediately.
4. New `src/lib/theme.ts` (shared logic for React):
   - `type Theme = 'light' | 'dark'`, `THEME_STORAGE_KEY = 'theme'` (comment: must match the inline script in `index.html`).
   - `getStoredTheme(): Theme | null`, `getSystemTheme(): Theme`, `applyTheme(theme)` (class + `color-scheme`), `saveTheme(theme)` (`try/catch`).
5. New `src/components/theme-toggle.tsx`:
   - Initial state is read from `<html>` (`classList.contains('dark')`), so it always matches what the inline script set.
   - shadcn `Button` `variant="ghost"` `size="icon"`, `type="button"`, lucide `Moon` in light theme / `Sun` in dark theme (`aria-hidden`).
   - `aria-label` and `title` describe the action: "Switch to dark theme" / "Switch to light theme".
   - Click: apply the other theme, save it, update state.
   - While nothing is saved, a `matchMedia` `change` listener (in `useEffect`, cleaned up) follows OS changes live. After the user's choice, OS changes are ignored.
6. `src/App.tsx`: the header becomes `flex items-start justify-between gap-4`; `<ThemeToggle />` on the right of the title block.
7. `src/components/show-card.tsx`: the star uses `fill-rating text-rating`.
8. Visual audit of both themes in the browser (step "Verification"). If some element has low contrast or a broken color, fix it with existing tokens and list it in "Changes during implementation".

##### Verification

- `npm run lint`, `npm run build`, `npm run format:check`.
- No test framework in the project, so no automated tests.
- `npm run dev`, then in Chrome (Claude in Chrome), for both themes:
  - screenshots of the page: background, cards, posters/fallback, badges, search input, buttons (Search, Clear, Load more), texts, borders, footer link;
  - loading state (patch `window.fetch` with a delay → skeletons) and error state (patch `fetch` to return 500 → destructive alert) in both themes;
  - contrast: read computed colors of main text pairs (foreground/background, muted-foreground on card/muted, destructive text) with JS and compute the ratio;
  - keyboard: Tab to the toggle, Enter and Space switch the theme, focus ring is visible; `aria-label` checked with `read_page`;
  - reload: after choosing dark, reload → `<html class="dark">` and `color-scheme: dark`; the same for light; check `localStorage.theme`;
  - FOUC: check that `<html>` already has the `dark` class when the first module script runs (the inline script runs first), and take a screenshot right after reload;
  - read the browser console and report errors.
- Not checked automatically: the system theme default with a real OS dark/light switch (the extension cannot emulate `prefers-color-scheme`; the user can check it with DevTools → Rendering → "Emulate CSS prefers-color-scheme" after `localStorage.removeItem('theme')`); a true frame-by-frame FOUC check (the user can use DevTools → Performance with CPU throttling); other browsers; real screen readers.

##### Decisions made without asking

- The `aria-label` names the action ("Switch to dark theme"), not the state, and there is no `aria-pressed`; a label that changes together with `aria-pressed` would be read in a confusing way.
- Without a saved choice, the page follows OS theme changes live; after a click, the choice is fixed.
- The theme logic is in a small module + inline script, not a React context: only one component uses it. No new dependency (no `next-themes`).
- The storage key is `theme`.

### Code review

У збереженому результаті `/code-review` (4 зауваження; `c5ff2832-f156-47ba-8508-731990d86612.jsonl`, запис 654, 2026-12-10T21:24:35Z):

- **Виправлено:** коли `localStorage` заблокований, зміна системної теми могла скасувати вибір користувача; вибір тепер зберігається в пам’яті.
- **Виправлено:** тема не синхронізувалася між вкладками; додано обробник `storage`.
- **Виправлено:** системна зміна між виконанням inline-скрипту й монтуванням React могла бути пропущена; компонент під час монтування повторно застосовує ефективну тему.
- **Виправлено:** відсутній `matchMedia` міг спричинити помилку; скрипт і `getSystemTheme` мають fallback на світлу тему, а inline-скрипт захищено від винятків.

### After review

Після `/code-review` користувач у сесії F3 сказав: «виправляй все» (запис 661). Агент виправив усі чотири findings: оброблено заблокований `localStorage`, синхронізацію вкладок, системну зміну між inline-скриптом і React та відсутній `matchMedia`.

### Browser check

- Світла тема: відкрито сторінку в світлій темі за замовчуванням.
- Перемикач: натиснуто Tab — фокус показано на кнопці перемикача.
- Перемикач: натиснуто Enter — увімкнено темну тему; `<html class="dark">`, `color-scheme: dark`, `localStorage.theme=dark`, підпис «Switch to light theme».
- Перемикач: натиснуто Space у темній темі — повернуто світлу тему та відповідний підпис.
- Перезавантаження: темний вибір відновився одразу після перезавантаження.
- Перезавантаження: світлий вибір також відновився після перезавантаження.
- Зроблено й переглянуто знімки обох тем і перевірено вибрані контрастні співвідношення.
- Системне перемикання `prefers-color-scheme` не перевірено неавтоматично.
- Покадрову перевірку FOUC не виконано; не позначено як підтверджене.
- Не перевірено реальні screen reader; діалог деталей у цій фічі ще не існував.

## Фіча 4: Вікно з деталями серіалу

### Prompt

Реалізуй відкриття модального вікна з детальною інформацією про серіал при кліку на його картку в каталозі (візьми за зразок наявний компонент картки серіалу та розшир наявні типи й функції клієнта TVMaze, що вже є в проєкті; для самої модалки використай компонент Dialog з shadcn/ui або доступний семантичний діалог у стилі поточного UI та палітри світлої/темної теми). У модальному вікні відобрази: постер (з fallback-заглушкою, якщо зображення відсутнє), назву серіалу, очищений від HTML-тегів повний опис (summary), рейтинг, статус, дати прем'єри та завершення (якщо є), жанри, мову, середню тривалість епізоду (runtime / averageRuntime), телемережу або стримінгову платформу (network / webChannel), посилання на сторінку шоу на TVMaze (url), а також додатково підвантажувані з TVMaze API (/shows/:id/cast та /shows/:id/seasons або через embed) акторський склад (ім'я актора, роль/персонаж і фото з fallback-заглушкою) і список сезонів (номер сезону, кількість епізодів або роки виходу). Для підвантаження додаткових даних у модалці покажи локальний індикатор завантаження, коректно оброби можливу помилку запиту та скасовуй/ігноруй застарілі запити при швидкому перемиканні між картками. Усі тексти інтерфейсу та підписи полів мають бути англійською мовою, а поля без значень — коректно приховуватися або мати явний fallback без відображення undefined, null чи порожніх рядків.
Готово, коли клік на будь-яку картку серіалу відкриває модальне вікно з детальною інформацією, акторським складом і сезонами вибраного елемента, вікно коректно закривається кнопкою закриття, натисканням клавіші Esc та кліком по оверлею поза межами вікна, у модалці немає значень undefined, null і порожніх полів (навіть для серіалів із неповними даними, без акторів чи сезонів), стани завантаження та помилки для додаткових даних коректно відображаються, а фокус і прокрутка сторінки поводяться коректно в обох темах; перевіряється запуском dev-сервера, візуальним оглядом у браузері на кількох картках (зокрема з неповними даними), перевіркою всіх трьох способів закриття модального вікна та прогоном build і lint.
Перевір результат у браузері: покажи, що перевірив, що побачив і чого не перевірив.
Якщо в консолі є помилки, наведи їх.
Перед планом спитай мене про все, що незрозуміло.
Після затвердження плану спершу створи в NOTES.md розділ «Feature 4» з підрозділами Prompt, Plan changes і Plan.
У Prompt встав цей промпт без змін.
У Plan changes перелічи українською, що я просив змінити в плані, або напиши None.
У Plan встав затверджений план без змін, тільки зроби його заголовки на три рівні нижчими.

### Plan changes

None

### Plan
#### Plan: show details modal with cast and seasons

##### Context

The catalog shows cards (`src/components/show-card.tsx`), but a card does nothing on click. We need a modal with full show details, cast and seasons. The cast and seasons come from an extra TVMaze request. The modal must close with the close button, Esc and an overlay click. It must never show `undefined`, `null` or empty fields. It must work in both themes, with correct focus and page scroll.

The catalog and search responses already contain the full show object (`url`, `language`, `ended`, `runtime`, `averageRuntime`, `network`, `webChannel`). So the main details are shown at once from the card data. Only cast and seasons need a request.

User decisions:

- Cast and seasons load with one request: `GET /shows/:id?embed[]=cast&embed[]=seasons`. One loading state and one error state.
- The whole card opens the modal (click anywhere; Tab + Enter/Space).
- The cast shows the first 12 people, then a "Show all N" button expands the list.
- All UI text is in English.

##### Steps

1. Write the `Feature 4` section in `NOTES.md` (Prompt, Plan changes, Plan), as the prompt requires.
2. Add the shadcn Dialog: `npx shadcn@latest add dialog` → `src/components/ui/dialog.tsx`. It uses the `radix-ui` package that is already installed; no new npm package is expected. If the CLI wants to add one, I stop and ask. The import of `cn` is changed to `from 'cn'`, like in the other `ui` files.
3. `src/lib/tvmaze.ts`:
   - Extend `Show` with `url: string`, `language: string | null`, `ended: string | null`, `runtime: number | null`, `averageRuntime: number | null`, `network: { name: string; country: { name: string } | null } | null`, `webChannel: { name: string } | null`.
   - New types `CastMember` (`person { id, name, image }`, `character { id, name, image }`) and `Season` (`id`, `number`, `name`, `episodeOrder: number | null`, `premiereDate: string | null`, `endDate: string | null`).
   - New `fetchShowExtras(id, signal): Promise<{ cast: CastMember[]; seasons: Season[] }>` using the existing `request()`. A missing or non-array `_embedded.cast` / `_embedded.seasons` becomes `[]`. A response that is not an object throws `unexpectedResponse`.
4. `src/components/show-card.tsx`:
   - New prop `onSelect: (show: Show) => void`.
   - HTML does not allow `<h2>` and `<ul>` inside `<button>`. So the card gets `relative`, and a `<button type="button">` covers the whole card (`absolute inset-0`), with `aria-label="View details: {name}"` and `aria-haspopup="dialog"`. Click anywhere opens the modal; the heading and genre list keep their semantics. Hover style and a visible focus ring on the card (`has-focus-visible:ring-…` with the `ring` token).
   - Export the existing `Poster` as `ShowPoster` so the modal reuses it (same "No poster" fallback).
5. New `src/components/show-details-dialog.tsx`:
   - Props: `show: Show | null`, `open`, `onOpenChange`. shadcn `Dialog` + `DialogContent` (`sm:max-w-3xl`, `max-h-[90dvh] overflow-y-auto`), close button from shadcn (X, sr-only "Close").
   - Top: poster (`ShowPoster`), `DialogTitle` with the name, and the details as a `<dl>`. A row is rendered only when it has a value:
     - Rating (star + `8.5`), Status, Premiered, Ended (dates formatted as "Jun 24, 2013" in UTC; an invalid date hides the row), Genres (badges), Language, Runtime (`runtime ?? averageRuntime` → "60 min"), Network ("HBO (United States)") or Streaming (`webChannel.name`).
     - If the rating is missing, the row says "No rating" (as on the card).
   - Summary: full plain text via `summaryToText`; fallback "No description available."
   - Link "View on TVMaze" (`url`, `target="_blank"`, `rel="noreferrer"`, external-link icon), only when `url` is not empty.
   - `DialogDescription` (sr-only): "Details, cast and seasons for {name}."
   - Focus: on open, focus goes to the dialog container (`onOpenAutoFocus`), so it does not jump to the TVMaze link and the dialog starts at the top. On close, Radix returns focus to the card button.
6. Extras section, in a child component with `key={show.id}`:
   - `useEffect` with `AbortController` calls `fetchShowExtras`; state is set only in `then`/`catch`, and only when the signal is not aborted. A new show or closing the modal aborts the old request, so a slow old response can never replace new data.
   - Loading: `Loader2` spinner + "Loading cast and seasons…" in a block with `aria-busy="true"`.
   - Error: destructive `Alert` "Couldn't load cast and seasons" + the `TvmazeError` message (else a generic text) + "Try again" button (attempt counter, as in `show-results.tsx`).
   - Cast (`<h3>` "Cast"): grid of photo (`person.image.medium`, else `character.image.medium`, else a muted block with the lucide `User` icon), actor name, and "as {character}" when the character name exists. First 12, then "Show all N" / "Show less". Empty: "No cast information."
   - Seasons (`<h3>` "Seasons"): list of "Season {number}", "{n} episode(s)" (if `episodeOrder`), years "2013–2014" or "2013" (from the dates). Empty parts are skipped. Empty: "No season information."
7. `src/components/show-results.tsx`:
   - State `selected: Show | null` and `open: boolean`. Card `onSelect` sets both. `onOpenChange(false)` sets only `open`, so the content stays during the close animation.
   - Render one `<ShowDetailsDialog>` next to the grid.
   - A new search remounts `ShowResults`, which closes the modal.

##### Verification

- `npm run lint`, `npm run build`, `npm run format:check`.
- No test framework in the project, so no automated tests.
- `npm run dev`, then in Chrome (Claude in Chrome), in light and dark themes:
  - Open several cards, including shows with incomplete data (no poster, no network, no cast or no seasons; I find them in the catalog or by search). Screenshots. Search the dialog text for "undefined", "null" and empty `<dd>` elements with JS.
  - Close with the X button, with Esc and with a click on the overlay. After each close, focus is back on the card (`document.activeElement`).
  - Scroll: while open, the page behind does not scroll (`body` has scroll lock); after closing, the scroll position is the same. A long dialog scrolls inside.
  - Keyboard: Tab to a card, Enter and Space open it; Tab stays inside the dialog.
  - Loading state: patch `window.fetch` with a 5 s delay for `/shows/:id?embed` → spinner. Error state: return 500 → alert; restore `fetch`, "Try again" → cast and seasons.
  - Stale requests: delay only the first show's request, open it, close, open a second show → the second show's data stays after the first response arrives; check aborted requests in the network log.
  - "Show all N" on a show with more than 12 cast members.
  - Read the browser console and report errors.
- Not checked: other browsers, real screen readers, touch devices.

##### Decisions made without asking

- The card trigger is a full-size overlay button, not a `<button>` around the content, because HTML does not allow headings and lists inside a button. The behaviour is the same as the chosen option.
- The modal shows the card data at once; only cast and seasons wait for the request.
- No cache of the extras: reopening a show requests it again (one small request).
- No URL change (no `?show=id` deep link).
- Dates are formatted in English (`en`), as all UI text.

### Code review

У збереженому результаті `/code-review` (5 зауважень; `4ad16f34-a2ce-4500-b59e-e12fb86388b6.jsonl`, запис 752, 2026-12-11T07:03:49Z):

- **Виправлено:** відсутній `character` міг спричинити падіння всього застосунку; тип допускає `null`, зображення персонажа читається через optional chaining.
- **Виправлено:** після «Try again» фокус залишався на кнопці, що зникала; його переводять у scroll area діалогу.
- **Виправлено:** користувачам скринрідерів не повідомляли про завершення чи помилку завантаження додаткових даних; додано live region для станів.
- **Виправлено:** повторювані жанри створювали дубльовані React keys; жанри дедуплікуються в діалозі й картці. У review зазначено, що проблема картки існувала до фічі 4.
- **Виправлено:** `Date.UTC` нормалізував неіснуючу дату на кшталт `2013-02-30`; перевіряються складові дати до форматування.

### After review

Після `/code-review` користувач у сесії F4 сказав: «виправляй все» (запис 767). Агент виправив усі п’ять findings: nullable character, фокус після retry, live region, дубльовані жанри та перевірку компонентів дати.

### Browser check

- Відкрито картку Homeland: натиснуто картку — відкрито діалог із деталями серіалу.
- Закриття X: натиснуто кнопку закриття X — стан діалога став `false`.
- Закриття Escape: натиснуто Escape після завершення анімації — стан діалога став `false`.
- Закриття overlay: натиснуто поза межами діалога по оверлею — стан діалога став `false`.
- Після кожного закриття: перевірено повернення фокуса на картку-виклик.
- Перевірено Norrlandsdrömmar з неповними даними: показано fallbacks для відсутніх постера, рейтингу, жанрів, опису й акторського складу, а також сезон без порожніх полів.
- Перевірено DOM: не знайдено `undefined`, `null`, `NaN` чи порожніх `<dd>`.
- Імітовано HTTP 500 для додаткових даних і натиснуто retry: стан помилки й повторне завантаження показано коректно.
- Перевірено mock-актера з `character: null`: застосунок не падає.
- Натиснуто «Show all» для акторів: розгорнуто список до 29 записів.
- Перевірено діалог у світлій і темній темах.
- Не підтверджено stale-запит при швидкому перемиканні між картками.
- Не підтверджено діалог для шоу без сезонів.
- Консоль не містила помилок, окрім очікуваних інформаційних повідомлень Vite/React.
