# Performance – 520 activity dataset

**Evidence**

- `performance-trace.json`: Chrome Performance trace recorded with the 520-card dataset (open it in Chrome DevTools → Performance → _Load profile_).
- `performance-metrics.json`: measured time from each interaction until the browser painted it.
- `screenshots/board-520.png`: the board with the seeded dataset.

| Interaction (520 activities, 11 columns) | Time to paint |
| ---------------------------------------- | ------------- |
| Type one character in search             | ~24 ms        |
| Type the full query "museum"             | ~24 ms        |
| Toggle the "Food" tag filter             | ~50–130 ms    |
| Drag & drop a card to another day        | ~54 ms        |

Only **88 of the 520 cards** are in the DOM at any time (about 1,100 DOM nodes in total).

## Analysis (≈200 words)

With 520 cards there are two render bottlenecks. First, **rendering every card**: each card has about 15 DOM nodes, so drawing all of them would mount about 8,000 nodes on the first paint and on every filter change. Second, **cascading re-renders**: an edit creates a new `activities` object (immutable update). Without care, every column gets a new array prop and re-renders all of its cards, even when only one card changed.

Applied optimizations:

1. **Custom windowing** (`DayColumn`). Columns with more than 30 cards use a fixed card height (112 px). They render only the cards inside the 560 px viewport, plus 3 overscan cards above and below. This cut the DOM to 88 cards.
2. **`React.memo` on `ActivityCard` and `DayColumn`**, with stable callbacks. All `onEdit`, `onDelete`, `onMove` and `onOpen` handlers come from `useCallback` or from a `useMemo`-created actions object, so their identity never changes.
3. **`reuseIfSame`** (structural sharing). After filtering, a column keeps its old array when its items did not change, so `React.memo` skips sibling columns during a single-card edit.
4. **`useMemo`** for per-day rollups and filtered lists, and **`useDeferredValue`** for the search query, so typing stays responsive.
5. **Code splitting**: the two modals are separate lazy chunks, so they are not part of the initial bundle.

The remaining cost is mostly style recalculation when the filter changes many columns at once, which is expected.
