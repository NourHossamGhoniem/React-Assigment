// Top bar: trip name, budget vs spend, activity count, sync status and preferences.
import { useMemo } from 'react';
import InlineEditor from './InlineEditor.jsx';
import { useTrip } from '../context/TripProvider.jsx';
import { CURRENCIES, formatMoney, tripTotals } from '../utils/helpers.js';
import { validateBudget } from '../utils/validators.js';

export default function Header({ theme, onToggleTheme, currency, onCurrencyChange }) {
  const { present, hydrated, actions, isOnline, pendingCount, syncing, flush } = useTrip();
  const { trip } = present;

  // Derived data: recalculated only when the itinerary changes.
  const totals = useMemo(() => tripTotals(present), [present]);
  const percent = trip.budget > 0 ? Math.min(100, (totals.cost / trip.budget) * 100) : 0;
  const overBudget = totals.cost > trip.budget;

  return (
    <header className="bg-accent px-4 py-3 text-cream">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div>
          <p className="text-xs tracking-widest text-primary uppercase">Smart Trip Planner</p>
          <h1 className="text-2xl font-bold">
            {hydrated ? (
              <InlineEditor
                value={trip.name}
                label="Trip name"
                onSave={(name) => actions.updateTrip({ name })}
                validate={(v) => (v.trim() ? '' : 'Trip name is required.')}
              />
            ) : (
              'Loading…'
            )}
          </h1>
        </div>

        {hydrated && (
          <div className="min-w-64 flex-1">
            <p className="text-sm">
              Spent <strong>{formatMoney(totals.cost, currency)}</strong> of{' '}
              <InlineEditor
                type="number"
                value={trip.budget}
                display={formatMoney(trip.budget, currency)}
                label="Trip budget in L.E."
                onSave={(budget) => actions.updateTrip({ budget })}
                validate={validateBudget}
                className="font-semibold"
              />{' '}
              · <strong>{totals.count}</strong> scheduled activities
            </p>
            <div
              role="progressbar"
              aria-label="Budget used"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
              className="mt-1 h-2 w-full overflow-hidden rounded-full bg-plum"
            >
              <div
                className={`h-full ${overBudget ? 'bg-secondary' : 'bg-primary'}`}
                style={{ width: `${percent}%` }}
              />
            </div>
            {/* aria-live: screen readers announce the warning when it appears */}
            <p aria-live="assertive" className="mt-1 text-sm font-semibold text-primary">
              {overBudget && `⚠ Over budget by ${formatMoney(totals.cost - trip.budget, currency)}`}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p role="status" className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`inline-block h-3 w-3 rounded-full ${isOnline ? 'bg-primary' : 'bg-secondary'}`}
            />
            {isOnline ? 'Online' : 'Offline'}
            {syncing
              ? ' · Syncing…'
              : pendingCount > 0
                ? ` · ${pendingCount} change(s) waiting`
                : ''}
          </p>
          {pendingCount > 0 && (
            <button type="button" className="btn-primary" onClick={flush} disabled={!isOnline}>
              Sync now
            </button>
          )}
          <label className="flex items-center gap-1">
            Currency
            <select
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value)}
              className="rounded-md border border-cream/70 bg-night px-2 py-1 text-cream"
            >
              {Object.entries(CURRENCIES).map(([code, { label }]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === 'dark'}
            className="rounded-lg border border-cream/70 px-3 py-1"
          >
            {theme === 'dark' ? '☀ Light mode' : '☾ Dark mode'}
          </button>
        </div>
      </div>
    </header>
  );
}
