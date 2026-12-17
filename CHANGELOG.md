# Changelog

Mudanças do Taverna 5.5e, das mais recentes para as mais antigas. O formato segue o
[Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). O projeto ainda não tem
versões numeradas, então as entradas são agrupadas pela data do merge no `main`.

Ao abrir um PR, acrescente uma linha em **Não lançado** na seção que fizer sentido
(Adicionado, Alterado, Corrigido ou Removido). Depois do merge, as linhas passam para a
data do merge; só as entradas com data contam para o aviso de novidade no app.

## [Não lançado]

### Adicionado

- Diário: **publicar no Discord**. O mestre cola o webhook de um canal (no próprio diário) e
  cada recap publicado aparece lá, com os nomes `[[Nome]]` virando links para a wiki. Dá
  para mandar um teste e reenviar um recap.
- **Gerador de mapas** (aba Mapas): masmorra (salas, corredores e portas), caverna e ermos
  (mata, pedras e riacho), em quadrados de 1,5 m, com áreas numeradas. A mesma semente gera
  sempre o mesmo mapa. Versão do mestre com portas secretas e armadilhas e versão dos
  jogadores sem elas; notas por área, ligação a uma campanha, baixar PNG e imprimir.

### Alterado

- Idioma: em português, **tudo que tem nome sai traduzido**, mesmo sem tradução oficial:
  magias, itens, talentos, subclasses, espécies, antecedentes, monstros e os nomes das
  ações e traços dos statblocks. Só nomes próprios (Strahd, Blackrazor) ficam no original.
  No bestiário, as frases-padrão dos statblocks (ataque, acerto, dano, salvaguardas,
  conjuração e listas de magias) também saem em português; a prosa própria de cada
  monstro continua no original.
- Rolagens: **dano e cura mostram o ícone do dado** usado (d4, d6, d8, d10, d12) ao lado da
  fórmula, na ficha, nas magias e no bestiário. Os ícones de dados ficaram um pouco maiores.

## 2026-12-17

### Adicionado

- Campanhas: **diário e wiki da campanha**. O mestre cria uma entrada por sessão com notas
  privadas e o recap para os jogadores; o app junta sozinho um **resumo automático** dos
  combates (quem caiu, o que aconteceu) e das rolagens de 20 e 1 naturais desde a sessão
  anterior. A **wiki** tem páginas de PdMs, locais, facções, itens, missões e história,
  ligadas por `[[Nome]]`, com "citada em", segredo do mestre e páginas só do mestre. Os
  jogadores leem o que foi publicado.
- Diário: botão **Escrever com IA** (só com `ANTHROPIC_API_KEY` no servidor) que transforma
  as notas e o resumo num rascunho de recap e sugere páginas para a wiki, com limite de
  gasto por campanha no mês (`AI_MONTHLY_LIMIT_USD`, padrão US$ 2).

## 2026-10-31

### Adicionado

