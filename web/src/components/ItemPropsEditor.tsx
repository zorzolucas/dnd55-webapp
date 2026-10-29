import { ABILITIES, ABILITY_ABBR, type ItemBonuses, type ItemProps } from '@dnd55/shared';
import { t, tk } from '../lib/i18n';

// Dano, CA e bônus de um item: itens customizados ou ajustes do que veio do catálogo.
// Usado no inventário da ficha e no item customizado do mercado.

type Kind = '' | 'weapon' | 'light' | 'medium' | 'heavy' | 'shield';
const KINDS: [Kind, string][] = [
  ['', tk('Nenhum')],
  ['weapon', tk('Arma')],
  ['light', tk('Armadura leve')],
  ['medium', tk('Armadura média')],
  ['heavy', tk('Armadura pesada')],
  ['shield', tk('Escudo')],
];

type NumKey = 'ac' | 'save' | 'check' | 'proficiency' | 'spellAttack' | 'spellDc' | 'weaponAttack' | 'weaponDamage';
const BONUS_FIELDS: [NumKey, string][] = [
  ['ac', tk('CA')],
  ['save', tk('Salvaguardas')],
  ['check', tk('Testes de atributo')],
  ['proficiency', tk('Bônus de proficiência')],
  ['spellAttack', tk('Ataque de magia')],
  ['spellDc', tk('CD de magia')],
  ['weaponAttack', tk('Ataque com armas')],
  ['weaponDamage', tk('Dano de armas')],
];

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.trunc(n) || 0));

// Tira os campos zerados; sem nada, o item fica sem bônus.
function cleanBonuses(b: ItemBonuses): ItemBonuses | undefined {
  const out: ItemBonuses = {};
  for (const [k] of BONUS_FIELDS) if (b[k]) out[k] = b[k];
  if (b.unarmored && out.ac) out.unarmored = true;
  if (b.rangedOnly && (out.weaponAttack || out.weaponDamage)) out.rangedOnly = true;
  for (const key of ['abilitySet', 'abilityAdd'] as const) {
    const m = Object.fromEntries(Object.entries(b[key] ?? {}).filter(([, v]) => v));
    if (Object.keys(m).length) out[key] = m;
  }
  return Object.keys(out).length ? out : undefined;
}

