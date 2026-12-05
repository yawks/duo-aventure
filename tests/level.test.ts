import { test } from 'node:test';
import assert from 'node:assert/strict';
import { level, levels } from '../src/level.ts';
import { bonusBounds, BONUS_SPEED, POWER_DURATION_MS } from '../src/bonuses.ts';

test('extended level has more monsters per unit of distance than the original', () => {
  assert.ok(level.width > 3600);
  assert.ok(level.monsters.length / level.width > 4 / 3600);
  assert.ok(level.finishX < level.width);
});

test('patrols, checkpoints and bonus bricks remain above safe ground', () => {
  for (const monster of level.monsters) {
    const bounds = bonusBounds(monster.x, level.platforms);
    assert.ok(monster.left >= bounds.left - 10);
    assert.ok(monster.right <= bounds.right + 10);
  }
  for (const x of level.checkpoints) assert.ok(bonusBounds(x, level.platforms));
  for (const brick of level.bricks) {
    const bounds = bonusBounds(brick.x, level.platforms);
    assert.ok(bounds.left < brick.x && bounds.right > brick.x);
  }
});

test('power stars are slow to chase and the power is temporary', () => {
  assert.ok(BONUS_SPEED > 0 && BONUS_SPEED < 245 / 3);
  assert.equal(POWER_DURATION_MS, 8000);
});

test('three levels grow by exactly five percent with increasing monster density', () => {
  assert.deepEqual(levels.map(map => map.width), [5600, 5880, 6174]);
  assert.deepEqual(levels.map(map => map.monsters.length), [8, 10, 12]);
  for (let i = 1; i < levels.length; i++) {
    assert.equal(levels[i].width, Math.round(levels[i - 1].width * 1.05));
    assert.ok(levels[i].monsters.length / levels[i].width > levels[i - 1].monsters.length / levels[i - 1].width);
  }
});

test('each new level introduces one monster kind and one brick bonus, retaining previous kinds', () => {
  let monsters = new Set<string>();
  let bonuses = new Set<string>();
  for (const [i, map] of levels.entries()) {
    const currentMonsters = new Set(map.monsters.map(monster => monster.kind));
    const currentBonuses = new Set(map.bricks.map(brick => brick.bonus));
    assert.equal([...currentMonsters].filter(kind => !monsters.has(kind)).length, 1);
    assert.equal([...currentBonuses].filter(kind => !bonuses.has(kind)).length, i === 0 ? 2 : 1);
    for (const kind of monsters) assert.ok(currentMonsters.has(kind));
    for (const kind of bonuses) assert.ok(currentBonuses.has(kind));
    monsters = currentMonsters; bonuses = currentBonuses;
  }
  assert.equal(new Set(levels.map(map => map.theme.ambience)).size, 3);
});

test('all levels keep patrols, bonuses and checkpoints safely above terrain', () => {
  for (const map of levels) {
    assert.ok(map.finishX < map.width);
    for (const monster of map.monsters) {
      const bounds = bonusBounds(monster.x, map.platforms);
      assert.ok(monster.left >= bounds.left - 10);
      assert.ok(monster.right <= bounds.right + 10);
    }
    for (const brick of map.bricks) {
      const bounds = bonusBounds(brick.x, map.platforms);
      assert.ok(brick.x > bounds.left && brick.x < bounds.right);
      for (const [x, y, width] of map.platforms) {
        const overlaps = brick.x + 24 > x && brick.x - 24 < x + width && brick.y + 24 > y && brick.y - 24 < y + 28;
        assert.equal(overlaps, false, `${map.name}: brick at ${brick.x},${brick.y} overlaps a platform`);
      }
    }
    for (const checkpoint of map.checkpoints) assert.ok(bonusBounds(checkpoint + 20, map.platforms));
    for (const [x, y, width] of map.platforms) {
      assert.ok(x >= 0 && x + width <= map.width + 1);
      assert.ok(y <= 480);
    }
  }
});
