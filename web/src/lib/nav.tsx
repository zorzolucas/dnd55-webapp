import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Edition } from '@dnd55/shared';
import { useEdition } from './edition';
import { t, tk } from './i18n';
import { hasUnseenChanges } from '../pages/ChangelogPage';

// Abas principais: Fichas, Campanhas, Bestiário, Tesouro e Mapas. No computador ficam no topo; no
// celular, numa barra fixa embaixo. Cada aba lembra a última ficha (ou campanha/combate)
// aberta nesta edição: vindo de outra seção, a aba volta para ela; estando já na seção,
// a aba leva à lista. No celular, Novidades sai do topo e vira a última aba.

export type Section = 'fichas' | 'campanhas' | 'bestiario' | 'tesouro' | 'mapas';

export function sectionOf(path: string): Section | null {
  if (path === '/fichas' || path.startsWith('/personagens/')) return 'fichas';
  if (path === '/campanhas' || path.startsWith('/campanhas/') || path.startsWith('/combates/')) return 'campanhas';
  if (path.startsWith('/monstros') || path === '/encontros/gerar') return 'bestiario';
  if (path === '/tesouro/gerar') return 'tesouro';
  if (path.startsWith('/mapas')) return 'mapas';
  return null;
}

const KEY = 'dnd55.tabs';

function readAll(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

function writeAll(v: Record<string, string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    // sem armazenamento local: as abas só levam às listas
  }
}

// Páginas de uma ficha, campanha ou combate chamam com a edição dele depois de carregar,
// e com failed quando não deu para abrir (excluído, sem acesso), para a aba esquecer.
export function useRememberTab(section: Section, edition: Edition | undefined, failed = false) {
  const { pathname, search } = useLocation();
  const path = pathname + search;
  useEffect(() => {
    const all = readAll();
    if (failed) {
      for (const [k, v] of Object.entries(all)) if (v === path) delete all[k];
      writeAll(all);
    } else if (edition) {
      writeAll({ ...all, [`${section}:${edition}`]: path });
    }
  }, [section, edition, failed, path]);
}

const TABS: { section: Section; list: string; label: string; icon: string }[] = [
  { section: 'fichas', list: '/fichas', label: tk('Fichas'), icon: '📜' },
  { section: 'campanhas', list: '/campanhas', label: tk('Campanhas'), icon: '🏰' },
  { section: 'bestiario', list: '/monstros', label: tk('Bestiário'), icon: '🐉' },
  { section: 'tesouro', list: '/tesouro/gerar', label: tk('Tesouro'), icon: '💰' },
  { section: 'mapas', list: '/mapas', label: tk('Mapas'), icon: '🗺️' },
];

export function MainTabs({ className }: { className: string }) {
  const { pathname } = useLocation();
  const { edition } = useEdition();
  const current = sectionOf(pathname);
  const remembered = readAll();
  return (
    <nav className={`main-tabs ${className}`} aria-label={t('Seções')}>
      {TABS.map((tab) => {
        const on = current === tab.section;
        const last = remembered[`${tab.section}:${edition}`];
        const to = !on && last ? last : tab.list;
        return (
          <Link key={tab.section} to={to} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            <span className="main-tab-icon" aria-hidden>
              {tab.icon}
            </span>
            {t(tab.label)}
          </Link>
        );
      })}
      {/* No celular o topo não tem espaço para Novidades, que vira a quarta aba. */}
      {className === 'bottom' && (
        <Link to="/novidades" className={pathname === '/novidades' ? 'on' : ''}>
          <span className="main-tab-icon news-link" aria-hidden>
            📰{pathname !== '/novidades' && hasUnseenChanges() && <span className="news-dot" />}
          </span>
          {t('Novidades')}
        </Link>
      )}
    </nav>
  );
}
