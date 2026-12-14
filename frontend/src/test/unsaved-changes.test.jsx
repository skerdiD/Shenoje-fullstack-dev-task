import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { jsonResponse, mockApi, ownNote, renderApp } from './helpers.jsx';

let api;
afterEach(() => expect(api.unexpectedRequests).toEqual([]));

async function editNote() {
  api = mockApi();
  const app = await renderApp(`/notes/${ownNote.id}`);
  const title = await screen.findByRole('textbox', { name: 'Titulli' });
  await app.user.type(title, ' i ndryshuar');
  return { ...app, title };
}

describe('Unsaved changes', () => {
  it('warns before navigation and canceling preserves edits and the current URL', async () => {
    const { user, title } = await editNote();
    expect(screen.getByText('Keni ndryshime të paruajtura.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ruaj' })).toBeEnabled();
    await user.click(screen.getByRole('link', { name: /^Koshi/ }));

    const dialog = screen.getByRole('dialog', { name: 'Keni ndryshime të paruajtura' });
    expect(window.location.pathname).toBe(`/notes/${ownNote.id}`);
    await user.click(within(dialog).getByRole('button', { name: 'Qëndro këtu' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(title).toHaveValue(`${ownNote.title} i ndryshuar`);
    expect(window.location.pathname).toBe(`/notes/${ownNote.id}`);
    expect(api.calls('PATCH')).toHaveLength(0);
  });

  it('continues navigation when the user explicitly discards edits', async () => {
    const { user } = await editNote();
    await user.click(screen.getByRole('link', { name: /^Koshi/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hidh poshtë ndryshimet' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Koshi' })).toBeVisible();
    expect(window.location.pathname).toBe('/trash');
    expect(api.calls('PATCH')).toHaveLength(0);
  });

  it('guards user switching and keeps the original user and draft when canceled', async () => {
    const { user, title } = await editNote();
    const picker = screen.getByRole('combobox', { name: 'Përdoruesi' });
    await user.selectOptions(picker, '2');
    const dialog = screen.getByRole('dialog', { name: 'Keni ndryshime të paruajtura' });
    expect(picker).toHaveValue('1');
    expect(api.requests.some(({ userId }) => userId === '2')).toBe(false);

    await user.click(within(dialog).getByRole('button', { name: 'Qëndro këtu' }));
    expect(title).toHaveValue(`${ownNote.title} i ndryshuar`);
    expect(picker).toHaveValue('1');

    await user.selectOptions(picker, '2');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hidh poshtë ndryshimet' }));
    expect(await screen.findByRole('textbox', { name: 'Titulli' })).toHaveValue(ownNote.title);
    expect(screen.getByRole('combobox', { name: 'Përdoruesi' })).toHaveValue('2');
    expect(api.calls('GET', `/api/notes/${ownNote.id}`).at(-1).userId).toBe('2');
  });

  it('blocks page unloading while dirty and removes the warning after a successful save', async () => {
    const { user } = await editNote();
    const dirtyUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirtyUnload);
    expect(dirtyUnload.defaultPrevented).toBe(true);
    api.on('PATCH', `/api/notes/${ownNote.id}`, ({ body }) => jsonResponse({ success: true, note: { ...ownNote, ...body } }));

    await user.click(screen.getByRole('button', { name: 'Ruaj' }));
    expect(await screen.findByText('Shënimi u ruajt me sukses.')).toBeVisible();
    expect(screen.getByText('Të gjitha ndryshimet janë ruajtur.')).toBeVisible();
    const cleanUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanUnload);
    expect(cleanUnload.defaultPrevented).toBe(false);

    await user.click(screen.getByRole('link', { name: /^Koshi/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Koshi' })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
