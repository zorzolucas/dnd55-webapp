import { useEffect, useState } from 'react';
import { paragraphKeys, translateDescription, type DescriptionsPt } from '@dnd55/shared';
import { api } from './api';
import { useLocale } from './i18n';

// Descrições do 5etools em português (veja shared/src/descriptionPt.ts). Em PT, cada texto
// mostrado pede ao servidor os parágrafos que ainda não conhece; os pedidos do mesmo
// momento vão juntos. Sem tradução (ou em EN), o texto fica como está.

const known = new Map<string, string | null>(); // null: o servidor não tem tradução
const pending = new Set<string>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;
const BATCH = 2000;

async function flush() {
  timer = null;
  const keys = [...pending];
  pending.clear();
  for (let i = 0; i < keys.length; i += BATCH) {
    const part = keys.slice(i, i + BATCH);
    const got = await api<DescriptionsPt>('POST', '/catalog/descriptions-pt', { keys: part }).catch(() => ({}) as DescriptionsPt);
    for (const k of part) known.set(k, got[k] ?? null);
  }
  listeners.forEach((l) => l());
}

function request(keys: string[]): boolean {
  let missing = false;
  for (const k of keys)
    if (!known.has(k)) {
      missing = true;
      pending.add(k);
    }
  if (missing && !timer) timer = setTimeout(flush, 0);
  return missing;
}

const lookup = (k: string) => known.get(k) ?? undefined;

// Texto no idioma da tela: em PT, com os parágrafos traduzidos que existirem.
export function useDescription(text: string | undefined | null): string {
  const { locale } = useLocale();
  const [, setVersion] = useState(0);
  const pt = locale === 'pt' && !!text;
  useEffect(() => {
    if (!pt || !request(paragraphKeys(text))) return;
    const update = () => setVersion((v) => v + 1);
    listeners.add(update);
    return () => void listeners.delete(update);
  }, [pt, text]);
  if (!text) return '';
  return pt ? translateDescription(text, lookup) : text;
}

export function Description({ text }: { text: string | undefined | null }) {
  return <>{useDescription(text)}</>;
}
