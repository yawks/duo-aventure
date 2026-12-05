import type { ArmSide, AttackDirection, ArmAttack } from './motion.ts';
import { RAPID_ATTACK_INTERVAL_MS } from './motion.ts';

export type Landmark = { x: number; y: number; visibility?: number };
type Sample = { x: number; y: number; time: number; extension: number };
type Candidate = {
  arm: ArmSide; amount: number; direction: AttackDirection; rawDirection: AttackDirection;
  distanceScore: number; speedScore: number;
};
export type GestureBlockReason = 'no-person' | 'shoulders-hidden' | 'hands-hidden' | 'cooldown' | 'rest' | 'baseline' | 'ambiguous' | 'vertical' | 'not-extending' | 'too-small' | 'too-slow' | 'triggered';
export type GestureOptions = {
  mode: 'horizontal' | 'free';
  axis: AttackDirection;
  aspectRatio: number;
  rhythm: 'rapid' | 'careful';
  singleArm: boolean;
};

/** A short movement window is more forgiving than consecutive-frame velocity. */
export class ArmGestures {
  private history: Sample[][] = [[], []];
  private lastAttack = -Infinity;
  private rapidLastAttack = [-Infinity, -Infinity];
  private locked = false;
  private calmSince: number | undefined;
  private options: GestureOptions;

  constructor(options: Partial<GestureOptions> = {}) {
    this.options = { mode: 'horizontal', axis: { x: 1, y: 0 }, aspectRatio: 1, rhythm: 'careful', singleArm: false, ...options };
  }

  configure(options: Partial<GestureOptions>) {
    this.options = { ...this.options, ...options };
    this.reset();
  }

  reset() {
    this.history = [[], []];
    this.lastAttack = -Infinity;
    this.rapidLastAttack = [-Infinity, -Infinity];
    this.locked = false;
    this.calmSince = undefined;
  }

  requireRest(now: number) {
    this.history = [[], []];
    this.locked = this.options.rhythm === 'careful';
    this.lastAttack = now;
    this.rapidLastAttack = [now, now];
    this.calmSince = undefined;
  }

