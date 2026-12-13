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

const ActivityDetailModal = lazy(() => import('./ActivityDetailModal.jsx'));

// Shows a loading message while a modal is loading.
export function ModalFallback({ text }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <p role="status" className="rounded-lg bg-white px-6 py-4 font-semibold text-accent">
        {text}
      </p>
    </div>
  );
}

// Shows placeholder columns while the trip is loading.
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

// Renders all day columns, modals and keyboard shortcuts.
export default function ItineraryBoard({ filters, onClearFilters, currency }) {
  const { present, hydrated, actions, announce } = useTrip();
  const [modal, setModal] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [crash, setCrash] = useState(false);
  const listCache = useRef({});

  const query = useDeferredValue(filters.q);
  const filtersActive = query.trim() !== '' || filters.tags.length > 0;

  const activeDays = useMemo(() => present.days.filter((d) => !d.archived), [present.days]);
  const archivedDays = useMemo(() => present.days.filter((d) => d.archived), [present.days]);

  // Calculates the duration and cost of each day.
  const totalsByDay = useMemo(() => {
    const totals = {};
    for (const day of activeDays) {
      totals[day.id] = sumActivities(day.activityIds.map((id) => present.activities[id]));
    }
    return totals;
  }, [activeDays, present.activities]);

  // Filters the activities of each day.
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

  // Opens an activity in view mode.
  const openActivity = useCallback((id) => setModal({ mode: 'view', activityId: id }), []);
  // Opens an activity in edit mode.
  const editActivity = useCallback((id) => setModal({ mode: 'edit', activityId: id }), []);
  // Opens the form to add an activity to a day.
  const addActivity = useCallback((dayId) => setModal({ mode: 'create', dayId }), []);
  // Asks to confirm deleting an activity.
  const requestDelete = useCallback((id) => setConfirm({ type: 'delete', id }), []);
  // Asks to confirm archiving a day.
  const requestArchive = useCallback((id) => setConfirm({ type: 'archive', id }), []);
  // Moves a card with the keyboard and keeps focus on it.
  const keyboardMove = useCallback(
    (id, direction) => {
      actions.moveByKeyboard(id, direction);
      requestAnimationFrame(() => document.querySelector(`[data-card-main="${id}"]`)?.focus());
    },
    [actions],
  );

  useEffect(() => {
    // Handles the undo, redo and new activity shortcuts.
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
        event.preventDefault();
        const firstDay = activeDays[0];
        if (firstDay) setModal({ mode: 'create', dayId: firstDay.id });
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions, announce, activeDays]);

  useEffect(() => {
    if (hydrated && filtersActive) announce(`Showing ${visibleCount} of ${totalCount} activities.`);
  }, [hydrated, filtersActive, visibleCount, totalCount, announce]);

  if (crash) throw new Error('Simulated crash (testing the ErrorBoundary).');
  if (!hydrated) return <BoardSkeleton />;

  // Adds or updates an activity from the modal.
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

  // Deletes the activity or archives the day after confirmation.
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
              setModal(null);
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
