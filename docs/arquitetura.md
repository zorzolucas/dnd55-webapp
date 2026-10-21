# Arquitetura

## Visão geral

Monorepo com npm workspaces, tudo em TypeScript:

```
shared/   regras 5.5e, schema da ficha (zod) e contratos da API, usados por web e server
server/   API Express 5 + SQLite embutido do Node (node:sqlite)
web/      React 19 + Vite + React Router
docs/     fluxo de criação de ficha e esta arquitetura
```

O pacote `shared` é a peça central: a mesma validação (`characterSheetSchema`) roda
no navegador e no servidor, e os valores derivados (modificadores, proficiência,
salvaguardas, perícias, CD de magia, PV sugerido, penalidades de exaustão 2024) são
calculados por `deriveStats` em vez de armazenados. Assim a ficha nunca fica
inconsistente e a mesma lógica vai servir para monstros e combate.

## Modelo de dados

Documentos de jogo ficam em colunas JSON versionadas (`schemaVersion`); relações e
permissões ficam em tabelas normais.

| Tabela | Para quê |
|---|---|
| `users` | conta (e-mail, nome, hash scrypt da senha) |
| `sessions` | tokens de login (só o hash SHA-256 é guardado) |
| `campaigns` | mesa de jogo, com código de convite |
| `campaign_members` | quem está na campanha e com qual papel (`gm` ou `player`) |
| `characters` | ficha: dono, documento JSON, `version`, token de link público |
| `campaign_characters` | em quais campanhas cada ficha aparece |

### Permissões

- Dono: edita, exclui, compartilha.
- Mestre de uma campanha onde a ficha está: edita (PV, condições etc.).
- Outros membros da campanha: só leitura.
- Link público (`/s/:token`): só leitura, sem login, revogável.

### Concorrência

Cada `PUT` envia a `version` que o cliente tem. Se alguém salvou antes, a API
responde 409 com a versão atual e a tela pergunta se descarta ou mantém as
alterações. Sem alterações locais, a ficha aberta busca atualizações a cada 10 s.

## Próximas etapas (já previstas no modelo)

- `monsters`: dono, campanha opcional, documento JSON (statblock 5.5e) e origem
  (`custom` ou `import`). A importação converte formatos externos para o mesmo
  schema, reaproveitando `abilityModifier` e afins de `shared`.
- `encounters` (campanha, rodada, turno atual) e `combatants` (referência a
  personagem ou monstro, iniciativa, PV de combate, condições). PV de
  personagens continuam na ficha, para que dano no combate apareça na ficha.
- Tempo real (WebSocket/SSE) para iniciativa, substituindo o polling da ficha.
- Trocar SQLite por Postgres quando houver deploy com vários usuários: só
  `server/src/db.ts` e as queries mudam.

## Dados de regras

Nomes e números vêm das regras 2024 (SRD 5.2, CC-BY-4.0). Textos descritivos de
classes, talentos e magias não são copiados; o jogador escreve os seus.

## Referências

- 5etools (https://5e.tools), sugerido pelo Lucas: consulta de regras e inspiração
  para o formato de importação de monstros (JSON de statblock). O Lucas liberou
  usar os dados no app (uso pessoal, sem distribuição). Eles ficam separados do
  SRD: baixados por script para `data/5etools/` (fora do git) e carregados como
  uma fonte opcional, para poder remover a qualquer momento.
