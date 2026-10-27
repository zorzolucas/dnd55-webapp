// O CHANGELOG.md da raiz do repositório entra no build como texto e vira a tela de
// Novidades. O parser só entende o que o changelog usa: "## data", "### seção" e itens
// "- " (com continuação indentada), com **negrito**, `código` e [links](url).

export interface ChangelogSection {
  title: string; // Adicionado, Alterado, Corrigido, Removido
  items: string[]; // markdown inline
}

export interface ChangelogRelease {
  title: string; // "2026-10-27" ou "Não lançado"
  sections: ChangelogSection[];
}

export function parseChangelog(md: string): ChangelogRelease[] {
  const releases: ChangelogRelease[] = [];
  let release: ChangelogRelease | null = null;
  let section: ChangelogSection | null = null;
  for (const line of md.split('\n')) {
    if (line.startsWith('## ')) {
      release = { title: line.slice(3).replace(/^\[(.*)\]$/, '$1').trim(), sections: [] };
      section = null;
      releases.push(release);
    } else if (line.startsWith('### ') && release) {
      section = { title: line.slice(4).trim(), items: [] };
      release.sections.push(section);
    } else if (line.startsWith('- ') && section) {
      section.items.push(line.slice(2).trim());
    } else if (/^\s+\S/.test(line) && section?.items.length) {
      section.items[section.items.length - 1] += ' ' + line.trim();
    }
  }
  // Sem itens (ex.: "Não lançado" vazio) não aparece.
  return releases.filter((r) => r.sections.some((s) => s.items.length));
}

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; text: string; href: string };

const REPO = 'https://github.com/zorzolucas/dnd55-webapp/blob/main/';

// Links relativos (docs/…) apontam para o arquivo no GitHub.
export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  const re = /\*\*(.+?)\*\*|`(.+?)`|\[(.+?)\]\((.+?)\)/g;
  let last = 0;
  for (const m of s.matchAll(re)) {
    if (m.index > last) out.push({ kind: 'text', text: s.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ kind: 'bold', text: m[1] });
    else if (m[2] !== undefined) out.push({ kind: 'code', text: m[2] });
    else out.push({ kind: 'link', text: m[3], href: /^https?:/.test(m[4]) ? m[4] : REPO + m[4] });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ kind: 'text', text: s.slice(last) });
  return out;
}

// Data da entrada mais recente, para marcar "Novidades" quando há algo que a pessoa não viu.
export const latestDate = (releases: ChangelogRelease[]) =>
  releases.map((r) => r.title).find((t) => /^\d{4}-\d{2}-\d{2}$/.test(t)) ?? '';
