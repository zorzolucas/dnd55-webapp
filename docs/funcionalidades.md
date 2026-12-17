# Funcionalidades do Taverna 5.5e

Resumo do que o app faz hoje, para quem vai jogar ou mestrar. Detalhes técnicos ficam em
[arquitetura.md](arquitetura.md) e [criacao-de-ficha.md](criacao-de-ficha.md).

Situação em 27/10/2026: tudo abaixo está no `main`.

## Conta, campanhas e compartilhamento

- Cadastro e login com e-mail e senha.
- **Abas Fichas, Campanhas, Bestiário e Tesouro** no topo (no celular, numa barra embaixo, com
  Novidades). Cada aba volta para a última ficha, campanha ou combate aberto na edição em
  uso; tocar de novo na aba da seção atual leva à lista.
- **Campanhas** com código de convite: quem cria é o mestre, os jogadores entram pelo código.
- O mestre edita as fichas da campanha (PV, condições etc.); os outros jogadores não veem as fichas uns dos outros.
- **Link público** de uma ficha, só leitura e sem login, que o dono pode revogar.
- Salvamento automático. Se duas pessoas editam a mesma ficha, o app avisa e pergunta o que
  manter; sem alterações locais, a ficha aberta se atualiza sozinha.

## Duas edições: 5.5 (2024) e 5e 2014

- Cada campanha, ficha e monstro é de uma edição, escolhida ao criar. O seletor no topo
  define a edição em uso, e as listas mostram só ela.
- A 5.5 usa os livros a partir do PHB 2024 (e o Spelljammer revisado); a 2014 usa todo o
  material anterior. A edição 2014 tem cor de destaque própria (carmesim).
- Cada edição segue as suas regras: bônus de atributo por raça ou por antecedente, exaustão
  2014 ou 2024, maestria em armas só na 5.5, subclasse no nível certo de cada classe etc.

## Criação de personagem

Um assistente passo a passo seguindo o Livro do Jogador:

- **Atributos** por Standard Array, compra de pontos (27) ou 4d6 (com dados 3D), com os
  bônus de antecedente (5.5) ou de raça e sub-raça (2014), inclusive a origem customizada
  do Tasha.
- **Classe e subclasse** de todos os livros (Tasha, Xanathar, Eberron, Artífice…), com
  multiclasse e pré-requisitos.
- **Espécie/raça e antecedente**, com os traços e o talento de origem.
- **Perícias, ferramentas e idiomas** separados por origem (classe, antecedente, espécie,
  talentos, características como a Especialização do Ladino), cada um com o seu limite e sem
  repetir. A **customização completa** (regra opcional do mestre) libera escolher qualquer
  um mantendo o total.
- **Talentos e opções de classe**: Estilo de Luta, Aumento de Atributo, Dádiva Épica,
  Invocações, Metamagia e afins, com descrição.
- **Magias** da lista da classe até o círculo disponível, magias sempre preparadas da
  subclasse e espaços de magia.
- **Equipamento inicial** (opções A/B/C ou PO), já com ataques das armas e CA.
- Tudo vem com o texto das regras para a ficha. O conteúdo vem do 5etools quando os dados
  estão instalados; sem eles, o assistente usa as listas do SRD.
- **Edição guiada**: o botão "✎ Editar escolhas" na ficha pronta reabre o assistente com as
  escolhas dela. Ao salvar, os valores derivados são
  recalculados e o estado de jogo (PV perdidos, condições, espaços gastos, XP, história) e o
  que foi acrescentado depois continuam; o inventário fica, a não ser que se troque o
  equipamento inicial.
- **Subir de nível**: o botão "⬆ Subir de nível" abre a mesma edição com um nível a mais.
  A primeira etapa escolhe a classe (uma das atuais ou uma nova, com o aviso dos 13 no
  atributo), a subclasse quando o nível chega, os PV (média ou dado rolado) e mostra o que
  muda; depois vêm só Proficiências, Talentos e magias e Revisão. O inventário não muda.
  Numa ficha de campanha, o mestre libera o nível ("Liberar subir de nível", campo
  `levelUps` da ficha) e o jogador só sobe depois; o servidor confere (`applyLevelGate`, em
  `shared/src/levelUp.ts`). Fora de campanha, o dono sobe sozinho.

## Ficha de personagem

- Atributos, salvaguardas, perícias (proficiência e especialização), percepção passiva,
  iniciativa, bônus de proficiência, CD e ataque de magia, todos calculados.
- PV com dano, cura e temporários; dados de vida; testes contra a morte; condições;
  exaustão; inspiração.
