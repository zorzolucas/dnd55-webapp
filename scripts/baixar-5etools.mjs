// Baixa dados do 5etools para data/5etools (fora do git): bestiários e o que a
// criação de personagem usa (classes, magias, espécies, antecedentes, talentos,
// opções de classe e itens). Uso pessoal, liberado pelo Lucas; para remover,
// basta apagar a pasta.
// Uso: npm run dados:5etools [-- XMM MM]   (sem livros: baixa todos os bestiários)
import { mkdir, writeFile } from 'node:fs/promises';

const BASE = (process.env.FIVETOOLS_URL ?? 'https://raw.githubusercontent.com/5etools-mirror-3/5etools-src/main/data').replace(/\/$/, '');
const OUT = new URL('../data/5etools/', import.meta.url);

const get = async (path) => {
  const res = await fetch(`${BASE}/${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
};

async function save(path) {
  await writeFile(new URL(path, OUT), await get(path));
}

// Pasta com index.json ({ id: arquivo }); só os arquivos baixados entram no índice.
async function folder(dir, wanted = []) {
  await mkdir(new URL(`${dir}/`, OUT), { recursive: true });
  const index = JSON.parse(await get(`${dir}/index.json`));
  const kept = {};
  for (const [id, file] of Object.entries(index).filter(([id]) => !wanted.length || wanted.includes(id))) {
    try {
      await save(`${dir}/${file}`);
      kept[id] = file;
      console.log(`ok  ${dir}/${id}`);
    } catch (e) {
      console.warn(`erro ${dir}/${id}: ${e.message}`);
    }
  }
  await writeFile(new URL(`${dir}/index.json`, OUT), JSON.stringify(kept, null, 1));
  console.log(`${Object.keys(kept).length} arquivos em data/5etools/${dir}`);
}

await mkdir(OUT, { recursive: true });
await folder('bestiary', process.argv.slice(2));
await folder('class');
await folder('spells');
for (const file of [
  'spells/sources.json',
  'races.json',
  'backgrounds.json',
  'feats.json',
  'optionalfeatures.json',
  'items.json',
  'items-base.json',
  'magicvariants.json',
  'books.json',
  'adventures.json',
]) {
  await save(file);
  console.log(`ok  ${file}`);
}
