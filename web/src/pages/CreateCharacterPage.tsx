import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ABILITIES,
  ABILITY_ABBR,
  ABILITY_NAMES,
  BACKGROUNDS,
  CLASSES,
  CLASS_IDS,
  POINT_BUY_BUDGET,
  SKILLS,
  SKILL_KEYS,
  SPECIES,
  STANDARD_ARRAY,
  abilityModifier,
  applyBonus,
  deriveStats,
  formatModifier,
  newCharacterSheet,
  pointBuyCost,
  roll4d6DropLowest,
  suggestedMaxHp,
  unarmoredAc,
  validateBackgroundBonus,
  type Ability,
  type CharacterDto,
  type CharacterSheet,
  type ClassId,
} from '@dnd55/shared';
import { api } from '../lib/api';

// Assistente que segue o fluxo de criação do PHB 2024 (docs/criacao-de-ficha.md).
// Etapas navegáveis em qualquer ordem, com prévia da ficha e pendências ao lado.

type Method = 'standardArray' | 'pointBuy' | 'roll' | 'manual';
type Scores = Record<Ability, number>;
type Step = 0 | 1 | 2 | 3 | 4;
const STEPS = ['Identidade', 'Classe', 'Atributos + Antecedente', 'Proficiências', 'Revisão'] as const;
const filled = (v: number): Scores => Object.fromEntries(ABILITIES.map((a) => [a, v])) as Scores;

const ALIGNMENTS = [
  'Leal e Bom',
  'Neutro e Bom',
  'Caótico e Bom',
  'Leal e Neutro',
  'Neutro',
  'Caótico e Neutro',
  'Leal e Mau',
  'Neutro e Mau',
  'Caótico e Mau',
];

const CLASS_BLURB: Record<ClassId, [string, string]> = {
  barbarian: ['🪓', 'Fúria e resistência na linha de frente.'],
  bard: ['🎵', 'Inspira aliados e resolve tudo com palavras e magia.'],
  cleric: ['✨', 'Canaliza o poder divino para curar e proteger.'],
  druid: ['🌿', 'Magia primal e a Forma Selvagem.'],
  fighter: ['⚔️', 'Mestre das armas, versátil em qualquer combate.'],
  monk: ['👊', 'Golpes rápidos movidos por disciplina interior.'],
  paladin: ['🛡️', 'Juramento sagrado, armadura pesada e Golpe Divino.'],
  ranger: ['🏹', 'Explorador e caçador com magia da natureza.'],
  rogue: ['🗝️', 'Furtividade, perícias e Ataque Furtivo.'],
  sorcerer: ['🔥', 'Magia inata moldada com Metamagia.'],
  warlock: ['👁️', 'Pacto com um patrono e Invocações Místicas.'],
  wizard: ['📖', 'Grimório vasto e o maior repertório de magias.'],
};

interface Pending {
  text: string;
  step: Step;
  blocking: boolean;
}

