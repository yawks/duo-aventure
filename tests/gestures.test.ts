import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArmGestures, type Landmark } from '../src/gestures.ts';

function pose(handX: number, both = false): Landmark[] {
  const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  points[11] = { x: 0.4, y: 0.4, visibility: 0.9 };
  points[12] = { x: 0.6, y: 0.4, visibility: 0.9 };
  points[15] = { x: handX, y: 0.53, visibility: 0.9 };
  points[16] = { x: 0.5, y: 0.53, visibility: both ? 0.9 : 0 };
  return points;
}

test('one visible hand is sufficient to trigger an attack', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.5), 0, 1.2);
  const result = detector.update(pose(0.62), 200, 1.2);
  assert.equal(result.visibleArms, 1);
  assert.equal(result.triggered, true);
  assert.equal(result.arm, 'left');
  assert.ok(result.direction.x < -0.99, 'movement follows mirrored preview, to the left');
  assert.equal(result.direction.y, 0);
});

test('upward gestures point upward, including with a single hand', () => {
  const detector = new ArmGestures({ mode: 'free' });
  detector.update(pose(0.5), 0, 1.2);
  const raised = pose(0.5);
  raised[15].y = 0.3;
  const result = detector.update(raised, 200, 1.2);
  assert.equal(result.triggered, true);
  assert.ok(result.direction.y < -0.99);
  assert.ok(Math.abs(result.direction.x) < 0.001);
});

test('direction is taken from the strongest moving arm', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.5, true), 0, 1.2);
  const moved = pose(0.501, true);
  moved[16].x = 0.3;
  const result = detector.update(moved, 200, 1.2);
  assert.equal(result.triggered, true);
  assert.ok(result.direction.x > 0.99);
  assert.equal(result.arm, 'right');
});

test('right arm stays right even when moving across the body in either direction', () => {
  for (const x of [0.3, 0.7]) {
    const detector = new ArmGestures();
    detector.update(pose(0.5, true), 0, 1.2);
    const moved = pose(0.5, true);
    moved[16].x = x;
    const result = detector.update(moved, 200, 1.2);
    assert.equal(result.triggered, true);
    assert.equal(result.arm, 'right');
  }
});

test('guided calibration does not choose an arbitrary arm for a simultaneous gesture', () => {
  const detector = new ArmGestures({ singleArm: true });
  detector.update(pose(0.5, true), 0, 1.2);
  const moved = pose(0.62, true);
  moved[16].x = 0.38;
  const result = detector.update(moved, 200, 1.2);
  assert.equal(result.ambiguous, true);
  assert.equal(result.triggered, false);
});

test('stationary arms and small tracking jitter do not trigger', () => {
  const detector = new ArmGestures();
  for (let time = 0; time < 2000; time += 100) {
    assert.equal(detector.update(pose(0.3 + (time % 200 ? 0.003 : 0)), time, 2).triggered, false);
  }
});

test('works at lower inference frame rates', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.5), 0, 1.2);
  assert.equal(detector.update(pose(0.65), 350, 1.2).triggered, true);
});

test('losing and reacquiring a hand does not itself trigger', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.3), 0, 1.2);
  detector.update(undefined, 200, 1.2);
  assert.equal(detector.update(pose(0.7), 400, 1.2).triggered, false);
});

test('cooldown prevents rapid repeated attacks', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.3), 0, 1.2);
  assert.equal(detector.update(pose(0.1), 200, 1.2).triggered, true);
  detector.update(pose(0.3), 300, 1.2);
  assert.equal(detector.update(pose(0.1), 450, 1.2).triggered, false);
  for (let time = 550; time <= 1050; time += 100) detector.update(pose(0.3), time, 1.2);
  detector.update(pose(0.3), 1100, 1.2);
  assert.equal(detector.update(pose(0.1), 1300, 1.2).triggered, true);
});

test('horizontal mode snaps a slightly diagonal punch to the intended side', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.3), 0, 1.2);
  const moved = pose(0.15);
  moved[15].y += 0.08;
  const result = detector.update(moved, 200, 1.2);
  assert.equal(result.triggered, true);
  assert.deepEqual(result.direction, { x: 1, y: 0 });
});

