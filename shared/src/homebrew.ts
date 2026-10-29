// Conteúdo próprio (homebrew e terceiros) que não existe no 5etools, no mesmo formato
// JSON dele. `withHomebrew` junta as subclasses aos arquivos de classe antes de o
// catálogo ser montado, então elas seguem as mesmas regras de edição (`contentVisible`)
// e de texto que o resto. Os textos já estão em português; os nomes ficam em inglês e
// são traduzidos pelo glossário (glossary/proprias-personagem.ts).

type Json = any;

// Livros próprios: id da fonte → nome mostrado no assistente. Fonte sem data conta como
// pré-5.5 (`isPre55`).
export const HOMEBREW_BOOKS: Record<string, string> = {
  PoTavern: "Po's Tavern Homebrew",
};

// ---- Caravaneer (Artífice), Po's Tavern Homebrew ----
// Escrita para o Artífice 2014 (Tasha): entra na ficha 5e no Artífice TCE e, como as
// outras subclasses do Tasha, no modo "Compatível com pré-5.5" do Artífice 2024 (EFA).

const CARAVANEER_SOURCE = 'PoTavern';
const NAME = 'Caravaneer';

interface FeatureDef {
  name: string;
  level: number;
  entries: Json[];
}

const table = (colLabels: string[], rows: string[][]) => ({ type: 'table', colLabels, rows });
const entries = (name: string, list: Json[]) => ({ type: 'entries', name, entries: list });
const list = (items: Json[]) => ({ type: 'list', items });

