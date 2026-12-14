
import { Router } from 'express';
import { requireUser } from '../middleware/auth.js';

import {
  listTrash,
  restoreTrashedNote,
  deleteTrashedNote,
} from '../controllers/trash.controller.js';

const router = Router();

router.get('/', requireUser, listTrash);

router.post(
  '/:id/restore',
  requireUser,
  restoreTrashedNote
);

router.delete(
  '/:id',
  requireUser,
  deleteTrashedNote
);

export default router;
