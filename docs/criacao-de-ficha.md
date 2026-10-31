# Fluxo de criação de ficha (D&D 5.5e / PHB 2024)

Referência enviada pelo Lucas em 21/10/2026. O resumo abaixo mapeia cada passo
para o campo da ficha (`shared/src/character.ts`) e para o que o app calcula
sozinho (`shared/src/rules.ts`). O texto original está no fim do arquivo.

| # | Passo | Onde fica na ficha | Automático? |
|---|-------|--------------------|-------------|
| 1, 15 | Gerar valores de atributo (rolagem 4d6 descarta menor, Standard Array 15/14/13/12/10/8, Point Buy 27 pontos) e distribuir | `abilityCreation.method`, `abilityCreation.base` | Validação de point buy e array; rolagem 4d6 no assistente |
| 2 | Espécie e traços | `species`, `features` (fonte "Espécie") | Lista de espécies 2024 |
| 3 | Bugiganga (d100) | `trinket` | — |
| 4 | Classe(s) e nível ("Mago 3 / Paladino 1") | `classes[]` | Rótulo formatado |
| 5, 14 | Traços e características de classe | `features` (fonte = classe) | — |
| 6 | Dados de vida | — | Calculado das classes (`hitDice`) |
| 7 | Salvaguardas da classe | `saveProficiencies` (opcional) | Vêm da 1ª classe |
| 8, 19 | Perícias de classe e antecedente | `skills` | — |
| 9 | Idiomas (Comum + 2) | `languages` | — |
| 10 | Proficiência em armas | `weaponProficiencies` | — |
| 11, 20 | Ferramentas | `toolProficiencies` | — |
| 12 | Treinamento em armaduras | `armorTraining` | — |
| 13, 21 | Equipamento inicial ou PO | `inventory`, `currency` | — |
| 16, 17 | Antecedente e bônus de atributo (+2/+1 ou +1/+1/+1, máx. 20) | `background`, `abilityCreation.backgroundBonus` | Validação da regra +2/+1 ou +1/+1/+1 e teto 20 |
| 18 | Talento de origem | `originFeat` + `features` | — |
| 22, 23 | Valores e modificadores | `abilities` | Modificador calculado |
| 24 | Bônus de proficiência (pelo nível total) | — | Calculado |
| 25, 26 | Salvaguardas e perícias | — | Calculado |
| 27 | Percepção passiva (10 + Percepção) | — | Calculado |
| 28 | CA (10 + DES ou outra base) | `armorClass` | Sugestão "sem armadura" |
| 29 | Iniciativa (mod. DES) | `initiativeBonus` para extras | Calculado |
| 30 | PV máximo (máx. do dado no nível 1, média fixa depois, + CON por nível) | `hp.max` | Sugestão calculada |
| 31 | Armas e truques de dano | `attacks[]` | Bônus de ataque calculado |
| 32 | CD e ataque de magia | `spellcasting` | Calculado |

### Com o catálogo do 5etools

O assistente ganha duas etapas, "Talentos e magias" e "Equipamento", e passa a
preencher sozinho: perícias fixas do antecedente e da espécie, armas, ferramentas e
armaduras da classe, talento de origem do antecedente, características de classe e
subclasse até o nível, escolhas de talento por nível (Estilo de Luta, Aumento de
Atributo, Dádiva Épica) e opções de classe (Invocações, Metamagia, Runas…),
maestria em armas, truques e magias da lista da classe até o círculo disponível,
magias sempre preparadas da subclasse, espaços de magia, equipamento inicial (A/B/C),
ataques e CA. Detalhes em [arquitetura.md](arquitetura.md).

### Antecedente personalizado

Botão "Antecedente personalizado" na etapa Atributos + Antecedente (`customBackground`, em
`shared/src/customBackground.ts`), montado como um antecedente do catálogo. O jogador dá
nome e descrição (`backgroundDescription`, editável na aba História). 5.5: atributos e
talento de origem livres, 2 perícias, 1 ferramenta e 50 PO. 2014: 2 perícias, 2 entre
ferramentas e idiomas, característica e equipamento de outro antecedente ou uma
característica própria.

### Edição guiada

