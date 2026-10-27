import { describe, expect, it } from 'vitest';
import { PT_LISTS, termEn, termPt } from './glossary';
import { CLASSES, CONDITIONS, SKILLS } from './data';

describe('glossário PT/EN', () => {
  it('traduz nomes de jogo para o português oficial', () => {
    expect(termPt('Fireball', 'spell')).toBe('Bola de Fogo');
    expect(termPt('Shield', 'spell')).toBe('Escudo Arcano');
    expect(termPt('Shield', 'item')).toBe('Escudo');
    expect(termPt('Wizard')).toBe('Mago');
    expect(termPt('Grappled')).toBe('Agarrado');
    expect(termPt('fire')).toBe('fogo');
    expect(termPt('Action Surge')).toBe('Surto de Ação');
  });

  it('mantém nomes próprios e sem tradução', () => {
    expect(termPt('Strahd von Zarovich', 'monster')).toBe('Strahd von Zarovich');
    expect(termPt('')).toBe('');
  });

  it('traduz por padrão: número, bônus, parênteses e dois-pontos', () => {
    expect(termPt('Goblin Warrior 2', 'monster')).toBe('Guerreiro Goblin 2');
    expect(termPt('Longsword +1', 'item')).toBe('Espada Longa +1');
    expect(termPt('Channel Divinity: Turn Undead')).toBe('Canalizar Divindade: Expulsar Mortos-Vivos');
    expect(termPt('Elf (Drow)')).toBe('Elfo (Drow)');
  });

  it('volta para o inglês, inclusive o vocabulário em português do app', () => {
    expect(termEn('Bola de Fogo')).toBe('Fireball');
    expect(termEn('Anão')).toBe('Dwarf');
    expect(termEn('Patrulheiro')).toBe('Ranger');
    expect(termEn('Agarrado')).toBe('Grappled');
    expect(termEn('Adestrar Animais')).toBe('Animal Handling');
    expect(termEn('Fireball')).toBe('Fireball');
    for (const name of [
      ...PT_LISTS,
      ...Object.values(CLASSES).map((c) => c.name),
      ...Object.values(CONDITIONS),
      ...Object.values(SKILLS).map((s) => s.name),
    ])
      expect(termEn(name), name).not.toBe(
        name === 'Halfling' || name === 'Aasimar' || name === 'Orc' || name === 'Tiefling' ? '' : name,
      );
  });
});

describe('traduções próprias (sem tradução oficial)', () => {
  it('traduz nomes com qualificadores e bônus', () => {
    expect(termPt('Fire Breath (Recharge 5–6)', 'feature')).toBe('Sopro de Fogo (Recarga 5–6)');
    expect(termPt('Legendary Resistance (3/Day)', 'feature')).toBe('Resistência Lendária (3/Dia)');
    expect(termPt('+1 Longsword', 'item')).toBe('Espada Longa +1');
    expect(termPt('leather armor', 'item')).toBe('armadura de couro');
  });

  it('volta ao inglês a partir da tradução própria', () => {
    expect(termEn('Sopro de Fogo (Recarga 5–6)')).toBe('Fire Breath (Recharge 5–6)');
  });
});
