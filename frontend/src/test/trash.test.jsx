import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  deferred, jsonResponse, mockApi, renderApp, secondTrashNote, trashNote,
} from './helpers.jsx';

let api;
afterEach(() => expect(api.unexpectedRequests).toEqual([]));

function setTrash(notes) {
  api.on('GET', '/api/trash', () => jsonResponse({ success: true, notes }));
}

function trashRow(title) {
  return screen.getByRole('heading', { name: title }).closest('li');
}

describe('Trash actions', () => {
  it('restores a note with a POST and updates the list and sidebar count', async () => {
    api = mockApi();
    api.on('POST', `/api/trash/${trashNote.id}/restore`, () => {
      setTrash([secondTrashNote]);
      return jsonResponse({ success: true, message: 'Shënimi u rikthye.' });
    });
    const { user } = await renderApp('/trash');
    await user.click(await screen.findByRole('button', { name: `Rikthe shënimin: ${trashNote.title}` }));

    expect(await screen.findByText('Shënimi u rikthye.')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('heading', { name: trashNote.title })).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: secondTrashNote.title })).toBeVisible();
    expect(within(screen.getByRole('link', { name: /^Koshi/ })).getByLabelText('1 shënime')).toBeVisible();
    expect(api.calls('POST', `/api/trash/${trashNote.id}/restore`)).toHaveLength(1);
    expect(api.calls('POST')[0].userId).toBe('1');
  });

  it('requires two clicks for permanent deletion and sends no DELETE on the first click', async () => {
    api = mockApi();
    api.on('DELETE', `/api/trash/${trashNote.id}`, () => {
      setTrash([secondTrashNote]);
      return jsonResponse({ success: true, message: 'Shënimi u fshi përgjithmonë.' });
    });
    const { user } = await renderApp('/trash');
    await screen.findByRole('heading', { name: trashNote.title });
    const row = within(trashRow(trashNote.title));
    await user.click(row.getByRole('button', { name: 'Fshi përgjithmonë', exact: true }));
    expect(api.calls('DELETE')).toHaveLength(0);
    expect(row.getByRole('status')).toHaveTextContent('Ky veprim nuk mund të zhbëhet.');

    await user.click(row.getByRole('button', { name: 'Konfirmo fshirjen' }));
    expect(await screen.findByText('Shënimi u fshi përgjithmonë.')).toBeVisible();
    expect(api.calls('DELETE', `/api/trash/${trashNote.id}`)).toHaveLength(1);
    expect(api.calls('DELETE')[0].userId).toBe('1');
    await waitFor(() => expect(screen.queryByRole('heading', { name: trashNote.title })).not.toBeInTheDocument());
  });

  it('cancels a pending permanent deletion without sending a request', async () => {
    api = mockApi();
    const { user } = await renderApp('/trash');
    await screen.findByRole('heading', { name: trashNote.title });
    const row = within(trashRow(trashNote.title));
    await user.click(row.getByRole('button', { name: 'Fshi përgjithmonë', exact: true }));
    await user.click(row.getByRole('button', { name: 'Anulo' }));
    expect(row.queryByRole('button', { name: 'Konfirmo fshirjen' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: trashNote.title })).toBeVisible();
    expect(api.calls('DELETE')).toHaveLength(0);
  });

  it('selects multiple notes and restores all selected notes while preventing duplicate actions', async () => {
    api = mockApi();
    const pending = deferred();
    api.on('POST', `/api/trash/${trashNote.id}/restore`, () => pending.promise);
    api.on('POST', `/api/trash/${secondTrashNote.id}/restore`, () => {
      setTrash([]);
      return jsonResponse({ success: true, message: 'Shënimi u rikthye.' });
    });
    const { user } = await renderApp('/trash');
    const bulkRestore = await screen.findByRole('button', { name: 'Rikthe të zgjedhurat' });
    expect(bulkRestore).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: `Zgjidh shënimin: ${trashNote.title}` }));
    expect(screen.getByRole('checkbox', { name: 'Zgjidh të gjitha' })).toBePartiallyChecked();
    await user.click(screen.getByRole('checkbox', { name: `Zgjidh shënimin: ${secondTrashNote.title}` }));
    expect(screen.getByRole('checkbox', { name: 'Zgjidh të gjitha' })).toBeChecked();
    expect(screen.getByText('2 shënime të zgjedhura')).toBeVisible();

    await user.click(bulkRestore);
    expect(bulkRestore).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: 'Zgjidh të gjitha' })).toBeDisabled();
    expect(screen.getByText(/Duke rikthyer shënimet… 0 \/ 2/)).toBeVisible();
    await user.click(bulkRestore);
    expect(api.calls('POST')).toHaveLength(1);
    await act(async () => pending.resolve(jsonResponse({ success: true, message: 'Shënimi u rikthye.' })));

    expect(await screen.findByText('U rikthyen 2 shënime.')).toBeVisible();
    expect(await screen.findByText('Koshi është bosh')).toBeVisible();
    expect(api.calls('POST').map(({ path }) => path)).toEqual([
      `/api/trash/${trashNote.id}/restore`, `/api/trash/${secondTrashNote.id}/restore`,
    ]);
    expect(api.calls('POST').every(({ userId }) => userId === '1')).toBe(true);
  });

  it('requires bulk deletion confirmation and resets that confirmation if selection changes', async () => {
    api = mockApi();
    api.on('DELETE', `/api/trash/${trashNote.id}`, () => {
      setTrash([secondTrashNote]);
      return jsonResponse({ success: true, message: 'Shënimi u fshi përgjithmonë.' });
    });
    const { user } = await renderApp('/trash');
    await user.click(await screen.findByRole('checkbox', { name: 'Zgjidh të gjitha' }));
    await user.click(screen.getByRole('button', { name: 'Fshi përgjithmonë të zgjedhurat' }));
    expect(api.calls('DELETE')).toHaveLength(0);
    expect(screen.getByText(/Do të fshihen përgjithmonë 2 shënime/)).toBeVisible();

    await user.click(screen.getByRole('checkbox', { name: `Zgjidh shënimin: ${secondTrashNote.title}` }));
    expect(screen.queryByRole('button', { name: 'Konfirmo fshirjen' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fshi përgjithmonë të zgjedhurat' }));
    expect(api.calls('DELETE')).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Konfirmo fshirjen' }));

    expect(await screen.findByText('U fshi përgjithmonë 1 shënim.')).toBeVisible();
    expect(api.calls('DELETE').map(({ path }) => path)).toEqual([`/api/trash/${trashNote.id}`]);
    expect(await screen.findByRole('checkbox', { name: `Zgjidh shënimin: ${secondTrashNote.title}` })).not.toBeChecked();
  });

  it.each(['restore', 'delete'])('handles partial bulk %s failure and retries only the still-selected failed note', async (kind) => {
    api = mockApi();
    const method = kind === 'restore' ? 'POST' : 'DELETE';
    const endpoint = (id) => `/api/trash/${id}${kind === 'restore' ? '/restore' : ''}`;
    api.on(method, endpoint(trashNote.id), () => {
      setTrash([secondTrashNote]);
      return jsonResponse({ success: true, message: 'Veprimi përfundoi.' });
    });
    api.on(method, endpoint(secondTrashNote.id), () => jsonResponse({ success: false, message: 'Veprimi nuk lejohet.' }, 403));
    const { user } = await renderApp('/trash');
    await user.click(await screen.findByRole('checkbox', { name: 'Zgjidh të gjitha' }));
    const actionLabel = kind === 'restore' ? 'Rikthe të zgjedhurat' : 'Fshi përgjithmonë të zgjedhurat';
    await user.click(screen.getByRole('button', { name: actionLabel }));
    if (kind === 'delete') await user.click(screen.getByRole('button', { name: 'Konfirmo fshirjen' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Veprimi dështoi për 1 shënim.');
    expect(alert).toHaveTextContent(`${secondTrashNote.title}: Veprimi nuk lejohet.`);
    expect(screen.getByText(kind === 'restore' ? 'U rikthye 1 shënim.' : 'U fshi përgjithmonë 1 shënim.')).toBeVisible();
    expect(await screen.findByRole('checkbox', { name: `Zgjidh shënimin: ${secondTrashNote.title}` })).toBeChecked();
    expect(screen.queryByRole('heading', { name: trashNote.title })).not.toBeInTheDocument();
    expect(screen.getByText('1 shënim i zgjedhur')).toBeVisible();

    api.on(method, endpoint(secondTrashNote.id), () => {
      setTrash([]);
      return jsonResponse({ success: true, message: 'Veprimi përfundoi.' });
    });
    await user.click(screen.getByRole('button', { name: actionLabel }));
    if (kind === 'delete') await user.click(screen.getByRole('button', { name: 'Konfirmo fshirjen' }));
    expect(await screen.findByText('Koshi është bosh')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(api.calls(method, endpoint(trashNote.id))).toHaveLength(1);
    expect(api.calls(method, endpoint(secondTrashNote.id))).toHaveLength(2);
  });
});
