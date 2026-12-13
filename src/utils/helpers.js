export const TAGS = ['Transit', 'Food', 'Sightseeing', 'Hotel', 'Shopping', 'Activity'];

export const OVERPACKED_MINUTES = 720;

export const CURRENCIES = {
  EGP: { label: 'L.E.', rate: 1 },
  USD: { label: 'USD', rate: 1 / 50 },
  EUR: { label: 'EUR', rate: 1 / 54 },
};

// Creates a UUID v4.
export const newId = () => crypto.randomUUID();

// Returns the current time as an ISO string.
export const now = () => new Date().toISOString();

// Formats minutes as hours and minutes.
export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

// Formats an amount in the selected currency.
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

// Sums the duration and cost of a list of activities.
export function sumActivities(activities) {
  return activities.reduce(
    (total, a) => ({ minutes: total.minutes + a.duration, cost: total.cost + a.cost }),
    { minutes: 0, cost: 0 },
  );
}

// Sums the cost and count of all scheduled activities in the trip.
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

// Checks if an activity matches the search text and selected tags.
export function matchesFilters(activity, query, tags) {
  const q = query.trim().toLowerCase();
  const textOk =
    q === '' ||
    activity.title.toLowerCase().includes(q) ||
    activity.notes.toLowerCase().includes(q);
  const tagsOk = tags.length === 0 || tags.some((t) => activity.tags.includes(t));
  return textOk && tagsOk;
}

// Reads the search text and tags from the URL.
export function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return { q: params.get('q') ?? '', tags: params.getAll('tag') };
}

// Writes the search text and tags to the URL.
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

// Returns the old array if it has the same items as the new one.
export function reuseIfSame(oldArray, newArray) {
  if (!oldArray || oldArray.length !== newArray.length) return newArray;
  return oldArray.every((item, i) => item === newArray[i]) ? oldArray : newArray;
}

// Lists the changes between two versions of the itinerary.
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

// Checks if an element is a text field.
export function isTypingTarget(element) {
  if (!element) return false;
  const tag = element.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || element.isContentEditable;
}
