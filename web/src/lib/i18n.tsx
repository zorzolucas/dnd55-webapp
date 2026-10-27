import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { termEn, termPt, type TermKind } from '@dnd55/shared';
import { EN } from '../i18n/en';

// Idioma da interface (português ou inglês). O texto em português é a própria chave:
// t('Bestiário') devolve 'Bestiário' em PT e EN['Bestiário'] em inglês. Nomes de jogo
// (classes, magias, monstros...) passam por term(), que usa o glossário oficial PT-BR
// e mantém o original quando não há tradução (nomes próprios). Fica salvo no navegador.

export type Locale = 'pt' | 'en';
export const LOCALES: Locale[] = ['pt', 'en'];
const KEY = 'dnd55.locale';

function stored(): Locale {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'pt' || v === 'en') return v;
  } catch {
    // sem armazenamento local
  }
  return 'pt';
}

let current: Locale = stored();
export const getLocale = () => current;

type Params = Record<string, string | number>;

function fill(s: string, params?: Params) {
  return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : s;
}

// Texto da interface; {nome} vira params.nome.
export function t(pt: string, params?: Params): string {
  return fill(current === 'en' ? (EN[pt] ?? pt) : pt, params);
}

// Marca um texto para tradução sem traduzir agora (constantes de módulo); traduza com t() ao mostrar.
export const tk = (pt: string) => pt;

// Nome de jogo: em PT, o nome oficial em português; em EN, o original em inglês.
export function term(name: string | undefined | null, kind?: TermKind): string {
  if (!name) return '';
  return current === 'en' ? termEn(name) : termPt(name, kind);
}

// Número com o separador do idioma (20.000 / 20,000).
export const num = (n: number) => n.toLocaleString(current === 'en' ? 'en-US' : 'pt-BR');

// Preço em PC → "1.234 PO 5 PP" / "1,234 gp 5 sp" (como formatPrice, em shared).
export function price(cp: number): string {
  if (cp <= 0) return t('grátis');
  const gp = Math.floor(cp / 100);
  const sp = Math.floor((cp % 100) / 10);
  const c = cp % 10;
  const [g, s, p] = current === 'en' ? ['gp', 'sp', 'cp'] : ['PO', 'PP', 'PC'];
  return [gp && `${num(gp)} ${g}`, sp && `${sp} ${s}`, c && `${c} ${p}`].filter(Boolean).join(' ');
}

// Notas de item que o catálogo grava em português ("1d8 Cortante, Versátil (1d10); CA 14 + DES (máx. 2)").
const ITEM_WORDS: [string, string][] = [
  ['desvantagem em Furtividade', 'Stealth disadvantage'],
  ['requer sintonização', 'requires attunement'],
  ['armadura leve', 'light armor'],
  ['armadura média', 'medium armor'],
  ['armadura pesada', 'heavy armor'],
  ['Duas Mãos', 'Two-Handed'],
  ['muito raro', 'very rare'],
  ['alcance', 'range'],
  ['máx.', 'max'],
  ['Acuidade', 'Finesse'],
  ['Leve', 'Light'],
  ['Pesada', 'Heavy'],
  ['Versátil', 'Versatile'],
  ['Arremesso', 'Thrown'],
  ['Alcance', 'Reach'],
  ['Recarga', 'Loading'],
  ['Munição', 'Ammunition'],
  ['Especial', 'Special'],
  ['Cortante', 'Slashing'],
  ['Perfurante', 'Piercing'],
  ['Concussão', 'Bludgeoning'],
  ['Ácido', 'Acid'],
  ['Frio', 'Cold'],
  ['Fogo', 'Fire'],
  ['Energia', 'Force'],
  ['Elétrico', 'Lightning'],
  ['Necrótico', 'Necrotic'],
  ['Veneno', 'Poison'],
  ['Psíquico', 'Psychic'],
  ['Radiante', 'Radiant'],
  ['Trovejante', 'Thunder'],
  ['incomum', 'uncommon'],
  ['comum', 'common'],
  ['raro', 'rare'],
  ['lendário', 'legendary'],
  ['artefato', 'artifact'],
  ['CA', 'AC'],
  ['DES', 'DEX'],
  ['FOR', 'STR'],
];
const ITEM_EN = ITEM_WORDS.map(
  ([pt, en]) => [new RegExp(`(?<!\\p{L})${pt.replace('.', '\\.')}(?!\\p{L})`, 'gu'), en] as const,
);
export const itemNotes = (s: string | undefined) =>
  !s ? '' : current === 'en' ? ITEM_EN.reduce((acc, [re, to]) => acc.replace(re, to), s) : s;

