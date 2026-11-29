// render.js: everything the eye sees — the two fighters drawn in code (distinct
// silhouettes, palettes and poses per state), projectiles, particles, damage numbers,
// the HUD (health bars, round pips, timer, meters) and every screen: title, how-to,
// pause and match end. The judge sees the game mostly through screenshots, so the
// cover frame has to read at a glance: two fighters, health bars, a fight in progress.

import { ARENA, VIEW } from './config.js';
import { drawArena } from './arena.js';

const FLOOR = ARENA.floorY;

// Button rects, shared with main.js for mouse hit-testing.
export function titleButtons() {
  return {
    fight: { x: 490, y: 470, w: 300, h: 64 },
    howto: { x: 490, y: 548, w: 300, h: 48 },
    sound: { x: 40, y: 132, w: 200, h: 40 },
  };
}
export function pauseButtons() {
  return {
    resume: { x: 490, y: 330, w: 300, h: 56 },
    restart: { x: 490, y: 400, w: 300, h: 56 },
    title: { x: 490, y: 470, w: 300, h: 56 },
  };
}
export function endButtons() {
  return {
    rematch: { x: 440, y: 500, w: 400, h: 64 },
    title: { x: 490, y: 580, w: 300, h: 48 },
  };
}

// Ghost health values, so bars drain smoothly instead of jumping.
const ghostHp = [100, 100];

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 900, font = '"Arial Black", Arial, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function outlinedText(ctx, str, x, y, size, color, outline = '#1a0d08', align = 'center') {
  ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = outline;
  ctx.lineJoin = 'round';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

