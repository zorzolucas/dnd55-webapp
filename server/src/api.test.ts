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
    expect(asGm.body.gm).toBe(true);
    expect((await call('GET', `/characters/${id}`, player)).body.gm).toBe(false);
    // Outro jogador da campanha não vê nem edita a ficha, nem a encontra nas listas.
    expect((await call('GET', `/characters/${id}`, other)).status).toBe(404);
    expect((await call('PUT', `/characters/${id}`, other, asGm.body)).status).toBe(404);
    expect((await call('GET', '/characters', other)).body).toHaveLength(0);
    const otherSheet = (await call('POST', '/characters', other, { data: newCharacterSheet('Mira', 'wizard') })).body;
    await call('PUT', `/characters/${otherSheet.id}/campaigns`, other, { campaignIds: [camp.id] });
    const names = async (token: string) =>
      (await call('GET', `/campaigns/${camp.id}`, token)).body.characters.map((c: { name: string }) => c.name).sort();
    expect(await names(other)).toEqual(['Mira']);
    expect(await names(player)).toEqual(['Thorin']);
    expect(await names(gm)).toEqual(['Mira', 'Thorin']);
    await call('DELETE', `/characters/${otherSheet.id}`, other);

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

    // Subir de nível na campanha: só com a liberação do mestre.
    const cur = (await call('GET', `/characters/${id}`, player)).body;
    const up = (sheet: typeof cur.data, levelUps = sheet.levelUps) => ({
      ...sheet,
      levelUps,
      classes: [{ ...sheet.classes[0], level: sheet.classes[0].level + 1 }],
    });
    const blocked = await call('PUT', `/characters/${id}`, player, { version: cur.version, data: up(cur.data, 1) });
    expect(blocked.status).toBe(403);
    const released = await call('PUT', `/characters/${id}`, gm, { version: cur.version, data: { ...cur.data, levelUps: 1 } });
    expect(released.body.data.levelUps).toBe(1);
    const leveled = await call('PUT', `/characters/${id}`, player, { version: released.body.version, data: up(released.body.data) });
    expect(leveled.status).toBe(200);
    expect(leveled.body.data.classes[0].level).toBe(2);
    expect(leveled.body.data.levelUps).toBe(0);

    expect((await call('GET', '/characters', gm)).body).toHaveLength(1);
    expect((await call('DELETE', `/characters/${id}`, gm)).status).toBe(403);
  });

  it('rejeita ficha inválida e acesso sem login', async () => {
    const t = await register('valida');
    expect((await call('POST', '/characters', t, { data: { name: '' } })).status).toBe(400);
    expect((await call('GET', '/characters')).status).toBe(401);
  });
});