const CARAVANEER_FEATURES: FeatureDef[] = [
  {
    name: 'Tool Proficiency',
    level: 3,
    entries: [
      'Quando você adota esta especialização de Artífice no 3º nível, ganha proficiência com Ferramentas de Pedreiro. Se já tiver essa proficiência, ganha proficiência com outro tipo de ferramenta de artesão à sua escolha.',
    ],
  },
  {
    name: 'Caravaneer Spells',
    level: 3,
    entries: [
      'A partir do 3º nível, você sempre tem certas magias preparadas depois de alcançar determinados níveis nesta classe, como mostra a tabela Magias do Caravaneiro. Essas magias contam como magias de artífice para você, mas não contam no número de magias de artífice que você prepara.',
      table(
        ['Nível de Artífice', 'Magias do Caravaneiro'],
        [
          ['3º', 'Raio de Fogo, Névoa Obscurecente, Palavra Curativa'],
          ['5º', 'Cordão de Flechas, Oração de Cura'],
          ['9º', 'Clarividência, Nuvem Fétida'],
          ['13º', 'Defensor da Fé, Santuário Particular de Mordenkainen'],
          ['17º', 'Consagrar, Círculo de Teleporte'],
        ],
      ),
    ],
  },
  {
    name: 'Arcane Caravan',
    level: 3,
    entries: [
      'No 3º nível, você construiu um lar móvel conhecido como caravana arcana. As estatísticas dela estão abaixo e melhoram no 9º e no 15º nível. Você decide a aparência da caravana arcana e pode usar uma ação para controlá-la com um console dentro dela.',
      'Dentro da caravana arcana há uma moradia extradimensional, quente e seca, sejam quais forem as condições do lado de fora. Você pode criar a planta que quiser com o espaço indicado nas estatísticas. O lugar é mobiliado e decorado como você escolher, mas precisa ter uma lareira ligada à chaminé do lado de fora, um console e pelo menos uma porta e uma janela. Qualquer equipamento ou mobília conjurado dentro da caravana arcana se desfaz em fumaça se for retirado dela. Você pode usar uma ação com Ferramentas de Pedreiro para mudar a planta quando não houver nenhuma criatura dentro além de você.',
      'Uma vez por rodada, se dano de fogo for causado à lareira, a caravana arcana recupera 2d4 + 2 pontos de vida. Se os pontos de vida dela chegarem a zero, todas as criaturas e objetos dentro da moradia extradimensional são expelidos pela chaminé e ficam caídos nos espaços livres mais próximos, sofrendo 2d6 de dano de concussão mais o dano que exceder o que a caravana arcana sofreu. Nenhuma criatura pode entrar na caravana arcana nem chamá-la de volta até que ela seja revivida. Você pode gastar 1 hora trabalhando com Ferramentas de Pedreiro e gastar um espaço de magia de 1º círculo ou maior para revivê-la com todos os pontos de vida.',
      'Com Ferramentas de Pedreiro, você pode gastar 8 horas para construir uma nova caravana arcana. Se já tiver uma caravana arcana desta característica, a primeira perece na hora.',
      'Caravana Arcana: Veículo Grande ou Enorme (3.000 ou 9.000 libras)',
      list([
        'Classe de Armadura 15 (armadura natural)',
        'Pontos de Vida 2 + seu modificador de Inteligência + 5 × seu nível de artífice',
        'Deslocamento 25 pés (50 pés a partir do 9º nível)',
        'FOR 18 (+4), DES 7 (−2), CON 20 (+5)',
      ]),
      'Traços da caravana:',
      entries('Foco da Chaminé', [
        'Se uma magia que afeta uma área for conjurada a até 5 pés da lareira, como Mãos Flamejantes ou Névoa Obscurecente, o conjurador pode fazer com que ela se origine ou se centre na chaminé da caravana, afetando a área do lado de fora. Esse efeito não causa dano à própria caravana.',
      ]),
      entries('Moradia Extradimensional', [
        'A moradia dentro da caravana pode ter até 10 cubos, cada um com 10 pés de lado (100 cubos a partir do 9º nível).',
      ]),
      entries('Elo de Retorno', [
        'Você pode usar uma ação para chamar a caravana de volta, fazendo-a viajar até onde você está a partir de até 5 milhas de distância (de qualquer lugar do mesmo plano de existência a partir do 9º nível).',
      ]),
      'Ações do console:',
      entries('Ligar/Desligar Farol', [
        'Uma parte da caravana emite ou apaga luz plena num raio de 30 pés e penumbra por mais 30 pés.',
      ]),
      entries('Traçar Rota', [
        'Quem controla escolhe um destino que consegue ver ou já viu e uma rota aproximada. A caravana segue a rota até o destino sozinha.',
      ]),
      entries('Usar Periscópio (ação bônus)', ['Você consegue ver o lado de fora como se estivesse no espaço da caravana.']),
    ],
  },
  {
    name: 'Sentient Host',
    level: 3,
    entries: [
      'Característica opcional. Alguns lares mágicos são habitados por um anfitrião espiritual senciente, como Calcifer, de O Castelo Animado, e Idris, da TARDIS do Doutor. Ao criar uma nova caravana arcana, você pode dar a ela um anfitrião senciente com as regras de Itens Mágicos Sencientes do Livro do Mestre, adaptando os termos a um veículo. Ele pode ser um espírito tangível guardado dentro da moradia extradimensional ou a própria caravana arcana.',
      'Você pode criar o seu anfitrião senciente com a ajuda das tabelas a seguir (role 1d12 para o tipo e 1d6 para cada uma das outras).',
      table(
        ['d12', 'Tipo de criatura (só aparência)'],
        [
          ['1', 'Aberração'],
          ['2', 'Celestial'],
          ['3', 'Constructo'],
          ['4', 'Dragão'],
          ['5', 'Elemental'],
          ['6', 'Fada'],
          ['7', 'Corruptor'],
          ['8', 'Monstruosidade'],
          ['9', 'Limo'],
          ['10', 'Planta'],
          ['11', 'Morto-vivo'],
          ['12', 'Combine dois'],
        ],
      ),
      table(
        ['d6', 'Manifestação'],
        [
          ['1', 'A própria caravana arcana'],
          ['2', 'Dentro das paredes da moradia extradimensional'],
          ['3', 'Parte do console'],
          ['4', 'A lareira'],
          ['5', 'Uma decoração'],
          ['6', 'Uma entidade flutuante'],
        ],
      ),
      table(
        ['d6', 'Origem'],
        [
          ['1', 'Antigo ser vivo'],
          ['2', 'Patrono de bruxo'],
          ['3', 'Inteligência artificial'],
          ['4', 'Extensão da alma do Caravaneiro'],
          ['5', 'Objeto despertado'],
          ['6', 'Representante de uma divindade'],
        ],
      ),
      table(
        ['d6', 'Poder dentro da moradia extradimensional'],
        [
          ['1', 'Nenhum'],
          ['2', 'Move móveis e decorações à vontade'],
          ['3', 'Escreve em qualquer coisa sem usar caneta'],
          ['4', 'Tranca ou destranca portas'],
          ['5', 'Reproduz um truque não violento'],
          ['6', 'Faz todo o seu bacon queimar'],
        ],
      ),
    ],
  },
  {
    name: 'Zone of Hospitality',
    level: 5,
    entries: [
      'No 5º nível, você consegue gerar zonas que funcionam como pequenos santuários mágicos para seus aliados. Quando uma criatura recupera pontos de vida a até 5 pés de um objeto com uma propriedade da sua Engenhoca Mágica, ela ganha pontos de vida temporários iguais ao seu modificador de Inteligência mais o dobro do seu bônus de proficiência.',
    ],
  },
  {
    name: 'Improved Arcane Caravan',
    level: 9,
    entries: [
      'No 9º nível, sua caravana arcana melhora:',
      list([
        'Deslocamento: passa a 50 pés.',
        'Moradia Extradimensional: o espaço máximo passa a 100 cubos.',
        'Elo de Retorno: você pode chamar a caravana de qualquer lugar do mesmo plano de existência.',
        'Mobilidade Universal: você pode gastar 1 hora trabalhando com Ferramentas de Pedreiro para trocar o deslocamento da caravana por deslocamento de escalada ou de natação igual ao deslocamento base dela.',
      ]),
    ],
  },
  {
    name: 'Superior Arcane Caravan',
    level: 15,
    entries: [
      'No 15º nível, sua caravana arcana melhora de novo:',
      list([
        'Mobilidade Universal: você também pode dar à caravana deslocamento de voo.',
        'Teleporte de Navegação (ação do console): a caravana se teleporta para um destino em que esteve no mesmo plano de existência nos últimos 7 dias. Depois de usada, essa ação só pode ser usada de novo na próxima alvorada.',
      ]),
    ],
  },
];