- Ataques (com maestria), conjuração (espaços e magias), características, traços e história.
- **Rolagens** com um clique em testes, salvaguardas, perícias, ataques e dano.
- **De onde vem cada bônus**: mouse por cima (ou toque longo no celular) mostra as parcelas
  da CA, iniciativa, deslocamento, passivas, testes, salvaguardas, perícias, ataques, dano
  e conjuração (atributo, proficiência, itens, características, exaustão).
- **Inventário e moedas.**
- Botão **Equipar** em armas, armaduras e escudos, e **CA calculada pelo equipamento**
  (armadura leve/média/pesada, escudo, Defesa sem Armadura, estilo Defesa etc.).
- Penalidades de **treinamento em armaduras** e de armadura pesada (desvantagem,
  Furtividade, deslocamento).
- Armas equipadas viram ataques com botão de dano, **crítico** e **Versátil**.
- **Itens mágicos que dão bônus** contam na ficha quando equipados (e sintonizados, se
  pedirem): armas +N no acerto e no dano, armaduras e escudos +N na CA, Anel e Manto de
  Proteção, Braceletes de Defesa e de Arquearia, Pedra da Boa Sorte, Pedras Ioun, Amuleto
  da Saúde, Cinturões da Força de Gigante, focos como a Varinha do Mago de Guerra etc.
- **Magias** com acerto, CD, dano ou cura (dados ou valor fixo, como Cura Completa e
  Armadura de Agathys), inclusive truques que escalam por nível e magias em círculo maior.
- **Vantagem e desvantagem** nas rolagens, escolhidas pelo jogador ou impostas pela regra.
- **Histórico de rolagens** numa janela no canto da tela, que abre e minimiza como uma
  conversa do antigo MSN. Cada rolagem mostra o tipo (ataque, dano, teste, salvaguarda,
  perícia, iniciativa), quem rolou e a conta: dado + modificadores = total, com vantagem,
  desvantagem e crítico. A aba **Minhas** guarda as rolagens deste navegador; numa ficha,
  campanha ou combate, a aba **Mesa** mostra as rolagens de todos da campanha (o mestre vê
  as dos jogadores; as dos monstros no combate ficam só para o mestre). Dá para desligar o
  compartilhamento na própria janela.
- **Resumo rápido** no topo da ficha: armas e magias com acerto, dano e cura
  clicáveis, salvaguardas, perícias proficientes e CD de magia.
- Atributos em cards e perícias num card próprio, em ordem alfabética, com as passivas.
- **Imprimir ficha** (botão "🖨 Imprimir", também no link público): a ficha no formato de
  papel, em A4 ou Carta, para imprimir ou salvar em PDF. Página 1 com atributos, salvaguardas
  e perícias na lateral, CA, iniciativa, PV, dados de vida e testes contra a morte no topo,
  ataques, características e proficiências; página 2 com conjuração, espaços, magias,
  equipamento, sintonização e moedas; página 3 (opcional) com os traços por extenso, aparência,
  história e anotações. PV atuais, espaços, usos e testes contra a morte podem sair em branco
  para marcar a lápis. Layout próprio, sem arte nem marcas da WotC.

## Mercado de itens

- Compra de itens do catálogo com as moedas da ficha; o troco volta para a bolsa e a
  compra pode ser desfeita.
- **Itens customizados**: presentes, tesouros ou itens da mesa, com ou sem pagar.
- Armas, armaduras e escudos **+1, +2 e +3** no catálogo, um para cada item base.
- **Itens mágicos** só o mestre entrega ou vende, com preço sugerido pela raridade (Livro do
  Mestre 2024) ou de graça; o jogador vê o item e o aviso para pedir ao mestre.

## Monstros

- **Bestiário do mestre** com fichas no formato do statblock 2024: editor com prévia ao
  vivo e rolagem de ataques, dano, salvaguardas e PV.
- Monstros podem ficar ligados a uma campanha; só os mestres veem.
- **Importação do 5etools**: colar o JSON ou enviar arquivos, com prévia antes de salvar.
- **Catálogo completo** do 5etools (~4.500 monstros) sem importar nada: seções por tipo,
  faixa de ND e livro, filtros de edição, ND, tipo, tamanho, ambiente e livro, e adição ao
  bestiário com um clique ou em lote.
- Na 5.5, monstros antigos podem ser **ajustados** ao entrar (ND 5 a 16 ficam um pouco mais
  fortes), com nota registrando o ajuste.

## Combate: iniciativa e batalha

- Combates dentro da campanha, que já começam com as fichas dos jogadores.
- Adicionar personagens, monstros (cópias numeradas, "Goblin 1", "Goblin 2", com PV próprios)
  ou combatentes avulsos, e ocultar quem ainda não apareceu.
- **Rolar iniciativa** dos monstros, de quem falta ou de todos; o mestre desempata movendo
  para cima ou para baixo.
- Turnos e rodadas, dano, cura, PV temporários e condições. O dano no combate vai direto
  para a ficha (0 PV deixa Inconsciente).
