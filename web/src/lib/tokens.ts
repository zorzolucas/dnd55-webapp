import { makeZip, uniqueFileNames } from '@dnd55/shared';

// Baixar os tokens (retratos) dos monstros, um a um ou vários num .zip. Os do 5etools vêm
// do jsDelivr, que libera CORS; imagens de outros sites podem não deixar o navegador ler
// o arquivo, e aí elas ficam de fora (e são contadas em `failed`).

export interface TokenSource {
  name: string; // vira o nome do arquivo
  image: string;
}

const EXT: Record<string, string> = {
  'image/webp': '.webp',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'image/avif': '.avif',
};

function extension(blob: Blob, url: string): string {
  const fromUrl = url.match(/\.(webp|png|jpe?g|gif|svg|avif)(?:[?#]|$)/i)?.[1];
  return EXT[blob.type] ?? (fromUrl ? `.${fromUrl.toLowerCase()}` : '.png');
}

class MissingImage extends Error {}

async function fetchImage(url: string): Promise<Blob> {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new MissingImage(`HTTP ${res.status}`);
  return res.blob();
}

function save(blob: Blob, fileName: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}

// 'missing': a imagem não existe (o token do livro não bate com o nome, por exemplo).
export async function downloadToken({ name, image }: TokenSource): Promise<'saved' | 'opened' | 'missing'> {
  try {
    const blob = await fetchImage(image);
    save(blob, uniqueFileNames([`${name}${extension(blob, image)}`])[0]);
    return 'saved';
  } catch (e) {
    if (e instanceof MissingImage) return 'missing';
    // Sem CORS não dá para ler a imagem: abre numa aba para salvar por lá.
    window.open(image, '_blank', 'noopener');
    return 'opened';
  }
}

// Baixa em paralelo (poucos de cada vez) e entrega um .zip. Imagens repetidas (mesma URL)
// entram uma vez só.
export async function downloadTokensZip(
  items: TokenSource[],
  zipName: string,
  onProgress?: (done: number, total: number) => void,
): Promise<{ saved: number; failed: string[] }> {
  const unique = [...new Map(items.filter((i) => i.image).map((i) => [i.image, i])).values()];
  const results: ({ name: string; blob: Blob } | null)[] = new Array(unique.length).fill(null);
  const failed: string[] = [];
  let next = 0;
  let done = 0;
  onProgress?.(0, unique.length);
  const worker = async () => {
    while (next < unique.length) {
      const i = next++;
      try {
        const blob = await fetchImage(unique[i].image);
        results[i] = { name: `${unique[i].name}${extension(blob, unique[i].image)}`, blob };
      } catch {
        failed.push(unique[i].name);
      }
      onProgress?.(++done, unique.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, unique.length) }, worker));

  const ok = results.filter((r) => r !== null);
  if (ok.length) {
    const names = uniqueFileNames(ok.map((r) => r.name));
    const entries = await Promise.all(ok.map(async (r, i) => ({ name: names[i], data: new Uint8Array(await r.blob.arrayBuffer()) })));
    save(new Blob([makeZip(entries)], { type: 'application/zip' }), uniqueFileNames([`${zipName}.zip`])[0]);
  }
  return { saved: ok.length, failed };
}
