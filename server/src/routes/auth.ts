import { Router } from 'express';
import { loginSchema, registerSchema, type AuthResponse } from '@dnd55/shared';
import { createSession, deleteSession, hashPassword, requireUser, verifyPassword } from '../auth';
import { newId, now, type Db } from '../db';

export function authRoutes(db: Db) {
  const r = Router();

  r.post('/register', async (req, res) => {
    const body = registerSchema.parse(req.body);
    const email = body.email.toLowerCase();
    if (await db.get('SELECT 1 FROM users WHERE email = ?', email)) {
      return void res.status(409).json({ error: 'E-mail já cadastrado.' });
    }
    const id = newId();
    await db.run(
      'INSERT INTO users (id, email, display_name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      id,
      email,
      body.displayName,
      hashPassword(body.password),
      now(),
    );
    const out: AuthResponse = { token: await createSession(db, id), user: { id, email, displayName: body.displayName } };
    res.status(201).json(out);
  });

  r.post('/login', async (req, res) => {
    const body = loginSchema.parse(req.body);
    const row = await db.get<{ id: string; email: string; display_name: string; password_hash: string }>(
      'SELECT id, email, display_name, password_hash FROM users WHERE email = ?',
      body.email.toLowerCase(),
    );
    if (!row || !verifyPassword(body.password, row.password_hash)) {
      return void res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    }
    const out: AuthResponse = {
      token: await createSession(db, row.id),
      user: { id: row.id, email: row.email, displayName: row.display_name },
    };
    res.json(out);
  });

  r.post('/logout', requireUser, async (req, res) => {
    await deleteSession(db, req.token!);
    res.status(204).end();
  });

  r.get('/me', requireUser, (req, res) => void res.json(req.user));

  return r;
}
