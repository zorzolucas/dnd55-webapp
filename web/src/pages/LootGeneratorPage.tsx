import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  COIN_LABEL,
  LOOT_KINDS,
  LOOT_ORIGINS,
  LOOT_ORIGIN_HINT,
  LOOT_QUALITIES,
  LOOT_QUALITY_HINT,
  contentVisible,
  editionMode,
  generateLoot,
  giveLoot,
  lootValue,
  rerollLootLine,
  type CharacterDto,
  type CharacterSummary,
  type LootKind,
  type LootLine,
  type LootOrigin,
  type LootOptions,
  type LootQuality,
} from '@dnd55/shared';
import { RulesText } from '../components/CatalogList';
import { ApiError, api } from '../lib/api';
import { useItemCatalog } from '../lib/catalog';
import { useEdition, useFollowEdition } from '../lib/edition';
import { itemNotes, num as fmt, price as formatPrice, t, term } from '../lib/i18n';

const COINS = ['cp', 'sp', 'ep', 'gp', 'pp'] as const;
const KINDS = Object.keys(LOOT_KINDS) as LootKind[];

// Tipos, qualidade e quantidade lembrados neste navegador.
const PREFS_KEY = 'gerador.tesouro';
interface Prefs {
  kinds: LootKind[];
  quality: LootQuality;
  count: number;
  origin: LootOrigin;
}
const DEFAULT_PREFS: Prefs = {
  kinds: ['coins', 'gems', 'potions', 'magic'],
  quality: 'incomum',
  count: 2,
  origin: 'monster',
};
function loadPrefs(): Prefs {
  try {
    const v = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    if (v && Array.isArray(v.kinds))
      return {
        kinds: v.kinds.filter((k: string) => KINDS.includes(k as LootKind)),
        quality: LOOT_QUALITIES.includes(v.quality) ? v.quality : DEFAULT_PREFS.quality,
        count: Math.max(1, Math.min(10, Math.trunc(v.count) || 1)),
        // Antes só havia monstro ou covil (hoard).
        origin: v.origin in LOOT_ORIGINS ? v.origin : v.hoard ? 'lair' : 'monster',
      };
  } catch {
    // sem armazenamento: começa com o padrão
  }
  return DEFAULT_PREFS;
}

const coinsText = (l: LootLine) =>
  COINS.filter((c) => l.coins![c] > 0)
    .map((c) => `${fmt(l.coins![c])} ${t(COIN_LABEL[c])}`)
    .join(', ') || t('nenhuma moeda');

