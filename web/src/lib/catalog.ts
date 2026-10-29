import { useEffect, useState } from 'react';
import { catalogKey, type CatalogClass, type CatalogClassDetail, type CatalogItem, type CatalogSpell, type CharacterCatalog } from '@dnd55/shared';
import { api } from './api';

// Catálogo de criação de personagem do 5etools (opcional). Cada parte é pedida
// uma vez por sessão do navegador e guardada em memória. O servidor deixa o navegador
// guardar a resposta por 1 hora; o build na URL faz um deploy novo buscar de novo.

const memo = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  if (!memo.has(path)) {
    const p = api<T>('GET', `${path}?v=${__BUILD__}`);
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

export const useCharacterCatalog = (enabled = true) => useLoad<CharacterCatalog>(enabled ? '/catalog/character' : null);

const classPath = (cls: CatalogClass) =>
  `/catalog/character/class/${encodeURIComponent(cls.source)}/${encodeURIComponent(cls.name)}`;

export const useClassDetail = (cls: CatalogClass | null | undefined) => useLoad<CatalogClassDetail>(cls ? classPath(cls) : null);

// Detalhes de várias classes (multiclasse), por catalogKey.
export function useClassDetails(classes: CatalogClass[]): Record<string, CatalogClassDetail> {
  const paths = classes.map(classPath).join('\n');
  const [state, setState] = useState<{ paths: string; data: Record<string, CatalogClassDetail> }>({ paths: '', data: {} });
  useEffect(() => {
    if (!paths) return;
    let alive = true;
    const list = paths.split('\n');
    Promise.all(list.map((p) => load<CatalogClassDetail>(p).catch(() => null))).then((ds) => {
      if (!alive) return;
      const data: Record<string, CatalogClassDetail> = {};
      ds.forEach((d, i) => d && (data[list[i]] = d));
      setState({ paths, data });
    });
    return () => {
      alive = false;
    };
  }, [paths]);
  const out: Record<string, CatalogClassDetail> = {};
  if (state.paths === paths) for (const c of classes) if (state.data[classPath(c)]) out[catalogKey(c)] = state.data[classPath(c)];
  return out;
}

export const useSpellCatalog = (enabled: boolean) => useLoad<CatalogSpell[]>(enabled ? '/catalog/character/spells' : null);
export const useItemCatalog = (enabled: boolean) => useLoad<CatalogItem[]>(enabled ? '/catalog/character/items' : null);
