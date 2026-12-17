import { Link } from 'react-router-dom';
import { parseWikiText, type WikiInline, type WikiKind } from '@dnd55/shared';
import { tk } from '../lib/i18n';

export const WIKI_KIND_LABEL: Record<WikiKind, string> = {
  npc: tk('PdM'),
  place: tk('Local'),
  faction: tk('Facção'),
  item: tk('Item'),
  quest: tk('Missão'),
  lore: tk('História'),
};

// Texto da wiki e do recap: parágrafos, listas, títulos, **negrito**, *itálico* e [[links]].
// `known`: endereços das páginas que existem; link para página que ainda não existe fica marcado.
export function WikiText({
  text,
  campaignId,
  known,
  canCreate = false,
}: {
  text: string;
  campaignId: string;
  known?: Set<string>;
  canCreate?: boolean; // mestre: link para página que falta abre a criação
}) {
  const inline = (parts: WikiInline[]) =>
    parts.map((p, i) => {
      if (p.kind === 'bold') return <strong key={i}>{p.text}</strong>;
      if (p.kind === 'italic') return <em key={i}>{p.text}</em>;
      if (p.kind === 'link') {
        const missing = known && !known.has(p.slug);
        if (missing && !canCreate)
          return (
            <span key={i} className="wiki-link missing">
              {p.text}
            </span>
          );
        return (
          <Link
            key={i}
            className={`wiki-link${missing ? ' missing' : ''}`}
            to={
              missing
                ? `/campanhas/${campaignId}/wiki?nova=${encodeURIComponent(p.title)}`
                : `/campanhas/${campaignId}/wiki/${p.slug}`
            }
          >
            {p.text}
          </Link>
        );
      }
      return <span key={i}>{p.text}</span>;
    });
  return (
    <div className="wiki-text">
      {parseWikiText(text).map((b, i) =>
        b.kind === 'heading' ? (
          <h3 key={i}>{inline(b.inline)}</h3>
        ) : b.kind === 'list' ? (
          <ul key={i}>
            {b.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{inline(b.inline)}</p>
        ),
      )}
    </div>
  );
}
