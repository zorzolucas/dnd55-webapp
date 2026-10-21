# Taverna 5.5e

Webapp para mestres e jogadores de D&D 5.5e (regras 2024) criarem e compartilharem
fichas de personagem. Fichas de monstros e controle de iniciativa/combate vêm a seguir.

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

O build (`npm run vercel-build`) gera `.vercel/output` com o front estático e a API
empacotada numa única função Node.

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
- Campanhas com código de convite; mestre edita as fichas da campanha, jogadores veem.
- Link público só leitura, revogável.

Detalhes em [docs/arquitetura.md](docs/arquitetura.md) e
[docs/criacao-de-ficha.md](docs/criacao-de-ficha.md).
