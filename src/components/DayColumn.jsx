import { memo, useState } from 'react';
import ActivityCard, { CARD_HEIGHT } from './ActivityCard.jsx';
import InlineEditor from './InlineEditor.jsx';
import { OVERPACKED_MINUTES, formatDuration, formatMoney } from '../utils/helpers.js';
import { validateDayTitle } from '../utils/validators.js';

const VIRTUALIZE_AFTER = 30;
const LIST_HEIGHT = 560;
const OVERSCAN = 3;

// Renders one day column with its totals and activity cards.
function DayColumn({
  day,
  activities,
  totalMinutes,
  totalCost,
  totalCount,
  currency,
  filtersActive,
  onRename,
  onArchive,
  onAddActivity,
  onOpen,
  onEdit,
  onDelete,
  onMove,
  onKeyboardMove,
}) {
  const [isOver, setIsOver] = useState(false);
  const [overCardId, setOverCardId] = useState(null);
  const [scrollTop, setScrollTop] = useState(0);

  const overpacked = totalMinutes > OVERPACKED_MINUTES;
  const virtualized = activities.length > VIRTUALIZE_AFTER;

  // Highlights the column and the card under the dragged card.
  function handleDragOver(event) {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setIsOver(true);
    const card = event.target.closest('[data-activity-id]');
    setOverCardId(card ? card.dataset.activityId : null);
  }

  // Removes the highlight when the drag leaves the column.
  function handleDragLeave(event) {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setIsOver(false);
      setOverCardId(null);
    }
  }

  // Moves the dropped card into this column.
  function handleDrop(event) {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/plain');
    const card = event.target.closest('[data-activity-id]');
    if (id) onMove(id, day.id, card ? card.dataset.activityId : null);
    setIsOver(false);
    setOverCardId(null);
  }

  let start = 0;
  let end = activities.length;
  if (virtualized) {
    start = Math.max(0, Math.floor(scrollTop / CARD_HEIGHT) - OVERSCAN);
    end = Math.min(
      activities.length,
      Math.ceil((scrollTop + LIST_HEIGHT) / CARD_HEIGHT) + OVERSCAN,
    );
  }
  const rendered = activities.slice(start, end);

  return (
    <section aria-label={day.title} className="w-80 shrink-0">
      <div
        role="presentation"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-col rounded-xl p-3 transition-colors ${
          isOver ? 'bg-primary/40 ring-4 ring-secondary' : 'bg-[#efdcc4] dark:bg-accent'
        }`}
      >
        <header className="mb-2 space-y-1">
          <h2 className="text-lg font-bold">
            <InlineEditor
              value={day.title}
              label="Day name"
              onSave={(title) => onRename(day.id, title)}
              validate={validateDayTitle}
            />
          </h2>
          {day.isBacklog && <p className="text-xs">Ideas are not counted in the trip total.</p>}
          <p className="text-sm font-medium">
            <span className="sr-only">Day total: </span>
            {formatDuration(totalMinutes)} · {formatMoney(totalCost, currency)} · {totalCount}{' '}
            {totalCount === 1 ? 'activity' : 'activities'}
          </p>
          {overpacked && (
            <p
              role="status"
              className="rounded bg-secondary px-2 py-1 text-sm font-semibold text-white"
            >
              <span aria-hidden="true">⚠ </span>Overpacked day: more than 12 hours scheduled
            </p>
          )}
          <div className="flex gap-2 pt-1">
            <button type="button" className="btn-primary" onClick={() => onAddActivity(day.id)}>
              + Activity
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => onArchive(day.id)}
              aria-label={`Archive ${day.title}`}
            >
              Archive
            </button>
          </div>
        </header>

        {activities.length === 0 ? (
          <p className="rounded-lg border-2 border-dashed border-muted p-4 text-center text-sm dark:border-cream/70">
            {filtersActive
              ? 'No activities in this day match your filters.'
              : 'No activities yet. Add one, or drag a card here.'}
          </p>
        ) : (
          <div
            className="overflow-y-auto"
            style={{ maxHeight: LIST_HEIGHT }}
            onScroll={virtualized ? (e) => setScrollTop(e.currentTarget.scrollTop) : undefined}
          >
            <ul
              aria-label={`Activities in ${day.title}`}
              className="relative pb-8"
              style={virtualized ? { height: activities.length * CARD_HEIGHT + 32 } : undefined}
            >
              {rendered.map((activity, i) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  currency={currency}
                  top={virtualized ? (start + i) * CARD_HEIGHT : null}
                  position={start + i + 1}
                  total={activities.length}
                  isDropTarget={overCardId === activity.id}
                  onOpen={onOpen}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onKeyboardMove={onKeyboardMove}
                />
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

export default memo(DayColumn);
