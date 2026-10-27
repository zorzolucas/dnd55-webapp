import { termPt } from './glossary';

// Texto das ações e traços dos monstros do 5etools em português. As frases do statblock
// seguem fórmulas ("Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 7 (1d8 + 3)
// piercing damage."), então cada frase passa por regras de frases inteiras e de pedaços. Uma
// frase só é trocada se ficar sem inglês; a que sobra (prosa própria do monstro) fica como está.

const DAMAGE = 'acid|bludgeoning|cold|fire|force|lightning|necrotic|piercing|poison|psychic|radiant|slashing|thunder';
const ABILITY = 'Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma';
const SKILL =
  'Acrobatics|Animal Handling|Arcana|Athletics|Deception|History|Insight|Intimidation|Investigation|Medicine|Nature|Perception|Performance|Persuasion|Religion|Sleight of Hand|Stealth|Survival';
const CONDITION =
  'Blinded|Charmed|Deafened|Exhaustion|Frightened|Grappled|Incapacitated|Invisible|Paralyzed|Petrified|Poisoned|Prone|Restrained|Stunned|Unconscious';
const COND_RE = `(${CONDITION.toLowerCase()}|${CONDITION})`;
const SHAPE = 'Cone|Cube|Cylinder|Emanation|Line|Sphere';
const SIZE = 'Tiny|Small|Medium|Large|Huge|Gargantuan';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
// Termo do glossário com a inicial maiúscula ("fire" → "Fogo").
const pt = (s: string, kind?: Parameters<typeof termPt>[1]) => termPt(cap(s.trim()), kind);

// "de dano de Fogo", "de dano Cortante".
const DAMAGE_NOUNS = new Set(['Fogo', 'Frio', 'Veneno', 'Energia', 'Concussão']);
const damageType = (t: string) => (DAMAGE_NOUNS.has(pt(t)) ? `de ${pt(t)}` : pt(t));
// Condição concordando com o sujeito ("Amedrontado" → "Amedrontada").
const agree = (word: string, f: boolean) => (f ? word.replace(/o$/, 'a') : word);

const SHAPES_PT: Record<string, string> = {
  cone: 'Cone',
  cube: 'Cubo',
  cylinder: 'Cilindro',
  emanation: 'Emanação',
  line: 'Linha',
  sphere: 'Esfera',
};
const SIZES_PT: Record<string, string> = {
  tiny: 'Miúda',
  small: 'Pequena',
  medium: 'Média',
  large: 'Grande',
  huge: 'Enorme',
  gargantuan: 'Imensa',
};
const COUNT: Record<string, [string, string]> = {
  one: ['um', 'uma'],
  two: ['dois', 'duas'],
  three: ['três', 'três'],
  four: ['quatro', 'quatro'],
  five: ['cinco', 'cinco'],
  six: ['seis', 'seis'],
};
const count = (n: string, fem = false) => COUNT[n.toLowerCase()]?.[fem ? 1 : 0] ?? n;
const ORDINAL = (n: string) => `${n}º`;

// Sujeito da frase ("The dragon", "It"): em português fica oculto.
const S = "(?:[Tt]he [a-z][\\w'’-]*(?: [a-z][\\w'’-]*){0,3}?|[Ii]t|[Hh]e|[Ss]he)";
const N = '(\\d+)';
const D = `((?:\\d+(?: \\([^)]*\\))?|\\d*d\\d+[^ ]*) (?:(?:${DAMAGE}) )?damage)`;
const A = `(${ABILITY})`;

type Rule = [RegExp, string | ((...m: string[]) => string)];

