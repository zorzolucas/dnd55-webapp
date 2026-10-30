import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  COIN_LABEL,
  addToInventory,
  catalogKey,
  catalogToNewItem,
  contentVisible,
  editionMode,
  isMagicItem,
  itemPrice,
  purseValue,
  type CatalogItem,
  type CharacterDto,
  type CharacterSheet,
  type ItemProps,
} from '@dnd55/shared';
import { CatalogList, RulesText } from '../components/CatalogList';
import { ItemPropsEditor } from '../components/ItemPropsEditor';
import { SectionHead } from '../components/ui';
import { ApiError, api } from '../lib/api';
import { useCharacterCatalog, useItemCatalog } from '../lib/catalog';
import { useFollowEdition } from '../lib/edition';
import { itemNotes, price as formatPrice, t, term, tk } from '../lib/i18n';

// Mercado da ficha pronta: compra itens do 5etools com as moedas da ficha e
// adiciona itens customizados. Itens mágicos só o mestre da campanha entrega.

type Kind = 'all' | 'mundane' | 'magic';
const KINDS: [Kind, string][] = [
  ['mundane', tk('Comuns')],
  ['magic', tk('Mágicos')],
  ['all', tk('Todos')],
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

  // Itens da edição da ficha.
  const edition = dto?.data.edition ?? '55';
  const mode = editionMode(edition);
  useFollowEdition(dto?.data.edition);
  const [kind, setKind] = useState<Kind>('mundane');
  const [selKey, setSelKey] = useState('');
  const [qty, setQty] = useState(1);
  const [magicPrice, setMagicPrice] = useState('');

  const [custom, setCustom] = useState({ name: '', quantity: 1, price: '', weight: 0, notes: '' });
  const [customProps, setCustomProps] = useState<ItemProps>({});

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
  if (!dto) return <p className="center muted">{t('Carregando…')}</p>;
  const sheet = dto.data;
  const readOnly = dto.access === 'view';
  const wallet = purseValue(sheet.currency);

  // Salva a ficha com a compra; se alguém salvou antes, recarrega e pede para repetir.
  async function commit(next: CharacterSheet | null, label: string) {
    if (!dto) return;
    if (!next) return void setError(t('Dinheiro insuficiente.'));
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
        setError(t('A ficha mudou enquanto você comprava. Confira a bolsa e tente de novo.'));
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
      setNotice(t('Compra desfeita.'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setDto({ ...e.body.current, gm: dto.gm });
      setError(t('Não deu para desfazer: a ficha mudou desde a compra.'));
    } finally {
      setUndo(null);
      setBusy(false);
    }
  }

  function buy(item: CatalogItem, free: boolean) {
    const magic = isMagicItem(item);
    const unit = magic && magicPrice !== '' ? toCp(magicPrice) : itemPrice(item);
    const price = free ? 0 : unit * qty;
    const label = `${qty > 1 ? `${qty}× ` : ''}${term(item.name, 'item')}`;
    commit(
      addToInventory(sheet, catalogToNewItem(item, qty), price, item),
      free
        ? t('{item} entregue de graça.', { item: label })
        : t('Comprou {item} por {price}.', { item: label, price: formatPrice(price) }),
    );
  }

  function addCustom(pay: boolean) {
    const name = custom.name.trim();
    if (!name) return void setError(t('Dê um nome ao item.'));
    const price = pay ? toCp(custom.price) * custom.quantity : 0;
    commit(
      addToInventory(
        sheet,
        { name, quantity: custom.quantity, weight: custom.weight, notes: custom.notes.trim(), gear: customProps },
        price,
      ),
      price
        ? t('Comprou {item} por {price}.', { item: name, price: formatPrice(price) })
        : t('{item} adicionado ao inventário.', { item: name }),
    );
    setCustom({ name: '', quantity: 1, price: '', weight: 0, notes: '' });
    setCustomProps({});
  }

  return (
    <div className="market">
      <div className="toolbar">
        <Link to={`/personagens/${id}`}>{t('‹ Ficha de {name}', { name: sheet.name })}</Link>
        {dto.gm && <span className="tag gold">{t('Você é o mestre: pode entregar itens mágicos')}</span>}
        {dto.gm && <Link to={`/tesouro/gerar?ficha=${id}`}>{t('🎲 Gerar tesouro para esta ficha')}</Link>}
      </div>

      <SectionHead
        icon="🛒"
        title={t('Mercado')}
        hint={t('Compre itens com as moedas da ficha. O troco volta para a bolsa.')}
      >
        <div className="purse">
          {COINS.map((c) => (
            <span key={c} className="coin">
              <b>{sheet.currency[c]}</b> {t(COIN_LABEL[c])}
            </span>
          ))}
          <span className="muted small">
            {t('Total:')} {wallet > 0 ? formatPrice(wallet) : t('0 PO')}
          </span>
        </div>
      </SectionHead>

      {readOnly && <p className="callout">{t('Você só pode visualizar esta ficha.')}</p>}
      {error && <p className="error">{error}</p>}
      {notice && (
        <p className="callout ok">
          {notice}
          {undo && undo.version === dto.version && (
            <button className="link" disabled={busy} onClick={undoLast}>
              {t('Desfazer')}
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
                  {t(label)}
                </button>
              ))}
            </div>
          </div>
          {kind !== 'mundane' && !dto.gm && (
            <p className="callout">
              {t(
                'Itens mágicos só o mestre libera: ele abre o Mercado desta ficha (numa campanha em que ela está) e entrega ou vende o item. Você pode ver os detalhes aqui.',
              )}
            </p>
          )}
          {itemsError ? (
            <p className="muted">{t('O catálogo de itens não está disponível. Use o item customizado ao lado.')}</p>
          ) : !items ? (
            <p className="muted small">{t('Carregando itens…')}</p>
          ) : (
            <CatalogList
              items={list}
              books={books}
              selected={selKey ? [selKey] : []}
              placeholder={t('Buscar por nome, tipo ou livro')}
              search={(i) => `${i.type} ${i.rarity} ${t(i.type)} ${t(i.rarity)}`}
              describe={(i) => {
                const p = itemPrice(i);
                const locked = isMagicItem(i) && !dto.gm;
                return (
                  <>
                    {[t(i.type), t(i.rarity)].filter(Boolean).join(' · ')}
                    <span className={`price ${!locked && p > wallet ? 'short' : ''}`}>
                      {locked ? '🔒 ' : ''}
                      {p ? formatPrice(p) : isMagicItem(i) ? t('preço a combinar') : t('sem preço')}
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
            <h3>{t('Item customizado')}</h3>
            <p className="muted small">
              {t('Algo que não está no catálogo: um presente, um item da sua mesa, um tesouro.')}
            </p>
            <label>
              {t('Nome')}
              <input
                value={custom.name}
                maxLength={80}
                onChange={(e) => setCustom({ ...custom, name: e.target.value })}
              />
            </label>
            <div className="row">
              <label className="grow">
                {t('Qtd.')}
                <input
                  type="number"
                  min={1}
                  value={custom.quantity}
                  onChange={(e) => setCustom({ ...custom, quantity: Math.max(1, Math.floor(+e.target.value) || 1) })}
                />
              </label>
              <label className="grow">
                {t('PO cada')}
                <input
                  inputMode="decimal"
                  placeholder="0"
                  value={custom.price}
                  onChange={(e) => setCustom({ ...custom, price: e.target.value })}
                />
              </label>
              <label className="grow">
                {t('Peso (lb)')}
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
              {t('Notas')}
              <input
                value={custom.notes}
                maxLength={500}
                onChange={(e) => setCustom({ ...custom, notes: e.target.value })}
              />
            </label>
            <details>
              <summary>{t('Dano, CA e bônus (opcional)')}</summary>
              <ItemPropsEditor value={customProps} onChange={setCustomProps} readOnly={readOnly} />
            </details>
            <div className="row">
              {toCp(custom.price) > 0 && (
                <button
                  className="primary"
                  disabled={readOnly || busy || toCp(custom.price) * custom.quantity > wallet}
                  onClick={() => addCustom(true)}
                >
                  {t('Comprar por {price}', { price: formatPrice(toCp(custom.price) * custom.quantity) })}
                </button>
              )}
              <button disabled={readOnly || busy} onClick={() => addCustom(false)}>
                {t('Adicionar sem pagar')}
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
      <h3>{term(item.name, 'item')}</h3>
      <p className="muted small">
        {[
          t(item.type),
          t(item.rarity),
          item.attunement ? t('requer sintonização') : '',
          item.weight ? `${item.weight} lb` : '',
          itemNotes(item.notes),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      {item.text && <RulesText title={t('Descrição')} text={item.text} />}
      {locked ? (
        <p className="callout">
          {t('🔒 Item mágico: peça ao mestre da campanha. Só ele pode entregar ou vender este item.')}
        </p>
      ) : (
        <>
          <div className="row">
            <label className="grow">
              {t('Qtd.')}
              <input
                type="number"
                min={1}
                value={p.qty}
                onChange={(e) => p.setQty(Math.max(1, Math.floor(+e.target.value) || 1))}
              />
            </label>
            {magic && (
              <label className="grow">
                {t('PO cada')}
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
            <p className="muted small">
              {t('Preço sugerido do Livro do Mestre 2024 pela raridade; ajuste se quiser.')}
            </p>
          )}
          <div className="row wrap">
            <button className="primary" disabled={p.readOnly || total > p.wallet} onClick={() => p.onBuy(item, false)}>
              {total ? t('Comprar por {price}', { price: formatPrice(total) }) : t('Pegar (sem preço)')}
            </button>
            {gm && (
              <button disabled={p.readOnly} onClick={() => p.onBuy(item, true)}>
                {t('Entregar de graça')}
              </button>
            )}
          </div>
          {total > p.wallet && (
            <p className="error small">{t('Faltam {price}.', { price: formatPrice(total - p.wallet) })}</p>
          )}
        </>
      )}
    </div>
  );
}