const CARAVANEER_SPELLS = {
  3: ['fire bolt', 'fog cloud', 'healing word'],
  5: ['cordon of arrows', 'prayer of healing'],
  9: ['clairvoyance', 'stinking cloud'],
  13: ['guardian of faith', "mordenkainen's private sanctum"],
  17: ['hallow', 'teleportation circle'],
};

// Uma cópia por versão do Artífice: TCE (5e 2014) e EFA (5.5, só no modo compatível).
function caravaneer(classSource: string) {
  const featureUid = (f: FeatureDef) => `${f.name}|Artificer|${classSource}|${NAME}|${CARAVANEER_SOURCE}|${f.level}`;
  return {
    subclass: {
      name: NAME,
      shortName: NAME,
      source: CARAVANEER_SOURCE,
      edition: 'classic',
      className: 'Artificer',
      classSource,
      additionalSpells: [{ prepared: CARAVANEER_SPELLS }],
      subclassFeatures: CARAVANEER_FEATURES.map(featureUid),
    },
    features: CARAVANEER_FEATURES.map((f) => ({
      ...f,
      source: CARAVANEER_SOURCE,
      className: 'Artificer',
      classSource,
      subclassShortName: NAME,
      subclassSource: CARAVANEER_SOURCE,
    })),
  };
}

const HOMEBREW = ['TCE', 'EFA'].map(caravaneer);

// Junta as subclasses próprias ao arquivo de cada classe (o catálogo só liga uma
// subclasse à classe do mesmo arquivo).
export function withHomebrew(classFiles: Json[]): Json[] {
  return classFiles.map((file) => {
    const classes = (Array.isArray(file?.class) ? file.class : []).map((c: Json) => `${c.name}|${c.source}`.toLowerCase());
    const mine = HOMEBREW.filter((h) => classes.includes(`${h.subclass.className}|${h.subclass.classSource}`.toLowerCase()));
    if (!mine.length) return file;
    return {
      ...file,
      subclass: [...(file.subclass ?? []), ...mine.map((h) => h.subclass)],
      subclassFeature: [...(file.subclassFeature ?? []), ...mine.flatMap((h) => h.features)],
    };
  });
}
