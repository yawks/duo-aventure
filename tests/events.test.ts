import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attack, controls } from '../src/events.ts';

test('attack reports whether the game actually accepted the request', () => {
  const handler = () => controls.dispatchEvent(new CustomEvent('attack-result', {
    detail: { accepted: true, reason: 'accepted' },
  }));
  controls.addEventListener('attack', handler);
  try { assert.deepEqual(attack({ x: 1, y: 0, arm: 'right' }), { accepted: true, reason: 'accepted' }); }
  finally { controls.removeEventListener('attack', handler); }
  assert.equal(attack(), undefined);
});

test('a rejected attack is not presented as a successful hit', () => {
  const handler = () => controls.dispatchEvent(new CustomEvent('attack-result', {
    detail: { accepted: false, reason: 'finished' },
  }));
  controls.addEventListener('attack', handler);
  try { assert.deepEqual(attack(), { accepted: false, reason: 'finished' }); }
  finally { controls.removeEventListener('attack', handler); }
});
