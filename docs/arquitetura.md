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

## Edições: 5.5 (2024) e 5e (2014)

O app tem duas edições no mesmo deploy e no mesmo banco. Cada campanha é de uma edição
(coluna `campaigns.edition`, escolhida ao criar) e fichas e monstros guardam a sua no
documento (`edition`, padrão `55` para o que já existia). Uma ficha ou monstro só entra em
campanha da mesma edição, e um combate só aceita monstros da edição da campanha. A edição
não muda depois de criada (o servidor ignora a troca no `PUT`).

- 5.5: PHB/DMG/MM 2024, Ravenloft: The Horrors Within, Forgotten Realms (Heroes of
  Faerûn…), Eberron: Forge of the Artificer, Arcana Unleashed e o que vier depois de
  2024-09-01 (`isPre55`).
- 5e 2014: todo o resto, juntos. Entradas que ganharam versão pré-5.5 mais nova
  (`supersededLegacy`, ex.: Aasimar VGM → MPMM) somem; as que só ganharam versão 5.5
  (Elf PHB → XPHB) ficam.
- No navegador, `web/src/lib/edition.tsx` guarda a edição em uso (seletor no topo, salvo no
  navegador). Tela inicial, bestiário, catálogo de monstros e gerador mostram só a edição em
  uso; abrir uma campanha, ficha, monstro ou combate troca para a edição dele. A 2014 tem
  acento carmesim (`:root[data-edition='2014']`).
- Criação de ficha 5e 2014 (mesmo assistente, `is2014` em `CreateCharacterPage`):
  - aumentos de atributo da raça (`CatalogSpecies.abilities`, `raceBonusSlots`/`raceBonus`):
    fixos, à escolha e alternativas (MPMM/VRGR: +2/+1 ou +1/+1/+1); raça e sub-raça somam
    (Anão +2 CON, da Colina +1 SAB); a sub-raça sem nome do 5etools é a versão padrão
    (Humano +1 em tudo); raça que exige sub-raça (`requiresSubrace`) só aparece pelas
    sub-raças. Opção "Origem customizada" do Tasha: os mesmos valores em quaisquer atributos;
  - antecedente sem aumento de atributo nem talento de origem; idiomas vêm da raça e do
    antecedente; Humano Variante escolhe um talento qualquer;
  - subclasse no nível de cada classe (Clérigo 1, Mago 2…) e Aumento de Atributo como
    opção "Ability Score Improvement" (PHB, criada no catálogo) do "Aumento de Atributo ou
    talento"; sem maestria em armas;
  - Clérigo, Druida, Paladino e Artífice 2014 preparam nível ÷ n + modificador
    (`preparedDivisor`); magias de raça e talento usam a versão 2014;
  - na ficha: exaustão 2014 (efeitos por nível, deslocamento pela metade no 2 e zero no 5,
    sem −2 no d20), "Raça" e "Inspiração", sem coluna de maestria.

## Idioma: português e inglês

O seletor PT/EN do topo (`web/src/lib/i18n.tsx`, salvo no navegador em `dnd55.locale`) troca
a interface e os nomes de jogo na hora de mostrar; nada do que está gravado muda.

- Interface: o texto em português é a própria chave (`t('Bestiário')`, com `{nome}` para
  valores); `web/src/i18n/en.ts` tem a versão em inglês. Constantes de módulo usam `tk()` e
  passam por `t()` ao aparecer. `en.test.ts` confere que toda chave tem tradução com os
  mesmos `{placeholders}`, inclusive as constantes de `shared` (condições, tipos de criatura,
  dificuldades, mensagens do servidor).
- Nomes de jogo: `term(nome, tipo)` usa o glossário de `shared/src/glossary.ts`. Em PT, o
  nome em inglês do 5etools vira o oficial brasileiro (Fireball → Bola de Fogo); em EN, um
  nome que o app gravou em português volta ao original (Guerreiro → Fighter). Sem entrada no
  glossário, fica como está (nomes próprios: Strahd, Tasha, Mordenkainen). Também entende
  "Goblin 2", "+1", parênteses e "Classe: Nome". `terms()` faz o mesmo em listas
  ("Fogo, Veneno; Envenenado") e `spellMeta()`/`itemNotes()` traduzem os campos de magia e
  item que o catálogo grava em português.
