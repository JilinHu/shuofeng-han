// The pose, damage arc and blade trail share one clock (seconds since release).
export const fullDraw = 1.2;
export const sweepStart = 0.12;
export const sweepEnd = 0.51;
export const sweepDuration = 0.84;

export function sweepYaw(t) {
  const u = Math.max(0, Math.min(1, (t - sweepStart) / (sweepEnd - sweepStart)));
  return 1.35 * (2 * u * u * (3 - 2 * u) - 1);
}
