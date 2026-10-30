import { describe, expect, it } from 'vitest';
import { paragraphKey, paragraphKeys, translateDescription } from './descriptionPt';

describe('descrições traduzidas por parágrafo', () => {
  it('a chave ignora espaços e quebras de linha extras', () => {
    expect(paragraphKey('You gain  a feat.\n')).toBe(paragraphKey(' You gain a feat.'));
    expect(paragraphKey('You gain a feat.')).not.toBe(paragraphKey('You gain two feats.'));
  });

  it('parágrafo sem letras não tem chave', () => {
    expect(paragraphKey('1 | 2 | 3')).toBeUndefined();
    expect(paragraphKeys('A cone.\n\n—\n\nOne more.')).toHaveLength(2);
  });

  it('troca só os parágrafos que têm tradução', () => {
    const pt: Record<string, string> = { [paragraphKey('You gain a feat.')!]: 'Você ganha um talento.' };
    const text = 'Evocation · 1 action\n\nYou gain a feat.\n\nSomething edited by the player.';
    expect(translateDescription(text, (k) => pt[k])).toBe(
      'Evocation · 1 action\n\nVocê ganha um talento.\n\nSomething edited by the player.',
    );
  });
});
