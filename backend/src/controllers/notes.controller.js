
import { AppError } from '../errors/AppError.js';
import { validateId } from '../validation/id.validation.js';
import {
  getOwnNotes,
  getSharedNotes,
  getNoteById,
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
    throw new AppError(
      404,
      'Shënimi nuk u gjet.'
    );
  }

  return res.status(200).json({
    success: true,
    note,
  });
}
