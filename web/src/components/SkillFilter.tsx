import { SKILL_KEYS, SKILLS, type Skill } from "@dnd55/shared";
import { getLocale, t, term } from "../lib/i18n";

// Filtro por perícias da escolha de antecedente: marca uma ou mais perícias e a lista
// mostra só os antecedentes que dão todas elas (grantsAllSkills). Só na tela.

interface Props {
  value: Skill[];
  onChange: (v: Skill[]) => void;
}

export function SkillFilter({ value, onChange }: Props) {
  const locale = getLocale();
  const skills = [...SKILL_KEYS].sort((a, b) =>
    term(SKILLS[a].name).localeCompare(term(SKILLS[b].name), locale),
  );
  return (
    <div className="skill-filter">
      <span className="field-label">
        {t("Filtrar por perícias")}
        {value.length > 0 && (
          <button className="link small" onClick={() => onChange([])}>
            {t("Limpar filtros")}
          </button>
        )}
      </span>
      <div className="pills">
        {skills.map((s) => {
          const on = value.includes(s);
          return (
            <button
              key={s}
              className={`pill ${on ? "on" : ""}`}
              aria-pressed={on}
              onClick={() =>
                onChange(on ? value.filter((x) => x !== s) : [...value, s])
              }
            >
              {term(SKILLS[s].name)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
