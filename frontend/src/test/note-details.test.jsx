import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { deferred, jsonResponse, mockApi, ownNote, renderApp, sharedNote } from './helpers.jsx';

let api;
afterEach(() => expect(api.unexpectedRequests).toEqual([]));

describe('Note permissions and Markdown', () => {
  it('lets owners edit the title and body and switch to rendered Markdown preview', async () => {
    api = mockApi();
    const { user } = await renderApp(`/notes/${ownNote.id}`);
    expect(await screen.findByRole('textbox', { name: 'Titulli' })).toHaveValue(ownNote.title);
    expect(screen.getByRole('textbox', { name: 'Përmbajtja' })).toHaveValue(ownNote.body);
    expect(screen.getByRole('button', { name: 'Ruaj' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hidhe në kosh' })).toBeEnabled();

    await user.click(screen.getByRole('tab', { name: 'Parapamje' }));
    const preview = screen.getByRole('tabpanel', { name: 'Parapamje' });
    expect(within(preview).getByRole('heading', { level: 2, name: 'Vendimet' })).toBeVisible();
    expect(within(preview).getAllByRole('listitem')).toHaveLength(2);
    expect(within(preview).getByRole('link', { name: 'Dokumentacioni' })).toHaveAttribute('href', 'https://example.com/docs');
    expect(screen.queryByRole('textbox', { name: 'Përmbajtja' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Shkruaj' }));
    expect(screen.getByRole('textbox', { name: 'Përmbajtja' })).toHaveValue(ownNote.body);
  });

  it('renders a shared note safely without any edit, save, or trash controls', async () => {
    api = mockApi();
    api.on('GET', `/api/notes/${sharedNote.id}`, () => jsonResponse({
      success: true,
      note: { ...sharedNote, body: `${sharedNote.body}\n\n<script>alert('xss')</script>\n\n<img src="x" onerror="alert('xss')">\n\n[I pasigurt](javascript:alert%281%29)` },
    }));
    const { container } = await renderApp(`/notes/${sharedNote.id}`);

    expect(await screen.findByRole('heading', { level: 1, name: sharedNote.title })).toBeVisible();
    expect(screen.getByText(/Vetëm për lexim/)).toHaveTextContent(sharedNote.owner_name);
    expect(screen.getByRole('heading', { name: 'Vendimet' })).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ruaj' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hidhe në kosh' })).not.toBeInTheDocument();
    expect(container.querySelector('script, img')).toBeNull();
    expect(screen.getByText('I pasigurt')).not.toHaveAttribute('href', expect.stringMatching(/^javascript:/i));
    expect(api.calls('PATCH')).toHaveLength(0);
    expect(api.calls('DELETE')).toHaveLength(0);
  });

  it('shows the empty-body message for a shared note without content', async () => {
    api = mockApi();
    api.on('GET', `/api/notes/${sharedNote.id}`, () => jsonResponse({ success: true, note: { ...sharedNote, body: '  ' } }));
    await renderApp(`/notes/${sharedNote.id}`);
    expect(await screen.findByText('Shënimi nuk ka përmbajtje.')).toBeVisible();
  });
});

describe('Saving and validation', () => {
  it('sends a PATCH with trimmed title, edited body, and the selected user, then displays success', async () => {
    api = mockApi();
    const saving = deferred();
    api.on('PATCH', `/api/notes/${ownNote.id}`, () => saving.promise);
    const { user } = await renderApp(`/notes/${ownNote.id}`);
    const title = await screen.findByRole('textbox', { name: 'Titulli' });
    await user.clear(title);
    await user.type(title, '  Titulli i ri  ');
    await user.clear(screen.getByRole('textbox', { name: 'Përmbajtja' }));
    await user.paste('## Përmbajtja e re');
    await user.click(screen.getByRole('button', { name: 'Ruaj' }));

    expect(api.calls('PATCH', `/api/notes/${ownNote.id}`)).toHaveLength(1);
    const [request] = api.calls('PATCH');
    expect(request.userId).toBe('1');
    expect(request.headers.get('Content-Type')).toBe('application/json');
    expect(request.body).toEqual({ title: 'Titulli i ri', body: '## Përmbajtja e re' });
    expect(screen.getByRole('button', { name: 'Duke ruajtur…' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Titulli' })).toBeDisabled();

    await act(async () => saving.resolve(jsonResponse({ success: true, note: { ...ownNote, ...request.body } })));
    expect(await screen.findByText('Shënimi u ruajt me sukses.')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Titulli' })).toHaveValue('Titulli i ri');
    expect(screen.getByRole('button', { name: 'Ruaj' })).toBeDisabled();
    expect(screen.getByText('Të gjitha ndryshimet janë ruajtur.')).toBeVisible();
  });

  it.each([
    ['Titulli', '', 'Titulli nuk mund të jetë bosh.'],
    ['Titulli', 'a'.repeat(201), 'Titulli nuk mund të ketë më shumë se 200 karaktere.'],
    ['Përmbajtja', 'a'.repeat(50001), 'Përmbajtja nuk mund të ketë më shumë se 50,000 karaktere.'],
  ])('shows local validation for %s without sending a save request (%#)', async (label, value, message) => {
    api = mockApi();
    const { user } = await renderApp(`/notes/${ownNote.id}`);
    const field = await screen.findByRole('textbox', { name: label });
    await user.clear(field);
    if (value) await user.paste(value);
    await user.click(screen.getByRole('button', { name: 'Ruaj' }));

    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(message);
    expect(field).toHaveFocus();
    expect(api.calls('PATCH')).toHaveLength(0);
  });

  it('displays the API message and field errors, keeping the unsaved draft after a failed save', async () => {
    api = mockApi();
    api.on('PATCH', `/api/notes/${ownNote.id}`, () => jsonResponse({
      success: false,
      message: 'Të dhënat nuk janë të vlefshme.',
      errors: { title: ['Titulli nuk pranohet.'], body: ['Përmbajtja nuk pranohet.'] },
    }, 400));
    const { user } = await renderApp(`/notes/${ownNote.id}`);
    const title = await screen.findByRole('textbox', { name: 'Titulli' });
    await user.type(title, ' i ndryshuar');
    await user.click(screen.getByRole('tab', { name: 'Parapamje' }));
    await user.click(screen.getByRole('button', { name: 'Ruaj' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Të dhënat nuk janë të vlefshme.');
    expect(title).toHaveAccessibleDescription('Titulli nuk pranohet.');
    expect(title).toHaveValue(`${ownNote.title} i ndryshuar`);
    expect(screen.getByRole('textbox', { name: 'Përmbajtja' })).toHaveAccessibleDescription('Përmbajtja nuk pranohet.');
    expect(screen.getByRole('tab', { name: 'Shkruaj' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Keni ndryshime të paruajtura.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Ruaj' })).toBeEnabled();
  });

  it('moves an owned note to trash only after confirmation and returns to personal notes', async () => {
    api = mockApi();
    api.on('DELETE', `/api/notes/${ownNote.id}`, () => {
      api.on('GET', '/api/notes', () => jsonResponse({ success: true, notes: [] }));
      return jsonResponse({ success: true, message: 'Shënimi u hodh në kosh.' });
    });
    const { user } = await renderApp(`/notes/${ownNote.id}`);
    await user.click(await screen.findByRole('button', { name: 'Hidhe në kosh' }));
    expect(api.calls('DELETE')).toHaveLength(0);
    const dialog = screen.getByRole('dialog', { name: 'Ta hidhni shënimin në kosh?' });
    await user.click(within(dialog).getByRole('button', { name: 'Hidhe në kosh' }));

    expect(await screen.findByText('Shënimi u hodh në kosh.')).toBeVisible();
    expect(api.calls('DELETE', `/api/notes/${ownNote.id}`)).toHaveLength(1);
    expect(api.calls('DELETE')[0].userId).toBe('1');
    expect(window.location.pathname).toBe('/notes');
  });
});

describe('Detail loading and user switching', () => {
  it('shows loading and a missing-note API message, then retries successfully', async () => {
    api = mockApi();
    const pending = deferred();
    api.on('GET', `/api/notes/${ownNote.id}`, () => pending.promise);
    const { user } = await renderApp(`/notes/${ownNote.id}`);
    expect(await screen.findByRole('status')).toHaveTextContent('Duke ngarkuar');
    await act(async () => pending.resolve(jsonResponse({ success: false, message: 'Shënimi nuk u gjet.' }, 404)));
    expect(await screen.findByRole('alert')).toHaveTextContent('Shënimi nuk u gjet.');
    api.on('GET', `/api/notes/${ownNote.id}`, () => jsonResponse({ success: true, note: ownNote }));
    await user.click(screen.getByRole('button', { name: 'Provo përsëri' }));
    expect(await screen.findByRole('textbox', { name: 'Titulli' })).toHaveValue(ownNote.title);
  });

  it('ignores a previous user’s late detail response and preserves the current reader’s permissions', async () => {
    api = mockApi();
    const stale = deferred();
    const currentNote = { ...sharedNote, id: ownNote.id };
    api.on('GET', `/api/notes/${ownNote.id}`, ({ userId }) => userId === '1'
      ? stale.promise
      : jsonResponse({ success: true, note: currentNote }));
    const { user } = await renderApp(`/notes/${ownNote.id}`);
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Përdoruesi' }), '2');
    expect(await screen.findByRole('heading', { name: currentNote.title })).toBeVisible();

    await act(async () => stale.resolve(jsonResponse({ success: true, note: ownNote })));
    await waitFor(() => expect(screen.getByRole('heading', { name: currentNote.title })).toBeVisible());
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ruaj' })).not.toBeInTheDocument();
    expect(api.calls('GET', `/api/notes/${ownNote.id}`).map(({ userId }) => userId)).toEqual(['1', '2']);
  });
});
