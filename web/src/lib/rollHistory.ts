import { useEffect, useSyncExternalStore } from 'react';
import { formatModifier, type CampaignRollsDto, type RollEntry, type RollRecord } from '@dnd55/shared';
import { api, newLocalId } from './api';
import { t } from './i18n';

// Histórico de rolagens: as minhas ficam no navegador (últimas 100); as da mesa vêm da
// campanha da página aberta (ficha numa campanha, campanha, combate) e são buscadas
// pela janela de histórico. Um store simples com assinantes, lido com useSyncExternalStore.

const KEY = 'dnd55.rolls';
const SHARE_KEY = 'dnd55.rolls.share';
const LIMIT = 100;

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // sem armazenamento local: o histórico vale só nesta aba
  }
}

export interface CampaignRolls {
  name: string;
  role: 'gm' | 'player';
  rolls: RollEntry[];
}

interface State {
  mine: RollEntry[];
  share: boolean; // mandar as minhas rolagens para a mesa
  campaignIds: string[]; // campanhas da página aberta
  campaigns: Record<string, CampaignRolls>;
  fresh: string | null; // id da última rolagem (destaque na janela)
}

let state: State = {
  mine: read<RollEntry[]>(KEY, []),
  share: read(SHARE_KEY, true),
  campaignIds: [],
  campaigns: {},
  fresh: null,
};
const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useRollHistory = () => useSyncExternalStore(subscribe, () => state);

export function setShareRolls(share: boolean) {
  write(SHARE_KEY, share);
  set({ share });
}

export function clearMyRolls() {
  write(KEY, []);
  set({ mine: [] });
}

function mergeCampaign(id: string, dto: Pick<CampaignRollsDto, 'campaignName' | 'role' | 'rolls'>) {
  const prev = state.campaigns[id]?.rolls ?? [];
  const known = new Set(prev.map((r) => r.id));
  const rolls = [...prev, ...dto.rolls.filter((r) => !known.has(r.id))].slice(-LIMIT);
  set({ campaigns: { ...state.campaigns, [id]: { name: dto.campaignName, role: dto.role, rolls } } });
}

// Busca as rolagens da mesa mais novas que as que já temos. Devolve quantas chegaram.
export async function fetchCampaignRolls(id: string): Promise<number> {
  const have = state.campaigns[id]?.rolls;
  const since = have?.length ? `?since=${encodeURIComponent(have[have.length - 1].at)}` : '';
  const dto = await api<CampaignRollsDto>('GET', `/campaigns/${id}/rolls${since}`);
  const before = state.campaigns[id]?.rolls.length ?? 0;
  mergeCampaign(id, dto);
  return (state.campaigns[id]?.rolls.length ?? 0) - before;
}

// Registra uma rolagem: no histórico local e, se a fonte está numa campanha, na mesa.
export function recordRoll(record: RollRecord, campaignIds: string[] = []) {
  const entry: RollEntry = { ...record, id: newLocalId(), at: new Date().toISOString() };
  const mine = [...state.mine, entry].slice(-LIMIT);
  write(KEY, mine);
  set({ mine, fresh: entry.id });
  if (!state.share) return;
  for (const id of campaignIds) {
    api<RollEntry>('POST', `/campaigns/${id}/rolls`, record)
      .then((saved) => {
        const c = state.campaigns[id];
        if (c) mergeCampaign(id, { campaignName: c.name, role: c.role, rolls: [saved] });
      })
      .catch(() => {
        // sem rede ou fora da campanha: fica só no histórico local
      });
  }
}

// A página diz de quais campanhas a janela mostra a mesa (vários componentes podem
// pedir a mesma campanha; ela sai quando o último desmonta).
const registered = new Map<symbol, string[]>();
function syncCampaigns() {
  set({ campaignIds: [...new Set([...registered.values()].flat())] });
}
export function useRollCampaigns(ids: string[] | undefined) {
  const key = (ids ?? []).join(',');
  useEffect(() => {
    if (!key) return;
    const me = Symbol();
    registered.set(me, key.split(','));
    syncCampaigns();
    return () => {
      registered.delete(me);
      syncCampaigns();
    };
  }, [key]);
}

// "d20 (14) +5" / "2d20 (14, 7) vantagem +5" / "2d6 (3, 5) + 3", no idioma da tela.
export function rollBreakdown(r: Pick<RollRecord, 'd20' | 'detail'>): string {
  if (!r.d20) return r.detail;
  const { rolls, bonus, mode } = r.d20;
  const dice =
    mode === 'normal' || rolls.length < 2
      ? `d20 (${rolls[0]})`
      : `2d20 (${rolls.join(', ')}) ${mode === 'advantage' ? t('vantagem') : t('desvantagem')}`;
  return `${dice} ${formatModifier(bonus)}`;
}
