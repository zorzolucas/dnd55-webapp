import { describe, expect, it } from 'vitest';
import { googleTranslateUrl, looksEnglish } from './googleTranslate';

describe('atalho do Google Tradutor', () => {
  it('só aparece para texto em inglês', () => {
    expect(looksEnglish('You gain the following benefits. When you roll Initiative, you can add your bonus.')).toBe(true);
    expect(looksEnglish('Você ganha os benefícios a seguir. Quando rolar Iniciativa, some o seu bônus.')).toBe(false);
  });

  it('manda o texto do inglês para o português, até 5.000 caracteres', () => {
    const url = new URL(googleTranslateUrl('Fire & ice'));
    expect(url.searchParams.get('sl')).toBe('en');
    expect(url.searchParams.get('tl')).toBe('pt');
    expect(url.searchParams.get('text')).toBe('Fire & ice');
    expect(new URL(googleTranslateUrl('a'.repeat(6000))).searchParams.get('text')).toHaveLength(5000);
  });
});