- Glossário: termos do app (vocabulário Galápagos), o módulo PT-BR do Foundry VTT
  (`shared/src/glossary/foundry-pt.ts`, só nomes, licença MIT, que segue os livros da
  Galápagos) e traduções próprias para o que não tem edição brasileira, nessa ordem de
  prioridade. As próprias ficam em `shared/src/glossary/proprias-*.ts` (magias, itens,
  personagem, monstros, statblock), uma por linha no formato `Inglês = Português`; uma
  linha sem `=` marca um nome próprio, que fica no original de propósito.
- Qualificadores de nomes de statblock ("(Recharge 5–6)", "(3/Day)", "(Costs 2 Actions)",
  "(Wolf Form Only)") são traduzidos por padrão em `glossary.ts`, então só o nome-base
  precisa de entrada.
- `npm run traducoes` (`scripts/traducoes-faltando.ts`) lista, por categoria, os nomes do
  catálogo do 5etools (`data/5etools`) que ainda saem em inglês, em
  `data/traducoes-faltando/*.txt`. Rode depois de atualizar o catálogo.
- Texto dos statblocks: `statblockTextPt()` (`shared/src/statblockText.ts`) traduz frase a
  frase as fórmulas do 5etools (ataque, acerto, dano, salvaguardas, conjuração, listas de
  magias). Uma frase só é trocada se não sobrar nenhuma palavra em inglês; a prosa própria
  de cada monstro fica no original.
- Não são traduzidos: descrições longas (texto do 5etools e o que o jogador escreve) e o
  registro do combate fica gravado em português, traduzido na tela por padrão de frase.

## Modelo de dados

Documentos de jogo ficam em colunas JSON versionadas (`schemaVersion`); relações e
permissões ficam em tabelas normais.

| Tabela | Para quê |
|---|---|
| `users` | conta (e-mail, nome, hash scrypt da senha) |
| `sessions` | tokens de login (só o hash SHA-256 é guardado) |
| `campaigns` | mesa de jogo, com código de convite e edição (`55` ou `2014`) |
| `campaign_members` | quem está na campanha e com qual papel (`gm` ou `player`) |
| `characters` | ficha: dono, documento JSON, `version`, token de link público |
| `campaign_characters` | em quais campanhas cada ficha aparece |
| `monsters` | statblock 5.5e: dono, campanha opcional, origem (`custom` ou `import`), documento JSON, `version` |
| `encounters` | combate de uma campanha: nome, `status`, documento JSON (rodada, turno, combatentes, registro), `version` |
| `campaign_rolls` | histórico de rolagens da mesa |
| `campaign_sessions` | diário: uma sessão jogada, com notas do mestre, recap, resumo automático (JSON) e `published` |
| `wiki_pages` | wiki da campanha: `slug` único por campanha, tipo, texto, segredo do mestre, `gm_only` |
| `maps` | mapa gerado: dono, campanha opcional, nome, documento JSON (tipo, semente, opções, notas), `version` |
| `ai_usage` | cada chamada à IA: tokens e custo, para o limite mensal por campanha |
| `campaign_rolls` | histórico de rolagens da mesa: quem rolou, `gm_only` e a rolagem em JSON (últimas 200 por campanha) |

### Permissões

- Dono: edita, exclui, compartilha.
- Mestre de uma campanha onde a ficha está: edita (PV, condições etc.).
- Outros jogadores da campanha: não veem a ficha. Na lista da campanha só aparecem as
  próprias fichas; no combate veem o nome, a saúde (sem números) e as condições dos aliados.
- Link público (`/s/:token`): só leitura, sem login, revogável.

### Monstros

- Schema em `shared/src/monster.ts` (`monsterSchema`); valores derivados (proficiência e
  XP pelo ND, salvaguardas, iniciativa, percepção passiva) em `deriveMonster`, que a
  iniciativa/combate vai reaproveitar.
- Dono edita tudo; se o monstro estiver numa campanha, os mestres dela também editam.
  Jogadores não veem monstros.
- Importação: `import5etools` (em `shared`) converte o JSON do 5etools no navegador,
  mostrando prévia; o servidor recebe os monstros já validados em lotes de 50.
