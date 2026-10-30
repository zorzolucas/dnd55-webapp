import { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';

export interface SlotOption {
  level: number;
  left: number;
  max: number;
}

// Aviso antes da rolagem que conjura uma magia de 1º círculo ou mais: ela gasta um espaço.
// Escolhe o círculo do espaço (o dano ou a cura acompanha o círculo); "Rolar sem gastar"
// serve para o segundo raio da mesma conjuração, ritual ou conjuração gratuita.
export function CastSpellDialog({
  name,
  spellLevel,
  options,
  initial,
  effect,
  onCast,
  onClose,
}: {
  name: string;
  spellLevel: number;
  options: SlotOption[];
  initial: number;
  effect?: (level: number) => string; // dano ou cura no círculo, quando sobe com ele
  onCast(level: number, spend: boolean): void;
  onClose(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const firstFree = options.find((o) => o.left > 0 && o.level >= initial) ?? options.find((o) => o.left > 0);
  const [level, setLevel] = useState(firstFree?.level ?? initial);
  const chosen = options.find((o) => o.level === level);
  const canSpend = !!chosen && chosen.left > 0;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} className="cast-dialog" aria-label={t('Conjurar {name}', { name })} onClose={onClose}>
      <h2>{t('Conjurar {name}', { name })}</h2>
      <p>{t('Esta rolagem gasta um espaço de magia ({n}º círculo ou maior).', { n: spellLevel })}</p>
      {options.length ? (
        <div className="cast-slots" role="radiogroup" aria-label={t('Espaço de magia')}>
          {options.map((o) => (
            <label key={o.level} className={`cast-slot ${o.left ? '' : 'spent'} ${o.level === level ? 'on' : ''}`}>
              <input type="radio" name="cast-slot" checked={o.level === level} onChange={() => setLevel(o.level)} />
              <strong>{t('{n}º', { n: o.level })}</strong>
              <span className="muted small">{t('{left} de {max}', { left: o.left, max: o.max })}</span>
              {effect && <span className="small">{effect(o.level)}</span>}
            </label>
          ))}
        </div>
      ) : (
        <p className="warn-line">{t('A ficha não tem espaços desse círculo ou maior.')}</p>
      )}
      {chosen && !canSpend && <p className="warn-line">{t('Não restam espaços do {n}º círculo.', { n: level })}</p>}
      <div className="row wrap cast-actions">
        <button type="button" className="primary" disabled={!canSpend} onClick={() => onCast(level, true)}>
          {t('Gastar espaço do {n}º e rolar', { n: level })}
        </button>
        <button type="button" onClick={() => onCast(level, false)}>
          {t('Rolar sem gastar')}
        </button>
        <button type="button" className="link" onClick={onClose}>
          {t('Cancelar')}
        </button>
      </div>
      <p className="muted small">{t('"Rolar sem gastar" serve para outro raio da mesma conjuração, ritual ou conjuração gratuita.')}</p>
    </dialog>
  );
}
