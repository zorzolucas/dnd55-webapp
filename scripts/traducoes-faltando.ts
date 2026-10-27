// Lista os nomes do 5etools que ainda aparecem em inglês no modo português.
// Uso: npm run traducoes [-- pasta]   (precisa de npm run dados:5etools)
// Grava um .txt por categoria na pasta (padrão data/traducoes-faltando), um nome por
// linha, mais frequentes primeiro. Para traduzir, copie a linha para o arquivo de
// shared/src/glossary/proprias-*.ts como "Inglês = Português" (ou sem "=" se for
// nome próprio que fica no original).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hasTermPt, termPt, type TermKind } from '../shared/src/glossary';
import { import5etools } from '../shared/src/import5etools';

const D = 'data/5etools/';
const OUT = process.argv[2] ?? 'data/traducoes-faltando';
const json = (p: string) => JSON.parse(readFileSync(D + p, 'utf8'));
const files = (dir: string, prefix: string) => readdirSync(D + dir).filter((f) => f.startsWith(prefix)).map((f) => json(`${dir}/${f}`));

const found: Record<string, [TermKind, Map<string, number>]> = {};
const add = (cat: string, kind: TermKind, name?: string) => {
  if (!name) return;
  const [, m] = (found[cat] ??= [kind, new Map()]);
  m.set(name, (m.get(name) ?? 0) + 1);
};

for (const f of files('spells', 'spells-')) for (const s of f.spell ?? []) add('magias', 'spell', s.name);
for (const i of [...(json('items.json').item ?? []), ...(json('items-base.json').baseitem ?? [])]) add('itens', 'item', i.name);
const races = json('races.json');
for (const r of races.race ?? []) add('especies', 'feature', r.name);
for (const s of races.subrace ?? []) if (s.name && s.raceName) add('especies', 'feature', `${s.raceName} (${s.name})`);
for (const b of json('backgrounds.json').background ?? []) add('antecedentes', 'feature', b.name);
for (const f of json('feats.json').feat ?? []) add('talentos', 'feature', f.name);
for (const f of json('optionalfeatures.json').optionalfeature ?? []) add('opcoes-de-classe', 'feature', f.name);
for (const c of files('class', 'class-')) {
  for (const s of c.subclass ?? []) add('subclasses', 'feature', s.name);
  for (const s of [...(c.classFeature ?? []), ...(c.subclassFeature ?? [])]) add('caracteristicas', 'feature', s.name);
}
const raw = files('bestiary', 'bestiary-').flatMap((f) => f.monster ?? []);
for (const m of import5etools({ monster: raw }).monsters) {
  add('monstros', 'monster', m.name);
  // Sem os qualificadores, que se traduzem por padrão: "Bite (Recharge 5–6)" → "Bite".
  for (const k of ['traits', 'actions', 'bonusActions', 'reactions', 'legendaryActions'] as const)
    for (const e of m[k]) add('statblock', 'feature', e.name.replace(/( \([^()]*\))+$/, ''));
}

mkdirSync(OUT, { recursive: true });
for (const [cat, [kind, names]] of Object.entries(found)) {
  const missing = [...names].filter(([n]) => termPt(n, kind) === n && !hasTermPt(n, kind)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  writeFileSync(join(OUT, `${cat}.txt`), missing.map(([n]) => n).join('\n') + '\n');
  console.log(`${cat}: ${names.size - missing.length}/${names.size} traduzidos, faltam ${missing.length}`);
}
