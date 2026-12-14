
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

router.use(requireUser);

router.get('/', listOwnNotes);
router.get('/shared', listSharedNotes);
router.get('/:id', getNoteDetails);

router.patch('/:id', editNote);
router.delete('/:id', trashNote);

export default router;
