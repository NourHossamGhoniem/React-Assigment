import { useState } from 'react';
import ConfirmDialog from './ConfirmDialog.jsx';
import { useTrip } from '../context/TripProvider.jsx';
import { TAGS } from '../utils/helpers.js';
import { createLargeTrip } from '../utils/seedData.js';
import { serverSettings } from '../mocks/settings.js';

// Shows search, tag filters, add day, undo/redo and developer tools.
export default function Toolbar({ filters, onFiltersChange }) {
  const { present, actions, canUndo, canRedo, notify } = useTrip();
  const [serverMode, setServerMode] = useState(serverSettings.mode);
  const [confirmSeed, setConfirmSeed] = useState(false);

  // Adds or removes a tag filter.
  function toggleTag(tag) {
    const tags = filters.tags.includes(tag)
      ? filters.tags.filter((t) => t !== tag)
      : [...filters.tags, tag];
    onFiltersChange({ ...filters, tags });
  }

  // Changes the simulated server response.
  function changeServerMode(mode) {
    setServerMode(mode);
    serverSettings.mode = mode;
  }

  // Replaces the trip with 520 demo activities.
  function seed() {
    actions.resetData(createLargeTrip(520));
    setConfirmSeed(false);
    notify('Loaded 520 demo activities.', 'success');
  }

  const dayCount = present.days.filter((d) => !d.isBacklog).length;

  return (
    <section
      aria-label="Toolbar"
      className="flex flex-wrap items-end gap-4 border-b border-primary bg-white px-4 py-3 dark:bg-plum"
    >
      <div>
        <label htmlFor="search" className="block text-xs font-semibold">
          Search activities
        </label>
        <input
          id="search"
          type="search"
          placeholder="e.g. museum"
          value={filters.q}
          onChange={(e) => onFiltersChange({ ...filters, q: e.target.value })}
          className="input w-56"
        />
      </div>

      <fieldset>
        <legend className="text-xs font-semibold">Filter by tag</legend>
        <div className="flex flex-wrap gap-1">
          {TAGS.map((tag) => {
            const active = filters.tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() => toggleTag(tag)}
                className={`rounded-full border px-3 py-1 text-sm font-medium ${
                  active
                    ? 'border-accent bg-accent text-cream dark:border-primary dark:bg-primary dark:text-accent'
                    : 'border-muted text-accent dark:border-cream/70 dark:text-cream'
                }`}
              >
                {tag}
              </button>
            );
          })}
          {(filters.q || filters.tags.length > 0) && (
            <button
              type="button"
              className="px-2 text-sm underline"
              onClick={() => onFiltersChange({ q: '', tags: [] })}
            >
              Clear
            </button>
          )}
        </div>
      </fieldset>

      <div className="flex gap-2">
        <button
          type="button"
          className="btn-primary"
          onClick={() => actions.addDay(`Day ${dayCount + 1}`)}
        >
          + Add day
        </button>
        <button
          type="button"
          className="btn-outline"
          onClick={actions.undo}
          disabled={!canUndo}
          aria-keyshortcuts="Control+Z"
        >
          ↶ Undo
        </button>
        <button
          type="button"
          className="btn-outline"
          onClick={actions.redo}
          disabled={!canRedo}
          aria-keyshortcuts="Control+Y"
        >
          ↷ Redo
        </button>
      </div>

      <div className="ml-auto flex items-end gap-2">
        <div>
          <label htmlFor="server-mode" className="block text-xs font-semibold">
            Simulated server
          </label>
          <select
            id="server-mode"
            value={serverMode}
            onChange={(e) => changeServerMode(e.target.value)}
            className="input"
          >
            <option value="ok">OK (200)</option>
            <option value="500">Fail (HTTP 500)</option>
            <option value="409">Conflict (HTTP 409)</option>
            <option value="network">Network down</option>
          </select>
        </div>
        <button type="button" className="btn-outline" onClick={() => setConfirmSeed(true)}>
          Seed 520 activities
        </button>
      </div>

      {confirmSeed && (
        <ConfirmDialog
          title="Replace trip with demo data?"
          message="This replaces your current trip with 520 generated activities (for performance testing)."
          confirmLabel="Replace"
          onConfirm={seed}
          onCancel={() => setConfirmSeed(false)}
        />
      )}
    </section>
  );
}