- **Registro** do que aconteceu em cada rodada.
- **Dificuldade** do encontro pelo orçamento de XP (DMG 2024 ou 2014), só para o mestre.
- **Jogadores** acompanham pelo celular depois que o combate começa: veem a ordem, mexem no
  próprio personagem e veem os monstros só como Ileso/Ferido/Sangrando/Abatido.
- A tela se atualiza sozinha a cada poucos segundos para todos.

## Diário e wiki da campanha

- **Diário**: uma entrada por sessão, com notas só do mestre e o recap que os jogadores
  leem depois de publicado. O app monta um **resumo automático** dos combates e das
  rolagens de 20 e 1 naturais desde a sessão anterior.
- **Escrever com IA** (opcional, precisa da chave da API no servidor): rascunho do recap em
  prosa a partir das notas e do resumo, sem revelar segredos, e sugestões de páginas da wiki.
- **Publicar no Discord**: com o webhook de um canal, cada recap publicado aparece lá, com
  links para a wiki.
- **Wiki**: PdMs, locais, facções, itens, missões e história, ligados por `[[Nome]]`, com
  "citada em", segredo do mestre e páginas escondidas dos jogadores.

## Gerador de encontros

- A partir dos níveis do grupo e da dificuldade (Fácil, Baixa, Moderada, Alta, Mortal ou
  Épica), sugere 3 composições de monstros.
- Filtros de ND, tipo, ambiente, limite de monstros e monstros obrigatórios; usa o catálogo
  do 5etools ou o bestiário do mestre.
- **Criar combate** em um clique: importa os monstros que faltam e monta o encontro na
  campanha.

## Gerador de tesouro

- Aba própria **Tesouro** no topo (no celular, na barra de baixo), com links também na
  campanha e no Mercado da ficha, para o mestre. O mestre escolhe os **tipos** (moedas, gemas, objetos de arte, armas e munição,
  armaduras e escudos, poções, pergaminhos, outros itens mágicos, equipamento) e a
  **qualidade** (comum a lendário).
- A qualidade é a raridade dos itens mágicos; moedas seguem o tesouro individual ou de covil
  do Livro do Mestre pela faixa de ND (também dá para calcular as de um corpo, de uma caixa
  ou baú e de um cofre), e gemas e arte usam os valores das tabelas (10 a
  5.000 PO, 25 a 7.500 PO). Os itens vêm do catálogo do 5etools da edição em uso.
- Cada linha pode ser sorteada de novo ou tirada; depois, **Dar à ficha** põe as moedas na
  bolsa e os itens no inventário (armas já viram ataque).

## Gerador de mapas

- Aba própria **Mapas** no topo (no celular, na barra de baixo) e link na campanha. Só o
  mestre (o dono do mapa, ou o mestre da campanha ligada) abre os mapas; jogadores não os veem.
- Três tipos: **masmorra** (salas ligadas por corredores, com portas), **caverna** (túneis
  irregulares) e **ermos** (mata, pedras e um riacho). Tamanho pequeno, médio ou grande,
  número de áreas numeradas e densidade.
- A **semente** reproduz o mapa: a mesma semente e as mesmas opções geram sempre o mesmo
  mapa, então só a semente e as opções são salvas. "Outro mapa" sorteia uma nova.
- **Versão do mestre** mostra portas secretas e armadilhas; a dos jogadores troca a porta
  secreta por parede e esconde as armadilhas. Notas por área, **Baixar PNG** e **Imprimir**.

## Dados 3D

- Rolagens com dados 3D na ficha, nos monstros, na iniciativa e no 4d6 da criação.
- Painel para **personalizar**: cor do dado e dos números, material, textura, tamanho, força
  do arremesso, tempo na tela e volume do som.

## Idiomas: português e inglês

- Seletor PT/EN no topo, salvo no navegador.
- Nomes de classes, magias, itens, monstros e condições seguem a tradução oficial
  brasileira; o que não tem tradução oficial ganha uma tradução própria, e só nomes
  próprios (Strahd, Tasha) ficam no original.
- No bestiário, as partes fixas dos statblocks (ataque, acerto, dano, salvaguardas,
  conjuração e listas de magias) aparecem em português. Textos longos (a prosa do 5etools
  ou o que o jogador escreve) ficam no idioma em que foram escritos.

## Novidades

- Tela **Novidades** com o que mudou no app, data por data, lida do
  [CHANGELOG.md](../CHANGELOG.md). O link fica no topo (no celular, na barra de baixo) e
  ganha um ponto quando há uma data mais nova do que a última vista naquele navegador.
  Abre também sem login.

## Próximos passos já previstos

- Atualização em tempo real no combate e na ficha (hoje é por consulta periódica).