export function CreateCharacterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(0);
  const [visited, setVisited] = useState<Set<Step>>(new Set([0]));
  const [error, setError] = useState('');

  const [concept, setConcept] = useState({
    name: '',
    playerName: '',
    species: '',
    background: '',
    alignment: '',
    classId: '' as ClassId | '',
    subclass: '',
    level: 1,
    trinket: '',
  });

  // Atributos
  const [method, setMethod] = useState<Method>('standardArray');
  const [pool, setPool] = useState<number[]>(STANDARD_ARRAY);
  const [assign, setAssign] = useState<Record<Ability, number | null>>(
    Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>,
  );
  const [pointBuy, setPointBuy] = useState<Scores>(filled(8));
  const [manual, setManual] = useState<Scores>(filled(10));
  const [bonusMode, setBonusMode] = useState<'2-1' | '1-1-1'>('2-1');
  const [bonusPicks, setBonusPicks] = useState<(Ability | '')[]>(['', '', '']);

  // Proficiências
  const [skills, setSkills] = useState<Set<string>>(new Set());
  const [prof, setProf] = useState({
    languages: 'Comum',
    weaponProficiencies: '',
    toolProficiencies: '',
    originFeat: '',
    armor: { light: false, medium: false, heavy: false, shields: false },
  });

  const base: Scores | null = useMemo(() => {
    if (method === 'pointBuy') return pointBuy;
    if (method === 'manual') return manual;
    if (ABILITIES.some((a) => assign[a] === null)) return null;
    return Object.fromEntries(ABILITIES.map((a) => [a, pool[assign[a]!]])) as Scores;
  }, [method, pointBuy, manual, assign, pool]);

  // Valores parciais para a prévia: o que não foi distribuído conta como 8.
  const partialBase: Scores = useMemo(() => {
    if (base) return base;
    return Object.fromEntries(ABILITIES.map((a) => [a, assign[a] === null ? 8 : pool[assign[a]!]])) as Scores;
  }, [base, assign, pool]);

  const bonus = useMemo(() => {
    const out: Partial<Scores> = {};
    const amounts = bonusMode === '2-1' ? [2, 1] : [1, 1, 1];
    amounts.forEach((v, i) => {
      const a = bonusPicks[i];
      if (a) out[a] = (out[a] ?? 0) + v;
    });
    return out;
  }, [bonusMode, bonusPicks]);

  const bonusError = base ? validateBackgroundBonus(base, bonus) : null;
  const pbCost = pointBuyCost(pointBuy);
  const classId: ClassId = concept.classId || 'fighter';
  const classInfo = CLASSES[classId];

  function chooseMethod(m: Method) {
    setMethod(m);
    setAssign(Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>);
    if (m === 'standardArray') setPool(STANDARD_ARRAY);
    if (m === 'roll') setPool(Array.from({ length: 6 }, () => roll4d6DropLowest()).sort((a, b) => b - a));
  }

  function assignValue(a: Ability, i: number) {
    // Tocar num valor já usado por outro atributo troca os dois de lugar.
    const holder = ABILITIES.find((b) => b !== a && assign[b] === i);
    const next = { ...assign, [a]: assign[a] === i ? null : i };
    if (holder) next[holder] = assign[a];
    setAssign(next);
  }

  function buildSheet(scores: Scores): CharacterSheet {
    const sheet = newCharacterSheet(concept.name.trim() || 'Personagem sem nome', classId);
    sheet.playerName = concept.playerName;
    sheet.species = concept.species;
    sheet.background = concept.background;
    sheet.alignment = concept.alignment;
    sheet.trinket = concept.trinket;
    sheet.classes = [{ classId, subclass: concept.subclass, level: concept.level }];
    sheet.abilities = applyBonus(scores, bonus);
    sheet.abilityCreation = { method, base: scores, backgroundBonus: bonus };
    sheet.skills = Object.fromEntries([...skills].map((s) => [s, 'proficient' as const]));
    sheet.languages = prof.languages;
    sheet.weaponProficiencies = prof.weaponProficiencies;
    sheet.toolProficiencies = prof.toolProficiencies;
    sheet.originFeat = prof.originFeat;
    sheet.armorTraining = prof.armor;
    if (prof.originFeat) {
      sheet.features = [
        {
          id: crypto.randomUUID(),
          name: prof.originFeat,
          source: `Antecedente: ${concept.background}`,
          description: '',
        },
      ];
    }
    sheet.armorClass = unarmoredAc(sheet);
    const hp = suggestedMaxHp(sheet);
    sheet.hp = { max: hp, current: hp, temp: 0 };
    return sheet;
  }

  const preview = buildSheet(partialBase);
  const stats = deriveStats(preview);

  const pending: Pending[] = [];
  if (!concept.name.trim()) pending.push({ text: 'Dê um nome ao personagem.', step: 0, blocking: true });
  if (!concept.species) pending.push({ text: 'Escolha uma espécie.', step: 0, blocking: false });
  if (!concept.classId) pending.push({ text: 'Escolha uma classe.', step: 1, blocking: true });
  if (!base) pending.push({ text: 'Distribua todos os valores de atributo.', step: 2, blocking: true });
  if (method === 'pointBuy' && (pbCost ?? 99) > POINT_BUY_BUDGET)
    pending.push({ text: `Pontos acima de ${POINT_BUY_BUDGET}.`, step: 2, blocking: true });
  if (!concept.background) pending.push({ text: 'Escolha um antecedente.', step: 2, blocking: false });
  if (bonusError) pending.push({ text: bonusError, step: 2, blocking: true });
  else if (!bonusPicks.slice(0, bonusMode === '2-1' ? 2 : 3).every(Boolean))
    pending.push({ text: 'Aplique o bônus de atributo do antecedente.', step: 2, blocking: false });
  if (skills.size === 0)
    pending.push({ text: 'Marque as perícias da classe e do antecedente.', step: 3, blocking: false });
  const blocking = pending.filter((p) => p.blocking);

  function go(s: Step) {
    setStep(s);
    setVisited(new Set(visited).add(s));
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function create() {
    if (blocking.length) {
      setError(blocking[0].text);
      return;
    }
    try {
      const dto = await api<CharacterDto>('POST', '/characters', { data: buildSheet(base!) });
      navigate(`/personagens/${dto.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const stepDone = (s: Step) => s !== step && visited.has(s) && !pending.some((p) => p.step === s);

  return (
    <div>
      <ol className="stepbar">
        {STEPS.map((label, i) => (
          <li key={label} className={i === step ? 'active' : stepDone(i as Step) ? 'done' : ''}>
            <button onClick={() => go(i as Step)}>
              <span className="num">{stepDone(i as Step) ? '✓' : i + 1}</span>
              {label}
            </button>
          </li>
        ))}
      </ol>

      <div className="builder">
        <div className="builder-main">
          <div className="builder-title">
            <div>
              <span className="eyebrow accent">
                Etapa {step + 1} de {STEPS.length}
              </span>
              <h1>{STEPS[step]}</h1>
            </div>
          </div>

          {step === 0 && (
            <>
              <SectionHead
                icon="📜"
                title="Quem é o seu personagem"
                hint="Comece pelo essencial. Tudo pode ser ajustado depois."
              />
              <div className="grid2">
                <label>
                  <span className="field-label">Nome do personagem</span>
                  <input
                    placeholder="Ex.: Kaela Brasafria"
                    value={concept.name}
                    onChange={(e) => setConcept({ ...concept, name: e.target.value })}
                    autoFocus
                  />
                </label>
                <label>
                  <span className="field-label">Jogador</span>
                  <input
                    placeholder="Seu nome"
                    value={concept.playerName}
                    onChange={(e) => setConcept({ ...concept, playerName: e.target.value })}
                  />
                </label>
              </div>
              <span className="field-label">Tendência</span>{' '}
              <span className="muted small">No PHB 2024 o alinhamento é opcional.</span>
              <div className="pills" style={{ marginTop: 8 }}>
                {ALIGNMENTS.map((a) => (
                  <button
                    key={a}
                    className={`pill ${concept.alignment === a ? 'on' : ''}`}
                    onClick={() => setConcept({ ...concept, alignment: concept.alignment === a ? '' : a })}
                  >
                    {a}
                  </button>
                ))}
              </div>
              <SectionHead icon="🧝" title="Espécie" hint="Define tamanho, deslocamento e traços inatos." />
              <div className="choice-grid compact">
                {SPECIES.map((s) => (
                  <button
                    key={s}
                    className={`choice ${concept.species === s ? 'on' : ''}`}
                    onClick={() => setConcept({ ...concept, species: s })}
                  >
                    <strong>{s}</strong>
                  </button>
                ))}
              </div>
              <label style={{ marginTop: 12 }}>
                <span className="field-label">Outra espécie</span>
                <input
                  placeholder="Digite se não estiver na lista"
                  value={SPECIES.includes(concept.species) ? '' : concept.species}
                  onChange={(e) => setConcept({ ...concept, species: e.target.value })}
                />
              </label>
            </>
          )}

          {step === 1 && (
            <>
              <SectionHead
                icon="⚔️"
                title="Classe"
                hint="A classe define o papel do personagem, o dado de vida e as salvaguardas."
              />
              <div className="choice-grid">
                {CLASS_IDS.map((c) => {
                  const info = CLASSES[c];
                  const [emoji, blurb] = CLASS_BLURB[c];
                  return (
                    <button
                      key={c}
                      className={`choice ${concept.classId === c ? 'on' : ''}`}
                      onClick={() => setConcept({ ...concept, classId: c })}
                    >
                      <span className="emoji">{emoji}</span>
                      <span>
                        <strong>{info.name}</strong>
                        <span className="desc">{blurb}</span>
                        <span className="tags">
                          <span className="tag">Dado de vida d{info.hitDie}</span>
                          <span className="tag">Salv. {info.saves.map((a) => ABILITY_ABBR[a]).join(' · ')}</span>
                          {'spellcasting' in info && (
                            <span className="tag gold">Magia · {ABILITY_ABBR[info.spellcasting]}</span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <SectionHead
                icon="🎓"
                title="Nível e subclasse"
                hint="No PHB 2024 todas as classes escolhem a subclasse no nível 3."
              />
              <div className="grid2">
                <label>
                  <span className="field-label">Nível</span>
                  <span className="stepper">
                    <button
                      disabled={concept.level <= 1}
                      onClick={() => setConcept({ ...concept, level: concept.level - 1 })}
                    >
                      −
                    </button>
                    <strong style={{ minWidth: 24, textAlign: 'center' }}>{concept.level}</strong>
                    <button
                      disabled={concept.level >= 20}
                      onClick={() => setConcept({ ...concept, level: concept.level + 1 })}
                    >
                      +
                    </button>
                  </span>
                </label>
                <label>
                  <span className="field-label">Subclasse</span>
                  <input
                    placeholder={concept.level < 3 ? 'A partir do nível 3' : 'Ex.: Campeão'}
                    value={concept.subclass}
                    onChange={(e) => setConcept({ ...concept, subclass: e.target.value })}
                  />
                </label>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <SectionHead
                icon="🎲"
                title="Atributos"
                hint="Modificadores e bônus do antecedente atualizam a prévia na hora."
              />
              <div className="pills">
                {(
                  [
                    ['standardArray', 'Array padrão'],
                    ['pointBuy', 'Compra de pontos'],
                    ['roll', 'Rolar 4d6'],
                    ['manual', 'Manual'],
                  ] as const
                ).map(([m, label]) => (
                  <button key={m} className={`pill ${method === m ? 'on' : ''}`} onClick={() => chooseMethod(m)}>
                    {label}
                  </button>
                ))}
              </div>
              {(method === 'standardArray' || method === 'roll') && (
                <p className="muted small">
                  {method === 'roll' ? 'Rolagens' : 'Array padrão'}:{' '}
                  <strong style={{ color: 'var(--gold)' }}>{pool.join(', ')}</strong>. Toque num valor para atribuir;
                  tocar num valor já usado troca os dois.{' '}
                  {method === 'roll' && (
                    <button className="link" onClick={() => chooseMethod('roll')}>
                      rolar de novo
                    </button>
                  )}
                </p>
              )}
              {method === 'pointBuy' && (
                <>
                  <span className="budget">
                    Pontos gastos <strong>{pbCost}</strong> / {POINT_BUY_BUDGET}
                  </span>
                  <div className="budget-bar">
                    <div style={{ width: `${Math.min(100, ((pbCost ?? 0) / POINT_BUY_BUDGET) * 100)}%` }} />
                  </div>
                </>
              )}

              <div className="ability-cards">
                {ABILITIES.map((a) => {
                  const assigned = method === 'standardArray' || method === 'roll' ? assign[a] !== null : true;
                  const score = partialBase[a] + (bonus[a] ?? 0);
                  return (
                    <div key={a} className="ability-card">
                      <span className="field-label">{ABILITY_NAMES[a]}</span>
                      <div className="top">
                        <span>
                          <span className={`score ${assigned ? '' : 'empty'}`}>{assigned ? score : '—'}</span>
                          {bonus[a] ? <span className="bonus">+{bonus[a]} antec.</span> : null}
                        </span>
                        <span className="mod">{assigned ? formatModifier(abilityModifier(score)) : ''}</span>
                      </div>
                      {(method === 'standardArray' || method === 'roll') && (
                        <div className="value-chips">
                          {pool.map((v, i) => {
                            const takenBy = ABILITIES.find((b) => b !== a && assign[b] === i);
                            return (
                              <button
                                key={i}
                                className={assign[a] === i ? 'on' : takenBy ? 'taken' : ''}
                                title={takenBy ? `Em uso por ${ABILITY_ABBR[takenBy]}` : undefined}
                                onClick={() => assignValue(a, i)}
                              >
                                {v}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {method === 'pointBuy' && (
                        <span className="stepper">
                          <button
                            disabled={pointBuy[a] <= 8}
                            onClick={() => setPointBuy({ ...pointBuy, [a]: pointBuy[a] - 1 })}
                          >
                            −
                          </button>
                          <strong>{pointBuy[a]}</strong>
                          <button
                            disabled={pointBuy[a] >= 15}
                            onClick={() => setPointBuy({ ...pointBuy, [a]: pointBuy[a] + 1 })}
                          >
                            +
                          </button>
                        </span>
                      )}
                      {method === 'manual' && (
                        <input
                          type="number"
                          min={3}
                          max={20}
                          value={manual[a]}
                          onChange={(e) => setManual({ ...manual, [a]: +e.target.value })}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <SectionHead
                icon="📚"
                title="Antecedente"
                hint="No D&D 5.5 é o antecedente que dá os aumentos de atributo e um talento de origem."
              />
              <div className="choice-grid compact">
                {BACKGROUNDS.map((b) => (
                  <button
                    key={b}
                    className={`choice ${concept.background === b ? 'on' : ''}`}
                    onClick={() => setConcept({ ...concept, background: b })}
                  >
                    <strong>{b}</strong>
                  </button>
                ))}
              </div>
              <label style={{ marginTop: 12 }}>
                <span className="field-label">Outro antecedente</span>
                <input
                  placeholder="Digite se não estiver na lista"
                  value={BACKGROUNDS.includes(concept.background) ? '' : concept.background}
                  onChange={(e) => setConcept({ ...concept, background: e.target.value })}
                />
              </label>

              <span className="field-label">Bônus do antecedente</span>
              <div className="pills" style={{ marginTop: 8 }}>
                {(
                  [
                    ['2-1', '+2 e +1'],
                    ['1-1-1', '+1, +1 e +1'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    className={`pill ${bonusMode === m ? 'on' : ''}`}
                    onClick={() => {
                      setBonusMode(m);
                      setBonusPicks(['', '', '']);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {(bonusMode === '2-1' ? ['+2', '+1'] : ['+1', '+1', '+1']).map((label, i) => (
                <div key={i} className="row wrap">
                  <strong style={{ width: 28, color: 'var(--gold)' }}>{label}</strong>
                  <div className="value-chips">
                    {ABILITIES.map((a) => (
                      <button
                        key={a}
                        className={bonusPicks[i] === a ? 'on' : ''}
                        disabled={bonusPicks.some((p, j) => j !== i && p === a)}
                        onClick={() => setBonusPicks(bonusPicks.map((p, j) => (j === i ? (p === a ? '' : a) : p)))}
                      >
                        {ABILITY_ABBR[a]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {bonusError ? (
                <div className="callout">⚠ {bonusError}</div>
              ) : (
                <p className="muted small">O antecedente lista três atributos; nenhum valor pode passar de 20.</p>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <SectionHead
                icon="🎯"
                title="Perícias"
                hint={`Salvaguardas de ${classInfo.name}: ${classInfo.saves.map((a) => ABILITY_NAMES[a]).join(' e ')} (automáticas). Marque as perícias da classe e do antecedente.`}
              />
              <div className="skills-pick">
                {SKILL_KEYS.map((s) => {
                  const on = skills.has(s);
                  return (
                    <button
                      key={s}
                      className={`skill-toggle ${on ? 'on' : ''}`}
                      onClick={() => {
                        const n = new Set(skills);
                        on ? n.delete(s) : n.add(s);
                        setSkills(n);
                      }}
                    >
                      <span>
                        {SKILLS[s].name} <span className="abbr">{ABILITY_ABBR[SKILLS[s].ability]}</span>
                      </span>
                      <strong>{formatModifier(stats.skills[s].bonus)}</strong>
                    </button>
                  );
                })}
              </div>

              <SectionHead icon="🗣️" title="Idiomas, talento e treinamentos" />
              <div className="grid2">
                <label>
                  <span className="field-label">Idiomas (Comum + 2)</span>
                  <input value={prof.languages} onChange={(e) => setProf({ ...prof, languages: e.target.value })} />
                </label>
                <label>
                  <span className="field-label">Talento de origem</span>
                  <input value={prof.originFeat} onChange={(e) => setProf({ ...prof, originFeat: e.target.value })} />
                </label>
                <label>
                  <span className="field-label">Armas</span>
                  <input
                    placeholder="Simples, marciais…"
                    value={prof.weaponProficiencies}
                    onChange={(e) => setProf({ ...prof, weaponProficiencies: e.target.value })}
                  />
                </label>
                <label>
                  <span className="field-label">Ferramentas</span>
                  <input
                    value={prof.toolProficiencies}
                    onChange={(e) => setProf({ ...prof, toolProficiencies: e.target.value })}
                  />
                </label>
              </div>
              <span className="field-label">Treinamento em armaduras</span>
              <div className="pills" style={{ marginTop: 8 }}>
                {(
                  [
                    ['light', 'Leve'],
                    ['medium', 'Média'],
                    ['heavy', 'Pesada'],
                    ['shields', 'Escudos'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    className={`pill ${prof.armor[k] ? 'on' : ''}`}
                    onClick={() => setProf({ ...prof, armor: { ...prof.armor, [k]: !prof.armor[k] } })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <SectionHead
                icon="🔍"
                title="Revisão final"
                hint="Confira antes de criar. Equipamento, características e magias você completa na ficha."
              />
              {pending.length > 0 && (
                <div className="callout">
                  ⚠{' '}
                  {blocking.length
                    ? `Faltam ${blocking.length} item(ns) obrigatório(s) para criar a ficha.`
                    : 'Há itens opcionais em aberto, mas já dá para criar.'}
                </div>
              )}
              <div className="choice-grid">
                {(
                  [
                    ['Personagem', concept.name || '—', 0],
                    ['Espécie', concept.species || '—', 0],
                    ['Classe', concept.classId ? `${classInfo.name} ${concept.level}` : '—', 1],
                    ['Subclasse', concept.subclass || '—', 1],
                    ['Antecedente', concept.background || '—', 2],
                    ['Talento de origem', prof.originFeat || '—', 3],
                  ] as const
                ).map(([label, value, s]) => (
                  <button key={label} className="choice" onClick={() => go(s)}>
                    <span className="grow">
                      <span className="field-label">{label}</span>
                      <strong style={{ marginTop: 4 }}>{value}</strong>
                    </span>
                    <span className="muted">→</span>
                  </button>
                ))}
              </div>
              <SectionHead icon="📊" title="Estatísticas derivadas" />
              <div className="stat-tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
                <Tile label="Pontos de vida" value={preview.hp.max} />
                <Tile label="Classe de armadura" value={preview.armorClass} />
                <Tile label="Iniciativa" value={formatModifier(stats.initiative)} />
                <Tile label="Deslocamento" value={`${stats.speed} pés`} />
                <Tile label="Proficiência" value={formatModifier(stats.proficiencyBonus)} />
                <Tile label="Percepção passiva" value={stats.passivePerception} />
                {stats.spellSaveDc !== undefined && <Tile label="CD de magia" value={stats.spellSaveDc} />}
              </div>
            </>
          )}

          {error && <p className="error">{error}</p>}
          <div className="builder-nav">
            {step > 0 ? <button onClick={() => go((step - 1) as Step)}>‹ {STEPS[step - 1]}</button> : <span />}
            {step < STEPS.length - 1 ? (
              <button className="primary cta" onClick={() => go((step + 1) as Step)}>
                {STEPS[step + 1]} ›
              </button>
            ) : (
              <button className="primary cta" onClick={create}>
                Criar ficha
              </button>
            )}
          </div>
        </div>

        <aside className="builder-aside">
          <div className="preview">
            <div className="preview-card">
              <div className="preview-hero">
                <span className="avatar">{concept.name.trim()[0]?.toUpperCase() ?? '?'}</span>
                <div>
                  <h3>{concept.name.trim() || 'Personagem sem nome'}</h3>
                  <p>
                    {[concept.species, concept.classId && `${classInfo.name} ${concept.level}`]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </p>
                  <p>{[concept.background, concept.alignment].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <div className="preview-section">
                <div className="stat-tiles">
                  <Tile icon="♥" label="PV" value={concept.classId ? preview.hp.max : '—'} />
                  <Tile icon="⛨" label="CA" value={preview.armorClass} />
                  <Tile icon="⚡" label="Ini" value={formatModifier(stats.initiative)} />
                  <Tile icon="➜" label="Desl" value={`${stats.speed}`} />
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">Atributos</span>
                <div className="mini-abilities">
                  {ABILITIES.map((a) => (
                    <div key={a} className="mini-ability">
                      <span className="a">{ABILITY_ABBR[a]}</span>
                      <span className="s">{preview.abilities[a]}</span>
                      <span className={`m ${stats.modifiers[a] >= 0 ? 'pos' : ''}`}>
                        {formatModifier(stats.modifiers[a])}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">Salvaguardas</span>
                <div className="save-list">
                  {ABILITIES.map((a) => (
                    <span key={a} className={concept.classId && stats.saves[a].proficient ? 'prof' : ''}>
                      <span>
                        <i className="dot" />
                        {ABILITY_ABBR[a]}
                      </span>
                      <b>{formatModifier(stats.saves[a].bonus)}</b>
                    </span>
                  ))}
                </div>
              </div>
              <div className="preview-section">
                <span className="eyebrow">Perícias</span>
                {skills.size ? (
                  <div className="save-list">
                    {[...skills].map((s) => (
                      <span key={s} className="prof">
                        <span>
                          <i className="dot" />
                          {SKILLS[s as keyof typeof SKILLS].name}
                        </span>
                        <b>{formatModifier(stats.skills[s as keyof typeof SKILLS].bonus)}</b>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted small">
                    <i>Nenhuma ainda.</i>
                  </span>
                )}
                <div className="row between small muted" style={{ marginTop: 10 }}>
                  <span>
                    PB <b style={{ color: 'var(--gold)' }}>{formatModifier(stats.proficiencyBonus)}</b>
                  </span>
                  <span>
                    Perc. passiva <b style={{ color: 'var(--ink)' }}>{stats.passivePerception}</b>
                  </span>
                </div>
              </div>
            </div>

            <div className="preview-card">
              <div className="preview-section status-row">
                <span className="eyebrow" style={{ margin: 0 }}>
                  Status
                </span>
                <span className={`badge ${blocking.length ? 'warn' : 'ok'}`}>
                  {blocking.length ? 'Rascunho' : 'Pronta'}
                </span>
              </div>
              {pending.length > 0 && (
                <div className="preview-section">
                  <span className="eyebrow accent">Pendências ({pending.length})</span>
                  <ul className="pending">
                    {pending.map((p) => (
                      <li key={p.text}>
                        <button onClick={() => go(p.step)}>
                          <span>
                            {p.text}
                            {!p.blocking && (
                              <span className="muted small" style={{ display: 'block' }}>
                                Opcional
                              </span>
                            )}
                          </span>
                          <span className="go">{STEPS[p.step]} →</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <button className="primary cta" disabled={blocking.length > 0} onClick={create}>
              Criar ficha
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

function SectionHead({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  return (
    <div className="section-head">
      <span className="icon-tile">{icon}</span>
      <div>
        <h2>{title}</h2>
        {hint && <p>{hint}</p>}
      </div>
    </div>
  );
}

function Tile({ label, value, icon }: { label: string; value: ReactNode; icon?: string }) {
  return (
    <div className="stat-tile">
      {icon && <span className="i">{icon}</span>}
      <span className="v">{value}</span>
      <span className="l">{label}</span>
    </div>
  );
}
