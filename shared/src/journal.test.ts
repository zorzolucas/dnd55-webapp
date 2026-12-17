import { describe, expect, it } from 'vitest';
import {
  DISCORD_WEBHOOK_RE,
  buildSessionSummary,
  parseWikiText,
  recapForDiscord,
  summaryText,
  wikiLinks,
  wikiSlug,
} from './journal';
import { newEncounterState } from './encounter';

describe('wiki', () => {
  it('slug sem acentos e estável', () => {
    expect(wikiSlug('Sala do Trono de Ébano')).toBe('sala-do-trono-de-ebano');
    expect(wikiSlug('  Strahd von Zarovich! ')).toBe('strahd-von-zarovich');
    expect(wikiSlug('???')).toBe('pagina');
  });

  it('acha os links [[Nome]] e [[Nome|texto]] sem repetir', () => {
    expect(wikiLinks('O [[Barão]] e o [[barão|nobre]] foram a [[Vila Rubra]].')).toEqual(['barão', 'Vila Rubra']);
  });

  it('converte o texto em blocos com títulos, listas, negrito, itálico e links', () => {
    const blocks = parseWikiText('## Quem é\n\nO **velho** [[Mago Ruivo|mago]] mora em *Nevoeiro*.\n\n- um\n- dois');
    expect(blocks.map((b) => b.kind)).toEqual(['heading', 'paragraph', 'list']);
    expect(blocks[1]).toEqual({
      kind: 'paragraph',
      inline: [
        { kind: 'text', text: 'O ' },
        { kind: 'bold', text: 'velho' },
        { kind: 'text', text: ' ' },
        { kind: 'link', text: 'mago', slug: 'mago-ruivo', title: 'Mago Ruivo' },
        { kind: 'text', text: ' mora em ' },
        { kind: 'italic', text: 'Nevoeiro' },
        { kind: 'text', text: '.' },
      ],
    });
    expect(blocks[2].kind === 'list' && blocks[2].items.length).toBe(2);
  });
});

describe('resumo da sessão', () => {
  it('junta combates (sem segredos nem iniciativa) e só as rolagens de 20 e 1 naturais', () => {
    const state = {
      ...newEncounterState(),
      status: 'ended' as const,
      round: 3,
      log: [
        { round: 0, text: 'Goblin 1 entrou no combate.', secret: false },
        { round: 1, text: 'O combate começou.', secret: false },
        { round: 1, text: 'Iniciativa: Thorin 15, Goblin 1 12.', secret: false },
        { round: 1, text: 'Goblin 1 sofreu 9 de dano e caiu!', secret: false },
        { round: 2, text: 'Assassino oculto apareceu.', secret: true },
        { round: 3, text: 'O combate terminou.', secret: false },
      ],
    };
    const preparing = newEncounterState();
    const s = buildSessionSummary(
      {
        encounters: [
          { name: 'Emboscada', state },
          { name: 'Ainda não', state: preparing },
        ],
        rolls: [
          { source: 'Thorin', label: 'Ataque', total: 25, outcome: 'crit', userName: 'Ana' },
          { source: 'Thorin', label: 'Furtividade', total: 12, outcome: undefined },
        ],
      },
      '',
      '2026-12-17T00:00:00.000Z',
    );
    expect(s.encounters).toHaveLength(1);
    expect(s.encounters[0].downed).toEqual(['Goblin 1']);
    expect(s.encounters[0].events).toEqual(['Goblin 1 sofreu 9 de dano e caiu!', 'O combate terminou.']);
    expect(s.rolls).toEqual([{ source: 'Thorin', label: 'Ataque', total: 25, outcome: 'crit', userName: 'Ana' }]);
    expect(summaryText(s)).toContain('Combate "Emboscada" (3 rodadas)');
    expect(summaryText(s)).toContain('Thorin: Ataque = 25 (20 natural)');
  });
});

describe('recap no Discord', () => {
  it('troca [[links]] por links da wiki, ou só pelo texto', () => {
    expect(recapForDiscord('O [[Velho Bram|ferreiro]] em [[Pedravila]].', 'https://app/campanhas/1/wiki')).toEqual([
      'O [ferreiro](https://app/campanhas/1/wiki/velho-bram) em [Pedravila](https://app/campanhas/1/wiki/pedravila).',
    ]);
    expect(recapForDiscord('O [[Velho Bram|ferreiro]].')).toEqual(['O ferreiro.']);
  });

  it('corta em pedaços de até 4000 caracteres, entre parágrafos', () => {
    const para = 'a'.repeat(2500);
    const chunks = recapForDiscord([para, para, para].join('\n\n'));
    expect(chunks).toHaveLength(3);
    expect(chunks.every((c) => c.length <= 4000)).toBe(true);
    const huge = recapForDiscord('b'.repeat(9000));
    expect(huge.map((c) => c.length)).toEqual([4000, 4000, 1000]);
  });

  it('aceita só webhooks do Discord', () => {
    expect(DISCORD_WEBHOOK_RE.test('https://discord.com/api/webhooks/123/abc-DEF_9')).toBe(true);
    expect(DISCORD_WEBHOOK_RE.test('https://discordapp.com/api/webhooks/123/abc')).toBe(true);
    expect(DISCORD_WEBHOOK_RE.test('https://evil.com/api/webhooks/123/abc')).toBe(false);
    expect(DISCORD_WEBHOOK_RE.test('https://discord.com.evil.com/api/webhooks/1/a')).toBe(false);
    expect(DISCORD_WEBHOOK_RE.test('http://discord.com/api/webhooks/1/a')).toBe(false);
  });
});
