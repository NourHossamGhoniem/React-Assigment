// Mock Service Worker request handlers = our fake backend server.
// The server keeps its own copy of the data in memory.
import { http, HttpResponse, delay } from 'msw';
import { serverSettings } from './settings.js'; // changed from the Toolbar "Server" dropdown

const db = { trip: new Map(), day: new Map(), activity: new Map() };

// Pretend that someone else edited this activity on another device.
function makeServerCopy(local) {
  return {
    ...local,
    title: `${local.title} (edited on another device)`,
    cost: local.cost + 150,
    duration: local.duration + 30,
    version: local.version + 1,
    lastModifiedAt: new Date().toISOString(),
  };
}

function applyChange(change, force) {
  const table = db[change.kind];
  if (change.op === 'delete') {
    table.delete(change.id);
    return { ...change };
  }
  const stored = table.get(change.id);
  const incoming = change.data;
  // Last-Write-Wins: the newest lastModifiedAt is kept (unless the user forced theirs).
  if (stored && !force && stored.lastModifiedAt > incoming.lastModifiedAt) {
    return { ...change, data: stored };
  }
  const version =
    force && stored ? Math.max(stored.version, incoming.version) + 1 : incoming.version;
  const saved = { ...incoming, version };
  table.set(change.id, saved);
  return { ...change, data: saved };
}

export const handlers = [
  http.post('/api/changes', async ({ request }) => {
    await delay(serverSettings.latency); // simulate a slow network

    if (serverSettings.mode === 'network') return HttpResponse.error();
    if (serverSettings.mode === '500') {
      return HttpResponse.json({ message: 'Simulated server error' }, { status: 500 });
    }

    const { changes, force } = await request.json();

    if (serverSettings.mode === '409' && !force) {
      const conflicts = changes
        .filter((c) => c.kind === 'activity' && c.op === 'upsert')
        .map((c) => {
          const server = makeServerCopy(c.data);
          db.activity.set(server.id, server);
          return { local: c.data, server };
        });
      if (conflicts.length > 0) {
        return HttpResponse.json({ message: 'Version mismatch', conflicts }, { status: 409 });
      }
    }

    const results = changes.map((change) => applyChange(change, force));
    return HttpResponse.json({ results });
  }),
];
