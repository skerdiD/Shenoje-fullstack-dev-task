import { act, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import App from '../App.jsx';

export const users = [
  { id: 1, name: 'Arta Krasniqi' },
  { id: 2, name: 'Besnik Hoxha' },
];

export const ownNote = {
  id: 11,
  title: 'Takimi javor i produktit',
  body: '## Vendimet\n\n- **Publikimi** të premten\n- Rishikimi i dizajnit\n\n[Dokumentacioni](https://example.com/docs)',
  meeting_at: '2026-11-21T10:30:00.000Z',
  duration_sec: 1680,
  updated_at: '2026-11-22T09:00:00.000Z',
  shared_count: 2,
  isOwner: true,
  owner_name: users[0].name,
};

export const secondOwnNote = { ...ownNote, id: 12, title: 'Analiza e incidentit', shared_count: 0 };
export const sharedNote = {
  ...ownNote, id: 21, title: 'Plani i tremujorit', isOwner: false, owner_name: users[1].name,
};
export const trashNote = { ...ownNote, id: 31, title: 'Takimi i vjetër', trashed_at: '2026-11-23T09:00:00.000Z' };
export const secondTrashNote = { ...trashNote, id: 32, title: 'Plani i arkivuar' };

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

// Only the network is replaced. Routing, providers, API serialization, and
// Markdown rendering all run as they do in the application.
export function mockApi({
  own = [ownNote, secondOwnNote],
  shared = [sharedNote],
  trash = [trashNote, secondTrashNote],
} = {}) {
  const handlers = new Map();
  const requests = [];
  const unexpectedRequests = [];
  const api = {
    requests,
    unexpectedRequests,
    on(method, path, handler) {
      handlers.set(`${method} ${path}`, handler);
      return api;
    },
    calls(method, path) {
      return requests.filter((request) => request.method === method && (!path || request.path === path));
    },
  };

  api.on('GET', '/api/users', () => jsonResponse({ success: true, users }));
  api.on('GET', '/api/notes', () => jsonResponse({ success: true, notes: own }));
  api.on('GET', '/api/notes/shared', () => jsonResponse({ success: true, notes: shared }));
  api.on('GET', '/api/trash', () => jsonResponse({ success: true, notes: trash }));
  for (const note of [ownNote, secondOwnNote, sharedNote]) {
    api.on('GET', `/api/notes/${note.id}`, () => jsonResponse({ success: true, note }));
  }

  vi.stubGlobal('fetch', vi.fn(async (path, options = {}) => {
    const request = {
      path,
      method: options.method ?? 'GET',
      userId: new Headers(options.headers).get('X-User-Id'),
      headers: new Headers(options.headers),
      body: options.body === undefined ? undefined : JSON.parse(options.body),
      signal: options.signal,
    };
    requests.push(request);
    const handler = handlers.get(`${request.method} ${path}`);
    if (!handler) {
      unexpectedRequests.push(request);
      throw new Error(`Unhandled test request: ${request.method} ${path}`);
    }
    // Deferred handlers can intentionally resolve after abort, to exercise
    // the application's protection against stale responses.
    return handler(request);
  }));
  return api;
}

export async function renderApp(path = '/notes') {
  // App owns a browser router. Reset its URL via a real history event so tests
  // exercise the existing route tree without duplicating or mocking it.
  await act(async () => {
    window.history.replaceState(null, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  const user = userEvent.setup();
  return { user, ...render(<App />) };
}
