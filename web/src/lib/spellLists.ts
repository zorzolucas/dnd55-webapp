import type { SheetSpellList } from '@dnd55/shared';
import { t, term } from './i18n';

// O que muda na lista de uma classe além do círculo: escolas restritas (Cavaleiro
// Arcano e Trapaceiro Arcano 2014), listas expandidas e escolhas fora da lista.
export function spellListNotes(l: SheetSpellList): string[] {
  const out: string[] = [];
  if (l.schools)
    out.push(
      t('(só {schools}; {n} de qualquer escola)', {
        schools: l.schools.map((s) => term(s)).join(t(' e ')),
        n: l.freeSchool ?? 0,
      }),
    );
  const extras = l.extras ?? [];
  if (extras.some((e) => !e.count)) out.push(t('+ lista expandida'));
  const picks = extras.reduce((n, e) => n + (e.count ?? 0), 0);
  if (picks) out.push(t('+ {n} de outras listas', { n: picks }));
  return out;
}
