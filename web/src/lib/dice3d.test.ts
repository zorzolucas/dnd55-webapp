import { describe, expect, it } from 'vitest';
import { throwVector } from './dice3d';

describe('throwVector', () => {
  it('mantém a velocidade perto do alvo em qualquer sorteio', () => {
    const reach = Math.hypot(640, 400);
    for (const r of [0, 0.25, 0.5, 0.75, 0.999]) {
      const v = throwVector(640, 400, 1, () => r);
      expect(v.speed).toBeGreaterThanOrEqual(2.3 * reach * 0.92 - 1e-6);
      expect(v.speed).toBeLessThanOrEqual(2.3 * reach * 1.08 + 1e-6);
      expect(Math.hypot(v.target.x, v.target.y)).toBeCloseTo(v.distance);
    }
  });

  it('escala com a força escolhida e com o tamanho da tela', () => {
    const fixed = () => 0.5;
    expect(throwVector(640, 400, 2, fixed).speed).toBeCloseTo(2 * throwVector(640, 400, 1, fixed).speed);
    expect(throwVector(1280, 800, 1, fixed).speed).toBeCloseTo(2 * throwVector(640, 400, 1, fixed).speed);
  });

  it('joga para qualquer direção', () => {
    const left = throwVector(640, 400, 1, () => 0.5);
    expect(left.target.x).toBeLessThan(0);
    const right = throwVector(640, 400, 1, () => 0);
    expect(right.target.x).toBeGreaterThan(0);
  });
});
