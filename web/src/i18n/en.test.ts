/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  ABILITY_ABBR,
  ABILITY_NAMES,
  CLASSES,
  COIN_LABEL,
  CONDITIONS,
  CREATURE_TYPES,
  DIFFICULTY_HINT,
  DIFFICULTY_HINT_2014,
  DIFFICULTY_LABEL,
  EDITIONS,
  EDITION_FILTERS,
  ENCOUNTER_SHAPES,
  ENVIRONMENT_NAMES,
  EXHAUSTION_2014,
  HEALTH_LABEL,
  LOOT_KINDS,
  LOOT_ORIGINS,
  LOOT_ORIGIN_HINT,
  LOOT_QUALITIES,
  LOOT_QUALITY_HINT,
  MONSTER_EDITIONS,
  MONSTER_TYPE_NAMES,
  ROLL_KIND_NAMES,
  SIZE_NAMES,
  UPCAST_TEXTS,
  difficultyLabel,
} from '@dnd55/shared';
import { DICE_MATERIALS, DICE_TEXTURES } from '../lib/dice3d';
import { EN } from './en';

// Todo texto passado a t()/tk() no código da interface, e as constantes de shared que
// a interface mostra com t(), precisam de tradução com os mesmos {placeholders}.

const SRC = join(__dirname, '..');
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(join(dir, e.name))
      : /\.tsx?$/.test(e.name) && !e.name.includes('.test.')
        ? [join(dir, e.name)]
        : [],
  );

function sourceKeys(): string[] {
  const keys = new Set<string>();
  for (const file of files(SRC)) {
    const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (n: ts.Node) => {
      if (
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        ['t', 'tk'].includes(n.expression.text) &&
        n.arguments.length
      ) {
        const a = n.arguments[0];
        const parts = ts.isConditionalExpression(a) ? [a.whenTrue, a.whenFalse] : [a];
        for (const p of parts) if (ts.isStringLiteral(p) || ts.isNoSubstitutionTemplateLiteral(p)) keys.add(p.text);
      }
      ts.forEachChild(n, visit);
    };
    visit(sf);
  }
  return [...keys];
}

const sharedKeys = [
  ...Object.values(ABILITY_NAMES),
  ...Object.values(ABILITY_ABBR),
  ...Object.values(CLASSES).map((c) => c.name),
  ...Object.values(CONDITIONS),
  ...Object.values(COIN_LABEL),
  ...Object.values(HEALTH_LABEL),
  ...Object.values(DIFFICULTY_LABEL),
  ...Object.values(DIFFICULTY_HINT),
  ...Object.values(DIFFICULTY_HINT_2014),
  difficultyLabel('moderate', '2014'),
  difficultyLabel('high', '2014'),
  ...Object.values(ENCOUNTER_SHAPES),
  ...Object.values(CREATURE_TYPES),
  ...Object.values(MONSTER_TYPE_NAMES).flat(),
  ...Object.values(SIZE_NAMES),
  ...Object.values(ENVIRONMENT_NAMES),
  ...Object.values(MONSTER_EDITIONS),
  ...Object.values(EDITION_FILTERS).flatMap((fs) => fs.flatMap(([, label, hint]) => [label, hint])),
  ...Object.values(EDITIONS).flatMap((e) => [e.name, e.short, e.rules]),
  ...EXHAUSTION_2014,
  ...Object.values(ROLL_KIND_NAMES),
  ...Object.values(LOOT_KINDS),
  ...Object.values(LOOT_ORIGINS),
  ...Object.values(LOOT_ORIGIN_HINT),
  ...LOOT_QUALITIES,
  ...Object.values(LOOT_QUALITY_HINT),
  ...Object.values(DICE_TEXTURES),
  ...Object.values(DICE_MATERIALS),
  ...UPCAST_TEXTS,
];

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dicionário em inglês', () => {
  const keys = [...new Set([...sourceKeys(), ...sharedKeys])];

  it('encontra as chaves no código', () => {
    expect(keys.length).toBeGreaterThan(500);
  });

  it('traduz toda chave', () => {
    expect(keys.filter((k) => !(k in EN))).toEqual([]);
  });

  it('mantém os mesmos placeholders', () => {
    const bad = Object.entries(EN).filter(([pt, en]) => placeholders(pt).join() !== placeholders(en).join());
    expect(bad).toEqual([]);
  });
});
