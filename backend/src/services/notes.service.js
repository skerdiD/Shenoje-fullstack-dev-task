
import { query } from '../db.js';

export async function getOwnNotes(userId) {
  const { rows } = await query(
    `
      SELECT
        n.id,
        n.user_id,
        n.title,
        n.meeting_at,
        n.duration_sec,
        n.created_at,
        n.updated_at,
        COUNT(ns.user_id)::int AS shared_count
      FROM notes n
      LEFT JOIN note_shares ns
        ON ns.note_id = n.id
      WHERE n.user_id = $1
        AND NOT EXISTS (
          SELECT 1
          FROM trash t
          WHERE t.note_id = n.id
        )
      GROUP BY n.id
      ORDER BY n.meeting_at DESC, n.id DESC
    `,
    [userId]
  );

  return rows;
}

export async function getSharedNotes(userId) {
  const { rows } = await query(
    `
      SELECT
        n.id,
        n.user_id,
        n.title,
        n.meeting_at,
        n.duration_sec,
        n.created_at,
        n.updated_at,
        u.name AS owner_name,
        ns.shared_at
      FROM note_shares ns
      JOIN notes n
        ON n.id = ns.note_id
      JOIN users u
        ON u.id = n.user_id
      WHERE ns.user_id = $1
        AND n.user_id <> $1
        AND NOT EXISTS (
          SELECT 1
          FROM trash t
          WHERE t.note_id = n.id
        )
      ORDER BY n.meeting_at DESC, n.id DESC
    `,
    [userId]
  );

  return rows;
}

export async function getNoteById(noteId, userId) {
  const { rows } = await query(
    `
      SELECT
        n.id,
        n.user_id,
        n.title,
        n.body,
        n.meeting_at,
        n.duration_sec,
        n.created_at,
        n.updated_at,
        u.name AS owner_name,
        (n.user_id = $2) AS "isOwner"
      FROM notes n
      JOIN users u
        ON u.id = n.user_id
      WHERE n.id = $1
        AND NOT EXISTS (
          SELECT 1
          FROM trash t
          WHERE t.note_id = n.id
        )
        AND (
          n.user_id = $2
          OR EXISTS (
            SELECT 1
            FROM note_shares ns
            WHERE ns.note_id = n.id
              AND ns.user_id = $2
          )
        )
    `,
    [noteId, userId]
  );

  return rows[0] ?? null;
}


export async function updateNote(noteId, userId, data) {
  const { rows } = await query(
    `
      UPDATE notes n
      SET
        title = COALESCE($3, n.title),
        body = COALESCE($4, n.body),
        updated_at = NOW()
      FROM users u
      WHERE n.id = $1
        AND n.user_id = $2
        AND u.id = n.user_id
        AND NOT EXISTS (
          SELECT 1
          FROM trash t
          WHERE t.note_id = n.id
        )
      RETURNING
        n.id,
        n.user_id,
        n.title,
        n.body,
        n.meeting_at,
        n.duration_sec,
        n.created_at,
        n.updated_at,
        u.name AS owner_name,
        TRUE AS "isOwner"
    `,
    [
      noteId,
      userId,
      data.title ?? null,
      data.body ?? null,
    ]
  );

  return rows[0] ?? null;
}

export async function moveNoteToTrash(noteId, userId) {
  const { rows } = await query(
    `
      INSERT INTO trash (user_id, note_id)
      SELECT n.user_id, n.id
      FROM notes n
      WHERE n.id = $1
        AND n.user_id = $2
        AND NOT EXISTS (
          SELECT 1
          FROM trash t
          WHERE t.note_id = n.id
        )
      ON CONFLICT (note_id) DO NOTHING
      RETURNING note_id
    `,
    [noteId, userId]
  );

  return rows[0] ?? null;
}
