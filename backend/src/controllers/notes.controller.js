import { AppError } from '../errors/AppError.js';
import { validateId } from '../validation/id.validation.js';
import { validateNoteUpdate } from '../validation/note.validation.js';
import {
  getOwnNotes,
  getSharedNotes,
  getNoteById,
  updateNote,
  moveNoteToTrash,
} from '../services/notes.service.js';

export async function listOwnNotes(req, res) {
  const notes = await getOwnNotes(req.user.id);
  return res.status(200).json({ success: true, notes });
}

export async function listSharedNotes(req, res) {
  const notes = await getSharedNotes(req.user.id);
  return res.status(200).json({ success: true, notes });
}

export async function getNoteDetails(req, res) {
  const noteId = validateId(req.params.id);
  const note = await getNoteById(noteId, req.user.id);

  if (!note) {
    throw new AppError(404, 'Shënimi nuk u gjet.');
  }

  return res.status(200).json({ success: true, note });
}

export async function editNote(req, res) {
  const noteId = validateId(req.params.id);
  const data = validateNoteUpdate(req.body);
  const note = await getNoteById(noteId, req.user.id);

  if (!note) {
    throw new AppError(404, 'Shënimi nuk u gjet.');
  }

  if (!note.isOwner) {
    throw new AppError(403, 'Nuk keni leje të redaktoni këtë shënim.');
  }

  const updatedNote = await updateNote(noteId, req.user.id, data);

  if (!updatedNote) {
    throw new AppError(404, 'Shënimi nuk u gjet.');
  }

  return res.status(200).json({ success: true, note: updatedNote });
}

export async function trashNote(req, res) {
  const noteId = validateId(req.params.id);
  const note = await getNoteById(noteId, req.user.id);

  if (!note) {
    throw new AppError(404, 'Shënimi nuk u gjet.');
  }

  if (!note.isOwner) {
    throw new AppError(403, 'Nuk keni leje ta hidhni këtë shënim në kosh.');
  }

  const trashedNote = await moveNoteToTrash(noteId, req.user.id);

  if (!trashedNote) {
    throw new AppError(404, 'Shënimi nuk u gjet.');
  }

  return res.status(200).json({
    success: true,
    message: 'Shënimi u hodh në kosh me sukses.',
  });
}
