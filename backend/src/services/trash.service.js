
import { query } from '../db.js';

export async function getTrashedNotes(userId) {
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
        t.created_at AS trashed_at
      FROM trash t
      JOIN notes n
        ON n.id = t.note_id
      WHERE t.user_id = $1
        AND n.user_id = $1
      ORDER BY t.created_at DESC, n.id DESC
    `,
    [userId]
  );

  return rows;
}

export async function restoreNote(noteId, userId) {
  const { rows } = await query(
    `
      DELETE FROM trash t
      USING notes n
      WHERE t.note_id = n.id
        AND t.note_id = $1
        AND t.user_id = $2
        AND n.user_id = $2
      RETURNING t.note_id
    `,
    [noteId, userId]
  );

  return rows[0] ?? null;
}

export async function permanentlyDeleteNote(noteId, userId) {
  const { rows } = await query(
    `
      DELETE FROM notes n
      WHERE n.id = $1
        AND n.user_id = $2
        AND EXISTS (
          SELECT 1
          FROM trash t
          WHERE t.note_id = n.id
            AND t.user_id = $2
        )
      RETURNING n.id
    `,
    [noteId, userId]
  );

  return rows[0] ?? null;
}
