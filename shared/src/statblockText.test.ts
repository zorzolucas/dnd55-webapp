import { describe, expect, it } from 'vitest';
import { statblockTextPt } from './statblockText';
import { splitRollable } from './monster';

describe('texto do statblock em português', () => {
  it('traduz ataques no formato 2014 e 2024 sem perder as rolagens', () => {
    const old = statblockTextPt(
      'Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 7 (1d8 + 3) piercing damage plus 3 (1d6) fire damage.',
    );
    expect(old).toBe(
      'Ataque com Arma Corpo a Corpo: +5 para acertar, alcance 5 pés, um alvo. Acerto: 7 (1d8 + 3) de dano Perfurante mais 3 (1d6) de dano de Fogo.',
    );
    const now = statblockTextPt('Melee Attack Roll: +4, reach 5 ft. Hit: 5 (1d6 + 2) Slashing damage.');
    expect(now).toBe('Jogada de Ataque Corpo a Corpo: +4, alcance 5 pés. Acerto: 5 (1d6 + 2) de dano Cortante.');
    expect(splitRollable(old).filter((p) => 'attack' in p || 'dice' in p)).toHaveLength(3);
    expect(splitRollable(now).filter((p) => 'attack' in p || 'dice' in p)).toHaveLength(2);
  });

  it('traduz salvaguardas e consequências', () => {
    expect(
      statblockTextPt(
        'Each creature in that area must make a DC 21 Dexterity saving throw, taking 63 (18d6) fire damage on a failed save, or half as much damage on a successful one.',
      ),
    ).toBe(
      'Cada criatura nessa área faz uma salvaguarda de Destreza CD 21, sofrendo 63 (18d6) de dano de Fogo se falhar, ou metade desse dano se for bem-sucedida.',
    );
    expect(
      statblockTextPt('The target must succeed on a DC 18 Constitution saving throw or be paralyzed for 1 minute.'),
    ).toBe('O alvo precisa ser bem-sucedido em uma salvaguarda de Constituição CD 18 ou fica Paralisado por 1 minuto.');
  });

  it('traduz cabeçalhos e listas de magias', () => {
    expect(
      statblockTextPt('Cantrips (at will): mage hand, fire bolt\n1st level (4 slots): magic missile, shield'),
    ).toBe('Truques (à vontade): Mãos Mágicas, Raio de Fogo\n1º círculo (4 espaços): Mísseis Mágicos, Escudo Arcano');
    expect(statblockTextPt('2/Day Each: Fireball (level 5 version), Fly')).toBe(
      '2/Dia Cada: Bola de Fogo (versão de 5º círculo), Voo',
    );
  });

  it('deixa no original a frase que não sabe traduzir inteira', () => {
    const prose = 'If it has a phylactery, a destroyed lich gains a new body in 1d10 days.';
    expect(statblockTextPt(`${prose} The lich makes two attacks.`)).toBe(`${prose} Faz dois ataques.`);
  });
});