A ficha guarda as escolhas do assistente em `creation` (`state`, o estado do assistente, em
`web/src/lib/characterWizard.ts`; `generated`, os ids de características, magias, itens e
ataques que ele gerou e as PO iniciais). "✎ Editar escolhas" (`/personagens/:id/editar`)
reabre o assistente com esse estado, e `mergeEditedSheet` (`shared/src/characterEdit.ts`)
junta a ficha refeita com a atual: troca só o que foi gerado, mantém o que o jogador
acrescentou, o dano sofrido, a diferença do PV rolado, condições, espaços gastos, XP e
história. Fichas sem `creation` (anteriores) são remontadas pelo que a ficha mostra:
identidade, classes, espécie, antecedente, atributos e maestrias.

"⬆ Subir de nível" (`/personagens/:id/subir-nivel`) é a mesma edição com um nível a mais
(`levelUpState` em `characterWizard.ts`): a etapa "Novo nível" escolhe a classe, a
subclasse e os PV, e mostra as características, escolhas e espaços novos. O PV rolado
entra como `extraHp` (dado − média fixa) em `mergeEditedSheet`, e o inventário é mantido.

### Proficiências (perícias, ferramentas, idiomas e especialização)

Tudo vem das escolhas anteriores, cada fonte na sua área e com o seu limite:
antecedente (fixas, travadas), espécie (ex.: Humano, 1 perícia; Elfo, Keen Senses),
classe (N perícias da lista e as ferramentas da classe), multiclasse (perícia e
ferramenta de Bardo, Patrulheiro, Ladino…), idiomas de origem (Comum + 2 padrão),
características de classe e subclasse (Expertise do Ladino e do Bardo, Thieves'
Cant, Deft Explorer, Scholar, Bonus Proficiencies do College of Lore, Student of War
do Battle Master) e talentos (Skilled, Crafter, Musician…). O que já veio de uma área
fica bloqueado nas outras; uma fixa repetida vira escolha livre do mesmo tipo.
Armas e armaduras são calculadas da classe, da multiclasse e dos talentos, e o
talento de origem é o do antecedente.

A **customização completa** (regra opcional do mestre) mantém o total de perícias,
ferramentas e idiomas, mas deixa escolher qualquer um, e libera armas, armaduras e o
talento de origem para edição.

### Escolhas dos talentos e da espécie

Cada talento escolhido (de origem, o extra do Humano e os de nível) mostra as escolhas
dele, tiradas dos dados do 5etools: lista de magias (Magic Initiate: Cleric, Druid ou
Wizard; o antecedente pode fixar), atributo de conjuração, os truques e magias de cada
escolha, aumentos de atributo (Ability Score Improvement: +2 em um ou +1 em dois) e
salvaguarda (Resilient). Linhagens e legados da espécie (Elfo, Tiefling, Gnomo…)
funcionam igual. As magias entram na ficha com a origem e o uso (ex.: 1×/descanso
longo), e os aumentos já entram nos atributos.

### Talentos, opções de classe e magias

Só aparecem as opções cujos pré-requisitos o personagem já cumpre: nível de
personagem, nível na classe (contando cada classe da multiclasse à parte),
subclasse, atributos, espécie, talentos e invocações já escolhidos (ex.: Thirsting
Blade só com Pact of the Blade e Bruxo 5), truque da classe e treinamento em
armadura. Uma escolha que deixa de valer sai sozinha. Só um talento de categoria
exclusiva (marcas de dragão); talento não repetível já escolhido fica bloqueado. Cada
truque, magia, invocação e talento tem o botão ⓘ com a descrição.

A lista de magias de cada classe vem de `spellListFor` (shared/src/catalogSheet.ts),
a mesma que o seletor da ficha pronta usa: a lista da classe até o círculo do nível,
mais o `additionalSpells` do 5etools da classe e da subclasse. Nomes em
prepared/known/innate ficam sempre preparados; `expanded` e os filtros `all` entram na
lista; filtros `choose` são escolhas fora da lista em número limitado (Segredos Mágicos
2014). Cada bloco de `additionalSpells` é uma opção (Afinidade da Alma Divina, Gênio,
terreno), escolhida no passo Classe e guardada em `classes[].spellOption`. As escolas do
Cavaleiro Místico e do Trapaceiro Arcano 2014 ficam em `SCHOOL_LIMITS`
(shared/src/catalog5etools.ts), porque o 5etools não as marca.

