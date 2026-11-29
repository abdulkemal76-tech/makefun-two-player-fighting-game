// stage.js — the night market stage: dusk sky, string lights, stalls,
// smoke, crowd silhouettes, particles, and the fighters themselves.
// Everything is drawn with canvas 2D primitives; no images are loaded.

import { STANCE_INFO } from './stances.js';
import { fighterHeight, fighterWidth, GROUND_Y } from './fighters.js';

// Seeded pseudo-random so ?seed=N stages the same market every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const STALL_DEFS = [
  { id: 'sate', name: 'Sate Ayam', x: 150, w: 150, color: '#c1440e', awning: '#e76f51', goods: ['sate', 'sate', 'sate', 'sate'] },
  { id: 'layang', name: 'Layang-Layang', x: 1080, w: 150, color: '#2a9d8f', awning: '#e9c46a', goods: ['kite', 'kite', 'kite'] },
  { id: 'buah', name: 'Buah Segar', x: 565, w: 150, color: '#6a994e', awning: '#bc6c25', goods: ['fruit', 'fruit', 'fruit', 'fruit'] },
];

export function createStalls() {
  return STALL_DEFS.map((d) => ({
    ...d,
    broken: false,
    breakAnim: 0,
    goods: [...d.goods],
    shake: 0,
  }));
}

export function createParticles() {
  return [];
}

export function spawnDebris(particles, x, y, kind, count, rng) {
  const colors = kind === 'sate' ? ['#e76f51', '#f4a261', '#e9c46a', '#8b4513']
    : kind === 'kite' ? ['#e63946', '#4361ee', '#f4d35e', '#2a9d8f']
    : ['#e63946', '#f4d35e', '#6a994e', '#ff8fa3'];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x + (rng() - 0.5) * 90,
      y: y - rng() * 60,
      vx: (rng() - 0.5) * 320,
      vy: -60 - rng() * 220,
      rot: rng() * Math.PI * 2,
      vr: (rng() - 0.5) * 9,
      size: 5 + rng() * 9,
      color: colors[(rng() * colors.length) | 0],
      kind: rng() < 0.4 ? 'rect' : 'circle',
      life: 0.9 + rng() * 0.7,
      age: 0,
    });
  }
}

export function spawnSparks(particles, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 120 + Math.random() * 260;
    particles.push({
      // spread out at birth so the burst has area, not a single point
      x: x + (Math.random() - 0.5) * 36, y: y + (Math.random() - 0.5) * 36,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      rot: 0, vr: 0, size: 5 + Math.random() * 5,
      color, kind: 'spark', life: 0.25 + Math.random() * 0.2, age: 0,
    });
  }
  // Expanding impact ring so the hit reads at a glance.
  particles.push({
    x, y, vx: 0, vy: 0, rot: 0, vr: 0, size: 14,
    color: '#fff7cc', kind: 'ring', life: 0.35, age: 0,
  });
}

export function spawnSmoke(particles, x, y) {
  particles.push({
    x: x + (Math.random() - 0.5) * 24, y,
    vx: (Math.random() - 0.5) * 14, vy: -28 - Math.random() * 18,
    rot: 0, vr: 0, size: 8 + Math.random() * 10,
    color: 'rgba(200,200,210,0.35)', kind: 'smoke', life: 1.6 + Math.random(), age: 0,
  });
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    if (p.kind === 'smoke') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.size += 14 * dt;
    } else if (p.kind === 'spark') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt;
    } else if (p.kind === 'ring') {
      p.size += 260 * dt;
    } else {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt;
      p.rot += p.vr * dt;
      if (p.y > GROUND_Y + 4) { p.y = GROUND_Y + 4; p.vy *= -0.35; p.vx *= 0.6; }
    }
  }
}

// ---- sky, market, stalls ------------------------------------------------------

