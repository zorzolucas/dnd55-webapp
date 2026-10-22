import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { EDITIONS, EDITION_KEYS, type Edition } from '@dnd55/shared';
import { t } from './i18n';

// Edição em uso (5.5 ou 5e 2014). Filtra as listas da tela inicial e do bestiário e
// vira a edição de fichas, campanhas e monstros novos. Ao abrir uma campanha, ficha
// ou combate, a edição passa a ser a dele. Fica salva no navegador.

const KEY = 'dnd55.edition';

function stored(): Edition {
  try {
    const v = localStorage.getItem(KEY) as Edition | null;
    return v && EDITION_KEYS.includes(v) ? v : '55';
  } catch {
    return '55';
  }
}

const EditionContext = createContext<{ edition: Edition; setEdition(e: Edition): void }>(null!);

export function EditionProvider({ children }: { children: ReactNode }) {
  const [edition, setEdition] = useState<Edition>(stored);
  useEffect(() => {
    document.documentElement.dataset.edition = edition;
    try {
      localStorage.setItem(KEY, edition);
    } catch {
      // sem armazenamento local: a edição só não fica salva
    }
  }, [edition]);
  return <EditionContext.Provider value={{ edition, setEdition }}>{children}</EditionContext.Provider>;
}

export const useEdition = () => useContext(EditionContext);

// Páginas de uma campanha, ficha, monstro ou combate seguem a edição dele.
export function useFollowEdition(edition: Edition | undefined) {
  const { setEdition } = useEdition();
  useEffect(() => {
    if (edition) setEdition(edition);
  }, [edition, setEdition]);
}

export function EditionSwitch() {
  const { edition, setEdition } = useEdition();
  return (
    <div className="edition-switch" role="group" aria-label={t('Edição')}>
      {EDITION_KEYS.map((e) => (
        <button
          key={e}
          className={edition === e ? 'on' : ''}
          title={t(EDITIONS[e].rules)}
          aria-pressed={edition === e}
          onClick={() => setEdition(e)}
        >
          {t(EDITIONS[e].short)}
        </button>
      ))}
    </div>
  );
}

export function EditionTag({ edition }: { edition: Edition }) {
  return (
    <span className={`tag edition-tag ed-${edition}`} title={t(EDITIONS[edition].rules)}>
      {t(EDITIONS[edition].name)}
    </span>
  );
}
