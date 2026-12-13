const TRIP_KEY = 'smart-trip-planner:data';
const PREFS_KEY = 'smart-trip-planner:prefs';

// Loads the saved trip data from localStorage.
export function loadTripData() {
  return new Promise((resolve) => {
    try {
      const raw = localStorage.getItem(TRIP_KEY);
      resolve(raw ? JSON.parse(raw) : null);
    } catch {
      resolve(null);
    }
  });
}

// Saves the trip data to localStorage.
export function saveTripData(data) {
  try {
    localStorage.setItem(TRIP_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('Could not save trip data', error);
  }
}

// Deletes the saved trip data.
export function clearTripData() {
  localStorage.removeItem(TRIP_KEY);
}

// Loads the saved theme and currency.
export function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {};
  } catch {
    return {};
  }
}

// Saves the theme and currency.
export function savePrefs(prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}
