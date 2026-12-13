# Smart Trip & Itinerary Planner

An offline-first trip planner built with **React 19 + Vite + Tailwind CSS**. Features:

- Day columns with live time and budget rollups.
- Custom HTML5 drag & drop.
- URL-synced filters.
- Undo / redo.
- Optimistic updates against a Mock Service Worker (MSW) backend, with rollback and conflict resolution.

Color palette: **Amber Twilight**: primary `#E39A4B`, secondary `#B8543F`, accent `#3D2545`, neutral `#F8EBD9`.

## Setup

```bash
npm install
npm run dev        # development server  -> http://localhost:5173
npm run build      # production build (code-split chunks in dist/)
npm run preview    # serve the production build -> http://localhost:4173
npm run lint       # ESLint (react, react-hooks, jsx-a11y strict) - 0 errors
npm run format     # Prettier
```

### Seeding the 500+ activity dataset

Click **"Seed 520 activities"** in the toolbar and confirm. This replaces the trip with 520 generated activities spread over 1 ideas column and 10 days (`src/utils/seedData.js`). The data is saved to localStorage, so it is still there after a refresh. Every column then has more than 30 cards, so every column is virtualized.

### Docs / audits (`docs/`)

| File                                               | What                                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------------- |
| `axe-report.md` / `.json`                          | axe-core audit: **0 critical / serious issues** (`npm run audit:a11y`) |
| `performance.md`, `performance-trace.json`         | Chrome trace with 520 cards + analysis (`npm run perf`)                |
| `screenshots/build-output.png`, `build-output.txt` | `npm run build` output showing the split chunks                        |
| `screenshots/*.png`                                | App in light / dark mode and with 520 cards                            |

The two audit scripts need the preview server running (`npm run build && npm run preview`). They use the installed Google Chrome; set `CHROME_PATH` if Chrome is installed somewhere else.

### Trying the features

- **Server simulation** (toolbar dropdown): `OK`, `HTTP 500` (the change rolls back and a toast appears), `HTTP 409` (opens the ConflictModal), and `Network down` (changes are queued).
- **Offline**: DevTools → Network → Offline. Edits are queued ("N change(s) waiting"). When you go back online they sync right away; a timer also retries every 45 s.
- **Shortcuts**: `Ctrl/Cmd+Z` undo, `Ctrl/Cmd+Y` redo, `Ctrl/Cmd+N` new activity. Chrome reserves Ctrl+N for a new window, so `Alt+N` also works. Shortcuts are ignored while typing in a field.
- **Keyboard moving**: focus a card title, then press `Alt+←/→` to change the day or `Alt+↑/↓` to reorder.
- **URL filters**: e.g. `/?q=museum&tag=Food`.

## Architecture & Engineering Trade-offs

**Component hierarchy.** `main.jsx` starts MSW, then renders `TripProvider → App`. `App` holds the UI preferences (theme, currency) and the filters, and renders `Header`, `Toolbar` and the workspace. The workspace is `ErrorBoundary → ItineraryBoard → DayColumn → ActivityCard`. `ActivityDetailModal` and `ConflictModal` are loaded with `React.lazy` inside `Suspense`. Columns and cards never read the context. They get everything as props, so `React.memo` can skip them.

**State.** All trip data (trip, days, activities, offline queue) lives in one `useReducer` inside `TripProvider`. The reducer is pure: action creators build ids (`crypto.randomUUID`, a UUID v4) and timestamps _before_ dispatching. Because it is pure, `commit()` can call `tripReducer` itself to preview the next state. Then `diffChanges(before, after)` lists the changed entities by reference comparison, and those changes are sent to the server. Undo/redo is a `past / present / future` stack inside the same reducer, limited to 50 steps. Transient UI state (open modal, drag-over highlight, inline edit drafts, scroll position) stays in local `useState`. State is saved to localStorage after every change. On startup, a hydration effect shows skeletons until the data has loaded.

**URL sync.** Filters are normal state, initialized from `URLSearchParams`. An effect writes them back with `history.replaceState` (no history spam), and a `popstate` listener reads them again on back/forward. Filters only hide cards. They never change the stored trip, and the day totals are always computed from all activities.

**Optimistic rollback flow.** `commit(action)`:

1. Keeps a snapshot of the current itinerary.
2. Dispatches the action, so the UI and rollups update immediately.
3. POSTs the changes to `/api/changes`.

What happens next depends on the response:

- **Success:** the server's copies are merged (Last-Write-Wins by `lastModifiedAt` / `version`).
- **HTTP 500:** `REVERT` restores only the entities that request touched, and a Toast explains what happened.
- **HTTP 409:** opens `ConflictModal` with a field-by-field diff. "Keep My Version" re-sends with `force`; "Use Server Version" applies the server copy.
- **Network failure:** the changes go into the persisted `pending` queue. The queue is flushed by the `online` event and by a 45 s interval.

**Performance.** There are three main techniques:

- Custom windowing for columns with more than 30 cards (fixed 112 px rows, overscan of 3).
- `React.memo` cards and columns with stable `useCallback` handlers.
- `reuseIfSame`, which returns the previous filtered array when a column's items did not change.

`useDeferredValue` keeps search typing smooth. With 520 activities only about 88 cards are mounted (see `docs/performance.md`).

**Trade-offs.** localStorage was chosen over IndexedDB for simplicity. It is synchronous, but the data is about 200 KB, and the storage API is still async (`Promise`) so it could be swapped later. Undo history is not persisted. Virtualization needs a fixed card height, so notes appear only in the detail modal. The MSW "server" is in-memory, so it forgets its data on reload, but upserts recreate it.

**Debugging challenge.** At first, a 500 rollback restored the _entire_ snapshot taken before the failed request. While testing, I switched the server to "HTTP 500" while an earlier request was still in flight (800 ms latency). That older request failed too, and its rollback overwrote a newer, unrelated move, so cards "jumped back" twice. The fix was to send the list of changed entities with `REVERT` and restore only those from the snapshot (`revertChanges` in `tripReducer.js`). Newer edits now survive an older request's failure.

## Accessibility

- Focus is trapped in all three dialogs (`useFocusTrap`): Tab cycles inside the dialog, Esc closes it, and focus returns to where it was.
- Labelled landmarks, a skip link, and `aria-live` announcements for moves, filter results, undo and budget warnings.
- An accessible "Overpacked day" warning (text, not just color).
- All color pairs meet WCAG AA (checked with axe-core in both themes).