// Distância em pés ("30 pés" / "30 ft.").
export const feet = (n: number | string) => (current === 'en' ? `${n} ft.` : `${n} pés`);

// Palavras dos campos do statblock que o app grava em português (deslocamento, notas).
const STAT_WORDS_EN: [RegExp, string][] = [
  [/(\d+) pés/g, '$1 ft.'],
  [/\bnatação\b/g, 'swim'],
  [/\bescalada\b/g, 'climb'],
  [/\bvoo\b/g, 'fly'],
  [/\bescavação\b/g, 'burrow'],
  [/\(pairar\)/g, '(hover)'],
  [/\bno covil\b/g, 'in lair'],
  [/\bem um conciliábulo\b/g, 'in a coven'],
  [/\bQualquer alinhamento\b/g, 'Any alignment'],
  [/\bSem alinhamento\b/g, 'Unaligned'],
  [/\bEnxame de (.+?) de tamanho (\S+)/g, '$2 Swarm of $1'],
];
const STAT_WORDS_PT: [RegExp, string | ((...m: string[]) => string)][] = [
  [/(\d+) ft\./g, '$1 pés'],
  [/\btelepathy\b/g, 'telepatia'],
  [/\(blind beyond this radius\)/g, '(cego além desse raio)'],
  [/ from nonmagical attacks that aren't (silvered|adamantine)/g, (_, m) =>
    ` de ataques não mágicos que não sejam ${m === 'silvered' ? 'de prata' : 'de adamante'}`],
  [/ from nonmagical attacks/g, ' de ataques não mágicos'],
  [/ from magic weapons/g, ' de armas mágicas'],
  [/^any one language \(usually (.+)\)$/, (_, l) => `um idioma qualquer (geralmente ${term(l)})`],
  [/^any (two|three|four|five|six) languages$/, (_, n) =>
    `${({ two: 'dois', three: 'três', four: 'quatro', five: 'cinco', six: 'seis' } as Record<string, string>)[n]} idiomas quaisquer`],
  [/^(?:any|the) languages it knew in life$/, 'os idiomas que conhecia em vida'],
  [/^understands the languages of its creator but can't speak$/, 'entende os idiomas de seu criador, mas não fala'],
  [/^understands (.+?) but can't speak(?: them| it)?$/, (_, l) => `entende ${terms(l)}, mas não fala`],
  [/^(.+?) plus one other language$/, (_, l) => `${terms(l)} e mais um idioma`],
  [/^all\b/, 'todos'],
  [/(\d+) with mage armor\b/g, '$1 com Armadura Arcana'],
  [/(\d+) with barkskin\b/g, '$1 com Pele-casca'],
  [/\bnatural armor\b/g, 'armadura natural'],
  [/\bin humanoid form\b/g, 'na forma humanoide'],
  [/\bwhile prone\b/g, 'enquanto Caído'],
  [/(\d+) \+ the (?:level of the spell|spell's level)/g, '$1 + o círculo da magia'],
  [/(\d+) \+ PB\b/g, '$1 + BP'],
  [/\bunderstands\b/g, 'entende'],
];

// Lista de termos ("Fogo, Veneno; Envenenado", "Common, Draconic", "30 pés, voo 60 pés"):
// cada parte vira o termo do idioma; o que não está no glossário fica como está.
export function terms(text: string | undefined | null, kind?: TermKind): string {
  if (!text) return '';
  const whole = term(text, kind);
  if (whole !== text) return whole;
  const out = text
    .split(/(;\s*|,\s*| · | ou | or | e | and )/)
    .map((part, i) => {
      if (i % 2)
        return current === 'en'
          ? part.replace(' ou ', ' or ').replace(' e ', ' and ')
          : part.replace(' or ', ' ou ').replace(' and ', ' e ');
      const m = /^(\s*)(.*?)(\s*)$/.exec(part)!;
      // "Visão no Escuro 60 pés", "fire (from nonmagical attacks)": traduz o começo conhecido.
      const words = m[2];
      let tr = term(words, kind);
      if (tr === words) {
        const k = /^(.+?)( \d.*| \(.*)$/.exec(words);
        if (k && term(k[1], kind) !== k[1]) tr = term(k[1], kind) + k[2];
      }
      return m[1] + tr + m[3];
    })
    .join('');
  return (current === 'en' ? STAT_WORDS_EN : STAT_WORDS_PT).reduce((acc, [re, to]) => acc.replace(re, to as never), out);
}

// Tempo, alcance e duração de magia (o catálogo grava em português: "1 ação", "Pessoal (cone de 15 pés)").
const SPELL_EN: [RegExp, string][] = [
  [/\((raio|esfera|cone|linha|cubo|hemisfério|emanação|cilindro) de (.+?)\)/g, '($2 $1)'],
  [/\braio\b/g, 'radius'],
  [/\besfera\b/g, 'sphere'],
  [/\blinha\b/g, 'line'],
  [/\bcubo\b/g, 'cube'],
  [/\bhemisfério\b/g, 'hemisphere'],
  [/\bemanação\b/g, 'emanation'],
  [/\bcilindro\b/g, 'cylinder'],
  [/ações bônus/g, 'bonus actions'],
  [/ação bônus/g, 'bonus action'],
  [/ações/g, 'actions'],
  [/ação/g, 'action'],
  [/reações/g, 'reactions'],
  [/reação/g, 'reaction'],
  [/minutos/g, 'minutes'],
  [/minuto/g, 'minute'],
  [/horas/g, 'hours'],
  [/hora/g, 'hour'],
  [/dias/g, 'days'],
  [/\bdia\b/g, 'day'],
  [/rodadas/g, 'rounds'],
  [/rodada/g, 'round'],
  [/turnos/g, 'turns'],
  [/turno/g, 'turn'],
  [/semanas/g, 'weeks'],
  [/semana/g, 'week'],
  [/\banos\b/g, 'years'],
  [/\bano\b/g, 'year'],
  [/Pessoal/g, 'Self'],
  [/Toque/g, 'Touch'],
  [/Visão/g, 'Sight'],
  [/Ilimitado/g, 'Unlimited'],
  [/(\d+) pés/g, '$1 feet'],
  [/milhas/g, 'miles'],
  [/milha/g, 'mile'],
  [/Especial/g, 'Special'],
  [/Instantânea/g, 'Instantaneous'],
  [/Concentração, até/g, 'Concentration, up to'],
  [/Até ser dissipada ou ativada/g, 'Until dispelled or triggered'],
  [/Até ser dissipada/g, 'Until dispelled'],
  [/descanso curto ou longo/g, 'short or long rest'],
  [/descanso longo/g, 'long rest'],
  [/descanso curto/g, 'short rest'],
  [/à vontade/g, 'at will'],
  [/só como ritual/g, 'ritual only'],
  [/Sempre preparada/g, 'Always prepared'],
  [/Concentração/g, 'Concentration'],
  [/ ou /g, ' or '],
];
export const spellMeta = (s: string | undefined) =>
  !s ? '' : current === 'en' ? SPELL_EN.reduce((acc, [re, to]) => acc.replace(re, to), s) : s;

// Círculo de magia: "Truque", "3º círculo" / "Cantrip", "Level 3".
export const circle = (n: number) => (n === 0 ? t('Truque') : t('{n}º círculo', { n }));

// "Mago 3 / Paladino (Juramento de Devoção) 1": rótulo de classes que o servidor monta em português.
export function classLabelText(label: string): string {
  return label
    .split(' / ')
    .map((part) => {
      const m = /^(.+?)(?: \((.+)\))? (\d+)$/.exec(part);
      return m ? `${term(m[1])}${m[2] ? ` (${term(m[2])})` : ''} ${m[3]}` : term(part);
    })
    .join(' / ');
}

const LocaleContext = createContext<{ locale: Locale; setLocale(l: Locale): void }>({
  locale: current,
  setLocale: () => {},
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(current);
  current = locale;
  useEffect(() => {
    document.documentElement.lang = locale === 'en' ? 'en' : 'pt-BR';
    try {
      localStorage.setItem(KEY, locale);
    } catch {
      // sem armazenamento local: o idioma só não fica salvo
    }
  }, [locale]);
  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}

// Quem usa este hook renderiza de novo ao trocar o idioma (o App usa, e a árvore toda segue).
export const useLocale = () => useContext(LocaleContext);

export function LanguageSwitch() {
  const { locale, setLocale } = useLocale();
  return (
    <div className="edition-switch lang-switch" role="group" aria-label={t('Idioma')}>
      {LOCALES.map((l) => (
        <button
          key={l}
          className={locale === l ? 'on' : ''}
          title={l === 'pt' ? 'Português' : 'English'}
          aria-pressed={locale === l}
          onClick={() => setLocale(l)}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
