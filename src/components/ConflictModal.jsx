// Shown when the server answers 409 Conflict: compares my version with the
// server version field by field. Loaded lazily (React.lazy) by App.
import { useId, useRef } from 'react';
import { useFocusTrap } from '../hooks/useFocusTrap.js';
import { formatDuration, formatMoney } from '../utils/helpers.js';

const FIELDS = [
  ['title', 'Title'],
  ['notes', 'Notes'],
  ['duration', 'Duration'],
  ['cost', 'Cost'],
  ['dayId', 'Day'],
  ['tags', 'Tags'],
];

export default function ConflictModal({ conflicts, days, currency, onResolve }) {
  const dialogRef = useRef(null);
  const headingId = useId();
  useFocusTrap(dialogRef, () => onResolve('dismiss'));

  function show(field, value) {
    if (field === 'duration') return formatDuration(value);
    if (field === 'cost') return formatMoney(value, currency);
    if (field === 'dayId') return days.find((d) => d.id === value)?.title ?? 'Unknown day';
    if (field === 'tags') return value.join(', ') || 'None';
    return value || '—';
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 text-accent shadow-xl dark:bg-plum dark:text-cream"
      >
        <h2 id={headingId} className="text-xl font-bold">
          Sync conflict
        </h2>
        <p className="mt-1 text-sm">
          This activity was changed on the server while you were editing it. Changed fields are
          highlighted and marked “changed”.
        </p>

        {conflicts.map(({ local, server }) => (
          <table key={local.id} className="mt-4 w-full border-collapse text-left text-sm">
            <caption className="mb-1 text-left font-semibold">{local.title}</caption>
            <thead>
              <tr className="border-b border-muted">
                <th scope="col" className="py-1">
                  Field
                </th>
                <th scope="col" className="py-1">
                  My version (v{local.version})
                </th>
                <th scope="col" className="py-1">
                  Server version (v{server.version})
                </th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map(([field, label]) => {
                const differs = JSON.stringify(local[field]) !== JSON.stringify(server[field]);
                return (
                  <tr key={field} className={differs ? 'bg-primary/40' : ''}>
                    <th scope="row" className="py-1 pr-2 font-semibold">
                      {label}
                      {differs && <span className="ml-1 text-xs">(changed)</span>}
                    </th>
                    <td className="py-1 pr-2">{show(field, local[field])}</td>
                    <td className="py-1">{show(field, server[field])}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ))}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={() => onResolve('server')}>
            Use Server Version
          </button>
          <button type="button" className="btn-primary" onClick={() => onResolve('mine')}>
            Keep My Version
          </button>
        </div>
      </div>
    </div>
  );
}
