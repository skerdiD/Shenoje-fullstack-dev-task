
import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const { rows } = await query(
    'SELECT count(*)::int AS notes FROM notes'
  );

  res.json({
    success: true,
    ok: true,
    ...rows[0],
  });
});

router.get('/users', async (_req, res) => {
  const { rows } = await query(
    'SELECT id, name, email FROM users ORDER BY id'
  );

  res.json({ success: true, users: rows });
});

export default router;
