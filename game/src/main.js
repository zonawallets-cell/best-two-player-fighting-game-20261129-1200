// main.js: the game loop and the wiring — canvas sizing, menu state, pause, rematch,
// sound triggers, the attract bout behind the title, and the ?shot= scenes that stage
// the screenshots. The engine does the fighting; this file does the running of it.

import { Engine } from './engine.js';
import { Input, KEYS_P1, KEYS_P2 } from './input.js';
import { SoundBank } from './audio.js';
import { drawFrame, titleButtons, pauseButtons, endButtons } from './render.js';
import { stageShot } from './shots.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW.width * dpr;
  canvas.height = VIEW.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 20261129);

const engine = new Engine(seed);
const input = new Input();
const sound = new SoundBank();

// Debug/test handle: playtests read window.GAME.snapshot(), never the DOM.
window.GAME = {
  engine,
  snapshot: () => engine.snapshot(),
  startMatch: () => engine.startMatch(),
};

let mode = 'title'; // title | howto | play | paused
let frame = 0;
let lastStatus = '';

function setStatus(text) {
  if (text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

function playEvents() {
  for (const ev of engine.events) {
    if (ev.type === 'hit') sound.hitLight();
    else if (ev.type === 'heavy') sound.hitHeavy();
    else if (ev.type === 'block') sound.block();
    else if (ev.type === 'jump') sound.jump();
    else if (ev.type === 'swing') sound.swing();
    else if (ev.type === 'special') sound.special();
    else if (ev.type === 'ko') sound.ko();
    else if (ev.type === 'bell') sound.bell();
    else if (ev.type === 'roundWin') sound.roundWin();
  }
}

function startFight() {
  sound.ensure();
  sound.uiClick();
  engine.startMatch();
  mode = 'play';
}

function backToTitle() {
  sound.uiClick();
  engine.resetBout();
  mode = 'title';
}

function toggleSound() {
  sound.ensure();
  sound.musicOn = !sound.musicOn;
  sound.uiClick();
}

// Menu keys, handled once per press through input.wasPressed in the loop.
function handleMenuKeys() {
  if (input.wasPressed('Enter') || input.wasPressed('NumpadEnter')) {
    if (mode === 'title') startFight();
    else if (mode === 'howto') { sound.uiClick(); mode = 'title'; }
    else if (engine.phase === 'matchEnd') { sound.uiClick(); engine.startMatch(); mode = 'play'; }
  }
  if (input.wasPressed('Escape') || input.wasPressed('KeyP')) {
    if (mode === 'howto') { sound.uiClick(); mode = 'title'; }
    else if (mode === 'paused') { sound.uiClick(); mode = 'play'; }
    else if (mode === 'play' && engine.phase !== 'matchEnd') { sound.uiClick(); mode = 'paused'; }
    else if (engine.phase === 'matchEnd') backToTitle();
  }
  if (input.wasPressed('KeyM')) toggleSound();
}

function handleClicks() {
  const ui = { mode, soundOn: sound.musicOn, mouse: input.mouse };
  if (mode === 'title') {
    const b = titleButtons();
    if (input.clickIn(b.fight)) startFight();
    else if (input.clickIn(b.howto)) { sound.ensure(); sound.uiClick(); mode = 'howto'; }
    else if (input.clickIn(b.sound)) toggleSound();
    else input.consumeClick();
  } else if (mode === 'howto') {
    if (input.clickIn({ x: 490, y: 600, w: 300, h: 56 })) { sound.uiClick(); mode = 'title'; }
    else input.consumeClick();
  } else if (mode === 'paused') {
    const b = pauseButtons();
    if (input.clickIn(b.resume)) { sound.uiClick(); mode = 'play'; }
    else if (input.clickIn(b.restart)) { sound.uiClick(); engine.startMatch(); mode = 'play'; }
    else if (input.clickIn(b.title)) backToTitle();
    else input.consumeClick();
  } else if (engine.phase === 'matchEnd') {
    const b = endButtons();
    if (input.clickIn(b.rematch)) { sound.uiClick(); engine.startMatch(); mode = 'play'; }
    else if (input.clickIn(b.title)) backToTitle();
    else input.consumeClick();
  } else {
    input.consumeClick();
  }
  return ui;
}

function describeState() {
  const s = engine.snapshot();
  if (mode === 'title') return 'Title screen. Ember and Iron, clash at the Ember Forge. Press Enter to fight.';
  if (mode === 'howto') return 'How to play. Player 1 uses A D W S and F G H. Player 2 uses arrows and K L semicolon.';
  if (mode === 'paused') return 'Paused.';
  if (s.phase === 'matchEnd') return `${engine.fighters[s.winner].def.name} wins the match. Press Enter for a rematch.`;
  if (s.phase === 'roundEnd') return `Round ${s.round} over. ${engine.announce.text}`;
  return `Round ${s.round}. ${s.p1.name} ${s.p1.hp} health, ${s.p2.name} ${s.p2.hp} health, ${s.timerSeconds} seconds left.`;
}

// ---- Screenshot staging: one deterministic frame, then stop. ----
if (shotName) {
  const staged = stageShot(shotName, engine);
  mode = staged.mode;
  const ui = { mode, soundOn: true, mouse: { x: -1, y: -1 } };
  drawFrame(ctx, engine, ui, 0);
  setStatus(describeState());
  window.__shotReady = true;
} else {
  engine.resetBout();
  let last = performance.now();
  let acc = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(100, now - last);
    last = now;
    acc += dt;
    while (acc >= 1000 / 60) {
      acc -= 1000 / 60;
      frame += 1;
      handleMenuKeys();
      const ui = handleClicks();
      if (mode === 'title') {
        // Attract bout: the AI fights itself behind the title screen.
        engine.step(engine.aiInput(0), engine.aiInput(1));
        if (engine.phase === 'roundEnd' && engine.phaseT > 90) engine.resetBout();
        if (engine.timerFrames < 60) engine.timerFrames = 99999;
      } else if (mode === 'play') {
        if (engine.phase === 'fight' || engine.phase === 'intro' || engine.phase === 'roundEnd' || engine.phase === 'matchEnd') {
          engine.step(input.readPlayer(KEYS_P1), input.readPlayer(KEYS_P2));
        }
        if (engine.phase === 'matchEnd') engine.phaseT += 1;
      }
      playEvents();
      sound.updateMusic();
      input.endFrame();
    }
    const ui = { mode, soundOn: sound.musicOn, mouse: input.mouse };
    drawFrame(ctx, engine, ui, frame);
    setStatus(describeState());
  }
  requestAnimationFrame(loop);
}
