import { describe, expect, it } from 'vitest';
import { newCharacterSheet, type CharacterSheet } from './character';
import { mergeEditedSheet } from './characterEdit';
import { suggestedMaxHp } from './rules';

const feature = (id: string, name = id) => ({ id, name, source: '', description: '' });
const spell = (id: string, name = id, prepared = false) => ({ id, name, level: 1, prepared, notes: '' });
const item = (id: string, name = id) => ({ id, name, quantity: 1, weight: 0, equipped: false, attuned: false, notes: '' });

// Ficha criada pelo assistente (com registro), depois jogada: dano, condição, compra...
function played(): CharacterSheet {
  const s = structuredClone(newCharacterSheet('Kaela', 'wizard'));
  s.features = [feature('f1', 'Arcane Recovery'), feature('mine', 'Anotação minha')];
  s.spellcasting.spells = [spell('s1', 'Shield', true), spell('s2', 'Sleep'), spell('mine-s', 'Fly')];
  s.spellcasting.slots[0] = { max: 2, used: 2 };
  s.inventory = [item('i1', 'Spellbook'), item('bought', 'Rope')];
  s.currency.gp = 40; // 50 do equipamento inicial, 10 gastos
  s.hp = { max: suggestedMaxHp(s), current: suggestedMaxHp(s) - 3, temp: 2 };
  s.conditions = ['poisoned'];
  s.xp = 300;
  s.backstory = 'Cresceu numa torre.';
  s.creation = {
    v: 1,
    state: {},
    generated: { features: ['f1'], spells: ['s1', 's2'], attacks: [], items: ['i1'], gp: 50 },
  };
  return s;
}

// Mesma ficha refeita pelo assistente, agora no nível 2.
function rebuilt(): CharacterSheet {
  const s = structuredClone(newCharacterSheet('Kaela', 'wizard'));
  s.classes[0].level = 2;
  s.hp = { max: suggestedMaxHp(s), current: suggestedMaxHp(s), temp: 0 };
  s.features = [feature('n1', 'Arcane Recovery'), feature('n2', 'Scholar')];
  s.spellcasting.spells = [spell('n3', 'Shield'), spell('n4', 'Magic Missile')];
  s.spellcasting.slots[0] = { max: 3, used: 0 };
  s.inventory = [item('n5', 'Arcane Focus')];
  s.currency.gp = 20;
  s.creation = {
    v: 1,
    state: { step: 'x' },
    generated: { features: ['n1', 'n2'], spells: ['n3', 'n4'], attacks: [], items: ['n5'], gp: 20 },
  };
  return s;
}

describe('edição guiada da ficha', () => {
  it('troca o que veio da criação e mantém o que o jogador acrescentou', () => {
    const out = mergeEditedSheet(played(), rebuilt(), { keepInventory: true });
    expect(out.classes[0].level).toBe(2);
    expect(out.features.map((f) => f.id)).toEqual(['n1', 'n2', 'mine']);
    expect(out.spellcasting.spells.map((s) => s.name)).toEqual(['Shield', 'Magic Missile', 'Fly']);
    // Shield continua preparada.
    expect(out.spellcasting.spells[0].prepared).toBe(true);
    expect(out.creation?.state).toEqual({ step: 'x' });
  });

  it('mantém o estado de jogo: dano, temporários, condições, XP, história e espaços gastos', () => {
    const old = played();
    const out = mergeEditedSheet(old, rebuilt(), { keepInventory: true });
    expect(out.hp.max).toBe(rebuilt().hp.max);
    expect(out.hp.current).toBe(out.hp.max - 3);
    expect(out.hp.temp).toBe(2);
    expect(out.conditions).toEqual(['poisoned']);
    expect(out.xp).toBe(300);
    expect(out.backstory).toBe('Cresceu numa torre.');
    expect(out.spellcasting.slots[0]).toEqual({ max: 3, used: 2 });
  });

  it('mantém a diferença do PV rolado', () => {
    const old = played();
    old.hp = { max: old.hp.max + 4, current: old.hp.max + 4, temp: 0 };
    const out = mergeEditedSheet(old, rebuilt(), { keepInventory: true });
    expect(out.hp.max).toBe(rebuilt().hp.max + 4);
    expect(out.hp.current).toBe(out.hp.max);
  });

  it('mantendo o inventário, itens e moedas não mudam', () => {
    const out = mergeEditedSheet(played(), rebuilt(), { keepInventory: true });
    expect(out.inventory.map((i) => i.id)).toEqual(['i1', 'bought']);
    expect(out.currency.gp).toBe(40);
    expect(out.creation?.generated.items).toEqual(['i1']);
    expect(out.creation?.generated.gp).toBe(50);
  });

  it('trocando o equipamento inicial, as compras e o troco ficam', () => {
    const out = mergeEditedSheet(played(), rebuilt(), { keepInventory: false });
    expect(out.inventory.map((i) => i.id)).toEqual(['n5', 'bought']);
    // 40 − 50 do pacote antigo (não fica negativo) + 20 do novo.
    expect(out.currency.gp).toBe(20);
    expect(out.creation?.generated.items).toEqual(['n5']);
  });

  it('ficha antiga (sem registro): características e magias são trocadas por inteiro', () => {
    const old = played();
    delete old.creation;
    const out = mergeEditedSheet(old, rebuilt(), { keepInventory: false });
    expect(out.features.map((f) => f.id)).toEqual(['n1', 'n2']);
    expect(out.spellcasting.spells.map((s) => s.id)).toEqual(['n3', 'n4']);
    // Sem saber o que era inicial, nenhum item sai.
    expect(out.inventory.map((i) => i.id)).toEqual(['n5', 'i1', 'bought']);
  });

  it('CA digitada continua manual', () => {
    const old = played();
    old.acMode = 'manual';
    old.armorClass = 17;
    const out = mergeEditedSheet(old, rebuilt(), { keepInventory: true });
    expect(out.acMode).toBe('manual');
    expect(out.armorClass).toBe(17);
  });

  it('subir de nível com o dado rolado: a diferença da média entra no máximo e no atual', () => {
    // Mago d6: média 4; rolou 2.
    const out = mergeEditedSheet(played(), rebuilt(), { keepInventory: true, extraHp: -2 });
    expect(out.hp.max).toBe(rebuilt().hp.max - 2);
    expect(out.hp.current).toBe(out.hp.max - 3);
  });
});
