// arena.js: the Ember Forge stage, painted in code — furnace glow, hanging chains,
// banners, anvil and molten floor. No images: every layer is drawn with canvas paths
// and gradients, with a slow ember shimmer so the stage never looks flat.

import { ARENA, VIEW } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawArena(ctx, engine, t) {
  const { width: W, height: H } = VIEW;
  const floorY = ARENA.floorY;
  const midX = (engine.fighters[0].x + engine.fighters[1].x) / 2;
  const drift = (midX - W / 2) * 0.02; // gentle parallax on the far layers

  // Sky: dusk gradient over the forge yard.
  const sky = ctx.createLinearGradient(0, 0, 0, floorY);
  sky.addColorStop(0, '#1a1024');
  sky.addColorStop(0.45, '#3a1c22');
  sky.addColorStop(0.8, '#5c2a1a');
  sky.addColorStop(1, '#7a3a18');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, floorY + 4);

  // Far silhouettes: chimneys and rooflines, drifting with parallax.
  ctx.fillStyle = '#241420';
  ctx.save();
  ctx.translate(-drift, 0);
  const chimneys = [[60, 300, 70, 210], [210, 340, 54, 170], [980, 310, 64, 200], [1120, 350, 58, 160]];
  for (const [x, y, w, h] of chimneys) {
    ctx.fillRect(x, y, w, h);
    ctx.fillRect(x - 6, y - 14, w + 12, 16);
  }
  ctx.fillRect(0, 470, W + 80, 40);
  ctx.restore();

  // Chimney smoke wisps.
  ctx.save();
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = '#d8c8b8';
  for (let i = 0; i < 3; i += 1) {
    const cx = [95, 1007, 1149][i];
    const wob = Math.sin(t * 0.4 + i * 2.1) * 14;
    ctx.beginPath();
    ctx.ellipse(cx + wob, 240 - ((t * 0.35 + i * 70) % 120), 17, 30, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // The great furnace: stone arch with a molten heart, centre-back.
  const furnaceX = W / 2;
  const glowPulse = 0.75 + Math.sin(t * 0.06) * 0.12;
  const glow = ctx.createRadialGradient(furnaceX, 420, 20, furnaceX, 420, 320);
  glow.addColorStop(0, `rgba(255,150,40,${0.5 * glowPulse})`);
  glow.addColorStop(0.5, `rgba(255,90,20,${0.22 * glowPulse})`);
  glow.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(furnaceX - 340, 120, 680, 420);

  ctx.fillStyle = '#2b1d18';
  ctx.beginPath();
  ctx.moveTo(furnaceX - 170, 540);
  ctx.lineTo(furnaceX - 150, 300);
  ctx.quadraticCurveTo(furnaceX, 210, furnaceX + 150, 300);
  ctx.lineTo(furnaceX + 170, 540);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a2c20';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Molten mouth.
  const mouth = ctx.createLinearGradient(0, 330, 0, 540);
  mouth.addColorStop(0, '#ffe08a');
  mouth.addColorStop(0.5, '#ff7a1f');
  mouth.addColorStop(1, '#c22e08');
  ctx.fillStyle = mouth;
  ctx.beginPath();
  ctx.moveTo(furnaceX - 92, 540);
  ctx.lineTo(furnaceX - 78, 360);
  ctx.quadraticCurveTo(furnaceX, 300, furnaceX + 78, 360);
  ctx.lineTo(furnaceX + 92, 540);
  ctx.closePath();
  ctx.fill();
  // Molten bubbles.
  ctx.fillStyle = 'rgba(255,240,180,0.85)';
  for (let i = 0; i < 5; i += 1) {
    const bx = furnaceX - 60 + ((i * 37 + t * 0.7) % 120);
    const by = 480 + Math.sin(t * 0.09 + i * 1.7) * 22;
    ctx.beginPath();
    ctx.arc(bx, by, 5 + (i % 3) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Banners flanking the furnace.
  drawBanner(ctx, 300, 250, '#a32218', 'RUE', t);
  drawBanner(ctx, 980, 250, '#0f766e', 'BRAM', t);

  // Hanging chains.
  ctx.strokeStyle = '#191015';
  ctx.lineWidth = 5;
  for (const cx of [180, 430, 850, 1100]) {
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    const sway = Math.sin(t * 0.03 + cx) * 8;
    ctx.quadraticCurveTo(cx + sway, 90, cx + sway * 1.6, 150 + (cx % 40));
    ctx.stroke();
    ctx.fillStyle = '#3a2a22';
    ctx.beginPath();
    ctx.arc(cx + sway * 1.6, 158 + (cx % 40), 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Anvil and tools, left foreground.
  ctx.fillStyle = '#1d222b';
  ctx.fillRect(120, 540, 90, 16);
  ctx.fillRect(150, 556, 30, 50);
  ctx.fillStyle = '#39404d';
  ctx.beginPath();
  ctx.moveTo(118, 540); ctx.lineTo(212, 540); ctx.lineTo(204, 522); ctx.lineTo(150, 522); ctx.lineTo(142, 512); ctx.lineTo(118, 522);
  ctx.closePath(); ctx.fill();

  // Quench barrel, right foreground.
  ctx.fillStyle = '#33241a';
  roundRect(ctx, 1090, 520, 76, 86, 8);
  ctx.fill();
  ctx.fillStyle = '#3d8fa8';
  roundRect(ctx, 1094, 524, 68, 12, 6);
  ctx.fill();

  // Floor: stone slabs with a molten seam running along the front edge.
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, H);
  floorGrad.addColorStop(0, '#4b3226');
  floorGrad.addColorStop(0.25, '#3a271d');
  floorGrad.addColorStop(1, '#1c1210');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const x = i * 150 + 40;
    ctx.beginPath(); ctx.moveTo(x, floorY); ctx.lineTo(x - 30, H); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, floorY + 52); ctx.lineTo(W, floorY + 52); ctx.stroke();

  // Molten seam glow along the floor's front edge.
  const seam = ctx.createLinearGradient(0, H - 26, 0, H);
  seam.addColorStop(0, 'rgba(255,120,30,0)');
  seam.addColorStop(1, `rgba(255,110,25,${0.35 + Math.sin(t * 0.05) * 0.08})`);
  ctx.fillStyle = seam;
  ctx.fillRect(0, H - 26, W, 26);

  // Warm light pooling on the floor under the furnace.
  const pool = ctx.createRadialGradient(furnaceX, floorY + 10, 10, furnaceX, floorY + 10, 300);
  pool.addColorStop(0, 'rgba(255,140,50,0.28)');
  pool.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(furnaceX - 320, floorY, 640, H - floorY);
}

function drawBanner(ctx, x, y, color, label, t) {
  const sway = Math.sin(t * 0.045 + x) * 4;
  ctx.save();
  ctx.translate(x + sway, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-42, 0); ctx.lineTo(42, 0); ctx.lineTo(42, 150);
  ctx.lineTo(0, 128); ctx.lineTo(-42, 150);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,120,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 46);
  ctx.beginPath();
  ctx.arc(0, 82, 16, 0, Math.PI * 2);
  ctx.strokeStyle = '#ffe9c4';
  ctx.stroke();
  ctx.restore();
}
