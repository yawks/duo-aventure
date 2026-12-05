import type { BonusKind } from './bonuses.ts';

export type MonsterKind = 'blob' | 'hopper' | 'moth';
export type MonsterDefinition = { x: number; left: number; right: number; kind: MonsterKind };
export type LevelTheme = {
  ambience: 'day' | 'sunset' | 'night';
  sky: number; farHill: number; nearHill: number; cloud: number;
  soil: number; grass: number; grassLight: number; flower: number; sign: string;
};
export type LevelDefinition = {
  name: string; intro: string; theme: LevelTheme; width: number; finishX: number;
  checkpoints: number[]; platforms: number[][]; stars: number[][];
  monsters: MonsterDefinition[]; bricks: { x: number; y: number; bonus: BonusKind }[];
};

// Coordinates in pixels. The world's floor is at y=480.
// Each platform is [left, top, width]. This first map needs no external assets.
export const level: LevelDefinition = {
  name: 'Le jardin des étoiles',
  intro: 'Casse les briques ★ et attrape l’étoile magique !',
  theme: {
    ambience: 'day', sky: 0xa5e5ee, farHill: 0x87cfc7, nearHill: 0xa2d8ab,
    cloud: 0xffffff, soil: 0xcb9264, grass: 0x7dc96a, grassLight: 0x9fe17a,
    flower: 0xf3b5d8, sign: '#765839',
  },
  width: 5600,
  finishX: 5440,
  checkpoints: [1900, 3920],
  platforms: [
    [0, 480, 900], [1000, 480, 1050], [2160, 480, 1360],
    [3640, 480, 950], [4700, 480, 900],
    [360, 370, 150], [620, 310, 160], [1160, 375, 180],
    [1460, 305, 170], [1740, 380, 160], [2330, 370, 180],
    [2610, 300, 160], [2890, 370, 170],
    [3200, 310, 170], [3730, 380, 160], [3990, 310, 170],
    [4300, 370, 180], [4810, 380, 180], [5070, 310, 180], [5290, 380, 160],
  ],
  stars: [
    [250, 425], [400, 325], [465, 325], [665, 265], [735, 265],
    [1080, 425], [1200, 330], [1290, 330], [1510, 260], [1580, 260],
    [1800, 335], [2240, 425], [2380, 325], [2460, 325],
    [2650, 255], [2730, 255], [2940, 325], [3020, 325], [3250, 425],
    [3240, 265], [3320, 265], [3700, 425], [3770, 335], [3840, 335],
    [4030, 265], [4110, 265], [4250, 425], [4340, 325], [4430, 325],
    [4760, 425], [4850, 335], [4930, 335], [5110, 265], [5190, 265],
    [5330, 335], [5400, 335],
  ],
  monsters: [
    { x: 700, left: 540, right: 840, kind: 'blob' },
    { x: 1370, left: 1080, right: 1650, kind: 'blob' },
    { x: 2450, left: 2250, right: 2800, kind: 'blob' },
    { x: 3150, left: 3080, right: 3350, kind: 'blob' },
    { x: 3800, left: 3690, right: 3900, kind: 'blob' },
    { x: 4300, left: 4080, right: 4520, kind: 'blob' },
    { x: 4870, left: 4760, right: 5020, kind: 'blob' },
    { x: 5240, left: 5130, right: 5370, kind: 'blob' },
  ],
  bricks: [
    { x: 290, y: 365, bonus: 'power' }, { x: 820, y: 365, bonus: 'stars' },
    { x: 1260, y: 280, bonus: 'power' }, { x: 1850, y: 345, bonus: 'power' },
    { x: 2400, y: 275, bonus: 'stars' }, { x: 3090, y: 350, bonus: 'power' },
    { x: 3850, y: 285, bonus: 'power' }, { x: 4390, y: 280, bonus: 'stars' },
    { x: 4900, y: 285, bonus: 'power' }, { x: 5310, y: 285, bonus: 'power' },
  ],
};

function stretch(source: LevelDefinition): LevelDefinition {
  const scale = (x: number) => Math.round(x * 1.05);
  return {
    ...source, width: scale(source.width), finishX: scale(source.finishX),
    checkpoints: source.checkpoints.map(scale),
    platforms: source.platforms.map(([x, y, width]) => [scale(x), y, scale(width)]),
    stars: source.stars.map(([x, y]) => [scale(x), y]),
    bricks: source.bricks.map(brick => ({ ...brick, x: scale(brick.x) })),
    monsters: source.monsters.map(monster => ({ ...monster, x: scale(monster.x), left: scale(monster.left), right: scale(monster.right) })),
    theme: { ...source.theme },
  };
}

const sunset = stretch(level);
sunset.name = 'Les collines du crépuscule';
sunset.intro = 'Les Croâ-sauteurs arrivent ! Attrape une bulle bleue : elle protège de 3 contacts.';
sunset.theme = {
  ambience: 'sunset', sky: 0xf5c1af, farHill: 0xa58eb8, nearHill: 0xcaa7aa,
  cloud: 0xffe7d0, soil: 0xa77b6c, grass: 0xdfb66f, grassLight: 0xffd99b,
  flower: 0xffdf8d, sign: '#6b4665',
};
sunset.monsters = sunset.monsters.map((monster, i) => ({ ...monster, kind: [0, 3, 6].includes(i) ? 'hopper' : monster.kind }));
sunset.monsters.push(
  { x: 1700, left: 1580, right: 1840, kind: 'hopper' },
  { x: 4700, left: 4600, right: 4780, kind: 'blob' },
);
sunset.bricks.push({ x: 440, y: 275, bonus: 'shield' }, { x: 3600, y: 355, bonus: 'shield' });
sunset.stars.push([5600, 425], [5680, 425]);

const forest = stretch(sunset);
forest.name = 'La forêt des lucioles';
forest.intro = 'Des Papilunes volent entre les arbres ! L’aimant vert attire les étoiles pendant 12 secondes.';
forest.theme = {
  ambience: 'night', sky: 0x1e304c, farHill: 0x30465f, nearHill: 0x426b70,
  cloud: 0x607a99, soil: 0x685974, grass: 0x71b6a3, grassLight: 0xa9e6c6,
  flower: 0xb9edaa, sign: '#d8ecd9',
};
forest.monsters = forest.monsters.map((monster, i) => ({ ...monster, kind: [1, 5].includes(i) ? 'moth' : monster.kind }));
forest.monsters.push(
  { x: 800, left: 650, right: 930, kind: 'moth' },
  { x: 5450, left: 5300, right: 5600, kind: 'moth' },
);
forest.bricks.push({ x: 600, y: 350, bonus: 'magnet' }, { x: 4650, y: 350, bonus: 'magnet' });
forest.stars.push([5700, 425], [5760, 425], [5820, 425]);

export const levels: LevelDefinition[] = [level, sunset, forest];
