import type { CharacterSheet } from './character';
import { itemGear, weaponAttack, withDerivedAc } from './equipment';
import { suggestedMaxHp, totalLevel } from './rules';

// Edição guiada: a ficha refeita pelo assistente (next) entra no lugar das escolhas da
// criação, e o que aconteceu em jogo continua (PV perdidos, condições, espaços gastos,
// XP, história) junto com o que o jogador acrescentou depois (características, magias,
// itens e ataques que o assistente não gerou). Fichas sem registro da criação (antigas)
// têm características e magias trocadas por inteiro.

export interface EditOptions {
  // Mantém inventário, moedas e ataques; senão o equipamento inicial é trocado e as
  // compras ficam.
  keepInventory: boolean;
  // PV a mais (ou a menos) que a média fixa, quando o jogador rolou o dado ao subir de nível.
  extraHp?: number;
}

export function mergeEditedSheet(old: CharacterSheet, next: CharacterSheet, opts: EditOptions): CharacterSheet {
  const gen = old.creation?.generated;
  // Sem registro, tudo que veio da criação é considerado gerado (menos itens e ataques).
  const generated = (kind: 'features' | 'spells', id: string) => !gen || gen[kind].includes(id);
  const out: CharacterSheet = structuredClone(next);

  // PV: mantém a diferença do PV rolado/ajustado e o dano sofrido.
  const extra = old.hp.max - suggestedMaxHp(old) + (opts.extraHp ?? 0);
  const max = Math.max(1, next.hp.max + extra);
  out.hp = { max, current: Math.min(max, old.hp.current + (max - old.hp.max)), temp: old.hp.temp };
  out.hitDiceUsed = Math.min(totalLevel(out), old.hitDiceUsed);
  for (const k of ['xp', 'deathSaves', 'exhaustion', 'conditions', 'heroicInspiration', 'initiativeBonus', 'acBonus', 'levelUps'] as const)
    (out as Record<string, unknown>)[k] = structuredClone(old[k]);
  for (const k of ['appearance', 'backstory', 'notes'] as const) out[k] = old[k];
  if (!next.backgroundDescription) out.backgroundDescription = old.backgroundDescription;

  out.features = [...next.features, ...old.features.filter((f) => !generated('features', f.id))];

  const oldSpells = new Map(old.spellcasting.spells.map((s) => [s.name, s]));
  out.spellcasting = {
    ...next.spellcasting,
    slots: next.spellcasting.slots.map((s, i) => ({ max: s.max, used: Math.min(s.max, old.spellcasting.slots[i]?.used ?? 0) })),
    spells: [
      ...next.spellcasting.spells.map((s) => ({ ...s, prepared: oldSpells.get(s.name)?.prepared ?? s.prepared })),
      ...old.spellcasting.spells.filter((s) => !generated('spells', s.id) && !next.spellcasting.spells.some((n) => n.name === s.name)),
    ],
  };

  const record = next.creation && structuredClone(next.creation);
  if (opts.keepInventory) {
    out.inventory = structuredClone(old.inventory);
    out.currency = { ...old.currency };
    out.attacks = structuredClone(old.attacks);
    if (record) {
      record.generated.items = gen?.items ?? [];
      record.generated.attacks = gen?.attacks ?? [];
      record.generated.gp = gen?.gp ?? 0;
    }
  } else {
    const items = new Set(gen?.items ?? []);
    out.inventory = [...next.inventory, ...old.inventory.filter((i) => !items.has(i.id))];
    // As PO do equipamento inicial antigo saem e entram as do novo.
    out.currency = { ...old.currency, gp: Math.max(0, old.currency.gp - (gen?.gp ?? 0)) + next.currency.gp };
    const attacks = new Set(gen?.attacks ?? []);
    const kept = new Set(out.inventory.map((i) => i.id));
    out.attacks = [
      ...next.attacks,
      ...old.attacks.filter((a) => !attacks.has(a.id) && (!a.itemId || kept.has(a.itemId))),
    ];
  }
  // Ataques de armas: proficiência, atributo e maestria seguem a classe nova.
  out.attacks = out.attacks.map((a) => {
    const item = a.itemId ? out.inventory.find((i) => i.id === a.itemId) : undefined;
    const w = item && itemGear(item, out.edition).weapon;
    if (!item || !w) return a;
    const fresh = weaponAttack(out, item, w);
    return { ...a, ability: fresh.ability, proficient: fresh.proficient, mastery: fresh.mastery };
  });

  // CA digitada pelo jogador continua; a automática é recalculada.
  if (old.acMode === 'manual') {
    out.acMode = 'manual';
    out.armorClass = old.armorClass;
  }
  out.creation = record;
  return withDerivedAc(out);
}
