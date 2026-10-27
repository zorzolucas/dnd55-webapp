import { parseGlossary } from './parse';

// Traduções próprias de monstros sem nome oficial em português (veja parse.ts).
// Nomes de criaturas únicas (Strahd, Tiamat) e de raças que são nomes próprios
// (Githyanki, Chuul) ficam no original.
export const OWN_MONSTERS = parseGlossary(`
# Monster Manual 2024
Aarakocra Aeromancer = Aeromante Aarakocra
Aarakocra Skirmisher = Escaramuçador Aarakocra
Aberrant Cultist = Cultista Aberrante
Abominable Yeti = Yeti Abominável
Allosaurus = Alossauro
Animal Lord = Senhor dos Animais
Animated Broom = Vassoura Animada
Animated Flying Sword = Espada Voadora Animada
Animated Rug of Smothering = Tapete Sufocante Animado
Ankheg
Ankylosaurus = Anquilossauro
Arcanaloth
Arch-hag = Arquibruxa
Archelon = Arquelon
Archpriest = Arquissacerdote
Azer Pyromancer = Piromante Azer
Azer Sentinel = Sentinela Azer
Balor
Bandit Crime Lord = Chefão do Crime Bandido
Bandit Deceiver = Bandido Enganador
Barlgura
Behir
Beholder Zombie = Zumbi Observador
Berserker Commander = Comandante Berserker
Blob of Annihilation = Bolha da Aniquilação
Blue Slaad = Slaad Azul
Bone Naga = Naga Ossuda
Brazen Gorgon = Górgona de Bronze
Bugbear Stalker = Espreitador Bugbear
Bulette
Bulette Pup = Filhote de Bulette
Bullywug Bog Sage = Sábio do Pântano Bullywug
Bullywug Warrior = Guerreiro Bullywug
Cambion = Câmbion
Centaur Trooper = Soldado Centauro
Centaur Warden = Guardião Centauro
Chasme
Chuul
Cockatrice Regent = Cocatriz Regente
Colossus = Colosso
Couatl
Crawling Claw = Garra Rastejante
Cultist Fanatic = Cultista Fanático
Cultist Hierophant = Hierofante Cultista
Cyclops Oracle = Ciclope Oráculo
Cyclops Sentry = Ciclope Sentinela
Dao
Death Cultist = Cultista da Morte
Death Knight = Cavaleiro da Morte
Death Knight Aspirant = Aspirante a Cavaleiro da Morte
Death Slaad = Slaad da Morte
Death Tyrant = Tirano da Morte
Demilich = Semilich
Deva
Dire Worg = Worg Atroz
Djinni
Dracolich = Dracolich
Dretch
Efreeti
Elemental Cataclysm = Cataclismo Elemental
Elemental Cultist = Cultista Elemental
Empyrean = Empíreo
Empyrean Iota = Iota Empíreo
Ettercap
Ettin
Faerie Dragon Adult = Dragão-Fada Adulto
Faerie Dragon Youth = Dragão-Fada Jovem
Fiend Cultist = Cultista Ínfero
Flameskull = Crânio Flamejante
Flaming Skeleton = Esqueleto Flamejante
Flumph
Fomorian = Fomoriano
Galeb Duhr
Gas Spore Fungus = Fungo Esporo Gasoso
Ghast Gravecaller = Lívido Evocador de Túmulos
Giant Axe Beak = Bico-de-Machado Gigante
Giant Seahorse = Cavalo-Marinho Gigante
Giant Squid = Lula Gigante
Giant Venomous Snake = Cobra Venenosa Gigante
Githyanki Dracomancer = Dracomante Githyanki
Githyanki Knight = Cavaleiro Githyanki
Githyanki Warrior = Guerreiro Githyanki
Githzerai Monk = Monge Githzerai
Githzerai Psion = Psion Githzerai
Githzerai Zerth = Zerth Githzerai
Glabrezu
Gnoll Demoniac = Gnoll Demoníaco
Gnoll Fang of Yeenoghu = Gnoll Presa de Yeenoghu
Gnoll Pack Lord = Gnoll Líder de Matilha
Goblin Hexer = Goblin Feiticeiro
Gorgon = Górgona
Goristro
Graveyard Revenant = Revenante do Cemitério
Gray Slaad = Slaad Cinzento
Green Slaad = Slaad Verde
Grell
Grick
Grick Ancient = Grick Ancião
Guard Captain = Capitão da Guarda
Gulthias Blight = Praga de Gulthias
Half-Dragon = Meio-Dragão
Haunting Revenant = Revenante Assombrador
Helmed Horror = Horror Elmado
Hezrou
Hippopotamus = Hipopótamo
Hobgoblin Captain = Capitão Hobgoblin
Hobgoblin Warlord = Senhor da Guerra Hobgoblin
Hook Horror = Horror de Gancho
Incubus = Íncubo
Intellect Devourer = Devorador de Intelecto
Jackalwere = Homem-Chacal
Juvenile Shadow Dragon = Dragão das Sombras Juvenil
Kraken
Kuo-toa Archpriest = Arquissacerdote Kuo-toa
Kuo-toa Monitor = Monitor Kuo-toa
Kuo-toa Whip = Chicote Kuo-toa
Lacedon Ghoul = Carniçal Lacedon
Larva = Larva
Lizardfolk Sovereign = Soberano Povo-Lagarto
Mage Apprentice = Aprendiz de Mago
Magmin
Manes
Manes Vaporspawn = Manes Cria-de-Vapor
Marid
Marilith
Medusa
Merfolk Skirmisher = Escaramuçador Tritão
Merfolk Wavebender = Dobra-Ondas Tritão
Mezzoloth
Mind Flayer Arcanist = Devorador de Mentes Arcanista
Minotaur of Baphomet = Minotauro de Baphomet
Modron Duodrone = Modron Duodrone
Modron Monodrone = Modron Monodrone
Modron Pentadrone = Modron Pentadrone
Modron Quadrone = Modron Quadrone
Modron Tridrone = Modron Tridrone
Mud Mephit = Mefite de Lama
Myconid Adult = Miconídeo Adulto
Myconid Sovereign = Miconídeo Soberano
Myconid Spore Servant = Miconídeo Servo de Esporos
Myconid Sprout = Broto Miconídeo
Nalfeshnee
Needle Blight = Praga de Agulhas
Noble Prodigy = Nobre Prodígio
Nothic
Nycaloth
Ogrillon Ogre = Ogrilhão
Oni
Otyugh
Pegasus = Pégaso
Performer = Artista
Performer Legend = Artista Lendário
Performer Maestro = Artista Maestro
Peryton = Períton
Piranha = Piranha
Pirate = Pirata
Pirate Admiral = Almirante Pirata
Pirate Captain = Capitão Pirata
Pixie
Pixie Wonderbringer = Pixie Traz-Maravilhas
Poltergeist
Priest Acolyte = Sacerdote Acólito
Primeval Owlbear = Urso-Coruja Primevo
Psychic Gray Ooze = Gosma Cinzenta Psíquica
Pteranodon = Pteranodonte
Quaggoth
Quaggoth Thonot = Quaggoth Thonot
Quasit
Questing Knight = Cavaleiro Andante
Rakshasa
Red Slaad = Slaad Vermelho
Remorhaz
Revenant = Revenante
Sahuagin Baron = Barão Sahuagin
Sahuagin Priest = Sacerdote Sahuagin
Sahuagin Warrior = Guerreiro Sahuagin
Salamander Fire Snake = Cobra de Fogo Salamandra
Salamander Inferno Master = Mestre do Inferno Salamandra
Satyr Revelmaster = Sátiro Mestre da Folia
Scarecrow = Espantalho
Scout Captain = Capitão Batedor
Seahorse = Cavalo-Marinho
Shadow Demon = Demônio das Sombras
Shadow Dragon = Dragão das Sombras
Shrieker Fungus = Fungo Guinchador
Slaad Tadpole = Girino de Slaad
Smoke Mephit = Mefite de Fumaça
Solar
Spectator = Espectador
Sphinx of Lore = Esfinge do Saber
Sphinx of Secrets = Esfinge dos Segredos
Sphinx of Valor = Esfinge do Valor
Sphinx of Wonder = Esfinge da Maravilha
Spined Devil = Diabo Espinhoso
Sprite
Spy Master = Mestre Espião
Stirge
Succubus = Súcubo
Swarm of Crawling Claws = Enxame de Garras Rastejantes
Swarm of Dretches = Enxame de Dretches
Swarm of Larvae = Enxame de Larvas
Swarm of Lemures = Enxame de Lêmures
Swarm of Piranhas = Enxame de Piranhas
Swarm of Stirges = Enxame de Stirges
Swarm of Venomous Snakes = Enxame de Cobras Venenosas
Tarrasque
Thri-kreen Marauder = Saqueador Thri-kreen
Thri-kreen Psion = Psion Thri-kreen
Tough Boss = Chefe Brutamontes
Tree Blight = Praga Arbórea
Troll Limb = Membro de Troll
Twig Blight = Praga de Gravetos
Ultroloth
Umber Hulk = Colosso Umbral
Vampire Familiar = Familiar Vampírico
Vampire Nightbringer = Vampiro Portador da Noite
Vampire Umbral Lord = Vampiro Senhor Umbral
Venomous Snake = Cobra Venenosa
Vine Blight = Praga de Vinhas
Violet Fungus Necrohulk = Necrocolosso Fungo Violeta
Vrock
Warrior Commander = Comandante Guerreiro
Warrior Veteran = Guerreiro Veterano
Water Weird = Estranho da Água
Winged Kobold = Kobold Alado
Worg
Wyvern = Serpe
Xorn
Yeti
Yochlol
Young Remorhaz = Remorhaz Jovem
Yuan-ti Abomination = Abominação Yuan-ti
Yuan-ti Infiltrator = Infiltrador Yuan-ti
Yuan-ti Malison (Type 1) = Malison Yuan-ti (Tipo 1)
Yuan-ti Malison (Type 2) = Malison Yuan-ti (Tipo 2)
Yuan-ti Malison (Type 3) = Malison Yuan-ti (Tipo 3)
Yuan-ti Malison = Malison Yuan-ti

# Monster Manual 2014
Adult Blue Dracolich = Dracolich Azul Adulto
Azer
Bone Naga (Guardian) = Naga Ossuda (Guardiã)
Bone Naga (Spirit) = Naga Ossuda (Espiritual)
Bugbear Chief = Chefe Bugbear
Cave Bear = Urso das Cavernas
Cyclops = Ciclope
Drow Elite Warrior = Guerreiro de Elite Drow
Drow Mage = Mago Drow
Drow Priestess of Lolth = Sacerdotisa de Lolth Drow
Duodrone
Faerie Dragon (Blue) = Dragão-Fada (Azul)
Faerie Dragon (Green) = Dragão-Fada (Verde)
Faerie Dragon (Indigo) = Dragão-Fada (Índigo)
Faerie Dragon (Orange) = Dragão-Fada (Laranja)
Faerie Dragon (Red) = Dragão-Fada (Vermelho)
Faerie Dragon (Violet) = Dragão-Fada (Violeta)
Faerie Dragon (Yellow) = Dragão-Fada (Amarelo)
Fire Snake = Cobra de Fogo
Gas Spore = Esporo Gasoso
Grick Alpha = Grick Alfa
Half-Ogre (Ogrillon) = Meio-Ogro (Ogrilhão)
Lizard King = Rei Lagarto
Lizard Queen = Rainha Lagarto
Lizardfolk Shaman = Xamã Povo-Lagarto
Monodrone
Orc Eye of Gruumsh = Orc Olho de Gruumsh
Orc War Chief = Chefe de Guerra Orc
Orog
Pentadrone
Quadrone
Quaggoth Spore Servant = Quaggoth Servo de Esporos
Sahuagin
Sahuagin Priestess = Sacerdotisa Sahuagin
Tridrone
Vampire Spellcaster = Vampiro Conjurador
Vampire Warrior = Vampiro Guerreiro
Young Red Shadow Dragon = Dragão das Sombras Vermelho Jovem

# Mordenkainen Presents: Monsters of the Multiverse, Volo e Mordenkainen
Abjurer Wizard = Mago Abjurador
Adult Kruthik = Kruthik Adulto
Adult Oblex = Oblex Adulto
Air Elemental Myrmidon = Mirmidão Elemental do Ar
Alhoon
Alkilith
Allip
Amnizu
Angry Sorrowsworn = Pesaroso Irado
Annis Hag = Bruxa Annis
Apprentice Wizard = Mago Aprendiz
Armanite
Astral Dreadnought = Couraçado Astral
Aurochs = Auroque
Autumn Eladrin = Eladrin do Outono
Babau
Bael
Balhannoth
Banderhobb
Baphomet
Barghest
Berbalang
Bheur Hag = Bruxa Bheur
Black Abishai = Abishai Negro
Blackguard = Cavaleiro Negro
Blue Abishai = Abishai Azul
Bodak
Boggle
Boneclaw = Garra-de-Osso
Brontosaurus = Brontossauro
Bulezau
Cadaver Collector = Coletor de Cadáveres
Canoloth
Catoblepas = Catóblepa
Cave Fisher = Pescador das Cavernas
Chitine
Choker = Estrangulador
Choldrith
Clockwork Bronze Scout = Batedor de Bronze Mecânico
Clockwork Iron Cobra = Naja de Ferro Mecânica
Clockwork Oaken Bolter = Atirador de Carvalho Mecânico
Clockwork Stone Defender = Defensor de Pedra Mecânico
Cloud Giant Smiling One = Gigante das Nuvens Sorridente
Conjurer Wizard = Mago Conjurador
Corpse Flower = Flor-Cadáver
Cranium Rat = Rato Craniano
Darkling = Sombrio
Darkling Elder = Sombrio Ancião
Death Kiss = Beijo da Morte
Deathlock = Bruxo Morto
Deathlock Mastermind = Bruxo Morto Mentor
Deathlock Wight = Bruxo Morto Corpo Seco
Deep Rothé = Rothé das Profundezas
Deep Scion = Herdeiro das Profundezas
Deinonychus = Deinonico
Demogorgon
Derro
Derro Savant = Sábio Derro
Devourer = Devorador
Dhergoloth
Dimetrodon = Dimetrodonte
Dire Troll = Troll Atroz
Diviner Wizard = Mago Adivinhador
Dolphin = Golfinho
Dolphin Delighter = Golfinho Encantador
Draegloth
Drow Arachnomancer = Aracnomante Drow
Drow Favored Consort = Consorte Favorito Drow
Drow House Captain = Capitão de Casa Drow
Drow Inquisitor = Inquisidor Drow
Drow Matron Mother = Mãe Matrona Drow
Drow Shadowblade = Lâmina Sombria Drow
Duergar Despot = Déspota Duergar
Duergar Hammerer = Martelador Duergar
Duergar Kavalrachni = Kavalrachni Duergar
Duergar Mind Master = Mestre Mental Duergar
Duergar Screamer = Gritador Duergar
Duergar Soulblade = Lâmina da Alma Duergar
Duergar Stone Guard = Guarda de Pedra Duergar
Duergar Warlord = Senhor da Guerra Duergar
Duergar Xarrorn = Xarrorn Duergar
Dybbuk
Earth Elemental Myrmidon = Mirmidão Elemental da Terra
Eidolon = Eidólon
Elder Brain = Cérebro Ancião
Elder Oblex = Oblex Ancião
Elder Tempest = Tempestade Anciã
Enchanter Wizard = Mago Encantador
Evoker Wizard = Mago Evocador
Female Steeder = Steeder Fêmea
Fire Elemental Myrmidon = Mirmidão Elemental do Fogo
Fire Giant Dreadnought = Gigante do Fogo Couraçado
Firenewt Warlock of Imix = Bruxo de Imix Salamandrino
Firenewt Warrior = Guerreiro Salamandrino
Flail Snail = Caracol-Mangual
Flind
Fraz-Urb'luu
Froghemoth = Sapomoth
Frost Giant Everlasting One = Gigante do Gelo Eterno
Frost Salamander = Salamandra do Gelo
Gauth
Gazer = Observadorzinho
Geryon
Giant Strider = Andador Gigante
Girallon = Girallon
Githyanki Gish = Gish Githyanki
Githyanki Kith'rak = Kith'rak Githyanki
Githyanki Supreme Commander = Comandante Supremo Githyanki
Githzerai Anarch = Anarca Githzerai
Githzerai Enlightened = Iluminado Githzerai
Gnoll Flesh Gnawer = Gnoll Roedor de Carne
Gnoll Hunter = Caçador Gnoll
Gnoll Witherling = Gnoll Ressequido
Gray Render = Dilacerador Cinzento
Graz'zt
Green Abishai = Abishai Verde
Grung Elite Warrior = Guerreiro de Elite Grung
Grung Wildling = Grung Selvagem
Guard Drake = Draco Guardião
Hadrosaurus = Hadrossauro
Hellfire Engine = Máquina do Fogo Infernal
Hobgoblin Devastator = Devastador Hobgoblin
Hobgoblin Iron Shadow = Sombra de Ferro Hobgoblin
Howler = Uivador
Hungry Sorrowsworn = Pesaroso Faminto
Hutijin
Hydroloth
Illusionist Wizard = Mago Ilusionista
Juiblex
Ki-rin
Kobold Dragonshield = Kobold Escudo-de-Dragão
Kobold Inventor = Inventor Kobold
Kobold Scale Sorcerer = Feiticeiro Escamado Kobold
Korred
Kraken Priest = Sacerdote do Kraken
Kruthik Hive Lord = Senhor da Colmeia Kruthik
Leucrotta
Leviathan = Leviatã
Lonely Sorrowsworn = Pesaroso Solitário
Lost Sorrowsworn = Pesaroso Perdido
Male Steeder = Steeder Macho
Martial Arts Adept = Adepto das Artes Marciais
Marut
Master Thief = Mestre Ladrão
Maurezhi
Maw Demon = Demônio Bocarra
Meazel
Meenlock
Merregon
Merrenoloth
Mindwitness = Testemunha Mental
Moloch
Molydeus
Morkoth
Mouth of Grolantor = Boca de Grolantor
Nabassu
Nagpa
Narzugon
Necromancer Wizard = Mago Necromante
Neogi
Neogi Hatchling = Filhote de Neogi
Neogi Master = Mestre Neogi
Neothelid = Neotélido
Nightwalker = Andarilho Noturno
Nilbog
Nupperibo
Oblex Spawn = Cria de Oblex
Ogre Battering Ram = Ogro Aríete
Ogre Bolt Launcher = Ogro Lança-Virotes
Ogre Chain Brute = Ogro Bruto das Correntes
Ogre Howdah = Ogro Liteira
Oinoloth
Orcus
Orthon
Phoenix = Fênix
Quetzalcoatlus = Quetzalcoatlo
Quickling = Ligeirinho
Red Abishai = Abishai Vermelho
Redcap = Barrete Vermelho
Retriever = Recuperador
Rot Troll = Troll Pútrido
Rutterkin
Sacred Statue = Estátua Sagrada
Sea Spawn = Cria do Mar
Shadar-kai Gloom Weaver = Tecelão da Penumbra Shadar-kai
Shadar-kai Shadow Dancer = Dançarino das Sombras Shadar-kai
Shadar-kai Soul Monger = Mercador de Almas Shadar-kai
Shadow Mastiff = Mastim das Sombras
Shadow Mastiff Alpha = Mastim das Sombras Alfa
Shoosuva
Sibriex
Skulk = Esgueirador
Skull Lord = Senhor das Caveiras
Slithering Tracker = Rastreador Rastejante
Spawn of Kyuss = Cria de Kyuss
Spirit Troll = Troll Espiritual
Spring Eladrin = Eladrin da Primavera
Star Spawn Grue = Grue Cria Estelar
Star Spawn Hulk = Colosso Cria Estelar
Star Spawn Larva Mage = Mago Larva Cria Estelar
Star Spawn Mangler = Mutilador Cria Estelar
Star Spawn Seer = Vidente Cria Estelar
Steel Predator = Predador de Aço
Stegosaurus = Estegossauro
Stench Kow = Vaca Fedorenta
Stone Cursed = Amaldiçoado de Pedra
Stone Giant Dreamwalker = Gigante de Pedra Andarilho dos Sonhos
Storm Giant Quintessent = Gigante da Tempestade Quintessente
Summer Eladrin = Eladrin do Verão
Swarm of Cranium Rats = Enxame de Ratos Cranianos
Swarm of Rot Grubs = Enxame de Larvas Pútridas
Sword Wraith Commander = Comandante Aparição da Espada
Sword Wraith Warrior = Guerreiro Aparição da Espada
Tanarukk
Thorny Vegepygmy = Vegepigmeu Espinhoso
Titivilus
Tlincalli
Tortle Druid = Druida Tortle
Transmuter Wizard = Mago Transmutador
Trapper = Armadilheiro
Ulitharid
Vampiric Mist = Névoa Vampírica
Vargouille
Vegepygmy = Vegepigmeu
Vegepygmy Chief = Chefe Vegepigmeu
Velociraptor = Velocirraptor
Venom Troll = Troll Venenoso
Warlock of the Archfey = Bruxo da Arquifada
Warlock of the Fiend = Bruxo do Ínfero
Warlock of the Great Old One = Bruxo do Grande Antigo
Warlord = Senhor da Guerra
Wastrilith
Water Elemental Myrmidon = Mirmidão Elemental da Água
White Abishai = Abishai Branco
Winter Eladrin = Eladrin do Inverno
Wood Woad = Woad de Madeira
Wretched Sorrowsworn = Pesaroso Miserável
Xvart
Xvart Warlock of Raxivort = Bruxo de Raxivort Xvart
Yagnoloth
Yeenoghu
Yeth Hound = Cão de Yeth
Young Kruthik = Kruthik Jovem
Yuan-ti Anathema = Anátema Yuan-ti
Yuan-ti Broodguard = Guarda da Ninhada Yuan-ti
Yuan-ti Mind Whisperer = Sussurrador Mental Yuan-ti
Yuan-ti Nightmare Speaker = Orador de Pesadelos Yuan-ti
Yuan-ti Pit Master = Mestre do Fosso Yuan-ti
Zaratan
Zariel
Zuggtmoy
Black Guard Drake = Draco Guardião Negro
Blue Guard Drake = Draco Guardião Azul
Booyahg Booyahg Booyahg
Booyahg Caster = Conjurador Booyahg
Booyahg Slave of the Archfey = Escravo da Arquifada Booyahg
Booyahg Slave of the Fiend = Escravo do Ínfero Booyahg
Booyahg Slave of the Great Old One = Escravo do Grande Antigo Booyahg
Booyahg Whip = Chicote Booyahg
Booyahg Wielder = Empunhador Booyahg
Green Guard Drake = Draco Guardião Verde
Illithilich = Illitilich
Mind Flayer Psion = Devorador de Mentes Psion
Orc Blade of Ilneval = Orc Lâmina de Ilneval
Orc Claw of Luthic = Orc Garra de Luthic
Orc Hand of Yurtrus = Orc Mão de Yurtrus
Orc Nurtured One of Yurtrus = Orc Nutrido de Yurtrus
Orc Red Fang of Shargaas = Orc Presa Vermelha de Shargaas
Red Guard Drake = Draco Guardião Vermelho
Rothé
Thorny = Espinhoso
White Guard Drake = Draco Guardião Branco
Xvart Speaker = Orador Xvart
Yuan-ti Malison (Type 4) = Malison Yuan-ti (Tipo 4)
Yuan-ti Malison (Type 5) = Malison Yuan-ti (Tipo 5)
Abyssal Wretch = Desgraçado Abissal
Bronze Scout = Batedor de Bronze
Gloom Weaver = Tecelão da Penumbra
Iron Cobra = Naja de Ferro
Oaken Bolter = Atirador de Carvalho
Shadow Dancer = Dançarino das Sombras
Soul Monger = Mercador de Almas
Stone Defender = Defensor de Pedra
The Angry = O Irado
The Hungry = O Faminto
The Lonely = O Solitário
The Lost = O Perdido
The Wretched = O Miserável

# Fizban's Treasury of Dragons
Adult Amethyst Dragon = Dragão de Ametista Adulto
Adult Crystal Dragon = Dragão de Cristal Adulto
Adult Deep Dragon = Dragão das Profundezas Adulto
Adult Emerald Dragon = Dragão de Esmeralda Adulto
Adult Moonstone Dragon = Dragão de Pedra-da-Lua Adulto
Adult Sapphire Dragon = Dragão de Safira Adulto
Adult Topaz Dragon = Dragão de Topázio Adulto
Amethyst Dragon Wyrmling = Filhote de Dragão de Ametista
Amethyst Greatwyrm = Grande Wyrm de Ametista
Ancient Amethyst Dragon = Dragão de Ametista Ancião
Ancient Crystal Dragon = Dragão de Cristal Ancião
Ancient Deep Dragon = Dragão das Profundezas Ancião
Ancient Dragon Turtle = Tartaruga-Dragão Anciã
Ancient Emerald Dragon = Dragão de Esmeralda Ancião
Ancient Moonstone Dragon = Dragão de Pedra-da-Lua Ancião
Ancient Sapphire Dragon = Dragão de Safira Ancião
Ancient Sea Serpent = Serpente Marinha Anciã
Ancient Topaz Dragon = Dragão de Topázio Ancião
Animated Breath = Sopro Animado
Aspect of Bahamut = Aspecto de Bahamut
Aspect of Tiamat = Aspecto de Tiamat
Black Greatwyrm = Grande Wyrm Negro
Blue Greatwyrm = Grande Wyrm Azul
Brass Greatwyrm = Grande Wyrm de Latão
Bronze Greatwyrm = Grande Wyrm de Bronze
Copper Greatwyrm = Grande Wyrm de Cobre
Crystal Dragon Wyrmling = Filhote de Dragão de Cristal
Crystal Greatwyrm = Grande Wyrm de Cristal
Deep Dragon Wyrmling = Filhote de Dragão das Profundezas
Dracohydra = Dracoidra
Draconian Dreadnought = Draconiano Couraçado
Draconian Foot Soldier = Draconiano Soldado de Infantaria
Draconian Infiltrator = Draconiano Infiltrador
Draconian Mage = Draconiano Mago
Draconian Mastermind = Draconiano Mentor
Draconic Shard = Fragmento Dracônico
Draconic Spirit = Espírito Dracônico
Dragon Blessed = Abençoado pelo Dragão
Dragon Chosen = Escolhido do Dragão
Dragon Speaker = Orador do Dragão
Dragon Turtle Wyrmling = Filhote de Tartaruga-Dragão
Dragonblood Ooze = Gosma de Sangue de Dragão
Dragonbone Golem = Golem de Osso de Dragão
Dragonborn of Bahamut = Draconato de Bahamut
Dragonborn of Sardior = Draconato de Sardior
Dragonborn of Tiamat = Draconato de Tiamat
Dragonflesh Abomination = Abominação de Carne de Dragão
Dragonflesh Grafter = Enxertador de Carne de Dragão
Dragonnel = Dragonel
Egg Hunter Adult = Caçador de Ovos Adulto
Egg Hunter Hatchling = Filhote de Caçador de Ovos
Elder Brain Dragon = Dragão Cérebro Ancião
Emerald Dragon Wyrmling = Filhote de Dragão de Esmeralda
Emerald Greatwyrm = Grande Wyrm de Esmeralda
Eyedrake = Dracolho
Gem Stalker = Espreitador de Gemas
Ghost Dragon = Dragão Fantasma
Giant Canary = Canário Gigante
Gold Greatwyrm = Grande Wyrm de Ouro
Green Greatwyrm = Grande Wyrm Verde
Hoard Mimic = Mímico do Tesouro
Hoard Scarab = Escaravelho do Tesouro
Hollow Dragon = Dragão Oco
Liondrake = Dracoleão
Metallic Peacekeeper = Pacificador Metálico
Metallic Warbler = Gorjeador Metálico
Moonstone Dragon Wyrmling = Filhote de Dragão de Pedra-da-Lua
Red Greatwyrm = Grande Wyrm Vermelho
Sapphire Dragon Wyrmling = Filhote de Dragão de Safira
Sapphire Greatwyrm = Grande Wyrm de Safira
Silver Greatwyrm = Grande Wyrm de Prata
Swarm of Hoard Scarabs = Enxame de Escaravelhos do Tesouro
Topaz Dragon Wyrmling = Filhote de Dragão de Topázio
Topaz Greatwyrm = Grande Wyrm de Topázio
White Greatwyrm = Grande Wyrm Branco
Young Amethyst Dragon = Dragão de Ametista Jovem
Young Crystal Dragon = Dragão de Cristal Jovem
Young Deep Dragon = Dragão das Profundezas Jovem
Young Dragon Turtle = Tartaruga-Dragão Jovem
Young Emerald Dragon = Dragão de Esmeralda Jovem
Young Moonstone Dragon = Dragão de Pedra-da-Lua Jovem
Young Sapphire Dragon = Dragão de Safira Jovem
Young Sea Serpent = Serpente Marinha Jovem
Young Topaz Dragon = Dragão de Topázio Jovem

# Bigby Presents: Glory of the Giants
Aerosaur = Aerossauro
Altisaur = Altissauro
Bag Jelly = Geleia-Saco
Barrowghast = Fantasma de Túmulo
Cairnwight = Corpo Seco do Marco
Ceratops = Ceratopo
Cinder Hulk = Colosso de Cinzas
Cloud Giant Destiny Gambler = Gigante das Nuvens Apostador do Destino
Cloud Giant of Evil Air = Gigante das Nuvens do Ar Maligno
Cradle of the Cloud Scion = Berço do Herdeiro das Nuvens
Cradle of the Fire Scion = Berço do Herdeiro do Fogo
Cradle of the Frost Scion = Berço do Herdeiro do Gelo
Cradle of the Hill Scion = Berço do Herdeiro da Colina
Cradle of the Stone Scion = Berço do Herdeiro de Pedra
Cradle of the Storm Scion = Berço do Herdeiro da Tempestade
Death Giant Reaper = Gigante da Morte Ceifador
Death Giant Shrouded One = Gigante da Morte Amortalhado
Dust Hulk = Colosso de Poeira
Echo of Demogorgon = Eco de Demogorgon
Ettin Ceremorph = Ettin Ceremorfo
Fensir Devourer = Fensir Devorador
Fensir Skirmisher = Fensir Escaramuçador
Firbolg Primeval Warden = Firbolg Guardião Primevo
Firbolg Wanderer = Firbolg Andarilho
Fire Giant Forgecaller = Gigante do Fogo Chamador da Forja
Fire Giant of Evil Fire = Gigante do Fogo do Fogo Maligno
Fire Hellion = Infernal de Fogo
Firegaunt = Espectro de Fogo
Flesh Colossus = Colosso de Carne
Fomorian Deep Crawler = Fomoriano Rastejador das Profundezas
Fomorian Noble = Fomoriano Nobre
Fomorian Warlock of the Dark = Fomoriano Bruxo da Escuridão
Frost Giant Ice Shaper = Gigante do Gelo Moldador de Gelo
Frost Giant of Evil Water = Gigante do Gelo da Água Maligna
Frostmourn = Luto Gélido
Fury of Kostchtchie = Fúria de Kostchtchie
Gargantua = Gargântua
Giant Child = Criança Gigante
Giant Goose = Ganso Gigante
Giant Lynx = Lince Gigante
Giant Ox = Boi Gigante
Giant Ram = Carneiro Gigante
Giant Tick = Carrapato Gigante
Gigant = Gigante Primordial
Goliath Giant-Kin = Golias Parente dos Gigantes
Grinning Cat = Gato Sorridente
Hill Giant Avalancher = Gigante da Colina Avalanche
Lightning Hulk = Colosso de Relâmpagos
Maw of Yeenoghu = Bocarra de Yeenoghu
Mist Hulk = Colosso de Névoa
Mud Hulk = Colosso de Lama
Regisaur = Regissauro
Rime Hulk = Colosso de Geada
Runic Colossus = Colosso Rúnico
Scion of Grolantor = Herdeiro de Grolantor
Scion of Memnor = Herdeiro de Memnor
Scion of Skoraeus = Herdeiro de Skoraeus
Scion of Stronmaus = Herdeiro de Stronmaus
Scion of Surtur = Herdeiro de Surtur
Scion of Thrym = Herdeiro de Thrym
Spectral Cloud = Nuvem Espectral
Spotted Lion = Leão Malhado
Stalker of Baphomet = Espreitador de Baphomet
Stone Giant of Evil Earth = Gigante de Pedra da Terra Maligna
Stone Giant Rockspeaker = Gigante de Pedra Orador das Rochas
Storm Crab = Caranguejo da Tempestade
Storm Giant Tempest Caller = Gigante da Tempestade Chamador de Tormentas
Storm Herald = Arauto da Tempestade
Tempest Spirit = Espírito da Tormenta
Titanothere = Titanotério
Troll Amalgam = Amálgama de Troll
Troll Mutate = Troll Mutante

# Spelljammer: Adventures in Space
Aartuk Elder = Aartuk Ancião
Aartuk Starhorror = Aartuk Horror Estelar
Aartuk Weedling = Aartuk Brotinho
Adult Lunar Dragon = Dragão Lunar Adulto
Adult Solar Dragon = Dragão Solar Adulto
Ancient Lunar Dragon = Dragão Lunar Ancião
Ancient Solar Dragon = Dragão Solar Ancião
Astral Elf Aristocrat = Elfo Astral Aristocrata
Astral Elf Commander = Elfo Astral Comandante
Astral Elf Honor Guard = Elfo Astral Guarda de Honra
Astral Elf Star Priest = Elfo Astral Sacerdote Estelar
Astral Elf Warrior = Elfo Astral Guerreiro
B'rohg
Braxat
Brown Scavver = Scavver Marrom
Chwinga Astronaut = Chwinga Astronauta
Cosmic Horror = Horror Cósmico
Dohwar
Esthetic = Estético
Eye Monger = Mercador de Olhos
Feyr
Gaj
Giant Space Hamster = Hamster Espacial Gigante
Giff Shipmate = Giff Tripulante
Giff Shock Trooper = Giff Tropa de Choque
Giff Warlord = Giff Senhor da Guerra
Githyanki Buccaneer = Bucaneiro Githyanki
Githyanki Star Seer = Vidente Estelar Githyanki
Githyanki Xenomancer = Xenomante Githyanki
Gray Scavver = Scavver Cinzento
Hadozee Explorer = Hadozee Explorador
Hadozee Shipmate = Hadozee Tripulante
Hadozee Warrior = Hadozee Guerreiro
Jammer Leech = Sanguessuga de Leme
Kindori
Lunar Dragon Wyrmling = Filhote de Dragão Lunar
Megapede = Megápode
Mercane
Murder Comet = Cometa Assassino
Neh-thalggu
Neogi Hatchling Swarm = Enxame de Filhotes de Neogi
Neogi Pirate = Pirata Neogi
Neogi Void Hunter = Caçador do Vazio Neogi
Night Scavver = Scavver Noturno
Plasmoid Boss = Chefe Plasmoide
Plasmoid Explorer = Explorador Plasmoide
Plasmoid Warrior = Guerreiro Plasmoide
Psurlon
Psurlon Leader = Líder Psurlon
Psurlon Ringer = Psurlon Imitador
Reigar
Solar Dragon Wyrmling = Filhote de Dragão Solar
Space Clown = Palhaço Espacial
Space Eel = Enguia Espacial
Space Guppy = Guppy Espacial
Space Hamster = Hamster Espacial
Space Mollymawk = Albatroz Espacial
Space Swine = Porco Espacial
Ssurran Defiler = Profanador Ssurran
Ssurran Poisoner = Envenenador Ssurran
Starlight Apparition = Aparição da Luz Estelar
Thri-kreen Gladiator = Gladiador Thri-kreen
Thri-kreen Hunter = Caçador Thri-kreen
Thri-kreen Mystic = Místico Thri-kreen
Vampirate = Vampirata
Vampirate Captain = Capitão Vampirata
Vampirate Mage = Mago Vampirata
Void Scavver = Scavver do Vazio
Young Lunar Dragon = Dragão Lunar Jovem
Young Solar Dragon = Dragão Solar Jovem
Zodar

# Criaturas invocadas por magias e características
Aberrant Spirit = Espírito Aberrante
Adult Red Dracolich = Dracolich Vermelho Adulto
Beast of the Land = Fera da Terra
Beast of the Sea = Fera do Mar
Beast of the Sky = Fera do Céu
Bestial Spirit = Espírito Bestial
Celestial Spirit = Espírito Celestial
Construct Spirit = Espírito Constructo
Dancing Item = Item Dançante
Elemental Spirit = Espírito Elemental
Fey Spirit = Espírito Feérico
Fiendish Spirit = Espírito Ínfero
Juvenile Mimic = Mímico Juvenil
Mighty Servant of Leuk-o = Servo Poderoso de Leuk-o
Reflection = Reflexo
Shadow Spirit = Espírito Sombrio
Undead Spirit = Espírito Morto-Vivo
Wildfire Spirit = Espírito do Fogo Selvagem
Animated Object = Objeto Animado
Otherworldly Steed = Corcel Transcendental
Animated Coffin = Caixão Animado
Dinosaur Spirit = Espírito Dinossauro
Plant Spirit = Espírito Vegetal
Reaper Spirit = Espírito Ceifador
Dryad Spirit = Espírito de Dríade

# Outros livros e aventuras (nomes de personagens ficam no original)
Factol Skall = Factol Skall
Heralds of Dust Exorcist = Exorcista dos Arautos do Pó
Fiendish Icon = Ícone Ínfero
Harvester Devil = Diabo Ceifador
Speaker Devil = Diabo Orador
Vampire Infernalist = Vampiro Infernalista
Vampire Warden = Vampiro Carcereiro
Ancient Deep Crow = Corvo das Profundezas Ancião
Auspicia Dran
Brahma Lutier
Chaos Quadrapod = Quadrápode do Caos
Clockwork Dragon = Dragão Mecânico
Deep Crow = Corvo das Profundezas
Donaar Blit'zen
Flabbergast
Jim Darkmagic
K'thriss Drow'b
Keg Robot = Robô Barril
Môrgæn
Oak Truestrike
Omin Dran
Pendragon Beestinger
Phoenix Anvil
Portentia Dran
Prophetess Dran = Profetisa Dran
Rosie Beestinger
Splugoth the Returned = Splugoth, o Retornado
Viari
Walnut Dankgrass
Giant Zombie Constrictor Snake = Jiboia Zumbi Gigante
Hamish Hewland
Kyrilla, Accursed Gorgon = Kyrilla, Górgona Amaldiçoada
Skeletal Horror = Horror Esquelético
Mercenary Envoy = Enviado Mercenário
Tyreus, Illusionist = Tyreus, Ilusionista
Exul
Malivar
Greater Shadow Horror = Horror das Sombras Maior
Morwena Veilmist
Usagt
Abjurer Archmage = Arquimago Abjurador
Baelnorn
Conjurer Archmage = Arquimago Conjurador
Darkenbeast = Fera Sombria
Diviner Archmage = Arquimago Adivinhador
Enchanter Archmage = Arquimago Encantador
Evoker Archmage = Arquimago Evocador
Groundling Grunt = Soldado Rasteiro
Groundling Slayer = Matador Rasteiro
Groundling Stalker = Espreitador Rasteiro
Illusionist Archmage = Arquimago Ilusionista
Living Cone of Cold = Cone de Frio Vivo
Living Thunderwave = Onda Trovejante Viva
Living Vitriolic Sphere = Esfera Vitriólica Viva
Necromancer Archmage = Arquimago Necromante
Spellguard = Guarda Arcano
Taisus
Transmuter Archmage = Arquimago Transmutador
Venger
Abveku
Arisen Sarrukh = Sarrukh Reerguido
Rendelith
Sarrukh Tyrant = Sarrukh Tirano
Szass Tam
Xelnene Thrul
Big Water Slurpent = Serpente-Sugadora Grande da Água
Birdsquirrel = Esquilo-Pássaro
Boontu Monkey = Macaco Boontu
Crystal Cave Merfolk = Tritão da Caverna de Cristal
Dankwood Hag = Bruxa de Dankwood
Dum-Dum Goblin = Goblin Dum-Dum
Great Kroom, Purple Worm = Grande Kroom, Verme Púrpura
Hangry Otyugh = Otyugh Mal-Humorado de Fome
Saleeth the Couatl = Saleeth, o Couatl
Abyssal Chicken = Galinha Abissal
Amrik Vanthampur
Archduke Zariel of Avernus = Arquiduquesa Zariel de Avernus
Arkhan the Cruel = Arkhan, o Cruel
Bel
Bitter Breath = Sopro Amargo
Black Gauntlet of Bane = Manopla Negra de Bane
Bone Whelk = Búzio de Osso
Burney the Barber = Burney, o Barbeiro
Chukka
Clonk
Crokek'toeck
Death's Head of Bhaal = Cabeça da Morte de Bhaal
Duke Thalamra Vanthampur = Duquesa Thalamra Vanthampur
Elliach
Feonor
Fiendish Flesh Golem = Golem de Carne Ínfero
Fist of Bane = Punho de Bane
Flying Dagger = Adaga Voadora
Gideon Lightward
Harkina Hunt
Hellwasp = Vespa Infernal
Hellwasp Grub = Larva de Vespa Infernal
Hollyphant = Azevinfante
Iron Consul = Cônsul de Ferro
Kostchtchie
Krull
Lulu
Mad Maggie = Maggie Louca
Mahadi the Rakshasa = Mahadi, o Rakshasa
Master of Souls = Mestre das Almas
Mortlock Vanthampur
Necromite of Myrkul = Necromita de Myrkul
Necrotic Centipede = Centopeia Necrótica
Night Blade = Lâmina Noturna
Nine-Fingers Keene = Keene Nove-Dedos
Peacock = Pavão
Princeps Kovik = Príncipe Kovik
Raggadragga
Reaper of Bhaal = Ceifador de Bhaal
Rilsa Rael
Skeletal Rats = Ratos Esqueléticos
Skull Lasher of Myrkul = Açoitador de Crânios de Myrkul
Smiler the Defiler = Sorridente, o Profanador
Sylvira Savikas
Thavius Kreeg
Thurstwell Vanthampur
Torogar Steelfist = Torogar Punho-de-Aço
Traxigor
Tressym
Ulder Ravengard
Undead Tree = Árvore Morta-Viva
Advanced Detention Drone = Drone de Detenção Avançado
Ambitious Assassin = Assassino Ambicioso
Animated Armor Detention Drone = Drone de Detenção Armadura Animada
Aspirant of the Comet = Aspirante do Cometa
Asteria
Aurnozci
Boss Augustus = Chefe Augustus
Boss Delour = Chefe Delour
Breath Drinker = Bebedor de Fôlego
Brusipha
Deck Defender = Defensor do Convés
Enchanting Infiltrator = Infiltrador Encantador
Euryale = Euríale
Fate Hag = Bruxa do Destino
Gremorly's Ghost = Fantasma de Gremorly
Grim Champion of Bloodshed = Campeão Sinistro do Derramamento de Sangue
Grim Champion of Desolation = Campeão Sinistro da Desolação
Grim Champion of Pestilence = Campeão Sinistro da Pestilência
Harrow Hawk = Falcão Atormentador
Harrow Hound = Cão Atormentador
Helmed Horror Detention Drone = Drone de Detenção Horror Elmado
Hierophant Medusa = Medusa Hierofante
Hierophant of the Comet = Hierofante do Cometa
Hulgaz
Initiate of the Comet = Iniciado do Cometa
Living Portent = Presságio Vivo
Malaxxix
Minotaur Archaeologist = Minotauro Arqueólogo
Minotaur Infiltrator = Minotauro Infiltrador
Oddlewin
Otherworldly Corrupter = Corruptor Transcendental
Pazrodine
Quadrone Detention Drone = Drone de Detenção Quadrone
Riffler = Folheador
Ruin Spider = Aranha das Ruínas
Sir Jared
Solar Bastion Knight = Cavaleiro do Bastião Solar
Talon Beast = Fera de Garras
Veiled Presence = Presença Velada
Werevulture = Homem-Abutre
Animated Chained Library = Biblioteca Acorrentada Animada
Arrant Quill = Pena Rematada
Bak Mei
Canopic Golem = Golem Canópico
Chwinga
Cloud Giant Ghost = Fantasma de Gigante das Nuvens
Constructed Commoner = Plebeu Construído
Corrupted Avatar of Lurue = Avatar Corrompido de Lurue
Dragon Tortoise = Tartaruga-Dragão
Faerl
Fungal Servant = Servo Fúngico
Gingwatzim
Grippli Warrior = Guerreiro Grippli
Hag of the Fetid Gaze = Bruxa do Olhar Fétido
Immortal Lotus Monk = Monge do Lótus Imortal
Jade Tigress = Tigresa de Jade
K'Tulah
Kharbek
Kiddywidget
Lichen Lich = Lich Líquen
Lightning Golem = Golem de Relâmpago
Master Sage = Mestre Sábio
Miirym
Mimic Chair = Cadeira Mímica
Naiad = Náiade
Nintra Siotta
Ogruhl
Parasite-infested Behir = Behir Infestado de Parasitas
Ram Sugar
Sapphire Sentinel = Sentinela de Safira
Shemshime
Skitterwidget
Steel Crane = Grou de Aço
Storm Giant Skeleton = Esqueleto de Gigante da Tempestade
Swarm of Animated Books = Enxame de Livros Animados
Valin Sarnaster
Varnyr
Wood Elf Wizard = Mago Elfo da Floresta
Zikran
Zikzokrishka
Abigor
Aeshma
Affliction Devil (Kocrachon) = Diabo da Aflição (Kocrachon)
Anacreda
Anagwendol
Animated Furniture = Mobília Animada
Asmodeus
Avatar of Baalzebul = Avatar de Baalzebul
Awful Fisher = Pescador Terrível
Ayperobo Swarm = Enxame Ayperobo
Baalzebul
Barachiel
Belial
Brother Adramalech = Irmão Adramalech
Brother Morax = Irmão Morax
Buer
Corruption Devil (Paeliryon) = Diabo da Corrupção (Paeliryon)
Demon Ichor = Icor Demoníaco
Devorastus
Dispater
Displacer Fiend = Ínfero Deslocador
Ekengarik
Eriflamme
Fiendish Formian = Formiano Ínfero
Fierna
Fire Kraken = Kraken de Fogo
Frozen Golem = Golem Congelado
Glasya
Greater Tyrant Shadow = Sombra Tirana Maior
Grotesque Tentacle = Tentáculo Grotesco
Halog
Hellcat (Bezekira) = Gato Infernal (Bezekira)
Icy Simulacrum = Simulacro Gelado
Jenevere
Koh Tam
Kuo-toa Heretic = Herege Kuo-toa
Lesser Tyrant Shadow = Sombra Tirana Menor
Levistus
Maelephant Nomad = Maelefante Nômade
Mammon
Mephistopheles = Mefistófeles
Miasmorne
Oneirovore = Oneirívoro
Pain Devil (Excruciarch) = Diabo da Dor (Excruciarca)
Ramius
Regular Orthoclath = Ortoclath Comum
Rimmon
Sarevok
Shredwing = Asa-Retalhadora
Slayer = Matador
Styx Dragon = Dragão do Estige
Tiax
Tyrant Shadow = Sombra Tirana
Vorvolaka
Waeloquay
War Devil = Diabo da Guerra
Zagum
Zythan

# Curse of Strahd
Amber Golem = Golem de Âmbar
Anastrasya Karelova
Animated Halberd = Alabarda Animada
Arabelle
Armored Saber-Toothed Tiger = Tigre-Dentes-de-Sabre Encouraçado
Arrigal
Baba Lysaga
Baba Lysaga's Creeping Hut = Cabana Rastejante de Baba Lysaga
Baron Vargas Vallakovich = Barão Vargas Vallakovich
Barovian Commoner = Plebeu Baroviano
Barovian Scout = Batedor Baroviano
Barovian Witch = Bruxa Baroviana
Beucephalus
Bluto Krogarov
Bray Martikov
Brom Martikov
Broom of Animated Attack = Vassoura de Ataque Animada
Cat Skeleton = Esqueleto de Gato
Clovin Belview
Cyrus Belview
Danika Dorakova
Davian Martikov
Distended Corpse = Cadáver Inchado
Donavich
Doru
Emil Toranescu
Escher
Exethanter
Ezmerelda d'Avenir
Gadof Blinsky
Gertruda
Guardian Portrait = Retrato Guardião
Helga Ruvak
Henrik van der Voort
Hungry Ghast = Lívido Faminto
Ireena Kolyana
Ismark Kolyanovich
Izek Strazni
Kasimir Velikov
Kiril Stoyanovich
Lady Fiona Wachter
Lady Lydia Petrovna
Lief Lipsiege
Ludmilla Vilisevic
Luvash
Mad Mary = Mary Louca
Madam Eva = Madame Eva
Majesto
Marzena Belview
Milivoj
Mishka Belview
Mongrelfolk = Povo Mestiço
Morgantha
Nikolai Wachter
Otto Belview
Parriwimple
Patrina Velikovna
Phantom Warrior = Guerreiro Fantasma
Phantom Warrior (Archer) = Guerreiro Fantasma (Arqueiro)
Piccolo
Pidlwick II
Rahadin
Rictavio
Rosavalda "Rose" Durst
Sangzor
Savid
Sir Godfrey Gwilym
Snow Maiden = Donzela da Neve
Stanimir
Stella Wachter
Strahd von Zarovich
Strahd Zombie = Zumbi de Strahd
Strahd's Animated Armor = Armadura Animada de Strahd
Szoldar Szoldarovich
The Abbot = O Abade
The Mad Mage of Mount Baratok = O Mago Louco do Monte Baratok
Thornboldt "Thorn" Durst
Urwin Martikov
Vasilka
Victor Vallakovich
Vilnius
Vistana Assassin = Assassino Vistana
Vistana Bandit = Bandido Vistana
Vistana Bandit Captain = Capitão Bandido Vistana
Vistana Commoner = Plebeu Vistana
Vistana Guard = Guarda Vistana
Vistana Spy = Espião Vistana
Vistana Thug = Brutamontes Vistana
Vladimir Horngaard
Volenta Popofsky
Walking Corpse = Cadáver Ambulante
Yevgeni Krushkin
Young Wereraven = Homem-Corvo Jovem
Zuleika Toranescu
Zygfrek Belview

# Outras aventuras
Aboleth Spawn = Cria de Aboleth
Agathe Silverspoon
Aloysia Telfan
Alyxian Aboleth = Aboleth Alyxian
Alyxian the Absolved = Alyxian, o Absolvido
Alyxian the Callous = Alyxian, o Insensível
Alyxian the Dispossessed = Alyxian, o Despojado
Alyxian the Hunter = Alyxian, o Caçador
Alyxian the Tormented = Alyxian, o Atormentado
Animated Glass Statue = Estátua de Vidro Animada
Aradrine the Owl = Aradrine, a Coruja
Ashann
Ayo Jabe (Tier 1) = Ayo Jabe (Patamar 1)
Ayo Jabe (Tier 2) = Ayo Jabe (Patamar 2)
Ayo Jabe (Tier 3) = Ayo Jabe (Patamar 3)
Celeste
Corrupted Giant Shark = Tubarão Gigante Corrompido
Dancing Flame = Chama Dançante
Death Embrace = Abraço da Morte
Dermot Wurder (Tier 1) = Dermot Wurder (Patamar 1)
Dermot Wurder (Tier 2) = Dermot Wurder (Patamar 2)
Dermot Wurder (Tier 3) = Dermot Wurder (Patamar 3)
Fiendish Orc = Orc Ínfero
Foghome
Galeokaerda
Galsariad Ardyth (Tier 1) = Galsariad Ardyth (Patamar 1)
Galsariad Ardyth (Tier 2) = Galsariad Ardyth (Patamar 2)
Galsariad Ardyth (Tier 3) = Galsariad Ardyth (Patamar 3)
Gryz Alakritos
Insight Acuere
Irvan Wastewalker (Tier 1) = Irvan Wastewalker (Patamar 1)
Irvan Wastewalker (Tier 2) = Irvan Wastewalker (Patamar 2)
Irvan Wastewalker (Tier 3) = Irvan Wastewalker (Patamar 3)
James Cryon
Jamil A'alithiya
Koris
Laurin Ophidas
Light Devourer = Devorador de Luz
Maggie Keeneyes (Tier 1) = Maggie Keeneyes (Patamar 1)
Maggie Keeneyes (Tier 2) = Maggie Keeneyes (Patamar 2)
Maggie Keeneyes (Tier 3) = Maggie Keeneyes (Patamar 3)
Marisa
Meri
Monastic High Curator = Alto Curador Monástico
Monastic Infiltrator = Infiltrador Monástico
Monastic Operative = Agente Monástico
Moonshark = Tubarão Lunar
Occult Extollant = Exaltador Oculto
Occult Initiate = Iniciado Oculto
Occult Silvertongue = Língua de Prata Oculto
Olara
Perigee = Perigeu
Prolix Yusaf
Ruidium Elephant = Elefante de Ruídio
Scholarly Agent = Agente Erudito
Scholarly Excavator = Escavador Erudito
Scholarly Mastermind = Mentor Erudito
Scribble = Rabisco
Scuttling Serpentmaw = Bocarra-de-Serpente Saltitante
Shira
Skeletal Bloodfin = Barbatana-Sangrenta Esquelética
Slithering Bloodfin = Barbatana-Sangrenta Rastejante
Sorrowfish = Peixe-Pesar
Swarm of Sorrowfish = Enxame de Peixes-Pesar
Verin Thelyss
Xot
Young Horizonback Tortoise = Tartaruga Dorso-do-Horizonte Jovem
Ebondeath = Morte de Ébano
Expert = Especialista
Spellcaster (Healer) = Conjurador (Curandeiro)
Spellcaster (Mage) = Conjurador (Mago)
Spellcaster = Conjurador
Warrior = Guerreiro
Anchorite of Talos = Anacoreta de Talos
Don-Jon Raskin
Falcon the Hunter = Falcão, o Caçador
Gorthok the Thunder Boar = Gorthok, o Javali do Trovão
Rock Gnome Recluse = Gnomo das Rochas Recluso
Skeletal Riding Horse = Cavalo de Montaria Esquelético
Pech
Yarnspinner = Fiandeiro
Fume Drake = Draco de Fumaça
Kobold Tinkerer = Kobold Inventor
Merrow Extortionist = Merrow Extorsionário
Myla
Runara
Sinensa
Spore Servant Octopus = Polvo Servo de Esporos
Tarak
Varnoth
Bubba Wugga
Amelia Ghallen
Andir Valmakos
Anhkolox
Aurak Draconian = Draconiano Aurak
Ayik Ur
Baaz Draconian = Draconiano Baaz
Bakaris the Younger = Bakaris, o Jovem
Bakaris Uth Estide
Becklin Uth Viharin
Belephaion
Bozak Draconian = Draconiano Bozak
Captain Hask = Capitão Hask
Caradoc
Clystran
Cudgel Ironsmile
Dalamar
Darrett Highwater
Demelin
Dracophage Subject = Cobaia Dracófaga
Dragon Army Dragonnel = Dragonel do Exército Dragão
Dragon Army Officer = Oficial do Exército Dragão
Dragon Army Soldier = Soldado do Exército Dragão
Durstan Rial
Duskwalker = Andarilho do Crepúsculo
Fewmaster Gholcag = Mestre de Tropa Gholcag
Greater Death Dragon = Dragão da Morte Maior
Hrigg Roundrook
Hulking Shadow = Sombra Gigantesca
Ignia
Incomplete Dragon Skeleton = Esqueleto de Dragão Incompleto
Iriad
Ishvern
Istarian Drone = Drone Istariano
Jeyev Veldrews
Kalaman Soldier = Soldado de Kalaman
Kansaldi Fire-Eyes = Kansaldi Olhos-de-Fogo
Kapak Draconian = Draconiano Kapak
Karavarix
Kender Skirmisher = Escaramuçador Kender
Leedara
Lesser Death Dragon = Dragão da Morte Menor
Levna Drakehorn
Lohezet
Lord Soth
Lorry Wanwillow
Raven Uth Vogler
Red Ruin = Ruína Vermelha
Sarlamir
Sea Elf Scout = Batedor Elfo do Mar
Sivak Draconian = Draconiano Sivak
Skeletal Knight = Cavaleiro Esquelético
Tatina Rookledust
Tem Temble
Undead Soldier = Soldado Morto-Vivo
Virruza
Wasteland Dragonnel = Dragonel dos Ermos
Wersten Kern
Wyhan

# Eberron
Boromar Smuggler = Contrabandista Boromar
Boromar Underboss = Subchefe Boromar
Cannith Artificer = Artífice Cannith
Daask Bruiser = Brigão Daask
Daask Raider = Saqueador Daask
Dreaming Dark Infiltrator = Infiltrador do Sonho Sombrio
Dreaming Dark Mindkiller = Mata-Mentes do Sonho Sombrio
Emerald Claw Commander = Comandante da Garra Esmeralda
Emerald Claw Knight = Cavaleiro da Garra Esmeralda
Ghallanda Troubleshooter = Solucionador Ghallanda
Jorasco Medic = Médico Jorasco
Kundarak Warden = Guardião Kundarak
Lyrandar Scion = Herdeiro Lyrandar
Medani Inquisitive = Inquisitivo Medani
Orien Enforcer = Executor Orien
Sentinel Marshal = Marechal Sentinela
Shadow-Marked Agent = Agente Marcado pela Sombra
Sivis Scribe = Escriba Sivis
Tarkanan Marauder = Saqueador Tarkanan
Tarkanan Ruffian = Rufião Tarkanan
Tharashk Hunter = Caçador Tharashk
Umbragen Shadow Walker = Andarilho das Sombras Umbragen
Vadalis Heir = Herdeiro Vadalis
Vulkoori Stingblade = Lâmina-Ferrão Vulkoori
Vulkoori Venom Priest = Sacerdote do Veneno Vulkoori
Belashyrra
Bone Knight = Cavaleiro de Osso
Clawfoot = Pé-de-Garra
Corrin Delmaco
Dolgaunt
Dolgrim
Dusk Hag = Bruxa do Crepúsculo
Dyrrn
Expeditious Messenger = Mensageiro Expedito
Fastieth
Garra
Hashalaq Quori = Quori Hashalaq
Inspired = Inspirado
Iron Defender = Defensor de Ferro
Kalaraq Quori = Quori Kalaraq
Karrnathi Undead Soldier = Soldado Morto-Vivo Karrnathi
Lady Illmarrow
Living Burning Hands = Mãos Flamejantes Vivas
Living Cloudkill = Névoa Mortal Viva
Living Lightning Bolt = Relâmpago Vivo
Magewright = Artesão Arcano
Mordakhesh
Radiant Idol = Ídolo Radiante
Rak Tulkhesh
Sergeant = Sargento
Sul Khatesh
Tarkanan Assassin = Assassino Tarkanan
The Lord of Blades = O Senhor das Lâminas
Tsucora Quori = Quori Tsucora
Undying Councilor = Conselheiro Imortal
Undying Soldier = Soldado Imortal
Valenar Hawk = Falcão Valenar
Valenar Hound = Cão Valenar
Valenar Steed = Corcel Valenar
Warforged Colossus = Colosso Forjado Bélico
Warforged Soldier = Soldado Forjado Bélico
Warforged Titan = Titã Forjado Bélico
Zakya Rakshasa = Rakshasa Zakya

# Explorer's Guide to Wildemount
Aeorian Absorber = Absorvedor Aeoriano
Aeorian Nullifier = Anulador Aeoriano
Aeorian Reverser = Reversor Aeoriano
Allowak Abominable Yeti = Yeti Abominável de Allowak
Allowak Yeti = Yeti de Allowak
Animated Knife = Faca Animada
Animated Tree = Árvore Animada
Blood Hunter = Caçador de Sangue
Bol'bara
Bristled Moorbounder = Saltador do Pântano Eriçado
Core Spawn Crawler = Rastejador Cria do Núcleo
Core Spawn Emissary = Emissário Cria do Núcleo
Core Spawn Seer = Vidente Cria do Núcleo
Core Spawn Worm = Verme Cria do Núcleo
Damaged Flesh Golem = Golem de Carne Danificado
Ferol Sal
Frost Giant Zombie = Zumbi de Gigante do Gelo
Frost Worm = Verme do Gelo
Gearkeeper Construct = Constructo Guardião das Engrenagens
Gloomstalker = Espreitador da Penumbra
Guardian Wolf = Lobo Guardião
Horizonback Tortoise = Tartaruga Dorso-do-Horizonte
Hulil Lutan
Husk Zombie = Zumbi Casca
Ishel
Karkethzerethzerus, the Sable Despoiler = Karkethzerethzerus, o Saqueador Negro
Kobold Underling = Kobold Subalterno
Merrow Shallowpriest = Merrow Sacerdote das Águas Rasas
Moorbounder = Saltador do Pântano
Mossback Steward = Administrador Dorso-de-Musgo
Nergaliid
Ogre Lord Buhfal II = Senhor Ogro Buhfal II
Old Croaker = Velho Coaxador
Oracs the Enduring = Oracs, o Persistente
Parson Pellinost = Pároco Pellinost
Raegrin Mau
Sahuagin Warlock of Uk'otoa = Sahuagin Bruxo de Uk'otoa
Sea Fury = Fúria do Mar
Shadowghast = Lívido das Sombras
Sharkbody Abomination = Abominação Corpo-de-Tubarão
Sken Zabriss
Skr'a S'orsk
Swarm of Undead Snakes = Enxame de Cobras Mortas-Vivas
Swavain Basilisk = Basilisco Swavain
Three Earrings = Três Brincos
Udaak
Vox Seeker = Buscador Vox
Yinra Emberwind

# Forgotten Realms
Adult Spirit Dragon = Dragão Espiritual Adulto
Ancient Spirit Dragon = Dragão Espiritual Ancião
Aranea = Arânea
Beast of Malar = Fera de Malar
Biha Babir
Cultist of Bane = Cultista de Bane
Cultist of Bhaal = Cultista de Bhaal
Cultist of Myrkul = Cultista de Myrkul
Dead Three Scion = Herdeiro dos Três Mortos
Domestic Wonder = Maravilha Doméstica
Drow Elite Warrior of Lolth = Guerreiro de Elite Drow de Lolth
Drow Mage of Lolth = Mago Drow de Lolth
Drow of Lolth = Drow de Lolth
Flying Wonder = Maravilha Voadora
Karas Chembryl
Manshoon
Nimblewright Guard = Guarda Ágil Mecânico
Nimblewright Hulk = Colosso Ágil Mecânico
Nimblewright Steed = Corcel Ágil Mecânico
Phaerimm Agent = Agente Phaerimm
Phaerimm Hatchling = Filhote de Phaerimm
Polar Serpent = Serpente Polar
Queen Forfallen = Rainha Decaída
Rusted Behemoth = Beemote Enferrujado
Rusted Berserker = Berserker Enferrujado
Rusted Wyrm = Wyrm Enferrujado
Sammaster (Dracolich Form) = Sammaster (Forma de Dracolich)
Sammaster (Lich Form) = Sammaster (Forma de Lich)
Spirit Dragon Wyrmling = Filhote de Dragão Espiritual
Spore of Moander = Esporo de Moander
Swanmay = Donzela-Cisne
Valindra Shadowmantle
Werewyvern = Homem-Serpe
Young Spirit Dragon = Dragão Espiritual Jovem
Zhentilar Paladin of Bane = Paladino de Bane Zhentilar
Zhentilar Soldier = Soldado Zhentilar
Zlan

# Ravnica
Anarch = Anarquista
Archon of the Triumvirate = Arconte do Triunvirato
Arclight Phoenix = Fênix do Arco Voltaico
Aurelia
Battleforce Angel = Anjo da Força de Batalha
Biomancer = Biomante
Blistercoil Weird = Estranho Espiral-Bolhosa
Blood Drinker Vampire = Vampiro Bebedor de Sangue
Blood Witch = Bruxa de Sangue
Bloodfray Giant = Gigante da Rixa Sangrenta
Borborygmos
Cackler = Gargalhante
Category 1 Krasis = Krasis Categoria 1
Category 2 Krasis = Krasis Categoria 2
Category 3 Krasis = Krasis Categoria 3
Conclave Dryad = Dríade do Conclave
Cosmotronic Blastseeker = Buscador de Explosões Cosmotrônico
Counterflux Blastseeker = Buscador de Explosões Contrafluxo
Deathpact Angel = Anjo do Pacto da Morte
Devkarin Lich = Lich Devkarin
Druid of the Old Ways = Druida dos Velhos Costumes
Felidar = Felidar
Firefist = Punho-de-Fogo
Firemane Angel = Anjo Juba-de-Fogo
Flux Blastseeker = Buscador de Explosões de Fluxo
Fluxcharger = Carregador de Fluxo
Flying Horror = Horror Voador
Frontline Medic = Médico da Linha de Frente
Galvanic Blastseeker = Buscador de Explosões Galvânico
Galvanice Weird = Estranho Galvagelo
Gloamwing = Asa-Crepuscular
Golgari Shaman = Xamã Golgari
Guardian Giant = Gigante Guardião
Horncaller = Chamador da Trompa
Hybrid Brute = Bruto Híbrido
Hybrid Flier = Voador Híbrido
Hybrid Poisoner = Envenenador Híbrido
Hybrid Shocker = Eletrocutador Híbrido
Hybrid Spy = Espião Híbrido
Indentured Spirit = Espírito Endividado
Isperia
Jarad Vod Savo
Kraul Death Priest = Sacerdote da Morte Kraul
Kraul Warrior = Guerreiro Kraul
Lawmage = Mago da Lei
Lazav
Master of Cruelties = Mestre das Crueldades
Mind Drinker Vampire = Vampiro Bebedor de Mentes
Mind Mage = Mago Mental
Nightveil Specter = Espectro Véu-Noturno
Niv-Mizzet
Nivix Cyclops = Ciclope de Nivix
Obzedat Ghost = Fantasma do Obzedat
Orzhov Giant = Gigante Orzhov
Precognitive Mage = Mago Precognitivo
Rakdos
Rakdos Lampooner = Satirista Rakdos
Rakdos Performer, Blade Juggler = Artista Rakdos, Malabarista de Lâminas
Rakdos Performer, Fire Eater = Artista Rakdos, Engolidor de Fogo
Rakdos Performer, High-Wire Acrobat = Artista Rakdos, Equilibrista
Reckoner = Ajustador
Rubblebelt Stalker = Espreitador do Cinturão de Escombros
Scorchbringer Guard = Guarda Traz-Brasas
Servitor Thrull = Thrull Servidor
Shadow Horror = Horror das Sombras
Simic Merfolk = Tritão Simic
Sire of Insanity = Senhor da Insanidade
Skittering Horror = Horror Saltitante
Skyjek Roc = Roca Skyjek
Skyswimmer = Nadador dos Céus
Sphinx of Judgment = Esfinge do Julgamento
Sunder Shaman = Xamã Destruidor
Thought Spy = Espião do Pensamento
Trostani
Undercity Medusa = Medusa da Subcidade
Winged Thrull = Thrull Alado
Wurm = Vorme
Zegana

# Ghosts of Saltmarsh e outros
Amphisbaena = Anfisbena
Barnacle Bess = Bess Craca
Bullywug Croaker = Coaxador Bullywug
Bullywug Royal = Bullywug Real
Captain Xendros = Capitã Xendros
Drowned Ascetic = Asceta Afogado
Drowned Assassin = Assassino Afogado
Drowned Blade = Lâmina Afogada
Drowned Master = Mestre Afogado
Fish = Peixe
Giant Coral Snake = Cobra-Coral Gigante
Giant Sea Eel = Enguia Marinha Gigante
Giant White Moray Eel = Moreia Branca Gigante
Harpy Matriarch = Harpia Matriarca
Juvenile Kraken = Kraken Juvenil
Koalinth
Koalinth Sergeant = Sargento Koalinth
Krell Grohlg
Kysh
Living Iron Statue = Estátua de Ferro Viva
Lizardfolk Commoner = Plebeu Povo-Lagarto
Lizardfolk Render = Dilacerador Povo-Lagarto
Lizardfolk Scaleshield = Escudo-de-Escamas Povo-Lagarto
Lizardfolk Subchief = Subchefe Povo-Lagarto
Locathah Hunter = Caçador Locathah
Master Refrum = Mestre Refrum
Maw of Sekolah = Bocarra de Sekolah
Merfolk Salvager = Tritão Recuperador
Merfolk Scout = Tritão Batedor
Minotaur Living Crystal Statue = Estátua de Cristal Viva de Minotauro
Monstrous Peryton = Períton Monstruoso
Mr. Dory = Sr. Dory
Oceanus = Oceano
Othokent
Pirate Bosun = Contramestre Pirata
Pirate Deck Wizard = Mago de Convés Pirata
Pirate First Mate = Imediato Pirata
Rip Tide Priest = Sacerdote da Correnteza
Sahuagin Blademaster = Mestre das Lâminas Sahuagin
Sahuagin Champion = Campeão Sahuagin
Sahuagin Coral Smasher = Esmaga-Coral Sahuagin
Sahuagin Deep Diver = Mergulhador das Profundezas Sahuagin
Sahuagin Hatchling Swarm = Enxame de Filhotes Sahuagin
Sahuagin High Priestess = Alta Sacerdotisa Sahuagin
Sahuagin Wave Shaper = Moldador de Ondas Sahuagin
Sanbalet
Sauriv
Shell Shark = Tubarão-Concha
Skeletal Alchemist = Alquimista Esquelético
Skeletal Juggernaut = Colosso Esquelético
Skeletal Swarm = Enxame Esquelético
Skum
Thousand Teeth = Mil Dentes
Vampiric Jade Statue = Estátua de Jade Vampírica
Yalaga Maladwyn
Acidic Mist Apparition = Aparição da Névoa Ácida
Doric
Edgin Darvis
Forge Fitzwilliam
Holga Kilgore
Simon Aumar
Sofina
Xenk Yendar
Evil Mage = Mago Maligno
Thessalhydra = Tessalidra
Apprentice = Aprendiz
Disciple = Discípulo
Sneak = Furtivo
Squire = Escudeiro
Curate = Cura
Gray Ooze Glob = Glóbulo de Gosma Cinzenta
Ivlis
Jacko
Kuo-toa Marauder = Saqueador Kuo-toa
Lizardfolk Warden = Guardião Povo-Lagarto
Narthus
Pral
Sprite Skirmisher = Escaramuçador Sprite
Vinx
Wight Lifedrinker = Corpo Seco Bebedor de Vida

# Tyranny of Dragons
Ambush Drake = Draco Emboscador
Azbara Jos
Blagothkus
Captain Othelstan = Capitão Othelstan
Dragonclaw = Garra de Dragão
Dragonwing = Asa de Dragão
Dralmorrer Borngray
Four-Armed Troll = Troll de Quatro Braços
Frulam Mondath
Golden Stag = Cervo Dourado
Jamna Gleamsilver
Langdedrosa Cyanwrath
Leosin Erlanthar
Linan Swift
Ontharr Frume
Pharblex Spattergoo
Raggnar Redtooth = Raggnar Dente-Vermelho
Rath Modar
Rezmir
Sandesyl Morgia
Talis the White = Talis, a Branca
Trepsin

# Icewind Dale
Aruk Thundercaller Thuunlakalaga
Arveiaturace
Auril (First Form) = Auril (Primeira Forma)
Auril (Second Form) = Auril (Segunda Forma)
Auril (Third Form) = Auril (Terceira Forma)
Avarice = Avareza
Awakened White Moose = Alce Branco Desperto
Battlehammer Dwarf = Anão Battlehammer
Bjornhild Solvigsdottir
Chardalyn Berserker = Berserker de Chardalyn
Chardalyn Dragon = Dragão de Chardalyn
Chimeric Baboon = Babuíno Quimérico
Chimeric Cat = Gato Quimérico
Chimeric Fox = Raposa Quimérica
Chimeric Hare = Lebre Quimérica
Chimeric Rat = Rato Quimérico
Chimeric Weasel = Doninha Quimérica
Coldlight Walker = Andarilho da Luz Fria
Demos Magen = Magen Demos
Dzaan
Dzaan's Simulacrum = Simulacro de Dzaan
F'yorl
Fox = Raposa
Frost Druid = Druida do Gelo
Frost Giant Skeleton = Esqueleto de Gigante do Gelo
Galvan Magen = Magen Galvan
Giant Walrus = Morsa Gigante
Gnoll Vampire = Vampiro Gnoll
Gnome Ceremorph = Gnomo Ceremorfo
Gnome Squidling = Gnomo Lulinha
Goliath Warrior = Guerreiro Golias
Goliath Werebear = Golias Homem-Urso
Grandolpha Muzgardt
Gromin'gorn
Gunvald Halraggson
Hare = Lebre
Headless Iron Golem = Golem de Ferro sem Cabeça
Hengar Aesnvaard
Hypnos Magen = Magen Hypnos
Ice Piercer = Perfurador de Gelo
Ice Troll = Troll do Gelo
Icewind Kobold = Kobold do Vale do Vento Gélido
Icewind Kobold Zombie = Zumbi Kobold do Vale do Vento Gélido
Isarr Kronenstrom
Jarund Elkhardt
Kadroth
Kingsport
Knight of the Black Sword = Cavaleiro da Espada Negra
Knucklehead Trout = Truta Cabeça-Dura
Kobold Vampire Spawn = Cria Vampírica Kobold
Living Bigby's Hand = Mão de Bigby Viva
Living Blade of Disaster = Lâmina do Desastre Viva
Living Demiplane = Semiplano Vivo
Lonelywood Banshee = Banshee de Lonelywood
Mjenir
Mountain Goat = Cabra da Montanha
Nass Lantomir's Ghost = Fantasma de Nass Lantomir
Prisoner 237 = Prisioneiro 237
Reghed Chieftain = Chefe Reghed
Reghed Great Warrior = Grande Guerreiro Reghed
Reghed Shaman = Xamã Reghed
Reghed Warrior = Guerreiro Reghed
Reindeer = Rena
Seal = Foca
Sephek Kaltro
Snow Golem = Golem de Neve
Snowy Owlbear = Urso-Coruja das Neves
Spellix Romwod
Sperm Whale = Cachalote
Spitting Mimic = Mímico Cuspidor
Telepathic Pentacle = Pentáculo Telepático
Tomb Tapper = Batedor de Tumbas
Tribal Warrior Spore Servant = Guerreiro Tribal Servo de Esporos
Vellynne Harpell
Verbeeg Longstrider = Verbeeg Passo-Longo
Verbeeg Marauder = Verbeeg Saqueador
Walrus = Morsa
Xardorok Sunblight
Yeti Tyke = Filhote de Yeti
Young Griffon (Medium) = Grifo Jovem (Médio)
Young Griffon (Small) = Grifo Jovem (Pequeno)
Young Griffon (Tiny) = Grifo Jovem (Miúdo)
"The Demogorgon" = "O Demogorgon"
Andras
Banrion
Barbatos
Brain in Iron = Cérebro de Ferro
Dwarven Worker = Trabalhador Anão
Enhanced Medusa = Medusa Aprimorada
Grandfather Oak = Vovô Carvalho
Lynx Creatlach = Lince Creatlach
Moghadam
Neo-Otyugh = Neo-Otyugh
Seodra
Sir Ursas
Skeletal Giant Owl = Coruja Gigante Esquelética
Skeletal Owlbear = Urso-Coruja Esquelético
Skeletal Polar Bear = Urso Polar Esquelético
Skeletal Two-Headed Owlbear = Urso-Coruja de Duas Cabeças Esquelético
Stolos
Tarnhem
Thessalar
Thessalar's Homunculus = Homúnculo de Thessalar
Thessalheart Construct = Constructo Coração-de-Thessal
Thessalkraken = Tessalkraken
Tiefling Muralist = Muralista Tiefling
Two-Headed Crocodile = Crocodilo de Duas Cabeças
Two-Headed Owlbear = Urso-Coruja de Duas Cabeças

# Journeys Through the Radiant Citadel
Afsoun Ghorbani
Amanisha Manivarshi
Ameyali
Ashen Heir Anarchist = Anarquista Herdeiro das Cinzas
Ashen Heir Assassin = Assassino Herdeiro das Cinzas
Ashen Heir Mage = Mago Herdeiro das Cinzas
Ashen Heir Veteran = Veterano Herdeiro das Cinzas
Atash
Atiba-Pa
Aunt Dellie = Tia Dellie
Aurumvorax
Aurumvorax Den Leader = Aurumvorax Líder da Toca
Awa
Azra Nir
Bakunawa
Brother Broumane = Irmão Broumane
Dinosaur Skeleton = Esqueleto de Dinossauro
Diva
Diva Luma
Djeneba
Dragon Hunter = Caçador de Dragões
Dukha Bhatiyali
Gammon Xungoon
Haint = Assombração
Jade Statue = Estátua de Jade
Jijibisha Manivarshi
Kala Mabarin
Kasem Aroon
Kedjou Kamal
Kianna
Koi Prawn = Camarão Koi
Kun Ahn-Jun
Kusa Xungoon
Lady Dre
Laleh Ghorbani
Lamai Tyenmo
Lu Zhong Yin
Lungtian
Madam Kulp = Madame Kulp
Myx Nargis Ruba
Navid
Nene
Nightsea Chil-liren = Chil-liren do Mar Noturno
Nimuel
Ollin
Paloma
Paolo Maykapal
Pari
Prince Kirina = Príncipe Kirina
Prince Simbon = Príncipe Simbon
Riverine = Ribeirinho
Rooster = Galo
Samira Arah
Serapio
Sholeh
Soul Shaker = Agitador de Almas
Tlacatecolo
Tlexolotl
Tonalli
Tungsten Ward = Guarda de Tungstênio
Uzoma Baten
Vi Aroon
Wei Feng Ying
Whistler = Assobiador
White Jade Emperor = Imperador de Jade Branco
Wynling
Xocopol
Yarana
Young-Gi
Zisatta

# The Book of Many Things, Keys from the Golden Vault, Strixhaven e outros
Animatronic Allosaurus = Alossauro Animatrônico
Arlo Kettletoe (Levels 1-4) = Arlo Kettletoe (Níveis 1-4)
Arlo Kettletoe (Levels 5-8) = Arlo Kettletoe (Níveis 5-8)
Arlo Kettletoe (Levels 9-11) = Arlo Kettletoe (Níveis 9-11)
Ashen Animated Armor = Armadura Animada Cinzenta
Ashen Flying Sword = Espada Voadora Cinzenta
Ashen Knight = Cavaleiro Cinzento
Ashen Shambling Mound = Monte Ambulante Cinzento
Ashen Veteran = Veterano Cinzento
Ashen Warhorse = Cavalo de Guerra Cinzento
Charmayne Daymore
Clockwork Defender = Defensor Mecânico
Clockwork Observer = Observador Mecânico
Conservatory Student = Estudante do Conservatório
Crimson Helmed Horror = Horror Elmado Carmesim
Dr. Cassee Dannell
Eldritch Horror Hatchling = Filhote de Horror Místico
Eliphas Adulare
Enna Galakiir (Levels 1-4) = Enna Galakiir (Níveis 1-4)
Enna Galakiir (Levels 5-8) = Enna Galakiir (Níveis 5-8)
Enna Galakiir (Levels 9-11) = Enna Galakiir (Níveis 9-11)
Fragment of Krokulmar = Fragmento de Krokulmar
Frody Dartwild
Gregir Fendelsohn (Levels 1-4) = Gregir Fendelsohn (Níveis 1-4)
Gregir Fendelsohn (Levels 5-8) = Gregir Fendelsohn (Níveis 5-8)
Gregir Fendelsohn (Levels 9-11) = Gregir Fendelsohn (Níveis 9-11)
Headless Body = Corpo sem Cabeça
Ignatius Inkblot
Jalynvyr Nir'Thinn
Jarazoun
Joster Mareet
Juvenile Eldritch Horror = Horror Místico Juvenil
Kavoda
King Jhaeros = Rei Jhaeros
Markos Delphi
Meera Raheer
Naevys Tharesso
Nixylanna Vidorant
Prisoner 13 = Prisioneiro 13
Rilago
Sabrina Kilgore (Levels 1-4) = Sabrina Kilgore (Níveis 1-4)
Sabrina Kilgore (Levels 5-8) = Sabrina Kilgore (Níveis 5-8)
Sabrina Kilgore (Levels 9-11) = Sabrina Kilgore (Níveis 9-11)
Sythian Skalderang
The Stranger = O Estranho
Tiefling Acrobat = Acrobata Tiefling
Tixie Tockworth
Tixie's Shield Guardian = Guardião Escudo de Tixie
Torgja Stonecrusher (Levels 1-4) = Torgja Esmaga-Pedra (Níveis 1-4)
Torgja Stonecrusher (Levels 5-8) = Torgja Esmaga-Pedra (Níveis 5-8)
Torgja Stonecrusher (Levels 9-11) = Torgja Esmaga-Pedra (Níveis 9-11)
Tosh Starling (Levels 1-4) = Tosh Starling (Níveis 1-4)
Tosh Starling (Levels 5-8) = Tosh Starling (Níveis 5-8)
Tosh Starling (Levels 9-11) = Tosh Starling (Níveis 9-11)
Zala Morphus
Zorhanna Adulare
Zorhanna's Simulacrum = Simulacro de Zorhanna
Goblin Gang Member = Membro de Gangue Goblin
Krenko
Loading Rig = Guindaste de Carga
Incarnation of Transience = Encarnação da Transitoriedade
Incarnation of Vibrance = Encarnação da Vibração
Lorwyn Giant = Gigante de Lorwyn
Merrow Doublespeaker = Merrow Língua-Dupla
Merrow Haranguer = Merrow Arengador
Noggle Ransacker = Noggle Saqueador
Noggle Wild Mage = Noggle Mago Selvagem
Shadowmoor Giant = Gigante de Shadowmoor
Brain in a Jar = Cérebro no Pote
Clockwork Kraken = Kraken Mecânico
Ctenmiir the Vampire = Ctenmiir, o Vampiro
East Wind = Vento Leste
Elder Monastery of the Distressed Body Monk = Monge Ancião do Monastério do Corpo Aflito
Garret Levistusson
Gearbox = Caixa de Engrenagens
Gloine Nathair-Nathair
Mary Greymalkin
Monastery of the Distressed Body Grand Master = Grão-Mestre do Monastério do Corpo Aflito
Monastery of the Distressed Body Monk = Monge do Monastério do Corpo Aflito
Ooze-Folk = Povo-Gosma
West Wind = Vento Oeste
Ash Zombie = Zumbi de Cinzas
Gundren Rockseeker = Gundren Buscapedra
Mormesk the Wraith = Mormesk, a Aparição
Nezznar the Black Spider = Nezznar, a Aranha Negra
Nundro Rockseeker = Nundro Buscapedra
Redbrand Ruffian = Rufião Marca-Rubra
Sildar Hallwinter
Venomfang = Presa Venenosa
Aarakocra Spelljammer = Aarakocra Navegador Arcano
Agony = Agonia
Astral Blight = Praga Astral
Big Momma = Mamãe Grandona
Commodore Krux = Comodoro Krux
Elaina Sartell
Fel Ardra
Flapjack = Panqueca
Grimzod Gargenhale
Hastain
Prince Xeleth = Príncipe Xeleth
Princess Xedalli = Princesa Xedalli
Topolah
Vocath
Warwyck Blastimoff
Amble
Fhenimore
Gar Shatterkeel
Shoalar Quanderil
Whymsee
Young Kraken = Kraken Jovem
Alax Jadescales = Alax Escamas-de-Jade
Ervan Soulfallen

# Baldur's Gate e Planescape
Achaierai
Aribeth de Tylmarande
Bebilith
Bhaal, Ravager = Bhaal, Devastador
Bhaal, Slayer = Bhaal, Matador
Bodhi Irenicus
Borivik Windheim
Cornelius Watson
Cryonax
Dagryn
Darien
Deep Spider = Aranha das Profundezas
Dread Doppelganger = Doppelganger Temível
Edwin Odesseiron
Eo Ashmajiir
Faldorn
Farastu Stalker = Espreitador Farastu
Flimp Shagglecran
Gibberling = Tagarelante
Hamadryad = Hamadríade
Imoen
Jaheira
Jon Irenicus
Kagain
Kelubar Consul = Cônsul Kelubar
Kivan
Lothar
Minsc and Boo! = Minsc e Boo!
Montaron and the Laughing Skull = Montaron e o Crânio Risonho
Naes Inuus
Nauk
Pazuzu
Pelyious Avhoste
Phaerimm
Saemon Havarian
Shator Warden = Carcereiro Shator
Sirene = Sirena
Skeleton Lord = Senhor Esqueleto
Skeleton Warrior = Guerreiro Esqueleto
Ssendam, Lord of Madness = Ssendam, Senhor da Loucura
Suldil Baldoriel
Sword Spider = Aranha-Espada
Tasloi
Tasloi Sniper = Atirador Tasloi
Tiberius Inuus
Valygar
Vellin Farstride
Viconia DeVir
Viktor
Wolfwere = Lobo-Homem
Wolfwere Alpha = Lobo-Homem Alfa
Xan Moonblade
Xzar the Chaos Clone = Xzar, o Clone do Caos
Asteroid Spider = Aranha de Asteroide
Clockwork Horror = Horror Mecânico
Eldritch Lich = Lich Místico
Fractine
Gadabout = Andejo
Goon Balloon = Balão Capanga
Nightmare Beast = Fera do Pesadelo
Puppeteer Parasite = Parasita Titereiro
Star Lancer = Lanceiro Estelar
Yggdrasti
Dream Eater = Devorador de Sonhos
Ember = Brasa
Forest Master = Mestre da Floresta
Foresworn = Perjuro
Irda Seeker = Buscador Irda
Irda Veil Keeper = Guardião do Véu Irda
Nevermind Gnome Inventor = Gnomo Inventor Nevermind
Nevermind Gnome Mastermind = Gnomo Mentor Nevermind
Thanoi Hunter = Caçador Thanoi
Traag Draconian = Draconiano Traag
Verminaard
Blaze
Creeper
Ender Dragon = Dragão do Ender
Enderman
Wolf of the Overworld = Lobo da Superfície
Archon of Boundaries = Arconte das Fronteiras
Beanstalk Wurm = Vorme Pé-de-Feijão
Deathless Rider = Cavaleiro Imortal
Dunbarrow Witch = Bruxa de Dunbarrow
Faerie Borrower = Fada Pegadora
Faerie Pathlighter = Fada Ilumina-Caminhos
Faerie Pest = Fada Peste
Gingerbrute = Bruto de Gengibre
Goose Mother = Mamãe Gansa
High Fae Impostor = Alto Feérico Impostor
High Fae Kindguard = Alto Feérico Guarda Gentil
High Fae Mage = Alto Feérico Mago
High Fae Noble = Alto Feérico Nobre
Knight of Eldraine = Cavaleiro de Eldraine
Nightmare Haunt = Assombração de Pesadelo
Ogre Chitterlord = Ogro Senhor dos Roedores
Redtooth Werefox = Homem-Raposa Dente-Rubro
Sewer King = Rei do Esgoto
Snapping Hydra = Hidra Mordedora
Specter of Night = Espectro da Noite
Sweettooth Horror = Horror Formigueiro
Tempest Hart = Cervo da Tempestade
Treefolk = Povo-Árvore
Witchkite = Pipa-Bruxa
Witchstalker = Caça-Bruxas
Assassin Bug = Inseto Assassino
Blindheim
Crab Folk = Povo-Caranguejo
Dire Corby = Corby Atroz
Eye of Fear and Flame = Olho do Medo e da Chama
Fog Giant = Gigante da Névoa
Forlarren
Jermlaine
Khargra
Killmoulis
Mite = Ácaro
Needle Lord = Senhor das Agulhas
Needle Spawn = Cria das Agulhas
Norker
Norker War Leader = Líder de Guerra Norker
Screaming Devilkin = Diabrete Gritador
Xill
Ygorl, Lord of Entropy = Ygorl, Senhor da Entropia
Dankwood Duergar = Duergar de Dankwood
Dankwood Grung = Grung de Dankwood
King Robbit the Slimy = Rei Robbit, o Gosmento
Sludge Hag = Bruxa do Lodo
Spiderfrog = Sapo-Aranha
Coral
Dandylion = Dente-de-Leão
Rain = Chuva
Scrapper = Brigão
Seth the Shapeshifting Dragon = Seth, o Dragão Metamorfo
Sheldon the Blueberry Dragon = Sheldon, o Dragão Mirtilo

# Mythic Odysseys of Theros
Abhorrent Overlord = Soberano Abominável
Akroan Hoplite = Hoplita Akroano
Alseid = Alseide
Anvilwrought Raptor = Raptor Forjado na Bigorna
Aphemia
Arasta
Archon of Falling Stars = Arconte das Estrelas Cadentes
Ashen Rider = Cavaleiro Cinzento
Blood-Toll Harpy = Harpia do Tributo de Sangue
Broken King Antigonos = Rei Partido Antigonos
Bronze Sable = Zibelina de Bronze
Burnished Hart = Cervo Polido
Colossus of Akros = Colosso de Akros
Doomwake Giant = Gigante Rastro-da-Perdição
Eater of Hope = Devorador da Esperança
Fleecemane Lion = Leão Juba-de-Velo
Flitterstep Eidolon = Eidólon Passo-Esvoaçante
Ghostblade Eidolon = Eidólon Lâmina-Fantasma
Gold-Forged Sentinel = Sentinela Forjada em Ouro
Hippocamp = Hipocampo
Hundred-Handed One = Hecatônquiro
Hythonia
Ironscale Hydra = Hidra Escama-de-Ferro
Lampad = Lâmpade
Leonin Iconoclast = Iconoclasta Leonino
Meletian Hoplite = Hoplita Meletiano
Nightmare Shepherd = Pastor do Pesadelo
Nyx-Fleece Ram = Carneiro Velo-de-Nyx
Oracle = Oráculo
Oread = Oréade
Phylaskia
Polukranos
Returned Drifter = Retornado Errante
Returned Kakomantis = Retornado Kakomante
Returned Palamnite = Retornado Palamnita
Returned Sentry = Retornado Sentinela
Satyr Reveler = Sátiro Folião
Satyr Thornbearer = Sátiro Portador de Espinhos
Setessan Hoplite = Hoplita Setessano
Theran Chimera = Quimera Therana
Triton Master of Waves = Tritão Mestre das Ondas
Triton Shorestalker = Tritão Espreitador da Costa
Tromokratis
Two-Headed Cerberus = Cérbero de Duas Cabeças
Typhon = Tifão
Underworld Cerberus = Cérbero do Submundo
Winged Bull = Touro Alado
Winged Lion = Leão Alado
Woe Strider = Andarilho da Desgraça

# Planescape: Adventures in the Multiverse
Adult Time Dragon = Dragão do Tempo Adulto
Ancient Time Dragon = Dragão do Tempo Ancião
Athar Null = Athar Nulo
Aurumach Rilmani = Rilmani Aurumach
Avoral Guardinal = Guardinal Avoral
Baernaloth
Bariaur Wanderer = Bariaur Andarilho
Bleak Cabal Void Soother = Apaziguador do Vazio da Cabala Sombria
Cranium Rat Squeaker = Rato Craniano Guinchador
Cranium Rat Squeaker Swarm = Enxame de Ratos Cranianos Guinchadores
Cuprilach Rilmani = Rilmani Cuprilach
Dabus
Darkweaver = Tecelão Sombrio
Decaton Modron = Modron Decaton
Doomguard Doom Lord = Senhor da Perdição da Guarda da Perdição
Doomguard Rot Blade = Lâmina Pútrida da Guarda da Perdição
Eater of Knowledge = Devorador de Conhecimento
Equinal Guardinal = Guardinal Equinal
Farastu Demodand = Demodand Farastu
Fated Shaker = Agitador Destinado
Ferrumach Rilmani = Rilmani Ferrumach
Fraternity of Order Law Bender = Dobrador de Leis da Fraternidade da Ordem
Githzerai Futurist = Futurista Githzerai
Githzerai Traveler = Viajante Githzerai
Githzerai Uniter = Unificador Githzerai
Hands of Havoc Fire Starter = Incendiário das Mãos do Caos
Harmonium Captain = Capitão do Harmonium
Harmonium Peacekeeper = Pacificador do Harmonium
Heralds of Dust Remnant = Remanescente dos Arautos do Pó
Hexton Modron = Modron Hexton
Hound Archon = Arconte Cão
Kelubar Demodand = Demodand Kelubar
Kolyarut
Lantern Archon = Arconte Lanterna
Maelephant = Maelefante
Mercykiller Bloodhound = Sabujo dos Mata-Piedade
Mind's Eye Matter Smith = Ferreiro da Matéria do Olho da Mente
Musteval Guardinal = Guardinal Musteval
Nonaton Modron = Modron Nonaton
Octon Modron = Modron Octon
Planar Incarnate = Encarnação Planar
Razorvine Blight = Praga de Vinha-Navalha
Septon Modron = Modron Septon
Shator Demodand = Demodand Shator
Shemeshka
Society of Sensation Muse = Musa da Sociedade da Sensação
Sunfly = Mosca-do-Sol
Swarm of Sunflies = Enxame de Moscas-do-Sol
Time Dragon Wyrmling = Filhote de Dragão do Tempo
Transcendent Order Conduit = Condutor da Ordem Transcendente
Transcendent Order Instinct = Instinto da Ordem Transcendente
Vargouille Reflection = Reflexo de Vargouille
Warden Archon = Arconte Carcereiro
Young Time Dragon = Dragão do Tempo Jovem
Caldron Magen = Magen Caldeirão
Eldritch Eddy = Redemoinho Místico
Phaerimm Elder = Phaerimm Ancião
Phaerimm Scout = Phaerimm Batedor
Terran Magen = Magen Terrano
Virvos Magen = Magen Virvos
Goon = Capanga
Emo
Maude
Mr. Greystone = Sr. Greystone
Scarlet Sentinel = Sentinela Escarlate
Szikzith
Clown = Palhaço
Imelda
Magnifico
Mr. Honeycutt = Sr. Honeycutt
Slurmy

# Out of the Abyss
Aljanor Keenblade
Amarith Coppervein
Animated Drow Statue = Estátua Drow Animada
Asha Vandree
Awakened Zurkhwood = Zurkhwood Desperto
Blurg
Bridesmaid of Zuggtmoy = Dama de Honra de Zuggtmoy
Buppido
Cave Badger = Texugo das Cavernas
Chamberlain of Zuggtmoy = Camareiro de Zuggtmoy
Chuul Spore Servant = Chuul Servo de Esporos
Deepking Horgar Steelshadow V = Rei das Profundezas Horgar Steelshadow V
Droki
Drow Acolyte = Acólito Drow
Drow Assassin = Assassino Drow
Drow Bandit = Bandido Drow
Drow Commoner = Plebeu Drow
Drow Cultist = Cultista Drow
Drow Guard = Guarda Drow
Drow Noble = Nobre Drow
Drow Scout = Batedor Drow
Drow Spore Servant = Drow Servo de Esporos
Drow Spy = Espião Drow
Duergar Alchemist = Alquimista Duergar
Duergar Darkhaft = Darkhaft Duergar
Duergar Keeper of the Flame = Guardião da Chama Duergar
Duergar Spore Servant = Duergar Servo de Esporos
Eldeth Feldrun
Emerald Enclave Scout = Batedor do Enclave Esmeralda
Fiendish Giant Spider = Aranha Gigante Ínfera
Four-Armed Statue = Estátua de Quatro Braços
Gash
Ghazrim DuLoc
Giant Riding Lizard = Lagarto de Montaria Gigante
Giant Rocktopus = Polvo-Rocha Gigante
Glabbagool
Glyphic Shroomlight = Cogumelo-Luz Glífico
Grazilaxx
Grisha
Hanne Hallen
Hook Horror Spore Servant = Horror de Gancho Servo de Esporos
Ilvara Mizzrym
Infant Basilisk = Basilisco Bebê
Infant Hook Horror = Horror de Gancho Bebê
Ixitxachitl
Ixitxachitl Cleric = Clérigo Ixitxachitl
Jade Giant Spider = Aranha Gigante de Jade
Jimjar
Juvenile Hook Horror = Horror de Gancho Juvenil
Khalessa Draga
Kinyel Druu'giir
Kurr
Lords' Alliance Guard = Guarda da Aliança dos Lordes
Lords' Alliance Spy = Espião da Aliança dos Lordes
Lorthuun
Mev Flintknapper
Narrak
Ougalop
Peebles
Prince Derendil = Príncipe Derendil
Princess Ebonmire = Princesa Ebonmire
Quenthel Baenre
Regenerating Black Pudding = Pudim Negro Regenerador
Rihuud
Ront
Rumpadump
Rystia Zav
Sarith Kzekarit
Shedrak of the Eyes = Shedrak dos Olhos
Shuushar the Awakened = Shuushar, o Desperto
Skriss
Sladis Vadir
Sloopidoop
Sovereign Basidia = Basídia Soberana
Spider King = Rei Aranha
Spiderbait = Isca-de-Aranha
Stool = Banquinho
Svirfneblin Wererat = Homem-Rato Svirfneblin
The Pudding King = O Rei Pudim
Themberchaud
Topsy
Troglodyte Champion of Laogzed = Campeão Troglodita de Laogzed
Turvy
Two-Headed Troll = Troll de Duas Cabeças
Vampiric Ixitxachitl = Ixitxachitl Vampírico
Vampiric Ixitxachitl Cleric = Clérigo Ixitxachitl Vampírico
Veldyskar
Veteran of the Gauntlet = Veterano da Manopla
Viln Tirin
Vizeran DeVir
Xazax the Eyemonger = Xazax, o Mercador de Olhos
Y
Yantha Coaxrock
Yestabrod
Young Basilisk = Basilisco Jovem
Young Hook Horror = Horror de Gancho Jovem
Yuk Yuk
Zhentarim Thug = Brutamontes Zhentarim
Zilchyn Q'Leptin
Clockwork Behir = Behir Mecânico
Dagdra Deepforge
Devil Dog = Cão Diabólico
Enormous Tentacle = Tentáculo Enorme
Gildha Duhn
Grunka
Jelayne
Mechachimera = Mecaquimera
Onyx = Ônix
Replica Duodrone = Réplica de Duodrone
Replica Monodrone = Réplica de Monodrone
Replica Pentadrone = Réplica de Pentadrone
Replica Quadrone = Réplica de Quadrone
Replica Tridrone = Réplica de Tridrone
Stomping Foot = Pé Pisoteador
Two Dry Cloaks = Dois Mantos Secos
Undead Cockatrice = Cocatriz Morta-Viva
Aberrant Zealot = Zelote Aberrante
Aberrant Zealot (Tentacled) = Zelote Aberrante (Tentacular)
Brain Breaker = Quebra-Cérebros
Chishinix
Chishinix' Head = Cabeça de Chishinix
Cloaker Mutate = Mutante de Manto Assassino
Dwarf Skeleton = Esqueleto de Anão
Encephalon Cluster = Aglomerado Encéfalo
Encephalon Gemmule = Gêmula Encéfala
Feral Ashenwight = Corpo Seco Cinzento Feral
Fiendish Auger = Broca Ínfera
Flesh Meld = Fusão de Carne
Goblin Boss Archer = Chefe Goblin Arqueiro
Goblin Psi Brawler = Goblin Brigão Psiônico
Goblin Psi Commander = Goblin Comandante Psiônico
Grandlejaw = Grande-Mandíbula
Grell Psychic = Grell Psíquico
Gwyn Oresong
Hashutu
Hjoldak Hollowhelm
Honna
Humanoid Mutate = Humanoide Mutante
Iarno "Glasstaff" Albrek = Iarno "Cajado de Vidro" Albrek
Infected Elder Brain = Cérebro Ancião Infectado
Infected Townsperson = Cidadão Infectado
Intellect Snare = Armadilha do Intelecto
Kellikilli
Lowarnizel
Malinia
Mind Flayer Clairvoyant = Devorador de Mentes Clarividente
Mind Flayer Nothic = Devorador de Mentes Nothic
Mind Flayer Prophet = Devorador de Mentes Profeta
Nellik
Nezznar the Spider = Nezznar, a Aranha
Nythalyn Henlifel
Oculorb = Oculorbe
Ontharyx
Oshundo the Alhoon = Oshundo, o Alhoon
Otyugh Mutate = Otyugh Mutante
Psionic Ashenwight = Corpo Seco Cinzento Psiônico
Psionic Shambling Mound = Monte Ambulante Psiônico
Qunbraxel
Refraction of Ilvaash = Refração de Ilvaash
Rivibiddel
Ruxithid the Chosen = Ruxithid, o Escolhido
Shalfi Lewin
Varakkta
Voalsh
Yanthdel Henlifel
Zeond

# Ravenloft
Adam
CEO Viktra Mordenheim = CEO Viktra Mordenheim
Created = Criado
Echo = Eco
Empty Echo = Eco Vazio
Gerta von Aubrecker
Hendrik von Aubrecker
K-Nine
Lamordian Evangelist = Evangelista Lamordiano
Lamordian Infiltrator = Infiltrador Lamordiano
Lamordian Mercenary = Mercenário Lamordiano
Lamordian Technician = Técnico Lamordiano
Rudolph von Aubrecker
Shattered Echo = Eco Estilhaçado

# Princes of the Apocalypse
Aerisi Kalinoth
Aquatic Ghoul = Carniçal Aquático
Bastian Thermandar
Black Earth Guard = Guarda da Terra Negra
Black Earth Priest = Sacerdote da Terra Negra
Braelen Hatherhand
Bronzefume = Fumaça-de-Bronze
Burrowshark = Tubarão-Escavador
Cavil Zaltobar
Crushing Wave Priest = Sacerdote da Onda Esmagadora
Crushing Wave Reaver = Saqueador da Onda Esmagadora
Darathra Shendrel
Dark Tide Knight = Cavaleiro da Maré Sombria
Deseyna Majarra
Drannin Splithelm
Elizar Dryflagon
Emberhorn Minotaur = Minotauro Chifre-de-Brasa
Eternal Flame Guardian = Guardião da Chama Eterna
Eternal Flame Priest = Sacerdote da Chama Eterna
Fathomer = Sondador
Feathergale Knight = Cavaleiro Pena-Vendaval
Fennor
Flamewrath = Ira-Flamejante
Ghald
Grumink the Renegade = Grumink, o Renegado
Hellenrae
Howling Hatred Initiate = Iniciado do Ódio Uivante
Howling Hatred Priest = Sacerdote do Ódio Uivante
Hurricane = Furacão
Imix
Lyzandra "Lyzzie" Calderos
Maegla Tarnlar
Marlos Urnrayle
Miraj Vizann
Molten Magma Roper = Roper de Magma Derretido
Nurvureem, The Dark Lady = Nurvureem, a Dama Sombria
Ogrémoch
Olhydra
One-Eyed Shiver = Calafrio Caolho
Oreioth
Padraich
Razerblast = Rajada-Navalha
Renwick
Rhundorth
Sacred Stone Monk = Monge da Pedra Sagrada
Skyweaver = Tecelão do Céu
Stone Warrior = Guerreiro de Pedra
Stonemelder = Fundidor de Pedra
Thurl Merosska
Tornscale = Escama-Rasgada
Vanifer
Wiggan Nettlebee
Windharrow
Yan-C-Bin
Young Bulette = Bulette Jovem
Young Purple Worm = Verme Púrpura Jovem
Zegdar

# Planeshift (Magic: The Gathering)
Adult Amonkhet Dragon = Dragão de Amonkhet Adulto
Ammit
Amonkhet Dragon Wyrmling = Filhote de Dragão de Amonkhet
Amonkhet Hydra = Hidra de Amonkhet
Amonkhet Mummy = Múmia de Amonkhet
Amonkhet Mummy Lord = Senhor Múmia de Amonkhet
Amonkhet Sphinx = Esfinge de Amonkhet
Ancient Amonkhet Dragon = Dragão de Amonkhet Ancião
Angel of Amonkhet = Anjo de Amonkhet
Anointed = Ungido
Archfiend of Ifnir = Arquiínfero de Ifnir
Cerodon = Cerodonte
Criosphinx = Crioesfinge
Eternal = Eterno
Giant River Serpent = Serpente de Rio Gigante
Large Drake = Draco Grande
River Serpent = Serpente de Rio
Sandwurm = Vorme da Areia
Serpopard = Serpopardo
Small Drake = Draco Pequeno
Soulstinger Demon = Demônio Ferroa-Almas
Young Amonkhet Dragon = Dragão de Amonkhet Jovem
Homarid = Homarídeo
Kavu Predator = Kavu Predador
Lyra
Serra Angel = Anjo de Serra
Shalai
Steel Leaf Kavu = Kavu Folha-de-Aço
Zombie Horse = Cavalo Zumbi
Avacyn
Bruna
Creepy Doll = Boneca Sinistra
Demonlord of Ashmouth = Senhor Demônio de Ashmouth
Flight Alabaster Angel = Anjo do Voo Alabastro
Flight Goldnight Angel = Anjo do Voo Noite-Dourada
Flight of Moonsilver Angel = Anjo do Voo Prata-Lunar
Geist
Gisela
Host of Herons Angel = Anjo da Hoste das Garças
Keeper of the Feather = Guardião da Pena
Necro-Alchemist = Necroalquimista
Sigarda
Skaab
Strefan Maurer
Vampire Neonate = Vampiro Neonato
Zombie Cat = Gato Zumbi
Zombie Rat = Rato Zumbi
Zombie Snake = Cobra Zumbi
Angel = Anjo
Demon = Demônio
Drake (Large) = Draco (Grande)
Drake (Small) = Draco (Pequeno)
Gremlin
Hellion (Huge) = Infernal (Enorme)
Hellion (Large) = Infernal (Grande)
Lifecraft Elephant = Elefante Vitalforjado
Servo
Sky Leviathan = Leviatã Celeste
Sky Whale = Baleia Celeste
Thopter (Bat) = Tóptero (Morcego)
Thopter (Blood Hawk) = Tóptero (Falcão Sangrento)
Thopter (Eagle) = Tóptero (Águia)
Thopter (Hawk) = Tóptero (Falcão)
Thopter (Owl) = Tóptero (Coruja)
Thopter (Pseudodragon) = Tóptero (Pseudodragão)
Thopter (Raven) = Tóptero (Corvo)
Thopter (Vulture) = Tóptero (Abutre)
Aegisaur = Égissauro
Air Totem Elemental = Elemental Totem do Ar
Armasaur = Armassauro
Awakened Shrub Totem Elemental = Elemental Totem Arbusto Desperto
Blight Totem Elemental = Elemental Totem Praga
Brontodon = Brontodonte
Chupacabra
Coatl
Earth Totem Elemental = Elemental Totem da Terra
Elder Dinosaur = Dinossauro Ancião
Elder Dinosaur (Etali, Primal Storm) = Dinossauro Ancião (Etali, Tempestade Primal)
Elder Dinosaur (Ghalta, Primal Hunger) = Dinossauro Ancião (Ghalta, Fome Primal)
Elder Dinosaur (Nezahal, Primal Tide) = Dinossauro Ancião (Nezahal, Maré Primal)
Elder Dinosaur (Tetzimoc, Primal Death) = Dinossauro Ancião (Tetzimoc, Morte Primal)
Elder Dinosaur (Zacama, Primal Calamity) = Dinossauro Ancião (Zacama, Calamidade Primal)
Elder Dinosaur (Zetalpa, Primal Dawn) = Dinossauro Ancião (Zetalpa, Aurora Primal)
Ferocidon = Ferocidonte
Fire Guardian = Guardião do Fogo
Frilled Deathspitter = Cospe-Morte de Babado
Gishath, Sun's Avatar = Gishath, Avatar do Sol
Griffin = Grifo
Hadrosaur = Hadrossauro
Hammerskull = Crânio-Martelo
Horned Frog = Sapo Chifrudo
Macaw = Arara
Parrot = Papagaio
Sailback = Dorso-de-Vela
Shambling Mound Totem Elemental = Elemental Totem Monte Ambulante
Stone Guardian (Animated Armor) = Guardião de Pedra (Armadura Animada)
Stone Guardian (Helmed Horror) = Guardião de Pedra (Horror Elmado)
Stone Guardian (Shield Guardian) = Guardião de Pedra (Guardião Escudo)
Stone Guardian (Stone Golem) = Guardião de Pedra (Golem de Pedra)
Sunbird = Pássaro-Sol
Treant Totem Elemental = Elemental Totem Ente
Trilobite = Trilobita
Trilobite (Giant) = Trilobita (Gigante)
Tyrant = Tirano
Water Totem Elemental = Elemental Totem da Água
Archon of Redemption = Arconte da Redenção
Baloth
Boulderfoot Giant = Gigante Pé-de-Rocha
Caustic Crawler = Rastejador Cáustico
Emrakul
Gnarlid
Gomazoa
Great Cat = Grande Felino
Griffin (Type 1) = Grifo (Tipo 1)
Griffin (Type 2) = Grifo (Tipo 2)
Heartstabber Mosquito = Mosquito Fura-Coração
Hellion = Infernal
Hurda
Iona
Kozilek
Linvala
Ogre Channeler = Ogro Canalizador
Oxen = Bois
Pestilence Demon = Demônio da Pestilência
Shade = Sombra
Shatterskull Giant = Gigante Quebra-Crânio
Shoal Serpent = Serpente do Baixio
Sphinx (Type 1) = Esfinge (Tipo 1)
Sphinx (Type 2) = Esfinge (Tipo 2)
Spirit = Espírito
Surrakar
Terastodon = Terastodonte
Terra Stomper = Pisoteador da Terra
Timbermaw = Bocarra-de-Madeira
Trench Giant = Gigante da Fossa
Turntimber Giant = Gigante de Turntimber
Ulamog
Vampire Null = Vampiro Nulo
Woodcrasher Baloth = Baloth Esmaga-Árvores
Zendikar Dragon = Dragão de Zendikar
Zendikar Golem = Golem de Zendikar

# Tales from the Yawning Portal e outros
Amun Sa
Android = Androide
Barkburr = Carrapicho-Casca
Champion of Gorm = Campeão de Gorm
Champion of Madarua = Campeão de Madarua
Champion of Usamigaras = Campeão de Usamigaras
Cipolla
Combat Robot = Robô de Combate
Derro Apprentice = Aprendiz Derro
Derro Raider = Saqueador Derro
Derwyth
Drelnza
Froghemoth Elder = Sapomoth Ancião
Grisdelfawr
Guardian of Gorm = Guardião de Gorm
Horrid Plant = Planta Horrenda
Iaseda
Isabela Folcarae
Juliana
Leprechaun = Leprechaun
Mage of Usamigaras = Mago de Usamigaras
Maschin-i-Bozorg
Memory Web = Teia de Memórias
Nafas
Nafik
Orlando
Piyarz
Porro
Queen Zanobis = Rainha Zanobis
Shalfey
Silverlily = Lírio-Prateado
Sion
Spirit of Hunger = Espírito da Fome
Stargleam = Brilho-Estelar
Swarm of Gibberlings = Enxame de Tagarelantes
The Gardener = O Jardineiro
Tower Hand = Mão da Torre
Tower Sage = Sábio da Torre
Uma
Vegepygmy Moldmaker = Vegepigmeu Moldador de Mofo
Vegepygmy Scavenger = Vegepigmeu Catador
Vegepygmy Thorny Hunter = Vegepigmeu Caçador Espinhoso
Vuuthramis
Warrior of Madarua = Guerreiro de Madarua
Wolf-in-Sheep's-Clothing = Lobo-em-Pele-de-Cordeiro
Worker Robot = Robô Operário
Zargon the Returner = Zargon, o Retornado

# Van Richten's Guide to Ravenloft
Aberrant Death's Head = Cabeça da Morte Aberrante
Ankhtepot
Azalin Rex
Bodytaker Plant = Planta Toma-Corpos
Bodytaker Podling = Vagem Toma-Corpos
Boneless = Desossado
Carrion Stalker = Espreitador Carniceiro
Carrionette = Carrioneta
Chakuna
Cthulhu
Death's Head = Cabeça da Morte
Death's Head Tree = Árvore das Cabeças da Morte
Dullahan
Ebonbane = Ruína de Ébano
Elder Thing = Coisa Anciã
Ez d'Avenir
Gallows Speaker = Orador da Forca
Gennifer Weathermay-Foxgrove
Greater Star Spawn Emissary = Emissário Cria Estelar Maior
Gremishka
Gug
Harkon Lukas
Hazlik
Inquisitor of the Mind Fire = Inquisidor do Fogo Mental
Inquisitor of the Sword = Inquisidor da Espada
Inquisitor of the Tome = Inquisidor do Tomo
Ivan Dilisnya
Ivana Boritsi
Jiangshi
Laurie Weathermay-Foxgrove
Lesser Star Spawn Emissary = Emissário Cria Estelar Menor
Lord Soth of Sithicus = Lorde Soth de Sithicus
Loup Garou = Loup-Garou
Mi-Go
Mist Horror = Horror da Névoa
Mordenheim's Monster = Monstro de Mordenheim
Mother Lorinda = Mãe Lorinda
Necrichor = Necricor
Nightgaunt = Magro da Noite
Petrifying Death's Head = Cabeça da Morte Petrificante
Priest of Osybus = Sacerdote de Osybus
Ramya Vasavadan
Relentless Juggernaut = Colosso Implacável
Relentless Nightmare = Pesadelo Implacável
Relentless Slasher = Retalhador Implacável
Rudolph van Richten
Saidra d'Honaire
Shoggoth
Strahd Skeleton = Esqueleto de Strahd
Strigoi
Swarm of Gremishkas = Enxame de Gremishkas
Swarm of Infesting Insects = Enxame de Insetos Infestantes
Swarm of Ravenous Insects = Enxame de Insetos Vorazes
Swarm of Zombie Limbs = Enxame de Membros Zumbis
Unspeakable Horror = Horror Indizível
Vampire Mind Flayer = Devorador de Mentes Vampiro
Vampire Nosferatu = Vampiro Nosferatu
Viktra Mordenheim
Vladeska Drakov
Waxwork = Figura de Cera
Wereraven = Homem-Corvo
Wilfred Godefroy
Yithian = Yithiano
Zombie Clot = Coágulo de Zumbis
Zombie Plague Spreader = Zumbi Propagador da Praga
Billy Beaver = Billy Castor
Buster the Bear = Buster, o Urso
Large Mimic = Mímico Grande
Layla the Lizard = Layla, a Lagarta
Lycanthropickle = Licantropepino
Meeseeks
Piggy Wiggle Butt
Thomas T. Toad = Thomas T. Sapo
Tommy Two-Butts = Tommy Duas-Bundas
Animated Tile Chimera = Quimera de Ladrilhos Animada
Aquatic Troll = Troll Aquático
Carnivorous Flower = Flor Carnívora
Diderius
Dragonfang = Presa-de-Dragão
Dragonsoul = Alma-de-Dragão
Galvan
Half-Blue Dragon Gladiator = Gladiador Meio-Dragão Azul
Half-Green Dragon Assassin = Assassino Meio-Dragão Verde
Half-Red Dragon Gladiator = Gladiador Meio-Dragão Vermelho
Ice Toad = Sapo do Gelo
Iskander
Maccath the Crimson = Maccath, a Carmesim
Marfulb
Mend-nets = Remenda-Redes
Naergoth Bladelord = Naergoth Senhor das Lâminas
Neronvain
Paper Whirlwind = Redemoinho de Papel
Red Wizard = Mago Vermelho
Severin
Sled Dog = Cão de Trenó
Snake Horror = Horror Serpente
Tiamat
Varram
Dirt-Under-Nails = Sujeira-Sob-as-Unhas
Rotter = Apodrecido
Ri'all

# Strixhaven
Archaic = Arcaico
Art Elemental Mascot = Mascote Elemental da Arte
Beledros Witherbloom
Brackish Trudge = Arrastador Salobro
Cogwork Archivist = Arquivista de Engrenagens
Daemogoth = Daemogote
Daemogoth Titan = Titã Daemogote
First-Year Student = Calouro
Fractal Mascot = Mascote Fractal
Galazeth Prismari
Groff
Inkling Mascot = Mascote Tintinha
Lorehold Apprentice = Aprendiz Lorehold
Lorehold Pledgemage = Mago Juramentado Lorehold
Lorehold Professor of Chaos = Professor do Caos Lorehold
Lorehold Professor of Order = Professor da Ordem Lorehold
Mage Hunter = Caçador de Magos
Murgaxor
Oracle of Strixhaven = Oráculo de Strixhaven
Oriq Blood Mage = Mago de Sangue Oriq
Oriq Recruiter = Recrutador Oriq
Pest Mascot = Mascote Peste
Prismari Apprentice = Aprendiz Prismari
Prismari Pledgemage = Mago Juramentado Prismari
Prismari Professor of Expression = Professor da Expressão Prismari
Prismari Professor of Perfection = Professor da Perfeição Prismari
Quandrix Apprentice = Aprendiz Quandrix
Quandrix Pledgemage = Mago Juramentado Quandrix
Quandrix Professor of Substance = Professor da Substância Quandrix
Quandrix Professor of Theory = Professor da Teoria Quandrix
Relic Sloth = Preguiça Relíquia
Ruin Grinder = Moedor de Ruínas
Scufflecup Teacup = Xícara Briguenta
Shadrix Silverquill
Silverquill Apprentice = Aprendiz Silverquill
Silverquill Pledgemage = Mago Juramentado Silverquill
Silverquill Professor of Radiance = Professor da Radiância Silverquill
Silverquill Professor of Shadow = Professor da Sombra Silverquill
Spirit Statue Mascot = Mascote Estátua Espiritual
Strixhaven Campus Guide = Guia do Campus de Strixhaven
Tanazir Quandrix
Velomachus Lorehold
Witherbloom Apprentice = Aprendiz Witherbloom
Witherbloom Pledgemage = Mago Juramentado Witherbloom
Witherbloom Professor of Decay = Professor da Decadência Witherbloom
Witherbloom Professor of Growth = Professor do Crescimento Witherbloom
Y'demi
Giant Shark Skeleton = Esqueleto de Tubarão Gigante
Lhammaruntosz

# Storm King's Thunder
Aarakocra Simulacrum = Simulacro Aarakocra
Alastrah
Augrek Brighthelm
Axe of Mirabar Soldier = Soldado Machado de Mirabar
Beldora
Braxow
Chief Guh = Chefe Guh
Chief Kartha-Kaya = Chefe Kartha-Kaya
Cinderhild
Claugiyliamatar
Clockwork Mule = Mula Mecânica
Cog = Engrenagem
Count Thullen = Conde Thullen
Countess Sansuri = Condessa Sansuri
Crag Cat = Gato dos Penhascos
Cressaro
Cryovain
Darz Helgar
Deadstone Cleft Stone Giant = Gigante de Pedra da Fenda da Pedra Morta
Duchess Brimskarda = Duquesa Brimskarda
Duke Zalto = Duque Zalto
Duvessa Shane
Eigeron's Ghost = Fantasma de Eigeron
Elister
Felbarren Dwarf = Anão de Felbarr
Felgolos
Ghelryn Foehammer
Giant Raven = Corvo Gigante
Great Chief Halric Bonesnapper = Grande Chefe Halric Quebra-Ossos
Harshnag
Hellenhild
Huge Stone Golem = Golem de Pedra Enorme
Hulking Crab = Caranguejo Gigantesco
Hydia Moonmusk
Ice Spider = Aranha do Gelo
Ice Spider Queen = Rainha Aranha do Gelo
Imperator Uthor = Imperador Uthor
Isendraug
Iymrith
Jarl Storvald
Jasper Dimmerchasm
Kaaltar
Kella Darkhope
Khaspere Drylund
King Hekaton = Rei Hekaton
Klauth
Knight of the Mithral Shield = Cavaleiro do Escudo de Mithral
Lifferlas
Maegera the Dawn Titan = Maegera, o Titã da Aurora
Markham Southwell
Miros Xelbrin
Mirran
Morak Ur'gray
Narbeck Horn
Narth Tezrin
Naxene Drathkala
Nimir
Noori
Nym
Ogre Goblin Hucker = Ogro Lançador de Goblins
Oren Yogilvy
Orlekto
Orok
Othovir
Pow Ming
Princess Serissa = Princesa Serissa
Purple Wormling = Filhote de Verme Púrpura
Rool
Shaldoor
Shalvus Martholio
Sharda
Shield Dwarf Guard = Guarda Anão do Escudo
Shield Dwarf Noble = Nobre Anão do Escudo
Sir Baric Nylef
Sirac of Suzail = Sirac de Suzail
Slarkrethel
Stone Giant Statue = Estátua de Gigante de Pedra
Tartha
Tau
Thane Kayalithica = Thane Kayalithica
The Weevil = O Gorgulho
Tholtz Daggerdark
Thunderbeast Skeleton = Esqueleto de Fera-Trovão
Tug
Turlang
Urgala Meltimer
Uthgardt Barbarian Leader = Líder Bárbaro Uthgardt
Uthgardt Shaman = Xamã Uthgardt
Vaal
Vaasha
Wiri Fleagol
Xolkin Alassandar
Yak = Iaque
Yakfolk Priest = Sacerdote Povo-Iaque
Yakfolk Warrior = Guerreiro Povo-Iaque
Young Cloud Giant = Gigante das Nuvens Jovem
Zaltember
Zephyros
Zi Liang
Skull Flier = Crânio Voador
Statue of Talos = Estátua de Talos
Tooth-N-Claw = Dente-e-Garra
Animated Table = Mesa Animada
Ashdra
Bandagh
Belak the Outcast = Belak, o Pária
Bugbear Gardener = Jardineiro Bugbear
Bugbear Lieutenant = Tenente Bugbear
Calcryx
Centaur Mummy = Múmia Centauro
Chief Nosnra = Chefe Nosnra
Cloud Giant Noble = Gigante das Nuvens Nobre
Curran Corvalin
Dragonpriest = Sacerdote Dracônico
Dread Warrior = Guerreiro Temível
Drevin
Drow Commander = Comandante Drow
Duergar Spy = Espião Duergar
Durnn
Eira
Elder Black Pudding = Pudim Negro Ancião
Elder Giant Lizard = Lagarto Gigante Ancião
Erky Timbers
Estia
Fire Giant Royal Headsman = Carrasco Real Gigante do Fogo
Fire Giant Servant = Servo Gigante do Fogo
Flying Shield = Escudo Voador
Four-Armed Gargoyle = Gárgula de Quatro Braços
Frost Giant Servant = Servo Gigante do Gelo
Gargantuan Rug of Smothering = Tapete Sufocante Imenso
Giant Crayfish = Lagostim Gigante
Giant Ice Toad = Sapo do Gelo Gigante
Giant Lightning Eel = Enguia Elétrica Gigante
Giant Skeleton = Esqueleto Gigante
Giant Subterranean Lizard = Lagarto Subterrâneo Gigante
Goblin Commoner = Plebeu Goblin
Gorvan Ironheart
Great Ulfe = Grande Ulfe
Greater Zombie = Zumbi Maior
Grenl
Grutha
Guthash
Hedrun Arnsfirth
Hill Giant Sergeant = Sargento Gigante da Colina
Hill Giant Servant = Servo Gigante da Colina
Hill Giant Subchief = Subchefe Gigante da Colina
Huge Giant Crab = Caranguejo Gigante Enorme
Huge Ochre Jelly = Geleia Ocre Enorme
Huge Polar Bear = Urso Polar Enorme
Irisoth
Jarl Grugnur
Jot
Kaarghaz
Kalka-Kylla
Kelpie
Kelson Darktreader
Kieren
King Snurre = Rei Snurre
Kobold Commoner = Plebeu Kobold
Kobold Elite = Kobold de Elite
Lacedon
Lahnis
Lesser Mummy Lord = Senhor Múmia Menor
Lumalia
Malformed Kraken = Kraken Malformado
Mennek Ariz
Nahual
Nedylene
Nereid = Nereida
Nimira
Obmi
Ogre Skeleton = Esqueleto de Ogro
Ooze Master = Mestre das Gosmas
Orc Commoner = Plebeu Orc
Oussa
Phaia
Reduced-Threat Aboleth = Aboleth de Ameaça Reduzida
Reduced-Threat Basilisk = Basilisco de Ameaça Reduzida
Reduced-Threat Behir = Behir de Ameaça Reduzida
Reduced-Threat Beholder = Observador de Ameaça Reduzida
Reduced-Threat Black Pudding = Pudim Negro de Ameaça Reduzida
Reduced-Threat Carrion Crawler = Rastejador Carniceiro de Ameaça Reduzida
Reduced-Threat Clay Golem = Golem de Argila de Ameaça Reduzida
Reduced-Threat Darkmantle = Manto Negro de Ameaça Reduzida
Reduced-Threat Displacer Beast = Fera Deslocadora de Ameaça Reduzida
Reduced-Threat Dragon Turtle = Tartaruga-Dragão de Ameaça Reduzida
Reduced-Threat Ettercap = Ettercap de Ameaça Reduzida
Reduced-Threat Flesh Golem = Golem de Carne de Ameaça Reduzida
Reduced-Threat Glabrezu = Glabrezu de Ameaça Reduzida
Reduced-Threat Gray Ooze = Gosma Cinzenta de Ameaça Reduzida
Reduced-Threat Helmed Horror = Horror Elmado de Ameaça Reduzida
Reduced-Threat Hezrou = Hezrou de Ameaça Reduzida
Reduced-Threat Hook Horror = Horror de Gancho de Ameaça Reduzida
Reduced-Threat Ochre Jelly = Geleia Ocre de Ameaça Reduzida
Reduced-Threat Otyugh = Otyugh de Ameaça Reduzida
Reduced-Threat Owlbear = Urso-Coruja de Ameaça Reduzida
Reduced-Threat Peryton = Períton de Ameaça Reduzida
Reduced-Threat Remorhaz = Remorhaz de Ameaça Reduzida
Reduced-Threat Stone Golem = Golem de Pedra de Ameaça Reduzida
Reduced-Threat Vrock = Vrock de Ameaça Reduzida
Reduced-Threat Wight = Corpo Seco de Ameaça Reduzida
Reduced-Threat Wyvern = Serpe de Ameaça Reduzida
Scrag
Sea Lion = Leão-Marinho
Sentient Gray Ooze = Gosma Cinzenta Senciente
Sentient Ochre Jelly = Geleia Ocre Senciente
Shalendra Floshin
Sharwyn Hucrele
Sir Braford
Snarla
Snow Leopard = Leopardo-das-Neves
Snurrevin
Stone Dragon Statue = Estátua de Dragão de Pedra
Tarul Var
Tecuziztecatl
Thayan Apprentice = Aprendiz Thayano
Thayan Warrior = Guerreiro Thayano
The Keeper = O Guardião
Therzt
Thorn Slinger = Atirador de Espinhos
Tloques-Popolocas
Torlin Silvershield
Werejaguar = Homem-Jaguar
White Maw = Bocarra Branca
Xilonen
Yeti Leader = Líder Yeti
Young Fire Giant = Gigante do Fogo Jovem
Young Frost Giant = Gigante do Gelo Jovem
Young Hill Giant = Gigante da Colina Jovem
Young Ogre Servant = Servo Ogro Jovem
Young Troglodyte = Troglodita Jovem
Young Winter Wolf = Lobo do Inverno Jovem
Yusdrayl

# Tomb of Annihilation
Acererak
Albino Dwarf Spirit Warrior = Guerreiro Espiritual Anão Albino
Albino Dwarf Warrior = Guerreiro Anão Albino
Aldani (Lobsterfolk) = Aldani (Povo-Lagosta)
Almiraj
Ankylosaurus Zombie = Zumbi de Anquilossauro
Artus Cimber
Asharra
Assassin Vine = Vinha Assassina
Atropal = Atropal
Azaka Stormfang
Bag of Nails = Saco de Pregos
Blind Artist = Artista Cego
Bosco Daggerhand
Clay Gladiator = Gladiador de Argila
Dragonbait
Drufi
Eblis
Ekene-Afa
Eku
Elok Jaharwon
Faroul
Fenthaza
Flask of Wine = Frasco de Vinho
Flying Monkey = Macaco Voador
Giant Four-Armed Gargoyle = Gárgula de Quatro Braços Gigante
Giant Snapping Turtle = Tartaruga-Mordedora Gigante
Girallon Zombie = Zumbi de Girallon
Gondolo
Grabstab
Grandfather Zitembe = Vovô Zitembe
Hew Hackinstone
Ifan Talro'a
Jaculi
Jessamine
Jobal
Kamadan
King of Feathers = Rei das Penas
Kupalué
Kwayothé
Laskilar
Liara Portyr
Mantrap = Armadilha-de-Homens
Mister Threadneedle = Senhor Agulha-e-Linha
Musharib
Mwaxanaré
Na
Nanny Pu'pu = Babá Pu'pu
Nepartak
Niles Breakbone
Ortimay Swift and Dark
Orvex Ocrammas
Pterafolk = Povo-Ptera
Qawasha
Ras Nsi
River Mist = Névoa do Rio
Salida
Sekelok
Shago
Skeleton Key = Chave Esqueleto
Spiked Tomb Guardian = Guardião de Tumba Espinhoso
Stone Juggernaut = Colosso de Pedra
Su-monster = Monstro-Su
Syndra Silvane
Tabaxi Hunter = Caçador Tabaxi
Tabaxi Minstrel = Menestrel Tabaxi
Terracotta Warrior = Guerreiro de Terracota
Tomb Dwarf = Anão da Tumba
Tomb Guardian = Guardião da Tumba
Tri-flower Frond = Fronde Triflor
Tyrannosaurus Zombie = Zumbi de Tiranossauro
Volothamp "Volo" Geddarm
Wakanga O'tamu
Wild Dog = Cão Selvagem
Wine Weird = Estranho do Vinho
Withers
Xandala
Yellow Musk Creeper = Trepadeira Almíscar-Amarelo
Yellow Musk Zombie = Zumbi Almíscar-Amarelo
Yorb
Yuan-ti Priest = Sacerdote Yuan-ti
Zalkoré
Zaroum Al-Saryak
Zebra
Zhanthi
Zindar
Zorbo

# Vecna: Eve of Ruin e outros
Aza Dowling
Ebonclaw = Garra de Ébano
Eyestalk of Gzemnid = Pedúnculo Ocular de Gzemnid
Farrow
Gertrube
Giant Whirlwyrm = Vorme-Redemoinho Gigante
Josbert Plum
Kal the Crisp = Kal, o Torrado
Kopoha
Modron Planar Incarnate = Modron Encarnação Planar
Morte
Ophelia
Parvaz
R04M
Shariel
Vecna Impersonator = Imitador de Vecna
Whirlwyrm = Vorme-Redemoinho
X01
Zaythir
Decapus = Decapus
Geonid = Geonídeo
Giant Slug = Lesma Gigante
Topi
Two-Headed Plesiosaurus = Plesiossauro de Duas Cabeças
Vecna the Archlich = Vecna, o Arquilich

# Lost Laboratory of Kwalish, Infernal Machine Rebuild e outros
Alustriel Silverhand
Argentia Skywright
Black Rose Bearer = Portador da Rosa Negra
Blade Lieutenant = Tenente da Lâmina
Blade Scout = Batedor da Lâmina
Blazebear = Urso-Chama
Bone Roc = Roca de Osso
Borthak
Camlash
Citadel Spider = Aranha da Cidadela
Crunch
Deadbark Dryad = Dríade Casca-Morta
Deathwolf = Lobo da Morte
Degloth
Eldon Keyward
False Lich = Falso Lich
Fernitha
Figaro
Granite Juggernaut = Colosso de Granito
Grottenelle Stonecutter
Hazvongel
Hertilod
Inda Malayuri
Indrina Lamsensettle
Jerot Galgin
Kakkuu Spyder-Fiend = Ínfero-Aranha Kakkuu
Kas the Betrayer = Kas, o Traidor
Kaylan Renaudon
Ker-arach
Kevetta Dolindar
Khai Kiroth
Laysa Matulin
Lysan
Malaina van Talstiv
Mirror Shade = Sombra do Espelho
Miska the Wolf-Spider = Miska, a Aranha-Lobo
Moonlight Guardian = Guardião do Luar
Naxa
Nyssa Otellion
Orinix
Phisarazu Spyder-Fiend = Ínfero-Aranha Phisarazu
Quavilithku Spyder-Fiend = Ínfero-Aranha Quavilithku
Rack = Cavalete
Raklupis Spyder-Fiend = Ínfero-Aranha Raklupis
Redbud
Relentless Impaler = Empalador Implacável
Rerak
Rezran "Snake Eyes" Agrodro
Riffel
Sangora
Sarcelle Malinosh
Sarusanda Allester
Shanzezim
Spiderdragon = Dragão-Aranha
Star Angler = Pescador Estelar
Strahd, Master of Death House = Strahd, Mestre da Casa da Morte
Tasha the Witch = Tasha, a Bruxa
Teremini Nightsedge
Umberto Noblin
Uvashar
Vaeve
Valendar
Vlazok
Warforged Warrior = Guerreiro Forjado Bélico
Whirling Chandelier = Lustre Giratório
Windfall = Dádiva-do-Vento
Zastra
Elise
Isolde
Nosferatu
Podling = Vagem
Swarm of Maggots = Enxame de Larvas de Mosca
Swarm of Scarabs = Enxame de Escaravelhos
The Bagman = O Homem do Saco
Vampiric Mind Flayer = Devorador de Mentes Vampírico

# The Wild Beyond the Witchlight
Agdon Longscarf
Alagarthas
Amidor the Dandelion = Amidor, o Dente-de-Leão
Bavlorna Blightstraw
Brigganock
Bullywug Knight = Cavaleiro Bullywug
Campestri
Clapperclaw the Scarecrow = Bate-Garra, o Espantalho
Detached Shadow = Sombra Desprendida
Displacer Beast Kitten = Filhote de Fera Deslocadora
Elkhorn
Endelyn Moongrave
Envy = Inveja
Flying Rocking Horse = Cavalinho de Balanço Voador
Giant Dragonfly = Libélula Gigante
Giant Snail = Caracol Gigante
Giant Swan = Cisne Gigante
Glass Pegasus = Pégaso de Vidro
Glasswork Golem = Golem de Vidro
Gloam = Penumbra
Harengon Brigand = Bandoleiro Harengon
Harengon Sniper = Atirador Harengon
Iggwilv the Witch Queen = Iggwilv, a Rainha Bruxa
Jabberwock = Jaguadarte
Jingle Jangle
Kelek
Kettlesteam the Kenku = Chaleira, a Kenku
Living Doll = Boneca Viva
Mercion
Mister Light = Senhor Luz
Mister Witch = Senhor Bruxo
Molliver
Paper Bird = Pássaro de Papel
Pollenella the Honeybee = Pollenella, a Abelha
Raezil
Ringlerun
Selenelion Twin = Gêmeo Selenélio
Sir Talavar
Skabatha Nightshade
Skylla
Squirt the Oilcan = Esguicho, a Lata de Óleo
Strongheart = Coração-Forte
Swarm of Campestris = Enxame de Campestri
Thinnings = Desbastes
Tin Soldier = Soldadinho de Lata
Treant Sapling = Muda de Ente
Warduke
Will-o'-Wells = Fogo-Fátuo dos Poços
Zarak
Zargash

# Waterdeep
Ahmaergo
Ammalia Cassalanter
Aurinax
Avi
Awakened Rat = Rato Desperto
Barnibus Blastwind
Bepis Honeymaker
Black Viper = Víbora Negra
Blinded Troll = Troll Cego
Bonnie
Davil Starsong
Diatryma = Diátrima
Dining Table Mimic = Mímico Mesa de Jantar
Drow Gunslinger = Pistoleiro Drow
Durnan
Elzerina Cassalanter
Embric
Emmek Frewn
Engineer = Engenheiro
Fala Lefaliir
Falcon = Falcão
Fel'rekt Lafeen
Floon Blagmaar
Flying Staff = Cajado Voador
Griffon Cavalry Rider = Cavaleiro da Cavalaria de Grifos
Grinda Garloth
Grum'shar
Hester Barch
Hlam
Hrabbaz
Istrid Horn
Jalester Silvermane
Jandar Chergoba
Jarlaxle Baenre
Jenks
Kaevja Cynavern
Kalain
Krebbyg Masq'il'yr
Lady Gondafrey
Laeral Silverhand
Laiba "Nana" Rosse
Losser Mirklav
Magister Umbero Zastro = Magistrado Umbero Zastro
Manafret Cherryport
Manshoon Simulacrum = Simulacro de Manshoon
Mattrim "Threestrings" Mereg
Maxeene
Mechanical Bird = Pássaro Mecânico
Melannor Fellbranch
Meloon Wardragon
Mirt
Nar'l Xibrindas
Nat
Nihiloor
Nimblewright = Ágil Mecânico
Noska Ur'gray
Obaya Uday
Obliteros
Orond Gralhund
Osvaldo Cassalanter
Ott Steeltoes
Panopticus Wizard = Mago do Panopticus
Remallia Haventree
Renaer Neverember
Rishaal the Page-Turner = Rishaal, o Vira-Páginas
Saeth Cromley
Samara Strongbones
Shard Shunner = Evita-Fragmentos
Skeemo Weirdbottle
Soluun Xibrindas
Squiddly
Swarm of Books = Enxame de Livros
Swarm of Mechanical Spiders = Enxame de Aranhas Mecânicas
Sylgar
Talisolvanar "Tally" Fellbranch
Tashlyn Yafeera
Terenzio Cassalanter
Thorvin Twinbeard
Thrakkus
Tissina Khyret
Urstul Floxin
Vajra Safahr
Valetta
Victoro Cassalanter
Vincent Trench
Walking Statue of Waterdeep = Estátua Ambulante de Waterdeep
Willifort Crowelle
Xanathar
Yagra Stonefist
Yalah Gralhund
Yorn
Zhent Martial Arts Adept = Adepto de Artes Marciais Zhent
Ziraj the Hunter = Ziraj, o Caçador

# Waterdeep: Dungeon of the Mad Mage
Al'chaia
Animated Ballista = Balista Animada
Animated Jade Serpent = Serpente de Jade Animada
Animated Staff = Cajado Animado
Animated Statue = Estátua Animada
Animated Statue of Lolth = Estátua de Lolth Animada
Animated Stove = Fogão Animado
Animated Wand = Varinha Animada
Arcturia
Armored Troglodyte = Troglodita Encouraçado
Ashtyrranthor
Awakened Brown Bear = Urso Pardo Desperto
Awakened Elk = Alce Desperto
Awakened Giant Wasp = Vespa Gigante Desperta
Azal
Berlain Shadowdusk
Big Xorn = Xorn Grande
Blacktongue Bullywug = Bullywug Língua-Negra
Bore Worm = Verme Perfurador
Captain N'ghathrod = Capitão N'ghathrod
Carrion Ogre = Ogro Carniceiro
Cassiok Shadowdusk
Copper Stormforge
Crow = Gralha
Crystal Battleaxe = Machado de Batalha de Cristal
Crystal Golem = Golem de Cristal
Crystal Helm Nothic = Nothic do Elmo de Cristal
Deformed Duergar = Duergar Deformado
Dezmyr Shadowdusk
Drivvin Freth
Emberosa
Ezzat
Fazrian
Fidelio
Five-Armed Troll = Troll de Cinco Braços
Flying Trident = Tridente Voador
Flying Wand = Varinha Voadora
Giant Flying Spider = Aranha Voadora Gigante
Giant Gelatinous Cube = Cubo Gelatinoso Gigante
Glyster
Gorka Tharn
Halaster Blackcloak
Halaster Horror = Horror de Halaster
Halaster Puppet = Marionete de Halaster
Hammer-Handed Golem = Golem Mão-de-Martelo
Haungharassk
Horned Sister = Irmã Chifruda
Hrossk
Huge Gray Ooze = Gosma Cinzenta Enorme
Intelligent Black Pudding = Pudim Negro Inteligente
Iron Spider = Aranha de Ferro
Junior Drow Priestess of Lolth = Sacerdotisa Drow de Lolth Júnior
Kavil Mereshanter
Keresta Delvingstone
Kol'daan
Lava Child = Criança de Lava
Left Hand of Manshoon = Mão Esquerda de Manshoon
Living Unseen Servant = Servo Invisível Vivo
Mad Golem = Golem Louco
Maddgoth's Homunculus = Homúnculo de Maddgoth
Marta Moonshadow
Melissara Shadowdusk
Metal Wasp = Vespa de Metal
Mobar
Muiral
Mutated Drow = Drow Mutante
Nerozar the Defeated = Nerozar, o Derrotado
Nester
Old Troglodyte = Troglodita Velho
Otto
Play-by-Play Generator = Gerador de Narração
Poison Weird = Estranho do Veneno
Portia Dzuth
Preeta Kreepa
Rabbithead = Cabeça-de-Coelho
Rishindar
Rowboat Mimic = Mímico Barco a Remo
Runed Behir = Behir Rúnico
Scaladar
Shadow Assassin = Assassino das Sombras
Shapechanged Roper = Roper Metamorfoseado
Shockerstomper = Pisa-Choque
Shunn Shurreth
Sing-Along = Canta-Junto
Stalagma Steelshadow
Statue of Vergadain = Estátua de Vergadain
Stonecloak = Manto-de-Pedra
Sundeth
Thwad Underbrew
Torbit
Trenzia
Trobriand
Umbraxakar
Undead Bulette = Bulette Morto-Vivo
Undead Shambling Mound = Monte Ambulante Morto-Vivo
Valtagar Steelshadow
Vertrand Shadowdusk
Vond
Werebat = Homem-Morcego
Wooden Donkey = Burro de Madeira
Wyllow
Xarann A'Daragon
Xorta
Yrlakka
Zalthar Shadowdusk
Zorak Lightdrinker
Zox Clammersham
Zress Orlezziir

# Stranger Things e outros
Corrupted Rat = Rato Corrompido
Cultist of Demogorgon = Cultista de Demogorgon
Dardew
Demobat = Demomorcego
Demodog = Democão
Demodragon = Demodragão
Demogorgon Spawn = Cria de Demogorgon
Flizzlebin
Giant Corrupted Rat = Rato Corrompido Gigante
Imp Trickster = Diabrete Trapaceiro
Korex
Rilly June
Swarm of Corrupted Rats = Enxame de Ratos Corrompidos
Vine Blight Tangler = Praga de Vinhas Emaranhadora
`);
