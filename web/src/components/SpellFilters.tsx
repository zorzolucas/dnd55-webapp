import { useMemo } from 'react';
import { spellCombat, type CatalogSpell, type Spell, type SpellCombat } from '@dnd55/shared';
import { getLocale, t, term } from '../lib/i18n';

// Filtros de magias por escola, círculo e tipo de rolagem (ataque, salvaguarda, dano,
// cura ou utilidade). Usados nas tabelas de truques e magias da ficha, na seção Magias
// da aba Ataques e magias e na escolha de magias da criação de ficha.

export type SpellKind = 'attack' | 'save' | 'damage' | 'heal' | 'utility';
export interface SpellFilter {
  school: string; // '' = todas
  level: string; // '' = todos; '0' = truques
  kind: '' | SpellKind;
}
export const NO_SPELL_FILTER: SpellFilter = { school: '', level: '', kind: '' };
export const spellFilterActive = (f: SpellFilter) => !!(f.school || f.level || f.kind);

type AnySpell = Spell | CatalogSpell;

const KINDS: SpellKind[] = ['attack', 'save', 'damage', 'heal', 'utility'];
const KIND_LABEL: Record<SpellKind, string> = {
  attack: 'Ataque',
  save: 'Salvaguarda',
  damage: 'Dano',
  heal: 'Cura',
  utility: 'Utilidade',
};

export function spellKinds(c: SpellCombat): SpellKind[] {
  const out: SpellKind[] = [];
  if (c.attack) out.push('attack');
  if (c.save) out.push('save');
  if (c.damage) out.push('damage');
  if (c.heal) out.push('heal');
  return out.length ? out : ['utility'];
}

// O texto da magia é lido uma vez por objeto (o catálogo tem centenas de magias).
const kindCache = new WeakMap<object, SpellKind[]>();
function kindsOf(s: AnySpell): SpellKind[] {
  let k = kindCache.get(s);
  if (!k) {
    const sheet: Spell =
      'text' in s
        ? {
            id: '',
            name: s.name,
            level: s.level,
            prepared: false,
            notes: '',
            description: s.text,
            ...(s.attack ? { attack: s.attack } : {}),
            ...(s.save ? { save: s.save } : {}),
            ...(s.damage ? { damage: s.damage } : {}),
            ...(s.damageType ? { damageType: s.damageType } : {}),
            ...(s.upcast ? { upcast: s.upcast } : {}),
          }
        : s;
    k = spellKinds(spellCombat(sheet));
    kindCache.set(s, k);
  }
  return k;
}

export function matchSpell(f: SpellFilter, s: AnySpell): boolean {
  if (f.school && (s.school ?? '') !== f.school) return false;
  if (f.level && s.level !== +f.level) return false;
  if (f.kind && !kindsOf(s).includes(f.kind)) return false;
  return true;
}

interface Props {
  value: SpellFilter;
  onChange: (f: SpellFilter) => void;
  spells: AnySpell[]; // as escolas e círculos oferecidos são os que aparecem aqui
  levels?: boolean; // false: sem o filtro de círculo (ex.: só truques)
}

export function SpellFilters({ value, onChange, spells, levels = true }: Props) {
  const locale = getLocale();
  const schools = useMemo(
    () =>
      [...new Set(spells.map((s) => s.school ?? '').filter(Boolean))].sort((a, b) => term(a).localeCompare(term(b))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spells, locale],
  );
  const circles = useMemo(() => [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b), [spells]);
  // Mantém a opção escolhida mesmo se ela sumir da lista (ex.: removeu a última magia da escola).
  const schoolOpts = value.school && !schools.includes(value.school) ? [...schools, value.school] : schools;
  const circleOpts = value.level && !circles.includes(+value.level) ? [...circles, +value.level] : circles;
  const set = (p: Partial<SpellFilter>) => onChange({ ...value, ...p });
  return (
    <div className="row wrap spell-filters">
      <select value={value.school} aria-label={t('Escola')} onChange={(e) => set({ school: e.target.value })}>
        <option value="">{t('Todas as escolas')}</option>
        {schoolOpts.map((s) => (
          <option key={s} value={s}>
            {term(s)}
          </option>
        ))}
      </select>
      {levels && circleOpts.length > 1 && (
        <select value={value.level} aria-label={t('Círculo')} onChange={(e) => set({ level: e.target.value })}>
          <option value="">{t('Todos os círculos')}</option>
          {circleOpts.map((n) => (
            <option key={n} value={n}>
              {n === 0 ? t('Truque') : t('{n}º círculo', { n })}
            </option>
          ))}
        </select>
      )}
      <select
        value={value.kind}
        aria-label={t('Tipo de magia')}
        onChange={(e) => set({ kind: e.target.value as SpellFilter['kind'] })}
      >
        <option value="">{t('Todos os tipos')}</option>
        {KINDS.map((k) => (
          <option key={k} value={k}>
            {t(KIND_LABEL[k])}
          </option>
        ))}
      </select>
      {spellFilterActive(value) && (
        <button className="link small" onClick={() => onChange(NO_SPELL_FILTER)}>
          {t('Limpar filtros')}
        </button>
      )}
    </div>
  );
}
