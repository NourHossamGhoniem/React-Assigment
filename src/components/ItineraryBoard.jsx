// The main workspace: all day columns, the activity modal, confirm dialogs and
// the global keyboard shortcuts.
import {
  Suspense,
  lazy,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import DayColumn from './DayColumn.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useTrip } from '../context/TripProvider.jsx';
import { isTypingTarget, matchesFilters, reuseIfSame, sumActivities } from '../utils/helpers.js';

// Code splitting: the modal's code is downloaded only the first time it opens.
const ActivityDetailModal = lazy(() => import('./ActivityDetailModal.jsx'));

export function ModalFallback({ text }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <p role="status" className="rounded-lg bg-white px-6 py-4 font-semibold text-accent">
        {text}
      </p>
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="flex gap-4 p-4" aria-busy="true">
      <p className="sr-only" role="status">
        Loading your trip…
      </p>
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="w-80 shrink-0 animate-pulse space-y-3 rounded-xl bg-[#efdcc4] p-3 dark:bg-accent"
        >
          <div className="h-6 w-2/3 rounded bg-primary/50" />
          <div className="h-4 w-1/2 rounded bg-primary/30" />
          {[1, 2, 3].map((m) => (
            <div key={m} className="h-24 rounded-lg bg-white/70 dark:bg-plum" />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function ItineraryBoard({ filters, onClearFilters, currency }) {
  const { present, hydrated, actions, announce } = useTrip();
  const [modal, setModal] = useState(null); // { mode: 'view'|'edit'|'create', activityId?, dayId? }
  const [confirm, setConfirm] = useState(null); // { type: 'delete'|'archive', id }
  const [crash, setCrash] = useState(false); // to demo the ErrorBoundary
  const listCache = useRef({});

  // Typing in the search box stays smooth: filtering uses a "deferred" copy of the query.
  const query = useDeferredValue(filters.q);
  const filtersActive = query.trim() !== '' || filters.tags.length > 0;

  const activeDays = useMemo(() => present.days.filter((d) => !d.archived), [present.days]);
  const archivedDays = useMemo(() => present.days.filter((d) => d.archived), [present.days]);

  // Rollups (duration + cost) for each day, from ALL its activities.
  const totalsByDay = useMemo(() => {
    const totals = {};
    for (const day of activeDays) {
      totals[day.id] = sumActivities(day.activityIds.map((id) => present.activities[id]));
    }
    return totals;
  }, [activeDays, present.activities]);

  // Filtered activities of each day. reuseIfSame keeps the old array when nothing
  // changed in that day, so React.memo can skip re-rendering that column.
  const visibleByDay = useMemo(() => {
    const result = {};
    for (const day of activeDays) {
      const list = day.activityIds
        .map((id) => present.activities[id])
        .filter((a) => matchesFilters(a, query, filters.tags));
      result[day.id] = reuseIfSame(listCache.current[day.id], list);
    }
    return result;
  }, [activeDays, present.activities, query, filters.tags]);

  useEffect(() => {
    listCache.current = visibleByDay;
  }, [visibleByDay]);

  const visibleCount = activeDays.reduce((n, d) => n + visibleByDay[d.id].length, 0);
  const totalCount = activeDays.reduce((n, d) => n + d.activityIds.length, 0);

  // Stable callbacks (same function every render) so memoized children don't re-render.
  const openActivity = useCallback((id) => setModal({ mode: 'view', activityId: id }), []);
  const editActivity = useCallback((id) => setModal({ mode: 'edit', activityId: id }), []);
  const addActivity = useCallback((dayId) => setModal({ mode: 'create', dayId }), []);
  const requestDelete = useCallback((id) => setConfirm({ type: 'delete', id }), []);
  const requestArchive = useCallback((id) => setConfirm({ type: 'archive', id }), []);
  const keyboardMove = useCallback(
    (id, direction) => {
      actions.moveByKeyboard(id, direction);
      // keep focus on the moved card (it may now be in another column)
      requestAnimationFrame(() => document.querySelector(`[data-card-main="${id}"]`)?.focus());
    },
    [actions],
  );

  // Global keyboard shortcuts: Ctrl/Cmd+Z undo, Ctrl/Cmd+Y redo, Ctrl/Cmd+N new activity.
  useEffect(() => {
    function handleKeyDown(event) {
      const target = document.activeElement;
      if (isTypingTarget(target) || target?.closest('[aria-modal="true"]')) return;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mod && key === 'z' && !event.shiftKey) {
        event.preventDefault();
        actions.undo();
        announce('Undo');
      } else if (mod && (key === 'y' || (key === 'z' && event.shiftKey))) {
        event.preventDefault();
        actions.redo();
        announce('Redo');
      } else if ((mod || event.altKey) && key === 'n') {
        // Alt+N is a fallback: some browsers reserve Ctrl+N for "new window".
        event.preventDefault();
        const firstDay = activeDays[0];
        if (firstDay) setModal({ mode: 'create', dayId: firstDay.id });
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions, announce, activeDays]);

  // Tell screen-reader users how many results the filters give.
  useEffect(() => {
    if (hydrated && filtersActive) announce(`Showing ${visibleCount} of ${totalCount} activities.`);
  }, [hydrated, filtersActive, visibleCount, totalCount, announce]);

  if (crash) throw new Error('Simulated crash (testing the ErrorBoundary).');
  if (!hydrated) return <BoardSkeleton />;

  function handleSave(fields) {
    if (modal.mode === 'create') {
      actions.addActivity(fields);
      announce(`Added "${fields.title}".`);
    } else {
      actions.updateActivity(modal.activityId, fields);
      announce(`Saved "${fields.title}".`);
    }
    setModal(null);
  }

  function handleConfirm() {
    if (confirm.type === 'delete') {
      announce(`Deleted "${present.activities[confirm.id].title}".`);
      actions.deleteActivity(confirm.id);
    } else {
      actions.archiveDay(confirm.id, true);
      announce('Day archived.');
    }
    setConfirm(null);
  }

  const modalActivity = modal?.activityId ? present.activities[modal.activityId] : null;
  const confirmDay = confirm?.type === 'archive' && present.days.find((d) => d.id === confirm.id);

  return (
    <>
      <p id="card-keyboard-help" className="sr-only">
        Press Enter to view details. Press Alt plus Arrow keys to move the activity between days or
        up and down.
      </p>

      {filtersActive && (
        <div className="mx-4 mt-3 flex items-center gap-3 text-sm">
          <p>
            Showing {visibleCount} of {totalCount} activities.
          </p>
          {visibleCount === 0 && (
            <button type="button" className="btn-outline" onClick={onClearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      {activeDays.length === 0 ? (
        <p className="m-8 rounded-xl border-2 border-dashed border-muted p-8 text-center">
          No day columns yet. Use “+ Add day” in the toolbar to start planning.
        </p>
      ) : (
        <div className="flex items-start gap-4 overflow-x-auto p-4">
          {activeDays.map((day) => (
            <DayColumn
              key={day.id}
              day={day}
              activities={visibleByDay[day.id]}
              totalMinutes={totalsByDay[day.id].minutes}
              totalCost={totalsByDay[day.id].cost}
              totalCount={day.activityIds.length}
              currency={currency}
              filtersActive={filtersActive}
              onRename={actions.renameDay}
              onArchive={requestArchive}
              onAddActivity={addActivity}
              onOpen={openActivity}
              onEdit={editActivity}
              onDelete={requestDelete}
              onMove={actions.moveActivity}
              onKeyboardMove={keyboardMove}
            />
          ))}
        </div>
      )}

      <section
        aria-label="Archived days"
        className="mx-4 mb-6 flex flex-wrap items-center gap-2 text-sm"
      >
        <h2 className="font-semibold">Archived days:</h2>
        {archivedDays.length === 0 && <span>none</span>}
        {archivedDays.map((day) => (
          <button
            key={day.id}
            type="button"
            className="btn-outline"
            onClick={() => actions.archiveDay(day.id, false)}
          >
            Restore “{day.title}”
          </button>
        ))}
        <button type="button" className="btn-outline ml-auto" onClick={() => setCrash(true)}>
          Test error boundary
        </button>
      </section>

      {modal && (modal.mode === 'create' || modalActivity) && (
        <Suspense fallback={<ModalFallback text="Loading activity details…" />}>
          <ActivityDetailModal
            key={`${modal.mode}-${modal.activityId}`}
            mode={modal.mode}
            activity={modalActivity}
            defaultDayId={modal.dayId}
            days={activeDays}
            currency={currency}
            onSave={handleSave}
            onDelete={(id) => {
              setModal(null); // close first so only one focus trap is active
              requestDelete(id);
            }}
            onClose={() => setModal(null)}
          />
        </Suspense>
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.type === 'delete' ? 'Delete activity?' : 'Archive day?'}
          message={
            confirm.type === 'delete'
              ? `“${present.activities[confirm.id]?.title}” will be deleted. You can undo with Ctrl+Z.`
              : `“${confirmDay?.title}” will be hidden from the board. You can restore it later.`
          }
          confirmLabel={confirm.type === 'delete' ? 'Delete' : 'Archive'}
          onConfirm={handleConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </>
  );
}
