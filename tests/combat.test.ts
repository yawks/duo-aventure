import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isInAttackCone } from '../src/combat.ts';

test('directional attacks hit in front, not behind or beyond reach', () => {
  assert.equal(isInAttackCone(100, 0, { x: 1, y: 0 }), true);
  assert.equal(isInAttackCone(-100, 0, { x: 1, y: 0 }), false);
  assert.equal(isInAttackCone(200, 0, { x: 1, y: 0 }), false);
  assert.equal(isInAttackCone(0, -100, { x: 0, y: -1 }), true);
  assert.equal(isInAttackCone(0, 100, { x: 0, y: -1 }), false);
});

test('very close enemies are hit generously for young players', () => {
  assert.equal(isInAttackCone(-20, 0, { x: 1, y: 0 }), true);
  assert.equal(isInAttackCone(0, 0, { x: 1, y: 0 }), true);
});
