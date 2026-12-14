
import { AppError } from '../errors/AppError.js';
import { validateId } from '../validation/id.validation.js';

import {
  getTrashedNotes,
  restoreNote,
  permanentlyDeleteNote,
} from '../services/trash.service.js';

export async function listTrash(req, res) {
  const notes = await getTrashedNotes(req.user.id);

  return res.status(200).json({
    success: true,
    notes,
  });
}

export async function restoreTrashedNote(req, res) {
  const noteId = validateId(req.params.id);

  const restoredNote = await restoreNote(
    noteId,
    req.user.id
  );

  if (!restoredNote) {
    throw new AppError(
      404,
      'Shënimi nuk u gjet në kosh.'
    );
  }

  return res.status(200).json({
    success: true,
    message: 'Shënimi u rikthye me sukses.',
  });
}

export async function deleteTrashedNote(req, res) {
  const noteId = validateId(req.params.id);

  const deletedNote = await permanentlyDeleteNote(
    noteId,
    req.user.id
  );

  if (!deletedNote) {
    throw new AppError(
      404,
      'Shënimi nuk u gjet në kosh.'
    );
  }

  return res.status(200).json({
    success: true,
    message: 'Shënimi u fshi përgjithmonë.',
  });
}
