# Taverna 5.5e

Webapp para mestres e jogadores de D&D 5.5e (regras 2024) criarem e compartilharem
fichas de personagem e de monstros. Controle de iniciativa/combate vem a seguir.

## Rodando

Requer Node 22.13 ou mais novo.

```bash
npm install
npm run dev        # API em :3001 e front em http://localhost:5173
npm test           # testes de regras e da API
npm run typecheck
```

Banco: sem `DATABASE_URL` usa SQLite local (`DB_FILE`, padrão `dnd55.db`); com
`DATABASE_URL` usa Postgres. Testes contra Postgres: `TEST_DATABASE_URL=postgres://… npm test`.

Produção própria: `npm run build && npm start` (o server entrega o front em :3001).

## Deploy na Vercel

1. Importe o repositório em https://vercel.com/new (as configurações vêm do `vercel.json`).
2. Em Storage, adicione um banco Neon (Postgres) ao projeto; ele cria `DATABASE_URL`.
3. Faça redeploy. As tabelas são criadas sozinhas na primeira requisição.
4. Para a recuperação de senha mandar e-mail, crie uma conta no [Resend](https://resend.com),
   verifique um domínio e adicione as variáveis `RESEND_API_KEY` e `EMAIL_FROM`
   (ex.: `Taverna 5.5e <nao-responda@seudominio.com>`). O link do e-mail usa o domínio de
   produção da Vercel; para outro endereço, defina `APP_URL`. Sem `RESEND_API_KEY`, o link
   só aparece no log do servidor.
5. Para o botão **Escrever com IA** do diário da campanha, adicione `ANTHROPIC_API_KEY`
   (chave da API da Anthropic, em https://platform.claude.com). Opcionais: `AI_MODEL`
   (padrão `claude-opus-5-5`) e `AI_MONTHLY_LIMIT_USD` (teto por campanha no mês, padrão 2).
   Sem a chave, o botão não aparece. Vale pôr também um limite de gasto no Console.

O `vercel.json` usa Vercel Services: um projeto, um domínio, dois serviços.

| Serviço | Pasta | Público em | O que é |
|---|---|---|---|
| `server` | `server/` | `/api/*` | API Express (`src/vercel.ts`), recebe o caminho com `/api` |
| `web` | `web/` | todo o resto | front Vite estático, com fallback para `index.html` (rotas do React Router) |

Não há bindings: só o navegador chama a API, pelo mesmo domínio (`/api`).
Para testar o build localmente: `vercel build`; para rodar os dois serviços juntos: `vercel dev`.

## O que já funciona

- Cadastro e login.
- Assistente de criação seguindo o PHB 2024: Standard Array, compra de pontos (27)
  ou 4d6, bônus de antecedente (+2/+1 ou +1/+1/+1, teto 20), perícias, idiomas,
  treinamento em armaduras, talento de origem, PV e CA sugeridos.
- Ficha editável com salvamento automático: atributos, salvaguardas, perícias
  (proficiência e especialização), PV com dano/cura e temporários, dados de vida,
  testes contra a morte, condições, exaustão 2024, inspiração heroica,
  multiclasse, ataques (com maestria), conjuração (espaços e magias), inventário,
  moedas, traços e história.
- Rolagens na ficha com os dados 3D: testes, salvaguardas, perícias, iniciativa, ataques e
  dano (com crítico e Versátil), com seletor de vantagem/desvantagem para a próxima rolagem.
- Equipar armas, armaduras e escudos: a CA passa a ser calculada pelo equipamento (leve, média,
  pesada, escudo, Defesa sem Armadura, estilo Defesa); sem treinamento, desvantagem em testes,
  salvaguardas e ataques de FOR/DES e sem conjuração (5.5: escudo sem treinamento só perde a CA;
  2014: dá desvantagem); desvantagem em Furtividade e −10 pés sem a FOR da armadura pesada.
- Itens mágicos equipados (e sintonizados, se pedirem) entram nas contas: armas +N, armaduras
  e escudos +N, anéis, mantos, braceletes, pedras Ioun, amuletos, cinturões e focos de magia
  (CA, salvaguardas, testes, atributos, bônus de proficiência, ataque e CD de magia, dano).
- Magias: truques e magias preparadas com ataque, CD de salvaguarda, dano ou cura, inclusive
  valores fixos (truques pelo nível, círculos maiores somam dados).
- Campanhas com código de convite; mestre vê e edita as fichas da campanha; cada jogador só vê a própria.
- Link público só leitura, revogável.
- Bestiário do mestre: monstros no formato do statblock 2024, com editor, prévia ao vivo
  e rolagem de ataques, dano, salvaguardas e PV. Monstros podem ficar numa campanha
  (só os mestres veem).
- Importação de monstros do 5etools: colar o JSON ou enviar arquivos; com
  `npm run dados:5etools` (ou `FIVETOOLS_URL` no servidor) aparece também o catálogo completo:
  todos os monstros do 5etools sem importar nada, em seções (tipo, faixa de ND, livro) com
  filtros de edição (5.5 e compatíveis x demais), ND, tipo, tamanho, ambiente e livro, e
  adição ao bestiário com um clique ou em lote.
- Criação de personagem com o catálogo do 5etools (mesma configuração): classes e
  subclasses de todos os livros (Tasha, Xanathar, Eberron…), espécies, antecedentes,
  talentos, Estilos de Luta, Invocações, magias por lista de classe e equipamento
  inicial, com o texto das regras indo para a ficha. Só material 5.5 por padrão; o
  modo "Compatível com pré-5.5" inclui livros antigos adaptados às regras 5.5. Sem o
  catálogo, o assistente usa as listas do SRD.
- Monstros pré-5.5 podem ser ajustados na importação (ND 5 a 16 ficam mais fortes).
- Interface em português ou inglês (seletor PT/EN no topo, salvo no navegador). Nomes de
  classes, magias, itens, monstros, condições etc. seguem a tradução oficial brasileira
  (Galápagos) e, onde ela não existe, uma tradução própria; só nomes próprios ficam no
  original. No bestiário, as frases-padrão dos statblocks (ataque, dano, salvaguardas,
  conjuração) também saem em português. Descrições longas (prosa do 5etools e o que o
  jogador escreve) ficam no idioma em que estão. `npm run traducoes` lista o que ainda
  falta traduzir.

Resumo para jogadores e mestres em [docs/funcionalidades.md](docs/funcionalidades.md).
Detalhes técnicos em [docs/arquitetura.md](docs/arquitetura.md) e
[docs/criacao-de-ficha.md](docs/criacao-de-ficha.md). O histórico de mudanças está em
[CHANGELOG.md](CHANGELOG.md).
