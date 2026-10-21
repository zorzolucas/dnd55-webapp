import { useMemo, useState } from 'react';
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

type Method = 'standardArray' | 'pointBuy' | 'roll' | 'manual';
type Scores = Record<Ability, number>;
const STEPS = ['Conceito', 'Atributos', 'Proficiências', 'Revisão'];
const filled = (v: number): Scores => Object.fromEntries(ABILITIES.map((a) => [a, v])) as Scores;

export function CreateCharacterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');

  const [concept, setConcept] = useState({
    name: '',
    playerName: '',
    species: '',
    background: '',
    alignment: '',
    classId: 'fighter' as ClassId,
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
  const finalScores = base ? applyBonus(base, bonus) : null;

  function chooseMethod(m: Method) {
    setMethod(m);
    setAssign(Object.fromEntries(ABILITIES.map((a) => [a, null])) as Record<Ability, number | null>);
    if (m === 'standardArray') setPool(STANDARD_ARRAY);
    if (m === 'roll') setPool(Array.from({ length: 6 }, () => roll4d6DropLowest()).sort((a, b) => b - a));
  }

  function buildSheet(): CharacterSheet {
    const sheet = newCharacterSheet(concept.name, concept.classId);
    sheet.playerName = concept.playerName;
    sheet.species = concept.species;
    sheet.background = concept.background;
    sheet.alignment = concept.alignment;
    sheet.trinket = concept.trinket;
    sheet.classes = [{ classId: concept.classId, subclass: concept.subclass, level: concept.level }];
    sheet.abilities = finalScores!;
    sheet.abilityCreation = { method, base: base!, backgroundBonus: bonus };
    sheet.skills = Object.fromEntries([...skills].map((s) => [s, 'proficient' as const]));
    sheet.languages = prof.languages;
    sheet.weaponProficiencies = prof.weaponProficiencies;
    sheet.toolProficiencies = prof.toolProficiencies;
    sheet.originFeat = prof.originFeat;
    sheet.armorTraining = prof.armor;
    if (prof.originFeat) {
      sheet.features = [
        { id: crypto.randomUUID(), name: prof.originFeat, source: `Antecedente: ${concept.background}`, description: '' },
      ];
    }
    sheet.armorClass = unarmoredAc(sheet);
    const hp = suggestedMaxHp(sheet);
    sheet.hp = { max: hp, current: hp, temp: 0 };
    return sheet;
  }

  function canAdvance(): string | null {
    if (step === 0 && !concept.name.trim()) return 'Dê um nome ao personagem.';
    if (step === 1) {
      if (!base) return 'Distribua todos os valores de atributo.';
      if (method === 'pointBuy' && (pointBuyCost(base) ?? 99) > POINT_BUY_BUDGET) return 'Pontos acima de 27.';
      if (bonusError) return bonusError;
    }
    return null;
  }

  function next() {
    const problem = canAdvance();
    setError(problem ?? '');
    if (!problem) setStep(step + 1);
  }

  async function create() {
    try {
      const dto = await api<CharacterDto>('POST', '/characters', { data: buildSheet() });
      navigate(`/personagens/${dto.id}`);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const classInfo = CLASSES[concept.classId];
  const pbCost = pointBuyCost(pointBuy);
  const preview = step === 3 ? buildSheet() : null;

  return (
    <div className="card wizard">
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s} className={i === step ? 'active' : i < step ? 'done' : ''}>
            {s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="grid2">
          <label>
            Nome do personagem
            <input value={concept.name} onChange={(e) => setConcept({ ...concept, name: e.target.value })} autoFocus />
          </label>
          <label>
            Jogador
            <input value={concept.playerName} onChange={(e) => setConcept({ ...concept, playerName: e.target.value })} />
          </label>
          <label>
            Espécie
            <input list="species" value={concept.species} onChange={(e) => setConcept({ ...concept, species: e.target.value })} />
            <datalist id="species">{SPECIES.map((s) => <option key={s} value={s} />)}</datalist>
          </label>
          <label>
            Antecedente
            <input list="backgrounds" value={concept.background} onChange={(e) => setConcept({ ...concept, background: e.target.value })} />
            <datalist id="backgrounds">{BACKGROUNDS.map((s) => <option key={s} value={s} />)}</datalist>
          </label>
          <label>
            Classe
            <select value={concept.classId} onChange={(e) => setConcept({ ...concept, classId: e.target.value as ClassId })}>
              {CLASS_IDS.map((c) => (
                <option key={c} value={c}>
                  {CLASSES[c].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Nível
            <input
              type="number"
              min={1}
              max={20}
              value={concept.level}
              onChange={(e) => setConcept({ ...concept, level: Math.min(20, Math.max(1, +e.target.value)) })}
            />
          </label>
          <label>
            Subclasse
            <input value={concept.subclass} onChange={(e) => setConcept({ ...concept, subclass: e.target.value })} />
          </label>
          <label>
            Alinhamento
            <input value={concept.alignment} onChange={(e) => setConcept({ ...concept, alignment: e.target.value })} />
          </label>
          <label className="span2">
            Bugiganga
            <input value={concept.trinket} onChange={(e) => setConcept({ ...concept, trinket: e.target.value })} />
          </label>
          <p className="muted small span2">
            {classInfo.name}: dado de vida d{classInfo.hitDie}, salvaguardas{' '}
            {classInfo.saves.map((a) => ABILITY_NAMES[a]).join(' e ')}
            {'spellcasting' in classInfo && `, conjura com ${ABILITY_NAMES[classInfo.spellcasting]}`}.
          </p>
        </div>
      )}

      {step === 1 && (
        <div>
          <div className="segmented">
            {(
              [
                ['standardArray', 'Standard Array'],
                ['pointBuy', 'Compra de pontos'],
                ['roll', 'Rolar 4d6'],
                ['manual', 'Manual'],
              ] as const
            ).map(([m, label]) => (
              <button key={m} className={method === m ? 'active' : ''} onClick={() => chooseMethod(m)}>
                {label}
              </button>
            ))}
          </div>
          {method === 'roll' && (
            <p>
              Rolagens: <strong>{pool.join(', ')}</strong>{' '}
              <button className="link" onClick={() => chooseMethod('roll')}>
                rolar de novo
              </button>
            </p>
          )}
          {method === 'pointBuy' && (
            <p>
              Pontos gastos: <strong className={(pbCost ?? 99) > POINT_BUY_BUDGET ? 'error' : ''}>{pbCost}</strong> /{' '}
              {POINT_BUY_BUDGET}
            </p>
          )}

          <table className="abilities-table">
            <thead>
              <tr>
                <th>Atributo</th>
                <th>Base</th>
                <th>Antecedente</th>
                <th>Final</th>
              </tr>
            </thead>
            <tbody>
              {ABILITIES.map((a) => (
                <tr key={a}>
                  <td>{ABILITY_NAMES[a]}</td>
                  <td>
                    {(method === 'standardArray' || method === 'roll') && (
                      <select
                        value={assign[a] ?? ''}
                        onChange={(e) => setAssign({ ...assign, [a]: e.target.value === '' ? null : +e.target.value })}
                      >
                        <option value="">—</option>
                        {pool.map((v, i) =>
                          ABILITIES.some((b) => b !== a && assign[b] === i) ? null : (
                            <option key={i} value={i}>
                              {v}
                            </option>
                          ),
                        )}
                      </select>
                    )}
                    {method === 'pointBuy' && (
                      <span className="stepper">
                        <button disabled={pointBuy[a] <= 8} onClick={() => setPointBuy({ ...pointBuy, [a]: pointBuy[a] - 1 })}>
                          −
                        </button>
                        {pointBuy[a]}
                        <button disabled={pointBuy[a] >= 15} onClick={() => setPointBuy({ ...pointBuy, [a]: pointBuy[a] + 1 })}>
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
                  </td>
                  <td>{bonus[a] ? `+${bonus[a]}` : ''}</td>
                  <td>
                    {finalScores && (
                      <>
                        <strong>{finalScores[a]}</strong> ({formatModifier(abilityModifier(finalScores[a]))})
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3>Bônus do antecedente</h3>
          <div className="row">
            <select
              value={bonusMode}
              onChange={(e) => {
                setBonusMode(e.target.value as '2-1' | '1-1-1');
                setBonusPicks(['', '', '']);
              }}
            >
              <option value="2-1">+2 e +1</option>
              <option value="1-1-1">+1, +1 e +1</option>
            </select>
            {(bonusMode === '2-1' ? ['+2', '+1'] : ['+1', '+1', '+1']).map((label, i) => (
              <label key={i} className="inline">
                {label}
                <select
                  value={bonusPicks[i]}
                  onChange={(e) => setBonusPicks(bonusPicks.map((p, j) => (j === i ? (e.target.value as Ability) : p)))}
                >
                  <option value="">—</option>
                  {ABILITIES.filter((a) => !bonusPicks.some((p, j) => j !== i && p === a)).map((a) => (
                    <option key={a} value={a}>
                      {ABILITY_ABBR[a]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p className="muted small">No PHB 2024 o antecedente lista três atributos; nenhum valor pode passar de 20.</p>
        </div>
      )}

      {step === 2 && (
        <div>
          <p className="muted small">
            Salvaguardas de {classInfo.name}: {classInfo.saves.map((a) => ABILITY_NAMES[a]).join(' e ')} (automáticas).
            Marque as perícias da classe e do antecedente.
          </p>
          <div className="skills-pick">
            {SKILL_KEYS.map((s) => (
              <label key={s} className="inline">
                <input
                  type="checkbox"
                  checked={skills.has(s)}
                  onChange={(e) => {
                    const n = new Set(skills);
                    e.target.checked ? n.add(s) : n.delete(s);
                    setSkills(n);
                  }}
                />
                {SKILLS[s].name} <span className="muted small">({ABILITY_ABBR[SKILLS[s].ability]})</span>
              </label>
            ))}
          </div>
          <div className="grid2">
            <label>
              Idiomas (Comum + 2)
              <input value={prof.languages} onChange={(e) => setProf({ ...prof, languages: e.target.value })} />
            </label>
            <label>
              Talento de origem
              <input value={prof.originFeat} onChange={(e) => setProf({ ...prof, originFeat: e.target.value })} />
            </label>
            <label>
              Armas
              <input
                placeholder="Simples, marciais…"
                value={prof.weaponProficiencies}
                onChange={(e) => setProf({ ...prof, weaponProficiencies: e.target.value })}
              />
            </label>
            <label>
              Ferramentas
              <input value={prof.toolProficiencies} onChange={(e) => setProf({ ...prof, toolProficiencies: e.target.value })} />
            </label>
          </div>
          <p>Treinamento em armaduras</p>
          <div className="row">
            {(
              [
                ['light', 'Leve'],
                ['medium', 'Média'],
                ['heavy', 'Pesada'],
                ['shields', 'Escudos'],
              ] as const
            ).map(([k, label]) => (
              <label key={k} className="inline">
                <input
                  type="checkbox"
                  checked={prof.armor[k]}
                  onChange={(e) => setProf({ ...prof, armor: { ...prof.armor, [k]: e.target.checked } })}
                />
                {label}
              </label>
            ))}
          </div>
        </div>
      )}

      {step === 3 && preview && (
        <div>
          <h2>{preview.name}</h2>
          <p>
            {[preview.species, preview.background].filter(Boolean).join(' · ')} · {CLASSES[concept.classId].name}{' '}
            {concept.level}
          </p>
          <p>
            PV máximo sugerido: <strong>{preview.hp.max}</strong> · CA sem armadura: <strong>{preview.armorClass}</strong>
          </p>
          <p className="muted small">
            Equipamento inicial, características de classe e magias você completa na ficha depois de criar.
          </p>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      <div className="row between">
        <button disabled={step === 0} onClick={() => setStep(step - 1)}>
          Voltar
        </button>
        {step < STEPS.length - 1 ? (
          <button className="primary" onClick={next}>
            Próximo
          </button>
        ) : (
          <button className="primary" onClick={create}>
            Criar ficha
          </button>
        )}
      </div>
    </div>
  );
}
