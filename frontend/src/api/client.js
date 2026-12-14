export class ApiError extends Error {
  constructor(message, status = 0, errors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest(path, { userId, body, headers, ...options } = {}) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', 'application/json');
  if (userId != null) requestHeaders.set('X-User-Id', String(userId));
  if (body !== undefined) requestHeaders.set('Content-Type', 'application/json');

  let response;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      headers: requestHeaders,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Lidhja me serverin dështoi. Ju lutemi provoni përsëri.');
  }

  if (response.ok && response.status === 204) return null;

  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Përgjigjja e serverit nuk është e vlefshme. Ju lutemi provoni përsëri.', response.status);
  }

  if (!response.ok || data?.success === false) {
    throw new ApiError(
      data?.message || 'Kërkesa dështoi. Ju lutemi provoni përsëri.',
      response.status,
      data?.errors ?? {},
    );
  }

  return data;
}

// The starter's public users endpoint returns an array, unlike the note endpoints.
export const getUsers = (signal) => apiRequest('/users', { signal });

export async function getOwnNotes(userId, signal) {
  const data = await apiRequest('/notes', { userId, signal });
  return data.notes;
}

export async function getSharedNotes(userId, signal) {
  const data = await apiRequest('/notes/shared', { userId, signal });
  return data.notes;
}

export async function getTrashedNotes(userId, signal) {
  const data = await apiRequest('/trash', { userId, signal });
  return data.notes;
}

export async function getNote(id, userId, signal) {
  const data = await apiRequest(`/notes/${encodeURIComponent(id)}`, { userId, signal });
  return data.note;
}

export async function updateNote(id, userId, body, signal) {
  const data = await apiRequest(`/notes/${encodeURIComponent(id)}`, {
    method: 'PATCH', userId, body, signal,
  });
  return data.note;
}

export function moveNoteToTrash(id, userId, signal) {
  return apiRequest(`/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE', userId, signal,
  });
}

export function restoreTrashedNote(id, userId, signal) {
  return apiRequest(`/trash/${encodeURIComponent(id)}/restore`, {
    method: 'POST', userId, signal,
  });
}

export function permanentlyDeleteNote(id, userId, signal) {
  return apiRequest(`/trash/${encodeURIComponent(id)}`, {
    method: 'DELETE', userId, signal,
  });
}