describe('edições (5.5 e 5e 2014)', () => {
  it('ficha e monstro só entram em campanha da mesma edição, e a edição não muda', async () => {
    const gm = await register('mestre2014');
    const camp = (await call('POST', '/campaigns', gm, { name: 'Phandelver', edition: '2014' })).body;
    expect(camp.edition).toBe('2014');
    expect((await call('POST', '/campaigns', gm, { name: 'Nova' })).body.edition).toBe('55');

    const novo = (await call('POST', '/characters', gm, { data: newCharacterSheet('Ana', 'wizard') })).body;
    const velho = (await call('POST', '/characters', gm, { data: newCharacterSheet('Bruenor', 'fighter', '2014') })).body;
    expect((await call('PUT', `/characters/${novo.id}/campaigns`, gm, { campaignIds: [camp.id] })).status).toBe(400);
    expect((await call('PUT', `/characters/${velho.id}/campaigns`, gm, { campaignIds: [camp.id] })).status).toBe(200);
    const list = (await call('GET', '/characters', gm)).body;
    expect(list.find((c: { id: string }) => c.id === velho.id).edition).toBe('2014');

    // Trocar a edição pelo PUT não pega.
    const put = await call('PUT', `/characters/${velho.id}`, gm, { version: velho.version, data: { ...velho.data, edition: '55' } });
    expect(put.body.data.edition).toBe('2014');

    expect((await call('POST', '/monsters', gm, { data: newMonster('Orc'), campaignId: camp.id })).status).toBe(403);
    const orc = await call('POST', '/monsters', gm, { data: newMonster('Orc', '2014'), campaignId: camp.id });
    expect(orc.status).toBe(201);
    const goblin = (await call('POST', '/monsters', gm, { data: newMonster('Goblin') })).body;
    expect((await call('PUT', `/monsters/${goblin.id}/campaign`, gm, { campaignId: camp.id })).status).toBe(403);

    // No combate de uma campanha 2014 só entram monstros 2014.
    const enc = (await call('POST', `/campaigns/${camp.id}/encounters`, gm, { name: 'Emboscada' })).body;
    expect(enc.edition).toBe('2014');
    const add = (monsterId: string) =>
      call('POST', `/encounters/${enc.id}/actions`, gm, { type: 'add', combatants: [{ kind: 'monster', monsterId, count: 1, hpMode: 'average', hidden: false }] });
    expect((await add(goblin.id)).status).toBe(400);
    expect((await add(orc.body.id)).status).toBe(200);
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
    expect(list[0]).toMatchObject({ sizes: ['S'], typeKey: 'fey', edition: '55', legendary: false, spellcaster: false });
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

  it('catálogos do 5etools respondem com ou sem a pasta de dados', async () => {
    const t = await register('catalogo');
    const res = await call('GET', '/catalog/monsters', t);
    expect(res.status).toBe(200);
    expect(typeof res.body.available).toBe('boolean');
    const ch = await call('GET', '/catalog/character', t);
    expect(ch.status).toBe(200);
    expect(typeof ch.body.available).toBe('boolean');
    expect(Array.isArray(ch.body.classes)).toBe(true);
    expect((await call('GET', '/catalog/character/class/XPHB/Nada', t)).status).not.toBe(200);
    const idx = await call('GET', '/catalog/monsters-index', t);
    expect(idx.status).toBe(200);
    expect(Array.isArray(idx.body.monsters)).toBe(true);
    expect((await call('POST', '/catalog/monsters-entries', t, { keys: [] })).status).toBe(400);
  });
});

describe('combates', () => {
  it('mestre monta e conduz; jogador vê só o permitido e mexe no próprio personagem; dano vai para a ficha', async () => {
    const gm = await register('mestre-c');
    const player = await register('jogador-c');
    const other = await register('outro-c');

    const camp = (await call('POST', '/campaigns', gm, { name: 'Ponte' })).body;
    await call('POST', '/campaigns/join', player, { inviteCode: camp.inviteCode });
    await call('POST', '/campaigns/join', other, { inviteCode: camp.inviteCode });
    const sheet = { ...newCharacterSheet('Lia', 'rogue'), hp: { max: 12, current: 12, temp: 0 } };
    const pc = (await call('POST', '/characters', player, { data: sheet })).body;
    await call('PUT', `/characters/${pc.id}/campaigns`, player, { campaignIds: [camp.id] });
    const ogre = (await call('POST', '/monsters', gm, { data: { ...newMonster('Ogro'), hp: { average: 59, formula: '7d10 + 21' } }, campaignId: camp.id })).body;

    expect((await call('POST', `/campaigns/${camp.id}/encounters`, player, { name: 'X' })).status).toBe(403);
    const created = await call('POST', `/campaigns/${camp.id}/encounters`, gm, { name: 'Emboscada' });
    expect(created.status).toBe(201);
    const id = created.body.id;
    expect(created.body.combatants.map((c: { name: string }) => c.name)).toEqual(['Lia']);

    const act = (token: string, action: unknown) => call('POST', `/encounters/${id}/actions`, token, action);

    // Em preparação, jogadores não veem o combate.
    expect((await call('GET', `/encounters/${id}`, player)).status).toBe(404);
    expect((await call('GET', `/campaigns/${camp.id}/encounters`, player)).body).toHaveLength(0);

    const added = await act(gm, { type: 'add', combatants: [{ kind: 'monster', monsterId: ogre.id, count: 2 }, { kind: 'custom', name: 'Batedor', hp: 7, hidden: true }] });
    expect(added.status).toBe(200);
    expect(added.body.combatants.map((c: { name: string }) => c.name)).toEqual(['Lia', 'Ogro 1', 'Ogro 2', 'Batedor']);
    const [lia, ogre1] = added.body.combatants;
    expect(ogre1.hp).toEqual({ current: 59, max: 59, temp: 0 });

    await act(gm, { type: 'rollInitiative', scope: 'monsters' });
    expect((await act(gm, { type: 'start' })).body.status).toBe('active');

    const asPlayer = (await call('GET', `/encounters/${id}`, player)).body;
    expect(asPlayer.combatants).toHaveLength(3); // o Batedor está oculto
    const pOgre = asPlayer.combatants.find((c: { name: string }) => c.name === 'Ogro 1');
    expect(pOgre.hp).toBeUndefined();
    expect(pOgre.health).toBe('unhurt');
    expect(asPlayer.combatants.find((c: { id: string }) => c.id === lia.id).canEdit).toBe(true);
    expect(asPlayer.combatants.find((c: { id: string }) => c.id === lia.id).hp).toEqual({ current: 12, max: 12, temp: 0 });
    // Outro jogador vê a Lia como vê os monstros: sem números nem link para a ficha.
    const asOther = (await call('GET', `/encounters/${id}`, other)).body.combatants.find((c: { id: string }) => c.id === lia.id);
    expect(asOther).toMatchObject({ name: 'Lia', refId: null, canEdit: false, health: 'unhurt' });
    expect(asOther.hp).toBeUndefined();
    expect(asOther.ac).toBeUndefined();
    expect(asPlayer.log.some((l: { text: string }) => l.text.includes('Batedor'))).toBe(false);

    // Polling: sem mudanças responde 204.
    expect((await call('GET', `/encounters/${id}?etag=${asPlayer.etag}`, player)).status).toBe(204);

    // Jogador rola a própria iniciativa, mas não mexe em monstros nem passa o turno.
    expect((await act(player, { type: 'rollInitiative', scope: 'ids', ids: [lia.id] })).status).toBe(200);
    expect((await act(player, { type: 'hp', id: ogre1.id, mode: 'damage', amount: 5 })).status).toBe(403);
    expect((await act(other, { type: 'hp', id: lia.id, mode: 'damage', amount: 5 })).status).toBe(403);
    expect((await act(player, { type: 'next' })).status).toBe(403);
    expect((await act(player, { type: 'update', id: lia.id, initiative: 14, hidden: true })).status).toBe(403);

    // Dano do mestre no personagem vai para a ficha (e muda o etag).
    const hit = await act(gm, { type: 'hp', id: lia.id, mode: 'damage', amount: 5 });
    expect(hit.body.combatants.find((c: { id: string }) => c.id === lia.id).hp.current).toBe(7);
    expect((await call('GET', `/characters/${pc.id}`, player)).body.data.hp.current).toBe(7);
    expect((await call('GET', `/encounters/${id}?etag=${asPlayer.etag}`, player)).status).toBe(200);

    // Mudança na ficha aparece no combate.
    const ch = (await call('GET', `/characters/${pc.id}`, player)).body;
    await call('PUT', `/characters/${pc.id}`, player, { version: ch.version, data: { ...ch.data, hp: { ...ch.data.hp, current: 10 } } });
    const after = (await call('GET', `/encounters/${id}`, gm)).body;
    expect(after.combatants.find((c: { id: string }) => c.id === lia.id).hp.current).toBe(10);

    // Ações simultâneas não se perdem nem dão conflito.
    const results = await Promise.all(
      Array.from({ length: 5 }, () => act(gm, { type: 'hp', id: ogre1.id, mode: 'damage', amount: 1 })),
    );
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    const final = (await call('GET', `/encounters/${id}`, gm)).body;
    expect(final.combatants.find((c: { id: string }) => c.id === ogre1.id).hp.current).toBe(54);

    expect((await call('DELETE', `/encounters/${id}`, player)).status).toBe(403);
    expect((await call('DELETE', `/encounters/${id}`, gm)).status).toBe(204);
  });
});

describe('histórico de rolagens da mesa', () => {
  it('membros rolam e veem; rolagem só do mestre fica escondida dos jogadores', async () => {
    const gm = await register('mestre');
    const player = await register('jogador');
    const other = await register('de-fora');
    const camp = (await call('POST', '/campaigns', gm, { name: 'Dados na mesa' })).body;
    await call('POST', '/campaigns/join', player, { inviteCode: camp.inviteCode });

    const attack = {
      kind: 'attack',
      label: 'Ataque: Espada longa',
      source: 'Thorin',
      total: 25,
      d20: { rolls: [20, 7], bonus: 5, mode: 'advantage' },
      outcome: 'crit',
    };
    const posted = await call('POST', `/campaigns/${camp.id}/rolls`, player, attack);
    expect(posted.status).toBe(201);
    expect(posted.body).toMatchObject({ ...attack, userName: 'jogador', gmOnly: false });

    await call('POST', `/campaigns/${camp.id}/rolls`, gm, {
      kind: 'damage', label: 'Goblin: Cimitarra', source: 'Goblin', total: 6, detail: '1d6 (4) + 2', gmOnly: true,
    });

    const asGm = await call('GET', `/campaigns/${camp.id}/rolls`, gm);
    expect(asGm.body.role).toBe('gm');
    expect(asGm.body.rolls.map((r: { label: string }) => r.label)).toEqual(['Ataque: Espada longa', 'Goblin: Cimitarra']);
    const asPlayer = await call('GET', `/campaigns/${camp.id}/rolls`, player);
    expect(asPlayer.body.rolls.map((r: { label: string }) => r.label)).toEqual(['Ataque: Espada longa']);

    const newer = await call('GET', `/campaigns/${camp.id}/rolls?since=${encodeURIComponent(posted.body.at)}`, gm);
    expect(newer.body.rolls.map((r: { label: string }) => r.label)).toEqual(['Goblin: Cimitarra']);

    expect((await call('GET', `/campaigns/${camp.id}/rolls`, other)).status).toBe(404);
    expect((await call('POST', `/campaigns/${camp.id}/rolls`, other, attack)).status).toBe(404);
    expect((await call('POST', `/campaigns/${camp.id}/rolls`, player, { ...attack, kind: 'xyz' })).status).toBe(400);
  });
});

describe('diário e wiki da campanha', () => {
  it('mestre escreve; jogador lê só o publicado e as páginas visíveis; resumo pega as rolagens', async () => {
    const gm = await register('mestre');
    const player = await register('jogador');
    const other = await register('de-fora');
    const camp = (await call('POST', '/campaigns', gm, { name: 'Crônicas' })).body;
    await call('POST', '/campaigns/join', player, { inviteCode: camp.inviteCode });
    await call('POST', `/campaigns/${camp.id}/rolls`, player, {
      kind: 'attack', label: 'Ataque: Machado', source: 'Thorin', total: 24, d20: { rolls: [20], bonus: 4, mode: 'normal' }, outcome: 'crit',
    });

    expect((await call('POST', `/campaigns/${camp.id}/sessions`, player, { playedOn: '2026-12-10' })).status).toBe(403);
    const s1 = await call('POST', `/campaigns/${camp.id}/sessions`, gm, { title: 'A mina', playedOn: '2026-12-10' });
    expect(s1.status).toBe(201);
    expect(s1.body.number).toBe(1);
    expect(s1.body.summary.rolls).toEqual([expect.objectContaining({ source: 'Thorin', outcome: 'crit', userName: 'jogador' })]);

    // Rascunho não aparece para o jogador.
    expect((await call('GET', `/campaigns/${camp.id}/sessions`, player)).body).toEqual([]);
    expect((await call('GET', `/campaigns/${camp.id}/sessions/${s1.body.id}`, player)).status).toBe(404);

    const update = { title: 'A mina', playedOn: '2026-12-10', gmNotes: 'O anão é o traidor', recap: 'O grupo conheceu o [[Velho Bram]].', published: true };
    const saved = await call('PUT', `/campaigns/${camp.id}/sessions/${s1.body.id}`, gm, { ...update, version: s1.body.version });
    expect(saved.status).toBe(200);
    expect((await call('PUT', `/campaigns/${camp.id}/sessions/${s1.body.id}`, gm, { ...update, version: s1.body.version })).status).toBe(409);
    const read = (await call('GET', `/campaigns/${camp.id}/sessions/${s1.body.id}`, player)).body;
    expect(read.recap).toContain('Velho Bram');
    expect(read.gmNotes).toBeUndefined();
    expect(read.summary).toBeUndefined();

    // A segunda sessão resume só o que veio depois da primeira.
    const s2 = (await call('POST', `/campaigns/${camp.id}/sessions`, gm, { playedOn: '2026-12-17' })).body;
    expect(s2.number).toBe(2);
    expect(s2.summary.rolls).toEqual([]);

    // Wiki
    expect((await call('POST', `/campaigns/${camp.id}/wiki`, player, { title: 'X' })).status).toBe(403);
    const bram = await call('POST', `/campaigns/${camp.id}/wiki`, gm, { title: 'Velho Bram', kind: 'npc', body: 'Ferreiro de [[Pedravila]].', gmSecret: 'Espião' });
    expect(bram.status).toBe(201);
    expect(bram.body.slug).toBe('velho-bram');
    expect(bram.body.backlinks).toEqual([{ kind: 'session', title: '1. A mina', sessionId: s1.body.id }]);
    expect((await call('POST', `/campaigns/${camp.id}/wiki`, gm, { title: 'velho  bram' })).status).toBe(409);
    await call('POST', `/campaigns/${camp.id}/wiki`, gm, { title: 'Pedravila', kind: 'place' });
    await call('POST', `/campaigns/${camp.id}/wiki`, gm, { title: 'Plano do vilão', gmOnly: true });

    const index = (await call('GET', `/campaigns/${camp.id}/wiki`, player)).body;
    expect(index.pages.map((p: { title: string }) => p.title)).toEqual(['Pedravila', 'Velho Bram']);
    expect((await call('GET', `/campaigns/${camp.id}/wiki/plano-do-vilao`, player)).status).toBe(404);
    const town = (await call('GET', `/campaigns/${camp.id}/wiki/pedravila`, player)).body;
    expect(town.backlinks).toEqual([{ kind: 'page', title: 'Velho Bram', slug: 'velho-bram' }]);
    const bramAsPlayer = (await call('GET', `/campaigns/${camp.id}/wiki/velho-bram`, player)).body;
    expect(bramAsPlayer.gmSecret).toBeUndefined();

    const renamed = await call('PUT', `/campaigns/${camp.id}/wiki/velho-bram`, gm, { ...bram.body, title: 'Bram, o Ferreiro' });
    expect(renamed.body.slug).toBe('bram-o-ferreiro');
    expect((await call('GET', `/campaigns/${camp.id}/wiki`, other)).status).toBe(404);

    // Discord: só o mestre configura, só endereço de webhook do Discord, jogador não vê.
    expect((await call('PUT', `/campaigns/${camp.id}/discord`, player, { webhookUrl: '' })).status).toBe(403);
    expect((await call('PUT', `/campaigns/${camp.id}/discord`, gm, { webhookUrl: 'https://evil.com/x' })).status).toBe(400);
    const hook = 'https://discord.com/api/webhooks/123/abc';
    expect((await call('PUT', `/campaigns/${camp.id}/discord`, gm, { webhookUrl: hook })).body.webhookUrl).toBe(hook);
    expect((await call('GET', `/campaigns/${camp.id}`, gm)).body.discordWebhook).toBe(hook);
    expect((await call('GET', `/campaigns/${camp.id}`, player)).body.discordWebhook).toBeUndefined();
    expect((await call('POST', `/campaigns/${camp.id}/sessions/${s2.id}/discord`, gm)).status).toBe(400); // não publicada
    await call('PUT', `/campaigns/${camp.id}/discord`, gm, { webhookUrl: '' });
    expect((await call('POST', `/campaigns/${camp.id}/discord/test`, gm)).status).toBe(400);

    // IA sem chave no servidor: desligada.
    expect((await call('GET', `/campaigns/${camp.id}/ai`, gm)).body.enabled).toBe(!!process.env.ANTHROPIC_API_KEY);
    if (!process.env.ANTHROPIC_API_KEY)
      expect((await call('POST', `/campaigns/${camp.id}/sessions/${s2.id}/ai-recap`, gm, {})).status).toBe(503);
  });
});

describe('mapas', () => {
  it('dono e mestres da campanha editam; jogador e quem é de fora não veem', async () => {
    const gm = await register('mestre');
    const gm2 = await register('co-mestre');
    const player = await register('jogador');
    const camp = (await call('POST', '/campaigns', gm, { name: 'Masmorras' })).body;
    await call('POST', '/campaigns/join', player, { inviteCode: camp.inviteCode });
    const data = { schemaVersion: 1, kind: 'dungeon', seed: 'abc', notes: { '1': 'Entrada' } };

    expect((await call('POST', '/maps', player, { name: 'X', campaignId: camp.id, data })).status).toBe(403);
    const created = await call('POST', '/maps', gm, { name: 'Covil', campaignId: camp.id, data });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: 'Covil', kind: 'dungeon', campaignName: 'Masmorras' });
    expect(created.body.data).toMatchObject({ size: 'medium', rooms: 8, notes: { '1': 'Entrada' } });

    expect((await call('GET', `/maps/${created.body.id}`, player)).status).toBe(404);
    expect((await call('GET', '/maps', player)).body).toEqual([]);
    expect((await call('GET', `/maps/${created.body.id}`, gm2)).status).toBe(404);

    const saved = await call('PUT', `/maps/${created.body.id}`, gm, { ...created.body, name: 'Covil do Klarg' });
    expect(saved.body.version).toBe(2);
    expect((await call('PUT', `/maps/${created.body.id}`, gm, { ...created.body })).status).toBe(409);
    expect((await call('GET', '/maps', gm)).body.map((m: { name: string }) => m.name)).toEqual(['Covil do Klarg']);
    expect((await call('POST', '/maps', gm, { name: 'Ruim', data: { ...data, seed: '' } })).status).toBe(400);
    expect((await call('DELETE', `/maps/${created.body.id}`, gm)).status).toBe(204);
  });
});

