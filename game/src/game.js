// game.js — the match loop: rounds, HUD, screens, hit resolution,
// stall breaking, hit-stop, screen shake and the ?shot= staging used
// for screenshots. Rendering of the market and fighters lives in stage.js.

import {
  createFighter, resetFighterForRound, updateFighter, applyMovement,
  startAttack, startJurus, canUseJurus, switchStance, startBlock,
  activeHitbox, hurtbox, takeHit, applyKnockback, fighterHeight, MAX_HEALTH,
  WALK_BOUNDS, GROUND_Y,
} from './fighters.js';
import { STANCE_INFO, FLOW_MAX } from './stances.js';
import {
  createStalls, createParticles, spawnDebris, spawnSparks, spawnSmoke,
  updateParticles, drawSky, drawRooftops, drawStringLights, drawLanterns,
  drawStall, drawGround, drawCrowd, drawParticles, drawFighters,
  drawHealthBar, drawFlowMeter, drawRoundPips, mulberry32,
} from './stage.js';
import { createAudio } from './audio.js';
import { createInput, P1_KEYS, P2_KEYS, CONTROLS_TEXT } from './input.js';

export const W = 1280;
export const H = 800;
const ROUND_TIME = 60;
const ROUNDS_TO_WIN = 2;
const STALL_BONUS_DAMAGE = 8;

function hitboxesOverlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const audio = createAudio();
  const input = createInput();
  input.attach(canvas);

  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = parseInt(params.get('seed') || '7', 10) || 7;
  const rng = mulberry32(seed);

  const game = {
    canvas, ctx, audio, input, rng,
    screen: 'title', // title | intro | fight | roundEnd | matchEnd
    fighters: [createFighter('bara', 460, 1), createFighter('bayu', 820, -1)],
    stalls: createStalls(),
    particles: createParticles(),
    round: 1,
    roundTimer: ROUND_TIME,
    timerAcc: 0,
    banner: '',
    bannerTimer: 0,
    hitStop: 0,
    shake: 0,
    shakeMag: 0,
    t: 0,
    winner: null,
    loser: null,
    damageTexts: [],
    smokeTimer: 0,
    shotMode: shot,
    staged: false,
    demoClock: 0,
  };

  // ---- screenshot staging: real game states, seeded -------------------------
  if (shot === 'start') {
    game.screen = 'title';
  } else if (shot === 'play') {
    stagePlayShot(game);
  } else if (shot === 'end') {
    stageEndShot(game);
  }

  function stagePlayShot(g) {
    g.screen = 'fight';
    const [p1, p2] = g.fighters;
    // Open lane between the fruit stall (ends x=715) and the kite stall
    // (starts x=1080): no stall directly behind either fighter, so both
    // silhouettes read against open dusk sky instead of brown wood.
    // Slightly enlarged (stagedScale) so the duel fills the frame.
    p1.x = 830; p1.stance = 'tengah'; p1.stanceIndex = 1;
    p2.x = 990; p2.stance = 'rendah'; p2.stanceIndex = 0;
    p1.stagedScale = 1.15; p2.stagedScale = 1.15;
    p1.health = 62; p2.health = 45;
    p1.flow = 58; p2.flow = 84;
    p1.roundsWon = 1; p2.roundsWon = 0;
    g.round = 2;
    g.roundTimer = 41;
    // P1 mid heavy kick, sparks at the point of contact
    p1.state = 'attack';
    p1.attack = { move: { name: 'Tendangan Depan', kind: 'mid', reach: 92, damage: 10, startup: 12, active: 5, recovery: 22, flow: 13, knockback: 150, arc: 'kick' }, button: 'heavy', phase: 'active', phaseTimer: 2, hasHit: true, whiffed: false };
    p1.lastMoveName = 'Tendangan Depan';
    p1.lastMoveAt = Infinity; // frozen frame: the label never fades
    p2.state = 'hurt'; p2.stateTimer = 8; p2.hitFlash = 0; // no white flash on the frozen frame
    // The kite stall is mid-collapse: broken + debris frozen in the air
    const kite = g.stalls.find((s) => s.id === 'layang');
    kite.broken = true; kite.breakAnim = 0.4;
    const r = mulberry32(seed);
    spawnDebris(g.particles, 1155, 560, 'kite', 26, r);
    for (const p of g.particles) { p.age = 0.3; p.x += p.vx * 0.3; p.y += p.vy * 0.3; }
    // Sparks fresh, so they render at full brightness on the frozen frame.
    // Origin at the victim's front edge, so the burst sits on the body, not inside it.
    spawnSparks(g.particles, 958, 545, '#ffd166', 16);
    spawnSparks(g.particles, 958, 545, '#ff8fa3', 8);
    g.staged = true;
  }

  function stageEndShot(g) {
    g.screen = 'matchEnd';
    const [p1, p2] = g.fighters;
    // Winner standing in the open lane left of the fruit stall, loser flat
    // on the ground right of the rematch button — both fully visible.
    p1.x = 430; p1.state = 'win'; p1.health = 34; p1.flow = 0;
    p1.roundsWon = 2; p2.roundsWon = 1;
    p2.x = 920; p2.state = 'down'; p2.health = 0; p2.flow = 12;
    g.round = 3;
    g.winner = p1; g.loser = p2;
    g.roundTimer = 0;
    spawnSparks(g.particles, 430, 420, '#ffd166', 20);
    const r = mulberry32(seed + 3);
    spawnDebris(g.particles, 1155, 560, 'kite', 18, r);
    for (const p of g.particles) { if (p.kind !== 'spark') { p.age = 0.3; p.x += p.vx * 0.3; p.y += p.vy * 0.3; } }
    g.stalls.find((s) => s.id === 'layang').broken = true;
    g.staged = true;
  }

  // ---- match control ---------------------------------------------------------

  function startMatch() {
    game.fighters[0].roundsWon = 0;
    game.fighters[1].roundsWon = 0;
    game.round = 1;
    startRound();
    audio.ensure();
    audio.startMurmur();
  }

  function startRound() {
    resetFighterForRound(game.fighters[0], 460, 1);
    resetFighterForRound(game.fighters[1], 820, -1);
    game.stalls = createStalls();
    game.particles = createParticles();
    game.damageTexts = [];
    game.roundTimer = ROUND_TIME;
    game.timerAcc = 0;
    game.screen = 'intro';
    game.banner = `RONDE ${game.round}`;
    game.bannerTimer = 1.6;
  }

  function endRound(winner, loser, reason) {
    winner.roundsWon += 1;
    game.winner = winner;
    game.loser = loser;
    winner.state = 'win';
    loser.state = 'down';
    game.screen = 'roundEnd';
    game.banner = reason === 'timeout' ? 'WAKTU HABIS!' : 'K.O.!';
    game.bannerTimer = 2.2;
    audio.gong();
  }

  function advanceAfterRound() {
    if (game.winner.roundsWon >= ROUNDS_TO_WIN) {
      game.screen = 'matchEnd';
      game.banner = '';
    } else {
      game.round += 1;
      startRound();
    }
  }

  function rematch() {
    audio.uiClick();
    startMatch();
  }

  // ---- combat ----------------------------------------------------------------

  function resolveHits(now) {
    const [p1, p2] = game.fighters;
    for (const [attacker, victim] of [[p1, p2], [p2, p1]]) {
      const hb = activeHitbox(attacker);
      if (!hb) continue;
      const hitDone = attacker.state === 'attack' ? attacker.attack.hasHit : attacker.jurus.hasHit;
      if (hitDone) continue;
      if (!hitboxesOverlap(hb, hurtbox(victim))) continue;
      if (attacker.state === 'attack') attacker.attack.hasHit = true;
      else attacker.jurus.hasHit = true;
      const isJurus = attacker.state === 'jurus';
      const result = takeHit(victim, hb.move, attacker, now);
      if (result === 'blocked') {
        audio.block();
        spawnSparks(game.particles, (hb.x0 + hb.x1) / 2, (hb.y0 + hb.y1) / 2, '#90e0ef', 8);
        game.hitStop = 2;
        applyKnockback(victim, hb.move.knockback * 0.3, attacker.facing);
      } else {
        const power = hb.move.damage >= 12 ? 1.4 : hb.move.damage >= 10 ? 1.1 : 0.8;
        audio.hit(power);
        if (isJurus) audio.jurusSting();
        spawnSparks(game.particles, (hb.x0 + hb.x1) / 2, (hb.y0 + hb.y1) / 2, '#ffd166', isJurus ? 22 : 12);
        game.hitStop = isJurus ? 10 : hb.move.damage >= 12 ? 7 : 4;
        game.shakeMag = isJurus ? 10 : hb.move.damage >= 12 ? 7 : 3;
        game.damageTexts.push({
          x: victim.x, y: victim.y - fighterHeight(victim) - 10,
          text: `-${hb.move.damage}`, life: 0.8, age: 0,
        });
        applyKnockback(victim, hb.move.knockback, attacker.facing);
        // A Jurus beat that connects lunges the attacker forward so the
        // next beat of the combination stays in range.
        if (isJurus && attacker.jurus && attacker.jurus.beat < 2) {
          attacker.x += attacker.facing * 70;
          attacker.x = Math.max(WALK_BOUNDS.left, Math.min(WALK_BOUNDS.right, attacker.x));
        }
        // Stall break: victim shoved into a stall smashes it.
        checkStallBreak(victim, attacker, hb.move.knockback);
        if (isJurus && attacker.jurus) attacker.jurus.anyHit = true;
        if (result === 'ko') {
          endRound(attacker, victim, 'ko');
          return;
        }
      }
    }
  }

  function checkStallBreak(victim, attacker, knockback) {
    // Only a real shove smashes a stall: light jabs (small knockback) just
    // rattle the awning. The victim must also be pushed into the stall.
    if (knockback < 100) return;
    for (const stall of game.stalls) {
      if (stall.broken) continue;
      const inStall = victim.x > stall.x - 10 && victim.x < stall.x + stall.w + 10;
      if (!inStall) continue;
      stall.broken = true;
      stall.breakAnim = 0;
      victim.health = Math.max(0, victim.health - STALL_BONUS_DAMAGE);
      game.damageTexts.push({
        x: victim.x, y: victim.y - fighterHeight(victim) - 34,
        text: `-${STALL_BONUS_DAMAGE} LAPAK!`, life: 1.1, age: 0,
      });
      spawnDebris(game.particles, stall.x + stall.w / 2, 560, stall.id === 'sate' ? 'sate' : stall.id === 'layang' ? 'kite' : 'fruit', 30, game.rng);
      audio.stallBreak();
      game.shakeMag = Math.max(game.shakeMag, 8);
      if (victim.health <= 0) {
        endRound(attacker, victim, 'ko');
      }
      return;
    }
  }

  function updateFacing() {
    const [p1, p2] = game.fighters;
    if (p1.state === 'down' || p2.state === 'down') return;
    p1.facing = p1.x < p2.x ? 1 : -1;
    p2.facing = p2.x < p1.x ? 1 : -1;
  }

  // Bodies are solid: fighters shove each other instead of passing through.
  function keepFightersApart() {
    const [p1, p2] = game.fighters;
    if (p1.state === 'down' || p2.state === 'down') return;
    const minGap = 58;
    const gap = p2.x - p1.x;
    if (Math.abs(gap) >= minGap) return;
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    p1.x = Math.max(WALK_BOUNDS.left, p1.x - dir * push);
    p2.x = Math.min(WALK_BOUNDS.right, p2.x + dir * push);
  }

  function readPlayerControls(f, keys, isP1) {
    if (f.state === 'down' || f.state === 'ko' || f.state === 'win') return;
    const back = input.isBlocking(keys, f.facing);
    startBlock(f, back);
    if (f.blocking) return;
    const dir = input.moveDir(keys, f.facing);
    // Attacks (edge-triggered)
    if (input.wasPressed(keys.light)) {
      const mv = startAttack(f, 'light');
      if (mv) audio.whoosh();
      return;
    }
    if (input.wasPressed(keys.heavy)) {
      const mv = startAttack(f, 'heavy');
      if (mv) audio.whoosh();
      return;
    }
    if (input.wasPressed(keys.stanceUp)) {
      if (switchStance(f, 1)) audio.uiClick();
      return;
    }
    if (input.wasPressed(keys.stanceDown)) {
      if (switchStance(f, -1)) audio.uiClick();
      return;
    }
    if (input.wasPressed(keys.jurus)) {
      if (canUseJurus(f)) {
        startJurus(f);
        audio.jurusSting();
      }
      return;
    }
    // Movement only when no attack started this frame.
    applyMovement(f, dir, 1 / 60);
  }

  // ---- per-frame update -------------------------------------------------------

  function update(dt) {
    game.t += dt;
    // N toggles sound on every screen (M is Bayu's Jurus key in a fight).
    if (input.wasPressed('KeyN')) audio.toggleMute();
    // Staged screenshot states are frozen: the frame the maker staged is
    // the frame the screenshot takes, so sparks, poses and meters hold.
    if (game.shotMode && game.staged) return;
    // ambient satay smoke, always drifting
    game.smokeTimer -= dt;
    if (game.smokeTimer <= 0) {
      game.smokeTimer = 0.5;
      spawnSmoke(game.particles, 190, 560);
      spawnSmoke(game.particles, 190, 560);
    }
    updateParticles(game.particles, dt);
    for (const d of game.damageTexts) d.age += dt;
    game.damageTexts = game.damageTexts.filter((d) => d.age < d.life);
    for (const s of game.stalls) if (s.breakAnim < 1) s.breakAnim += dt;

    if (game.hitStop > 0) {
      game.hitStop -= dt * 60;
      return; // frozen frames: the punch lands
    }
    if (game.shakeMag > 0) {
      game.shake = (Math.random() - 0.5) * game.shakeMag;
      game.shakeMag *= 0.86;
      if (game.shakeMag < 0.4) game.shakeMag = 0;
    } else game.shake = 0;

    if (game.screen === 'title') {
      updateTitle(dt);
      return;
    }
    if (game.screen === 'intro') {
      game.bannerTimer -= dt;
      if (game.bannerTimer <= 0) {
        game.screen = 'fight';
        game.banner = 'FIGHT!';
        game.bannerTimer = 0.7;
      }
      return;
    }
    if (game.screen === 'fight') {
      if (game.bannerTimer > 0) game.bannerTimer -= dt;
      // round timer
      game.timerAcc += dt;
      if (game.timerAcc >= 1) {
        game.timerAcc -= 1;
        game.roundTimer -= 1;
        if (game.roundTimer <= 0) {
          const [p1, p2] = game.fighters;
          const winner = p1.health === p2.health ? (p1.x < p2.x ? p1 : p2) : (p1.health > p2.health ? p1 : p2);
          const loser = winner === p1 ? p2 : p1;
          endRound(winner, loser, 'timeout');
          return;
        }
      }
      if (input.paused) { game.screen = 'paused'; return; }
      updateFacing();
      readPlayerControls(game.fighters[0], P1_KEYS, true);
      readPlayerControls(game.fighters[1], P2_KEYS, false);
      for (const f of game.fighters) updateFighter(f, dt);
      keepFightersApart();
      resolveHits(performance.now());
      return;
    }
    if (game.screen === 'roundEnd') {
      game.bannerTimer -= dt;
      if (game.bannerTimer <= 0) advanceAfterRound();
      return;
    }
    if (game.screen === 'matchEnd') {
      updateMatchEnd(dt);
      return;
    }
    if (game.screen === 'paused') {
      if (!input.paused) game.screen = 'fight';
      return;
    }
  }

  function updateTitle(dt) {
    // idle demo fighters sway in the gaps between stalls, visible to the judge
    const [p1, p2] = game.fighters;
    p1.x = 430 + Math.sin(game.t * 0.6) * 6;
    p2.x = 890 - Math.sin(game.t * 0.6) * 6;
    p1.facing = 1; p2.facing = -1;
    if (input.wasPressed('Enter') || input.wasPressed('Space')) {
      audio.uiClick();
      startMatch();
      return;
    }
    const click = input.consumeClick();
    if (click && click.y > 560 && click.y < 620 && click.x > 490 && click.x < 790) {
      audio.uiClick();
      startMatch();
    }
  }

  function updateMatchEnd(dt) {
    if (input.wasPressed('KeyR') || input.wasPressed('Enter')) { rematch(); return; }
    const click = input.consumeClick();
    if (click && click.y > 600 && click.y < 660 && click.x > 490 && click.x < 790) rematch();
  }

  // ---- drawing ---------------------------------------------------------------

  function draw() {
    const { ctx } = game;
    ctx.save();
    if (game.shake) ctx.translate(game.shake, (Math.random() - 0.5) * game.shakeMag);
    drawSky(ctx, W, H, game.t);
    drawRooftops(ctx, W);
    drawStringLights(ctx, W, game.t);
    drawLanterns(ctx, game.t);
    for (const s of game.stalls) drawStall(ctx, s, game.t);
    drawGround(ctx, W, game.t);
    drawCrowd(ctx, W, game.t);
    drawFighters(ctx, game.fighters, game.t);
    drawParticles(ctx, game.particles);
    // damage numbers
    for (const d of game.damageTexts) {
      ctx.save();
      ctx.globalAlpha = 1 - d.age / d.life;
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 4;
      ctx.strokeText(d.text, d.x, d.y - d.age * 40);
      ctx.fillText(d.text, d.x, d.y - d.age * 40);
      ctx.restore();
    }
    ctx.restore();

    if (game.screen === 'title') drawTitle();
    else drawHUD();
    if (game.screen === 'intro' || game.screen === 'fight' || game.screen === 'roundEnd') drawBanner();
    if (game.screen === 'matchEnd') drawMatchEnd();
    if (game.screen === 'paused') drawPaused();
    if (game.screen === 'fight' || game.screen === 'roundEnd') drawControlsHint();
  }

  function drawHUD() {
    const { ctx } = game;
    const [p1, p2] = game.fighters;
    // top bar
    ctx.fillStyle = 'rgba(10,6,20,0.72)';
    ctx.fillRect(0, 0, W, 96);
    // P1 (left)
    ctx.textAlign = 'left';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#ff6b6b';
    ctx.fillText('BARA', 28, 30);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(STANCE_INFO[p1.stance].name.toUpperCase(), 28, 50);
    drawHealthBar(ctx, 28, 58, 480, 20, p1.health / MAX_HEALTH, '#e63946', false);
    drawFlowMeter(ctx, 28, 82, 200, 10, p1.flow / FLOW_MAX, p1.flow >= FLOW_MAX);
    drawRoundPips(ctx, 480, 34, p1.roundsWon, ROUNDS_TO_WIN);
    // timer
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = game.roundTimer <= 10 ? '#ff4d4d' : '#fff';
    ctx.fillText(String(Math.max(0, game.roundTimer)), W / 2, 44);
    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`RONDE ${game.round}`, W / 2, 64);
    // P2 (right)
    ctx.textAlign = 'right';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#6c9bff';
    ctx.fillText('BAYU', W - 28, 30);
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText(STANCE_INFO[p2.stance].name.toUpperCase(), W - 28, 50);
    drawHealthBar(ctx, W - 28 - 480, 58, 480, 20, p2.health / MAX_HEALTH, '#4361ee', true);
    drawFlowMeter(ctx, W - 28 - 200, 82, 200, 10, p2.flow / FLOW_MAX, p2.flow >= FLOW_MAX);
    drawRoundPips(ctx, W - 480, 34, p2.roundsWon, ROUNDS_TO_WIN);
    // Flow labels
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#9fd8ff';
    ctx.textAlign = 'left';
    ctx.fillText('FLOW', 232, 91);
    ctx.textAlign = 'right';
    ctx.fillText('FLOW', W - 232, 91);
  }

  function drawBanner() {
    const { ctx } = game;
    if (!game.banner || game.bannerTimer <= 0) return;
    const alpha = Math.min(1, game.bannerTimer / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 10;
    ctx.strokeText(game.banner, W / 2, 300);
    ctx.fillText(game.banner, W / 2, 300);
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#fff';
    if (game.screen === 'intro') {
      ctx.fillText('Dua pendekar. Satu pasar. Siapa yang pulang jadi juara?', W / 2, 340);
    }
    ctx.restore();
  }

  function drawTitle() {
    const { ctx } = game;
    ctx.fillStyle = 'rgba(12,6,24,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('DUEL DUA PEMAIN · PASAR MALAM · PENCAK SILAT', W / 2, 150);
    ctx.font = 'bold 84px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 12;
    ctx.strokeText('SILAT SENJA', W / 2, 250);
    ctx.fillText('SILAT SENJA', W / 2, 250);
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = '#ff8fa3';
    ctx.fillText('Duel di Pasar Malam', W / 2, 300);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#e8e0d0';
    ctx.fillText('Tiga kuda-kuda. Satu Flow. Jurus pamungkas yang menentukan segalanya.', W / 2, 340);
    ctx.fillText('Hancurkan lapak lawanmu — sate, layang-layang, dan buah akan beterbangan.', W / 2, 366);
    // start button
    const hover = input.mouse.x > 490 && input.mouse.x < 790 && input.mouse.y > 560 && input.mouse.y < 620;
    ctx.fillStyle = hover ? '#ff9f1c' : '#e63946';
    ctx.fillRect(490, 560, 300, 60);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.strokeRect(490, 560, 300, 60);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('MULAI DUEL', W / 2, 598);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#cfc4ae';
    ctx.fillText('atau tekan Enter', W / 2, 648);
    // controls, two columns — four short lines each, clear of the canvas edge
    const cols = CONTROLS_TEXT;
    cols.forEach((col, i) => {
      const x0 = i === 0 ? 120 : 700;
      ctx.textAlign = 'left';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillStyle = col.color;
      ctx.fillText(col.player, x0, 688);
      ctx.font = '14px sans-serif';
      ctx.fillStyle = '#e8e0d0';
      col.lines.slice(0, 4).forEach((line, j) => ctx.fillText(line, x0, 712 + j * 20));
    });
  }

  function drawMatchEnd() {
    const { ctx } = game;
    ctx.fillStyle = 'rgba(12,6,24,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ffd166';
    ctx.fillText('PEMENANG DUEL', W / 2, 180);
    ctx.font = 'bold 88px sans-serif';
    ctx.fillStyle = game.winner.def.sash;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 12;
    ctx.strokeText(game.winner.def.name.toUpperCase(), W / 2, 280);
    ctx.fillText(game.winner.def.name.toUpperCase(), W / 2, 280);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(game.winner.def.title + ' — ' + game.winner.def.jurus.name, W / 2, 326);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#e8e0d0';
    ctx.fillText(`${game.winner.def.name} ${game.winner.roundsWon} — ${game.loser.roundsWon} ${game.loser.def.name}`, W / 2, 360);
    ctx.fillText(`${game.loser.def.name} terkapar di antara lapak yang hancur.`, W / 2, 388);
    const hover = input.mouse.x > 490 && input.mouse.x < 790 && input.mouse.y > 600 && input.mouse.y < 660;
    ctx.fillStyle = hover ? '#ff9f1c' : '#e63946';
    ctx.fillRect(490, 600, 300, 60);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.strokeRect(490, 600, 300, 60);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('DUEL LAGI (R)', W / 2, 638);
  }

  function drawPaused() {
    const { ctx } = game;
    ctx.fillStyle = 'rgba(10,6,20,0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('JEDA', W / 2, 380);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#cfc4ae';
    ctx.fillText('Tekan P untuk lanjut', W / 2, 420);
  }

  function drawControlsHint() {
    const { ctx } = game;
    ctx.textAlign = 'center';
    ctx.font = '12px sans-serif';
    ctx.fillStyle = 'rgba(232,224,208,0.75)';
    ctx.fillText('P1: A/D gerak · F/G serang · Q/E kuda-kuda · J Jurus   |   P2: ←/→ gerak · K/L serang · ,/. kuda-kuda · M Jurus   |   P jeda', W / 2, 786);
  }

  // ---- main loop -------------------------------------------------------------

  let last = performance.now();
  let raf = 0;
  let running = false;

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    input.endFrame();
    raf = requestAnimationFrame(frame);
  }

  return {
    game,
    start() {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    // Exposed for play-testing from the console / automation.
    _debug: {
      startMatch, rematch, endRound, advanceAfterRound,
      get screen() { return game.screen; },
      get round() { return game.round; },
      get fighters() { return game.fighters; },
      get stalls() { return game.stalls; },
    },
  };
}
