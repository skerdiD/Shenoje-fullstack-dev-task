
import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';
import {
  listOwnNotes,
  listSharedNotes,
  getNoteDetails,
} from '../controllers/notes.controller.js';

const router = Router();

router.use(requireUser);

router.get('/', listOwnNotes);
router.get('/shared', listSharedNotes);
router.get('/:id', getNoteDetails);

export default router;
