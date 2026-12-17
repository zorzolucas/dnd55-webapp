import { describe, expect, it } from 'vitest';
import { buildSessionSummary, parseWikiText, summaryText, wikiLinks, wikiSlug } from './journal';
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
