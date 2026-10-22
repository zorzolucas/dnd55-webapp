// O pacote não traz tipos; só o que usamos.
declare module '@3d-dice/dice-box-threejs' {
  export interface DiceBoxColorset {
    name: string;
    foreground: string;
    background: string;
    outline: string;
    texture: string;
    material: 'none' | 'metal' | 'wood' | 'glass' | 'plastic';
  }
  export default class DiceBox {
    constructor(selector: string, config?: Record<string, unknown>);
    initialize(): Promise<void>;
    updateConfig(config: { theme_customColorset?: DiceBoxColorset }): Promise<void>;
    roll(notation: string): Promise<unknown>;
    clearDice(): void;
  }
}
