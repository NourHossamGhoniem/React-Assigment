// localStorage persistence. The whole itinerary + the offline queue is saved as
// one JSON string, so the app can start and work without any network.
const TRIP_KEY = 'smart-trip-planner:data';
const PREFS_KEY = 'smart-trip-planner:prefs';

// Returns a Promise so it behaves like an async database (e.g. IndexedDB),
// which lets the UI show a loading skeleton during hydration.
export function loadTripData() {
  return new Promise((resolve) => {
    try {
      const raw = localStorage.getItem(TRIP_KEY);
      resolve(raw ? JSON.parse(raw) : null);
    } catch {
      resolve(null); // corrupted data -> start fresh
    }
  });
}

export function saveTripData(data) {
  try {
    localStorage.setItem(TRIP_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('Could not save trip data', error);
  }
}

export function clearTripData() {
  localStorage.removeItem(TRIP_KEY);
}

export function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {};
  } catch {
    return {};
  }
}

export function savePrefs(prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}
