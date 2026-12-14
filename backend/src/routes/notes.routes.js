
import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';

import {
  listOwnNotes,
  listSharedNotes,
  getNoteDetails,
  editNote,
  trashNote,
} from '../controllers/notes.controller.js';

const router = Router();

router.get('/', requireUser, listOwnNotes);
router.get('/shared', requireUser, listSharedNotes);
router.get('/:id', requireUser, getNoteDetails);

router.patch('/:id', requireUser, editNote);
router.delete('/:id', requireUser, trashNote);

export default router;