  update(pose: Landmark[] | undefined, now: number, sensitivity: number) {
    const rapid = this.options.rhythm === 'rapid';
    const interval = rapid ? RAPID_ATTACK_INTERVAL_MS : 800;
    let visibleArms = 0;
    let strength = 0;
    let direction = { x: 1, y: 0 };
    let rawDirection = direction;
    let arm: ArmSide | undefined;
    const armStrengths = [0, 0];
    const candidates: (Candidate | undefined)[] = [undefined, undefined];
    let frameSpeed = 0;
    let sampledArms = 0;
    let verticalIgnored = false;
    let extensionIgnored = false;
    let distanceScore = 0;
    let speedScore = 0;
    const aspect = this.options.aspectRatio;
    const shouldersVisible = pose && [11, 12].every(i => pose[i] && (pose[i].visibility ?? 0) >= 0.4);
    const scale = shouldersVisible
      ? Math.max(0.1, Math.hypot((pose[11].x - pose[12].x) * aspect, pose[11].y - pose[12].y))
      : 1;
    // A stable chest anchor from shoulders only: do not switch references
    // when hips enter/leave the camera frame. Distances use shoulder widths.
    const chestX = shouldersVisible ? (pose[11].x + pose[12].x) / 2 : 0;
    const chestY = shouldersVisible ? (pose[11].y + pose[12].y) / 2 + scale * 0.65 : 0;
    for (let side = 0; side < 2; side++) {
      const shoulder = pose?.[11 + side];
      const wrist = pose?.[15 + side];
      if (!shouldersVisible || !shoulder || !wrist || (wrist.visibility ?? 0) < 0.4) {
        this.history[side] = [];
        continue;
      }
      visibleArms++;
      const sample = {
        x: (wrist.x - shoulder.x) * aspect / scale, y: (wrist.y - shoulder.y) / scale, time: now,
        extension: Math.hypot((wrist.x - chestX) * aspect / scale, (wrist.y - chestY) / scale),
      };
      const history = this.history[side].filter(p => now - p.time <= (rapid ? 700 : 1000));
      const latest = history.at(-1);
      if (latest && now > latest.time && now - latest.time <= 1000) {
        sampledArms++;
        frameSpeed = Math.max(frameSpeed, Math.hypot(sample.x - latest.x, sample.y - latest.y) / ((now - latest.time) / 1000));
      }
      if (latest) {
        const peak = Math.max(...history.map(point => point.extension));
        const returning = sample.extension < peak - 0.02;
        const notGrowing = sample.extension <= latest.extension;
        if (returning || notGrowing) {
          if (Math.hypot(sample.x - latest.x, sample.y - latest.y) > 0.02) extensionIgnored = true;
          // Cut the stroke on a return: earlier outward samples must never
          // qualify a hit when the hand is already travelling back inward.
          this.history[side] = returning ? [sample] : [...history, sample];
          continue;
        }
      }
      for (const previous of history) {
        const dt = (now - previous.time) / 1000;
        if (dt < (rapid ? 0.05 : 0.1)) continue;
        const dx = previous.x - sample.x; // Match mirrored preview.
        const dy = sample.y - previous.y;
        const rawDistance = Math.hypot(dx, dy);
        if (rawDistance < 0.001) continue;
        if (sample.extension - previous.extension < 0.08 / sensitivity) {
          if (rawDistance > 0.20 / sensitivity) extensionIgnored = true;
          continue;
        }
        const projection = dx * this.options.axis.x + dy * this.options.axis.y;
        const perpendicular = -dx * this.options.axis.y + dy * this.options.axis.x;
        if (this.options.mode === 'horizontal' && Math.abs(projection) < Math.abs(perpendicular) * 0.75) {
          if (rawDistance > 0.20 / sensitivity) verticalIgnored = true;
          continue;
        }
        const distance = this.options.mode === 'horizontal' ? Math.abs(projection) : rawDistance;
        // Require both meaningful displacement and speed to reject tiny tracking jitter.
        const amplitude = distance / (0.20 / sensitivity);
        const speed = (distance / dt) / (0.65 / sensitivity);
        const amount = Math.min(amplitude, speed);
        armStrengths[side] = Math.max(armStrengths[side], amount);
        if (!candidates[side] || amount > candidates[side]!.amount) {
          candidates[side] = {
            arm: side === 0 ? 'left' : 'right', amount,
            rawDirection: { x: dx / rawDistance, y: dy / rawDistance },
            direction: this.options.mode === 'horizontal' ? { x: Math.sign(projection), y: 0 } : { x: dx / rawDistance, y: dy / rawDistance },
            distanceScore: amplitude, speedScore: speed,
          };
        }
        if (amount > strength) {
          strength = amount;
          distanceScore = amplitude; speedScore = speed;
          rawDirection = { x: dx / rawDistance, y: dy / rawDistance };
          direction = this.options.mode === 'horizontal' ? { x: Math.sign(projection), y: 0 } : rawDirection;
          // MediaPipe anatomical labels: 11/13/15 = left, 12/14/16 = right.
          arm = side === 0 ? 'left' : 'right';
        }
      }
      history.push(sample);
      this.history[side] = history;
    }
    let justRearmed = false;
    if (this.locked) {
      if (sampledArms > 0 && frameSpeed < 0.65) {
        this.calmSince ??= now;
        if (now - this.calmSince >= 250 && now - this.lastAttack >= 800) {
          this.locked = false;
          this.history = [[], []];
          justRearmed = true;
        }
      } else this.calmSince = undefined;
      // Real children and tracking noise rarely become perfectly still.
      // Never leave the game permanently locked, including at low inference FPS.
      if (this.locked && visibleArms > 0 && now - this.lastAttack >= 1800) {
        this.locked = false;
        this.history = [[], []];
        justRearmed = true;
      }
    }
    // Rapid play accepts both hands independently, even on adjacent frames.
    // Only the guided calibration needs one unambiguous example at a time.
    const ambiguous = this.options.singleArm && Math.min(...armStrengths) >= 1 && Math.max(...armStrengths) < Math.min(...armStrengths) * 1.25;
    const coolingDown = rapid
      ? candidates.some(c => c && c.amount >= 1) && candidates.every((c, i) => !c || c.amount < 1 || now - this.rapidLastAttack[i] < interval)
      : now - this.lastAttack < interval;
    const attacks: ArmAttack[] = [];
    if (rapid) {
      for (let side = 0; side < 2; side++) {
        const candidate = candidates[side];
        if (!candidate || candidate.amount < 1 || now - this.rapidLastAttack[side] < interval) continue;
        attacks.push({ ...candidate.direction, arm: candidate.arm });
        this.rapidLastAttack[side] = now;
        this.history[side] = this.history[side].slice(-1);
      }
      if (attacks.length) {
        const primary = candidates.find(c => c?.arm === attacks[0].arm)!;
        ({ direction, rawDirection, arm, distanceScore, speedScore } = primary);
      }
    } else if (strength >= 1 && !ambiguous && !this.locked && !justRearmed && !coolingDown && arm) {
      if (this.options.singleArm) attacks.push({ ...direction, arm });
      else for (const candidate of candidates) {
        if (candidate && candidate.amount >= 1) attacks.push({ ...candidate.direction, arm: candidate.arm });
      }
      this.lastAttack = now;
      this.history = [[], []];
      this.locked = true;
      this.calmSince = undefined;
    }
    const triggered = attacks.length > 0;
    const reason: GestureBlockReason = triggered ? 'triggered'
      : !pose ? 'no-person' : !shouldersVisible ? 'shoulders-hidden' : !visibleArms ? 'hands-hidden'
      : coolingDown ? 'cooldown' : this.locked ? 'rest'
      : justRearmed || !sampledArms ? 'baseline' : ambiguous ? 'ambiguous'
      : extensionIgnored && strength < 1 ? 'not-extending'
      : verticalIgnored && strength < 1 ? 'vertical' : distanceScore < 1 ? 'too-small' : 'too-slow';
    return {
      visibleArms, strength: Math.min(1, strength), triggered, attacks, direction, rawDirection, arm,
      ambiguous, verticalIgnored, extensionIgnored, ready: rapid ? this.rapidLastAttack.some(time => now - time >= interval) : !this.locked && now - this.lastAttack >= interval,
      reason, distanceScore, speedScore,
      waitMs: rapid ? Math.max(0, interval - (now - Math.min(...this.rapidLastAttack)))
        : this.locked ? Math.max(0, 1800 - (now - this.lastAttack)) : 0,
    };
  }
}
