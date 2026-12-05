import type { AttackDirection } from './motion.ts';

/** Six explicitly labelled examples; no images or personal data are stored. */
export class HorizontalCalibration {
  private samples: AttackDirection[] = [];
  readonly total = 6;

  get completed() { return this.samples.length; }
  get done() { return this.completed === this.total; }
  get expected() { return this.completed < 3 ? 1 : -1; }

  add(direction: AttackDirection) {
    if (this.done) return false;
    const length = Math.hypot(direction.x, direction.y);
    if (!Number.isFinite(length) || length < 0.001) return false;
    const x = direction.x / length;
    const y = direction.y / length;
    // Never "learn" an opposite or essentially vertical movement as horizontal.
    if (x * this.expected < Math.cos(Math.PI / 5)) return false;
    this.samples.push({ x: x * this.expected, y: y * this.expected });
    return true;
  }

  get axis(): AttackDirection | undefined {
    if (!this.done) return undefined;
    const x = this.samples.reduce((sum, p) => sum + p.x, 0);
    const y = this.samples.reduce((sum, p) => sum + p.y, 0);
    const length = Math.hypot(x, y);
    const axis = { x: x / length, y: y / length };
    // Inconsistent examples should be redone rather than silently mislearned.
    if (this.samples.some(p => p.x * axis.x + p.y * axis.y < Math.cos(Math.PI / 7))) return undefined;
    return axis;
  }
}
