import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  deferred, jsonResponse, mockApi, ownNote, renderApp, secondOwnNote, sharedNote,
} from './helpers.jsx';

let api;
afterEach(() => expect(api.unexpectedRequests).toEqual([]));

describe('Note lists', () => {
  it('displays personal notes, sharing information, and sidebar counts', async () => {
    api = mockApi();
    await renderApp();

    expect(await screen.findByRole('heading', { name: ownNote.title })).toBeVisible();
    expect(screen.getByRole('heading', { name: secondOwnNote.title })).toBeVisible();
    expect(screen.getByText('E ndarë me 2')).toBeVisible();
    const navigation = screen.getByRole('navigation', { name: 'Navigimi kryesor' });
    const ownLink = within(navigation).getByRole('link', { name: /^Shënimet e mia/ });
    expect(ownLink).toHaveAttribute('aria-current', 'page');
    expect(within(ownLink).getByLabelText('2 shënime')).toBeVisible();
    expect(within(within(navigation).getByRole('link', { name: /^Të ndara me mua/ })).getByLabelText('1 shënime')).toBeVisible();
    expect(within(within(navigation).getByRole('link', { name: /^Koshi/ })).getByLabelText('2 shënime')).toBeVisible();
  });

  it('filters titles regardless of case or surrounding spaces and recovers from no matches', async () => {
    api = mockApi();
    const { user } = await renderApp();
    await screen.findByRole('heading', { name: ownNote.title });
    const search = screen.getByRole('searchbox', { name: 'Kërko sipas titullit' });

    await user.type(search, '  INCIDENTIT  ');
    expect(screen.getByRole('heading', { name: secondOwnNote.title })).toBeVisible();
    expect(screen.queryByRole('heading', { name: ownNote.title })).not.toBeInTheDocument();

    await user.clear(search);
    await user.type(search, 'Nuk ekziston');
    expect(screen.getByRole('status')).toHaveTextContent('Nuk u gjet asnjë shënim');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();

    await user.clear(search);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(api.calls('GET', '/api/notes')).toHaveLength(1);
  });

  it.each([
    ['/notes', 'Nuk keni shënime'],
    ['/notes/shared', 'Nuk ka shënime të ndara me ju'],
    ['/trash', 'Koshi është bosh'],
  ])('shows the empty state at %s', async (path, message) => {
    api = mockApi({ own: [], shared: [], trash: [] });
    await renderApp(path);
    expect(await screen.findByText(message)).toBeVisible();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('shows the sender of a shared note and opens its read-only details', async () => {
    api = mockApi();
    const { user } = await renderApp('/notes/shared');
    const card = await screen.findByRole('article');
    expect(card).toHaveTextContent(`Ndarë nga ${sharedNote.owner_name}`);
    await user.click(within(card).getByRole('link'));
    expect(await screen.findByRole('heading', { level: 1, name: sharedNote.title })).toBeVisible();
    expect(screen.getByText(/Vetëm për lexim/)).toBeVisible();
    expect(window.location.pathname).toBe(`/notes/${sharedNote.id}`);
  });
});

describe('User switching', () => {
  it('removes the previous user’s visible notes immediately while requesting the new user’s data', async () => {
    api = mockApi();
    const { user } = await renderApp();
    await screen.findByRole('heading', { name: ownNote.title });
    const pending = deferred();
    api.on('GET', '/api/notes', () => pending.promise);

    await user.selectOptions(screen.getByRole('combobox', { name: 'Përdoruesi' }), '2');
    expect(screen.queryByRole('heading', { name: ownNote.title })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: secondOwnNote.title })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Duke ngarkuar');
    expect(api.calls('GET', '/api/notes').at(-1).userId).toBe('2');

    await act(async () => pending.resolve(jsonResponse({ success: true, notes: [] })));
    expect(await screen.findByText('Nuk keni shënime')).toBeVisible();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('reloads all lists with the selected user header and ignores a late response from the previous user', async () => {
    api = mockApi();
    const { user } = await renderApp();
    await screen.findByRole('heading', { name: ownNote.title });
    const stale = deferred();
    const current = deferred();
    api.on('GET', '/api/notes', ({ userId }) => userId === '1' ? stale.promise : current.promise);

    await user.click(screen.getByRole('button', { name: 'Rifresko listat' }));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Përdoruesi' }), '2');
    expect(screen.queryByRole('heading', { name: ownNote.title })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Duke ngarkuar');
    for (const path of ['/api/notes', '/api/notes/shared', '/api/trash']) {
      expect(api.calls('GET', path).at(-1).userId).toBe('2');
    }

    const newNote = { ...ownNote, id: 99, title: 'Takimi i Besnikut' };
    await act(async () => current.resolve(jsonResponse({ success: true, notes: [newNote] })));
    expect(await screen.findByRole('heading', { name: newNote.title })).toBeVisible();

    await act(async () => stale.resolve(jsonResponse({ success: true, notes: [ownNote] })));
    expect(screen.getByRole('heading', { name: newNote.title })).toBeVisible();
    expect(screen.queryByRole('heading', { name: ownNote.title })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Përdoruesi' })).toHaveValue('2');
  });
});

describe('List loading and errors', () => {
  it.each([
    ['/notes', '/api/notes'],
    ['/notes/shared', '/api/notes/shared'],
    ['/trash', '/api/trash'],
  ])('shows loading, an API error, and a working retry at %s', async (path, endpoint) => {
    api = mockApi();
    const pending = deferred();
    api.on('GET', endpoint, () => pending.promise);
    const { user } = await renderApp(path);
    expect(await screen.findByRole('status')).toHaveTextContent('Duke ngarkuar');

    await act(async () => pending.resolve(jsonResponse({ success: false, message: 'Lista nuk mund të ngarkohet.' }, 500)));
    expect(await screen.findByRole('alert')).toHaveTextContent('Lista nuk mund të ngarkohet.');
    api.on('GET', endpoint, () => jsonResponse({ success: true, notes: [] }));
    await user.click(screen.getByRole('button', { name: 'Provo përsëri' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).not.toHaveTextContent('Duke ngarkuar');
    expect(api.calls('GET', endpoint)).toHaveLength(2);
  });

  it('shows a connection error when the users request fails and allows retry', async () => {
    api = mockApi();
    api.on('GET', '/api/users', () => Promise.reject(new TypeError('Failed to fetch')));
    const { user } = await renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent('Lidhja me serverin dështoi. Ju lutemi provoni përsëri.');
    api.on('GET', '/api/users', () => jsonResponse({ success: true, users: [] }));
    await user.click(screen.getByRole('button', { name: 'Provo përsëri' }));
    expect(await screen.findByText('Nuk ka përdorues')).toBeVisible();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});
