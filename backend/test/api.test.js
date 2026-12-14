import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { app } from '../src/app.js';
import { pool } from '../src/db.js';

describe('Express API integration with PostgreSQL', { concurrency: false }, () => {
  let server;
  let baseUrl;
  let fixture;

  before(async () => {
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    try {
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
        });
      }
    } finally {
      await pool.end();
    }
  });

  beforeEach(async (t) => {
    const userIds = [];

    // Register cleanup before setup so failed setup/assertions also clean up.
    // Cascades remove only these users' disposable notes, shares and trash.
    t.after(async () => {
      if (userIds.length > 0) {
        await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [userIds]);
      }
    });

    const token = randomUUID();
    const { rows } = await pool.query(
      `INSERT INTO users (name, email)
       VALUES ($1, $2), ($3, $4), ($5, $6)
       RETURNING id, name, email`,
      [
        'Integration Owner', `${token}.owner@example.test`,
        'Integration Recipient', `${token}.recipient@example.test`,
        'Integration Outsider', `${token}.outsider@example.test`,
      ]
    );
    userIds.push(...rows.map((user) => user.id));
    fixture = { owner: rows[0], recipient: rows[1], outsider: rows[2] };
    fixture.note = await insertNote();
    await pool.query(
      'INSERT INTO note_shares (note_id, user_id) VALUES ($1, $2)',
      [fixture.note.id, fixture.recipient.id]
    );
  });

  async function insertNote(meetingAt = '2020-01-02T10:00:00.000Z') {
    const { rows } = await pool.query(
      `INSERT INTO notes (user_id, title, body, meeting_at, duration_sec, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6)
       RETURNING *`,
      [fixture.owner.id, 'Integration note', 'Original **Markdown** body', meetingAt, 600,
        '2020-01-01T10:00:00.000Z']
    );
    return rows[0];
  }

  async function call(path, options = {}, expectedStatus = 200) {
    const { userId = fixture.owner.id, method = 'GET', body, rawBody } = options;
    const headers = {};
    if (userId !== null) headers['X-User-Id'] = String(userId);
    if (body !== undefined || rawBody !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    assert.equal(response.status, expectedStatus, `${method} ${path}`);
    assert.match(response.headers.get('content-type') ?? '', /^application\/json\b/);
    return response.json();
  }

  async function expectError(path, options, status, message, errors) {
    const body = await call(path, options, status);
    assert.deepEqual(body, {
      success: false,
      message,
      ...(errors === undefined ? {} : { errors }),
    });
  }

  async function readNote() {
    const { rows } = await pool.query('SELECT * FROM notes WHERE id = $1', [fixture.note.id]);
    return rows[0];
  }

  async function readShares() {
    const { rows } = await pool.query(
      'SELECT * FROM note_shares WHERE note_id = $1 ORDER BY user_id',
      [fixture.note.id]
    );
    return rows;
  }

  async function readTrash() {
    const { rows } = await pool.query('SELECT * FROM trash WHERE note_id = $1', [fixture.note.id]);
    return rows;
  }

  async function trashFixture() {
    await pool.query(
      'INSERT INTO trash (user_id, note_id) VALUES ($1, $2)',
      [fixture.owner.id, fixture.note.id]
    );
  }

  function assertNoteDetails(body, { isOwner = true, title = fixture.note.title,
    content = fixture.note.body } = {}) {
    assert.deepEqual(body, {
      success: true,
      note: {
        id: fixture.note.id,
        user_id: fixture.owner.id,
        title,
        body: content,
        meeting_at: fixture.note.meeting_at.toISOString(),
        duration_sec: fixture.note.duration_sec,
        created_at: fixture.note.created_at.toISOString(),
        updated_at: body.note.updated_at,
        owner_name: fixture.owner.name,
        isOwner,
      },
    });
    assert.ok(Number.isFinite(Date.parse(body.note.updated_at)));
  }

  const protectedRoutes = [
    ['GET', '/api/notes'],
    ['GET', '/api/notes/shared'],
    ['GET', '/api/notes/:id'],
    ['PATCH', '/api/notes/:id'],
    ['DELETE', '/api/notes/:id'],
    ['GET', '/api/trash'],
    ['POST', '/api/trash/:id/restore'],
    ['DELETE', '/api/trash/:id'],
  ];

  test('Public endpoints use success envelopes and the users list is ordered by ID', async () => {
    const health = await call('/api/health', { userId: null });
    assert.equal(health.success, true);
    assert.equal(health.ok, true);
    const result = await call('/api/users', { userId: null });
    assert.equal(result.success, true);
    assert.ok(result.users.some((user) => user.id === fixture.owner.id));
    assert.deepEqual(result.users.map((user) => user.id),
      result.users.map((user) => user.id).sort((left, right) => left - right));
  });

  test('Unexpected database failures are logged and return only a general Albanian 500 error', async (t) => {
    const databaseError = new Error('private database detail: connection failed');
    const queryMock = t.mock.method(pool, 'query', async () => { throw databaseError; });
    const logMock = t.mock.method(console, 'error', () => {});
    try {
      await expectError('/api/health', { userId: null }, 500,
        'Ndodhi një gabim në server. Ju lutemi provoni përsëri.');
      assert.equal(logMock.mock.callCount(), 1);
      assert.equal(logMock.mock.calls[0].arguments[0], databaseError);
    } finally {
      queryMock.mock.restore();
      logMock.mock.restore();
    }
  });

  for (const [method, path] of protectedRoutes) {
    test(`${method} ${path} rejects a missing X-User-Id with custom 401 JSON`, async () => {
      await expectError(path.replace(':id', fixture.note.id), { method, userId: null }, 401,
        'Identifikimi i përdoruesit mungon.');
      assert.deepEqual(await readNote(), fixture.note);
    });

    test(`${method} ${path} rejects a nonexistent user with custom 401 JSON`, async () => {
      await pool.query('DELETE FROM users WHERE id = $1', [fixture.outsider.id]);
      await expectError(path.replace(':id', fixture.note.id), { method, userId: fixture.outsider.id }, 401,
        'Përdoruesi nuk u gjet.');
      assert.deepEqual(await readNote(), fixture.note);
    });
  }

  for (const userId of ['abc', '0', '-1', '1.5', '2147483648']) {
    test(`GET /api/notes rejects invalid X-User-Id ${userId} with custom 401 JSON`, async () => {
      await expectError('/api/notes', { userId }, 401,
        'Identifikimi i përdoruesit nuk është i vlefshëm.');
    });
  }

  for (const [method, path] of [
    ['GET', '/api/unknown'],
    ['POST', '/api/unknown'],
    ['GET', '/api/notes/unknown/path'],
    ['GET', '/api/trash/unknown/path'],
  ]) {
    test(`${method} ${path} returns custom 404 JSON`, async () => {
      await expectError(path, { method }, 404, 'Adresa e kërkuar nuk u gjet.');
    });

    test(`${method} ${path} returns 404 without authentication or a database query`, async (t) => {
      const queryMock = t.mock.method(pool, 'query', async () => {
        throw new Error('Unknown routes must not query the database');
      });
      try {
        await expectError(path, { method, userId: null }, 404, 'Adresa e kërkuar nuk u gjet.');
        assert.equal(queryMock.mock.callCount(), 0);
      } finally {
        queryMock.mock.restore();
      }
    });
  }

  const noteIdRoutes = [
    ['GET', (id) => `/api/notes/${id}`],
    ['PATCH', (id) => `/api/notes/${id}`],
    ['DELETE', (id) => `/api/notes/${id}`],
    ['POST', (id) => `/api/trash/${id}/restore`],
    ['DELETE', (id) => `/api/trash/${id}`],
  ];

  for (const [method, path] of noteIdRoutes) {
    test(`${method} ${path('%')} rejects malformed URL encoding with custom 400 JSON`, async () => {
      await expectError(path('%'), { method }, 400, 'Adresa e kërkesës nuk është e vlefshme.');
      assert.deepEqual(await readNote(), fixture.note);
    });

    for (const id of ['abc', '0', '-1', '1.5', '2147483648', '1 OR 1=1']) {
      test(`${method} ${path(id)} rejects invalid note IDs with custom 400 JSON`, async () => {
        await expectError(path(encodeURIComponent(id)), {
          method,
          ...(method === 'PATCH' ? { body: { title: 'Valid title' } } : {}),
        }, 400, 'ID-ja nuk është e vlefshme.');
        assert.deepEqual(await readNote(), fixture.note);
        assert.deepEqual(await readTrash(), []);
      });
    }
  }

  test('PATCH malformed JSON returns a custom 400 JSON error without changing the note', async () => {
    await expectError(`/api/notes/${fixture.note.id}`, {
      method: 'PATCH', rawBody: '{"title":',
    }, 400, 'Formati JSON nuk është i vlefshëm.');
    assert.deepEqual(await readNote(), fixture.note);
  });

  test('PATCH a request exceeding the JSON parser limit returns custom 400 JSON', async () => {
    await expectError(`/api/notes/${fixture.note.id}`, {
      method: 'PATCH', body: { body: 'x'.repeat(1024 * 1024) },
    }, 400, 'Përmbajtja e kërkesës është shumë e madhe.');
    assert.deepEqual(await readNote(), fixture.note);
  });

  test('GET note details as owner includes the body and isOwner true', async () => {
    const body = await call(`/api/notes/${fixture.note.id}`);
    assertNoteDetails(body);
    assert.equal(body.note.updated_at, fixture.note.updated_at.toISOString());
  });

  test('GET note details as shared recipient includes the body and isOwner false', async () => {
    const body = await call(`/api/notes/${fixture.note.id}`, { userId: fixture.recipient.id });
    assertNoteDetails(body, { isOwner: false });
    assert.equal(body.note.updated_at, fixture.note.updated_at.toISOString());
  });

  test('GET another user\'s unshared note returns custom 404 JSON', async () => {
    await expectError(`/api/notes/${fixture.note.id}`, { userId: fixture.outsider.id },
      404, 'Shënimi nuk u gjet.');
  });

  test('PATCH a shared note as recipient returns 403 and preserves all note fields', async () => {
    await expectError(`/api/notes/${fixture.note.id}`, {
      method: 'PATCH', userId: fixture.recipient.id, body: { title: 'Unauthorized edit' },
    }, 403, 'Nuk keni leje të redaktoni këtë shënim.');
    assert.deepEqual(await readNote(), fixture.note);
  });

  for (const method of ['PATCH', 'DELETE']) {
    test(`${method} an unshared note as outsider returns 404 without revealing its existence`, async () => {
      await expectError(`/api/notes/${fixture.note.id}`, {
        method, userId: fixture.outsider.id,
        ...(method === 'PATCH' ? { body: { title: 'Unauthorized edit' } } : {}),
      }, 404, 'Shënimi nuk u gjet.');
      assert.deepEqual(await readNote(), fixture.note);
      assert.deepEqual(await readTrash(), []);
    });
  }

  test('PATCH as owner trims the title, saves the body and advances updated_at in PostgreSQL', async () => {
    const title = 'Updated title';
    const content = 'Updated **Markdown** body';
    const body = await call(`/api/notes/${fixture.note.id}`, {
      method: 'PATCH', body: { title: `  ${title}  `, body: content },
    });
    assertNoteDetails(body, { title, content });
    const stored = await readNote();
    assert.deepEqual(stored, {
      ...fixture.note, title, body: content, updated_at: stored.updated_at,
    });
    assert.ok(stored.updated_at > fixture.note.updated_at);
    assert.equal(body.note.updated_at, stored.updated_at.toISOString());
    assertNoteDetails(await call(`/api/notes/${fixture.note.id}`), { title, content });
    assertNoteDetails(await call(`/api/notes/${fixture.note.id}`, {
      userId: fixture.recipient.id,
    }), { isOwner: false, title, content });
  });

  test('PATCH title only preserves the existing body', async () => {
    const body = await call(`/api/notes/${fixture.note.id}`, {
      method: 'PATCH', body: { title: 'Title only' },
    });
    assertNoteDetails(body, { title: 'Title only' });
    const stored = await readNote();
    assert.equal(stored.title, 'Title only');
    assert.equal(stored.body, fixture.note.body);
  });

  test('PATCH an empty body is allowed and preserves the existing title', async () => {
    const body = await call(`/api/notes/${fixture.note.id}`, {
      method: 'PATCH', body: { body: '' },
    });
    assertNoteDetails(body, { content: '' });
    const stored = await readNote();
    assert.equal(stored.title, fixture.note.title);
    assert.equal(stored.body, '');
  });

  test('PATCH accepts a 200-character trimmed title and a 50,000-character body', async () => {
    const title = 't'.repeat(200);
    const content = 'b'.repeat(50000);
    const body = await call(`/api/notes/${fixture.note.id}`, {
      method: 'PATCH', body: { title: ` ${title} `, body: content },
    });
    assertNoteDetails(body, { title, content });
    const stored = await readNote();
    assert.equal(stored.title, title);
    assert.equal(stored.body, content);
  });

  const invalidUpdates = [
    ['empty title', { title: '' }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { title: ['Titulli nuk mund të jetë bosh.'] }],
    ['whitespace-only title', { title: ' \n\t ' }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { title: ['Titulli nuk mund të jetë bosh.'] }],
    ['201-character title', { title: 't'.repeat(201) }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { title: ['Titulli nuk mund të ketë më shumë se 200 karaktere.'] }],
    ['null title', { title: null }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { title: ['Titulli duhet të jetë tekst.'] }],
    ['numeric title', { title: 123 }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { title: ['Titulli duhet të jetë tekst.'] }],
    ['50,001-character body', { body: 'b'.repeat(50001) }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { body: ['Përmbajtja nuk mund të ketë më shumë se 50,000 karaktere.'] }],
    ['null body', { body: null }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { body: ['Përmbajtja duhet të jetë tekst.'] }],
    ['numeric body', { body: 123 }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { body: ['Përmbajtja duhet të jetë tekst.'] }],
    ['null byte in title', { title: 'Invalid\u0000title' }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { title: ['Titulli përmban karaktere të pavlefshme.'] }],
    ['null byte in body', { body: 'Invalid\u0000body' }, 'Të dhënat e shënimit nuk janë të vlefshme.',
      { body: ['Përmbajtja përmban karaktere të pavlefshme.'] }],
    ['empty update', {}, 'Duhet të përditësoni të paktën titullin ose përmbajtjen.', {}],
    ['unknown field', { title: 'Valid title', user_id: 1 }, 'Kërkesa përmban fusha të palejuara.', {}],
    ['array instead of object', [], 'Të dhënat duhet të jenë një objekt JSON.', {}],
    ['missing request body', undefined, 'Të dhënat e kërkesës mungojnë.', {}],
  ];

  for (const [name, update, message, errors] of invalidUpdates) {
    test(`PATCH rejects ${name} with custom 400 JSON and leaves the note unchanged`, async () => {
      await expectError(`/api/notes/${fixture.note.id}`, { method: 'PATCH', body: update },
        400, message, errors);
      assert.deepEqual(await readNote(), fixture.note);
    });
  }

  test('GET own notes returns newest meetings first, share counts and no full bodies', async () => {
    const older = await insertNote('2020-01-01T10:00:00.000Z');
    const sameMeeting = await insertNote(fixture.note.meeting_at);
    const body = await call('/api/notes');
    assert.equal(body.success, true);
    assert.deepEqual(body.notes.map((note) => note.id), [sameMeeting.id, fixture.note.id, older.id]);
    assert.deepEqual(body.notes.map((note) => note.shared_count), [0, 1, 0]);
    for (const note of body.notes) {
      assert.equal(note.user_id, fixture.owner.id);
      assert.equal(Object.hasOwn(note, 'body'), false);
    }
  });

  test('GET shared notes returns the owner name without full bodies or unrelated notes', async () => {
    await insertNote();
    const body = await call('/api/notes/shared', { userId: fixture.recipient.id });
    assert.equal(body.success, true);
    assert.equal(body.notes.length, 1);
    assert.equal(body.notes[0].id, fixture.note.id);
    assert.equal(body.notes[0].title, fixture.note.title);
    assert.equal(body.notes[0].owner_name, fixture.owner.name);
    assert.equal(Object.hasOwn(body.notes[0], 'body'), false);
    assert.deepEqual(await call('/api/notes/shared', { userId: fixture.outsider.id }), {
      success: true, notes: [],
    });
  });

  test('DELETE as shared recipient returns 403 without adding a trash row', async () => {
    const shares = await readShares();
    await expectError(`/api/notes/${fixture.note.id}`, {
      method: 'DELETE', userId: fixture.recipient.id,
    }, 403, 'Nuk keni leje ta hidhni këtë shënim në kosh.');
    assert.deepEqual(await readNote(), fixture.note);
    assert.deepEqual(await readShares(), shares);
    assert.deepEqual(await readTrash(), []);
  });

  test('Owner trashing a shared note removes it from both active lists and preserves its shares', async () => {
    const shares = await readShares();
    const initial = await call('/api/notes/shared', { userId: fixture.recipient.id });
    assert.equal(initial.success, true);
    assert.deepEqual(initial.notes.map((note) => note.id), [fixture.note.id]);
    assert.deepEqual(await call(`/api/notes/${fixture.note.id}`, { method: 'DELETE' }), {
      success: true, message: 'Shënimi u hodh në kosh me sukses.',
    });
    assert.deepEqual(await readNote(), fixture.note);
    assert.deepEqual(await readShares(), shares);
    const trash = await readTrash();
    assert.equal(trash.length, 1);
    assert.equal(trash[0].user_id, fixture.owner.id);
    assert.equal(trash[0].note_id, fixture.note.id);
    assert.deepEqual(await call('/api/notes'), { success: true, notes: [] });
    assert.deepEqual(await call('/api/notes/shared', { userId: fixture.recipient.id }), {
      success: true, notes: [],
    });
    const body = await call('/api/trash');
    assert.equal(body.success, true);
    assert.deepEqual(body.notes.map((note) => note.id), [fixture.note.id]);
    assert.equal(body.notes[0].trashed_at, trash[0].created_at.toISOString());
    assert.equal(Object.hasOwn(body.notes[0], 'body'), false);
    assert.deepEqual(await call('/api/trash', { userId: fixture.recipient.id }), {
      success: true, notes: [],
    });
  });

  test('Owner restoring the same shared note makes it visible again to owner and recipient', async () => {
    const shares = await readShares();
    const initial = await call('/api/notes/shared', { userId: fixture.recipient.id });
    assert.equal(initial.success, true);
    assert.deepEqual(initial.notes.map((note) => note.id), [fixture.note.id]);
    assert.deepEqual(await call(`/api/notes/${fixture.note.id}`, { method: 'DELETE' }), {
      success: true, message: 'Shënimi u hodh në kosh me sukses.',
    });
    assert.deepEqual(await call('/api/notes/shared', { userId: fixture.recipient.id }), {
      success: true, notes: [],
    });
    assert.deepEqual(await call(`/api/trash/${fixture.note.id}/restore`, { method: 'POST' }), {
      success: true, message: 'Shënimi u rikthye me sukses.',
    });
    assert.deepEqual(await readTrash(), []);
    assert.deepEqual(await readNote(), fixture.note);
    assert.deepEqual(await readShares(), shares);
    for (const [path, userId] of [
      ['/api/notes', fixture.owner.id],
      ['/api/notes/shared', fixture.recipient.id],
    ]) {
      const body = await call(path, { userId });
      assert.equal(body.success, true);
      assert.deepEqual(body.notes.map((note) => note.id), [fixture.note.id]);
    }
    assertNoteDetails(await call(`/api/notes/${fixture.note.id}`, {
      userId: fixture.recipient.id,
    }), { isOwner: false });
    assert.deepEqual(await call('/api/trash'), { success: true, notes: [] });
  });

  for (const role of ['owner', 'recipient']) {
    test(`GET active note detail hides a trashed note from its ${role} with custom 404 JSON`, async () => {
      await trashFixture();
      await expectError(`/api/notes/${fixture.note.id}`, { userId: fixture[role].id },
        404, 'Shënimi nuk u gjet.');
      assert.deepEqual(await readNote(), fixture.note);
    });
  }

  for (const method of ['PATCH', 'DELETE']) {
    test(`${method} a trashed note as owner returns custom 404 JSON and preserves the trash row`, async () => {
      await trashFixture();
      const trash = await readTrash();
      await expectError(`/api/notes/${fixture.note.id}`, {
        method, ...(method === 'PATCH' ? { body: { title: 'Hidden edit' } } : {}),
      }, 404, 'Shënimi nuk u gjet.');
      assert.deepEqual(await readNote(), fixture.note);
      assert.deepEqual(await readTrash(), trash);
    });
  }

  for (const role of ['recipient', 'outsider']) {
    for (const [method, suffix] of [['POST', '/restore'], ['DELETE', '']]) {
      test(`${method} another user's trashed note as ${role} returns custom 404 JSON`, async () => {
        await trashFixture();
        const trash = await readTrash();
        const shares = await readShares();
        await expectError(`/api/trash/${fixture.note.id}${suffix}`, {
          method, userId: fixture[role].id,
        }, 404, 'Shënimi nuk u gjet në kosh.');
        assert.deepEqual(await readNote(), fixture.note);
        assert.deepEqual(await readShares(), shares);
        assert.deepEqual(await readTrash(), trash);
      });
    }
  }

  for (const [method, suffix] of [['POST', '/restore'], ['DELETE', '']]) {
    test(`${method} an active note through trash routes returns custom 404 JSON`, async () => {
      const shares = await readShares();
      await expectError(`/api/trash/${fixture.note.id}${suffix}`, { method },
        404, 'Shënimi nuk u gjet në kosh.');
      assert.deepEqual(await readNote(), fixture.note);
      assert.deepEqual(await readShares(), shares);
      assert.deepEqual(await readTrash(), []);
    });
  }

  test('GET trash lists only the owner\'s notes, most recently trashed first, without bodies', async () => {
    const second = await insertNote();
    await pool.query(
      `INSERT INTO trash (user_id, note_id, created_at)
       VALUES ($1, $2, $3), ($1, $4, $5)`,
      [fixture.owner.id, fixture.note.id, '2020-01-01T10:00:00.000Z',
        second.id, '2020-01-02T10:00:00.000Z']
    );
    const body = await call('/api/trash');
    assert.equal(body.success, true);
    assert.deepEqual(body.notes.map((note) => note.id), [second.id, fixture.note.id]);
    assert.deepEqual(body.notes.map((note) => note.trashed_at), [
      '2020-01-02T10:00:00.000Z', '2020-01-01T10:00:00.000Z',
    ]);
    for (const note of body.notes) {
      assert.equal(note.user_id, fixture.owner.id);
      assert.equal(Object.hasOwn(note, 'body'), false);
    }
    assert.deepEqual(await call('/api/trash', { userId: fixture.outsider.id }), {
      success: true, notes: [],
    });
  });

  test('Owner permanently deletes a disposable trashed note and PostgreSQL cascades all shares and trash', async () => {
    await pool.query('INSERT INTO note_shares (note_id, user_id) VALUES ($1, $2)',
      [fixture.note.id, fixture.outsider.id]);
    await trashFixture();
    assert.equal((await readShares()).length, 2);
    assert.equal((await readTrash()).length, 1);
    assert.deepEqual(await call(`/api/trash/${fixture.note.id}`, { method: 'DELETE' }), {
      success: true, message: 'Shënimi u fshi përgjithmonë.',
    });
    assert.equal(await readNote(), undefined);
    assert.deepEqual(await readShares(), []);
    assert.deepEqual(await readTrash(), []);
    assert.deepEqual(await call('/api/trash'), { success: true, notes: [] });
    for (const userId of [fixture.recipient.id, fixture.outsider.id]) {
      assert.deepEqual(await call('/api/notes/shared', { userId }), { success: true, notes: [] });
    }
    await expectError(`/api/notes/${fixture.note.id}`, {}, 404, 'Shënimi nuk u gjet.');
    await expectError(`/api/trash/${fixture.note.id}`, { method: 'DELETE' },
      404, 'Shënimi nuk u gjet në kosh.');
    await expectError(`/api/trash/${fixture.note.id}/restore`, { method: 'POST' },
      404, 'Shënimi nuk u gjet në kosh.');
  });
});
