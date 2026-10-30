import { t, useLocale } from './i18n';

// Atalho para o Google Tradutor nas descrições que vêm do 5etools em inglês. Só aparece
// em PT e quando o texto parece inglês (o que o jogador escreve e o homebrew já estão em
// português). O Google aceita até 5.000 caracteres; o resto do texto fica de fora.
const MAX = 5000;
const ENGLISH = /\b(the|you|your|and|of|with|can)\b/gi;

export const looksEnglish = (text: string) => (text.match(ENGLISH)?.length ?? 0) >= 3;

export const googleTranslateUrl = (text: string) =>
  `https://translate.google.com/?sl=en&tl=pt&op=translate&text=${encodeURIComponent(text.slice(0, MAX))}`;

export function GoogleTranslateLink({ text }: { text: string | undefined | null }) {
  const { locale } = useLocale();
  if (locale !== 'pt' || !text || !looksEnglish(text)) return null;
  return (
    <a className="translate-link" href={googleTranslateUrl(text)} target="_blank" rel="noopener noreferrer">
      {t('Traduzir no Google')}
      {text.length > MAX && ` (${t('só o começo')})`} ↗
    </a>
  );
}
