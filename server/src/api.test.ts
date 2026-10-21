import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newCharacterSheet } from '@dnd55/shared';
import { createApp } from './app';
import { openDb } from './db';

let server: Server;
let base: string;

// Roda no SQLite em memória; com TEST_DATABASE_URL roda também contra Postgres.
beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL;
  server = createApp(await openDb(url ? { url } : { file: ':memory:' })).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
});
afterAll(() => void server.close());

async function call(method: string, path: string, token?: string, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}

const register = async (name: string) =>
  (await call('POST', '/auth/register', undefined, { email: `${name}-${Date.now()}@x.com`, displayName: name, password: 'segredo123' }))
    .body.token as string;

describe('fichas e compartilhamento', () => {
  it('fluxo completo: dono, mestre, jogador, link público e conflito de versão', async () => {
    const gm = await register('mestre');
    const player = await register('jogador');
    const other = await register('outro');

    const created = await call('POST', '/characters', player, { data: newCharacterSheet('Thorin', 'fighter') });
    expect(created.status).toBe(201);
    const id = created.body.id;

    expect((await call('GET', `/characters/${id}`, gm)).status).toBe(404);

    const camp = (await call('POST', '/campaigns', gm, { name: 'Mina Perdida' })).body;
    expect(camp.inviteCode).toBeTruthy();
    await call('POST', '/campaigns/join', player, { inviteCode: camp.inviteCode });
    await call('POST', '/campaigns/join', other, { inviteCode: camp.inviteCode });
    expect((await call('PUT', `/characters/${id}/campaigns`, player, { campaignIds: [camp.id] })).status).toBe(200);

    const asGm = await call('GET', `/characters/${id}`, gm);
    expect(asGm.body.access).toBe('edit');
    expect((await call('GET', `/characters/${id}`, other)).body.access).toBe('view');
    expect((await call('PUT', `/characters/${id}`, other, asGm.body)).status).toBe(403);

    const data = { ...asGm.body.data, hp: { ...asGm.body.data.hp, current: 3 } };
    const saved = await call('PUT', `/characters/${id}`, gm, { version: asGm.body.version, data });
    expect(saved.body.version).toBe(2);
    const stale = await call('PUT', `/characters/${id}`, player, { version: 1, data });
    expect(stale.status).toBe(409);
    expect(stale.body.current.data.hp.current).toBe(3);

    const { shareToken } = (await call('POST', `/characters/${id}/share-link`, player)).body;
    expect((await call('GET', `/shared/${shareToken}`)).body.data.name).toBe('Thorin');
    await call('DELETE', `/characters/${id}/share-link`, player);
    expect((await call('GET', `/shared/${shareToken}`)).status).toBe(404);

    expect((await call('GET', '/characters', gm)).body).toHaveLength(1);
    expect((await call('DELETE', `/characters/${id}`, gm)).status).toBe(403);
  });

  it('rejeita ficha inválida e acesso sem login', async () => {
    const t = await register('valida');
    expect((await call('POST', '/characters', t, { data: { name: '' } })).status).toBe(400);
    expect((await call('GET', '/characters')).status).toBe(401);
  });
});
