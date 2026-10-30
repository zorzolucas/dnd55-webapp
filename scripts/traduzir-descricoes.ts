// Traduz para o português as descrições do 5etools (magias, talentos, opções de classe,
// características de classe e subclasse, traços de espécie e de antecedente), parágrafo
// por parágrafo, com o Claude. O resultado fica em data/traducoes/descricoes-pt.json, fora
// do git como o próprio 5etools, e o servidor o entrega à ficha (shared/src/descriptionPt.ts).
//
// Uso: ANTHROPIC_API_KEY=... npm run traducoes:descricoes [-- opções]
//   --estimar          só conta o que falta traduzir, sem chamar a API
//   --limite N         traduz no máximo N textos nesta rodada (para testar)
//   --so magias,...    só estas categorias: magias, talentos, opcoes, caracteristicas, especies, antecedentes
//   --refazer          traduz de novo o que já está no arquivo
// Pode ser interrompido e rodado de novo: o que já foi traduzido fica salvo e é pulado.
// TRADUCAO_MODELO troca o modelo (padrão claude-opus-5-5).
import { mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { buildCharacterCatalog, buildSpellCatalog } from '../shared/src/catalog5etools';
import { paragraphKey, splitParagraphs, type DescriptionsPt } from '../shared/src/descriptionPt';
import { termPt, type TermKind } from '../shared/src/glossary';

const D = 'data/5etools/';
const OUT_DIR = 'data/traducoes';
const OUT = `${OUT_DIR}/descricoes-pt.json`;
const MODEL = process.env.TRADUCAO_MODELO ?? 'claude-opus-5-5';
const BATCH_CHARS = 10000; // texto em inglês por pedido
const CONCURRENCY = 4;

const args = process.argv.slice(2);
const flag = (f: string) => args.includes(f);
const value = (f: string) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const limit = Number(value('--limite')) || Infinity;
const only = value('--so')?.split(',');

// ---- Textos do catálogo ----

const json = (p: string) => JSON.parse(readFileSync(D + p, 'utf8'));
const folder = (dir: string) => Object.values<string>(json(`${dir}/index.json`)).map((f) => json(`${dir}/${f}`));
const meta = { books: json('books.json'), adventures: json('adventures.json') };

const { catalog, details } = buildCharacterCatalog({
  classFiles: folder('class'),
  races: json('races.json'),
  backgrounds: json('backgrounds.json'),
  feats: json('feats.json'),
  optionalFeatures: json('optionalfeatures.json'),
  items: json('items.json'),
  itemsBase: json('items-base.json'),
  ...meta,
});
const spells = buildSpellCatalog({ spellFiles: folder('spells'), sources: json('spells/sources.json'), ...meta });

interface Source {
  category: string;
  kind: TermKind;
  name: string;
  text: string;
}
const sources: Source[] = [];
const add = (category: string, kind: TermKind, name: string, text: string) => {
  if (text?.trim() && (!only || only.includes(category))) sources.push({ category, kind, name, text });
};
for (const s of spells) add('magias', 'spell', s.name, s.text);
for (const f of catalog.feats) add('talentos', 'feature', f.name, f.text);
for (const o of catalog.optionalFeatures) add('opcoes', 'feature', o.name, o.text);
for (const d of details.values()) {
  for (const f of d.features) add('caracteristicas', 'feature', f.name, f.text);
  for (const s of Object.values(d.subclasses)) for (const f of s.features) add('caracteristicas', 'feature', f.name, f.text);
}
for (const s of catalog.species) for (const tr of s.traits) add('especies', 'feature', tr.name, tr.text);
for (const b of catalog.backgrounds) for (const tr of b.traits) add('antecedentes', 'feature', tr.name, tr.text);

// ---- Glossário: nomes do catálogo que têm tradução ----

const names = new Map<string, string>();
const term = (name: string, kind?: TermKind) => {
  const pt = termPt(name, kind);
  if (pt !== name && name.length > 2) names.set(name, pt);
};
for (const s of spells) term(s.name, 'spell');
for (const s of sources) term(s.name, s.kind);
for (const c of catalog.classes) {
  term(c.name);
  c.subclasses.forEach((s) => term(s.name, 'feature'));
}
catalog.species.forEach((s) => term(s.name, 'feature'));
catalog.backgrounds.forEach((b) => term(b.name, 'feature'));
for (const i of json('items-base.json').baseitem ?? []) term(i.name, 'item');
// Atributos, perícias, condições e tipos de dano (vocabulário do app em glossary.ts).
for (const n of [
  'Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma',
  'Acrobatics', 'Animal Handling', 'Arcana', 'Athletics', 'Deception', 'History', 'Insight', 'Intimidation',
  'Investigation', 'Medicine', 'Nature', 'Perception', 'Performance', 'Persuasion', 'Religion',
  'Sleight of Hand', 'Stealth', 'Survival',
  'Blinded', 'Charmed', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible',
  'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious',
  'Acid', 'Bludgeoning', 'Cold', 'Fire', 'Force', 'Lightning', 'Necrotic', 'Piercing', 'Poison', 'Psychic',
  'Radiant', 'Slashing', 'Thunder',
])
  term(n);
const nameList = [...names].filter(([en]) => /^[A-Z]/.test(en)).sort((a, b) => b[0].length - a[0].length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function glossaryFor(text: string): string {
  const lower = text.toLowerCase();
  return nameList
    .filter(([en]) => lower.includes(en.toLowerCase()) && new RegExp(`\\b${escape(en)}\\b`, 'i').test(text))
    .slice(0, 150)
    .map(([en, pt]) => `${en} = ${pt}`)
    .join('\n');
}

// ---- O que falta ----

let done: DescriptionsPt = {};
try {
  done = JSON.parse(readFileSync(OUT, 'utf8'));
} catch {
  // primeira rodada
}

interface Job {
  name: string;
  paragraphs: string[];
}
const seen = new Set<string>();
const jobs: Job[] = [];
for (const s of sources) {
  const paragraphs = splitParagraphs(s.text);
  const keys = paragraphs.map(paragraphKey).filter((k): k is string => !!k);
  if (keys.every((k) => seen.has(k) || (!flag('--refazer') && done[k]))) continue;
  keys.forEach((k) => seen.add(k));
  jobs.push({ name: s.name, paragraphs });
  if (jobs.length >= limit) break;
}

const chars = jobs.reduce((n, j) => n + j.paragraphs.join('\n\n').length, 0);
const byCategory = new Map<string, number>();
for (const s of sources) byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + 1);
console.log([...byCategory].map(([c, n]) => `${c}: ${n}`).join(', '));
console.log(`${jobs.length} textos a traduzir, ${Math.round(chars / 1000)} mil caracteres; ${Object.keys(done).length} parágrafos já traduzidos.`);
if (flag('--estimar') || !jobs.length) process.exit(0);

// ---- Tradução ----

const SYSTEM = `Você traduz textos de regras de Dungeons & Dragons (edições 2014 e 2024) do inglês para o português do Brasil, no estilo dos livros oficiais da Galápagos: claro, direto, na segunda pessoa ("você").

Regras:
- Traduza cada parágrafo separadamente e devolva exatamente um parágrafo traduzido para cada parágrafo recebido, na mesma ordem.
- Mantenha a formatação de cada parágrafo: quebras de linha, marcadores "• ", colunas de tabela separadas por " | ", números, dados (1d8, 2d6 + 3) e sinais (+2, –1).
- Use os nomes do glossário de cada pedido sempre que o termo em inglês aparecer (magias, talentos, características, itens, condições). Nomes próprios sem tradução (Tasha, Mordenkainen, Strahd) ficam no original.
- Distâncias em pés ("30 feet" → "9 metros" NÃO; use "30 pés"), milhas em milhas, libras em libras.
- Termos de regras: saving throw = salvaguarda; ability check = teste de atributo; attack roll = jogada de ataque; D20 Test = Teste de D20; Advantage/Disadvantage = Vantagem/Desvantagem; Proficiency Bonus = Bônus de Proficiência; Hit Points = Pontos de Vida; Temporary Hit Points = Pontos de Vida Temporários; Hit Point Dice/Hit Dice = Dados de Pontos de Vida; Armor Class (AC) = Classe de Armadura (CA); DC = CD; Short Rest/Long Rest = Descanso Curto/Descanso Longo; Bonus Action = Ação Bônus; Reaction = Reação; action = ação; Magic action = ação Magia; Attack action = ação Atacar; Dash = Disparada; Disengage = Desengajar; Dodge = Esquivar; Help = Ajudar; Hide = Esconder; Influence = Influenciar; Ready = Preparar; Search = Buscar; Study = Estudar; Utilize = Usar; Opportunity Attack = Ataque de Oportunidade; Unarmed Strike = Ataque Desarmado; Critical Hit = Acerto Crítico; spell slot = espaço de magia; cantrip = truque; level 3 spell / 3rd-level spell = magia de 3º círculo; spellcasting ability = atributo de conjuração; Concentration = Concentração; Ritual = Ritual; Attunement = Sintonização; Heroic Inspiration = Inspiração Heroica; Death Saving Throw = teste contra a morte; Difficult Terrain = Terreno Difícil; Exhaustion = Exaustão; Half Cover/Three-Quarters Cover/Total Cover = Meia Cobertura/Cobertura de Três Quartos/Cobertura Total; Darkvision = Visão no Escuro; Blindsight = Percepção às Cegas; Truesight = Visão Verdadeira; Tremorsense = Sentido Sísmico; Emanation/Sphere/Cone/Cube/Cylinder/Line = Emanação/Esfera/Cone/Cubo/Cilindro/Linha; Resistance/Vulnerability/Immunity = Resistência/Vulnerabilidade/Imunidade; Weapon Mastery = Maestria em Armas.
- Atributos, perícias, condições e tipos de dano com o nome oficial (Força, Furtividade, Amedrontado, dano de Fogo), com inicial maiúscula como no original.
- Não acrescente notas, comentários nem texto que não esteja no original.`;

const Output = z.object({
  textos: z.array(z.object({ id: z.number(), paragrafos: z.array(z.string()) })),
});

const client = new Anthropic();

function batches(): Job[][] {
  const out: Job[][] = [];
  let cur: Job[] = [];
  let size = 0;
  for (const j of jobs) {
    const n = j.paragraphs.join('\n\n').length;
    if (cur.length && size + n > BATCH_CHARS) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(j);
    size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

function save() {
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(`${OUT}.tmp`, JSON.stringify(done));
  renameSync(`${OUT}.tmp`, OUT);
}

let translated = 0;
let failed = 0;
let tokensIn = 0;
let tokensOut = 0;

async function translate(batch: Job[]) {
  const input = batch.map((j, id) => ({ id, nome: j.name, paragrafos: j.paragraphs }));
  const glossary = glossaryFor(batch.map((j) => j.paragraphs.join('\n')).join('\n'));
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 32000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: betaZodOutputFormat(Output) },
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: `Glossário deste pedido (inglês = português):\n${glossary || '(nenhum termo)'}\n\nTraduza os parágrafos de cada texto abaixo e devolva cada texto com o mesmo id e o mesmo número de parágrafos.\n\n${JSON.stringify(input)}`,
      },
    ],
  });
  tokensIn += res.usage.input_tokens;
  tokensOut += res.usage.output_tokens;
  if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens' || !res.parsed_output) {
    failed += batch.length;
    console.warn(`pulado (${res.stop_reason}): ${batch.map((j) => j.name).join(', ')}`);
    return;
  }
  for (const out of res.parsed_output.textos) {
    const job = batch[out.id];
    // Só aceita o texto se veio um parágrafo para cada parágrafo do original.
    if (!job || out.paragrafos.length !== job.paragraphs.length) {
      if (job) console.warn(`parágrafos não batem, fica para a próxima rodada: ${job.name}`);
      continue;
    }
    job.paragraphs.forEach((p, i) => {
      const k = paragraphKey(p);
      if (k && out.paragrafos[i].trim()) done[k] = out.paragrafos[i].trim();
    });
    translated++;
  }
}

const queue = batches();
const total = queue.length;
let next = 0;
async function worker() {
  while (next < queue.length) {
    const i = next++;
    try {
      await translate(queue[i]);
    } catch (e) {
      failed += queue[i].length;
      console.warn(`erro no pedido ${i + 1}: ${e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e}`);
      if (e instanceof Anthropic.AuthenticationError) process.exit(1);
    }
    save();
    console.log(`${i + 1}/${total} pedidos · ${translated} textos traduzidos · ${tokensIn} tokens de entrada, ${tokensOut} de saída`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log(`Pronto: ${translated} textos traduzidos, ${failed} ficaram para a próxima rodada. Arquivo: ${OUT}`);
