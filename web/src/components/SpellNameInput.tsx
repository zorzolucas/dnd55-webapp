import { useMemo, useState } from 'react';
import { catalogKey, type CatalogSpell } from '@dnd55/shared';
import { getLocale, spellMeta, t, term } from '../lib/i18n';

// Campo do nome de uma magia personalizada na ficha: sugere magias do catálogo
// enquanto o jogador digita. Escolher uma preenche a linha com os dados do livro;
// texto livre continua valendo como magia personalizada.

interface Props {
  value: string;
  onChange: (s: string) => void;
  onPick: (spell: CatalogSpell) => void;
  spells: CatalogSpell[]; // já filtradas pela edição e pelo que a ficha libera
  classIds: string[]; // classes da ficha: as magias delas vêm primeiro
  known: string[]; // nomes das magias que a ficha já tem
  noteOf?: (spell: CatalogSpell) => string; // ex.: "escolha fora da lista"
  markLegacy?: boolean; // ficha 5.5: marca as magias pré-5.5
  emptyHint?: string; // mostrado quando nada combina
  browse?: boolean; // com filtro ligado: lista as magias mesmo antes de digitar
  disabled?: boolean;
  autoFocus?: boolean;
}

const MAX = 8;
const MAX_BROWSE = 40;
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export function SpellNameInput({ value, onChange, onPick, spells, classIds, known, noteOf, markLegacy, emptyHint, browse, disabled, autoFocus }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const locale = getLocale();
  // Nome original e traduzido entram na busca.
  const index = useMemo(
    () =>
      spells.map((s) => ({
        s,
        label: term(s.name, 'spell'),
        hay: [norm(s.name), norm(term(s.name, 'spell'))],
        own: s.classes.some((c) => classIds.includes(c.split('|')[0].toLowerCase())),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spells, classIds.join(','), locale],
  );
  const matches = useMemo(() => {
    const q = norm(value.trim());
    const listAll = browse && !q;
    if (q.length < 2 && !listAll) return [];
    const rank = (hay: string[]) =>
      listAll
        ? 0
        : hay.some((h) => h.startsWith(q))
          ? 0
          : hay.some((h) => h.includes(` ${q}`))
            ? 1
            : hay.some((h) => h.includes(q))
              ? 2
              : -1;
    return index
      .map((x) => ({ ...x, rank: rank(x.hay) }))
      .filter((x) => x.rank >= 0)
      .sort(
        (a, b) =>
          a.rank - b.rank || Number(b.own) - Number(a.own) || a.s.level - b.s.level || a.label.localeCompare(b.label),
      )
      .slice(0, listAll ? MAX_BROWSE : MAX);
  }, [index, value, browse]);
  const shown = open && (matches.length > 0 || (!!emptyHint && (browse || norm(value.trim()).length >= 2)));

  const pick = (s: CatalogSpell) => {
    setOpen(false);
    onPick(s);
  };

  return (
    <div className="spell-suggest">
      <input
        value={value}
        disabled={disabled}
        autoFocus={autoFocus}
        placeholder={spells.length ? t('Buscar no livro ou digitar uma magia própria') : ''}
        role="combobox"
        aria-expanded={shown}
        aria-autocomplete="list"
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (!shown) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => (i + step + matches.length) % matches.length);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            pick(matches[Math.min(active, matches.length - 1)].s);
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {shown && (
        <ul className="suggest-list" role="listbox">
          {matches.map(({ s, label }, i) => (
            <li
              key={catalogKey(s)}
              role="option"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              // mousedown: escolhe antes do blur fechar a lista.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(s);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="name">{label}</span>
              {locale !== 'en' && label !== s.name && <span className="muted small"> {s.name}</span>}
              <span className="meta">
                {[
                  s.level === 0 ? t('Truque') : t('{n}º círculo', { n: s.level }),
                  term(s.school),
                  spellMeta(s.castingTime),
                  s.source + (markLegacy && s.legacy ? t(' · pré-5.5') : ''),
                  noteOf?.(s),
                  known.includes(s.name) && t('já está na ficha'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </li>
          ))}
          <li className="hint muted small" aria-hidden>
            {!matches.length
              ? emptyHint
              : browse && !value.trim() && index.length > matches.length
                ? t('Digite para buscar entre as {n} magias do filtro.', { n: index.length })
                : t('Ou continue digitando para uma magia personalizada.')}
          </li>
        </ul>
      )}
    </div>
  );
}
