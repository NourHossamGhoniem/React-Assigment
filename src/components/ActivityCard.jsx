import { memo } from 'react';
import { formatDuration, formatMoney } from '../utils/helpers.js';

export const CARD_HEIGHT = 112;

const KEY_TO_DIRECTION = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

// Renders one activity card.
function ActivityCard({
  activity,
  currency,
  top,
  position,
  total,
  isDropTarget,
  onOpen,
  onEdit,
  onDelete,
  onKeyboardMove,
}) {
  // Stores the dragged card id when a drag starts.
  function handleDragStart(event) {
    event.dataTransfer.setData('text/plain', activity.id);
    event.dataTransfer.effectAllowed = 'move';
  }

  // Moves the card with Alt + Arrow keys.
  function handleKeyDown(event) {
    const direction = KEY_TO_DIRECTION[event.key];
    if (event.altKey && direction) {
      event.preventDefault();
      onKeyboardMove(activity.id, direction);
    }
  }

  const style =
    top === null
      ? undefined
      : { position: 'absolute', top, left: 0, right: 0, height: CARD_HEIGHT };

  return (
    <li
      data-activity-id={activity.id}
      aria-posinset={position}
      aria-setsize={total}
      style={style}
      className="px-1 pb-2"
    >
      <div
        role="presentation"
        draggable="true"
        onDragStart={handleDragStart}
        className={`flex h-[104px] cursor-grab flex-col justify-between rounded-lg border-l-4 border-primary bg-white p-2 shadow-sm active:cursor-grabbing dark:bg-plum ${
          isDropTarget ? 'border-t-4 border-t-secondary' : ''
        }`}
      >
        <button
          type="button"
          data-card-main={activity.id}
          onClick={() => onOpen(activity.id)}
          onKeyDown={handleKeyDown}
          aria-describedby="card-keyboard-help"
          className="truncate rounded text-left font-semibold"
        >
          {activity.title}
        </button>
        <p className="text-xs text-muted dark:text-cream">
          {formatDuration(activity.duration)} · {formatMoney(activity.cost, currency)}
        </p>
        <div className="flex items-center justify-between gap-1">
          <ul className="flex gap-1 overflow-hidden" aria-label="Tags">
            {activity.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-primary px-2 text-xs font-medium text-accent"
              >
                {tag}
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 gap-1">
            <button
              type="button"
              onClick={() => onEdit(activity.id)}
              aria-label={`Edit ${activity.title}`}
              className="rounded px-1.5 text-sm hover:bg-cream dark:hover:bg-night"
            >
              ✎
            </button>
            <button
              type="button"
              onClick={() => onDelete(activity.id)}
              aria-label={`Delete ${activity.title}`}
              className="rounded px-1.5 text-sm hover:bg-cream dark:hover:bg-night"
            >
              🗑
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}

export default memo(ActivityCard);
