// engine.js: the fight itself — fighter state machines, hit resolution, projectiles,
// rounds, timer, hitstop, screen shake, particles and damage numbers. Pure logic:
// it knows nothing about the canvas or the keyboard, so shots.js can drive it headless.

import { ARENA, FIGHTERS, MOVES, ROUND, mulberry32 } from './config.js';

const GRAVITY = 0.85;
const PUSH = 1.2;

export function createFighter(def, x, facing) {
  return {
    def, x, y: ARENA.floorY, vx: 0, vy: 0, facing,
    hp: 100, maxHp: 100, meter: 0, wins: 0,
    state: 'idle', stateT: 0, onGround: true,
    attack: null, attackHitDone: false, cooldown: 0,
    blockFlash: 0, hitFlash: 0, blocking: false, attackId: 0,
  };
}

/** Vertical span of a fighter's body, honouring crouch. */
function bodyBox(f) {
  const h = f.state === 'crouch' ? f.def.height * 0.62 : f.def.height;
  return { x0: f.x - f.def.width / 2, x1: f.x + f.def.width / 2, y0: f.y - h, y1: f.y };
}

/** Vertical span of an attack's hitbox. */
function attackBox(att, move) {
  const reach = move.reach;
  const x0 = att.facing === 1 ? att.x : att.x - reach;
  const x1 = att.facing === 1 ? att.x + reach : att.x;
  const low = att.attackLow === true;
  return { x0, x1, y0: att.y - (low ? 78 : 132), y1: att.y - (low ? 6 : 18) };
}

function overlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

