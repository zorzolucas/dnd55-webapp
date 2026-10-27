/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from '../i18n/en';
import { latestDate, parseChangelog, parseInline } from './changelog';

const REAL = readFileSync(join(__dirname, '../../../CHANGELOG.md'), 'utf8');

describe('changelog', () => {
  it('separa datas, seções e itens com continuação, sem as entradas vazias', () => {
    const md = [
      '# Changelog',
      'Intro.',
      '## [Não lançado]',
      '## 2026-10-27',
      '### Adicionado',
      '- Ficha: **Equipar** armas',
      '  e armaduras. ([#15](https://x/15))',
      '- Outra.',
      '### Corrigido',
      '- Erro 500.',
      '## 2026-10-21',
      '### Adicionado',
      '- Primeira versão.',
    ].join('\n');
    const r = parseChangelog(md);
    expect(r.map((x) => x.title)).toEqual(['2026-10-27', '2026-10-21']);
    expect(r[0].sections.map((s) => s.title)).toEqual(['Adicionado', 'Corrigido']);
    expect(r[0].sections[0].items).toEqual(['Ficha: **Equipar** armas e armaduras. ([#15](https://x/15))', 'Outra.']);
    expect(latestDate(r)).toBe('2026-10-27');
  });

  it('lê negrito, código e links; link relativo vai para o GitHub', () => {
    expect(parseInline('a **b** `c` [d](docs/x.md) [e](https://y)')).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'bold', text: 'b' },
      { kind: 'text', text: ' ' },
      { kind: 'code', text: 'c' },
      { kind: 'text', text: ' ' },
      { kind: 'link', text: 'd', href: 'https://github.com/zorzolucas/dnd55-webapp/blob/main/docs/x.md' },
      { kind: 'text', text: ' ' },
      { kind: 'link', text: 'e', href: 'https://y' },
    ]);
  });

  it('o CHANGELOG.md do repositório tem entradas e seções com tradução', () => {
    const r = parseChangelog(REAL);
    expect(r.length).toBeGreaterThan(0);
    expect(latestDate(r)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const s of r.flatMap((x) => x.sections)) expect(EN[s.title], s.title).toBeTruthy();
  });
});
