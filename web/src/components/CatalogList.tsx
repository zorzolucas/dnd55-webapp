import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { catalogKey, type CatalogOrigin, type ContentMode } from '@dnd55/shared';
import { useEdition } from '../lib/edition';

// Lista pesquisável de opções do catálogo do 5etools, com o livro de origem (e
// a marca pré-5.5) em cada opção. Serve para escolha única (espécie, antecedente) ou múltipla
// (talentos, magias).

export const CONTENT_MODES: [ContentMode, string, string][] = [
  ['55', 'Só 5.5', 'Livros 5.5: PHB/DMG/MM 2024, Arcana Unleashed, Ravenloft, Eberron, Heroes of Faerûn…'],
  ['compat', 'Compatível com pré-5.5', 'Inclui material anterior a 2024 (Tasha, Xanathar…), adaptado às regras 5.5'],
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

// Na edição 2014 todo o material é pré-5.5: a marca só aparece na 5.5.
export function SourceTag({ item, books }: { item: CatalogOrigin; books: Record<string, string> }) {
  const { edition } = useEdition();
  const old = item.legacy && edition === '55';
  return (
    <span className={`tag ${old ? '' : 'gold'}`} title={books[item.source] ?? item.source}>
      {item.source}
      {old ? ' · pré-5.5' : ''}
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
  placeholder = 'Buscar por nome ou livro',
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
          const card = (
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
          if (!details) return card;
          return (
            <Fragment key={key}>
              <div className={`choice-wrap ${open === key ? 'open' : ''}`}>
                {card}
                <button
                  className="info"
                  title={open === key ? 'Esconder descrição' : 'Ver descrição'}
                  aria-expanded={open === key}
                  onClick={() => setOpen(open === key ? '' : key)}
                >
                  ⓘ
                </button>
              </div>
              {open === key && <div className="choice-details">{details(it) || 'Sem descrição.'}</div>}
            </Fragment>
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

// Regras de compatibilidade com material pré-5.5, mostradas quando o modo está ligado.
export function CompatNotes() {
  return (
    <details className="callout compat-notes">
      <summary>Como o material pré-5.5 é adaptado</summary>
      <ul>
        <li>Antecedente antigo: bônus de atributo antigos são ignorados; distribua +2/+1 ou +1/+1/+1 e escolha um talento de origem.</li>
        <li>Espécie antiga: não dá bônus de atributo; espécies atualizadas em 2024 (Elfo, Humano…) só aparecem na versão nova.</li>
        <li>Subclasse antiga: características dos níveis 1 e 2 chegam no nível 3; se repetir uma característica da classe 5.5, vale a da classe.</li>
        <li>Vocabulário: ataque, salvaguarda e teste de atributo são todos "D20 Test"; conjurar magia ou ativar item mágico é a ação Magia (Magic action).</li>
      </ul>
    </details>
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