export function drawSky(ctx, W, H, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2b1a4e');
  g.addColorStop(0.35, '#6d2d5e');
  g.addColorStop(0.62, '#c65d3b');
  g.addColorStop(0.8, '#e88a4a');
  g.addColorStop(1, '#3a1f3d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // low sun, half-sunk behind the rooftops
  const sun = ctx.createRadialGradient(640, 470, 8, 640, 470, 150);
  sun.addColorStop(0, 'rgba(255,214,130,0.95)');
  sun.addColorStop(0.4, 'rgba(255,150,80,0.55)');
  sun.addColorStop(1, 'rgba(255,120,60,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(460, 300, 360, 340);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath();
  ctx.arc(640, 486, 34, 0, Math.PI * 2);
  ctx.fill();
  // stars fading in at the top
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 173 + 41) % W;
    const sy = (i * 97 + 13) % 150;
    const tw = 0.35 + 0.3 * Math.sin(t * 2 + i);
    ctx.globalAlpha = Math.max(0.05, tw);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

export function drawRooftops(ctx, W) {
  ctx.fillStyle = '#241533';
  const roofs = [
    [0, 430, 210, 90], [190, 452, 240, 68], [410, 436, 200, 84],
    [600, 448, 260, 72], [850, 432, 220, 88], [1060, 450, 220, 70],
  ];
  for (const [x, y, w, h] of roofs) {
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + 26);
    ctx.lineTo(x + w / 2, y);
    ctx.lineTo(x + w, y + 26);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    // lit windows
    ctx.fillStyle = 'rgba(255,190,90,0.75)';
    for (let wx = x + 24; wx < x + w - 20; wx += 44) {
      ctx.fillRect(wx, y + 44, 12, 16);
    }
    ctx.fillStyle = '#241533';
  }
}

export function drawStringLights(ctx, W, t) {
  const strands = [
    { y0: 96, y1: 150, sag: 46 },
    { y0: 150, y1: 196, sag: 40 },
  ];
  for (const s of strands) {
    ctx.strokeStyle = 'rgba(20,12,30,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, s.y0);
    ctx.quadraticCurveTo(W / 2, s.y0 + s.sag * 2, W, s.y1);
    ctx.stroke();
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = u * W;
      const y = (1 - u) * (1 - u) * s.y0 + 2 * (1 - u) * u * (s.y0 + s.sag * 2) + u * u * s.y1;
      const hue = ['#ffd166', '#ff8fa3', '#90e0ef', '#f4d35e'][(i + (t * 2 | 0)) % 4];
      const glow = 0.55 + 0.45 * Math.sin(t * 3 + i * 1.7);
      ctx.globalAlpha = 0.25 + 0.35 * glow;
      ctx.fillStyle = hue;
      ctx.beginPath(); ctx.arc(x, y + 7, 7, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = hue;
      ctx.beginPath(); ctx.arc(x, y + 7, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawLanterns(ctx, t) {
  const spots = [[90, 210], [1190, 200], [330, 176], [950, 168]];
  for (let i = 0; i < spots.length; i++) {
    const [x, y] = spots[i];
    const sway = Math.sin(t * 1.2 + i * 2) * 4;
    ctx.strokeStyle = 'rgba(20,12,30,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - 46); ctx.lineTo(x + sway, y); ctx.stroke();
    const g = ctx.createRadialGradient(x + sway, y + 14, 2, x + sway, y + 14, 26);
    g.addColorStop(0, 'rgba(255,90,70,0.9)');
    g.addColorStop(1, 'rgba(255,90,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x + sway, y + 14, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.ellipse(x + sway, y + 14, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
    // vertical ribs and a gold tassel, so it reads as a lantern, not a sign
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    ctx.fillRect(x + sway - 1, y - 2, 2, 32);
    ctx.fillRect(x + sway - 7, y + 2, 2, 24);
    ctx.fillRect(x + sway + 5, y + 2, 2, 24);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x + sway - 3, y + 30, 6, 8);
  }
}

export function drawStall(ctx, stall, t) {
  const x = stall.x + (stall.shake > 0 ? (Math.random() - 0.5) * stall.shake : 0);
  const w = stall.w;
  const top = 470;
  if (stall.broken) {
    // collapsed awning + scattered crates
    ctx.fillStyle = '#3d2b1f';
    ctx.fillRect(x - 6, GROUND_Y - 26, w + 12, 26);
    ctx.fillStyle = stall.awning;
    ctx.save();
    ctx.translate(x + w / 2, top + 60);
    ctx.rotate(0.35);
    ctx.fillRect(-w / 2, -8, w, 16);
    ctx.restore();
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeText('RUSAK!', x + w / 2, GROUND_Y - 34);
    ctx.fillText('RUSAK!', x + w / 2, GROUND_Y - 34);
    return;
  }
  // posts
  ctx.fillStyle = '#4a3226';
  ctx.fillRect(x, top + 8, 8, GROUND_Y - top - 8);
  ctx.fillRect(x + w - 8, top + 8, 8, GROUND_Y - top - 8);
  // striped awning
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? stall.awning : '#f4f1de';
    const sx = x + (i * w) / 6;
    ctx.beginPath();
    ctx.moveTo(sx, top);
    ctx.lineTo(sx + w / 6, top);
    ctx.lineTo(sx + w / 6 - 4, top + 34);
    ctx.lineTo(sx + 4, top + 34);
    ctx.closePath();
    ctx.fill();
  }
  // counter
  ctx.fillStyle = stall.color;
  ctx.fillRect(x - 4, GROUND_Y - 78, w + 8, 78);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x - 4, GROUND_Y - 78, w + 8, 8);
  // sign board
  ctx.fillStyle = '#2b1a12';
  ctx.fillRect(x + 8, top + 44, w - 16, 30);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(stall.name.toUpperCase(), x + w / 2, top + 64);
  // goods on the counter
  const gy = GROUND_Y - 84;
  stall.goods.forEach((kind, i) => {
    const gx = x + 22 + i * 32;
    if (kind === 'sate') {
      ctx.strokeStyle = '#d9a05b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(gx - 8, gy); ctx.lineTo(gx + 8, gy); ctx.stroke();
      ctx.fillStyle = '#8b4513';
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.arc(gx + k * 6, gy - 3, 3.4, 0, Math.PI * 2); ctx.fill(); }
    } else if (kind === 'kite') {
      ctx.fillStyle = ['#e63946', '#4361ee', '#f4d35e'][i % 3];
      ctx.beginPath();
      ctx.moveTo(gx, gy - 22); ctx.lineTo(gx + 11, gy - 4); ctx.lineTo(gx, gy + 8); ctx.lineTo(gx - 11, gy - 4);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = ['#e63946', '#f4d35e', '#6a994e'][i % 3];
      ctx.beginPath(); ctx.arc(gx, gy - 5, 7, 0, Math.PI * 2); ctx.fill();
    }
  });
  // satay grill smoke
  if (stall.id === 'sate') {
    ctx.fillStyle = '#3d2b1f';
    ctx.fillRect(x + 18, gy - 4, 60, 6);
  }
}

export function drawGround(ctx, W, t) {
  ctx.fillStyle = '#1d1426';
  ctx.fillRect(0, GROUND_Y, W, 800 - GROUND_Y);
  // warm light pools under the stalls and string lights
  for (const cx of [225, 640, 1155]) {
    const g = ctx.createRadialGradient(cx, GROUND_Y + 30, 10, cx, GROUND_Y + 30, 190);
    g.addColorStop(0, 'rgba(255,170,80,0.20)');
    g.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 190, GROUND_Y, 380, 152);
  }
  // cobble hints
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const y = GROUND_Y + 18 + i * 10;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

export function drawCrowd(ctx, W, t) {
  // silhouettes watching from behind the fight line
  ctx.fillStyle = '#160d20';
  const heads = [60, 300, 420, 700, 860, 1010, 1240];
  heads.forEach((x, i) => {
    const bob = Math.sin(t * 2 + i * 1.3) * 2;
    ctx.beginPath(); ctx.arc(x, 610 + bob, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 20, 652);
    ctx.quadraticCurveTo(x, 622 + bob, x + 20, 652);
    ctx.closePath(); ctx.fill();
  });
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = 1 - p.age / p.life;
    if (p.kind === 'smoke') {
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.age * 9);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      ctx.restore();
    } else if (p.kind === 'ring') {
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.globalAlpha = Math.min(1, a * 1.4);
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.kind === 'rect') ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
      else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

// ---- fighters ---------------------------------------------------------------

function drawFighter(ctx, f, t) {
  const h = fighterHeight(f);
  const w = fighterWidth();
  const x = f.x;
  const y = f.y;
  const dir = f.facing;
  const info = STANCE_INFO[f.stance];
  const flash = f.hitFlash > 0;
  const down = f.state === 'down' || f.state === 'ko';
  const win = f.state === 'win';
  // Staged screenshots enlarge the fighters so the duel fills the frame;
  // live play always uses scale 1.
  const s = f.stagedScale || 1;

  ctx.save();
  ctx.translate(x, y);
  // soft dark halo so the fighter reads against the bright dusk ground;
  // a downed fighter gets a flat ground shadow instead of a floating one.
  if (down) {
    ctx.fillStyle = 'rgba(10,5,18,0.4)';
    ctx.beginPath(); ctx.ellipse(0, 2, w * 0.9, 9, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(10,5,18,0.45)';
    ctx.beginPath(); ctx.ellipse(0, -h * 0.42, w * 0.92 * s, h * 0.5 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (down) {
    // lying flat on the ground
    ctx.rotate(dir * Math.PI / 2 * 0.94);
    ctx.translate(0, -h * 0.12);
  } else {
    const crouch = info.crouch * h;
    ctx.translate(0, -crouch * 0.4);
    if (f.state === 'walk') {
      ctx.translate(0, -Math.abs(Math.sin(f.walkPhase)) * 3);
    }
  }
  ctx.scale(dir * s, s);

  const bodyH = h * 0.62;
  const legH = h * 0.38;
  const skin = flash ? '#ffffff' : f.def.skin;
  const sash = flash ? '#ffffff' : f.def.sash;
  const pants = flash ? '#dddddd' : f.def.pants;
  const trim = f.def.trim;

  // shadow ellipse (drawn in world space before transform would be nicer,
  // but a squashed one under the fighter reads fine here)
  // legs
  ctx.fillStyle = pants;
  const legSpread = f.state === 'walk' ? 10 + Math.sin(f.walkPhase) * 8 : (f.stance === 'rendah' ? 16 : 9);
  const stanceBend = f.stance === 'rendah' ? 14 : (f.stance === 'tengah' ? 6 : 2);
  ctx.beginPath();
  ctx.moveTo(-6, -legH);
  ctx.lineTo(-6 - legSpread, 0);
  ctx.lineTo(2 - legSpread, 0);
  ctx.lineTo(2, -legH + stanceBend);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6, -legH);
  ctx.lineTo(6 + legSpread, 0);
  ctx.lineTo(14 + legSpread, 0);
  ctx.lineTo(12, -legH + stanceBend);
  ctx.closePath(); ctx.fill();
  // torso (silat jacket) with a bright trim outline so the silhouette pops
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 8, -legH - bodyH + 8);
  ctx.quadraticCurveTo(0, -legH - bodyH - 10, w / 2 - 8, -legH - bodyH + 8);
  ctx.lineTo(w / 2 - 4, -legH + 4);
  ctx.lineTo(-w / 2 + 4, -legH + 4);
  ctx.closePath(); ctx.fill();
  // dark rim first, then the bright trim: the brown jacket must not melt
  // into the brown-orange midground behind it.
  ctx.strokeStyle = 'rgba(12,6,20,0.65)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // jacket seam + chest emblem for a little more silhouette detail
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, -legH - bodyH + 12);
  ctx.lineTo(2, -legH - 6);
  ctx.stroke();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.arc(14, -legH - bodyH + 30, 4, 0, Math.PI * 2);
  ctx.fill();
  // sash belt + knot
  ctx.fillStyle = sash;
  ctx.fillRect(-w / 2 + 2, -legH - 4, w - 4, 14);
  ctx.fillStyle = trim;
  ctx.fillRect(-w / 2 + 2, -legH - 4, w - 4, 3);
  // head + headband
  const headY = -legH - bodyH - 8;
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(6, headY, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(12,6,20,0.6)';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = sash;
  ctx.fillRect(-8, headY - 12, 28, 6);
  ctx.fillStyle = trim;
  ctx.fillRect(20, headY - 12, 4, 12);
  // arms depend on state
  const armY = -legH - bodyH + 22;
  ctx.strokeStyle = skin;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  const attacking = f.state === 'attack' || f.state === 'jurus';
  let reach = 0;
  if (attacking) {
    const mv = f.attack ? f.attack.move : (f.jurus ? f.jurus.def.beats[f.jurus.beat] : null);
    const ph = f.attack ? f.attack.phase : f.jurus.phase;
    if (mv) {
      const ext = ph === 'active' ? 1 : ph === 'startup' ? 0.45 : 0.3;
      reach = mv.reach * 0.55 * ext;
    }
  }
  const guard = f.blocking;
  // rear arm
  ctx.beginPath();
  ctx.moveTo(-4, armY);
  if (guard) { ctx.lineTo(-16, armY - 16); }
  else if (attacking && f.attack && f.attack.move.arc === 'sweep') { ctx.lineTo(-20, armY + 8); }
  else { ctx.lineTo(-14, armY + 16); }
  ctx.stroke();
  // front arm (the striking one)
  ctx.beginPath();
  ctx.moveTo(8, armY);
  if (guard) { ctx.lineTo(20, armY - 20); }
  else if (attacking) {
    const mv = f.attack ? f.attack.move : (f.jurus ? f.jurus.def.beats[f.jurus.beat] : null);
    if (mv && (mv.arc === 'sweep' || mv.arc === 'kick' || mv.arc === 'flying-kick')) {
      ctx.lineTo(10 + reach * 0.4, armY + 26); // leg extended instead
    } else {
      ctx.lineTo(10 + reach, armY - 2);
    }
  } else if (win) { ctx.lineTo(16, armY - 34); }
  else { ctx.lineTo(22, armY + 6); }
  ctx.stroke();
  // extended leg for kicks / sweeps
  if (attacking) {
    const mv = f.attack ? f.attack.move : (f.jurus ? f.jurus.def.beats[f.jurus.beat] : null);
    if (mv && (mv.arc === 'kick' || mv.arc === 'flying-kick' || mv.arc === 'sweep')) {
      const ph = f.attack ? f.attack.phase : f.jurus.phase;
      const ext = ph === 'active' ? 1 : ph === 'startup' ? 0.4 : 0.25;
      ctx.strokeStyle = pants;
      ctx.lineWidth = 16;
      const legTipX = 10 + mv.reach * 0.6 * ext;
      const legTipY = mv.arc === 'sweep' ? -2 : -legH + 26;
      ctx.beginPath();
      ctx.moveTo(8, -legH + 8);
      ctx.lineTo(legTipX, legTipY);
      ctx.stroke();
      // foot block at the tip so the extended leg reads as a leg, not a line
      ctx.fillStyle = pants;
      ctx.beginPath(); ctx.arc(legTipX, legTipY, 8, 0, Math.PI * 2); ctx.fill();
    }
  }
  // stance colour ring under the fighter
  ctx.restore();
  ctx.save();
  ctx.translate(x, y + 4);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = info.color;
  ctx.beginPath(); ctx.ellipse(0, 0, 34 * s, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // circling stars over a knocked-out fighter
  if (down) {
    ctx.save();
    ctx.translate(x, y - h * 0.55);
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 3; i++) {
      const a = t * 2.4 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 26;
      const sy = Math.sin(a) * 7 - 8;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // floating move name
  if (f.lastMoveName && performance.now() - f.lastMoveAt < 1100) {    ctx.save();
    ctx.globalAlpha = Math.min(1, (1100 - (performance.now() - f.lastMoveAt)) / 300);
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    const ly = y - h * s - 30;
    ctx.strokeText(f.lastMoveName, x, ly);
    ctx.fillText(f.lastMoveName, x, ly);
    ctx.restore();
  }
}

export function drawFighters(ctx, fighters, t) {
  for (const f of fighters) drawFighter(ctx, f, t);
}

// ---- HUD --------------------------------------------------------------------

export function drawHealthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd166');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

export function drawFlowMeter(ctx, x, y, w, h, frac, ready) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#101a2e';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  ctx.fillStyle = ready ? '#ff9f1c' : '#4cc9f0';
  ctx.fillRect(x, y, fw, h);
  if (ready) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JURUS SIAP!', x + w / 2, y + h - 3);
  }
}

export function drawRoundPips(ctx, cx, y, wins, total) {
  for (let i = 0; i < total; i++) {
    ctx.beginPath();
    ctx.arc(cx + (i - (total - 1) / 2) * 22, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.stroke();
  }
}