export function ItemPropsEditor({
  value,
  onChange,
  readOnly,
}: {
  value: ItemProps;
  onChange: (next: ItemProps) => void;
  readOnly?: boolean;
}) {
  const kind: Kind = value.weapon ? 'weapon' : (value.armor?.kind ?? '');
  const w = value.weapon;
  const a = value.armor;
  const b = value.bonuses ?? {};
  const set = (p: Partial<ItemProps>) => onChange({ ...value, ...p });
  const setBonuses = (p: ItemBonuses) => set({ bonuses: cleanBonuses({ ...b, ...p }) });

  const setKind = (k: Kind) => {
    if (k === 'weapon')
      set({
        armor: undefined,
        weapon: w ?? { damage: '1d6', damageType: '', ranged: false, finesse: false, category: 'simple', mastery: '', properties: [] },
      });
    else if (k === '') set({ weapon: undefined, armor: undefined });
    else
      set({
        weapon: undefined,
        armor: { ...(a ?? {}), kind: k, ac: a && (a.kind === 'shield') === (k === 'shield') ? a.ac : k === 'shield' ? 2 : 11 },
      });
  };

  const num = (v: number | undefined, apply: (n: number) => void, min: number, max: number) => (
    <input
      type="number"
      min={min}
      max={max}
      value={v ?? 0}
      disabled={readOnly}
      onChange={(e) => e.target.value !== '' && apply(clamp(+e.target.value, min, max))}
    />
  );
  const check = (v: boolean | undefined, apply: (on: boolean) => void, label: string) => (
    <label className="check">
      <input type="checkbox" checked={!!v} disabled={readOnly} onChange={(e) => apply(e.target.checked)} />
      {label}
    </label>
  );

  return (
    <div className="item-props">
      <div className="fields">
        <label className="field">
          <span className="field-label">{t('Tipo')}</span>
          <select value={kind} disabled={readOnly} onChange={(e) => setKind(e.target.value as Kind)}>
            {KINDS.map(([k, label]) => (
              <option key={k} value={k}>
                {t(label)}
              </option>
            ))}
          </select>
        </label>
        {w && (
          <>
            <label className="field">
              <span className="field-label">{t('Dano')}</span>
              <input
                value={w.damage}
                maxLength={40}
                placeholder="1d8"
                disabled={readOnly}
                onChange={(e) => set({ weapon: { ...w, damage: e.target.value } })}
              />
            </label>
            <label className="field">
              <span className="field-label">{t('Tipo de dano')}</span>
              <input
                value={w.damageType}
                maxLength={30}
                disabled={readOnly}
                onChange={(e) => set({ weapon: { ...w, damageType: e.target.value } })}
              />
            </label>
            <label className="field">
              <span className="field-label">{t('Versátil (duas mãos)')}</span>
              <input
                value={w.versatile ?? ''}
                maxLength={40}
                placeholder="1d10"
                disabled={readOnly}
                onChange={(e) => {
                  const { versatile: _, ...rest } = w;
                  set({ weapon: e.target.value ? { ...rest, versatile: e.target.value } : rest });
                }}
              />
            </label>
            <label className="field">
              <span className="field-label">{t('Bônus mágico (+N)')}</span>
              {num(w.bonus, (n) => set({ weapon: { ...w, bonus: n || undefined } }), 0, 5)}
            </label>
            <label className="field">
              <span className="field-label">{t('Categoria')}</span>
              <select
                value={w.category}
                disabled={readOnly}
                onChange={(e) => set({ weapon: { ...w, category: e.target.value } })}
              >
                <option value="simple">{t('Simples')}</option>
                <option value="martial">{t('Marcial')}</option>
              </select>
            </label>
          </>
        )}
        {a && (
          <>
            <label className="field">
              <span className="field-label">{a.kind === 'shield' ? t('Bônus de CA') : t('CA base')}</span>
              {num(a.ac, (n) => set({ armor: { ...a, ac: n } }), 0, 30)}
            </label>
            <label className="field">
              <span className="field-label">{t('Bônus mágico (+N)')}</span>
              {num(a.bonus, (n) => set({ armor: { ...a, bonus: n || undefined } }), 0, 5)}
            </label>
            {a.kind === 'heavy' && (
              <label className="field">
                <span className="field-label">{t('FOR mínima')}</span>
                {num(a.strength, (n) => set({ armor: { ...a, strength: n || undefined } }), 0, 30)}
              </label>
            )}
          </>
        )}
      </div>
      <div className="chips">
        {w && check(w.ranged, (on) => set({ weapon: { ...w, ranged: on } }), t('À distância'))}
        {w && check(w.finesse, (on) => set({ weapon: { ...w, finesse: on } }), t('Acuidade'))}
        {a && a.kind !== 'shield' && check(a.stealth, (on) => set({ armor: { ...a, stealth: on || undefined } }), t('Desvantagem em Furtividade'))}
        {check(value.attunement, (on) => set({ attunement: on || undefined }), t('Requer sintonização'))}
      </div>

      <p className="field-label">{t('Bônus enquanto equipado')}</p>
      <div className="fields">
        {BONUS_FIELDS.map(([k, label]) => (
          <label key={k} className="field">
            <span className="field-label">{t(label)}</span>
            {num(b[k], (n) => setBonuses({ [k]: n }), -5, 10)}
          </label>
        ))}
      </div>
      <div className="chips">
        {check(b.unarmored, (on) => setBonuses({ unarmored: on }), t('CA só sem armadura nem escudo'))}
        {check(b.rangedOnly, (on) => setBonuses({ rangedOnly: on }), t('Ataque e dano só à distância'))}
      </div>

      <p className="field-label">{t('Atributos: soma (até 20) ou fixa o valor')}</p>
      <div className="fields">
        {ABILITIES.map((ab) => (
          <label key={ab} className="field">
            <span className="field-label">{t('{ability}: soma / fixa em', { ability: t(ABILITY_ABBR[ab]) })}</span>
            <span className="row">
              {num(b.abilityAdd?.[ab], (n) => setBonuses({ abilityAdd: { ...b.abilityAdd, [ab]: n } }), -5, 10)}
              {num(b.abilitySet?.[ab], (n) => setBonuses({ abilitySet: { ...b.abilitySet, [ab]: n || undefined } }), 0, 30)}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