As magias sempre preparadas de cada classe e subclasse aparecem na etapa Magias, por
classe, com as dos próximos níveis (`classGranted` em CreateCharacterPage). As opções de
classe com `additionalSpells` (invocações, pactos, Disciplinas Elementais, estilos de luta
do TCE) viram `CatalogOptionalFeature.spells` e passam pelas mesmas escolhas de magia dos
talentos (`resolveSpellGrant`); o filtro `components & miscellaneous=ritual` limita a
escolha a rituais.

### Multiclasse

Na etapa Classe dá para somar outras classes, cada uma com nível e subclasse (nível de
personagem até 20). O assistente avisa quando falta 13 no atributo principal, soma as
proficiências de multiclasse (armaduras, armas, ferramentas e a perícia), as
características e escolhas de cada classe no nível dela, as listas de magia de cada
conjurador e os espaços pela tabela de conjurador multiclasse (Magia de Pacto à parte).

---

## Texto original

1. **Determine and write down base ability scores.** Three ways: rolling (4d6, add the three highest, six times), Standard Array (15, 14, 13, 12, 10, 8; see "Standard Array by Class", PHB p. 38) and Point Cost (27 points; "Ability Score Point Cost", PHB p. 38).
2. **Choose species and record special features.** PHB p. 186. Every species has special features.
3. **Determine and record trinket.** PHB p. 46, roll 1d100 on the "Trinkets" table for one Tiny trinket.
4. **Choose class, record it and level.** PHB p. 49, twelve classes. Write "Wizard 3", or "Wizard 3 / Paladin 1" for multiclass.
5. **Record class traits and features** from the Core [Class] Traits table.
6. **Class Hit Dice.** Total hit dice gained from your classes.
7. **Class saving throw proficiencies.** Every class has two.
8. **Class skill proficiencies.** Choose among those listed.
9. **Languages.** Common and two others ("Standard Language" table, PHB p. 37).
10. **Class weapon proficiencies.** Simple and/or martial.
11. **Class tool proficiencies.**
12. **Class armor training.**
13. **Class starting equipment.** Choice between equipment and GP.
14. **Class features up to level.**
15. **Decide and write down Ability Score order.**
16. **Choose and record background.** PHB p. 178; gives ability bonuses and proficiencies.
17. **Add background ability score bonuses.** +2 to one and +1 to another, or +1 to all three. No PC score can surpass 20.
18. **Record background feat and apply it.** Feat list from PHB p. 199.
19. **Record background skill proficiencies.**
20. **Record background tool proficiency.**
21. **Record background equipment.** Choice between equipment and GP.
22. **Record ability scores.**
23. **Record ability modifiers.** "Ability Modifiers" table, PHB p. 10 (6 → −2, 20 → +5).
24. **Determine and record proficiency bonus.** Depends on character level, i.e. the sum of all class levels (Wizard 3 / Paladin 1 is level 4, +2). Max level 20.
25. **Record saving throw modifiers.** Add proficiency bonus when proficient.
26. **Record skill modifiers.** Add proficiency bonus when proficient.
27. **Passive Perception** = 10 + Perception modifier.
28. **Armor Class.** Base is 10 + Dex modifier; armor or features can change it, you choose which base calculation to use.
29. **Initiative modifier** = Dex modifier.
30. **Hit Point Maximum.** Level 1: highest roll of the class hit die + Con modifier. Each level after: roll the hit die or take the fixed average ("Fixed Hit Points by Class", PHB p. 42) + Con modifier.
31. **Weapons & Damage Cantrips.** Attack bonus = ability modifier (Str melee, Dex ranged/finesse, spellcasting ability for spells) + proficiency bonus if proficient. You are always proficient with your spells.
32. **Spellcasting.** Spell save DC = 8 + spellcasting modifier + proficiency bonus. Spell attack = spellcasting modifier + proficiency bonus. PHB p. 238.

(Resumo fiel do guia enviado pelo Lucas; o autor do guia permite o uso livre.)