test('horizontal mode ignores vertical wind-up rather than attacking up or down', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.5), 0, 1.2);
  const raised = pose(0.5);
  raised[15].y -= 0.2;
  const result = detector.update(raised, 200, 1.2);
  assert.equal(result.triggered, false);
  assert.equal(result.verticalIgnored, true);
});

test('a slow recoil cannot trigger a second punch without a rest', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.3), 0, 1.2);
  assert.equal(detector.update(pose(0.1), 200, 1.2).triggered, true);
  for (let time = 300; time <= 1600; time += 100) {
    const result = detector.update(pose(0.1 + (time - 200) / 1400 * 0.3), time, 1.2);
    assert.equal(result.triggered, false);
    assert.equal(result.ready, false);
  }
});

test('aspect ratio converts normalized landmarks into undistorted direction', () => {
  const detector = new ArmGestures({ mode: 'free', aspectRatio: 2 });
  detector.update(pose(0.3), 0, 1.2);
  const moved = pose(0.2);
  moved[15].y += 0.1;
  const result = detector.update(moved, 200, 1.2);
  assert.equal(result.triggered, true);
  assert.ok(Math.abs(result.direction.x / result.direction.y - 2) < 0.001);
});

test('slow inference cannot permanently lock attacks in the rest state', () => {
  const detector = new ArmGestures();
  detector.requireRest(0);
  let ready = false;
  for (let time = 350; time <= 3500; time += 350) {
    ready = detector.update(pose(0.3 + (time % 700 ? 0.005 : 0)), time, 1.2).ready;
  }
  assert.equal(ready, true);
});

test('a modest slow gesture can trigger at low inference frame rate', () => {
  const detector = new ArmGestures();
  detector.update(pose(0.3), 0, 1.2);
  const result = detector.update(pose(0.24), 500, 1.2);
  assert.equal(result.triggered, true);
  assert.equal(result.reason, 'triggered');
});

test('rearming has a bounded timeout even if tracking noise never looks still', () => {
  const detector = new ArmGestures();
  detector.requireRest(0);
  let rearmed = false;
  for (let time = 100; time <= 2000; time += 100) {
    if (detector.update(pose(0.3 + (time % 200 ? 0.02 : 0)), time, 1.2).ready) rearmed = true;
  }
  assert.equal(rearmed, true);
});

test('diagnostics distinguish insufficient visibility from insufficient movement', () => {
  const detector = new ArmGestures();
  assert.equal(detector.update(undefined, 0, 1.2).reason, 'no-person');
  const hidden = pose(0.3);
  hidden[11].visibility = 0.1;
  assert.equal(detector.update(hidden, 100, 1.2).reason, 'shoulders-hidden');
  detector.update(pose(0.3), 200, 1.2);
  assert.equal(detector.update(pose(0.3), 400, 1.2).reason, 'too-small');
});

test('rapid mode accepts four alternating hits without any rest', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  const hits: number[] = [];
  detector.update(pose(0.5), 0, 1.2);
  for (const [time, x] of [[100, 0.3], [200, 0.5], [300, 0.7], [400, 0.5], [500, 0.3], [600, 0.5], [700, 0.7]]) {
    const result = detector.update(pose(x), time, 1.2);
    if (result.triggered) hits.push(time);
    assert.notEqual(result.reason, 'rest');
  }
  assert.deepEqual(hits, [100, 300, 500, 700]);
});

test('rapid free mode accepts successive upward and downward hits', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.update(pose(0.5), 0, 1.2);
  const directions: number[] = [];
  for (const [time, y] of [[100, 0.33], [200, 0.53], [300, 0.73], [400, 0.53], [500, 0.33]]) {
    const moved = pose(0.5);
    moved[15].y = y;
    const result = detector.update(moved, time, 1.2);
    if (result.triggered) directions.push(result.direction.y);
  }
  assert.deepEqual(directions, [-1, 1, -1]);
});

test('holding a fist stationary after a rapid hit does not repeat the attack', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.update(pose(0.3), 0, 1.2);
  assert.equal(detector.update(pose(0.1), 100, 1.2).triggered, true);
  for (let time = 200; time <= 2000; time += 100) {
    assert.equal(detector.update(pose(0.1), time, 1.2).triggered, false);
  }
});

