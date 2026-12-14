
import express from 'express';
import cors from 'cors';

import publicRoutes from './routes/public.routes.js';
import notesRoutes from './routes/notes.routes.js';
import trashRoutes from './routes/trash.routes.js';

import {
  notFoundHandler,
  errorHandler,
} from './middleware/errorHandler.js';

export const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use('/api', publicRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/trash', trashRoutes);

app.use(notFoundHandler);
app.use(errorHandler);
