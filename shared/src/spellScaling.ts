import type { Spell } from './character';
import { higherLevelText } from './equipment';

// Efeitos de "Em círculos superiores" que não são dado de dano ou cura: alvos a mais,
// duração, área, criaturas invocadas... Lidos do texto da magia (5etools, em inglês) e,
// para as que mudam por faixa de círculo, de uma tabela por nome. O texto em português é
// a chave da tradução (a interface passa por t()).

export interface UpcastNote {
  text: string;
  params?: Record<string, string | number>;
}

// Textos fixos das notas (a interface traduz com t(); o teste de tradução lê esta lista).
export const UPCAST_TEXTS = [
  '+1 alvo',
  '+{n} alvos',
  '+{n} criaturas',
  '+{n} objetos',
  '+{n} munições',
  '+{n} Dados de Vida',
  'Área +{n} pés',
  'Duração +{n} h',
  'ND +{n}',
  'Estatísticas da criatura no {n}º círculo',
  'Anula automaticamente magias até o {n}º círculo',
  'Bloqueia magias até o {n}º círculo',
  'PV afetados: {f}',
  'Bônus +{n}',
  'Concentração até 4 horas',
  'Concentração até 8 horas',
  'Concentração até 24 horas',
  'Concentração até 10 minutos',
  'Concentração até 1 hora',
  'Sem concentração, 8 horas',
  'Sem concentração, 24 horas',
  'Dura até ser dissipada',
  'Dura até ser dissipada, sem concentração',
  'Duração de 1 ano',
  'Duração de 10 dias',
  'Duração de 30 dias',
  'Duração de 180 dias',
  'Duração de 1 ano e 1 dia',
  'Memórias de até 7 dias atrás',
  'Memórias de até 30 dias atrás',
  'Memórias de até 1 ano atrás',
  'Memórias de qualquer época',
  'O dobro de criaturas',
  'O triplo de criaturas',
  'O quádruplo de criaturas',
  'Celestial de ND 5 ou menor',
  '4 carniçais',
  '5 carniçais, ou 2 lívidos ou 2 aparições',
  '6 carniçais, ou 3 lívidos ou 3 aparições, ou 2 múmias',
] as const;
type FixedText = (typeof UPCAST_TEXTS)[number];

// Mudanças por faixa de círculo: [círculo mínimo, texto]. 2014 e 2024 quando diferem.
type Steps = [number, FixedText | UpcastNote][];
const STEPS: Record<string, { v2014?: Steps; v2024?: Steps }> = {
  Hex: {
    v2014: [[3, 'Concentração até 8 horas'], [5, 'Concentração até 24 horas']],
    v2024: [[2, 'Concentração até 4 horas'], [3, 'Concentração até 8 horas'], [5, 'Concentração até 24 horas']],
  },
  "Hunter's Mark": { v2014: [[3, 'Concentração até 8 horas'], [5, 'Concentração até 24 horas']] },
  'Bestow Curse': {
    v2014: [[4, 'Concentração até 10 minutos'], [5, 'Sem concentração, 8 horas'], [7, 'Sem concentração, 24 horas'], [9, 'Dura até ser dissipada']],
  },
  'Dominate Beast': { v2014: [[5, 'Concentração até 10 minutos'], [6, 'Concentração até 1 hora'], [7, 'Concentração até 8 horas']] },
  'Dominate Person': { v2014: [[6, 'Concentração até 10 minutos'], [7, 'Concentração até 1 hora'], [8, 'Concentração até 8 horas']] },
  'Dominate Monster': { v2014: [[9, 'Concentração até 8 horas']] },
  Geas: { v2014: [[7, 'Duração de 1 ano'], [9, 'Dura até ser dissipada']] },
  'Planar Binding': { v2014: [[6, 'Duração de 10 dias'], [7, 'Duração de 30 dias'], [8, 'Duração de 180 dias'], [9, 'Duração de 1 ano e 1 dia']] },
  'Mass Suggestion': { v2014: [[7, 'Duração de 10 dias'], [8, 'Duração de 30 dias'], [9, 'Duração de 1 ano e 1 dia']] },
  'Modify Memory': {
    v2014: [[6, 'Memórias de até 7 dias atrás'], [7, 'Memórias de até 30 dias atrás'], [8, 'Memórias de até 1 ano atrás'], [9, 'Memórias de qualquer época']],
  },
  'Major Image': { v2014: [[6, 'Dura até ser dissipada, sem concentração']], v2024: [[4, 'Dura até ser dissipada, sem concentração']] },
  'Magic Weapon': {
    v2014: [[4, { text: 'Bônus +{n}', params: { n: 2 } }], [6, { text: 'Bônus +{n}', params: { n: 3 } }]],
    v2024: [[3, { text: 'Bônus +{n}', params: { n: 2 } }], [6, { text: 'Bônus +{n}', params: { n: 3 } }]],
  },
  'Elemental Weapon': { v2014: [[5, { text: 'Bônus +{n}', params: { n: 2 } }], [7, { text: 'Bônus +{n}', params: { n: 3 } }]] },
  // Só a 2014: na 2024 essas invocações viraram dano por círculo.
  'Conjure Animals': { v2014: [[5, 'O dobro de criaturas'], [7, 'O triplo de criaturas'], [9, 'O quádruplo de criaturas']], v2024: [] },
  'Conjure Minor Elementals': { v2014: [[6, 'O dobro de criaturas'], [8, 'O triplo de criaturas']], v2024: [] },
  'Conjure Woodland Beings': { v2014: [[6, 'O dobro de criaturas'], [8, 'O triplo de criaturas']], v2024: [] },
  'Conjure Celestial': { v2014: [[9, 'Celestial de ND 5 ou menor']], v2024: [] },
  'Create Undead': {
    v2014: [[7, '4 carniçais'], [8, '5 carniçais, ou 2 lívidos ou 2 aparições'], [9, '6 carniçais, ou 3 lívidos ou 3 aparições, ou 2 múmias']],
  },
};

