import { useEffect, useState } from 'react';
import type { CatalogClass, CatalogClassDetail, CatalogItem, CatalogSpell, CharacterCatalog } from '@dnd55/shared';
import { api } from './api';

// Catálogo de criação de personagem do 5etools (opcional). Cada parte é pedida
// uma vez por sessão do navegador e guardada em memória.

const memo = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  if (!memo.has(path)) {
    const p = api<T>('GET', path);
    memo.set(path, p);
    p.catch(() => memo.delete(path));
  }
  return memo.get(path) as Promise<T>;
}

function useLoad<T>(path: string | null): { data: T | null; error: string } {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({
    path: null,
    data: null,
    error: '',
  });
  useEffect(() => {
    if (!path) return;
    let alive = true;
    load<T>(path).then(
      (data) => alive && setState({ path, data, error: '' }),
      (e: Error) => alive && setState({ path, data: null, error: e.message }),
    );
    return () => {
      alive = false;
    };
  }, [path]);
  return state.path === path ? state : { data: null, error: '' };
}

export const useCharacterCatalog = () => useLoad<CharacterCatalog>('/catalog/character');

export const useClassDetail = (cls: CatalogClass | null | undefined) =>
  useLoad<CatalogClassDetail>(
    cls ? `/catalog/character/class/${encodeURIComponent(cls.source)}/${encodeURIComponent(cls.name)}` : null,
  );

export const useSpellCatalog = (enabled: boolean) => useLoad<CatalogSpell[]>(enabled ? '/catalog/character/spells' : null);
export const useItemCatalog = (enabled: boolean) => useLoad<CatalogItem[]>(enabled ? '/catalog/character/items' : null);
