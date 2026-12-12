// fetch() wrapper for the (mocked) backend. Every change in the app is sent
// as a list of "changes": [{ kind: 'activity'|'day'|'trip', op: 'upsert'|'delete', id, data }]

export class ApiError extends Error {
  constructor(status, body) {
    super(`Request failed with status ${status}`);
    this.status = status; // 500, 409, ... or 0 when offline
    this.body = body;
  }
}

async function request(method, url, body) {
  // The browser tells us when there is no network: don't even try.
  if (!navigator.onLine) throw new ApiError(0, null);

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, null); // network failure = treat as offline
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

// force = true skips the server conflict check ("Keep My Version").
export function pushChanges(changes, force = false) {
  return request('POST', '/api/changes', { changes, force });
}