// Gerador de tesouro: o mestre escolhe os tipos de loot e a qualidade, sorteia, ajusta
// (sortear de novo ou tirar cada linha) e entrega tudo a uma ficha.
export function LootGeneratorPage() {
  const [params] = useSearchParams();
  const { edition } = useEdition();
  const [prefs, setPrefsState] = useState(loadPrefs);
  const { kinds, quality, count, origin } = prefs;
  const [lines, setLines] = useState<LootLine[] | null>(null);
  const [empty, setEmpty] = useState<LootKind[]>([]);
  const [characters, setCharacters] = useState<CharacterSummary[]>([]);
  const [target, setTarget] = useState(params.get('ficha') ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [given, setGiven] = useState<{ id: string; name: string } | null>(null);

  const { data: allItems, error: itemsError } = useItemCatalog(true);
  const items = useMemo(
    () => (allItems ?? []).filter((x) => contentVisible(x, editionMode(edition))),
    [allItems, edition],
  );

  useEffect(() => {
    api<CharacterSummary[]>('GET', '/characters')
      .then((cs) => setCharacters(cs.filter((c) => c.access !== 'view')))
      .catch(() => {});
  }, []);
  // Ficha das mesmas edição: quem veio do mercado de uma ficha muda para a edição dela.
  const fromSheet = characters.find((c) => c.id === params.get('ficha'));
  useFollowEdition(fromSheet?.edition);
  const recipients = characters.filter((c) => c.edition === edition);

  function setPrefs(p: Partial<Prefs>) {
    const next = { ...prefs, ...p };
    setPrefsState(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // sem armazenamento: vale só nesta visita
    }
  }
  const toggleKind = (k: LootKind) =>
    setPrefs({ kinds: kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k] });
  const options: LootOptions = { kinds, quality, count, origin, edition };

  function generate() {
    const r = generateLoot(items, options);
    setLines(r.lines);
    setEmpty(r.empty);
    setGiven(null);
    setError('');
    requestAnimationFrame(() => {
      if (window.matchMedia('(max-width: 900px)').matches) {
        document.querySelector('.generator-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  async function give() {
    const who = recipients.find((c) => c.id === target);
    if (!who || !lines?.length) return;
    setBusy(true);
    setError('');
    try {
      // Se alguém salvou a ficha no meio do caminho, aplica de novo sobre a versão nova.
      for (let attempt = 0; ; attempt++) {
        const dto = await api<CharacterDto>('GET', `/characters/${who.id}`);
        try {
          await api<CharacterDto>('PUT', `/characters/${who.id}`, {
            version: dto.version,
            data: giveLoot(dto.data, lines),
          });
          break;
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 409) || attempt > 1) throw e;
        }
      }
      setGiven({ id: who.id, name: who.name });
      setLines(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const total = lines ? lootValue(lines) : 0;

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow accent">{t('Mestre')}</span>
          <h1>{t('Gerar tesouro')}</h1>
          <p className="muted">
            {edition === '2014'
              ? t('Escolha o que tem no tesouro e a qualidade; moedas, gemas e arte seguem as tabelas do DMG 2014.')
              : t(
                  'Escolha o que tem no tesouro e a qualidade; moedas, gemas e arte seguem as tabelas do Livro do Mestre 2024.',
                )}
          </p>
        </div>
      </div>

      <div className="generator-layout">
        <div>
          <section className="card">
            <h2>{t('Tipo de tesouro')}</h2>
            <div className="chips">
              {KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`chip ${kinds.includes(k) ? 'on' : ''}`}
                  onClick={() => toggleKind(k)}
                >
                  {t(LOOT_KINDS[k])}
                </button>
              ))}
            </div>
            <p className="muted small">
              <button className="link" onClick={() => setPrefs({ kinds: KINDS })}>
                {t('Marcar todos')}
              </button>{' '}
              <button className="link" onClick={() => setPrefs({ kinds: [] })}>
                {t('Desmarcar todos')}
              </button>
            </p>

            <h2>{t('Qualidade')}</h2>
            <div className="loot-quality">
              {LOOT_QUALITIES.map((q) => (
                <button
                  key={q}
                  className={`pill rarity-${q.replace(' ', '-')} ${quality === q ? 'on' : ''}`}
                  onClick={() => setPrefs({ quality: q })}
                >
                  <strong>{t(q)}</strong>
                </button>
              ))}
            </div>
            <p className="muted small">
              {t(LOOT_QUALITY_HINT[quality])}.{' '}
              {t('É a raridade dos itens mágicos; armas, armaduras e equipamento comuns incluem os sem magia.')}
            </p>

            <div className="fields">
              <label className="field">
                <span className="field-label">{t('Itens de cada tipo')}</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={count}
                  onChange={(e) => setPrefs({ count: Math.max(1, Math.min(10, Math.trunc(+e.target.value) || 1)) })}
                />
              </label>
              {kinds.includes('coins') && (
                <label className="field">
                  <span className="field-label">{t('Moedas')}</span>
                  <select value={origin} onChange={(e) => setPrefs({ origin: e.target.value as LootOrigin })}>
                    {(Object.entries(LOOT_ORIGINS) as [LootOrigin, string][]).map(([k, v]) => (
                      <option key={k} value={k}>
                        {t(v)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {kinds.includes('coins') && <p className="muted small loot-coins-hint">{t(LOOT_ORIGIN_HINT[origin])}</p>}

            {itemsError && (
              <p className="callout">{t('O catálogo de itens não está disponível; só as moedas podem ser geradas.')}</p>
            )}
            <div className="row">
              <button className="primary cta" onClick={generate} disabled={!kinds.length || (!allItems && !itemsError)}>
                {lines ? t('Gerar de novo') : t('Gerar tesouro')}
              </button>
            </div>
          </section>
        </div>

        <aside className="generator-results">
          {error && <p className="error">{error}</p>}
          {given && (
            <p className="callout ok">
              {t('Tesouro entregue a {name}.', { name: given.name })}{' '}
              <Link to={`/personagens/${given.id}`}>{t('Abrir a ficha')}</Link>
            </p>
          )}
          {!lines && !given && (
            <div className="empty-state">
              {t('Escolha os tipos e a qualidade e clique em')} <strong>{t('Gerar tesouro')}</strong>.
            </div>
          )}
          {empty.length > 0 && lines && (
            <div className="callout">
              {t('Sem itens nesta qualidade: {kinds}.', { kinds: empty.map((k) => t(LOOT_KINDS[k])).join(', ') })}
            </div>
          )}
          {lines && (
            <section className="card generated loot">
              <ul className="generated-list">
                {lines.map((l) => (
                  <li key={l.key}>
                    <strong className="count">{l.coins ? '🪙' : `${l.quantity}×`}</strong>
                    <div className="loot-name">
                      {l.coins ? (
                        <span className="name">{coinsText(l)}</span>
                      ) : (
                        <RulesText
                          title={
                            <>
                              <span className="name">{term(l.name, 'item')}</span>{' '}
                              <span className="muted small">
                                {[
                                  t(l.item!.type),
                                  t(l.item!.rarity),
                                  l.item!.attunement ? t('requer sintonização') : '',
                                  itemNotes(l.item!.notes),
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            </>
                          }
                          text={l.item!.text}
                        />
                      )}
                    </div>
                    <span className="muted small">
                      {l.value ? formatPrice(l.value * (l.coins ? 1 : l.quantity)) : '—'}
                    </span>
                    <span className="loot-actions">
                      <button
                        className="link"
                        title={t('Sortear outro')}
                        onClick={() => setLines(lines.map((x) => (x === l ? rerollLootLine(l, items, options) : x)))}
                      >
                        ↻
                      </button>
                      <button
                        className="link"
                        title={t('Tirar')}
                        onClick={() => setLines(lines.filter((x) => x !== l))}
                      >
                        ✕
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
              {!lines.length && <p className="muted small">{t('Nada sobrou. Gere de novo.')}</p>}
              <p className="loot-total">
                {t('Valor total: {price}', { price: total ? formatPrice(total) : t('0 PO') })}
              </p>
              <p className="muted small">
                {t('Itens mágicos sem preço no livro valem o sugerido pela raridade (Livro do Mestre 2024).')}
              </p>

              <label className="field">
                <span className="field-label">{t('Entregar a')}</span>
                <select value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option value="">{t('Escolha uma ficha')}</option>
                  {recipients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.classLabel})
                    </option>
                  ))}
                </select>
              </label>
              {!recipients.length && (
                <p className="muted small">
                  {t('Nenhuma ficha desta edição que você possa editar (suas ou das campanhas em que é mestre).')}
                </p>
              )}
              <button className="primary" disabled={busy || !target || !lines.length} onClick={give}>
                {t('Dar à ficha: moedas na bolsa, itens no inventário')}
              </button>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