test('rapid mode accepts both arms simultaneously in opposite directions', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.update(pose(0.5, true), 0, 1.2);
  const moved = pose(0.62, true);
  moved[16].x = 0.38;
  const result = detector.update(moved, 200, 1.2);
  assert.equal(result.triggered, true);
  assert.equal(result.ambiguous, false);
  assert.deepEqual(result.attacks, [{ arm: 'left', x: -1, y: 0 }, { arm: 'right', x: 1, y: 0 }]);
});

test('one arm does not impose its cooldown on the other arm', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.update(pose(0.5, true), 0, 1.2);
  assert.equal(detector.update(pose(0.3, true), 100, 1.2).attacks[0].arm, 'left');
  const moved = pose(0.3, true);
  moved[16].y = 0.3;
  const result = detector.update(moved, 180, 1.2);
  assert.deepEqual(result.attacks, [{ arm: 'right', x: 0, y: -1 }]);
});

test('careful gameplay can also trigger a double attack', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'careful' });
  detector.update(pose(0.5, true), 0, 1.2);
  const moved = pose(0.62, true);
  moved[16].x = 0.38;
  assert.equal(detector.update(moved, 200, 1.2).attacks.length, 2);
});

test('returning to the torso never triggers, even after the rapid cooldown expires', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.update(pose(0.5), 0, 1.2);
  assert.equal(detector.update(pose(0.25), 200, 1.2).triggered, true);
  for (const [time, x] of [[500, 0.3], [800, 0.35], [1100, 0.4], [1400, 0.5]]) {
    assert.equal(detector.update(pose(x), time, 1.2).triggered, false);
  }
  assert.equal(detector.update(pose(0.25), 1600, 1.2).triggered, true);
});

test('an earlier outward sample cannot trigger while the latest motion is inward', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.requireRest(0);
  detector.update(pose(0.5), 0, 1.2);
  assert.equal(detector.update(pose(0.3), 80, 1.2).triggered, false);
  assert.equal(detector.update(pose(0.35), 220, 1.2).triggered, false);
});

test('one returning arm is ignored while the other arm extends', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  const start = pose(0.5, true);
  start[16].x = 0.8;
  detector.update(start, 0, 1.2);
  const moved = pose(0.25, true);
  moved[16].x = 0.65;
  const result = detector.update(moved, 300, 1.2);
  assert.deepEqual(result.attacks.map(attack => attack.arm), ['left']);
});

test('upward and downward extensions trigger, but their slow returns do not', () => {
  for (const endY of [0.28, 0.78]) {
    const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
    detector.update(pose(0.5), 0, 1.2);
    const extended = pose(0.5);
    extended[15].y = endY;
    assert.equal(detector.update(extended, 200, 1.2).triggered, true);
    for (let step = 1; step <= 4; step++) {
      const returning = pose(0.5);
      returning[15].y = endY + (0.53 - endY) * step / 4;
      assert.equal(detector.update(returning, 200 + step * 300, 1.2).triggered, false);
    }
  }
});

test('diagonal extension is accepted, tangential motion at constant torso distance is not', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.update(pose(0.5), 0, 1.2);
  const diagonal = pose(0.3);
  diagonal[15].y = 0.33;
  assert.equal(detector.update(diagonal, 200, 1.2).triggered, true);
  const circular = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  for (let step = 0; step < 8; step++) {
    const angle = step * Math.PI / 6;
    const sample = pose(0.5 + Math.cos(angle) * 0.2);
    sample[15].y = 0.53 + Math.sin(angle) * 0.2;
    assert.equal(circular.update(sample, step * 200, 1.2).triggered, false);
  }
});

test('moving the torso and hand together does not simulate an extension', () => {
  const detector = new ArmGestures({ mode: 'free', rhythm: 'rapid' });
  detector.update(pose(0.3), 0, 1.2);
  const translated = pose(0.3).map(point => ({ ...point, x: point.x + 0.15, y: point.y + 0.1 }));
  assert.equal(detector.update(translated, 300, 1.2).triggered, false);
});