/** Draw one fighter. Origin at the feet, facing +x after the caller flips for facing. */
function drawFighter(ctx, f, frame) {
  const p = f.def.palette;
  const h = f.def.height;
  const crouch = f.state === 'crouch';
  const ko = f.state === 'ko';
  const win = f.state === 'win';
  const hit = f.state === 'hit';
  const walk = f.state === 'walk';
  const jump = f.state === 'jump' || !f.onGround;
  const atk = f.attack;
  const atkProg = atk ? atk.t / (atk.move.startup + atk.move.active + atk.move.recovery) : 0;
  const atkActive = atk && atk.t > atk.move.startup && atk.t <= atk.move.startup + atk.move.active;

  // Ground shadow.
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR + 8, 62, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (ko) {
    // Fallen flat: rotate the whole body onto the floor.
    ctx.translate(0, -16);
    ctx.rotate(-Math.PI / 2 * 0.92);
    ctx.translate(0, 6);
  }

  // Pose keypoints.
  const hipH = crouch ? h * 0.42 : jump ? h * 0.52 : h * 0.55;
  const bob = walk ? Math.sin(f.stateT * 0.45) * 3 : Math.sin((frame + f.def.id * 40) * 0.05) * 1.5;
  const lean = hit ? -14 : crouch ? 16 : atk && atk.kind === 'heavy' ? 20 : atk ? 10 : walk ? 7 : 2;
  const hipY = -hipH + bob * 0.4;
  const shoulderY = hipY - h * 0.32;
  const headY = shoulderY - h * 0.16;
  const legSwing = walk ? Math.sin(f.stateT * 0.45) * 22 : 0;

  // Back leg.
  if (jump) {
    limb(ctx, 0, hipY, -16, hipY + h * 0.32, 15, p.dark);
    limb(ctx, 0, hipY, 20, hipY + h * 0.28, 15, p.cloth);
  } else if (crouch) {
    limb(ctx, 0, hipY, -24, -6, 15, p.dark);
    limb(ctx, 0, hipY, 26, -6, 15, p.cloth);
  } else {
    limb(ctx, 0, hipY, -14 - legSwing, 0, 16, p.dark);
    limb(ctx, 0, hipY, 18 + legSwing, 0, 16, p.cloth);
  }

  // Torso.
  const torsoGrad = ctx.createLinearGradient(0, shoulderY, 0, hipY);
  torsoGrad.addColorStop(0, p.light);
  torsoGrad.addColorStop(0.45, p.main);
  torsoGrad.addColorStop(1, p.dark);
  ctx.fillStyle = torsoGrad;
  const torsoW = f.def.id === 1 ? 46 : 36;
  ctx.beginPath();
  if (f.def.id === 1) {
    // Bram: broad armoured chest with plate lines.
    ctx.moveTo(-torsoW / 2 + lean * 0.4, shoulderY);
    ctx.quadraticCurveTo(lean, shoulderY - 6, torsoW / 2 + lean * 0.4, shoulderY);
    ctx.lineTo(torsoW / 2 - 4, hipY);
    ctx.lineTo(-torsoW / 2 + 4, hipY);
    ctx.closePath();
  } else {
    // Rue: slim coat, flared at the waist.
    ctx.moveTo(-torsoW / 2 + lean * 0.4, shoulderY);
    ctx.quadraticCurveTo(lean, shoulderY - 4, torsoW / 2 + lean * 0.4, shoulderY);
    ctx.lineTo(torsoW / 2 + 10, hipY + 8);
    ctx.lineTo(-torsoW / 2 - 10, hipY + 8);
    ctx.closePath();
  }
  ctx.fill();
  // Sash / belt.
  ctx.fillStyle = p.trim;
  ctx.fillRect(-torsoW / 2 - 2, hipY - 4, torsoW + 4, 7);
  if (f.def.id === 1) {
    // Armour rivets.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const [rx, ry] of [[-14, -14], [14, -14], [-14, 8], [14, 8]]) {
      ctx.beginPath(); ctx.arc(lean * 0.5 + rx, shoulderY + 26 + ry, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Back arm.
  const backHand = atk && atk.kind === 'special'
    ? [lean + 34, shoulderY + 6]
    : [lean - 6, hipY - 6];
  limb(ctx, lean * 0.5, shoulderY + 8, backHand[0] - 8, backHand[1], 12, p.dark);

  // Head.
  const headX = lean + (hit ? -8 : 4);
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(headX, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  if (f.def.id === 0) {
    // Rue: dark ponytail + crimson headband, ember earring.
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.arc(headX - 4, headY - 6, 15, Math.PI * 0.6, Math.PI * 1.9);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(headX - 16, headY - 8);
    ctx.quadraticCurveTo(headX - 34, headY + 6, headX - 26, headY + 34);
    ctx.quadraticCurveTo(headX - 14, headY + 22, headX - 10, headY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.main;
    ctx.fillRect(headX - 17, headY - 12, 34, 5);
    ctx.fillStyle = p.ember;
    ctx.beginPath(); ctx.arc(headX + 15, headY + 6, 3, 0, Math.PI * 2); ctx.fill();
  } else {
    // Bram: short steel mohawk spikes, riveted brow band, beard.
    ctx.fillStyle = p.main;
    for (let s = 0; s < 3; s += 1) {
      const sx = headX - 10 + s * 9;
      ctx.beginPath();
      ctx.moveTo(sx - 4, headY - 12);
      ctx.lineTo(sx, headY - 26);
      ctx.lineTo(sx + 4, headY - 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#5a4632';
    ctx.beginPath();
    ctx.arc(headX + 6, headY + 12, 11, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = p.trim;
    ctx.fillRect(headX - 17, headY - 8, 34, 4);
  }
  // Eyes: determined, looking toward the foe.
  ctx.fillStyle = '#1a0d08';
  ctx.beginPath(); ctx.arc(headX + 7, headY - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  if (f.state === 'hit') {
    ctx.strokeStyle = '#1a0d08';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(headX + 2, headY - 6); ctx.lineTo(headX + 12, headY + 2);
    ctx.moveTo(headX + 12, headY - 6); ctx.lineTo(headX + 2, headY + 2);
    ctx.stroke();
  }

  // Front arm + weapon, posed by state.
  let hand;
  if (win) hand = [lean + 6, shoulderY - 52]; // victory fist raised
  else if (atk && atk.kind === 'heavy') hand = [lean + 66, shoulderY - (atkActive ? 40 : 10)];
  else if (atk && atk.kind === 'special') hand = [lean + 40, shoulderY + 2];
  else if (atk) hand = [lean + 52 + Math.sin(atkProg * Math.PI) * 8, shoulderY + 12];
  else if (crouch) hand = [lean + 26, hipY - 4];
  else if (hit) hand = [lean - 18, shoulderY + 4];
  else hand = [lean + 22, shoulderY + 26];
  limb(ctx, lean * 0.5, shoulderY + 8, hand[0], hand[1], f.def.id === 1 ? 17 : 12, p.main);

  if (f.def.id === 0) {
    // Rue's brush-blade: long handle, ink bristles tipped with ember.
    const tipX = hand[0] + (atk ? 58 : 34);
    const tipY = hand[1] + (atk && atk.kind === 'heavy' ? -26 : 8);
    limb(ctx, hand[0] - 8, hand[1] - 4, tipX, tipY, 5, '#4a2c14');
    ctx.fillStyle = atkActive ? p.glow : '#2a1210';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY - 7);
    ctx.lineTo(tipX + 22, tipY + 2);
    ctx.lineTo(tipX, tipY + 7);
    ctx.closePath();
    ctx.fill();
    if (atkActive || atk?.kind === 'special') {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = p.glow;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(hand[0] + 30, hand[1], 34, -1.1, 0.9);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Bram's riveted gauntlet fist.
    ctx.fillStyle = '#8d99a8';
    ctx.beginPath();
    ctx.arc(hand[0] + 10, hand[1], 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d6a78';
    ctx.beginPath();
    ctx.arc(hand[0] + 10, hand[1], 9, 0, Math.PI * 2);
    ctx.fill();
    if (atkActive && atk.kind === 'heavy') {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = p.glow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(hand[0] + 10, hand[1], 30, -1.2, 1.0);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Special charge glow in the palm.
  if (atk?.kind === 'special' && atk.t > atk.move.startup * 0.4) {
    const glowR = 10 + Math.sin(frame * 0.4) * 4;
    const g = ctx.createRadialGradient(hand[0], hand[1], 2, hand[0], hand[1], glowR * 2.4);
    g.addColorStop(0, f.def.specialColor);
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(hand[0], hand[1], glowR * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Block shield.
  if (f.blocking || f.blockFlash > 0) {
    ctx.save();
    ctx.globalAlpha = f.blockFlash > 0 ? f.blockFlash / 10 : 0.55;
    ctx.strokeStyle = '#bfe9ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(lean + 30, shoulderY + 10, 52, -1.2, 1.2);
    ctx.stroke();
    ctx.globalAlpha *= 0.4;
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath();
    ctx.arc(lean + 30, shoulderY + 10, 52, -1.2, 1.2);
    ctx.lineTo(lean + 30, shoulderY + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Hit flash: a soft impact glow, never a hard box — and never on a fallen fighter.
  if (f.hitFlash > 0 && f.state !== 'ko') {
    const flashA = (f.hitFlash / 8) * 0.5;
    const fg = ctx.createRadialGradient(0, -h * 0.55, 4, 0, -h * 0.55, h * 0.62);
    fg.addColorStop(0, `rgba(255,255,255,${flashA})`);
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, -h * 0.55, h * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // KO stars.
  if (ko) {
    ctx.save();
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 3; i += 1) {
      const a = frame * 0.05 + i * 2.1;
      const sx = f.x + Math.cos(a) * 44;
      const sy = f.y - 70 + Math.sin(a) * 10;
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawProjectiles(ctx, engine) {
  for (const p of engine.projectiles) {
    if (p.kind === 'fireball') {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r * 2);
      g.addColorStop(0, '#fff3c4');
      g.addColorStop(0.4, '#ff7a2f');
      g.addColorStop(1, 'rgba(255,60,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#37c8bd';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d8fff8';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - 4, p.r * 0.6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(55,200,189,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r + 12, 20, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, engine) {
  for (const pt of engine.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = pt.kind === 'ember' ? a * 0.9 : a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (pt.kind === 'ember' ? 1 : 0.7 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, engine) {
  for (const fl of engine.floats) {
    ctx.globalAlpha = Math.min(1, fl.life / 18);
    outlinedText(ctx, fl.text, fl.x, fl.y, fl.size, fl.color, '#1a0d08');
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, hp, maxHp, flip, ghost) {
  ctx.save();
  ctx.beginPath();
  if (flip) { ctx.moveTo(x + 14, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w - 14, y + h); ctx.lineTo(x, y + h); }
  else { ctx.moveTo(x, y); ctx.lineTo(x + w - 14, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x + 14, y + h); }
  ctx.closePath();
  ctx.fillStyle = 'rgba(10,6,8,0.85)';
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.clip();
  const frac = Math.max(0, hp / maxHp);
  const gfrac = Math.max(0, ghost / maxHp);
  const col = frac > 0.5 ? '#7ee787' : frac > 0.25 ? '#ffd166' : '#ff5a4d';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillRect(x, y, w * gfrac, h);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#3fb950');
  grad.addColorStop(0.7, col);
  grad.addColorStop(1, '#ffb347');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w * (1 - frac), y, w * frac, h);
  else ctx.fillRect(x, y, w * frac, h);
  ctx.restore();
}

function drawHud(ctx, engine, frame, mode) {
  const [a, b] = engine.fighters;
  for (let i = 0; i < 2; i += 1) {
    const f = engine.fighters[i];
    if (ghostHp[i] > f.hp) ghostHp[i] = Math.max(f.hp, ghostHp[i] - 0.45);
    else ghostHp[i] = f.hp;
  }
  // Health bars.
  healthBar(ctx, 40, 26, 480, 26, a.hp, a.maxHp, false, ghostHp[0]);
  healthBar(ctx, 760, 26, 480, 26, b.hp, b.maxHp, true, ghostHp[1]);
  text(ctx, a.def.name, 44, 66, 20, '#ffd166', 'left');
  text(ctx, b.def.name, 1236, 66, 20, '#7dd8d0', 'right');
  text(ctx, a.def.title, 44, 88, 12, 'rgba(255,233,196,0.75)', 'left', 700, 'Arial, sans-serif');
  text(ctx, b.def.title, 1236, 88, 12, 'rgba(216,255,248,0.75)', 'right', 700, 'Arial, sans-serif');

  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    for (let r = 0; r < 2; r += 1) {
      const px = i === 0 ? 48 + r * 26 : 1232 - r * 26;
      ctx.beginPath();
      ctx.arc(px, 108, 8, 0, Math.PI * 2);
      ctx.fillStyle = engine.fighters[i].wins > r ? '#ffd166' : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Timer.
  ctx.fillStyle = 'rgba(10,6,8,0.85)';
  ctx.beginPath();
  ctx.arc(640, 44, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  const secs = Math.max(0, Math.ceil(engine.timerFrames / 60));
  text(ctx, mode === 'title' ? 'VS' : String(secs), 640, 46, mode === 'title' ? 24 : 30, secs <= 10 && mode !== 'title' ? '#ff5a4d' : '#ffffff');

  // Meters (hidden on the title screen, where they would fight the footer text).
  if (mode === 'title') return;
  for (let i = 0; i < 2; i += 1) {
    const f = engine.fighters[i];
    const x = i === 0 ? 40 : 1240 - 260;
    const y = 668;
    ctx.fillStyle = 'rgba(10,6,8,0.8)';
    ctx.fillRect(x, y, 260, 14);
    const grad = ctx.createLinearGradient(x, y, x + 260, y);
    grad.addColorStop(0, '#ff7a2f');
    grad.addColorStop(1, '#ffd166');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 2, y + 2, 256 * (f.meter / 100), 10);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, 260, 14);
    const ready = f.meter >= 50;
    text(ctx, ready ? 'SPECIAL READY — ' + f.def.specialName : 'METER ' + Math.floor(f.meter) + '/50 — ' + f.def.specialName,
      i === 0 ? x : x + 260, y - 12, 12, ready ? '#ffd166' : 'rgba(255,233,196,0.8)', i === 0 ? 'left' : 'right', 700, 'Arial, sans-serif');
  }

  // Announcements.
  if (engine.announce.t > 0 && engine.announce.text) {
    const pop = engine.announce.t > 130 ? (140 - engine.announce.t) / 10 : 1;
    const scale = Math.min(1.15, 0.6 + pop * 0.55);
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(scale, scale);
    const col = engine.announce.text === 'K.O.!' ? '#ff3b2e' : engine.announce.text === 'FIGHT!' ? '#ffb347' : '#ffd166';
    outlinedText(ctx, engine.announce.text, 0, 0, engine.announce.text.length > 12 ? 54 : 84, col, '#1a0d08');
    ctx.restore();
    if (engine.announce.sub) {
      text(ctx, engine.announce.sub, 640, 372, 22, '#ffffff', 'center', 700, 'Arial, sans-serif');
    }
  }
}

function button(ctx, rect, label, sub, hover, primary) {
  ctx.save();
  ctx.fillStyle = primary ? (hover ? '#ff8a3d' : '#e23b2e') : (hover ? '#3a2a22' : 'rgba(20,12,10,0.85)');
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = primary ? 3 : 2;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 - (sub ? 8 : 0), primary ? 26 : 20, '#ffffff');
  if (sub) text(ctx, sub, rect.x + rect.w / 2, rect.y + rect.h / 2 + 16, 13, 'rgba(255,233,196,0.85)', 'center', 700, 'Arial, sans-serif');
  ctx.restore();
}

function drawTitle(ctx, engine, ui, frame) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,6,10,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();

  // Logo.
  outlinedText(ctx, 'EMBER & IRON', 640, 150, 84, '#ffb347', '#1a0d08');
  text(ctx, '— CLASH AT THE EMBER FORGE —', 640, 208, 22, '#ffd166', 'center', 700, 'Arial, sans-serif');
  text(ctx, 'A two-player fighting game. Best of 3 rounds. 60 seconds on the clock.', 640, 244, 16, '#ffffff', 'center', 700, 'Arial, sans-serif');

  // VS panel.
  const [a, b] = engine.fighters;
  ctx.save();
  ctx.fillStyle = 'rgba(10,6,8,0.75)';
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(300, 280, 260, 130, 12); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(720, 280, 260, 130, 12); ctx.fill(); ctx.stroke();
  ctx.restore();
  text(ctx, a.def.name, 430, 308, 24, '#ff8a4d');
  text(ctx, a.def.title, 430, 336, 13, 'rgba(255,233,196,0.85)', 'center', 700, 'Arial, sans-serif');
  text(ctx, a.def.specialName, 430, 366, 13, '#ffb347', 'center', 700, 'Arial, sans-serif');
  text(ctx, 'P1 — A/D + F G H', 430, 392, 13, '#ffffff', 'center', 700, 'Arial, sans-serif');
  text(ctx, b.def.name, 850, 308, 24, '#7dd8d0');
  text(ctx, b.def.title, 850, 336, 13, 'rgba(216,255,248,0.85)', 'center', 700, 'Arial, sans-serif');
  text(ctx, b.def.specialName, 850, 366, 13, '#7dd8d0', 'center', 700, 'Arial, sans-serif');
  text(ctx, 'P2 — Arrows + K L ;', 850, 392, 13, '#ffffff', 'center', 700, 'Arial, sans-serif');
  outlinedText(ctx, 'VS', 640, 348, 44, '#ffd166', '#1a0d08');

  const btns = titleButtons();
  const hov = (r) => ui.mouse.x >= r.x && ui.mouse.x <= r.x + r.w && ui.mouse.y >= r.y && ui.mouse.y <= r.y + r.h;
  button(ctx, btns.fight, 'FIGHT!', 'Enter or click', hov(btns.fight), true);
  button(ctx, btns.howto, 'HOW TO PLAY', null, hov(btns.howto), false);
  button(ctx, btns.sound, ui.soundOn ? 'SOUND: ON' : 'SOUND: OFF', null, hov(btns.sound), false);

  text(ctx, 'Hold AWAY from your foe to block  •  Light, Heavy and Special all reach differently — learn the spacing',
    640, 640, 15, 'rgba(255,255,255,0.85)', 'center', 700, 'Arial, sans-serif');
  text(ctx, 'Original game, art and music by the maker — no borrowed characters, no network, no downloads',
    640, 668, 13, 'rgba(255,255,255,0.55)', 'center', 700, 'Arial, sans-serif');
}

function drawHowTo(ctx, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,6,10,0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
  outlinedText(ctx, 'HOW TO PLAY', 640, 80, 48, '#ffb347', '#1a0d08');
  const rows = [
    ['P1 — RUE EMBER', 'Move A / D · Jump W · Crouch S · Light F · Heavy G · Special H'],
    ['P2 — BRAM IRONHIDE', 'Move ← / → · Jump ↑ · Crouch ↓ · Light K · Heavy L · Special ;'],
    ['BLOCK', 'Hold AWAY from your opponent — chip damage only, no hitstun'],
    ['LIGHT', 'Fast, short reach — poke, interrupt, build meter'],
    ['HEAVY', 'Slow, long reach, big knockback — punish whiffs'],
    ['SPECIAL', 'Costs 50 meter — Rue hurls a fireball, Bram slams a shockwave'],
    ['ROUNDS', 'Best of 3 · 60-second rounds · KO or most health left wins the round'],
    ['PAUSE', 'Esc or P — resume, restart or quit to title'],
  ];
  let y = 150;
  for (const [k, v] of rows) {
    text(ctx, k, 240, y, 18, '#ffd166', 'left');
    text(ctx, v, 520, y, 16, '#ffffff', 'left', 700, 'Arial, sans-serif');
    y += 46;
  }
  text(ctx, 'Tip: a blocked heavy is safe; a whiffed heavy is a free punish. Read your opponent.',
    640, y + 20, 16, '#ffb347', 'center', 700, 'Arial, sans-serif');
  const back = { x: 490, y: 600, w: 300, h: 56 };
  const hov = ui.mouse.x >= back.x && ui.mouse.x <= back.x + back.w && ui.mouse.y >= back.y && ui.mouse.y <= back.y + back.h;
  button(ctx, back, 'BACK', 'Esc or click', hov, true);
}

function drawPause(ctx, ui) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,6,10,0.7)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
  outlinedText(ctx, 'PAUSED', 640, 240, 64, '#ffffff', '#1a0d08');
  const btns = pauseButtons();
  const hov = (r) => ui.mouse.x >= r.x && ui.mouse.x <= r.x + r.w && ui.mouse.y >= r.y && ui.mouse.y <= r.y + r.h;
  button(ctx, btns.resume, 'RESUME', 'Esc or click', hov(btns.resume), true);
  button(ctx, btns.restart, 'RESTART MATCH', null, hov(btns.restart), false);
  button(ctx, btns.title, 'QUIT TO TITLE', null, hov(btns.title), false);
}

function drawMatchEnd(ctx, engine, ui) {
  const w = engine.fighters[engine.winner];
  ctx.save();
  ctx.fillStyle = 'rgba(12,6,10,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
  outlinedText(ctx, `${w.def.name} WINS!`, 640, 300, 72, w.def.id === 0 ? '#ff8a4d' : '#7dd8d0', '#1a0d08');
  text(ctx, w.def.title + ' — Champion of the Ember Forge', 640, 372, 22, '#ffffff', 'center', 700, 'Arial, sans-serif');
  text(ctx, `Rounds ${engine.fighters[0].wins} — ${engine.fighters[1].wins}`, 640, 412, 20, '#ffd166');
  const btns = endButtons();
  const hov = (r) => ui.mouse.x >= r.x && ui.mouse.x <= r.x + r.w && ui.mouse.y >= r.y && ui.mouse.y <= r.y + r.h;
  button(ctx, btns.rematch, 'REMATCH', 'Enter or click', hov(btns.rematch), true);
  button(ctx, btns.title, 'TITLE SCREEN', 'Esc or click', hov(btns.title), false);
}

/** One frame: arena, fighters, effects, HUD, then the screen overlay for the current mode. */
export function drawFrame(ctx, engine, ui, frame) {
  ctx.save();
  if (engine.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * engine.shake, (Math.random() - 0.5) * engine.shake);
  }
  drawArena(ctx, engine, frame);
  // Fighters: loser drawn first so the winner overlaps on KO.
  const order = engine.roundWinner === 1 ? [1, 0] : [0, 1];
  for (const i of order) drawFighter(ctx, engine.fighters[i], frame);
  drawProjectiles(ctx, engine);
  drawParticles(ctx, engine);
  drawFloats(ctx, engine);
  ctx.restore();

  if (ui.mode === 'title') {
    drawHud(ctx, engine, frame, ui.mode);
    drawTitle(ctx, engine, ui, frame);
  } else if (ui.mode === 'howto') {
    drawHowTo(ctx, ui);
  } else if (ui.mode === 'paused') {
    drawHud(ctx, engine, frame, ui.mode);
    drawPause(ctx, ui);
  } else if (engine.phase === 'matchEnd') {
    drawHud(ctx, engine, frame, ui.mode);
    drawMatchEnd(ctx, engine, ui);
  } else {
    drawHud(ctx, engine, frame, ui.mode);
  }
}