// Pedaços que aparecem dentro de várias frases.
const PIECES: Rule[] = [
  [/\bMelee or Ranged Weapon Attack:/g, 'Ataque com Arma Corpo a Corpo ou à Distância:'],
  [/\bMelee Weapon Attack:/g, 'Ataque com Arma Corpo a Corpo:'],
  [/\bRanged Weapon Attack:/g, 'Ataque com Arma à Distância:'],
  [/\bMelee or Ranged Spell Attack:/g, 'Ataque Mágico Corpo a Corpo ou à Distância:'],
  [/\bMelee Spell Attack:/g, 'Ataque Mágico Corpo a Corpo:'],
  [/\bRanged Spell Attack:/g, 'Ataque Mágico à Distância:'],
  [/\bMelee or Ranged Attack Roll:/g, 'Jogada de Ataque Corpo a Corpo ou à Distância:'],
  [/\bMelee Attack Roll:/g, 'Jogada de Ataque Corpo a Corpo:'],
  [/\bRanged Attack Roll:/g, 'Jogada de Ataque à Distância:'],
  [/^Hit or Miss:/, 'Acerto ou Erro:'],
  [/^Hit:/, 'Acerto:'],
  [/^Miss:/, 'Erro:'],
  [/^Failure or Success:/, 'Falha ou Sucesso:'],
  [/^Failure by (\d+) or More:/, 'Falha por $1 ou Mais:'],
  [/^First Failure:/, 'Primeira Falha:'],
  [/^Second Failure:/, 'Segunda Falha:'],
  [/^Failure:/, 'Falha:'],
  [/^Success:/, 'Sucesso:'],
  [/^Trigger:/, 'Gatilho:'],
  [/^Response:/, 'Resposta:'],
  [new RegExp(`^${A} Saving Throw:`), (_, a) => `Salvaguarda de ${pt(a)}:`],
  [/^Half damage( only)?\./, 'Metade do dano.'],
  [/([+\-−]\d+) to hit with spell attacks\b/g, '$1 para acertar com ataques mágicos'],
  [/([+\-−]\d+) to hit with (\w[\w ]*?)(?=\))/g, (_, n, w) => `${n} para acertar com ${pt(w)}`],
  [/([+\-−]\d+) to hit\b/g, '$1 para acertar'],
  [/\bBonus equals your spell attack modifier\b/g, 'Bônus igual ao seu modificador de ataque mágico'],
  [/\b(or )?reach (\d+) ft\.(,?)/g, (_, or, n, c) => `${or ? 'ou ' : ''}alcance ${n} pés${c || '.'}`],
  [/\b(or )?ranged? (\d+(?:\/\d+)?) ft\.(,?)/g, (_, or, n, c) => `${or ? 'ou ' : ''}distância ${n} pés${c || '.'}`],
  [/\b(?:in|to) a (\d+)-foot[- ]radius\b/g, 'em um raio de $1 pés'],
  [/\bone target in the [a-z][\w' -]*?'s space\b/g, 'um alvo no espaço dela'],
  [
    new RegExp(`\\bone (${SIZE}) or smaller creature\\b`, 'gi'),
    (_, s) => `uma criatura ${SIZES_PT[s.toLowerCase()]} ou menor`,
  ],
  [/\bone prone creature\b/g, 'uma criatura Caída'],
  [/\bone grappled creature\b/g, 'uma criatura Agarrada'],
  [/\bone (target|creature)\b/g, (_, w) => (w === 'target' ? 'um alvo' : 'uma criatura')],
  [
    /\b(two|three) (targets|creatures)\b/g,
    (_, n, w) => (w === 'targets' ? `${count(n)} alvos` : `${count(n, true)} criaturas`),
  ],
  [new RegExp(`\\bDC (\\d+) ${A} saving throw\\b`, 'g'), (_, n, a) => `salvaguarda de ${pt(a)} CD ${n}`],
  [new RegExp(`\\b${A} saving throw\\b`, 'g'), (_, a) => `salvaguarda de ${pt(a)}`],
  [
    new RegExp(`\\bDC (\\d+) ${A} \\((${SKILL})\\) check\\b`, 'g'),
    (_, n, a, s) => `teste de ${pt(a)} (${pt(s)}) CD ${n}`,
  ],
  [new RegExp(`\\b${A} \\((${SKILL})\\) check\\b`, 'g'), (_, a, s) => `teste de ${pt(a)} (${pt(s)})`],
  [new RegExp(`\\b${A} \\((${SKILL})\\)`, 'g'), (_, a, s) => `${pt(a)} (${pt(s)})`],
  [/\(escape DC (\d+)\)/g, '(CD $1 para escapar)'],
  [
    new RegExp(`\\b(\\d+(?: \\([^)]*\\))?|\\d*d\\d+[^ ]*) (${DAMAGE}) damage\\b`, 'gi'),
    (_, n, t) => `${n} de dano ${damageType(t)}`,
  ],
  [/\b(\d+ \([^)]*\)) damage\b/g, '$1 de dano'],
  [/(?<=\d\)?) plus (?=\d)/g, ' mais '],
  [/, plus (?=\d)/g, ', mais '],
  [/(?<=\d\)?),? (?:and|plus) (?=\d)/g, ' mais '],
  [/(?<=dano (?:de )?\S+),? or (?=\d)/g, ', ou '],
  [/(?<=dano (?:de )?\S+)(,?) plus (?=\d)/g, '$1 mais '],
  [/ if used with two hands to make a melee attack\b/g, ' se usada com as duas mãos em um ataque corpo a corpo'],
  [/ (?:if|when) used with two hands\b/g, ' se usada com as duas mãos'],
  [/ if the attack roll had Advantage\b/gi, ' se a jogada de ataque tiver Vantagem'],
  [/ while enlarged\b/g, ' enquanto ampliado'],
];

