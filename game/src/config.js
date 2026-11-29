// EMBER & IRON — Clash at the Ember Forge.
// config.js: every number the fight runs on — stage size, fighter definitions,
// move data (reach, damage, recovery) and round rules. One clear job: the data.

export const VIEW = { width: 1280, height: 720 };
export const ARENA = { floorY: 606, leftWall: 70, rightWall: 1210 };
export const ROUND = { seconds: 60, winsNeeded: 2, introFrames: 150, roundEndFrames: 150, matchEndFrames: 240 };
export const STEP = 1 / 60;

/** A move's frame data: startup / active / recovery frames, reach, damage, knockback, hitstun. */
export const MOVES = {
  light: { startup: 6, active: 4, recovery: 9, reach: 82, damage: 6, knockback: 3.5, hitstun: 11, meter: 8 },
  heavy: { startup: 13, active: 5, recovery: 18, reach: 108, damage: 13, knockback: 9, hitstun: 17, meter: 14 },
  airLight: { startup: 5, active: 5, recovery: 8, reach: 80, damage: 6, knockback: 3, hitstun: 11, meter: 8 },
  special: { startup: 16, active: 3, recovery: 22, reach: 0, damage: 11, knockback: 7, hitstun: 15, meterCost: 50, cooldownFrames: 360 },
};

export const FIGHTERS = [
  {
    id: 0,
    name: 'RUE EMBER',
    title: 'the Ember Calligrapher',
    bio: 'A travelling ink-painter who learned to set her brushstrokes alight. Quick feet, long brush, hotter temper.',
    palette: {
      main: '#e23b2e', dark: '#7d150c', light: '#ff8a4d', ember: '#ffb347',
      skin: '#f2c79b', hair: '#2a1210', cloth: '#3a1a16', trim: '#ffd166', glow: '#ff5a1f',
    },
    height: 196, width: 58, walkSpeed: 3.4, jumpSpeed: 14.5, weight: 1.0,
    specialName: 'Ember Scroll — Fireball',
    specialKind: 'fireball',
    specialColor: '#ff7a2f',
  },
  {
    id: 1,
    name: 'BRAM IRONHIDE',
    title: 'the Scrapyard Brawler',
    bio: 'Built his armour from the forge’s scrap pile, one rivet at a time. Slow, heavy, and impossible to move.',
    palette: {
      main: '#2fa8a0', dark: '#14524d', light: '#7dd8d0', ember: '#c98a2e',
      skin: '#d9a06b', hair: '#1c1c22', cloth: '#2e3440', trim: '#e8b34b', glow: '#37c8bd',
    },
    height: 216, width: 72, walkSpeed: 2.6, jumpSpeed: 13.0, weight: 1.35,
    specialName: 'Scrap Slam — Shockwave',
    specialKind: 'shockwave',
    specialColor: '#37c8bd',
  },
];

/** Small seeded RNG so staged screenshots reproduce exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
