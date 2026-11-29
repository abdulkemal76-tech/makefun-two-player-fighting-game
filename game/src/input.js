// input.js — keyboard + mouse input for both fighters on one keyboard.
// Player 1 (Bara): WASD to move, F light, G heavy, Q/E cycle stance,
//   J for Jurus when Flow is full. Holding S (back when facing right)
//   blocks; holding A blocks when facing left.
// Player 2 (Bayu): Arrow keys to move, K light, L heavy, ,/. cycle stance,
//   M for Jurus. Holding the key away from the opponent blocks.
// Mouse: clicks on on-screen buttons (title, rematch, pause).

export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
  stanceDown: 'KeyQ',
  stanceUp: 'KeyE',
  jurus: 'KeyJ',
};

export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  light: 'KeyK',
  heavy: 'KeyL',
  stanceDown: 'Comma',
  stanceUp: 'Period',
  jurus: 'KeyM',
};

export function createInput() {
  const input = {
    keys: new Set(),
    pressed: new Set(), // edge-triggered: cleared every frame after read
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    paused: false,

    attach(canvas) {
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
        if (!e.repeat) this.pressed.add(e.code);
        this.keys.add(e.code);
        if (e.code === 'KeyP') this.paused = !this.paused;
      });
      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });
      window.addEventListener('blur', () => {
        this.keys.clear();
        this.pressed.clear();
      });
      canvas.addEventListener('mousemove', (e) => {
        const r = canvas.getBoundingClientRect();
        this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
        this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      });
      canvas.addEventListener('click', (e) => {
        const r = canvas.getBoundingClientRect();
        this.mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
        this.mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
        this.mouse.clicked = true;
      });
      // Prevent the page from scrolling on space during play.
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') e.preventDefault();
      });
    },

    held(code) {
      return this.keys.has(code);
    },

    wasPressed(code) {
      return this.pressed.has(code);
    },

    consumeClick() {
      if (!this.mouse.clicked) return null;
      this.mouse.clicked = false;
      return { x: this.mouse.clickX, y: this.mouse.clickY };
    },

    endFrame() {
      this.pressed.clear();
    },

    // Movement direction for a player: -1 left, 0 still, 1 right.
    // `facing` decides which key is "back" (for blocking).
    moveDir(keys, facing) {
      const left = this.held(keys.left) ? -1 : 0;
      const right = this.held(keys.right) ? 1 : 0;
      return left + right;
    },

    holdingBack(keys, facing) {
      // Holding away from the opponent = blocking.
      if (facing > 0) return this.held(keys.left);
      return this.held(keys.right);
    },

    // The fighter's facing updates every frame in game.js; this reads the
    // key that is "back" right now.
    isBlocking(keys, facing) {
      return this.holdingBack(keys, facing);
    },
  };
  return input;
}

// Human-readable control lines for the title / help screens.
export const CONTROLS_TEXT = [
  { player: 'BARA  (P1)', color: '#e63946', lines: ['Gerak: A / D', 'Serang: F ringan · G berat', 'Ganti Kuda-Kuda: Q / E', 'Jurus: J (saat Flow penuh)', 'Tahan: tahan tombol menjauh untuk menangkis'] },
  { player: 'BAYU  (P2)', color: '#4361ee', lines: ['Gerak: ← / →', 'Serang: K ringan · L berat', 'Ganti Kuda-Kuda: , / .', 'Jurus: M (saat Flow penuh)', 'Tahan: tahan tombol menjauh untuk menangkis'] },
];
