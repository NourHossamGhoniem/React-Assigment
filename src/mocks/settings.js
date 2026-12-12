// Shared between the MSW handlers and the Toolbar dropdown (kept in its own tiny
// file so the main bundle does not need to import MSW itself).
// mode: 'ok' | '500' (server error) | '409' (conflict) | 'network' (connection lost)
export const serverSettings = { mode: 'ok', latency: 800 };
