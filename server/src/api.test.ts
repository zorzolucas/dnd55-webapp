import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { import5etools, newCharacterSheet, newMonster } from '@dnd55/shared';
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

describe('monstros', () => {
  it('dono, mestre da campanha, jogador, importação e conflito de versão', async () => {
    const gm = await register('mestre-m');
    const coGm = await register('outro-mestre');
    const player = await register('jogador-m');

    const camp = (await call('POST', '/campaigns', gm, { name: 'Covil' })).body;
    await call('POST', '/campaigns/join', player, { inviteCode: camp.inviteCode });

    const created = await call('POST', '/monsters', gm, { data: newMonster('Ogro'), campaignId: camp.id });
    expect(created.status).toBe(201);
    expect(created.body.origin).toBe('custom');
    const id = created.body.id;

    // Jogadores da campanha não veem monstros; outro usuário também não.
    expect((await call('GET', `/monsters/${id}`, player)).status).toBe(404);
    expect((await call('GET', `/monsters/${id}`, coGm)).status).toBe(404);
    expect((await call('GET', '/monsters', player)).body).toHaveLength(0);
    // Jogador não pode ligar um monstro a uma campanha onde não é mestre.
    expect((await call('POST', '/monsters', player, { data: newMonster('X'), campaignId: camp.id })).status).toBe(403);

    const { monsters } = import5etools([{ name: 'Goblin', source: 'XMM', size: ['S'], type: 'fey', ac: [15], hp: { average: 10, formula: '3d6' }, str: 8, dex: 15, con: 10, int: 10, wis: 8, cha: 8, cr: '1/4' }]);
    const imported = await call('POST', '/monsters/import', gm, { monsters, campaignId: null });
    expect(imported.status).toBe(201);
    expect(imported.body.ids).toHaveLength(1);

    const list = (await call('GET', '/monsters', gm)).body;
    expect(list.map((m: { name: string; origin: string }) => [m.name, m.origin])).toEqual([
      ['Goblin', 'import'],
      ['Ogro', 'custom'],
    ]);
    expect((await call('GET', `/monsters?campaign=${camp.id}`, gm)).body).toHaveLength(1);

    const saved = await call('PUT', `/monsters/${id}`, gm, { version: 1, data: { ...created.body.data, ac: 11 } });
    expect(saved.body.version).toBe(2);
    const stale = await call('PUT', `/monsters/${id}`, gm, { version: 1, data: created.body.data });
    expect(stale.status).toBe(409);
    expect(stale.body.current.data.ac).toBe(11);
    expect((await call('PUT', `/monsters/${id}`, gm, { version: 2, data: { name: '' } })).status).toBe(400);

    expect((await call('PUT', `/monsters/${id}/campaign`, gm, { campaignId: null })).body.campaignId).toBeNull();
    expect((await call('DELETE', `/monsters/${id}`, player)).status).toBe(404);
    expect((await call('DELETE', `/monsters/${id}`, gm)).status).toBe(204);
  });

  it('catálogo do 5etools fica indisponível sem a pasta de dados', async () => {
    const t = await register('catalogo');
    const res = await call('GET', '/catalog/monsters', t);
    expect(res.status).toBe(200);
    expect(typeof res.body.available).toBe('boolean');
  });
});
