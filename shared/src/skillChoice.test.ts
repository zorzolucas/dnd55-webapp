import { describe, expect, it } from "vitest";
import { SKILL_KEYS } from "./data";
import { grantsAllSkills } from "./skillChoice";

describe("grantsAllSkills", () => {
  const sage = { skills: ["arcana", "history"] as const };
  it("casa com as perícias fixas", () => {
    expect(grantsAllSkills({ skills: [...sage.skills] }, [])).toBe(true);
    expect(grantsAllSkills({ skills: [...sage.skills] }, ["arcana"])).toBe(
      true,
    );
    expect(
      grantsAllSkills({ skills: [...sage.skills] }, ["arcana", "history"]),
    ).toBe(true);
    expect(
      grantsAllSkills({ skills: [...sage.skills] }, ["arcana", "stealth"]),
    ).toBe(false);
  });
  it("conta escolhas restritas até o limite", () => {
    const bg = {
      skills: ["insight" as const],
      skillChoice: {
        from: ["arcana", "history", "nature"] as never[],
        count: 1,
      },
    };
    expect(grantsAllSkills(bg, ["insight", "nature"])).toBe(true);
    expect(grantsAllSkills(bg, ["arcana", "history"])).toBe(false);
    expect(grantsAllSkills(bg, ["stealth"])).toBe(false);
  });
  it("ignora escolhas livres", () => {
    expect(
      grantsAllSkills(
        { skills: [], skillChoice: { from: [...SKILL_KEYS], count: 2 } },
        ["arcana"],
      ),
    ).toBe(false);
  });
});
