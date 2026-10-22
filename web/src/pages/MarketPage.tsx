import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  COIN_LABEL,
  addToInventory,
  catalogKey,
  catalogToNewItem,
  contentVisible,
  editionMode,
  formatPrice,
  isMagicItem,
  itemPrice,
  purseValue,
  type CatalogItem,
  type CharacterDto,
  type CharacterSheet,
} from '@dnd55/shared';
import { CatalogList, ContentModePills, RulesText } from '../components/CatalogList';
import { SectionHead } from '../components/ui';
import { ApiError, api } from '../lib/api';
import { useCharacterCatalog, useItemCatalog } from '../lib/catalog';
import { useFollowEdition } from '../lib/edition';

// Mercado da ficha pronta: compra itens do 5etools com as moedas da ficha e
// adiciona itens customizados. Itens mágicos só o mestre da campanha entrega.

type Kind = 'all' | 'mundane' | 'magic';
const KINDS: [Kind, string][] = [
  ['mundane', 'Comuns'],
  ['magic', 'Mágicos'],
  ['all', 'Todos'],
];
const COINS = ['cp', 'sp', 'ep', 'gp', 'pp'] as const;

// "12,5" PO -> 1250 PC
const toCp = (gp: string) => Math.max(0, Math.round((parseFloat(gp.replace(',', '.')) || 0) * 100));

