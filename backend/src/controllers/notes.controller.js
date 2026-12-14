
import { AppError } from '../errors/AppError.js';
import { validateId } from '../validation/id.validation.js';
import { validateNoteUpdate } from '../validation/note.validation.js';

import {
  getOwnNotes,
  getSharedNotes,
  getNoteById,
  updateNote,
} from '../services/notes.service.js';

export async function listOwnNotes(req, res) {
  const notes = await getOwnNotes(req.user.id);

  return res.status(200).json({
    success: true,
    notes,
  });
}

export async function listSharedNotes(req, res) {
  const notes = await getSharedNotes(req.user.id);

  return res.status(200).json({
    success: true,
    notes,
  });
}

export async function getNoteDetails(req, res) {
  const noteId = validateId(req.params.id);

  const note = await getNoteById(
    noteId,
    req.user.id
  );

  if (!note) {
    throw new AppError(404, 'Shënimi nuk u gjet.');
  }

  return res.status(200).json({
    success: true,
    note,
  });
}

export async function editNote(req, res) {
  const noteId = validateId(req.params.id);
  const data = validateNoteUpdate(req.body);
  const userId = req.user.id;

  const updatedNote = await updateNote(
    noteId,
    userId,
    data
  );

  if (!updatedNote) {
    const visibleNote = await getNoteById(
      noteId,
      userId
    );

    if (visibleNote && !visibleNote.isOwner) {
      throw new AppError(
        403,
        'Nuk keni leje për të ndryshuar këtë shënim.'
      );
    }

    throw new AppError(404, 'Shënimi nuk u gjet.');
  }

  return res.status(200).json({
    success: true,
    note: updatedNote,
  });
}
