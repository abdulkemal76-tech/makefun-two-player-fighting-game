// fighters.js — fighter state, movement, attacks, blocking and Jurus.
// A fighter is a plain state object; the game loop in game.js advances it
// every frame. All drawing lives in stage.js; all sound in audio.js.

import {
  STANCES, STANCE_INFO, MOVES, JURUS, FLOW_MAX,
  FLOW_RHYTHM_WINDOW_MS, FLOW_RHYTHM_BONUS,
  STANCE_SWITCH_FRAMES, stanceAt, moveFor, nextStanceIndex,
} from './stances.js';

export const FIGHTER_DEFS = {
  bara: {
    id: 'bara',
    name: 'Bara',
    title: 'Si Api Senja',
    sash: '#e63946',
    sashDark: '#a4161a',
    skin: '#a06a42',
    pants: '#3d348b',
    trim: '#ffb703',
    jurus: JURUS.bara,
    intro: 'Api yang tak pernah padam.',
  },
  bayu: {
    id: 'bayu',
    name: 'Bayu',
    title: 'Si Angin Malam',
    sash: '#4361ee',
    sashDark: '#1d3557',
    skin: '#7d5233',
    pants: '#274c77',
    trim: '#90e0ef',
    jurus: JURUS.bayu,
    intro: 'Angin yang tak terlihat datang.',
  },
};

export const MAX_HEALTH = 100;
export const WALK_BOUNDS = { left: 90, right: 1190 };
export const GROUND_Y = 648;

export function createFighter(defId, x, facing) {
  const def = FIGHTER_DEFS[defId];
  return {
    defId,
    def,
    x,
    y: GROUND_Y,
    vx: 0,
    facing, // 1 = faces right, -1 = faces left
    stanceIndex: 1, // starts in Tengah
    stance: 'tengah',
    stanceTimer: 0,
    health: MAX_HEALTH,
    flow: 0,
    flowChain: 0,
    lastHitAt: 0,
    state: 'idle', // idle | walk | attack | jurus | hurt | blockstun | down | win | ko
    stateTimer: 0,
    attack: null, // active move record {move, phase, hasHit, ...}
    jurus: null, // active jurus record {beat, phase, hasHit, ...}
    blocking: false,
    airborne: false,
    vy: 0,
    hitFlash: 0,
    roundsWon: 0,
    // animation clock, advances with the fighter's own motion
    animClock: 0,
    walkPhase: 0,
    // last move name shown as a floating label
    lastMoveName: '',
    lastMoveAt: 0,
  };
}

export function stanceInfoOf(f) {
  return STANCE_INFO[f.stance];
}

export function fighterHeight(f) {
  return 165 * stanceInfoOf(f).height;
}

export function fighterWidth() {
  return 64;
}

// ---- stance switching -------------------------------------------------------

export function switchStance(f, direction) {
  if (f.state !== 'idle' && f.state !== 'walk') return false;
  const next = nextStanceIndex(f.stanceIndex, direction);
  if (next === f.stanceIndex) return false;
  f.stanceIndex = next;
  f.stance = stanceAt(next);
  f.state = 'stance';
  f.stateTimer = STANCE_SWITCH_FRAMES;
  return true;
}

// ---- movement ---------------------------------------------------------------

export function applyMovement(f, moveDir, dt) {
  // moveDir: -1, 0, 1. Blocking holds the fighter still.
  if (f.state === 'down' || f.state === 'ko' || f.state === 'win') return;
  if (f.state === 'attack' || f.state === 'jurus' || f.state === 'hurt' || f.state === 'blockstun' || f.state === 'stance') {
    f.vx = 0;
    return;
  }
  const speed = stanceInfoOf(f).walkSpeed;
  f.vx = moveDir * speed;
  f.x += f.vx * dt;
  f.x = Math.max(WALK_BOUNDS.left, Math.min(WALK_BOUNDS.right, f.x));
  if (moveDir !== 0) {
    f.state = 'walk';
    f.walkPhase += dt * 11;
  } else if (f.state === 'walk') {
    f.state = 'idle';
  }
}

export function startBlock(f, holdingBack) {
  f.blocking = holdingBack && (f.state === 'idle' || f.state === 'walk');
}

// ---- attacks ----------------------------------------------------------------

export function startAttack(f, button) {
  if (f.state !== 'idle' && f.state !== 'walk') return null;
  const move = moveFor(f.stance, button);
  f.state = 'attack';
  f.stateTimer = 0;
  f.attack = {
    move,
    button,
    phase: 'startup',
    phaseTimer: 0,
    hasHit: false,
    whiffed: false,
  };
  f.lastMoveName = move.name;
  f.lastMoveAt = performance.now();
  return move;
}

// ---- Jurus ------------------------------------------------------------------

export function canUseJurus(f) {
  return f.flow >= FLOW_MAX && (f.state === 'idle' || f.state === 'walk');
}

export function startJurus(f) {
  if (!canUseJurus(f)) return null;
  const jurus = f.def.jurus;
  f.state = 'jurus';
  f.stateTimer = 0;
  f.flow = 0; // spent up front: a whiff still costs everything
  f.jurus = { def: jurus, beat: 0, phase: 'startup', phaseTimer: 0, hasHit: false, anyHit: false };
  f.lastMoveName = jurus.name;
  f.lastMoveAt = performance.now();
  return jurus;
}