export function MarketPage() {
  const { id } = useParams();
  const [dto, setDto] = useState<CharacterDto | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [undo, setUndo] = useState<{ before: CharacterSheet; version: number } | null>(null);

  // Itens da edição da ficha; na 5.5 dá para incluir os pré-5.5 (modo compatível).
  const [compat, setCompat] = useState(false);
  const edition = dto?.data.edition ?? '55';
  const mode = editionMode(edition, compat);
  useFollowEdition(dto?.data.edition);
  const [kind, setKind] = useState<Kind>('mundane');
  const [selKey, setSelKey] = useState('');
  const [qty, setQty] = useState(1);
  const [magicPrice, setMagicPrice] = useState('');

  const [custom, setCustom] = useState({ name: '', quantity: 1, price: '', weight: 0, notes: '' });

  const { data: items, error: itemsError } = useItemCatalog(true);
  const { data: cat } = useCharacterCatalog();
  const books = cat?.books ?? {};

  const load = useCallback(async () => {
    try {
      setDto(await api<CharacterDto>('GET', `/characters/${id}`));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => void load(), [load]);

  const list = useMemo(
    () =>
      (items ?? []).filter(
        (x) => contentVisible(x, mode) && (kind === 'all' || (kind === 'magic') === isMagicItem(x)) && x.type !== 'Moedas',
      ),
    [items, mode, kind],
  );
  const selected = items?.find((x) => catalogKey(x) === selKey);

  if (error && !dto) return <p className="error center">{error}</p>;
  if (!dto) return <p className="center muted">Carregando…</p>;
  const sheet = dto.data;
  const readOnly = dto.access === 'view';
  const wallet = purseValue(sheet.currency);

  // Salva a ficha com a compra; se alguém salvou antes, recarrega e pede para repetir.
  async function commit(next: CharacterSheet | null, label: string) {
    if (!dto) return;
    if (!next) return void setError('Dinheiro insuficiente.');
    setBusy(true);
    setError('');
    try {
      const saved = await api<CharacterDto>('PUT', `/characters/${id}`, { version: dto.version, data: next });
      setUndo({ before: dto.data, version: saved.version });
      setDto({ ...saved, gm: dto.gm });
      setNotice(label);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setDto({ ...e.body.current, gm: dto.gm });
        setError('A ficha mudou enquanto você comprava. Confira a bolsa e tente de novo.');
      } else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function undoLast() {
    if (!undo || !dto || undo.version !== dto.version) return;
    setBusy(true);
    try {
      const saved = await api<CharacterDto>('PUT', `/characters/${id}`, { version: dto.version, data: undo.before });
      setDto({ ...saved, gm: dto.gm });
      setNotice('Compra desfeita.');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setDto({ ...e.body.current, gm: dto.gm });
      setError('Não deu para desfazer: a ficha mudou desde a compra.');
    } finally {
      setUndo(null);
      setBusy(false);
    }
  }

  function buy(item: CatalogItem, free: boolean) {
    const magic = isMagicItem(item);
    const unit = magic && magicPrice !== '' ? toCp(magicPrice) : itemPrice(item);
    const price = free ? 0 : unit * qty;
    const label = `${qty > 1 ? `${qty}× ` : ''}${item.name}`;
    commit(
      addToInventory(sheet, catalogToNewItem(item, qty), price, item),
      free ? `${label} entregue de graça.` : `Comprou ${label} por ${formatPrice(price)}.`,
    );
  }

  function addCustom(pay: boolean) {
    const name = custom.name.trim();
    if (!name) return void setError('Dê um nome ao item.');
    const price = pay ? toCp(custom.price) * custom.quantity : 0;
    commit(
      addToInventory(sheet, { name, quantity: custom.quantity, weight: custom.weight, notes: custom.notes.trim() }, price),
      price ? `Comprou ${name} por ${formatPrice(price)}.` : `${name} adicionado ao inventário.`,
    );
    setCustom({ name: '', quantity: 1, price: '', weight: 0, notes: '' });
  }

  return (
    <div className="market">
      <div className="toolbar">
        <Link to={`/personagens/${id}`}>‹ Ficha de {sheet.name}</Link>
        {dto.gm && <span className="tag gold">Você é o mestre: pode entregar itens mágicos</span>}
      </div>

      <SectionHead icon="🛒" title="Mercado" hint="Compre itens com as moedas da ficha. O troco volta para a bolsa.">
        <div className="purse">
          {COINS.map((c) => (
            <span key={c} className="coin">
              <b>{sheet.currency[c]}</b> {COIN_LABEL[c]}
            </span>
          ))}
          <span className="muted small">Total: {formatPrice(wallet) === 'grátis' ? '0 PO' : formatPrice(wallet)}</span>
        </div>
      </SectionHead>

      {readOnly && <p className="callout">Você só pode visualizar esta ficha.</p>}
      {error && <p className="error">{error}</p>}
      {notice && (
        <p className="callout ok">
          {notice}
          {undo && undo.version === dto.version && (
            <button className="link" disabled={busy} onClick={undoLast}>
              Desfazer
            </button>
          )}
        </p>
      )}

      <div className="market-grid">
        <section>
          <div className="row wrap between">
            <div className="pills">
              {KINDS.map(([k, label]) => (
                <button key={k} className={`pill ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>
                  {label}
                </button>
              ))}
            </div>
            {edition === '55' && <ContentModePills mode={mode} onChange={(m) => setCompat(m === 'compat')} />}
          </div>
          {kind !== 'mundane' && !dto.gm && (
            <p className="callout">
              Itens mágicos só o mestre libera: ele abre o Mercado desta ficha (numa campanha em que ela está) e entrega ou vende o
              item. Você pode ver os detalhes aqui.
            </p>
          )}
          {itemsError ? (
            <p className="muted">O catálogo de itens não está disponível. Use o item customizado ao lado.</p>
          ) : !items ? (
            <p className="muted small">Carregando itens…</p>
          ) : (
            <CatalogList
              items={list}
              books={books}
              selected={selKey ? [selKey] : []}
              placeholder="Buscar por nome, tipo ou livro"
              search={(i) => `${i.type} ${i.rarity}`}
              describe={(i) => {
                const p = itemPrice(i);
                const locked = isMagicItem(i) && !dto.gm;
                return (
                  <>
                    {[i.type, i.rarity].filter(Boolean).join(' · ')}
                    <span className={`price ${!locked && p > wallet ? 'short' : ''}`}>
                      {locked ? '🔒 ' : ''}
                      {p ? formatPrice(p) : isMagicItem(i) ? 'preço a combinar' : 'sem preço'}
                    </span>
                  </>
                );
              }}
              onToggle={(i) => {
                const k = catalogKey(i);
                setSelKey(selKey === k ? '' : k);
                setQty(1);
                setMagicPrice('');
                setNotice('');
                // No celular o painel de compra fica abaixo da lista.
                if (selKey !== k && window.innerWidth <= 900)
                  setTimeout(() => document.querySelector('.buy-panel')?.scrollIntoView({ behavior: 'smooth' }));
              }}
            />
          )}
        </section>

        <aside>
          {selected && (
            <BuyPanel
              item={selected}
              gm={!!dto.gm}
              readOnly={readOnly || busy}
              wallet={wallet}
              qty={qty}
              setQty={setQty}
              magicPrice={magicPrice}
              setMagicPrice={setMagicPrice}
              onBuy={buy}
            />
          )}

          <div className="card">
            <h3>Item customizado</h3>
            <p className="muted small">Algo que não está no catálogo: um presente, um item da sua mesa, um tesouro.</p>
            <label>
              Nome
              <input value={custom.name} maxLength={80} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
            </label>
            <div className="row">
              <label className="grow">
                Qtd.
                <input
                  type="number"
                  min={1}
                  value={custom.quantity}
                  onChange={(e) => setCustom({ ...custom, quantity: Math.max(1, Math.floor(+e.target.value) || 1) })}
                />
              </label>
              <label className="grow">
                PO cada
                <input
                  inputMode="decimal"
                  placeholder="0"
                  value={custom.price}
                  onChange={(e) => setCustom({ ...custom, price: e.target.value })}
                />
              </label>
              <label className="grow">
                Peso (lb)
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={custom.weight}
                  onChange={(e) => setCustom({ ...custom, weight: Math.max(0, +e.target.value) })}
                />
              </label>
            </div>
            <label>
              Notas
              <input value={custom.notes} maxLength={500} onChange={(e) => setCustom({ ...custom, notes: e.target.value })} />
            </label>
            <div className="row">
              {toCp(custom.price) > 0 && (
                <button
                  className="primary"
                  disabled={readOnly || busy || toCp(custom.price) * custom.quantity > wallet}
                  onClick={() => addCustom(true)}
                >
                  Comprar por {formatPrice(toCp(custom.price) * custom.quantity)}
                </button>
              )}
              <button disabled={readOnly || busy} onClick={() => addCustom(false)}>
                Adicionar sem pagar
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function BuyPanel(p: {
  item: CatalogItem;
  gm: boolean;
  readOnly: boolean;
  wallet: number;
  qty: number;
  setQty(n: number): void;
  magicPrice: string;
  setMagicPrice(s: string): void;
  onBuy(item: CatalogItem, free: boolean): void;
}) {
  const { item, gm } = p;
  const magic = isMagicItem(item);
  const locked = magic && !gm;
  const unit = magic && p.magicPrice !== '' ? toCp(p.magicPrice) : itemPrice(item);
  const total = unit * p.qty;
  return (
    <div className="card buy-panel">
      <h3>{item.name}</h3>
      <p className="muted small">
        {[item.type, item.rarity, item.attunement ? 'requer sintonização' : '', item.weight ? `${item.weight} lb` : '', item.notes]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {item.text && <RulesText title="Descrição" text={item.text} />}
      {locked ? (
        <p className="callout">🔒 Item mágico: peça ao mestre da campanha. Só ele pode entregar ou vender este item.</p>
      ) : (
        <>
          <div className="row">
            <label className="grow">
              Qtd.
              <input
                type="number"
                min={1}
                value={p.qty}
                onChange={(e) => p.setQty(Math.max(1, Math.floor(+e.target.value) || 1))}
              />
            </label>
            {magic && (
              <label className="grow">
                PO cada
                <input
                  inputMode="decimal"
                  placeholder={String(itemPrice(item) / 100)}
                  value={p.magicPrice}
                  onChange={(e) => p.setMagicPrice(e.target.value)}
                />
              </label>
            )}
          </div>
          {magic && !item.value && (
            <p className="muted small">Preço sugerido do Livro do Mestre 2024 pela raridade; ajuste se quiser.</p>
          )}
          <div className="row wrap">
            <button className="primary" disabled={p.readOnly || total > p.wallet} onClick={() => p.onBuy(item, false)}>
              {total ? `Comprar por ${formatPrice(total)}` : 'Pegar (sem preço)'}
            </button>
            {gm && (
              <button disabled={p.readOnly} onClick={() => p.onBuy(item, true)}>
                Entregar de graça
              </button>
            )}
          </div>
          {total > p.wallet && <p className="error small">Faltam {formatPrice(total - p.wallet)}.</p>}
        </>
      )}
    </div>
  );
}
