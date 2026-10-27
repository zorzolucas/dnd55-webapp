// Lista de traduções em texto, uma por linha: "Inglês = Português".
// Linha sem "=" é nome próprio conferido, que fica no original (Mordenkainen, Strahd).
// Linhas vazias e as que começam com "#" são ignoradas.
export function parseGlossary(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf(' = ');
    if (i < 0) out[line] = line;
    else out[line.slice(0, i).trim()] = line.slice(i + 3).trim();
  }
  return out;
}
