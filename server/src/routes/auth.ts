import { Router, type Request } from 'express';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  type AuthResponse,
} from '@dnd55/shared';
import {
  createPasswordReset,
  createSession,
  deleteSession,
  hashPassword,
  requireUser,
  sha256,
  verifyPassword,
} from '../auth';
import { passwordResetEmail, sendEmail } from '../email';
import { newId, now, type Db } from '../db';

// Endereço do app para o link do e-mail. Em produção vem de APP_URL ou do domínio de
// produção da Vercel, nunca do cabeçalho Host (que quem faz o pedido controla).
function appUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return req.get('origin') ?? `${req.protocol}://${req.get('host')}`;
}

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

  // Sempre responde 204, exista ou não a conta, para não revelar quais e-mails estão cadastrados.
  r.post('/forgot-password', async (req, res) => {
    const body = forgotPasswordSchema.parse(req.body);
    const row = await db.get<{ id: string; email: string; display_name: string }>(
      'SELECT id, email, display_name FROM users WHERE email = ?',
      body.email.toLowerCase(),
    );
    if (row) {
      const token = await createPasswordReset(db, row.id);
      const link = `${appUrl(req)}/redefinir-senha?token=${encodeURIComponent(token)}`;
      try {
        await sendEmail(passwordResetEmail(row.email, row.display_name, link, body.locale ?? 'pt'));
      } catch (err) {
        console.error('Falha ao enviar e-mail de redefinição de senha', err);
      }
    }
    res.status(204).end();
  });

  // Troca a senha, encerra as outras sessões e já entra na conta.
  r.post('/reset-password', async (req, res) => {
    const body = resetPasswordSchema.parse(req.body);
    const out = await db.tx(async (t) => {
      const reset = await t.get<{ user_id: string }>(
        'SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?',
        sha256(body.token),
        new Date().toISOString(),
      );
      if (!reset) return null;
      await t.run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(body.password), reset.user_id);
      await t.run('DELETE FROM password_resets WHERE user_id = ?', reset.user_id);
      await t.run('DELETE FROM sessions WHERE user_id = ?', reset.user_id);
      const user = (await t.get<{ id: string; email: string; display_name: string }>(
        'SELECT id, email, display_name FROM users WHERE id = ?',
        reset.user_id,
      ))!;
      const result: AuthResponse = {
        token: await createSession(t, user.id),
        user: { id: user.id, email: user.email, displayName: user.display_name },
      };
      return result;
    });
    if (!out) return void res.status(400).json({ error: 'Link de redefinição inválido ou expirado.' });
    res.json(out);
  });

  r.post('/logout', requireUser, async (req, res) => {
    await deleteSession(db, req.token!);
    res.status(204).end();
  });

  r.get('/me', requireUser, (req, res) => void res.json(req.user));

  return r;
}
