import { test } from 'node:test';
import assert from 'node:assert/strict';
import { campaignState, nextStage } from '../src/campaign.ts';

test('campaign progresses through all three levels and accumulates collected scores', () => {
  const first = campaignState();
  const second = nextStage(first, 15, 5)!;
  assert.deepEqual(second, { levelIndex: 1, bankedScore: 15, bankedRescued: 5 });
  const third = nextStage(second, 20, 7)!;
  assert.deepEqual(third, { levelIndex: 2, bankedScore: 35, bankedRescued: 12 });
  assert.equal(nextStage(third, 25, 10), undefined);
});

test('restarting a current level preserves only previously completed level scores', () => {
  const state = { levelIndex: 1, bankedScore: 12, bankedRescued: 4 };
  assert.deepEqual(campaignState(state), state);
  assert.deepEqual(campaignState(), { levelIndex: 0, bankedScore: 0, bankedRescued: 0 });
});

test('invalid starting level indexes fall back to the first level', () => {
  for (const levelIndex of [-1, 3, 0.5, NaN]) assert.equal(campaignState({ levelIndex }).levelIndex, 0);
});