- Catálogo opcional do 5etools (`/api/catalog/monsters`): lê `data/5etools/bestiary`
  (baixado com `npm run dados:5etools`, fora do git) ou, se `FIVETOOLS_URL` estiver
  definido, a pasta `data` de um espelho do 5etools. Sem nenhum dos dois, a aba some.
- Imagens: o navegador carrega os tokens do 5etools direto do espelho
  `5etools-mirror-3/5etools-img` pelo jsDelivr (`fivetoolsTokenUrl`, nome em ASCII e sem
  aspas, como o 5etools). Nada é baixado nem guardado pelo app. `monster.image` guarda o
  endereço (vazio = sem imagem; ausente = token pelo nome, para os importados antes);
  o combatente copia a imagem ao entrar no combate. A arte é da WotC e de outras editoras,
  para uso pessoal, como os dados do 5etools.
- Catálogo completo de monstros (`/monstros/catalogo`): o servidor monta uma vez por
  instância um índice de todos os bestiários (`buildMonsterCatalog`, ~4.500 monstros,
  `_copy` resolvido entre livros) e entrega em `GET /api/catalog/monsters-index`; as
  fichas completas vêm de `POST /api/catalog/monsters-entries`. Nada vai para o banco
  até o mestre adicionar ao bestiário. Edição de cada monstro: `55` (livros 5.5),
  `compat` (pré-5.5 sem versão 5.5, ajustado ao adicionar) e `legacy` (pré-5.5 que já
  tem versão 5.5); o filtro "5.5 e compatíveis" esconde só os `legacy`. No navegador,
  `web/src/lib/monsterCatalog.ts` (`loadMonsterCatalog`, `addCatalogMonsters`) serve
  também ao combate.
- Monstros pré-5.5 (MM 2014 etc.) podem ser ajustados na importação para personagens
  5.5 (opção ligada por padrão): ND 5 a 10 ganham +1 em ataques, CDs e dano; ND 11 a 16,
  +3 em ataques e CDs e um dado extra de dano, sem mudar PV (`pre55Adjustment`). A nota
  do monstro registra o ajuste.
- Textos das ações aceitam bônus de ataque e dados ("Jogada de Ataque: +4", "1d6 + 2"),
  que a ficha torna roláveis.

### Criação de personagem com o 5etools

- Mesma fonte dos monstros (`data/5etools`, baixado por `npm run dados:5etools`, ou
  `FIVETOOLS_URL`). O servidor lê classes, subclasses, espécies, antecedentes, talentos,
  opções de classe, magias e itens e monta um catálogo compacto com
  `buildCharacterCatalog`, `buildSpellCatalog` e `buildItemCatalog`
  (`shared/src/catalog5etools.ts`), uma vez por instância:
  `GET /api/catalog/character` (resumo), `/character/class/:livro/:nome` (texto das
  características), `/character/spells` e `/character/items` (pedidos só nas etapas
  que usam). Sem dados, `available: false` e o assistente volta às listas do SRD.
- Pré-5.5 x 5.5 (regra do Lucas): 5.5 são os livros a partir do PHB 2024 (DMG/MM 2024,
  Arcana Unleashed, Ravenloft: The Horrors Within, Eberron: Forge of the Artificer,
  Heroes of Faerûn…); o resto é pré-5.5 (`isPre55`, pela edição da entrada ou pela data do
  livro), inclusive o Spelljammer revisado. Numa ficha 5e 2014 o assistente mostra só o
  material pré-5.5 (`contentVisible(x, '2014')`). Numa ficha 5.5 mostra só 5.5 por padrão;
  o modo "Compatível com pré-5.5" inclui o material antigo, adaptado:
  - entrada que ganhou versão nova (`superseded`, ex.: Elf PHB → Elf XPHB) nunca aparece;
  - subclasse pré-5.5 numa classe 5.5: características dos níveis 1 e 2 vão para o 3; se
    tiver o mesmo nome de uma característica da classe 5.5 (ex.: Channel Divinity), o
    texto ganha o aviso de que a regra da classe prevalece;
  - espécie pré-5.5 não dá bônus de atributo (só aviso); antecedente pré-5.5 tem
    distribuição livre (+2/+1 ou +1/+1/+1) e talento de origem à escolha;
  - a tela lembra o vocabulário 5.5 (D20 Test, ação Magia).
