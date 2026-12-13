const HISTORY_LIMIT = 50;

export const initialState = {
  hydrated: false,
  past: [],
  present: { trip: { id: '', name: '', budget: 0 }, days: [], activities: {} },
  future: [],
  pending: [],
};

// Increases the version and updates the last-modified time.
const touch = (entity, time) => ({ ...entity, version: entity.version + 1, lastModifiedAt: time });

// Checks if two id lists are equal.
const sameIds = (a, b) => a.length === b.length && a.every((id, i) => id === b[i]);

// Updates one day with new values.
function updateDay(present, dayId, changes, time) {
  return {
    ...present,
    days: present.days.map((d) => (d.id === dayId ? touch({ ...d, ...changes }, time) : d)),
  };
}

// Moves an activity before another card, or to the end of a day.
function placeActivity(present, id, toDayId, beforeId, time) {
  const activity = present.activities[id];
  if (beforeId === id) return present;

  const days = present.days.map((day) => {
    let ids = day.activityIds.filter((x) => x !== id);
    if (day.id === toDayId) {
      const index = beforeId ? ids.indexOf(beforeId) : -1;
      ids = index === -1 ? [...ids, id] : [...ids.slice(0, index), id, ...ids.slice(index)];
    }
    return sameIds(ids, day.activityIds) ? day : touch({ ...day, activityIds: ids }, time);
  });

  const moved =
    activity.dayId === toDayId ? activity : touch({ ...activity, dayId: toDayId }, time);
  return { ...present, days, activities: { ...present.activities, [id]: moved } };
}

// Applies itinerary edits (add, rename, archive, update, delete, move).
function itineraryReducer(present, action) {
  switch (action.type) {
    case 'UPDATE_TRIP':
      return { ...present, trip: touch({ ...present.trip, ...action.fields }, action.time) };

    case 'ADD_DAY':
      return { ...present, days: [...present.days, action.day] };

    case 'RENAME_DAY':
      return updateDay(present, action.dayId, { title: action.title }, action.time);

    case 'ARCHIVE_DAY':
      return updateDay(present, action.dayId, { archived: action.archived }, action.time);

    case 'ADD_ACTIVITY': {
      const { activity } = action;
      const withActivity = {
        ...present,
        activities: { ...present.activities, [activity.id]: activity },
      };
      const day = present.days.find((d) => d.id === activity.dayId);
      return updateDay(
        withActivity,
        activity.dayId,
        { activityIds: [...day.activityIds, activity.id] },
        action.time,
      );
    }

    case 'UPDATE_ACTIVITY': {
      const { id, fields, time } = action;
      let next = present;
      if (fields.dayId && fields.dayId !== present.activities[id].dayId) {
        next = placeActivity(present, id, fields.dayId, null, time);
      }
      const updated = touch({ ...next.activities[id], ...fields }, time);
      return { ...next, activities: { ...next.activities, [id]: updated } };
    }

    case 'DELETE_ACTIVITY': {
      const { id, time } = action;
      const { [id]: removed, ...activities } = present.activities;
      const day = present.days.find((d) => d.id === removed.dayId);
      return updateDay(
        { ...present, activities },
        day.id,
        { activityIds: day.activityIds.filter((x) => x !== id) },
        time,
      );
    }

    case 'MOVE_ACTIVITY':
      return placeActivity(present, action.id, action.toDayId, action.beforeId, action.time);

    default:
      return present;
  }
}

// Checks if the server copy is newer than the local one.
const isNewer = (server, local) =>
  server.lastModifiedAt > local.lastModifiedAt || server.version > local.version;

// Merges data returned by the server into the itinerary.
function applyServerResults(present, results) {
  let next = present;
  for (const { kind, op, data } of results) {
    if (op !== 'upsert') continue;
    if (kind === 'activity') {
      const local = next.activities[data.id];
      if (!local || !isNewer(data, local)) continue;
      if (data.dayId !== local.dayId) {
        next = placeActivity(next, data.id, data.dayId, null, data.lastModifiedAt);
      }
      next = { ...next, activities: { ...next.activities, [data.id]: data } };
    } else if (kind === 'day') {
      const local = next.days.find((d) => d.id === data.id);
      if (!local || !isNewer(data, local)) continue;
      const merged = { ...data, activityIds: local.activityIds };
      next = { ...next, days: next.days.map((d) => (d.id === data.id ? merged : d)) };
    } else if (kind === 'trip' && isNewer(data, next.trip)) {
      next = { ...next, trip: data };
    }
  }
  return next;
}

// Restores the items changed by a failed request from the snapshot.
function revertChanges(present, snapshot, changes) {
  let { trip, days } = present;
  const activities = { ...present.activities };
  for (const change of changes) {
    if (change.kind === 'trip') trip = snapshot.trip;
    if (change.kind === 'activity') {
      const old = snapshot.activities[change.id];
      if (old) activities[change.id] = old;
      else delete activities[change.id];
    }
    if (change.kind === 'day') {
      const old = snapshot.days.find((d) => d.id === change.id);
      days = old
        ? days.map((d) => (d.id === change.id ? old : d))
        : days.filter((d) => d.id !== change.id);
    }
  }
  return { trip, days, activities };
}

// Returns the new state for an action.
export function tripReducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return {
        ...initialState,
        hydrated: true,
        present: action.data.present,
        pending: action.data.pending ?? [],
      };

    case 'RESET_DATA':
      return { ...initialState, hydrated: true, present: action.present };

    case 'UNDO': {
      if (state.past.length === 0) return state;
      return {
        ...state,
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future],
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      return {
        ...state,
        past: [...state.past, state.present],
        present: state.future[0],
        future: state.future.slice(1),
      };
    }

    case 'REVERT':
      return {
        ...state,
        present: revertChanges(state.present, action.snapshot, action.changes),
      };

    case 'APPLY_SERVER':
      return { ...state, present: applyServerResults(state.present, action.results) };

    case 'ENQUEUE':
      return { ...state, pending: [...state.pending, ...action.changes] };

    case 'DEQUEUE':
      return { ...state, pending: state.pending.slice(action.count) };

    default: {
      const next = itineraryReducer(state.present, action);
      if (next === state.present) return state;
      return {
        ...state,
        past: [...state.past, state.present].slice(-HISTORY_LIMIT),
        present: next,
        future: [],
      };
    }
  }
}
