import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armAnchorX, resolveAttacks } from '../src/motion.ts';

test('mirrored arm anchors depend on anatomical source, not punch direction', () => {
  assert.equal(armAnchorX('right'), 16);
  assert.equal(armAnchorX('left'), -16);
});

test('a double attack preserves independent arm directions', () => {
  assert.deepEqual(resolveAttacks([{ x: -2, y: 0, arm: 'left' }, { x: 0, y: -3, arm: 'right' }], 1),
    [{ x: -1, y: 0, arm: 'left' }, { x: 0, y: -1, arm: 'right' }]);
});

test('invalid directions and duplicate arm inputs cannot cause extra hits', () => {
  assert.deepEqual(resolveAttacks([{ x: NaN, y: 1, arm: 'left' }, { x: 0, y: 0, arm: 'right' }], 1), []);
  assert.equal(resolveAttacks([{ x: 1, y: 0, arm: 'left' }, { x: 0, y: -1, arm: 'left' }], 1).length, 1);
});
