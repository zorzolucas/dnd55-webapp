// Descrições traduzidas (magias, talentos, características, traços). O texto do 5etools
// fica em inglês no catálogo e na ficha; a tradução é feita por parágrafo, fora do git,
// pelo script `npm run traducoes:descricoes`, e guardada como { chave do parágrafo: texto
// em português }. Na tela, cada parágrafo com tradução é trocado e o resto fica como está,
// então textos montados de pedaços (magia com cabeçalho, característica editada pelo
// jogador) também funcionam.

export type DescriptionsPt = Record<string, string>;

export const splitParagraphs = (text: string) => text.split(/\n{2,}/);

const normalize = (p: string) => p.replace(/\s+/g, ' ').trim();

// cyrb53: hash de 53 bits, igual no navegador e no Node.
function cyrb53(s: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// Chave de um parágrafo; parágrafo vazio ou sem letras (tabela de números, "—") não tem.
export function paragraphKey(p: string): string | undefined {
  const n = normalize(p);
  return /[a-z]{2}/i.test(n) ? cyrb53(n) : undefined;
}

export function paragraphKeys(text: string): string[] {
  return splitParagraphs(text)
    .map(paragraphKey)
    .filter((k): k is string => !!k);
}

// Texto com os parágrafos traduzidos que existirem em `pt`.
export function translateDescription(text: string, pt: (key: string) => string | undefined): string {
  return splitParagraphs(text)
    .map((p) => {
      const k = paragraphKey(p);
      return (k && pt(k)) || p;
    })
    .join('\n\n');
}
