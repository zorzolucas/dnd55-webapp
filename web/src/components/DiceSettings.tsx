import { useEffect, useRef, useState } from 'react';
import { DEFAULT_DICE, DICE_MATERIALS, DICE_TEXTURES, getDiceSettings, roll3d, saveDiceSettings, type DiceSettings } from '../lib/dice3d';

const COLORS = ['', '#b3261e', '#1f5fbf', '#2e7d4f', '#6b3fa0', '#d4a017', '#1c1c1c', '#f2efe8'];

// Painel de personalização dos dados 3D. Cada mudança é salva na hora; "Testar"
// joga um conjunto com as escolhas atuais. Não é modal, para os dados caírem por cima.
export function DiceSettingsDialog({ open, onClose }: { open: boolean; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [s, setS] = useState<DiceSettings>(getDiceSettings);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setS(getDiceSettings());
      d.show();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const set = (patch: Partial<DiceSettings>) => {
    const next = { ...s, ...patch };
    setS(next);
    saveDiceSettings(next);
  };

  const test = () => {
    const d = (sides: number) => ({ sides, value: 1 + Math.floor(Math.random() * sides) });
    void roll3d([d(20), d(12), d(10), d(8), d(6), d(4)], s);
  };

  return (
    <dialog ref={ref} className="dice-settings" aria-label="Dados 3D" onClose={onClose} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="row between">
        <h2>Dados 3D</h2>
        <button type="button" className="link" onClick={onClose} aria-label="Fechar">
          ✕
        </button>
      </div>
      <label className="inline">
        <input type="checkbox" checked={s.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
        Mostrar dados 3D nas rolagens
      </label>

      <fieldset disabled={!s.enabled}>
        <span className="field-label">Cor do dado</span>
        <div className="dice-swatches">
          {COLORS.map((c) => (
            <button
              key={c || 'tema'}
              type="button"
              className={`swatch ${s.color === c ? 'on' : ''} ${c ? '' : 'theme'}`}
              style={c ? { background: c } : undefined}
              title={c || 'Cor da edição'}
              aria-label={c || 'Cor da edição'}
              aria-pressed={s.color === c}
              onClick={() => set({ color: c })}
            />
          ))}
          <input type="color" value={s.color || '#e5641c'} title="Outra cor" onChange={(e) => set({ color: e.target.value })} />
        </div>

        <div className="grid2">
          <label className="field">
            <span className="field-label">Números</span>
            <input type="color" value={s.label} onChange={(e) => set({ label: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">Material</span>
            <select value={s.material} onChange={(e) => set({ material: e.target.value as DiceSettings['material'] })}>
              {Object.entries(DICE_MATERIALS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field wide">
            <span className="field-label">Textura</span>
            <select value={s.texture} onChange={(e) => set({ texture: e.target.value })}>
              {Object.entries(DICE_TEXTURES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Tamanho</span>
            <input type="range" min={0.6} max={1.6} step={0.1} value={s.size} onChange={(e) => set({ size: Number(e.target.value) })} />
          </label>
          <label className="field">
            <span className="field-label">Força do arremesso</span>
            <input type="range" min={0.6} max={2.4} step={0.1} value={s.strength} onChange={(e) => set({ strength: Number(e.target.value) })} />
          </label>
          <label className="field">
            <span className="field-label">Tempo na tela ({(s.holdMs / 1000).toFixed(1)} s)</span>
            <input type="range" min={500} max={6000} step={250} value={s.holdMs} onChange={(e) => set({ holdMs: Number(e.target.value) })} />
          </label>
          <label className="field">
            <span className="field-label">Volume</span>
            <input type="range" min={0} max={100} step={5} value={s.volume} disabled={!s.sound} onChange={(e) => set({ volume: Number(e.target.value) })} />
          </label>
        </div>
        <label className="inline">
          <input type="checkbox" checked={s.sound} onChange={(e) => set({ sound: e.target.checked })} />
          Som dos dados
        </label>
      </fieldset>

      <div className="row between">
        <button type="button" className="link" onClick={() => set({ ...DEFAULT_DICE, enabled: s.enabled })}>
          Restaurar padrão
        </button>
        <button type="button" className="primary" disabled={!s.enabled} onClick={test}>
          Testar
        </button>
      </div>
    </dialog>
  );
}