function advanceAttackPhase(f, dtFrames) {
  const atk = f.attack;
  const move = atk.move;
  atk.phaseTimer += dtFrames;
  if (atk.phase === 'startup' && atk.phaseTimer >= move.startup) {
    atk.phase = 'active';
    atk.phaseTimer = 0;
  } else if (atk.phase === 'active' && atk.phaseTimer >= move.active) {
    atk.phase = 'recovery';
    atk.phaseTimer = 0;
    atk.whiffed = !atk.hasHit;
  } else if (atk.phase === 'recovery' && atk.phaseTimer >= move.recovery) {
    f.attack = null;
    f.state = 'idle';
  }
}

function advanceJurusPhase(f, dtFrames) {
  const j = f.jurus;
  const beat = j.def.beats[j.beat];
  j.phaseTimer += dtFrames;
  if (j.phase === 'startup' && j.phaseTimer >= beat.startup) {
    j.phase = 'active';
    j.phaseTimer = 0;
  } else if (j.phase === 'active' && j.phaseTimer >= beat.active) {
    if (j.beat < j.def.beats.length - 1) {
      // Next beat only chains if the current one connected; a whiffed beat
      // ends the Jurus early and leaves the fighter open.
      if (j.hasHit) {
        j.beat += 1;
        j.phase = 'startup';
        j.phaseTimer = 0;
        j.hasHit = false;
      } else {
        endJurusWhiff(f);
      }
    } else {
      j.phase = 'recovery';
      j.phaseTimer = 0;
    }
  } else if (j.phase === 'recovery' && j.phaseTimer >= j.def.recovery) {
    f.jurus = null;
    f.state = 'idle';
  }
}

function endJurusWhiff(f) {
  f.jurus = null;
  f.state = 'hurt';
  f.stateTimer = f.def.jurus.whiffRecovery;
  f.lastMoveName = 'Jurus Gagal!';
  f.lastMoveAt = performance.now();
}

// ---- taking a hit -----------------------------------------------------------

export function activeHitbox(f) {
  // Returns the current live hitbox {x0, x1, y0, y1, move} or null.
  let move = null;
  if (f.state === 'attack' && f.attack && f.attack.phase === 'active') move = f.attack.move;
  if (f.state === 'jurus' && f.jurus && f.jurus.phase === 'active') move = f.jurus.def.beats[f.jurus.beat];
  if (!move) return null;
  const front = f.x + f.facing * (fighterWidth() / 2);
  const x0 = f.facing > 0 ? front : front - move.reach;
  const x1 = f.facing > 0 ? front + move.reach : front;
  const h = fighterHeight(f);
  const yTop = move.kind === 'low' ? GROUND_Y - 42 : GROUND_Y - h - 6;
  const yBottom = GROUND_Y - 4;
  return { x0, x1, y0: yTop, y1: yBottom, move, kind: move.kind };
}

export function hurtbox(f) {
  const h = fighterHeight(f);
  const w = fighterWidth();
  return { x0: f.x - w / 2, x1: f.x + w / 2, y0: f.y - h, y1: f.y };
}

export function takeHit(f, move, attacker, now) {
  // Returns 'blocked' | 'hit' | 'ko'.
  const isLow = move.kind === 'low';
  const blocked = f.blocking && !isLow;
  if (blocked) {
    f.state = 'blockstun';
    f.stateTimer = 10;
    f.x -= f.facing * 8;
    f.x = Math.max(WALK_BOUNDS.left, Math.min(WALK_BOUNDS.right, f.x));
    return 'blocked';
  }
  f.health = Math.max(0, f.health - move.damage);
  f.state = 'hurt';
  f.stateTimer = move.damage >= 12 ? 16 : 11;
  f.hitFlash = 6;
  f.vx = 0;
  // Flow for the attacker: rhythm chain rewards quick successive hits.
  const gap = now - attacker.lastHitAt;
  attacker.flowChain = gap < FLOW_RHYTHM_WINDOW_MS ? attacker.flowChain + 1 : 0;
  attacker.lastHitAt = now;
  const bonus = 1 + Math.min(attacker.flowChain, 4) * FLOW_RHYTHM_BONUS;
  attacker.flow = Math.min(FLOW_MAX, attacker.flow + move.flow * bonus);
  if (f.health <= 0) {
    f.state = 'down';
    f.stateTimer = 0;
    return 'ko';
  }
  return 'hit';
}

export function applyKnockback(f, amount, direction) {
  f.x += direction * amount;
  f.x = Math.max(WALK_BOUNDS.left, Math.min(WALK_BOUNDS.right, f.x));
}

// ---- per-frame update --------------------------------------------------------

export function updateFighter(f, dt) {
  const dtFrames = dt * 60;
  f.animClock += dt;
  if (f.hitFlash > 0) f.hitFlash -= dtFrames;
  if (f.state === 'attack' && f.attack) advanceAttackPhase(f, dtFrames);
  else if (f.state === 'jurus' && f.jurus) advanceJurusPhase(f, dtFrames);
  else if (f.state === 'hurt' || f.state === 'blockstun') {
    f.stateTimer -= dtFrames;
    if (f.stateTimer <= 0) f.state = 'idle';
  } else if (f.state === 'stance') {
    f.stateTimer -= dtFrames;
    if (f.stateTimer <= 0) f.state = 'idle';
  }
  // Keep fighters facing each other is handled by game.js.
}

export function resetFighterForRound(f, x, facing) {
  f.x = x;
  f.y = GROUND_Y;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.stanceIndex = 1;
  f.stance = 'tengah';
  f.health = MAX_HEALTH;
  f.flow = 0;
  f.flowChain = 0;
  f.state = 'idle';
  f.stateTimer = 0;
  f.attack = null;
  f.jurus = null;
  f.blocking = false;
  f.airborne = false;
  f.hitFlash = 0;
  f.lastMoveName = '';
}