export class Engine {
  constructor(seed = 1234) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.resetMatch();
  }

  resetMatch() {
    this.phase = 'title'; // title | intro | fight | roundEnd | matchEnd
    this.round = 1;
    this.timerFrames = ROUND.seconds * 60;
    this.fighters = [
      createFighter(FIGHTERS[0], 420, 1),
      createFighter(FIGHTERS[1], 860, -1),
    ];
    this.projectiles = [];
    this.particles = [];
    this.floats = [];
    this.shake = 0;
    this.hitstop = 0;
    this.phaseT = 0;
    this.frame = 0;
    this.winner = null;
    this.roundWinner = null;
    this.announce = { text: '', sub: '', t: 0 };
    this.events = [];
    this.frozen = false;
  }

  /** Attract bout behind the title screen: a fresh fight with no announcements. */
  resetBout() {
    this.resetMatch();
    this.phase = 'fight';
    this.timerFrames = 99999;
    this.announce = { text: '', sub: '', t: 0 };
  }

  startMatch() {
    this.resetMatch();
    this.phase = 'intro';
    this.phaseT = 0;
    this.announce = { text: `ROUND ${this.round}`, sub: 'First to 2 rounds takes the forge', t: 110 };
    this.events.push({ type: 'bell' });
  }

  startRound() {
    this.timerFrames = ROUND.seconds * 60;
    this.projectiles = [];
    this.fighters[0] = createFighter(FIGHTERS[0], 420, 1);
    this.fighters[1] = createFighter(FIGHTERS[1], 860, -1);
    this.fighters[0].wins = this._wins0;
    this.fighters[1].wins = this._wins1;
    this.phase = 'intro';
    this.phaseT = 0;
    this.roundWinner = null;
    this.announce = { text: `ROUND ${this.round}`, sub: '', t: 110 };
    this.events.push({ type: 'bell' });
  }

  setState(f, state) { f.state = state; f.stateT = 0; }

  startAttack(f, kind) {
    const move = MOVES[kind];
    if (kind === 'special') {
      if (f.meter < move.meterCost || f.cooldown > 0) return;
      f.meter -= move.meterCost;
      f.cooldown = move.cooldownFrames;
    }
    f.attack = { kind, move, t: 0 };
    f.attackLow = f.state === 'crouch';
    f.attackHitDone = false;
    f.attackId += 1;
    this.setState(f, 'attack');
    this.events.push({ type: 'swing' });
  }

  launchSpecial(f) {
    const dir = f.facing;
    if (f.def.specialKind === 'fireball') {
      this.projectiles.push({
        kind: 'fireball', owner: f.def.id, x: f.x + dir * 60, y: f.y - 105,
        vx: dir * 7.5, r: 17, dmg: MOVES.special.damage, life: 180,
      });
    } else {
      this.projectiles.push({
        kind: 'shockwave', owner: f.def.id, x: f.x + dir * 70, y: ARENA.floorY - 16,
        vx: dir * 6.5, r: 26, dmg: MOVES.special.damage, life: 150,
      });
    }
    this.events.push({ type: 'special' });
    this.burst(f.x + dir * 70, f.y - 90, f.def.specialColor, 14, 5);
  }

  burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const s = speed * (0.4 + this.rng() * 0.8);
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5,
        life: 18 + Math.floor(this.rng() * 14), maxLife: 32,
        size: 2 + this.rng() * 4, color, grav: 0.12, kind: 'spark',
      });
    }
  }

  emberDrift() {
    if (this.rng() < 0.35) {
      this.particles.push({
        x: 60 + this.rng() * 1160, y: ARENA.floorY + 4,
        vx: (this.rng() - 0.5) * 0.4, vy: -0.5 - this.rng() * 0.9,
        life: 90 + Math.floor(this.rng() * 80), maxLife: 170,
        size: 1.5 + this.rng() * 2.5, color: this.rng() < 0.5 ? '#ff8a3d' : '#ffc46b',
        grav: -0.004, kind: 'ember',
      });
    }
  }

  addFloat(x, y, text, color, size = 26) {
    this.floats.push({ x, y, text, color, size, life: 45, maxLife: 45 });
  }

  applyHit(att, def, move, blocked) {
    if (blocked) {
      def.hp = Math.max(1, def.hp - 1);
      def.vx = att.facing * 2.5;
      def.blockFlash = 10;
      def.meter = Math.min(100, def.meter + 3);
      this.events.push({ type: 'block' });
      this.burst(def.x - att.facing * 30, def.y - 90, '#bfe9ff', 8, 3.5);
      this.addFloat(def.x, def.y - def.def.height - 12, 'BLOCK', '#bfe9ff', 18);
      return;
    }
    def.hp = Math.max(0, def.hp - move.damage);
    def.vx = att.facing * move.knockback;
    def.vy = move.kind === 'heavy' ? -2.5 : 0;
    if (move.kind === 'heavy') def.onGround = false;
    att.meter = Math.min(100, att.meter + move.meter);
    def.meter = Math.min(100, def.meter + 6);
    this.setState(def, 'hit');
    def.hitFlash = 8;
    this.hitstop = move.kind === 'heavy' ? 6 : 4;
    if (move.kind === 'heavy') this.shake = 9;
    else this.shake = Math.max(this.shake, 3);
    this.events.push({ type: move.kind === 'heavy' ? 'heavy' : 'hit' });
    const hx = def.x - att.facing * (def.def.width / 2);
    this.burst(hx, def.y - 95, move.kind === 'heavy' ? '#ffd166' : '#fff3c4', move.kind === 'heavy' ? 18 : 10, 6);
    this.addFloat(def.x, def.y - def.def.height - 12, `-${move.damage}`, '#ffffff', move.kind === 'heavy' ? 32 : 24);
    if (def.hp <= 0) this.endRound(att, def);
  }

  endRound(winnerF, loserF) {
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.roundWinner = winnerF.def.id;
    winnerF.wins += 1;
    this._wins0 = this.fighters[0].wins;
    this._wins1 = this.fighters[1].wins;
    this.setState(loserF, 'ko');
    this.setState(winnerF, 'win');
    this.announce = { text: 'K.O.!', sub: `${winnerF.def.name} takes round ${this.round}`, t: 140 };
    this.shake = 14;
    this.hitstop = 10;
    this.events.push({ type: 'ko' });
    this.burst(loserF.x, loserF.y - 90, '#ffd166', 30, 8);
    this.burst(loserF.x, loserF.y - 60, winnerF.def.palette.glow, 20, 6);
  }

  endRoundByTime() {
    const [a, b] = this.fighters;
    if (a.hp === b.hp) {
      this.announce = { text: 'DRAW', sub: 'The round is fought again', t: 120 };
      this.phase = 'roundEnd';
      this.phaseT = 0;
      this.roundWinner = -1;
      this.events.push({ type: 'bell' });
      return;
    }
    const winnerF = a.hp > b.hp ? a : b;
    const loserF = winnerF === a ? b : a;
    this.phase = 'roundEnd';
    this.phaseT = 0;
    this.roundWinner = winnerF.def.id;
    winnerF.wins += 1;
    this._wins0 = this.fighters[0].wins;
    this._wins1 = this.fighters[1].wins;
    this.setState(loserF, 'ko');
    this.setState(winnerF, 'win');
    this.announce = { text: 'TIME UP', sub: `${winnerF.def.name} takes round ${this.round}`, t: 140 };
    this.events.push({ type: 'bell' });
  }

  step(input0, input1) {
    this.frame += 1;
    this.events = [];
    if (this.announce.t > 0) this.announce.t -= 1;
    for (const f of this.fighters) {
      if (f.blockFlash > 0) f.blockFlash -= 1;
      if (f.hitFlash > 0) f.hitFlash -= 1;
    }
    this.emberDrift();
    this.updateParticles();
    this.updateFloats();
    if (this.shake > 0) this.shake *= 0.88;
    if (this.hitstop > 0) { this.hitstop -= 1; return; }
    if (this.frozen) return;

    if (this.phase === 'intro') {
      this.phaseT += 1;
      if (this.phaseT === 60) this.announce = { text: 'FIGHT!', sub: '', t: 55 };
      if (this.phaseT >= 95) { this.phase = 'fight'; this.phaseT = 0; }
      return;
    }
    if (this.phase === 'roundEnd') {
      this.phaseT += 1;
      this.stepFighterPhysics(this.fighters[0]);
      this.stepFighterPhysics(this.fighters[1]);
      if (this.phaseT >= ROUND.roundEndFrames) {
        if (this.roundWinner === -1) { this.startRound(); return; }
        if (this.fighters[this.roundWinner].wins >= ROUND.winsNeeded) {
          this.phase = 'matchEnd';
          this.phaseT = 0;
          this.winner = this.roundWinner;
          this.announce = { text: `${this.fighters[this.winner].def.name} WINS!`, sub: 'Champion of the Ember Forge', t: 9999 };
          this.events.push({ type: 'roundWin' });
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }
    if (this.phase !== 'fight') return;

    // Timer.
    this.timerFrames -= 1;
    if (this.timerFrames <= 0) { this.endRoundByTime(); return; }

    const inputs = [input0, input1];
    for (let i = 0; i < 2; i += 1) {
      const f = this.fighters[i];
      const foe = this.fighters[1 - i];
      const inp = inputs[i] || {};
      if (f.cooldown > 0) f.cooldown -= 1;
      // Face the foe when free.
      if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch') {
        f.facing = foe.x >= f.x ? 1 : -1;
      }
      f.blocking = false;
      if (f.state === 'hit') {
        if (f.stateT >= 10) this.setState(f, 'idle');
      } else if (f.state === 'attack') {
        this.stepAttack(f, foe);
      } else if (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch') {
        const away = f.facing === 1 ? inp.left : inp.right;
        const toward = f.facing === 1 ? inp.right : inp.left;
        if (away && f.onGround) f.blocking = true;
        if (inp.jump && f.onGround) {
          f.vy = -f.def.jumpSpeed;
          f.onGround = false;
          this.setState(f, 'jump');
          this.events.push({ type: 'jump' });
        } else if (inp.light) {
          this.startAttack(f, f.onGround ? 'light' : 'airLight');
        } else if (inp.heavy && f.onGround) {
          this.startAttack(f, 'heavy');
        } else if (inp.special && f.onGround) {
          this.startAttack(f, 'special');
        } else if (inp.crouch && f.onGround) {
          this.setState(f, 'crouch');
        } else if (toward || (f.facing === -1 ? inp.right : inp.left)) {
          // Walk toward / away (away without blocking is just walking back).
          const dir = (f.facing === 1 ? inp.right : inp.left) ? f.facing : -f.facing;
          f.x += dir * f.def.walkSpeed * (f.blocking ? 0.6 : 1);
          if (f.state !== 'walk') this.setState(f, 'walk');
        } else if (f.state !== 'idle') {
          this.setState(f, 'idle');
        }
        if (inp.crouch && f.onGround && f.state === 'idle') this.setState(f, 'crouch');
        if (!inp.crouch && f.state === 'crouch') this.setState(f, 'idle');
      }
      f.stateT += 1;
      this.stepFighterPhysics(f);
    }
    // Keep fighters apart and inside the arena.
    const [a, b] = this.fighters;
    const minGap = (a.def.width + b.def.width) / 2 + 6;
    if (Math.abs(a.x - b.x) < minGap && a.y > ARENA.floorY - 190 && b.y > ARENA.floorY - 190) {
      const push = (minGap - Math.abs(a.x - b.x)) / 2;
      const dir = a.x < b.x ? -1 : 1;
      a.x += dir * push; b.x -= dir * push;
    }
    for (const f of this.fighters) {
      f.x = Math.max(ARENA.leftWall, Math.min(ARENA.rightWall, f.x));
    }
    this.stepProjectiles();
  }

  stepAttack(f, foe) {
    const atk = f.attack;
    if (!atk) { this.setState(f, 'idle'); return; }
    atk.t += 1;
    const { move } = atk;
    if (atk.kind === 'special' && atk.t === move.startup + 1) this.launchSpecial(f);
    const inActive = atk.t > move.startup && atk.t <= move.startup + move.active;
    if (inActive && !f.attackHitDone && atk.kind !== 'special') {
      if (overlap(attackBox(f, move), bodyBox(foe)) && foe.state !== 'ko') {
        f.attackHitDone = true;
        this.applyHit(f, foe, move, foe.blocking);
      }
    }
    if (atk.t >= move.startup + move.active + move.recovery) {
      f.attack = null;
      this.setState(f, 'idle');
    }
  }

  stepFighterPhysics(f) {
    if (!f.onGround) {
      f.vy += GRAVITY;
      f.y += f.vy;
      f.x += f.vx * 0.4;
      if (f.y >= ARENA.floorY) {
        f.y = ARENA.floorY; f.vy = 0; f.onGround = true;
        if (f.state === 'jump') this.setState(f, 'idle');
      }
    } else {
      f.x += f.vx;
      f.vx *= 0.7;
      if (Math.abs(f.vx) < 0.1) f.vx = 0;
    }
  }

  stepProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx;
      p.life -= 1;
      if (p.kind === 'fireball' && this.rng() < 0.6) {
        this.particles.push({
          x: p.x - p.vx, y: p.y + (this.rng() - 0.5) * 18,
          vx: -p.vx * 0.2, vy: -0.6, life: 16, maxLife: 16,
          size: 2 + this.rng() * 3, color: '#ff8a3d', grav: 0, kind: 'spark',
        });
      }
      const foe = this.fighters[1 - p.owner];
      const box = p.kind === 'fireball'
        ? { x0: p.x - p.r, x1: p.x + p.r, y0: p.y - p.r, y1: p.y + p.r }
        : { x0: p.x - p.r, x1: p.x + p.r, y0: p.y - 30, y1: p.y + 6 };
      if (foe.state !== 'ko' && overlap(box, bodyBox(foe))) {
        p.life = 0;
        this.applyHit(this.fighters[p.owner], foe, { ...MOVES.special, kind: 'special' }, foe.blocking);
      }
    }
    // Fireball meets shockwave: both burst apart.
    const fb = this.projectiles.find((p) => p.kind === 'fireball');
    const sw = this.projectiles.find((p) => p.kind === 'shockwave');
    if (fb && sw && Math.abs(fb.x - sw.x) < 50) {
      fb.life = 0; sw.life = 0;
      this.burst((fb.x + sw.x) / 2, fb.y, '#ffffff', 24, 7);
      this.shake = 8;
      this.events.push({ type: 'heavy' });
      this.addFloat((fb.x + sw.x) / 2, fb.y - 40, 'CLASH!', '#ffd166', 30);
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.x > -60 && p.x < VIEW_WIDTH + 60);
  }

  updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < ARENA.floorY + 30);
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  updateFloats() {
    for (const fl of this.floats) { fl.y -= 0.9; fl.life -= 1; }
    this.floats = this.floats.filter((fl) => fl.life > 0);
  }

  /** Simple AI for the title-screen attract bout: approach, strike in range, sometimes block. */
  aiInput(idx) {
    const f = this.fighters[idx];
    const foe = this.fighters[1 - idx];
    const dist = Math.abs(foe.x - f.x);
    const toward = foe.x > f.x;
    const r = this.rng();
    const inp = { left: false, right: false, jump: false, crouch: false, light: false, heavy: false, special: false };
    if (f.state === 'hit' || f.state === 'attack' || f.state === 'ko') return inp;
    if (dist > 110) {
      if (toward) inp.right = true; else inp.left = true;
      if (r < 0.02) inp.jump = true;
    } else if (dist > 70) {
      if (r < 0.45) inp.light = true;
      else if (r < 0.55) inp.heavy = true;
      else if (toward) inp.right = true; else inp.left = true;
    } else {
      if (r < 0.35) inp.light = true;
      else if (r < 0.5) inp.heavy = true;
      else if (r < 0.58 && f.meter >= 50) inp.special = true;
      else if (r < 0.66) { if (toward) inp.left = true; else inp.right = true; }
      else if (r < 0.72) inp.crouch = true;
    }
    return inp;
  }

  snapshot() {
    return {
      phase: this.phase, round: this.round,
      timerSeconds: Math.max(0, Math.ceil(this.timerFrames / 60)),
      winner: this.winner,
      p1: { name: this.fighters[0].def.name, hp: this.fighters[0].hp, x: Math.round(this.fighters[0].x), state: this.fighters[0].state, wins: this.fighters[0].wins, meter: Math.round(this.fighters[0].meter) },
      p2: { name: this.fighters[1].def.name, hp: this.fighters[1].hp, x: Math.round(this.fighters[1].x), state: this.fighters[1].state, wins: this.fighters[1].wins, meter: Math.round(this.fighters[1].meter) },
    };
  }
}

// Referenced by stepProjectiles for the off-screen cull.
const VIEW_WIDTH = 1280;
