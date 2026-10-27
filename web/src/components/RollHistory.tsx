import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ROLL_KIND_NAMES, type RollEntry } from '@dnd55/shared';
import { useAuth } from '../lib/auth';
import { getLocale, t } from '../lib/i18n';
import { clearMyRolls, fetchCampaignRolls, rollBreakdown, setShareRolls, useRollHistory } from '../lib/rollHistory';

// Janela de histórico de rolagens, no canto como as conversas do antigo MSN: fica
// minimizada numa aba (com o número de rolagens novas da mesa) e abre por cima da página.
// Abas: "Minhas" (deste navegador) e a mesa de cada campanha da página aberta.

const OPEN_KEY = 'dnd55.rolls.open';
const POLL_OPEN_MS = 4000;
const POLL_CLOSED_MS = 15000;

function storedOpen() {
  try {
    return localStorage.getItem(OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString(getLocale() === 'en' ? 'en-US' : 'pt-BR', { hour: '2-digit', minute: '2-digit' });

export function RollHistory({ onOpenChange }: { onOpenChange(open: boolean): void }) {
  const { user } = useAuth();
  const h = useRollHistory();
  const [open, setOpen] = useState(storedOpen);
  const [picked, setPicked] = useState<string | null>(null); // aba escolhida; null = automática
  const [seenAt, setSeenAt] = useState(() => new Date().toISOString());
  const list = useRef<HTMLOListElement>(null);

  const campaignIds = user ? h.campaignIds : [];
  const tab = picked && (picked === 'mine' || campaignIds.includes(picked)) ? picked : (campaignIds[0] ?? 'mine');
  const rolls: RollEntry[] = tab === 'mine' ? h.mine : (h.campaigns[tab]?.rolls ?? []);

  useEffect(() => {
    onOpenChange(open);
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0');
    } catch {
      // sem armazenamento local
    }
  }, [open, onOpenChange]);

  // Busca a mesa: mais vezes com a janela aberta; minimizada, só para contar as novas.
  const key = campaignIds.join(',');
  useEffect(() => {
    if (!key) return;
    const ids = key.split(',');
    const poll = () => {
      if (document.visibilityState !== 'visible') return;
      for (const id of ids) fetchCampaignRolls(id).catch(() => {});
    };
    poll();
    const timer = setInterval(poll, open ? POLL_OPEN_MS : POLL_CLOSED_MS);
    return () => clearInterval(timer);
  }, [key, open]);

  // Aberta, tudo o que chega já foi visto.
  useEffect(() => {
    if (open) setSeenAt(new Date().toISOString());
  }, [open, h.campaigns]);

  useLayoutEffect(() => {
    if (open && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [open, tab, rolls.length]);

  const unread = campaignIds
    .flatMap((id) => h.campaigns[id]?.rolls ?? [])
    .filter((r) => r.userId !== user?.id && r.at > seenAt).length;

  // Sem login, a janela só aparece depois da primeira rolagem (ficha por link).
  if (!user && !h.mine.length) return null;

  if (!open) {
    return (
      <button type="button" className={`roll-history-tab ${unread ? 'unread' : ''}`} onClick={() => setOpen(true)} title={t('Abrir histórico de rolagens')}>
        <span aria-hidden>🎲</span>
        <span className="roll-history-tab-label">{t('Histórico de rolagens')}</span>
        {unread > 0 && (
          <span className="roll-history-badge" aria-label={t('{n} rolagens novas', { n: unread })}>
            {unread}
          </span>
        )}
      </button>
    );
  }

  const gmView = tab !== 'mine' && h.campaigns[tab]?.role === 'gm';
  return (
    <section className="roll-history" aria-label={t('Histórico de rolagens')}>
      <header className="roll-history-head">
        <span aria-hidden>🎲</span>
        <strong className="grow">{t('Histórico de rolagens')}</strong>
        <button type="button" className="roll-history-min" onClick={() => setOpen(false)} title={t('Minimizar')} aria-label={t('Minimizar')}>
          ▁
        </button>
      </header>
      {campaignIds.length > 0 && (
        <div className="roll-history-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => setPicked('mine')}>
            {t('Minhas')}
          </button>
          {campaignIds.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setPicked(id)}>
              {t('Mesa')}
              {h.campaigns[id] ? `: ${h.campaigns[id].name}` : ''}
            </button>
          ))}
        </div>
      )}
      <ol className="roll-history-list" ref={list} aria-live="polite">
        {rolls.length === 0 && (
          <li className="muted small roll-history-empty">
            {tab === 'mine' ? t('Suas rolagens aparecem aqui.') : t('As rolagens da mesa aparecem aqui.')}
          </li>
        )}
        {rolls.map((r) => {
          const own = tab !== 'mine' && r.userId === user?.id;
          return (
            <li key={r.id} className={`roll-msg ${own ? 'own' : ''} ${r.outcome ?? ''} ${r.id === h.fresh ? 'fresh' : ''}`}>
              <div className="roll-msg-head">
                <span className={`roll-kind k-${r.kind}`}>{t(ROLL_KIND_NAMES[r.kind])}</span>
                <span className="roll-msg-who">{[r.source, tab !== 'mine' && r.userName].filter(Boolean).join(' · ')}</span>
                <time dateTime={r.at}>{time(r.at)}</time>
              </div>
              <div className="roll-msg-label">
                {r.label}
                {gmView && r.gmOnly && <span className="roll-gm-only">{t('só o mestre')}</span>}
              </div>
              <div className="roll-msg-math">
                <span className="muted">{rollBreakdown(r)} =</span> <strong>{r.total}</strong>
                {r.outcome === 'crit' && <span className="roll-outcome crit">{t('crítico!')}</span>}
                {r.outcome === 'fumble' && <span className="roll-outcome fumble">{t('falha crítica')}</span>}
              </div>
            </li>
          );
        })}
      </ol>
      <footer className="roll-history-foot">
        {campaignIds.length > 0 ? (
          <label className="small">
            <input type="checkbox" checked={h.share} onChange={(e) => setShareRolls(e.target.checked)} /> {t('Compartilhar minhas rolagens com a mesa')}
          </label>
        ) : (
          <span className="muted small grow">{t('Abra a ficha de uma campanha para ver as rolagens da mesa.')}</span>
        )}
        {tab === 'mine' && h.mine.length > 0 && (
          <button type="button" className="link small" onClick={clearMyRolls}>
            {t('Limpar')}
          </button>
        )}
      </footer>
    </section>
  );
}
