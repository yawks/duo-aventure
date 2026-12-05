export function isInAttackCone(dx: number, dy: number, direction: { x: number; y: number }) {
  const distance = Math.hypot(dx, dy);
  return distance < 165 && (distance < 45 || (dx * direction.x + dy * direction.y) / distance > 0.25);
}
