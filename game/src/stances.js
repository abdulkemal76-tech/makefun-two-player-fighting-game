// stances.js — the stance + Flow / Jurus system for Silat Senja.
// Every stance is a fighting posture with its own reach, speed, damage and
// move set. Flow is earned by landing hits in rhythm; a full Flow meter
// unlocks a fighter's signature Jurus. Whiffing a Jurus drains Flow and
// leaves the fighter open, so timing is everything.

export const STANCES = ['rendah', 'tengah', 'tinggi'];

export const STANCE_INFO = {
  rendah: {
    id: 'rendah',
    name: 'Kuda-Kuda Rendah',
    short: 'RENDAH',
    // Low horse stance: deep crouch, long sweeping reach, slow recovery.
    walkSpeed: 150,
    height: 0.78,
    crouch: 0.30,
    color: '#ffd166',
    blurb: 'Sapu panjang, lambat',
  },
  tengah: {
    id: 'tengah',
    name: 'Kuda-Kuda Tengah',
    short: 'TENGAH',
    // Balanced middle stance: the all-rounder.
    walkSpeed: 210,
    height: 0.92,
    crouch: 0.12,
    color: '#f4f1de',
    blurb: 'Seimbang, cepat pulih',
  },
  tinggi: {
    id: 'tinggi',
    name: 'Kuda-Kuda Tinggi',
    short: 'TINGGI',
    // High stance: upright, fast close strikes, short reach.
    walkSpeed: 265,
    height: 1.0,
    crouch: 0.0,
    color: '#ff8fa3',
    blurb: 'Pukulan cepat, dekat',
  },
};

// Moves are keyed by stance, then by attack button.
//   reach: px from the fighter's front edge the hitbox extends
//   damage: health points removed on a clean hit (health is 100)
//   startup: frames before the hit lands (60fps)
//   active: frames the hitbox stays live
//   recovery: frames before the fighter can act again
//   flow: Flow points gained on a landed hit (0-100 scale)
//   knockback: px the victim is pushed
//   kind: 'high' | 'mid' | 'low' — a low sweep beats a standing block
export const MOVES = {
  rendah: {
    light: { name: 'Sapu Kaki', kind: 'low', reach: 96, damage: 6, startup: 9, active: 5, recovery: 16, flow: 9, knockback: 70, arc: 'sweep' },
    heavy: { name: 'Tendangan Sapu', kind: 'low', reach: 118, damage: 11, startup: 15, active: 6, recovery: 26, flow: 14, knockback: 170, arc: 'sweep' },
  },
  tengah: {
    light: { name: 'Pukulan Lurus', kind: 'mid', reach: 74, damage: 6, startup: 6, active: 4, recovery: 12, flow: 9, knockback: 60, arc: 'punch' },
    heavy: { name: 'Tendangan Depan', kind: 'mid', reach: 92, damage: 10, startup: 12, active: 5, recovery: 22, flow: 13, knockback: 150, arc: 'kick' },
  },
  tinggi: {
    light: { name: 'Sikut Kilat', kind: 'high', reach: 58, damage: 5, startup: 4, active: 3, recovery: 9, flow: 8, knockback: 45, arc: 'elbow' },
    heavy: { name: 'Tendangan Melayang', kind: 'high', reach: 70, damage: 12, startup: 10, active: 5, recovery: 24, flow: 15, knockback: 190, arc: 'flying-kick' },
  },
};

// Signature Jurus: one per fighter, unlocked at full Flow (100).
// A Jurus is a three-beat combination: sweep, launch, slam. It deals big
// damage and throws the victim across the stage — but if the opening sweep
// whiffs, the whole Jurus is spent: Flow drains to zero and the fighter
// stands open for a long recovery.
export const JURUS = {
  bara: {
    id: 'bara',
    name: 'Jurus Harimau',
    fighter: 'Bara',
    beats: [
      { name: 'Cakar Harimau', kind: 'low', reach: 120, damage: 10, startup: 10, active: 5, knockback: 60, arc: 'sweep' },
      { name: 'Terjang Harimau', kind: 'mid', reach: 140, damage: 12, startup: 8, active: 5, knockback: 100, arc: 'kick' },
      { name: 'Banting Harimau', kind: 'mid', reach: 150, damage: 16, startup: 10, active: 6, knockback: 420, arc: 'throw' },
    ],
    recovery: 48,
    whiffRecovery: 70,
    flowCost: 100,
  },
  bayu: {
    id: 'bayu',
    name: 'Jurus Garuda',
    fighter: 'Bayu',
    beats: [
      { name: 'Sayap Garuda', kind: 'high', reach: 120, damage: 9, startup: 8, active: 4, knockback: 60, arc: 'elbow' },
      { name: 'Terbang Garuda', kind: 'high', reach: 140, damage: 13, startup: 8, active: 5, knockback: 100, arc: 'flying-kick' },
      { name: 'Hempas Garuda', kind: 'mid', reach: 150, damage: 17, startup: 11, active: 6, knockback: 460, arc: 'throw' },
    ],
    recovery: 48,
    whiffRecovery: 70,
    flowCost: 100,
  },
};

export const FLOW_MAX = 100;
// Landing hits close together keeps a rhythm chain; the chain multiplies
// Flow gain slightly, rewarding aggressive, rhythmic play.
export const FLOW_RHYTHM_WINDOW_MS = 900;
export const FLOW_RHYTHM_BONUS = 0.35;

// Stance switching: a short stance-change animation; switching mid-fight is
// a commitment, so a careless switch can be punished.
export const STANCE_SWITCH_FRAMES = 10;

export function stanceAt(index) {
  const i = ((index % STANCES.length) + STANCES.length) % STANCES.length;
  return STANCES[i];
}

export function moveFor(stanceId, button) {
  const set = MOVES[stanceId] || MOVES.tengah;
  return set[button] || set.light;
}

export function nextStanceIndex(current, direction) {
  return ((current + direction) % STANCES.length + STANCES.length) % STANCES.length;
}
