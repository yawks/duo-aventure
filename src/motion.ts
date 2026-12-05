export type ArmSide = 'left' | 'right';
export type AttackDirection = { x: number; y: number };
export type AttackMotion = AttackDirection & { arm?: ArmSide };
export type ArmAttack = AttackDirection & { arm: ArmSide };
export type AttackRequest = AttackMotion | AttackMotion[];
export const RAPID_ATTACK_INTERVAL_MS = 180;

// Match the mirrored webcam: the child's right arm appears on screen right.
// This anchor must not depend on the walking/attack direction or sprite flip.
export function armAnchorX(arm: ArmSide) {
  return arm === 'right' ? 16 : -16;
}

export const armColors = { left: 0x79dce8, right: 0xffc971 };

export function resolveAttacks(request: AttackRequest | undefined, face: number): ArmAttack[] {
  const motions = Array.isArray(request) ? request : [request ?? { x: face, y: 0 }];
  const byArm = new Map<ArmSide, ArmAttack>();
  for (const motion of motions) {
    const length = Math.hypot(motion.x, motion.y);
    if (!Number.isFinite(length) || length < 0.001) continue;
    const arm = motion.arm ?? (face < 0 ? 'left' : 'right');
    byArm.set(arm, { x: motion.x / length, y: motion.y / length, arm });
  }
  return [...byArm.values()];
}
