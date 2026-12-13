// Error with the HTTP status of a failed request.
export class ApiError extends Error {
  constructor(status, body) {
    super(`Request failed with status ${status}`);
    this.status = status;
    this.body = body;
  }
}

// Sends a request and throws an ApiError when it fails.
async function request(method, url, body) {
  if (!navigator.onLine) throw new ApiError(0, null);

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, null);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

// Sends a list of changes to the server.
export function pushChanges(changes, force = false) {
  return request('POST', '/api/changes', { changes, force });
}
