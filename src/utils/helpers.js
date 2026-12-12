// Small pure helper functions: ids, time/money formatting, rollups and filters.

export const TAGS = ['Transit', 'Food', 'Sightseeing', 'Hotel', 'Shopping', 'Activity'];

export const OVERPACKED_MINUTES = 720; // 12 hours

// All costs are stored in Egyptian Pounds (L.E.) and converted only for display.
export const CURRENCIES = {
  EGP: { label: 'L.E.', rate: 1 },
  USD: { label: 'USD', rate: 1 / 50 },
  EUR: { label: 'EUR', rate: 1 / 54 },
};

// crypto.randomUUID() returns a standard UUID v4 (built into every modern browser).
export const newId = () => crypto.randomUUID();

export const now = () => new Date().toISOString();

export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatMoney(amountInEgp, currency = 'EGP') {
  const { label, rate } = CURRENCIES[currency];
  const value = (amountInEgp * rate).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (currency === 'USD') return `$${value}`;
  if (currency === 'EUR') return `€${value}`;
  return `${value} ${label}`;
}

// Rollup for one day column: total minutes and total cost.
export function sumActivities(activities) {
  return activities.reduce(
    (total, a) => ({ minutes: total.minutes + a.duration, cost: total.cost + a.cost }),
    { minutes: 0, cost: 0 },
  );
}

// Rollup for the whole trip: only active (not archived) and scheduled (not "ideas") days.
export function tripTotals(present) {
  let cost = 0;
  let count = 0;
  for (const day of present.days) {
    if (day.archived || day.isBacklog) continue;
    for (const id of day.activityIds) {
      cost += present.activities[id].cost;
      count += 1;
    }
  }
  return { cost, count };
}

// Does this activity match the search text and the selected tags?
export function matchesFilters(activity, query, tags) {
  const q = query.trim().toLowerCase();
  const textOk =
    q === '' ||
    activity.title.toLowerCase().includes(q) ||
    activity.notes.toLowerCase().includes(q);
  const tagsOk = tags.length === 0 || tags.some((t) => activity.tags.includes(t));
  return textOk && tagsOk;
}

// Read filters from the URL, e.g. ?q=museum&tag=Food&tag=Transit
export function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return { q: params.get('q') ?? '', tags: params.getAll('tag') };
}

export function writeFiltersToUrl({ q, tags }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  tags.forEach((t) => params.append('tag', t));
  const search = params.toString();
  const url = `${window.location.pathname}${search ? `?${search}` : ''}`;
  if (url !== `${window.location.pathname}${window.location.search}`) {
    window.history.replaceState(null, '', url);
  }
}

// Return the old array if it holds exactly the same items (keeps React.memo effective).
export function reuseIfSame(oldArray, newArray) {
  if (!oldArray || oldArray.length !== newArray.length) return newArray;
  return oldArray.every((item, i) => item === newArray[i]) ? oldArray : newArray;
}

// Compare two versions of the itinerary and list what changed (sent to the server).
export function diffChanges(before, after) {
  const changes = [];
  if (before.trip !== after.trip) {
    changes.push({ kind: 'trip', op: 'upsert', id: after.trip.id, data: after.trip });
  }
  for (const day of after.days) {
    const old = before.days.find((d) => d.id === day.id);
    if (old !== day) changes.push({ kind: 'day', op: 'upsert', id: day.id, data: day });
  }
  for (const day of before.days) {
    if (!after.days.some((d) => d.id === day.id)) {
      changes.push({ kind: 'day', op: 'delete', id: day.id });
    }
  }
  for (const [id, activity] of Object.entries(after.activities)) {
    if (before.activities[id] !== activity) {
      changes.push({ kind: 'activity', op: 'upsert', id, data: activity });
    }
  }
  for (const id of Object.keys(before.activities)) {
    if (!after.activities[id]) changes.push({ kind: 'activity', op: 'delete', id });
  }
  return changes;
}

// Is the keyboard focus inside a text field? (shortcuts must be ignored there)
export function isTypingTarget(element) {
  if (!element) return false;
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable;
}
