import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HorizontalCalibration } from '../src/calibration.ts';
import { ArmGestures } from '../src/gestures.ts';

test('calibration requires three correctly labelled examples on each side', () => {
  const calibration = new HorizontalCalibration();
  assert.equal(calibration.expected, 1);
  assert.equal(calibration.add({ x: -1, y: 0 }), false);
  assert.equal(calibration.add({ x: 0, y: 1 }), false);
  assert.equal(calibration.add({ x: NaN, y: 0 }), false);
  for (let i = 0; i < 3; i++) assert.equal(calibration.add({ x: 1, y: 0.3 }), true);
  assert.equal(calibration.expected, -1);
  for (let i = 0; i < 3; i++) assert.equal(calibration.add({ x: -1, y: -0.3 }), true);
  assert.equal(calibration.done, true);
  assert.ok(calibration.axis);
  assert.ok(Math.abs(calibration.axis.y / calibration.axis.x - 0.3) < 0.001);
});

test('inconsistent examples do not produce a misleading calibration', () => {
  const calibration = new HorizontalCalibration();
  for (let i = 0; i < 3; i++) calibration.add({ x: 1, y: 0.6 });
  for (let i = 0; i < 3; i++) calibration.add({ x: -1, y: 0.6 });
  assert.equal(calibration.done, true);
  assert.equal(calibration.axis, undefined);
});

test('horizontal gestures follow learned axis but the game output stays horizontal', () => {
  const detector = new ArmGestures({ axis: { x: 0.9, y: 0.43589 } });
  const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  points[11] = { x: 0.4, y: 0.4, visibility: 0.9 };
  points[12] = { x: 0.6, y: 0.4, visibility: 0.9 };
  points[15] = { x: 0.3, y: 0.6, visibility: 0.9 };
  detector.update(points, 0, 1.2);
  points[15] = { x: 0.18, y: 0.72, visibility: 0.9 };
  const result = detector.update(points, 200, 1.2);
  assert.equal(result.triggered, true);
  assert.deepEqual(result.direction, { x: 1, y: 0 });
});

test('six punches separated by return and rest complete calibration without counting recoil', () => {
  const detector = new ArmGestures();
  const calibration = new HorizontalCalibration();
  let now = 0;
  const tick = (handX: number) => {
    const points = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
    points[11] = { x: 0.4, y: 0.4, visibility: 0.9 };
    points[12] = { x: 0.6, y: 0.4, visibility: 0.9 };
    points[15] = { x: handX, y: 0.53, visibility: 0.9 };
    const result = detector.update(points, now, 1.2);
    now += 100;
    return result;
  };
  for (let step = 0; step < 6; step++) {
    const expected = calibration.expected;
    tick(0.5);
    const punch = tick(0.5 - expected * 0.15);
    assert.equal(punch.triggered, true);
    assert.equal(calibration.add(punch.rawDirection), true);
    for (let i = 0; i < 3; i++) {
      assert.equal(tick(0.5 - expected * 0.1 + expected * 0.05 * i).triggered, false);
    }
    for (let i = 0; i < 12; i++) assert.equal(tick(0.5).triggered, false);
  }
  assert.equal(calibration.done, true);
  assert.deepEqual(calibration.axis, { x: 1, y: 0 });
});