const EDITION_2024 = new Set(['XPHB', 'XDMG', 'XMM']);
const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, a: 1, an: 1 };

// Notas do que muda ao conjurar a magia no círculo `slot` (nada no círculo da própria magia).
export function upcastNotes(spell: Pick<Spell, 'name' | 'level' | 'description' | 'source'>, slot: number, edition?: '2014' | '2024'): UpcastNote[] {
  const above = slot - spell.level;
  if (spell.level < 1 || above < 1) return [];
  const out: UpcastNote[] = [];
  const text = spell.description ?? '';
  const hl = higherLevelText(text);

  const ed = spell.source ? (EDITION_2024.has(spell.source) ? '2024' : '2014') : (edition ?? '2024');
  const table = STEPS[spell.name];
  const steps = table && (ed === '2024' ? (table.v2024 ?? table.v2014) : (table.v2014 ?? table.v2024));
  const step = steps && [...steps].reverse().find(([lvl]) => slot >= lvl)?.[1];
  if (step) out.push(typeof step === 'string' ? { text: step } : step);
  if (!hl) return out;

  // Alvos: "target one additional creature", "affect one additional", "up to three willing creatures".
  const targets = /\b(?:target|affect)\s+(?:up to\s+)?(one|two|three)\s+(?:additional|willing)\b/i.exec(hl) ?? /\b(one) additional bolt\b/i.exec(hl);
  if (targets) {
    const n = WORDS[targets[1].toLowerCase()] * above;
    out.push(n === 1 ? { text: '+1 alvo' } : { text: '+{n} alvos', params: { n } });
  }
  const grapple = /number of creatures [^.]* increases by (one|two)/i.exec(hl);
  if (grapple) out.push({ text: '+{n} criaturas', params: { n: WORDS[grapple[1].toLowerCase()] * above } });
  const animate = /\banimate (?:or reassert control over )?(one|two|three) additional (\w+)/i.exec(hl);
  if (animate)
    out.push({ text: /object/i.test(animate[2]) ? '+{n} objetos' : '+{n} criaturas', params: { n: WORDS[animate[1].toLowerCase()] * above } });
  const ammo = /ammunition [^.]* increases by (one|two)/i.exec(hl);
  if (ammo) out.push({ text: '+{n} munições', params: { n: WORDS[ammo[1].toLowerCase()] * above } });
  if (/Hit (?:Point )?Dice you can roll increases by one/i.test(hl)) out.push({ text: '+{n} Dados de Vida', params: { n: above } });

  const area = /\bby (\d+) feet,? for each (?:spell )?slot level (?:above|beyond)/i.exec(hl);
  if (area) out.push({ text: 'Área +{n} pés', params: { n: Number(area[1]) * above } });
  const duration = /duration[^.]* increases by (\d+) hours? for each/i.exec(hl);
  if (duration) out.push({ text: 'Duração +{n} h', params: { n: Number(duration[1]) * above } });
  if (/challenge rating increases by 1 for each/i.test(hl)) out.push({ text: 'ND +{n}', params: { n: above } });
  if (/spell slot's level for the spell's level in the stat block|use the higher level wherever the spell's level appears/i.test(hl))
    out.push({ text: 'Estatísticas da criatura no {n}º círculo', params: { n: slot } });
  if (/level is (?:less than or equal to|equal to or less than) the level of the spell slot/i.test(hl))
    out.push({ text: 'Anula automaticamente magias até o {n}º círculo', params: { n: slot } });
  if (/blocks spells of (?:one|1) level higher for each/i.test(hl)) out.push({ text: 'Bloqueia magias até o {n}º círculo', params: { n: slot - 1 } });

  // Sono e Spray de Cores (2014): a reserva de PV afetados cresce.
  const pool = /roll an additional (\d+)d(\d+) for each/i.exec(hl);
  const poolBase = /\broll (\d+)d(\d+)\b/i.exec(text);
  if (pool && poolBase && pool[2] === poolBase[2])
    out.push({ text: 'PV afetados: {f}', params: { f: `${Number(poolBase[1]) + Number(pool[1]) * above}d${pool[2]}` } });
  return out;
}
