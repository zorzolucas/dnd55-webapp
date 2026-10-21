// Baixa os bestiários do 5etools para data/5etools/bestiary (fora do git).
// Uso pessoal, liberado pelo Lucas; para remover, basta apagar a pasta.
// Uso: npm run dados:5etools [-- XMM MM]   (sem livros: baixa todos)
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = (process.env.FIVETOOLS_URL ?? 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main/data').replace(/\/$/, '');
const OUT = new URL('../data/5etools/bestiary/', import.meta.url);

const get = async (path) => {
  const res = await fetch(`${BASE}/bestiary/${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
};

await mkdir(OUT, { recursive: true });
const index = JSON.parse(await get('index.json'));
const wanted = process.argv.slice(2);
const entries = Object.entries(index).filter(([id]) => !wanted.length || wanted.includes(id));
const kept = {};
for (const [id, file] of entries) {
  try {
    await writeFile(new URL(file, OUT), await get(file));
    kept[id] = file;
    console.log(`ok  ${id}`);
  } catch (e) {
    console.warn(`erro ${id}: ${e.message}`);
  }
}
await writeFile(new URL('index.json', OUT), JSON.stringify(kept, null, 1));
console.log(`${Object.keys(kept).length} livros em data/5etools/bestiary`);
