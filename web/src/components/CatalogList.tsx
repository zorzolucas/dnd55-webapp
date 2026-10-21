import { useMemo, useState, type ReactNode } from 'react';
import { catalogKey, type CatalogOrigin, type ContentMode } from '@dnd55/shared';

// Lista pesquisável de opções do catálogo do 5etools, com o livro de origem em
// cada opção. Serve para escolha única (espécie, antecedente) ou múltipla
// (talentos, magias).

export const CONTENT_MODES: [ContentMode, string, string][] = [
  ['compat', '2024 + compatível', 'Conteúdo 2024 e livros antigos sem versão nova (Tasha, Xanathar…)'],
  ['2024', 'Só 2024', 'Só livros 2024 e subclasses antigas já adaptadas às classes 2024'],
  ['all', 'Incluir 2014', 'Mostra também as versões 2014 substituídas no PHB 2024'],
];

export function ContentModePills({ mode, onChange }: { mode: ContentMode; onChange: (m: ContentMode) => void }) {
  return (
    <div className="pills content-mode">
      {CONTENT_MODES.map(([m, label, hint]) => (
        <button key={m} title={hint} className={`pill ${mode === m ? 'on' : ''}`} onClick={() => onChange(m)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function SourceTag({ item, books }: { item: CatalogOrigin; books: Record<string, string> }) {
  return (
    <span className={`tag ${item.legacy ? '' : 'gold'}`} title={books[item.source] ?? item.source}>
      {item.source}
      {item.legacy && !item.adapted ? ' · 2014' : ''}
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
  placeholder = 'Buscar por nome ou livro',
  disabled,
  compact = true,
}: Props<T>) {
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const matches = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return items;
    return items.filter((it) => {
      const hay = norm(`${it.name} ${it.source} ${books[it.source] ?? ''} ${search?.(it) ?? ''}`);
      return words.every((w) => hay.includes(w));
    });
  }, [items, q, books, search]);
  // Selecionados aparecem primeiro, para não sumirem na paginação.
  const ordered = useMemo(
    () => [...matches.filter((x) => selected.includes(catalogKey(x))), ...matches.filter((x) => !selected.includes(catalogKey(x)))],
    [matches, selected],
  );

  return (
    <div className="catalog-list">
      <input
        type="search"
        placeholder={placeholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setShown(PAGE);
        }}
      />
      <span className="muted small">
        {matches.length} {matches.length === 1 ? 'opção' : 'opções'}
      </span>
      <div className={`choice-grid ${compact ? 'compact' : ''}`}>
        {ordered.slice(0, shown).map((it) => {
          const key = catalogKey(it);
          const on = selected.includes(key);
          return (
            <button
              key={key}
              className={`choice ${on ? 'on' : ''}`}
              disabled={!on && disabled?.(it)}
              onClick={() => onToggle(it)}
            >
              <span>
                <strong>{it.name}</strong>
                {describe && <span className="desc">{describe(it)}</span>}
                <span className="tags">
                  <SourceTag item={it} books={books} />
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {ordered.length > shown && (
        <button className="link" onClick={() => setShown(shown + PAGE * 2)}>
          Mostrar mais ({ordered.length - shown})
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
      <div className="body">{text}</div>
    </details>
  );
}
