export const POWER_DURATION_MS = 8000;
export const BONUS_SPEED = 42; // Hero speed is 245: this star is easy to chase.
export const BRICK_STAR_REWARD = 3;
export const SHIELD_CHARGES = 3;
export const MAGNET_DURATION_MS = 12000;
export const MAGNET_RANGE = 220;
export type BonusKind = 'power' | 'stars' | 'shield' | 'magnet';
export const bonusColors: Record<BonusKind, number> = {
  power: 0xf3bd59, stars: 0xca8960, shield: 0x7abbed, magnet: 0x66d5bf,
};

export function bonusBounds(x: number, platforms: number[][]) {
  const floor = platforms.find(([left, y, width]) => y === 480 && x >= left && x <= left + width);
  if (!floor) throw new Error(`No safe floor under bonus at ${x}`);
  return { left: floor[0] + 30, right: floor[0] + floor[2] - 30 };
}
