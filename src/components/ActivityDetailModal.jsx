import { useEffect, useId, useRef, useState } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import { TAGS, formatDuration, formatMoney } from '../utils/helpers.js';
import { validateActivity } from '../utils/validators.js';

// Converts an activity into form values.
function toForm(activity, defaultDayId) {
  if (!activity) {
    return { title: '', notes: '', duration: '60', cost: '0', tags: [], dayId: defaultDayId };
  }
  return {
    title: activity.title,
    notes: activity.notes,
    duration: String(activity.duration),
    cost: String(activity.cost),
    tags: activity.tags,
    dayId: activity.dayId,
  };
}

// Shows, creates or edits an activity in a modal.
export default function ActivityDetailModal({
  mode: initialMode,
  activity,
  defaultDayId,
  days,
  currency,
  onSave,
  onDelete,
  onClose,
}) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState(() => toForm(activity, defaultDayId));
  const [errors, setErrors] = useState({});
  const dialogRef = useRef(null);
  const titleInputRef = useRef(null);
  const headingId = useId();
  const id = useId();
  useFocusTrap(dialogRef, onClose);

  useEffect(() => {
    if (mode !== 'view') titleInputRef.current?.focus();
  }, [mode]);

  // Updates one form field.
  const update = (field) => (event) => setForm({ ...form, [field]: event.target.value });

  // Adds or removes a tag in the form.
  function toggleTag(tag) {
    const tags = form.tags.includes(tag) ? form.tags.filter((t) => t !== tag) : [...form.tags, tag];
    setForm({ ...form, tags });
  }

  // Validates the form and saves the activity.
  function handleSubmit(event) {
    event.preventDefault();
    const found = validateActivity(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onSave({
      title: form.title.trim(),
      notes: form.notes.trim(),
      duration: Number(form.duration),
      cost: Number(form.cost),
      tags: form.tags,
      dayId: form.dayId,
    });
  }

  const heading =
    mode === 'create' ? 'New activity' : mode === 'edit' ? 'Edit activity' : activity.title;
  // Returns the title of a day.
  const dayName = (dayId) => days.find((d) => d.id === dayId)?.title ?? 'Archived day';

  // Returns the id and aria props for a form field.
  const fieldProps = (field) => ({
    id: `${id}-${field}`,
    'aria-invalid': errors[field] ? 'true' : 'false',
    'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined,
  });
  // Renders the error message of a form field.
  const errorText = (field) =>
    errors[field] && (
      <p
        id={`${id}-${field}-error`}
        className="mt-1 text-sm font-medium text-red-800 dark:text-red-200"
      >
        {errors[field]}
      </p>
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 text-accent shadow-xl dark:bg-plum dark:text-cream"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={headingId} className="text-xl font-bold">
            {heading}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded px-2 text-xl"
          >
            ×
          </button>
        </div>

        {mode === 'view' ? (
          <>
            <dl className="mt-4 grid grid-cols-3 gap-y-2 text-sm">
              <dt className="font-semibold">Day</dt>
              <dd className="col-span-2">{dayName(activity.dayId)}</dd>
              <dt className="font-semibold">Duration</dt>
              <dd className="col-span-2">{formatDuration(activity.duration)}</dd>
              <dt className="font-semibold">Estimated cost</dt>
              <dd className="col-span-2">{formatMoney(activity.cost, currency)}</dd>
              <dt className="font-semibold">Tags</dt>
              <dd className="col-span-2">{activity.tags.join(', ') || 'None'}</dd>
              <dt className="font-semibold">Notes</dt>
              <dd className="col-span-2 whitespace-pre-wrap">{activity.notes || 'No notes'}</dd>
              <dt className="font-semibold">Version</dt>
              <dd className="col-span-2">
                v{activity.version}, last modified{' '}
                {new Date(activity.lastModifiedAt).toLocaleString()}
              </dd>
            </dl>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="btn-danger" onClick={() => onDelete(activity.id)}>
                Delete
              </button>
              <button type="button" className="btn-primary" onClick={() => setMode('edit')}>
                Edit
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
            {Object.keys(errors).length > 0 && (
              <p role="alert" className="rounded bg-secondary px-3 py-2 text-sm text-white">
                Please fix the highlighted fields.
              </p>
            )}
            <div>
              <label htmlFor={`${id}-title`} className="block text-sm font-semibold">
                Title *
              </label>
              <input
                ref={titleInputRef}
                {...fieldProps('title')}
                className="input w-full"
                value={form.title}
                onChange={update('title')}
              />
              {errorText('title')}
            </div>
            <div>
              <label htmlFor={`${id}-notes`} className="block text-sm font-semibold">
                Notes / description
              </label>
              <textarea
                {...fieldProps('notes')}
                className="input w-full"
                rows={3}
                value={form.notes}
                onChange={update('notes')}
              />
              {errorText('notes')}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor={`${id}-duration`} className="block text-sm font-semibold">
                  Duration (minutes)
                </label>
                <input
                  {...fieldProps('duration')}
                  type="number"
                  min="0"
                  step="5"
                  className="input w-full"
                  value={form.duration}
                  onChange={update('duration')}
                />
                {errorText('duration')}
              </div>
              <div>
                <label htmlFor={`${id}-cost`} className="block text-sm font-semibold">
                  Estimated cost (L.E.)
                </label>
                <input
                  {...fieldProps('cost')}
                  type="number"
                  min="0"
                  step="0.01"
                  className="input w-full"
                  value={form.cost}
                  onChange={update('cost')}
                />
                {errorText('cost')}
              </div>
            </div>
            <div>
              <label htmlFor={`${id}-day`} className="block text-sm font-semibold">
                Day
              </label>
              <select
                id={`${id}-day`}
                className="input w-full"
                value={form.dayId}
                onChange={update('dayId')}
              >
                {days.map((day) => (
                  <option key={day.id} value={day.id}>
                    {day.title}
                  </option>
                ))}
              </select>
            </div>
            <fieldset>
              <legend className="text-sm font-semibold">Category tags</legend>
              <div className="mt-1 flex flex-wrap gap-3">
                {TAGS.map((tag) => (
                  <label key={tag} className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      checked={form.tags.includes(tag)}
                      onChange={() => toggleTag(tag)}
                    />
                    {tag}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                {mode === 'create' ? 'Add activity' : 'Save changes'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