- `applyCatalogChoices` (`shared/src/catalogSheet.ts`) grava na ficha as características
  de classe e subclasse até o nível, traços de espécie e antecedente, talentos e opções
  escolhidos (com texto), magias (com escola, tempo, alcance, componentes, duração e
  descrição), espaços de magia, maestrias, inventário, PO, ataques das armas e CA da
  melhor armadura. Os textos ficam em inglês, como no 5etools.
- Artífice entrou em `CLASSES` (fora do SRD) para as fichas que vêm do catálogo.
- Conteúdo próprio (homebrew) fica em `shared/src/homebrew.ts`, no formato JSON do 5etools,
  e `withHomebrew` junta as subclasses aos arquivos de classe antes de montar o catálogo, então
  valem as mesmas regras de edição. Fonte sem data conta como pré-5.5; uma subclasse escrita
  para a classe 2014 ganha uma cópia ligada à classe 5.5 (modo compatível), como o 5etools faz
  com as do Tasha. Os textos já vão em português. Hoje: Caravaneer (Artífice, Po's Tavern).

### Combate (iniciativa e batalha)

- Regras em `shared/src/encounter.ts`: o documento do encontro, as ações
  (`encounterActionSchema`) e `applyEncounterAction`, uma função pura que o servidor
  usa e os testes cobrem. A ordem do array de combatentes é a ordem de iniciativa;
  rolar ou mudar a iniciativa reordena, e o mestre desempata movendo para cima/baixo.
- Combatentes: personagem (aponta para a ficha), monstro (aponta para o bestiário,
  com PV próprios por cópia, "Goblin 1", "Goblin 2"...) ou avulso. PV, CA, condições
  e bônus de iniciativa dos personagens vêm sempre da ficha, e o dano/cura no combate
  é gravado na ficha (0 PV deixa Inconsciente, como em 2024).
- Ações em vez de documento inteiro: `POST /api/encounters/:id/actions` aplica a
  ação sobre a versão mais recente e grava encontro e fichas na mesma transação,
  com `UPDATE ... WHERE version = ?`. Se outra instância gravou antes, o servidor lê
  de novo e reaplica (até 6 vezes); o cliente nunca vê conflito.
- Permissões: o mestre faz tudo. Jogadores veem o combate só depois de iniciado,
  não veem combatentes ocultos nem números de monstros (só Ileso/Ferido/Sangrando/
  Abatido) e só mexem no próprio personagem (iniciativa, PV, condições).
- Atualização: a tela consulta `GET /api/encounters/:id?etag=...` a cada 3 s; o etag
  junta a versão do encontro e das fichas envolvidas, e sem mudança a resposta é 204.
- Dificuldade pelo orçamento de XP do DMG 2024 (`encounterDifficulty`), só para o mestre.
  Em campanha 5e 2014 vale o DMG 2014: limiares Fácil/Média/Difícil/Mortal por personagem e
  XP ajustado pelo multiplicador de quantidade de monstros (`xpMultiplier2014`, um degrau
  acima com menos de 3 personagens e um abaixo com 6 ou mais); Épica = 1,5× Mortal. O
  gerador usa o mesmo XP ajustado (`edition` em `GeneratorOptions`).
- Gerador de encontros (`shared/src/encounterGenerator.ts`, tela `/encontros/gerar`): a
  partir dos níveis do grupo, da dificuldade (Baixa/Moderada/Alta do DMG 2024, mais Fácil = metade da Baixa, Mortal = 1,5× e Épica = 2× a Alta) e de filtros (ND,
  tipo, formato, limite de monstros, monstros obrigatórios), sorteia ~400 composições
  e devolve as 3 mais próximas do orçamento sem passar dele. ND máximo padrão: nível
  médio do grupo − 1 (Fácil) até + 4 (Épica). Os candidatos são uma interface
  simples (`MonsterCandidate`), vindos do catálogo do 5etools (filtros de edição e
  ambiente; sem invocações e, por padrão, sem PdMs nomeados) ou do bestiário do mestre.
  "Criar combate" importa para o bestiário os monstros do catálogo que ainda não estão
  lá (com o ajuste pré-5.5), cria o encontro na campanha e adiciona os monstros.

### Histórico de rolagens

- Toda rolagem passa pelo `DiceProvider` (`web/src/components/ui.tsx`). `RollButton` (d20)
  e `DiceButton` (fórmula) dizem o tipo (`RollKind`: ataque, dano, teste, salvaguarda,
  perícia, iniciativa, PV); `<RollSource>` diz quem rola (ficha ou monstro) e para quais
  campanhas a rolagem vai, e pode ser aninhado (o combate dá a campanha, o statblock o nome).
- A rolagem (`rollRecordSchema`, `shared/src/rolls.ts`) guarda os dados separados dos
  modificadores (`d20.rolls`, `bonus`, `mode`, ou o `detail` da fórmula), e a tela monta
  "2d20 (14, 7) vantagem +5 = 19" no idioma de quem lê (`rollBreakdown`). O rótulo fica no
  idioma de quem rolou.
- `web/src/lib/rollHistory.ts`: as minhas ficam no navegador (`dnd55.rolls`, últimas 100);
  se a ficha está em campanhas, cada rolagem também vai para `POST
  /api/campaigns/:id/rolls`. A janela (`RollHistory`) busca `GET
  /api/campaigns/:id/rolls?since=...` a cada 4 s aberta e 15 s minimizada (para o número
  de novas). `gm_only`: rolagens do statblock no combate, que só os mestres (e quem rolou)
  veem. A iniciativa rolada no combate entra só no histórico local (já vai no registro).

### Diário e wiki da campanha

- Regras em `shared/src/journal.ts`; rotas em `server/src/routes/journal.ts`
  (`/api/campaigns/:id/sessions` e `/api/campaigns/:id/wiki`). Mestre escreve; jogadores
  leem os recaps publicados e as páginas sem `gm_only`, sem as notas e os segredos.
- Resumo automático (`buildSessionSummary`): combates atualizados e rolagens de 20 e 1
  naturais (sem as `gm_only`) entre o fim do resumo da sessão anterior e agora. Refeito sob
  pedido, porque o mestre pode criar a entrada antes de jogar.
- Links `[[Nome]]` viram `wikiSlug(Nome)`; o "citada em" procura links nas páginas e
  recaps visíveis na hora (sem tabela de links). Renomear muda o `slug`.
- IA (`server/src/ai.ts`): só com `ANTHROPIC_API_KEY`. Uma chamada com saída estruturada
  devolve o rascunho do recap e sugestões de páginas; nada é gravado até o mestre salvar.
  Cada chamada vai para `ai_usage`; `AI_MONTHLY_LIMIT_USD` (padrão 2) limita o gasto por
  campanha no mês.
- Discord (`server/src/discord.ts`): `campaigns.discord_webhook` guarda um webhook validado
  por `DISCORD_WEBHOOK_RE` (só `discord.com/api/webhooks/…`, para o servidor não fazer POST
  em endereço livre). Ao publicar, o recap vai em embeds de até 4000 caracteres
  (`recapForDiscord`), com `[[Nome]]` virando link da wiki e menções desligadas.

### Gerador de mapas

- Gerador em `shared/src/mapGenerator.ts`, determinístico pela semente (mulberry32):
  masmorra com salas sorteadas, corredores por árvore geradora mínima mais alguns extras e
  portas; caverna por autômato celular, mantendo a maior região; ermos com bosques, pedras
  e riacho. O servidor só guarda a semente e as opções (`maps.data`), e a tela gera de novo.
- `playerView` troca porta secreta por parede e tira as armadilhas. Rotas em
  `server/src/routes/maps.ts` (`/api/maps`): dono ou mestre da campanha ligada; excluir só o
  dono. Desenho em SVG (`web/src/components/MapSvg.tsx`), PNG via canvas.

### Concorrência

Cada `PUT` envia a `version` que o cliente tem. Se alguém salvou antes, a API
responde 409 com a versão atual e a tela pergunta se descarta ou mantém as
alterações. Sem alterações locais, a ficha aberta busca atualizações a cada 10 s.

## Próximas etapas (já previstas no modelo)

- Tempo real (WebSocket/SSE) no combate e na ficha, substituindo o polling.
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
