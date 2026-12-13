// App shell: UI preferences (theme, currency), URL-synced filters and layout.
import { Suspense, lazy, useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import Toolbar from './components/Toolbar.jsx';
import ItineraryBoard, { ModalFallback } from './components/ItineraryBoard.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Toast from './components/Toast.jsx';
import { useTrip } from './context/TripProvider.jsx';
import { loadPrefs, savePrefs } from './services/storage.js';
import { readFiltersFromUrl, writeFiltersToUrl } from './utils/helpers.js';

const ConflictModal = lazy(() => import('./components/ConflictModal.jsx'));

export default function App() {
  const { present, conflict, resolveConflict, announcement } = useTrip();

  // UI preferences: local state (not trip data), remembered in localStorage.
  const [theme, setTheme] = useState(() => loadPrefs().theme ?? 'light');
  const [currency, setCurrency] = useState(() => loadPrefs().currency ?? 'EGP');
  // Filters start from the URL, so a shared/refreshed link keeps the same view.
  const [filters, setFilters] = useState(readFiltersFromUrl);

  // Apply the theme class on <html> (Tailwind "dark:" styles depend on it).
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    return () => document.documentElement.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    savePrefs({ theme, currency });
  }, [theme, currency]);

  // State -> URL
  useEffect(() => {
    writeFiltersToUrl(filters);
  }, [filters]);

  // URL -> State (browser back/forward buttons)
  useEffect(() => {
    const onPopState = () => setFilters(readFiltersFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return (
    <div className="min-h-screen">
      <a
        href="#workspace"
        className="sr-only rounded bg-primary px-3 py-2 font-semibold text-accent focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
      >
        Skip to itinerary
      </a>
      <Header
        theme={theme}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        currency={currency}
        onCurrencyChange={setCurrency}
      />
      <Toolbar filters={filters} onFiltersChange={setFilters} />

      <main id="workspace">
        {/* Screen-reader announcements (moves, filters, undo...) */}
        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>
        <ErrorBoundary>
          <ItineraryBoard
            filters={filters}
            onClearFilters={() => setFilters({ q: '', tags: [] })}
            currency={currency}
          />
        </ErrorBoundary>
      </main>

      {conflict && (
        <Suspense fallback={<ModalFallback text="Loading conflict details…" />}>
          <ConflictModal
            conflicts={conflict.conflicts}
            days={present.days}
            currency={currency}
            onResolve={resolveConflict}
          />
        </Suspense>
      )}

      <Toast />
    </div>
  );
}