describe('recuperação de senha', () => {
  it('gera link, troca a senha uma vez só e derruba as sessões antigas', async () => {
    const email = `esqueci-${Date.now()}@x.com`;
    const old = (await call('POST', '/auth/register', undefined, { email, displayName: 'Esq', password: 'segredo123' })).body.token;

    // Sem chave do Resend, o e-mail vai para o log; capturamos o link de lá.
    const logs: string[] = [];
    const orig = console.log;
    console.log = (...a: unknown[]) => void logs.push(a.join(' '));
    try {
      expect((await call('POST', '/auth/forgot-password', undefined, { email: 'ninguem@x.com' })).status).toBe(204);
      expect(logs).toHaveLength(0);
      expect((await call('POST', '/auth/forgot-password', undefined, { email: email.toUpperCase(), locale: 'en' })).status).toBe(204);
    } finally {
      console.log = orig;
    }
    expect(logs[0]).toContain('Reset your password');
    const token = decodeURIComponent(logs[0].match(/redefinir-senha\?token=(\S+)/)![1]);

    expect((await call('POST', '/auth/reset-password', undefined, { token: 'errado', password: 'novasenha1' })).status).toBe(400);
    expect((await call('POST', '/auth/reset-password', undefined, { token, password: 'curta' })).status).toBe(400);
    const ok = await call('POST', '/auth/reset-password', undefined, { token, password: 'novasenha1' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe(email);
    expect((await call('GET', '/auth/me', ok.body.token)).status).toBe(200);
    expect((await call('GET', '/auth/me', old)).status).toBe(401);
    expect((await call('POST', '/auth/reset-password', undefined, { token, password: 'outrasenha' })).status).toBe(400);
    expect((await call('POST', '/auth/login', undefined, { email, password: 'segredo123' })).status).toBe(401);
    expect((await call('POST', '/auth/login', undefined, { email, password: 'novasenha1' })).status).toBe(200);
  });
});
