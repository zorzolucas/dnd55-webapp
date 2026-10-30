import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { catalogKey, type CatalogOrigin } from '@dnd55/shared';
import { useEdition } from '../lib/edition';
import { getLocale, t, term } from '../lib/i18n';
import { GoogleTranslateLink } from '../lib/googleTranslate';

// Lista pesquisável de opções do catálogo do 5etools, com o livro de origem (e
// a marca pré-5.5) em cada opção. Serve para escolha única (espécie, antecedente) ou múltipla
// (talentos, magias).

// Na edição 2014 todo o material é pré-5.5: a marca só aparece na 5.5.
export function SourceTag({ item, books }: { item: CatalogOrigin; books: Record<string, string> }) {
  const { edition } = useEdition();
  const old = item.legacy && edition === '55';
  return (
    <span className={`tag ${old ? '' : 'gold'}`} title={books[item.source] ?? item.source}>
      {item.source}
      {old ? t(' · pré-5.5') : ''}
    </span>
  );
}

interface Props<T extends CatalogOrigin> {
  items: T[];
  books: Record<string, string>;
  selected: string[]; // catalogKey
  onToggle: (item: T) => void;
  describe?: (item: T) => ReactNode;
  search?: (item: T) => string; // texto extra para a busca
  placeholder?: string;
  disabled?: (item: T) => boolean;
  compact?: boolean;
  details?: (item: T) => string; // texto mostrado pelo botão "ⓘ" de cada opção
}

const PAGE = 48;
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export function CatalogList<T extends CatalogOrigin>({
  items,
  books,
  selected,
  onToggle,
  describe,
  search,
  placeholder,
  disabled,
  compact = true,
  details,
}: Props<T>) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState('');
  const [shown, setShown] = useState(PAGE);
  const matches = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return items;
    return items.filter((it) => {
      const hay = norm(`${it.name} ${term(it.name)} ${it.source} ${books[it.source] ?? ''} ${search?.(it) ?? ''}`);
      return words.every((w) => hay.includes(w));
    });
    // getLocale: o nome traduzido também entra na busca.
  }, [items, q, books, search, getLocale()]);
  // Selecionados aparecem primeiro, para não sumirem na paginação.
  const ordered = useMemo(
    () => [...matches.filter((x) => selected.includes(catalogKey(x))), ...matches.filter((x) => !selected.includes(catalogKey(x)))],
    [matches, selected],
  );

  return (
    <div className="catalog-list">
      <input
        type="search"
        placeholder={placeholder ?? t('Buscar por nome ou livro')}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setShown(PAGE);
        }}
      />
      <span className="muted small">
        {matches.length} {matches.length === 1 ? t('opção') : t('opções')}
      </span>
      <div className={`choice-grid ${compact ? 'compact' : ''}`}>
        {ordered.slice(0, shown).map((it) => {
          const key = catalogKey(it);
          const on = selected.includes(key);
          const card = (
            <button
              key={key}
              className={`choice ${on ? 'on' : ''}`}
              disabled={!on && disabled?.(it)}
              onClick={() => onToggle(it)}
            >
              <span>
                <strong>{term(it.name)}</strong>
                {describe && <span className="desc">{describe(it)}</span>}
                <span className="tags">
                  <SourceTag item={it} books={books} />
                </span>
              </span>
            </button>
          );
          if (!details) return card;
          return (
            <Fragment key={key}>
              <div className={`choice-wrap ${open === key ? 'open' : ''}`}>
                {card}
                <button
                  className="info"
                  title={open === key ? t('Esconder descrição') : t('Ver descrição')}
                  aria-expanded={open === key}
                  onClick={() => setOpen(open === key ? '' : key)}
                >
                  ⓘ
                </button>
              </div>
              {open === key && <div className="choice-details">
                  {details(it) || t('Sem descrição.')}
                  <GoogleTranslateLink text={details(it)} />
                </div>}
            </Fragment>
          );
        })}
      </div>
      {ordered.length > shown && (
        <button className="link" onClick={() => setShown(shown + PAGE * 2)}>
          {t('Mostrar mais ({n})', { n: ordered.length - shown })}
        </button>
      )}
    </div>
  );
}

// Texto longo do 5etools (características, magias), recolhido por padrão.
export function RulesText({ title, text, open = false }: { title: ReactNode; text: string; open?: boolean }) {
  if (!text) return <div className="rules-text empty">{title}</div>;
  return (
    <details className="rules-text" open={open}>
      <summary>{title}</summary>
      <div className="body">
        {text}
        <GoogleTranslateLink text={text} />
      </div>
    </details>
  );
}
