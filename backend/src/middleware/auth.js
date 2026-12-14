
import { query } from '../db.js';
import { AppError } from '../errors/AppError.js';

export async function requireUser(req, _res, next) {
  const header = req.get('X-User-Id');

  if (!header) {
    throw new AppError(401, 'Identifikimi i përdoruesit mungon.');
  }

  if (!/^\d+$/.test(header)) {
    throw new AppError(401, 'Identifikimi i përdoruesit nuk është i vlefshëm.');
  }

  const id = Number(header);

  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError(401, 'Identifikimi i përdoruesit nuk është i vlefshëm.');
  }

  const { rows } = await query(
    'SELECT id, name, email FROM users WHERE id = $1',
    [id]
  );

  if (!rows[0]) {
    throw new AppError(401, 'Përdoruesi nuk u gjet.');
  }

  req.user = rows[0];

  next();
}
