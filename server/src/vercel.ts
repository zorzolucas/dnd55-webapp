import express from 'express';
import { createApp } from './app';
import { lazyDb, openDb } from './db';

// Entrada do serviço "server" na Vercel (framework Express). A Vercel encaminha
// /api/* com o caminho original, então as rotas continuam montadas em /api.
// A conexão e as migrações são feitas uma vez por instância, na primeira requisição.
const app = process.env.DATABASE_URL
  ? createApp(lazyDb(() => openDb()))
  : express().use((_req, res) => {
      // Sem banco hospedado o SQLite não persistiria na Vercel; avisa em vez de quebrar.
      res.status(503).json({ error: 'Banco de dados não configurado (DATABASE_URL).' });
    });

export default app;