// Frases inteiras (depois dos pedaços). $1… são os grupos; o sujeito some.
const SENTENCES: Rule[] = [
  [
    /^(.+?) must succeed on a salvaguarda de (\S+) CD (\d+)( against this magic)? or (.+)\.$/,
    (all, who, a, dc, magic, what) => {
      const w = subject(who);
      const c = w && consequence(what, fem(w));
      return w && c
        ? `${w} precisa ser bem-sucedid${fem(w) ? 'a' : 'o'} em uma salvaguarda de ${a} CD ${dc}${magic ? ' contra essa magia' : ''} ou ${c}.`
        : all;
    },
  ],
  [
    /^(.+?) must make a salvaguarda de (\S+) CD (\d+)( against this magic)?, taking (.+?) on a failed save, or half as much damage on a successful one\.$/,
    (all, who, a, dc, magic, d) => {
      const w = subject(who);
      return w
        ? `${w} faz uma salvaguarda de ${a} CD ${dc}${magic ? ' contra essa magia' : ''}, sofrendo ${d} se falhar, ou metade desse dano se for bem-sucedid${fem(w) ? 'a' : 'o'}.`
        : all;
    },
  ],
  [
    /^(.+?) must make a salvaguarda de (\S+) CD (\d+)( against this magic)?\.$/,
    (all, who, a, dc, magic) => {
      const w = subject(who);
      return w ? `${w} faz uma salvaguarda de ${a} CD ${dc}${magic ? ' contra essa magia' : ''}.` : all;
    },
  ],
  [
    /^(\d.*?), and the target must succeed on a salvaguarda de (\S+) CD (\d+) or (.+)\.$/,
    (all, d, a, dc, what) => {
      const c = consequence(what);
      return c ? `${d}, e o alvo precisa ser bem-sucedido em uma salvaguarda de ${a} CD ${dc} ou ${c}.` : all;
    },
  ],
  [
    new RegExp(`^${S} makes (one|two|three|four|five|six) (?:([\\w ]+?) )?attacks?([:.])$`, 'i'),
    (_, n, w, end) =>
      `Faz ${count(n)} ${n.toLowerCase() === 'one' ? 'ataque' : 'ataques'}${w ? ` de ${pt(w)}` : ''}${end}`,
  ],
  [
    new RegExp(
      `^${S} makes (one|two|three|four) (\\w[\\w ]*?) attacks? and (one|two|three|four) (\\w[\\w ]*?) attacks?([:.])$`,
      'i',
    ),
    (_, n1, w1, n2, w2, end) =>
      `Faz ${count(n1)} ${n1.toLowerCase() === 'one' ? 'ataque' : 'ataques'} de ${pt(w1)} e ${count(n2)} ${n2.toLowerCase() === 'one' ? 'ataque' : 'ataques'} de ${pt(w2)}${end}`,
  ],
  [new RegExp(`^${S} makes two melee attacks\\.$`), 'Faz dois ataques corpo a corpo.'],
  [
    new RegExp(`^${S} makes two melee attacks or two ranged attacks\\.$`),
    'Faz dois ataques corpo a corpo ou dois ataques à distância.',
  ],
  [new RegExp(`^${S} makes two weapon attacks\\.$`), 'Faz dois ataques com arma.'],
  [/^It then makes (two|three|four) attacks:$/, (_, n) => `Depois, faz ${count(n)} ataques:`],
  [
    /^one with its (\w+) and (one|two) with its (\w+)\.$/,
    (_, a, n, b) => `um de ${pt(cap(a))} e ${count(n)} de ${pt(cap(n === 'one' ? b : b.replace(/s$/, '')))}.`,
  ],
  [/^two with its (\w+)\.$/, (_, a) => `dois de ${pt(cap(a.replace(/s$/, '')))}.`],
  [new RegExp(`^${S} makes a (\\w+) attack\\.$`, 'i'), (_, w) => `Faz um ataque de ${pt(w)}.`],
  [
    new RegExp(`^${S} has advantage on saving throws against spells and other magical effects\\.$`, 'i'),
    'Tem Vantagem em salvaguardas contra magias e outros efeitos mágicos.',
  ],
  [
    new RegExp(`^If ${S} fails a saving throw, (?:it|he|she) can choose to succeed instead\\.$`),
    'Se falhar em uma salvaguarda, pode escolher ser bem-sucedido.',
  ],
  [new RegExp(`^${S} can breathe air and water\\.$`), 'Pode respirar ar e água.'],
  [new RegExp(`^${S} can breathe only underwater\\.$`), 'Só pode respirar debaixo d’água.'],
  [
    new RegExp(
      `^${S} can climb difficult surfaces, including (?:upside down on|along) ceilings, without needing to make an ability check\\.$`,
    ),
    'Pode escalar superfícies difíceis, inclusive de cabeça para baixo no teto, sem precisar fazer um teste de atributo.',
  ],
  [
    /^Any equipment (?:it|he|she) is wearing or carrying isn't transformed\.$/,
    'O equipamento que veste ou carrega não se transforma.',
  ],
  [
    /^(?:It|He|She) reverts to (?:its|his|her) true form if (?:it|he|she) dies\.$/,
    'Volta à forma verdadeira se morrer.',
  ],
  [
    new RegExp(
      `^(?:A|An|The|Each) (?:${COND_RE} )?(creature|target) can repeat the (?:saving throw|save) at the end of each of its turns, ending the (?:effect|${COND_RE} condition) on itself on a success\\.$`,
    ),
    (_, c, w) =>
      `${w === 'target' ? 'O alvo' : 'A criatura'}${c ? ` ${agree(pt(c), w !== 'target').toLowerCase()}` : ''} pode repetir a salvaguarda no fim de cada um de seus turnos, encerrando o efeito em si com um sucesso.`,
  ],
  [
    /^If a creature's saving throw is successful or the effect ends for it, the creature is immune to the [a-z][\w' -]*?'s ([A-Z][\w ]+?) for the next (\d+) hours\.$/,
    (_, f, n) =>
      `Se a salvaguarda da criatura for bem-sucedida ou o efeito terminar para ela, a criatura fica imune a ${pt(f, 'feature')} dessa criatura pelas próximas ${n} horas.`,
  ],
  [/^Until this grapple ends, the target is restrained\.$/, 'Até a agarrada terminar, o alvo fica Impedido.'],
  [
    new RegExp(
      `^If the target is a (${SIZE}) or smaller creature, it is grappled \\(CD (\\d+) para escapar\\)(?: and is restrained until this grapple ends| and has the Restrained condition until the grapple ends)?\\.$`,
    ),
    (all, sz, dc) =>
      `Se o alvo for uma criatura ${SIZES_PT[sz.toLowerCase()]} ou menor, fica Agarrado (CD ${dc} para escapar)${/restrain/i.test(all) ? ' e Impedido enquanto estiver agarrado' : ''}.`,
  ],
  [
    /^(one|two|three|four) with its (\w+) and (one|two|three|four) with its (\w+)\.$/,
    (_, n1, a, n2, b) => `${count(n1)} de ${pt(a.replace(/s$/, ''))} e ${count(n2)} de ${pt(b.replace(/s$/, ''))}.`,
  ],
  [/^(one|two|three|four) with its (\w+)\.$/, (_, n, a) => `${count(n)} de ${pt(a.replace(/s$/, ''))}.`],
  [
    new RegExp(`^${S} exhales (\\w+(?: \\w+)?) in an? (\\d+)-foot (cone|line that is (\\d+) feet wide)\\.$`),
    (_, w, ft, sh, wd) =>
      `Exala ${pt(w)} em ${wd ? `uma linha de ${ft} pés de comprimento e ${wd} pés de largura` : `um cone de ${ft} pés`}.`,
  ],
  [
    new RegExp(`^On a success, ${S} drops to (\\d+) hit points? instead\\.$`),
    (_, n) => `Com um sucesso, fica com ${n} Ponto${n === '1' ? '' : 's'} de Vida.`,
  ],
  [
    new RegExp(`^Any equipment ${S} (?:wears or carries|is wearing or carrying) is invisible with it\\.$`),
    'O equipamento que veste ou carrega fica invisível junto.',
  ],
  [
    new RegExp(`^${S} targets one or more creatures it can see within (\\d+) feet of it\\.$`),
    'Escolhe como alvo uma ou mais criaturas que possa ver a até $1 pés.',
  ],
  [
    new RegExp(`^${S} makes (two|three|four) attacks, only one of which can be an? (\\w+) attack\\.$`),
    (_, n, w) => `Faz ${count(n)} ataques, sendo no máximo um de ${pt(w)}.`,
  ],
  [
    new RegExp(`^${S} takes the (\\w+)(?:, (\\w+),)? or (\\w+) action\\.$`),
    (_, a, b, c) =>
      `Usa a ação ${[a, b]
        .filter(Boolean)
        .map((x) => pt(x))
        .join(', ')} ou ${pt(c)}.`,
  ],
  [new RegExp(`^${S} uses (?:its )?([A-Z][\\w' ]+?)\\.$`), (_, f) => `Usa ${pt(f, 'feature')}.`],
  [
    /^If the target is a creature, it must succeed on a salvaguarda de (\S+) CD (\d+) or be knocked prone\.$/,
    'Se o alvo for uma criatura, ele precisa ser bem-sucedido em uma salvaguarda de $1 CD $2 ou será derrubado (Caído).',
  ],
  [
    new RegExp(
      `^(?:${S} can innately cast|It can innately cast) the following spells, requiring no (material )?components:$`,
      'i',
    ),
    (_, mat) =>
      `Pode conjurar as seguintes magias de forma inata, sem precisar de componentes${mat ? ' materiais' : ''}:`,
  ],
  [
    new RegExp(
      `^(?:${S}'s|Its|His|Her) (innate )?spellcasting ability is ${A} \\(spell save DC (\\d+)(?:, ([+\\-−]\\d+) para acertar com ataques mágicos)?\\)\\.$`,
      'i',
    ),
    (_, inn, a, dc, hit) =>
      `Seu atributo de conjuração${inn ? ' inata' : ''} é ${pt(a)} (CD ${dc} para salvaguarda de magia${hit ? `, ${hit} para acertar com ataques mágicos` : ''}).`,
  ],
  [
    new RegExp(`^${S} (?:is|is an?|is a) (\\d+)(?:st|nd|rd|th)-level spellcaster\\.$`, 'i'),
    (_, n) => `É um conjurador de ${ORDINAL(n)} nível.`,
  ],
  [
    new RegExp(`^${S} is an? (\\d+)(?:st|nd|rd|th)-level spellcaster\\.$`, 'i'),
    (_, n) => `É um conjurador de ${ORDINAL(n)} nível.`,
  ],
  [
    new RegExp(`^${S} (?:has|knows) the following (\\w+) spells(?: prepared)?:$`, 'i'),
    (_, c) => `Tem as seguintes magias de ${pt(c).toLowerCase()} preparadas:`,
  ],
  [
    new RegExp(
      `^${S} casts one of the following spells, (?:requiring no (material |spell )?components and )?using ${A} as the spellcasting ability \\(spell save DC (\\d+)(?:, ([+\\-−]\\d+) para acertar com ataques mágicos)?\\):$`,
      'i',
    ),
    (_, comp, a, dc, hit) =>
      `Conjura uma das magias a seguir${comp ? `, sem precisar de componentes${comp.trim() === 'material' ? ' materiais' : ''}` : ''}, usando ${pt(a)} como atributo de conjuração (CD ${dc} para salvaguarda de magia${hit ? `, ${hit} para acertar com ataques mágicos` : ''}):`,
  ],
  [
    new RegExp(
      `^${S} casts one of the following spells, requiring no (material |spell )?components and using ${A} as the spellcasting ability:$`,
      'i',
    ),
    (_, comp, a) =>
      `Conjura uma das magias a seguir, sem precisar de componentes${comp?.trim() === 'material' ? ' materiais' : ''}, usando ${pt(a)} como atributo de conjuração:`,
  ],
  [
    /^It regains its expended spell slots when it finishes a short or long rest\.$/,
    'Recupera os espaços de magia gastos ao terminar um Descanso Curto ou Longo.',
  ],
  [/^Half damage\.$/, 'Metade do dano.'],
  [
    /^On a successful save, (?:a|the) creature takes half as much damage only\.$/,
    'Com um sucesso, a criatura sofre apenas metade do dano.',
  ],
  [
    /^(?:Each|Every) creature in that (area|line|cone) must make a salvaguarda de (\S+) CD (\d+)\.$/,
    (_, w, a, dc) =>
      `Cada criatura ${w === 'area' ? 'nessa área' : w === 'line' ? 'nessa linha' : 'nesse cone'} faz uma salvaguarda de ${a} CD ${dc}.`,
  ],
  [
    /^(?:Each|Every) creature in that (area|line|cone) must make a salvaguarda de (\S+) CD (\d+), taking (.+?) on a failed save, or half as much damage on a successful one\.$/,
    (_, w, a, dc, d) =>
      `Cada criatura ${w === 'area' ? 'nessa área' : w === 'line' ? 'nessa linha' : 'nesse cone'} faz uma salvaguarda de ${a} CD ${dc}, sofrendo ${d} se falhar, ou metade desse dano se for bem-sucedida.`,
  ],
  [
    /^Each creature within (\d+) feet of that point must make a salvaguarda de (\S+) CD (\d+), taking (.+?) on a failed save, or half as much damage on a successful one\.$/,
    (_, ft, a, dc, d) =>
      `Cada criatura a até ${ft} pés desse ponto faz uma salvaguarda de ${a} CD ${dc}, sofrendo ${d} se falhar, ou metade desse dano se for bem-sucedida.`,
  ],
  [
    /^(.+?), and the target must make a salvaguarda de (\S+) CD (\d+), taking (.+?) on a failed save, or half as much damage on a successful one\.$/,
    (_, d1, a, dc, d2) =>
      `${d1}, e o alvo faz uma salvaguarda de ${a} CD ${dc}, sofrendo ${d2} se falhar, ou metade desse dano se for bem-sucedido.`,
  ],
  [
    /^(.+?), and the target is grappled \(CD (\d+) para escapar\)\.$/,
    '$1, e o alvo fica Agarrado (CD $2 para escapar).',
  ],
  [
    new RegExp(`^(.+?)(?:,| and) the target has the (${CONDITION}) condition(?: \\(CD (\\d+) para escapar\\))?\\.$`),
    (_, d, c, dc) => `${d}, e o alvo fica ${pt(c)}${dc ? ` (CD ${dc} para escapar)` : ''}.`,
  ],
  [new RegExp(`^${S} has the (${CONDITION}) condition\\.$`), (_, c) => `Fica ${pt(c)}.`],
  [
    new RegExp(
      `^The target has the (${CONDITION}) condition until the (start|end) of (?:the [\\w ]+?'s|its) next turn\\.$`,
    ),
    (_, c, se) =>
      `O alvo fica ${pt(c)} até o ${se === 'start' ? 'início' : 'fim'} do próximo turno ${se ? 'dele' : ''}.`.replace(
        ' dele.',
        '.',
      ),
  ],
  [
    new RegExp(`^(?:The target|It) has the (${CONDITION}) condition until the grapple ends\\.$`),
    (_, c) => `Fica ${pt(c)} enquanto estiver agarrado.`,
  ],
  [
    new RegExp(`^If the target is a (${SIZE}) or smaller creature, it has the (${CONDITION}) condition\\.$`),
    (_, s, c) => `Se o alvo for uma criatura ${SIZES_PT[s.toLowerCase()]} ou menor, fica ${pt(c)}.`,
  ],
  [new RegExp(`^${S} deals double damage to objects and structures\\.$`), 'Causa dano dobrado a objetos e estruturas.'],
  [
    new RegExp(
      `^${S} has advantage on teste de Sabedoria \\(Percepção\\) checks that rely on (sight|smell|hearing|hearing or smell|hearing or sight|hearing and sight|sight or smell)\\.$`,
      'i',
    ),
    (_, s) => `Tem Vantagem em testes de Sabedoria (Percepção) que dependam ${SENSES[s] ?? s}.`,
  ],
  [
    new RegExp(
      `^${S} has advantage on Sabedoria \\(Percepção\\) checks that rely on (sight|smell|hearing|hearing or smell|hearing or sight|hearing and sight|sight or smell)\\.$`,
      'i',
    ),
    (_, s) => `Tem Vantagem em testes de Sabedoria (Percepção) que dependam ${SENSES[s] ?? s}.`,
  ],
  [
    new RegExp(`^${S} can't take this action again until the start of its next turn\\.$`),
    'Não pode usar esta ação de novo até o início do seu próximo turno.',
  ],
  [new RegExp(`^${S}'s weapon attacks are magical\\.$`), 'Seus ataques com arma são mágicos.'],
  [new RegExp(`^${S} doesn't require air, food, drink, or sleep\\.$`), 'Não precisa de ar, comida, bebida nem sono.'],
  [new RegExp(`^${S} doesn't require air\\.$`), 'Não precisa respirar.'],
  [new RegExp(`^${S} doesn't require food or drink\\.$`), 'Não precisa de comida nem bebida.'],
  [new RegExp(`^${S} doesn't require sleep\\.$`), 'Não precisa dormir.'],
  [
    new RegExp(
      `^${S} has advantage on an attack roll against a creature if at least one of ${S}'s allies is within (\\d+) feet of the creature and the ally (?:isn't incapacitated|doesn't have the Incapacitated condition)\\.$`,
      'i',
    ),
    'Tem Vantagem na jogada de ataque contra uma criatura se ao menos um aliado estiver a até $1 pés dela e não estiver Incapacitado.',
  ],
  [/^It takes (.+?) if it ends its turn inside an object\.$/, 'Sofre $1 se terminar o turno dentro de um objeto.'],
  [
    new RegExp(`^${S} can move through other creatures and objects as if they were difficult terrain\\.$`),
    'Pode atravessar outras criaturas e objetos como se fossem Terreno Difícil.',
  ],
  [
    new RegExp(`^${S} targets one creature it can see within (\\d+) feet of (?:it|itself)\\.$`),
    'Escolhe como alvo uma criatura que possa ver a até $1 pés.',
  ],
  [
    /^DC (\d+), each creature in an? (\d+)-foot (Cone|Cube|Emanation|Sphere)\.$/i,
    (_, dc, ft, sh) =>
      `CD ${dc}, cada criatura em ${sh.toLowerCase() === 'cone' || sh.toLowerCase() === 'cube' ? 'um' : 'uma'} ${SHAPES_PT[sh.toLowerCase()]} de ${ft} pés.`,
  ],
  [
    /^DC (\d+), each creature in an? (\d+)-foot-long, (\d+)-foot-wide Line\.$/i,
    'CD $1, cada criatura em uma Linha de $2 pés de comprimento e $3 pés de largura.',
  ],
  [
    /^DC (\d+), each creature in an? (\d+)-foot Emanation originating from the [a-z][\w' -]*?\.$/i,
    'CD $1, cada criatura em uma Emanação de $2 pés que parte dela.',
  ],
  [
    /^DC (\d+), each creature in an? (\d+)-foot-radius Sphere centered on a point the [a-z][\w' -]*? can see within (\d+) feet\.$/i,
    'CD $1, cada criatura em uma Esfera de $2 pés de raio centrada em um ponto que possa ver a até $3 pés.',
  ],
  [
    /^DC (\d+), one creature the [a-z][\w' -]*? can see within (\d+) feet\.$/i,
    'CD $1, uma criatura que possa ver a até $2 pés.',
  ],
  [/^DC (\d+)\.$/, 'CD $1.'],
  [
    /^Magical darkness doesn't impede the [a-z][\w' -]*?'s darkvision\.$/,
    'Escuridão mágica não atrapalha sua Visão no Escuro.',
  ],
  [
    /^Its statistics, other than its size, are the same in each form\.$/,
    'Suas estatísticas, exceto o tamanho, são as mesmas em todas as formas.',
  ],
  [/^Its statistics are the same in each form\.$/, 'Suas estatísticas são as mesmas em todas as formas.'],
  [
    /^(?:This|The) reduction lasts until the target finishes a long rest\.$/i,
    'A redução dura até o alvo terminar um Descanso Longo.',
  ],
  [
    /^The target dies if (?:this effect reduces its hit point maximum to 0|its hit point maximum is reduced to 0)\.$/,
    'O alvo morre se esse efeito reduzir seus Pontos de Vida máximos a 0.',
  ],
  [
    new RegExp(`^${S} regains (\\d+) hit points at the start of its turn\\.$`),
    'Recupera $1 Pontos de Vida no início do seu turno.',
  ],
  [
    new RegExp(`^${S} is immune to any spell or effect that would alter its form\\.$`),
    'É imune a qualquer magia ou efeito que alteraria sua forma.',
  ],
  [new RegExp(`^${S} beats its wings\\.$`), 'Bate as asas.'],
  [
    new RegExp(`^${S} can then fly up to half its flying speed\\.$`),
    'Depois, pode voar até metade do seu deslocamento de voo.',
  ],
  [new RegExp(`^${S} makes a teste de Sabedoria \\(Percepção\\)\\.$`), 'Faz um teste de Sabedoria (Percepção).'],
  [new RegExp(`^${S} can use its Frightful Presence\\.$`), 'Pode usar sua Presença Aterradora.'],
  [new RegExp(`^${S} uses (?:its )?Frightful Presence\\.$`), 'Usa sua Presença Aterradora.'],
  [new RegExp(`^${S} uses Spellcasting\\.$`), 'Usa Conjuração.'],
  [new RegExp(`^${S} uses one of the following breath weapons\\.$`), 'Usa uma das armas de sopro a seguir.'],
  [
    new RegExp(`^${S} can't regain hit points or gain temporary hit points\\.$`),
    'Não pode recuperar Pontos de Vida nem ganhar Pontos de Vida Temporários.',
  ],
  [
    new RegExp(`^${S} can hold its breath for (\\d+) (minutes?|hours?)\\.$`),
    (_, n, u) =>
      `Pode prender a respiração por ${n} ${u.startsWith('hour') ? (n === '1' ? 'hora' : 'horas') : n === '1' ? 'minuto' : 'minutos'}.`,
  ],
  [
    new RegExp(`^${S} can move through a space as narrow as (\\d+) inch(?:es)? wide without squeezing\\.$`),
    'Pode passar por um espaço de apenas $1 polegada de largura sem se espremer.',
  ],
  [/^After 1 minute, it succeeds automatically\.$/, 'Depois de 1 minuto, é bem-sucedido automaticamente.'],
  [/^This movement doesn't provoke opportunity attacks\.$/i, 'Esse movimento não provoca Ataques de Oportunidade.'],
  [
    new RegExp(`^${S} doesn't provoke opportunity attacks when it flies out of an enemy's reach\\.$`, 'i'),
    'Não provoca Ataques de Oportunidade quando voa para fora do alcance de um inimigo.',
  ],
  [
    new RegExp(`^${S} ignores movement restrictions caused by webbing\\.$`),
    'Ignora restrições de movimento causadas por teias.',
  ],
  [
    new RegExp(`^${S} moves up to half its Speed(?:, and it makes one (\\w+) attack)?\\.$`, 'i'),
    (_, w) => `Move-se até metade do seu Deslocamento${w ? ` e faz um ataque de ${pt(w)}` : ''}.`,
  ],
  [new RegExp(`^${S} moves up to its Speed\\.$`, 'i'), 'Move-se até o seu Deslocamento.'],
  [
    new RegExp(
      `^${S} (?:magically )?teleports(?:, along with any equipment it is wearing or carrying,)? up to (\\d+) feet to an unoccupied space it can see\\.$`,
      'i',
    ),
    'Teletransporta-se, com o equipamento que veste ou carrega, até $1 pés para um espaço desocupado que possa ver.',
  ],
  [
    new RegExp(`^${S} (?:magically )?teleports to an unoccupied space it can see within (\\d+) feet of it\\.$`, 'i'),
    'Teletransporta-se para um espaço desocupado que possa ver a até $1 pés.',
  ],
  [
    /^(?:These effects|This benefit) last(?:s)? until the end of the turn\.$/,
    'Esse benefício dura até o fim do turno.',
  ],
  [/^These effects last for (\d+) minute\.$/, 'Esses efeitos duram $1 minuto.'],
  [/^On a success, the effect ends\.$/, 'Com um sucesso, o efeito termina.'],
  [/^The target must make a salvaguarda de (\S+) CD (\d+)\.$/, 'O alvo faz uma salvaguarda de $1 CD $2.'],
  [
    /^The target must succeed on a salvaguarda de (\S+) CD (\d+) or have the (\w+) condition until the end of its next turn\.$/,
    (_, a, dc, c) =>
      `O alvo precisa ser bem-sucedido em uma salvaguarda de ${a} CD ${dc} ou fica ${pt(c)} até o fim do próximo turno dele.`,
  ],
  [
    /^Each target must make a salvaguarda de (\S+) CD (\d+) against this magic\.$/,
    'Cada alvo faz uma salvaguarda de $1 CD $2 contra essa magia.',
  ],
  [
    new RegExp(
      `^${S} has advantage on saving throws against being charmed, and magic can't put ${S} to sleep\\.$`,
      'i',
    ),
    'Tem Vantagem em salvaguardas contra ficar Enfeitiçado, e magia não pode fazê-lo dormir.',
  ],
  [
    new RegExp(
      `^While in sunlight, ${S} has disadvantage on attack rolls, as well as on Sabedoria \\(Percepção\\) checks that rely on sight\\.$`,
      'i',
    ),
    'Sob luz do sol, tem Desvantagem em jogadas de ataque e em testes de Sabedoria (Percepção) que dependam da visão.',
  ],
  [
    new RegExp(`^While in sunlight, ${S} has disadvantage on ability checks and attack rolls\\.$`, 'i'),
    'Sob luz do sol, tem Desvantagem em testes de atributo e jogadas de ataque.',
  ],
  [
    new RegExp(
      `^${S} has advantage on melee attack rolls against any creature that doesn't have all its hit points\\.$`,
      'i',
    ),
    'Tem Vantagem em jogadas de ataque corpo a corpo contra qualquer criatura que não esteja com todos os Pontos de Vida.',
  ],
  [
    new RegExp(`^If ${S} is motionless at the start of combat, it has advantage on its initiative roll\\.$`, 'i'),
    'Se estiver imóvel no início do combate, tem Vantagem na jogada de Iniciativa.',
  ],
  [
    new RegExp(`^While in dim light or darkness, ${S} can take the Hide action as a bonus action\\.$`, 'i'),
    'Na penumbra ou na escuridão, pode usar a ação Esconder como Ação Bônus.',
  ],
  [
    new RegExp(`^While ${S} is wearing no armor and wielding no shield, its AC includes its Sabedoria modifier\\.$`),
    'Sem armadura e sem escudo, sua CA inclui o modificador de Sabedoria.',
  ],
  [
    new RegExp(`^${S} adds (\\d+) to its AC against one melee attack that would hit it\\.$`),
    'Soma $1 à CA contra um ataque corpo a corpo que o acertaria.',
  ],
  [
    new RegExp(`^To do so, ${S} must see the attacker and be wielding a melee weapon\\.$`),
    'Para isso, precisa ver o atacante e estar empunhando uma arma corpo a corpo.',
  ],
  [
    /^(.+?) if (?:the [a-z][\w' -]*?|it) has half of its hit points or fewer\.$/,
    '$1 se estiver com metade dos Pontos de Vida ou menos.',
  ],
  [
    /^\*The [a-z][\w' -]*? casts these spells on (?:itself|himself|herself) before combat\.$/,
    '*Conjura essas magias em si antes do combate.',
  ],
];

// Quem faz a salvaguarda ("Each creature within 10 feet of the dragon").
const SUBJECTS: [RegExp, string][] = [
  [/^The target$/, 'O alvo'],
  [/^(?:The|That) creature$/, 'A criatura'],
  [/^Each target$/, 'Cada alvo'],
  [/^(?:A|Each) creature$/, 'Cada criatura'],
  [/^If the target is a creature, it$/, 'Se o alvo for uma criatura, ele'],
  [
    new RegExp(`^If the target is a (${SIZE}) or smaller creature, it$`),
    (_: string, sz: string) => `Se o alvo for uma criatura ${SIZES_PT[sz.toLowerCase()]} ou menor, ele`,
  ] as never,
  [/^Each creature in (?:that|the) area$/, 'Cada criatura nessa área'],
  [/^Each creature in that line$/, 'Cada criatura nessa linha'],
  [/^Each creature in that cone$/, 'Cada criatura nesse cone'],
  [/^Each creature within (\d+) feet of (?:the [a-z][\w' -]*?|it|him|her)$/, 'Cada criatura a até $1 pés dela'],
  [/^Each creature within (\d+) feet of that point$/, 'Cada criatura a até $1 pés desse ponto'],
  [
    /^Each creature in an? (\d+)-foot[- ]radius (?:Sphere|sphere) centered on that point$/,
    'Cada criatura numa esfera de $1 pés de raio centrada nesse ponto',
  ],
  [
    /^Each creature of the [a-z][\w' -]*?'s choice that is within (\d+) feet of the [a-z][\w' -]*? and aware of it$/,
    'Cada criatura à escolha dela a até $1 pés que esteja ciente dela',
  ],
  [/^Each creature of its choice within (\d+) feet of it$/, 'Cada criatura à escolha dela a até $1 pés'],
  [/^Each other creature within (\d+) feet of (?:the [a-z][\w' -]*?|it)$/, 'Cada outra criatura a até $1 pés dela'],
  [/^Each creature that is within (\d+) feet of (?:the [a-z][\w' -]*?|it)$/, 'Cada criatura a até $1 pés dela'],
];
const subject = (who: string) => {
  const r = SUBJECTS.find(([re]) => re.test(who));
  return r ? who.replace(r[0], r[1] as never) : undefined;
};
const fem = (w: string) =>
  /criatura(?! a)|criatura a até/.test(w) && !/alvo/.test(w.replace(/Se o alvo for uma criatura, ele/, 'alvo'));

const TIME: [RegExp, string][] = [
  [/^for 1 minute$/, 'por 1 minuto'],
  [/^for (\d+) minutes$/, 'por $1 minutos'],
  [/^for 1 hour$/, 'por 1 hora'],
  [/^for (\d+) hours$/, 'por $1 horas'],
  [/^for 1 round$/, 'por 1 rodada'],
  [/^for (\d+) rounds$/, 'por $1 rodadas'],
  [/^for 24 hours$/, 'por 24 horas'],
  [/^until the end of (?:its|their|the target's) next turn$/, 'até o fim do próximo turno dele'],
  [/^until the start of (?:its|the [a-z][\w' -]*?'s) next turn$/, 'até o início do próximo turno'],
  [/^until the end of the [a-z][\w' -]*?'s next turn$/, 'até o fim do próximo turno da criatura'],
  [/^until the grapple ends$/, 'até a agarrada terminar'],
  [
    /^until it finishes a (short|long) rest$/i,
    (_: string, r: string) => `até terminar um Descanso ${r.toLowerCase() === 'short' ? 'Curto' : 'Longo'}`,
  ] as never,
];
const time = (t: string | undefined) => {
  if (!t) return '';
  const r = TIME.find(([re]) => re.test(t));
  return r ? ` ${t.replace(r[0], r[1] as never)}` : undefined;
};

// O que acontece com quem falha ("take 10 (3d6) fire damage and be knocked prone").
function consequence(what: string, f = false): string | undefined {
  const parts = what.split(/,? and (?=be |have |become |take |is |fall |drop )| and is (?=[a-z])/);
  const out: string[] = [];
  for (const p of parts) {
    let m: RegExpExecArray | null;
    if ((m = /^take (.+? de dano(?: (?:de )?\S+)?(?: mais .+? de dano(?: (?:de )?\S+)?)?)$/.exec(p)))
      out.push(`sofre ${m[1]}`);
    else if (/^(?:be )?knocked prone$/.test(p) || /^(?:have|has) the Prone condition$/.test(p))
      out.push(`fica ${agree('Caído', f)}`);
    else if ((m = new RegExp(`^(?:be |become |is )?${COND_RE}(?: (.+))?$`).exec(p))) {
      const tm = time(m[2]);
      if (tm === undefined) return undefined;
      out.push(`fica ${agree(pt(m[1]), f)}${tm}`);
    } else if ((m = new RegExp(`^(?:have|has) the ${COND_RE} condition(?: (.+))?$`).exec(p))) {
      const tm = time(m[2]);
      if (tm === undefined) return undefined;
      out.push(`fica ${agree(pt(m[1]), f)}${tm}`);
    } else if (
      (m = /^be pushed (?:up to )?(\d+) feet (?:straight )?away from (?:the [a-z][\w' -]*?|it|him|her)$/.exec(p))
    )
      out.push(`é ${agree('empurrado', f)} até ${m[1]} pés para longe`);
    else if (/^its hit point maximum is reduced by an amount equal to the damage taken$/.test(p))
      out.push('seus Pontos de Vida máximos são reduzidos em um valor igual ao dano sofrido');
    else if (/^be grappled \(CD (\d+) para escapar\)$/.test(p))
      out.push(p.replace(/^be grappled/, `fica ${agree('Agarrado', f)}`));
    else return undefined;
  }
  return out.join(' e ');
}

const SENSES: Record<string, string> = {
  sight: 'da visão',
  smell: 'do olfato',
  hearing: 'da audição',
  'hearing or smell': 'da audição ou do olfato',
  'hearing or sight': 'da audição ou da visão',
  'hearing and sight': 'da audição e da visão',
  'sight or smell': 'da visão ou do olfato',
};

// Palavras que só existem em inglês: se sobrar alguma, a frase fica no original.
const ENGLISH =
  /(?<!\p{L})(the|an|and|or|if|of|to|with|its|it|is|are|on|in|at|that|this|plus|damage|target|targets|creature|creatures|takes|take|can|must|be|has|have|by|from|each|any|until|end|turn|save|saving|throw|half|one|two|three|feet|ft|hit|attack|attacks|makes|make|uses|while|within|which|who|his|her|their|they|them|he|she|not|isn't|can't|doesn't|instead|also|then|up|out|into|than|other|all|after|before|when|where|only|reach|range|level|slots?|will|day|spell|spells|you|your|ally|allies|against|roll|rolls|check|checks|bonus|action|actions|reaction|minute|minutes|hour|hours|ends|start|next|space|see|sees|more|would|does|did|was|were|been|being|its|itself|cast|casts|regain|regains|points|form|true|dies|own|way|own|so|has)(?!\p{L})/iu;

function sentence(s: string): string {
  if (!s.trim()) return s;
  let out = s;
  for (const [re, to] of PIECES) out = out.replace(re, to as never);
  if (!ENGLISH.test(out)) return out;
  for (const [re, to] of SENTENCES) {
    if (!re.test(out)) continue;
    const tr = out.replace(re, to as never);
    if (!ENGLISH.test(tr)) return tr;
  }
  return s;
}

// "At Will:", "3/Day Each:", "Cantrips (at will):", "1st level (4 slots):" e a lista de magias depois.
const SPELL_HEADER =
  /^(\s*[•*]?\s*)(At [Ww]ill|Cantrips \(at will\)|(\d+)\/[Dd]ay(?: [Ee]ach)?|(\d+)(?:st|nd|rd|th)[- ]level \((\d+) slots?\)|(\d+)(?:st|nd|rd|th)[- ]level \(at will\))(:\s*)(.*)$/;

function spellHeader(h: string): string {
  if (/^At [Ww]ill$/.test(h)) return 'À Vontade';
  if (h === 'Cantrips (at will)') return 'Truques (à vontade)';
  let m = /^(\d+)\/[Dd]ay( [Ee]ach)?$/.exec(h);
  if (m) return `${m[1]}/Dia${m[2] ? ' Cada' : ''}`;
  m = /^(\d+)(?:st|nd|rd|th)[- ]level \((\d+) slots?\)$/.exec(h);
  if (m) return `${ORDINAL(m[1])} círculo (${m[2]} ${m[2] === '1' ? 'espaço' : 'espaços'})`;
  m = /^(\d+)(?:st|nd|rd|th)[- ]level \(at will\)$/.exec(h);
  if (m) return `${ORDINAL(m[1])} círculo (à vontade)`;
  return h;
}

const SPELL_NOTES: [RegExp, string][] = [
  [/^self only$/, 'somente em si'],
  [/^level (\d+) version$/, 'versão de $1º círculo'],
  [/^as an? (\d+)(?:st|nd|rd|th)-level spell$/, 'como magia de $1º círculo'],
  [/^(\d+)(?:st|nd|rd|th)-level version$/, 'versão de $1º círculo'],
  [/^the hand is invisible$/, 'a mão é invisível'],
];

// "mage hand (the hand is invisible)", "stoneskin*": nome da magia no glossário, nota quando conhecida.
function spellItem(raw: string): string {
  const m = /^(\s*)(.*?)(\*?)(\s*\(([^)]*)\))?(\*?)(\s*)$/.exec(raw)!;
  const name = m[2];
  if (!name) return raw;
  let out = pt(name, 'spell');
  if (out === cap(name)) out = name;
  let note = m[4] ?? '';
  if (m[5] !== undefined) {
    const rule = SPELL_NOTES.find(([re]) => re.test(m[5]));
    if (rule) note = ` (${m[5].replace(rule[0], rule[1])})`;
  }
  return m[1] + out + m[3] + note + m[6] + m[7];
}

export function statblockTextPt(text: string): string {
  if (!text) return text;
  return text
    .split('\n')
    .map((line) => {
      const h = SPELL_HEADER.exec(line);
      if (h) return h[1] + spellHeader(h[2]) + h[7] + h[8].split(',').map(spellItem).join(',');
      return line
        .split(/((?<=[.:])\s+)/)
        .map((part, i) => (i % 2 ? part : sentence(part)))
        .join('');
    })
    .join('\n');
}
