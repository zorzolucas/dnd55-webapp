import {
  MONSTER_IMPORT_BATCH,
  import5etools,
  monsterKey,
  type CatalogMonster,
  type Edition,
  type MonsterCatalogIndex,
} from '@dnd55/shared';
import { api } from './api';
import { t } from './i18n';

// Catálogo de monstros do 5etools: índice carregado uma vez por página e fichas
// completas buscadas sob demanda. Também usado pelo combate (gerador de encontros).

let indexPromise: Promise<MonsterCatalogIndex> | null = null;
export function loadMonsterCatalog(): Promise<MonsterCatalogIndex> {
  if (!indexPromise) {
    indexPromise = api<MonsterCatalogIndex>('GET', '/catalog/monsters-index');
    indexPromise.catch(() => (indexPromise = null));
  }
  return indexPromise;
}

const ENTRY_BATCH = 200;

// JSON do 5etools (com _copy resolvido) de cada monstro, na ordem pedida.
export async function fetchCatalogEntries(keys: string[]): Promise<unknown[]> {
  const out: unknown[] = [];
  for (let i = 0; i < keys.length; i += ENTRY_BATCH) {
    out.push(...(await api<unknown[]>('POST', '/catalog/monsters-entries', { keys: keys.slice(i, i + ENTRY_BATCH) })));
  }
  return out;
}

// Converte (numa mesa 5.5, com o ajuste de ND dos pré-5.5, por padrão) e grava no bestiário.
// Devolve os ids dos monstros criados, na mesma ordem.
export async function addCatalogMonsters(
  items: Pick<CatalogMonster, 'name' | 'source'>[],
  opts: { edition?: Edition; campaignId?: string | null; adjustPre55?: boolean } = {},
): Promise<string[]> {
  const index = await loadMonsterCatalog();
  const raw = await fetchCatalogEntries(items.map(monsterKey));
  const { monsters, errors } = import5etools(raw, {
    edition: opts.edition,
    adjustPre55: opts.adjustPre55 ?? true,
    published: index.published,
  });
  if (errors.length)
    throw new Error(t('Não foi possível converter {names}.', { names: errors.map((e) => e.name).join(', ') }));
  const ids: string[] = [];
  for (let i = 0; i < monsters.length; i += MONSTER_IMPORT_BATCH) {
    const res = await api<{ ids: string[] }>('POST', '/monsters/import', {
      monsters: monsters.slice(i, i + MONSTER_IMPORT_BATCH),
      campaignId: opts.campaignId ?? null,
    });
    ids.push(...res.ids);
  }
  return ids;
}
