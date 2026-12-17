import express, { type ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { authenticate } from './auth';
import type { Db } from './db';
import { authRoutes } from './routes/auth';
import { campaignRoutes } from './routes/campaigns';
import { catalogRoutes } from './routes/catalog';
import { characterRoutes } from './routes/characters';
import { encounterRoutes } from './routes/encounters';
import { journalRoutes } from './routes/journal';
import { mapRoutes } from './routes/maps';
import { monsterRoutes } from './routes/monsters';
import { rollRoutes } from './routes/rolls';

export function createApp(db: Db) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use('/api', authenticate(db));
  app.use('/api/auth', authRoutes(db));
  app.use('/api', encounterRoutes(db));
  app.use('/api/campaigns', campaignRoutes(db));
  app.use('/api/campaigns', rollRoutes(db));
  app.use('/api/campaigns', journalRoutes(db));
  app.use('/api/monsters', monsterRoutes(db));
  app.use('/api/maps', mapRoutes(db));
  app.use('/api/catalog', catalogRoutes());
  app.use('/api', characterRoutes(db));
  app.use('/api', (_req, res) => void res.status(404).json({ error: 'Rota não encontrada.' }));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
      return void res.status(400).json({ error: 'Dados inválidos.', issues: err.issues });
    }
    console.error(err);
    res.status(500).json({ error: 'Erro interno.' });
  };
  app.use(onError);
  return app;
}
