// Global state for the whole app: useReducer + Context.
// It also handles: loading/saving to localStorage, optimistic server sync,
// rollback on HTTP 500, the offline queue, background sync and conflicts.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { tripReducer, initialState } from './tripReducer.js';
import { loadTripData, saveTripData } from '../services/storage.js';
import { pushChanges } from '../services/api.js';
import { createDefaultTrip } from '../utils/seedData.js';
import { diffChanges, newId, now } from '../utils/helpers.js';

const SYNC_INTERVAL_MS = 45_000; // background sync every 45 seconds

const TripContext = createContext(null);

export function TripProvider({ children }) {
  const [state, dispatch] = useReducer(tripReducer, initialState);
  const [toasts, setToasts] = useState([]);
  const [announcement, setAnnouncement] = useState(''); // text read by screen readers
  const [conflict, setConflict] = useState(null); // { conflicts, changes } from a 409
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);

  // A ref always holding the latest state, so our callbacks can stay stable
  // (no dependencies) and still read fresh data.
  const stateRef = useRef(state);
  const syncingRef = useRef(false);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const notify = useCallback((message, type = 'info') => {
    setToasts((list) => [...list, { id: newId(), message, type }]);
  }, []);
  const dismissToast = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);
  const announce = useCallback((message) => setAnnouncement(message), []);

  // 1) Hydration: load saved data once when the app starts.
  useEffect(() => {
    let cancelled = false;
    loadTripData().then((saved) => {
      if (cancelled) return;
      dispatch({ type: 'HYDRATE', data: saved ?? { present: createDefaultTrip(), pending: [] } });
    });
    return () => {
      cancelled = true; // cleanup: ignore the result if the component unmounted
    };
  }, []);

  // 2) Persistence: save after every change.
  useEffect(() => {
    if (!state.hydrated) return;
    saveTripData({ present: state.present, pending: state.pending });
  }, [state.hydrated, state.present, state.pending]);

  // Send changes to the server for an optimistic update.
  // `snapshot` = the itinerary before the change, used to roll back on HTTP 500.
  const send = useCallback(
    async (changes, snapshot) => {
      try {
        const { results } = await pushChanges(changes);
        dispatch({ type: 'APPLY_SERVER', results });
      } catch (error) {
        if (error.status === 0) {
          dispatch({ type: 'ENQUEUE', changes });
          notify('You are offline. The change is saved and will sync later.');
        } else if (error.status === 409) {
          setConflict({ conflicts: error.body.conflicts, changes });
        } else {
          dispatch({ type: 'REVERT', snapshot, changes });
          notify(`Server error (${error.status}): your last change was rolled back.`, 'error');
        }
      }
    },
    [notify],
  );

  // Every user edit goes through commit():
  // update the UI first (optimistic), THEN tell the server what changed.
  const commit = useCallback(
    (action) => {
      const before = stateRef.current;
      const after = tripReducer(before, action); // pure, so we can preview the result
      if (after === before) return;
      stateRef.current = after;
      dispatch(action);
      const changes = diffChanges(before.present, after.present);
      if (changes.length > 0) send(changes, before.present);
    },
    [send],
  );

  // Background sync: send the offline queue.
  const flush = useCallback(async () => {
    const { pending } = stateRef.current;
    if (pending.length === 0 || !navigator.onLine || syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    const count = pending.length;
    try {
      const { results } = await pushChanges(pending);
      dispatch({ type: 'DEQUEUE', count });
      dispatch({ type: 'APPLY_SERVER', results });
      notify(`Synced ${count} offline change(s).`, 'success');
    } catch (error) {
      if (error.status === 409) {
        dispatch({ type: 'DEQUEUE', count });
        setConflict({ conflicts: error.body.conflicts, changes: pending });
      } else if (error.status !== 0) {
        notify('Background sync failed. It will retry automatically.', 'error');
      }
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [notify]);

  // 3) Background sync triggers: "online" event + a periodic timer.
  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      flush();
    };
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    const timer = setInterval(flush, SYNC_INTERVAL_MS);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      clearInterval(timer);
    };
  }, [flush]);

  // Try to sync once right after loading (there may be changes from last session).
  useEffect(() => {
    if (state.hydrated) flush();
  }, [state.hydrated, flush]);

  // The user picked a side in the ConflictModal.
  const resolveConflict = useCallback(
    async (choice) => {
      const { conflicts, changes } = conflict;
      setConflict(null);
      if (choice === 'dismiss') {
        dispatch({ type: 'ENQUEUE', changes }); // try again later
        return;
      }
      let toSend = changes;
      if (choice === 'server') {
        const serverResults = conflicts.map((c) => ({
          kind: 'activity',
          op: 'upsert',
          data: c.server,
        }));
        dispatch({ type: 'APPLY_SERVER', results: serverResults });
        const conflictIds = new Set(conflicts.map((c) => c.server.id));
        toSend = changes.filter((c) => !(c.kind === 'activity' && conflictIds.has(c.id)));
      }
      if (toSend.length === 0) return notify('Server version applied.', 'success');
      try {
        const { results } = await pushChanges(toSend, true); // force = skip conflict check
        dispatch({ type: 'APPLY_SERVER', results });
        notify(
          choice === 'mine' ? 'Your version was saved.' : 'Server version applied.',
          'success',
        );
      } catch {
        dispatch({ type: 'ENQUEUE', changes: toSend });
        notify('Could not reach the server. Changes queued for later.', 'error');
      }
    },
    [conflict, notify],
  );

  // Action creators: ids and timestamps are made HERE so the reducer stays pure.
  const actions = useMemo(() => {
    const titleOf = (id) => stateRef.current.present.activities[id]?.title;
    const dayTitle = (id) => stateRef.current.present.days.find((d) => d.id === id)?.title;

    const moveActivity = (id, toDayId, beforeId = null) => {
      commit({ type: 'MOVE_ACTIVITY', id, toDayId, beforeId, time: now() });
      announce(`Moved "${titleOf(id)}" to ${dayTitle(toDayId)}.`);
    };

    return {
      updateTrip: (fields) => commit({ type: 'UPDATE_TRIP', fields, time: now() }),
      addDay: (title) =>
        commit({
          type: 'ADD_DAY',
          day: {
            id: newId(),
            title,
            isBacklog: false,
            archived: false,
            activityIds: [],
            version: 1,
            lastModifiedAt: now(),
          },
        }),
      renameDay: (dayId, title) => commit({ type: 'RENAME_DAY', dayId, title, time: now() }),
      archiveDay: (dayId, archived) =>
        commit({ type: 'ARCHIVE_DAY', dayId, archived, time: now() }),
      addActivity: (fields) =>
        commit({
          type: 'ADD_ACTIVITY',
          activity: { ...fields, id: newId(), version: 1, lastModifiedAt: now() },
          time: now(),
        }),
      updateActivity: (id, fields) => commit({ type: 'UPDATE_ACTIVITY', id, fields, time: now() }),
      deleteActivity: (id) => commit({ type: 'DELETE_ACTIVITY', id, time: now() }),
      moveActivity,
      // Keyboard moving: direction = 'up' | 'down' | 'left' | 'right'
      moveByKeyboard: (id, direction) => {
        const { present } = stateRef.current;
        const days = present.days.filter((d) => !d.archived);
        const dayIndex = days.findIndex((d) => d.id === present.activities[id].dayId);
        const ids = days[dayIndex].activityIds;
        const pos = ids.indexOf(id);
        if (direction === 'up' && pos > 0) {
          moveActivity(id, days[dayIndex].id, ids[pos - 1]);
        } else if (direction === 'down' && pos < ids.length - 1) {
          moveActivity(id, days[dayIndex].id, ids[pos + 2] ?? null);
        } else if (direction === 'left' && dayIndex > 0) {
          moveActivity(id, days[dayIndex - 1].id);
        } else if (direction === 'right' && dayIndex < days.length - 1) {
          moveActivity(id, days[dayIndex + 1].id);
        } else {
          announce('Cannot move further in that direction.');
        }
      },
      undo: () => commit({ type: 'UNDO' }),
      redo: () => commit({ type: 'REDO' }),
      resetData: (present) => dispatch({ type: 'RESET_DATA', present }),
    };
  }, [commit, announce]);

  const value = useMemo(
    () => ({
      present: state.present,
      hydrated: state.hydrated,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
      pendingCount: state.pending.length,
      actions,
      isOnline,
      syncing,
      flush,
      conflict,
      resolveConflict,
      toasts,
      notify,
      dismissToast,
      announcement,
      announce,
    }),
    [
      state,
      actions,
      isOnline,
      syncing,
      flush,
      conflict,
      resolveConflict,
      toasts,
      notify,
      dismissToast,
      announcement,
      announce,
    ],
  );

  return <TripContext.Provider value={value}>{children}</TripContext.Provider>;
}

// Custom hook so components can write: const { present, actions } = useTrip();
export function useTrip() {
  const context = useContext(TripContext);
  if (!context) throw new Error('useTrip must be used inside <TripProvider>');
  return context;
}