- Magias: **efeitos de círculo superior**. Ao conjurar num espaço maior (e no círculo do
  pacto do Bruxo), a ficha mostra o que muda: alvos a mais (Imobilizar Pessoa, Bênção),
  área, duração e concentração (Bruxaria, Marca do Caçador, Rogar Maldição), bônus (Arma
  Mágica), criaturas invocadas e anular magias até o círculo usado. **Raio Ardente** e
  **Rajada Mística** rolam um ataque por raio; **Mísseis Mágicos** somam um dardo por círculo.
  O crítico vale também para o dano extra no acerto (Destruição Divina, Bruxaria, Marca do
  Caçador), já com os dados do círculo maior. ([#68](https://github.com/zorzolucas/dnd55-webapp/pull/68))
- Conta: **botão de olho nos campos de senha** (entrar, cadastro e nova senha) para ver o
  que foi digitado. ([#66](https://github.com/zorzolucas/dnd55-webapp/pull/66))
- Conta: **recuperar senha**. Em "Esqueci minha senha", o app manda por e-mail um link
  que vale 1 hora e só pode ser usado uma vez; ao salvar a nova senha, as sessões abertas em
  outros aparelhos são encerradas e você já entra na conta. O envio usa o Resend
  (`RESEND_API_KEY` e `EMAIL_FROM`); sem a chave, o link aparece no log do servidor.
  ([#66](https://github.com/zorzolucas/dnd55-webapp/pull/66))
- Ficha: **subir de nível só com a liberação do mestre**. Numa ficha que está em campanha,
  o mestre usa o botão **Liberar subir de nível** (dá para liberar mais de um nível), e o
  jogador só vê o **Subir de nível** depois disso; cada nível ganho gasta uma liberação. O
  servidor também recusa a ficha com nível a mais sem liberação, inclusive pela edição de
  escolhas. Fichas fora de campanha continuam subindo sozinhas, já que não têm mestre.
  ([#64](https://github.com/zorzolucas/dnd55-webapp/pull/64))
- Criação de ficha: **filtro de antecedentes por perícias**. Marque uma ou mais perícias e
  a lista mostra só os antecedentes que dão todas elas, fixas ou numa escolha restrita
  (ex.: "2 entre Enganação, Intuição, Persuasão e Furtividade"). Vale na 5e e na 5.5.
  ([#65](https://github.com/zorzolucas/dnd55-webapp/pull/65))
- Magias: **filtros por escola, círculo e tipo** (ataque, salvaguarda, dano, cura ou
  utilidade) na seção Magias da aba Ataques e magias, nas tabelas de truques e magias da
  Conjuração e na escolha de magias da criação de ficha. Com um filtro ligado, o campo de
  magia nova já lista as magias do livro que combinam, antes de digitar.
  ([#63](https://github.com/zorzolucas/dnd55-webapp/pull/63))
- Ficha: **imprimir no formato de ficha de papel**. O botão **🖨 Imprimir** (na ficha e no
  link público) abre a ficha pronta para imprimir ou salvar em PDF, em A4 ou Carta: atributos
  com salvaguardas e perícias na lateral, CA, iniciativa, PV e testes contra a morte no topo,
  ataques e características na primeira página; magias, espaços, equipamento e moedas na
  segunda; traços por extenso e história na terceira. PV atuais, espaços gastos e usos podem
  sair em branco, para marcar a lápis durante a sessão.
  ([#62](https://github.com/zorzolucas/dnd55-webapp/pull/62))
- Ficha: **subir de nível**. O botão **⬆ Subir de nível** abre um passo a passo com a classe
  que ganha o nível (ou uma classe nova, como multiclasse), a subclasse quando chega a hora,
  os PV (média fixa ou rolar o dado de vida, ou digitar o que saiu na mesa) e o que muda no
  nível: características novas, bônus de proficiência, espaços de magia e as escolhas novas
  (Aumento de Atributo ou talento, invocações, magias), que seguem nas etapas Proficiências e
  Talentos e magias. Inventário, dano sofrido, condições e espaços gastos continuam.
  ([#61](https://github.com/zorzolucas/dnd55-webapp/pull/61))
- Bestiário: **baixar os tokens dos monstros**. O botão **Baixar tokens** junta num .zip os
  tokens dos monstros mostrados (respeitando a busca e os filtros) ou, com a lista da
  sessão aberta, os dos monstros marcados. No combate, o mestre baixa os tokens dos
  monstros daquele combate, e cada statblock tem um link para baixar o token sozinho.
  Monstros sem imagem disponível ficam de fora e o app avisa quais foram.
  ([#59](https://github.com/zorzolucas/dnd55-webapp/pull/59))

### Alterado

- Campanhas: **cada jogador só vê a própria ficha**. Só o mestre vê e edita todas as fichas
  da campanha. Na lista da campanha o jogador vê só as fichas dele, e no combate os
  personagens dos outros jogadores aparecem como os monstros: nome, saúde e condições, sem
  CA, PV nem link para a ficha. A regra vale no servidor, não só na tela.
  ([#60](https://github.com/zorzolucas/dnd55-webapp/pull/60))
- Combate: na lista de iniciativa, **aliados e monstros têm cores diferentes** (faixa verde
  e etiqueta “aliado” nas fichas, faixa vermelha e etiqueta “monstro” nos monstros).
  ([#60](https://github.com/zorzolucas/dnd55-webapp/pull/60))

### Corrigido

- Magias: aumento **a cada dois círculos** (Arma Espiritual e Lâmina Flamejante de 2014),
  limite de **6d10** da Hail of Thorns 2014, dano por faixa de círculo da Arma Elemental
  e da Shadow Blade, +5 PV temporários por círculo da Vida Falsa e truques que trocam o
  dado (Bordão Místico 2024). A Ice Knife não soma mais o dado da explosão ao perfurante. ([#68](https://github.com/zorzolucas/dnd55-webapp/pull/68))

## 2026-10-30

### Adicionado

- Ficha: **de onde vem cada bônus**. Passando o mouse (ou segurando o dedo, no celular)
  sobre a CA, a iniciativa, o deslocamento, as passivas, os testes de atributo, as
  salvaguardas, as perícias, o ataque e o dano das armas e o ataque e a CD de magia, um
  balão mostra as parcelas: base, atributo, proficiência ou especialização, armadura e
  escudo, +N mágico da arma ou armadura, itens como Anel e Manto de Proteção, estilo
  Defesa, Defesa sem Armadura, bônus digitados e exaustão. O toque curto continua rolando.
  ([#58](https://github.com/zorzolucas/dnd55-webapp/pull/58))
- Gerador de tesouro: **mais jeitos de calcular as moedas**. Além de monstro e covil, dá
  para escolher **corpo** (metade do tesouro individual), **caixa ou baú** (três tesouros
  individuais somados) e **cofre** (metade das moedas de um covil).
  ([#57](https://github.com/zorzolucas/dnd55-webapp/pull/57))
- **Gerador de tesouro**, numa aba própria **Tesouro**: o mestre escolhe os **tipos de loot**
  (moedas, gemas, objetos de arte, armas, armaduras, poções, pergaminhos, outros itens
  mágicos, equipamento) e a **qualidade** (comum, incomum, raro, muito raro, lendário).
  Moedas, gemas e arte seguem as tabelas do Livro do Mestre (2024 ou 2014, conforme a
  edição); os itens vêm do catálogo do 5etools. Dá para sortear de novo ou tirar cada
  linha e **entregar tudo a uma ficha**: moedas na bolsa e itens no inventário.
  ([#56](https://github.com/zorzolucas/dnd55-webapp/pull/56))
- Bestiário: **imagens dos monstros**. O token do 5etools aparece no catálogo, no
  bestiário, no statblock, nas fichas para impressão (dá para desligar) e na lista do
  combate (monstros adicionados ao combate daqui em diante). Monstros já importados ganham
  a imagem pelo nome; no editor dá para trocar por qualquer imagem da web ou apagar. Se a
  imagem não carregar, volta a inicial.
  ([#55](https://github.com/zorzolucas/dnd55-webapp/pull/55))
- Gerador de encontros: em **Só os que eu marcar**, cada monstro marcado ganha **mínimo e
  máximo** de quantos podem aparecer (por exemplo, de 2 a 3 Bugbears e no máximo 1 Ogro).
  Mínimo 0 deixa o monstro opcional; máximo vazio é sem limite. O gerador completa o
  resto dentro do orçamento de XP.
  ([#54](https://github.com/zorzolucas/dnd55-webapp/pull/54))
- Gerador de encontros: com **Meu bestiário** como fonte, dá para escolher **quais monstros
  podem ser enfrentados**. Em "Oponentes possíveis", "Só os que eu marcar" limita o sorteio
  aos monstros marcados (com Marcar todos / Desmarcar todos e busca). A escolha fica salva
  no navegador, e o ND máximo automático não esconde os monstros marcados.
  ([#53](https://github.com/zorzolucas/dnd55-webapp/pull/53))
- Ficha: **Magia de Pacto do Bruxo** nos espaços de magia. O círculo do pacto aparece
  marcado "Pacto", e o botão "Descanso Curto: recuperar pacto" devolve esses espaços. Magias
  de círculo menor continuam usando o espaço de pacto, já com o dano do círculo dele
  (Repreensão Diabólica num Bruxo de nível 3 sai no 2º, com 3d10).
  ([#50](https://github.com/zorzolucas/dnd55-webapp/pull/50))
- Ficha: **conjurar magias como no Baldur's Gate 3**. A seção Magias mostra os espaços de
  cada círculo como bolinhas (cheia é espaço livre; um toque gasta ou recupera) e um botão
  **Conjurar** em cada magia preparada, inclusive as sem rolagem, como Escudo Arcano. O
  botão gasta um espaço do círculo escolhido ao lado (com quantos restam) e já rola o
  ataque, o dano ou a cura com o upcast. Os botões de rolar não gastam espaço (outro raio,
  rolar de novo). "Descanso Longo" recupera todos os espaços. Os espaços e o botão
  aparecem também no Resumo rápido.
  ([#45](https://github.com/zorzolucas/dnd55-webapp/pull/45), [#49](https://github.com/zorzolucas/dnd55-webapp/pull/49))
- Idioma: em português, as descrições que vêm do 5etools em inglês (magias, truques,
  talentos, características, traços e itens) ganham o link **Traduzir no Google**, que abre
  o texto no Google Tradutor do inglês para o português. Aparece na criação de personagem,
  na ficha e no mercado; textos em português não mostram o link.
  ([#46](https://github.com/zorzolucas/dnd55-webapp/pull/46))
- Ficha: **atributo alternativo nos ataques com arma**. Abaixo do atributo de cada ataque
  aparecem as opções que a ficha libera: Pacto da Lâmina 5.5 (Carisma na arma vinculada,
  com proficiência), Guerreiro Maldito do Lâmina Maldita (Carisma, arma sem Duas Mãos),
  Pronto para a Batalha do Ferreiro de Batalha (Inteligência em armas mágicas), Canção da
  Lâmina do Cantor da Lâmina 5.5 (Inteligência), Artes Marciais do Monge (Destreza nas
  armas de monge), Bordão Místico (atributo de conjuração na Clava e no Bordão), Golpe
  Certeiro 5.5 e Disfarce Transcendental de Tasha. Um toque usa, outro volta ao normal.
  ([#42](https://github.com/zorzolucas/dnd55-webapp/pull/42))
- Ficha: **características usáveis** na aba Ataques e magias, com o tipo de ação (Ação,
  Ação Bônus, Reação), usos marcados ao usar e recuperáveis, e recarga no descanso. Os usos
  vêm do texto ou da tabela da classe (Fúria, Forma Selvagem, Canalizar Divindade) e podem
  ser trocados, e a descrição abre ali mesmo. Pacto da Lâmina e Guerreiro Maldito escolhem
  a arma vinculada na própria seção.
  Na aba Traços, "Usável" mostra ou esconde qualquer característica dessa lista.
  ([#42](https://github.com/zorzolucas/dnd55-webapp/pull/42), [#44](https://github.com/zorzolucas/dnd55-webapp/pull/44))
- Criação e edição de ficha: a etapa de magias tem a seção **Magias da classe e da
  subclasse**, com as magias sempre preparadas que cada classe já dá no nível atual
  (domínios, juramentos, patronos, círculos, Destruição Divina do Paladino, Marca do
  Predador do Patrulheiro...) e as que entram nos próximos níveis. Aparece também para
  classes que não são conjuradoras (Trilha do Coração Selvagem, Guerreiro das Sombras) e
  para todas as classes da multiclasse; antes só aparecia uma linha na primeira classe,
  e só se ela tivesse subclasse.
  ([#43](https://github.com/zorzolucas/dnd55-webapp/pull/43))
- Invocações, pactos, Disciplinas Elementais e os estilos de luta Guerreiro Abençoado e
  Guerreiro Druídico **colocam as magias deles na ficha** (Armadura de Sombras → Armadura
  Arcana, Pacto da Corrente → Convocar Familiar, Punho dos Quatro Trovões → Onda
  Trovejante com o custo em Ki...). Quando a opção pede escolha, como os truques e rituais
  do Pacto do Tomo, as magias são escolhidas logo abaixo dela; o ritual do Pacto do Tomo
  e do Ritual Caster só mostra magias de ritual.
  ([#43](https://github.com/zorzolucas/dnd55-webapp/pull/43))

### Corrigido

- Inventário da ficha: Qtd., Peso, Equipar, Sintonizado e Notas ficam **alinhados com o nome
  do item**, mesmo quando ele mostra dano, sintonização e propriedades embaixo.
  ([#56](https://github.com/zorzolucas/dnd55-webapp/pull/56))
- Catálogo de monstros: o **histórico de rolagens** (e os avisos de rolagem) agora fica acima
  da barra de ações, em vez de cobrir o botão "Adicionar ao bestiário". No celular, a barra
  de ações aparece acima das abas do rodapé, em vez de ficar escondida atrás delas.
  ([#52](https://github.com/zorzolucas/dnd55-webapp/pull/52))
- Ficha: na aba Ataques e magias, o quadro **Conjuração** voltou a ocupar a largura toda,
  alinhado com os outros (estava recuado para a direita depois das Características usáveis).
  ([#51](https://github.com/zorzolucas/dnd55-webapp/pull/51))
- Dados 3D: **o arremesso tem força constante**. Antes cada rolagem sorteava a força, e os
  dados às vezes mal saíam do canto e às vezes voavam de parede em parede; agora a força
  só varia um pouco, segue o ajuste de "Força do arremesso" e os dados vêm de qualquer lado.
  ([#48](https://github.com/zorzolucas/dnd55-webapp/pull/48))

## 2026-10-29

### Adicionado

- Ficha: **itens mágicos que dão bônus entram nas contas** quando estão equipados (e
  sintonizados, se o item pedir). Armas +1/+2/+3 somam no acerto e no dano; armaduras e
  escudos +N, na CA; Anel e Manto de Proteção dão +1 na CA e nas salvaguardas; Braceletes
  de Defesa, +2 na CA sem armadura nem escudo; Braceletes de Arquearia, +2 no dano à
  distância; Pedra da Boa Sorte, +1 em testes, perícias, iniciativa e salvaguardas; Pedras
  Ioun e o Cinturão do Povo Anão somam no atributo (até 20); Amuleto da Saúde, Manoplas de
  Força do Ogro, Tiara do Intelecto e os Cinturões da Força de Gigante fixam o valor; a
  Pedra Ioun da Maestria aumenta o bônus de proficiência; focos como a Varinha do Mago de
  Guerra, o Bastão do Guardião do Pacto e o Amuleto do Devoto somam no ataque e na CD de
  magia. Vale nas duas edições, para itens do catálogo e para os digitados pelo nome (em
  português ou inglês). O inventário mostra o que cada item dá e avisa quando falta
  sintonizar; o card de Combate lista os bônus em uso, o atributo mostra o valor com os
  itens e o ataque mostra a parte que vem de itens. Se você tinha posto o Anel de Proteção
  em "Outros bônus de CA", zere esse campo para não contar duas vezes.
  ([#36](https://github.com/zorzolucas/dnd55-webapp/pull/36))

- Mercado: armas, armaduras e escudos **+1, +2 e +3** de cada item base (Espada Longa +1,
  Cota de Malha +2...), com preço pela raridade.
  ([#36](https://github.com/zorzolucas/dnd55-webapp/pull/36))

- Inventário: em cada item, **"dano, CA e bônus"** abre as propriedades para editar: tipo
  (arma, armadura leve/média/pesada ou escudo), dano, tipo de dano, Versátil, bônus mágico
  +N, CA base, FOR mínima, os bônus enquanto equipado (CA, salvaguardas, testes, ataque e
  CD de magia, ataque e dano de armas, bônus de proficiência, atributos que somam ou fixam
  o valor) e se requer sintonização. Vale para itens customizados e para ajustar os do
  catálogo; o ataque ligado à arma acompanha o dano novo. O item customizado do mercado
  também pode nascer com essas propriedades.
  ([#36](https://github.com/zorzolucas/dnd55-webapp/pull/36))

- Criação de ficha: nas opções de equipamento inicial com **arma à escolha** ("uma arma
  marcial", "duas armas simples", "qualquer arma simples corpo a corpo"), você escolhe a
  arma da categoria certa numa lista do livro da edição. Ela entra no inventário já
  equipada e vira ataque na ficha. Vale para 5.5 e 2014 e também na edição guiada da ficha.
  ([#35](https://github.com/zorzolucas/dnd55-webapp/pull/35))

- Rolagens: um **ícone de d20** marca tudo o que rola um teste (atributos, salvaguardas,
  perícias, iniciativa, ataques e magias na ficha; atributos, perícias, iniciativa e
  ataques no statblock dos monstros; e os botões de rolar iniciativa no combate). O ícone
  fica discreto e acende ao passar o mouse.
  ([#31](https://github.com/zorzolucas/dnd55-webapp/pull/31))

- Bestiário: **fichas de referência rápida para imprimir ou salvar em PDF**. Em "Fichas
  para impressão" você marca os monstros da sessão (a lista fica salva no navegador, por
  edição) e gera uma página só com todos eles: ND, XP, CA, PV, iniciativa, deslocamento,
  atributos com modificadores e salvaguardas, perícias, resistências e imunidades,
  sentidos, idiomas e o texto de traços e ações, em uma ou duas colunas no A4, com
  espaço para anotar PV e condições e, se quiser, as notas do mestre. Segue o idioma da
  tela e a edição de cada monstro. A página de um monstro e o combate (só para o mestre)
  também têm o botão de imprimir.
  ([#30](https://github.com/zorzolucas/dnd55-webapp/pull/30))

- Ficha: ao acrescentar uma magia na aba Ataques e magias, o campo do nome **busca no
  catálogo** (em português ou inglês) e, ao escolher, preenche círculo, escola, tempo de
  conjuração, alcance, duração, descrição e dano como nas magias da criação. Por padrão
  aparecem só as magias da lista que a classe ou subclasse libera (Cavaleiro Arcano e
  Trapaceiro Arcano usam a do Mago), até o círculo que ela alcança no nível atual; a
  opção "Qualquer magia" abre o livro todo, com o mesmo limite de círculo. Segue a edição
  da ficha (na 5.5 entram também as magias antigas sem versão 5.5, marcadas "pré-5.5").
  Truques e magias ficam em tabelas separadas, cada uma com o limite do nível (truques
  conhecidos e magias preparadas); magias de espécie, talento e subclasse não contam.
  Texto livre continua valendo como magia personalizada.
  ([#29](https://github.com/zorzolucas/dnd55-webapp/pull/29))

- Ficha: subclasse **Caravaneiro** (Caravaneer, homebrew do Po's Tavern) para o Artífice,
  com a Caravana Arcana, magias sempre preparadas, Ferramentas de Pedreiro, Zona de
  Hospitalidade e as melhorias do 9º e 15º nível, tudo em português. Foi escrita para o
  Artífice 2014: entra na ficha 5e e, na 5.5, no modo "Compatível com pré-5.5". Na aba
  Traços, os dados que aparecem no texto das características (2d4 + 2, 1d12…) viram
  botões de rolagem.
  ([#27](https://github.com/zorzolucas/dnd55-webapp/pull/27))

- Ficha: **edição guiada** depois de pronta. O botão "✎ Editar escolhas" reabre o
  assistente de criação com as escolhas da ficha (nome, espécie/raça, classe, subclasse,
  multiclasse e nível, antecedente, inclusive o personalizado, atributos, perícias,
  talentos, magias e equipamento), e ao salvar tudo que deriva delas é recalculado. PV
  perdidos, PV temporários, condições, espaços de magia gastos, XP, história e o que o
  jogador acrescentou depois (características, magias, itens comprados) continuam. O
  inventário atual fica, a não ser que se escolha trocar o equipamento inicial. Fichas
  criadas antes disso reabrem com identidade, classes, espécie, antecedente e atributos, e
  o resto é escolhido de novo.
  ([#28](https://github.com/zorzolucas/dnd55-webapp/pull/28))

### Alterado

- Ficha: **layout revisado** no resumo rápido, no combate e na aba de ataques. O tipo de
  dano e a maestria viram etiquetas separadas do dano, o crítico ganhou um botão próprio, as
  colunas das tabelas ficam alinhadas e o dano aparece ao lado do campo. No celular, as
  tabelas de armas e magias viram cartões com rótulos, sem rolagem lateral.
  ([#32](https://github.com/zorzolucas/dnd55-webapp/pull/32))

- Ficha: a seção "Magias de ataque" passa a se chamar **Magias** e inclui as magias que
  curam ou dão PV temporários (Curar Ferimentos, Palavra Curativa, Auxílio, Vida Falsa) e as
  de valor fixo (Cura Completa: 70, Defensor da Fé: 20, Armadura de Agathys: 5), com a
  cura já somando o modificador de conjuração e subindo com o círculo.
  ([#32](https://github.com/zorzolucas/dnd55-webapp/pull/32))

### Corrigido

- Magias: o seletor da ficha e a criação de personagem agora seguem o que **cada classe e
  subclasse libera**, nas três edições (5.5, 2014 e compatível):
  - Cavaleiro Místico e Trapaceiro Arcano do PHB 2014 só aprendem magias de Abjuração e
    Evocação (ou Encantamento e Ilusão), com uma de qualquer escola no 3º, 8º, 14º e 20º
    nível. Na 5.5 a escolha continua livre.
  - Listas expandidas entram na lista da classe: patronos do Bruxo 2014 (Corruptor, Gênio,
    Celestial…), Alma Divina (lista do Clérigo), Cronurgia e Graviturgia (dunamancia),
    Guerreiro das Artes Místicas (lista do Feiticeiro) e os Segredos Mágicos do Bardo 5.5
    (Clérigo, Druida e Mago).
  - Escolhas fora da lista em número limitado aparecem marcadas "escolha fora da lista" e
    se esgotam: Segredos Mágicos do Bardo 2014, Segredos Mágicos Adicionais do Colégio do
    Conhecimento e os truques de Mago do Domínio Arcano.
  - Subclasses com opções de magias pedem a escolha na criação: Afinidade da Alma Divina,
    tipo de Gênio, terreno do Círculo da Terra, Patrono Vestígio, Arqueiro Arcano e Trilha
    do Gigante. Antes valia sempre a primeira.
  - Magias sempre preparadas da própria classe também entram (Destruição Divina e Convocar
    Montaria do Paladino 5.5, Marca do Caçador do Patrulheiro 5.5, entre outras).
  ([#37](https://github.com/zorzolucas/dnd55-webapp/pull/37))

- Criação de ficha: **as subclasses agora dão as armas, armaduras e demais proficiências
  do livro**. Antes, nenhuma subclasse dava treinamento em armas ou armaduras (o Bruxo
  Lâmina Maldita ficava sem armas marciais, armadura média e escudos) e várias perícias,
  ferramentas e idiomas faltavam. Entram, entre outros: Lâmina Maldita; domínios da Vida,
  Natureza, Tempestade, Guerra, Forja, Ordem, Crepúsculo, Morte, Arcano e Paz; colégios
  da Bravura, das Espadas, da Lua e dos Espíritos; Lâmina Cantante (2014 e 2024);
  Ferreiro de Batalha, Armeiro, Artilheiro, Alquimista e as especializações do artífice
  2024; Cavaleiro Rúnico, Cavaleiro, Samurai, Arqueiro Arcano, Cavaleiro Dragão Púrpura e
  Porta-Estandarte; Mente Mestra, Batedor e Assassino 2024; Misericórdia, Mestre Bêbado,
  Kensei e Dragão Ascendente; Draconato, Feitiçaria da Tempestade, Pastor, Gigante,
  Andarilho Feérico, Guardião Dracônico e Gênios Nobres. No modo compatível, a subclasse
  antiga só dá o treinamento no nível de subclasse da classe 5.5 (Lâmina Maldita no 3).
  ([#34](https://github.com/zorzolucas/dnd55-webapp/pull/34))

- Clérigo e Druida 2024: a **Ordem Divina** e a **Ordem Primal** viraram escolha na etapa
  de proficiências; Protetor dá armas marciais e armadura pesada, Guardião dá armas
  marciais e armadura média.
  ([#34](https://github.com/zorzolucas/dnd55-webapp/pull/34))

- Características de classe que faltavam: Conhecimento Primitivo do Bárbaro 2024 (uma
  perícia no nível 3) e as salvaguardas da Alma de Diamante/Sobrevivente Disciplinado do
  Monge, da Mente Escorregadia do Ladino, da Mente de Ferro do Espreitador Sombrio e do
  Cortesão Elegante do Samurai.
  ([#34](https://github.com/zorzolucas/dnd55-webapp/pull/34))

- Ficha: o campo Armas entende limites nas armas marciais ("à distância", "corpo a corpo
  sem Duas Mãos nem Pesada") e soma vários trechos, então Ladino com Lâmina Maldita conta
  todas as marciais.
  ([#34](https://github.com/zorzolucas/dnd55-webapp/pull/34))

- Espécies (ficha 2014): voltaram as **sub-raças que a reimpressão do Monsters of the
  Multiverse absorveu**: Aasimar Caído, Protetor e Flagelo (Volo's), Metamorfo
  Couro-Bestial, Dente-Longo, Passo-Ligeiro e Caça-Selvagem (Eberron) e Goblin de
  Dankwood (que também aparece no modo compatível da 5.5). Sub-raças que viraram
  espécie própria (Eladrin, Duergar, Genasi…) continuam só na versão nova. Os traços
  delas (Mortalha Necrótica, Consumação Radiante…) saem traduzidos.
  ([#33](https://github.com/zorzolucas/dnd55-webapp/pull/33))

- Ficha: os campos de **espaços de magia** (gastos / total) cortavam os números; agora
  mostram os dígitos inteiros, sem as setinhas.
  ([#32](https://github.com/zorzolucas/dnd55-webapp/pull/32))

## 2026-10-28

### Adicionado

- Ficha: **antecedente personalizado** nas duas edições, com nome e descrição dados pelo
  jogador (a descrição também fica editável na aba História da ficha). Na 5.5 segue a
  regra de 2024: +2/+1 ou +1/+1/+1 em quaisquer atributos, um talento de origem à
  escolha, 2 perícias, 1 ferramenta e 50 PO. Na 5e 2014 segue o "Customizing a
  Background" do PHB: 2 perícias, 2 entre ferramentas e idiomas, e a característica e o
  equipamento de outro antecedente (ou uma característica própria).
  ([#26](https://github.com/zorzolucas/dnd55-webapp/pull/26))

## 2026-10-27

### Adicionado

- Rolagens: **histórico de rolagens** numa janela minimizável no canto, com o tipo
  (ataque, dano, teste, salvaguarda, perícia, iniciativa) e a conta completa (dado +
  modificadores, vantagem/desvantagem, crítico). Fichas numa campanha compartilham as
  rolagens com a mesa, e o mestre vê as dos jogadores.
  ([#20](https://github.com/zorzolucas/dnd55-webapp/pull/20))
- Navegação: **abas Fichas, Campanhas e Bestiário** no topo (no celular, numa barra fixa
  embaixo, junto com Novidades). Cada aba volta para a última ficha, campanha ou combate
  aberto, e um segundo toque leva à lista.
  ([#21](https://github.com/zorzolucas/dnd55-webapp/pull/21))
- Ficha: botão **Equipar** em armas, armaduras e escudos, com a **CA calculada pelo
  equipamento** (armadura leve/média/pesada, escudo, Defesa sem Armadura, estilo Defesa) e
  as penalidades de treinamento em armaduras e de armadura pesada.
  ([#15](https://github.com/zorzolucas/dnd55-webapp/pull/15))
- Ficha: magias de ataque com rolagem de acerto e dano, e escolha de vantagem ou
  desvantagem nas rolagens. ([#15](https://github.com/zorzolucas/dnd55-webapp/pull/15))
- Ficha: **resumo rápido** no topo com ataques e testes à mão.
  ([#16](https://github.com/zorzolucas/dnd55-webapp/pull/16))
- Documentação: resumo das funcionalidades para jogadores e mestres em
  [docs/funcionalidades.md](docs/funcionalidades.md).
  ([#17](https://github.com/zorzolucas/dnd55-webapp/pull/17))
- Este changelog, também dentro do app na tela **Novidades** (link no topo, com um ponto
  quando há algo que você ainda não viu).
  ([#18](https://github.com/zorzolucas/dnd55-webapp/pull/18))

### Alterado

- Ficha: perícias ganharam um card próprio, e os títulos dos cards de atributos e perícias
  ficaram alinhados. ([#16](https://github.com/zorzolucas/dnd55-webapp/pull/16))

### Corrigido

- Ficha 5e (2014): as **subclasses do PHB 2014** que ganharam versão no PHB 2024 (Colégio
  do Conhecimento, Domínio da Vida, Campeão, Escola de Evocação…) e as do Xanathar/Tasha
  reimpressas nele voltam a aparecer. As proficiências seguem o PHB 2014: Especialização do
  Bardo nos níveis 3 e 10, idiomas do Inimigo Favorito, perícias e idiomas do Domínio do
  Conhecimento e da Natureza, ferramentas do Mestre de Batalha e do Assassino, e textos com
  "raça" no lugar de "espécie".
  ([#23](https://github.com/zorzolucas/dnd55-webapp/pull/23))
- Criação de ficha: depois de um deploy, o catálogo do 5etools (classes, subclasses,
  magias, itens) é buscado de novo, em vez de usar por até 1 hora a cópia antiga guardada
  pelo navegador. ([#24](https://github.com/zorzolucas/dnd55-webapp/pull/24))

## 2026-10-22

### Adicionado

- **Seletor de idioma PT/EN** no topo, salvo no navegador. Nomes de classes, magias,
  monstros, condições etc. seguem a tradução oficial brasileira.
  ([#14](https://github.com/zorzolucas/dnd55-webapp/pull/14))
- **Dados 3D** nas rolagens da ficha, dos monstros, da iniciativa e do 4d6 da criação de
  personagem. ([#13](https://github.com/zorzolucas/dnd55-webapp/pull/13))
- Painel para **personalizar os dados**: cor, números, material, textura, tamanho, força,
  tempo e som. ([#13](https://github.com/zorzolucas/dnd55-webapp/pull/13))
- **Duas edições, 5.5 (2024) e 5e 2014**: cada campanha, ficha e monstro tem a sua edição,
  com catálogo separado e cor de destaque própria na 2014.
  ([#12](https://github.com/zorzolucas/dnd55-webapp/pull/12))
- Criação de ficha 5e 2014: bônus de raça e sub-raça, antecedente 2014 e regras de classe
  2014. ([#12](https://github.com/zorzolucas/dnd55-webapp/pull/12))
- Combate e gerador de encontros 5e 2014: dificuldade e XP ajustado do DMG 2014.
  ([#12](https://github.com/zorzolucas/dnd55-webapp/pull/12))

### Removido

- Modo "Compatível com pré-5.5" na edição 5.5: o material anterior ao PHB 2024 agora fica
  só na edição 2014. ([#12](https://github.com/zorzolucas/dnd55-webapp/pull/12))

## 2026-10-21

### Adicionado

- Criação de ficha: proficiências e escolhas de talentos calculadas a partir das escolhas
  anteriores. ([#11](https://github.com/zorzolucas/dnd55-webapp/pull/11))
- Filtros no bestiário. ([#10](https://github.com/zorzolucas/dnd55-webapp/pull/10))
- Catálogo completo de monstros do 5etools, com seções e filtros.
  ([#9](https://github.com/zorzolucas/dnd55-webapp/pull/9))
- **Gerador de encontros** com 6 níveis de dificuldade e o catálogo do 5etools.
  ([#8](https://github.com/zorzolucas/dnd55-webapp/pull/8))
- Criação de ficha: perícias separadas por origem, pré-requisitos, descrições e
  multiclasse. ([#7](https://github.com/zorzolucas/dnd55-webapp/pull/7))
- **Mercado** na ficha: compra de itens com as moedas do personagem e itens customizados.
  ([#6](https://github.com/zorzolucas/dnd55-webapp/pull/6))
- Criação de personagem usando o catálogo do 5etools (classes, subclasses, talentos, magias
  e equipamento). ([#5](https://github.com/zorzolucas/dnd55-webapp/pull/5))
- **Combate**: iniciativa, turnos e batalha por campanha.
  ([#4](https://github.com/zorzolucas/dnd55-webapp/pull/4))
- **Fichas de monstros**: bestiário, editor e importação do 5etools.
  ([#3](https://github.com/zorzolucas/dnd55-webapp/pull/3))
- **Redesign**: tema escuro, assistente de criação com prévia ao vivo e rolagem de dados.
  ([#1](https://github.com/zorzolucas/dnd55-webapp/pull/1))
- Deploy na Vercel com Postgres, separado em serviços server (Express) e web (Vite).
- Primeira versão: fichas de personagem D&D 5.5e, campanhas com código de convite e link
  público de ficha.

### Corrigido

- Erro 500 no cadastro e no login causado por migrações concorrentes no Postgres.
  ([#2](https://github.com/zorzolucas/dnd55-webapp/pull/2))
- Mensagem de erro clara quando `DATABASE_URL` não está configurado na Vercel.
