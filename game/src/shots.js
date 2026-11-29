// shots.js: the 4 screenshots, staged by playing the real engine forward with scripted
// inputs — so every frame is a genuine render of the game's own code, not a mockup.
// title: an AI-vs-AI attract bout behind the title screen.
// fight: both fighters close in, Rue's light brush-stroke lands — spark + damage number.
// ko: Rue's heavy finishes Bram in round 2 — K.O.! banner, Bram down, Rue's win pose.
// clash: both specials meet mid-screen — fireball vs shockwave, CLASH!

import { MOVES } from './config.js';

function emptyInput() {
  return { left: false, right: false, jump: false, crouch: false, light: false, heavy: false, special: false };
}
function toward(engine, idx) {
  const inp = emptyInput();
  const f = engine.fighters[idx];
  const foe = engine.fighters[1 - idx];
  if (foe.x > f.x) inp.right = true; else inp.left = true;
  return inp;
}

/** Step the engine until `done(engine)` is true or `maxFrames` pass. */
function runUntil(engine, script, done, maxFrames = 3600) {
  for (let i = 0; i < maxFrames; i += 1) {
    const [i0, i1] = script(engine, i);
    engine.step(i0, i1);
    if (done(engine)) return true;
  }
  return false;
}

/**
 * Stage the named scene on `engine` and return the UI mode main.js should draw.
 * The engine is left frozen on the exact frame to photograph.
 */
export function stageShot(name, engine) {
  if (name === 'title') {
    engine.resetBout();
    runUntil(engine, (e) => [e.aiInput(0), e.aiInput(1)], () => engine.frame > 300, 400);
    // Pose the pair flanking the VS panel, fresh and undamaged, for the cover.
    const [f0, f1] = engine.fighters;
    f0.x = 330; f0.facing = 1; f0.hp = 100; f0.meter = 0; f0.wins = 0;
    f0.state = 'idle'; f0.stateT = 0; f0.vx = 0; f0.attack = null;
    f1.x = 950; f1.facing = -1; f1.hp = 100; f1.meter = 0; f1.wins = 0;
    f1.state = 'idle'; f1.stateT = 0; f1.vx = 0; f1.attack = null;
    engine.floats = [];
    engine.frozen = true;
    return { mode: 'title' };
  }

  if (name === 'ko') {
    engine.startMatch();
    engine.round = 2;
    engine.fighters[0].wins = 1;
    engine.fighters[1].hp = 8;
    let struck = false;
    runUntil(engine, (e) => {
      if (e.phase !== 'fight') return [emptyInput(), emptyInput()];
      const dist = Math.abs(e.fighters[1].x - e.fighters[0].x);
      if (!struck && dist < MOVES.heavy.reach + 10) {
        struck = true;
        const i0 = emptyInput(); i0.heavy = true;
        return [i0, emptyInput()];
      }
      return [toward(e, 0), toward(e, 1)];
    }, (e) => e.phase === 'roundEnd', 3600);
    // Let the KO settle: winner's pose, loser flat, banner up.
    for (let i = 0; i < 14; i += 1) engine.step(emptyInput(), emptyInput());
    engine.frozen = true;
    return { mode: 'play' };
  }

  if (name === 'clash') {
    engine.startMatch();
    let fired = false;
    runUntil(engine, (e) => {
      if (e.phase !== 'fight') return [emptyInput(), emptyInput()];
      const dist = Math.abs(e.fighters[1].x - e.fighters[0].x);
      if (!fired && dist < 430) {
        fired = true;
        const i0 = emptyInput(); i0.special = true;
        const i1 = emptyInput(); i1.special = true;
        // Meter is full enough by default for the staged shot.
        e.fighters[0].meter = 100; e.fighters[1].meter = 100;
        return [i0, i1];
      }
      return [toward(e, 0), toward(e, 1)];
    }, (e) => fired && e.projectiles.length === 0 && e.floats.some((f) => f.text === 'CLASH!'), 3600);
    for (let i = 0; i < 3; i += 1) engine.step(emptyInput(), emptyInput());
    engine.frozen = true;
    return { mode: 'play' };
  }

  // Default: 'fight' — a light attack landing.
  engine.startMatch();
  let struck = false;
  runUntil(engine, (e) => {
    if (e.phase !== 'fight') return [emptyInput(), emptyInput()];
    const dist = Math.abs(e.fighters[1].x - e.fighters[0].x);
    if (!struck && dist < MOVES.light.reach + 8) {
      struck = true;
      const i0 = emptyInput(); i0.light = true;
      return [i0, emptyInput()];
    }
    return [toward(e, 0), toward(e, 1)];
  }, (e) => e.fighters[1].hp < 100, 3600);
  // Two frames into hitstop: spark burst and damage number at their brightest.
  for (let i = 0; i < 2; i += 1) engine.step(emptyInput(), emptyInput());
  engine.frozen = true;
  return { mode: 'play' };
}
