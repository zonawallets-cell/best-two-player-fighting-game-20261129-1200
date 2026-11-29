// input.js: keyboard + mouse input, one mapping per player.
// P1: A/D move, W jump, S crouch, F light, G heavy, H special (hold A away to block).
// P2: arrows move/jump/crouch, K light, L heavy, ; (semicolon) special.
// Mouse: title / pause / match-end buttons are hit-tested by main.js against these rects.

export const KEYS_P1 = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', crouch: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
export const KEYS_P2 = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', crouch: 'ArrowDown',
  light: 'KeyK', heavy: 'KeyL', special: 'Semicolon',
};

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // edge-triggered, consumed once per frame
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onKey = null; // (code) => void, for menu keys handled by main.js
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      if (this.onKey) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => { this.down.clear(); this.pressed.clear(); });
    window.addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    window.addEventListener('mousedown', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.clicked = true;
    });
  }

  /** Read one player's held/pressed state from a key map; edge presses are consumed. */
  readPlayer(keys) {
    const held = (code) => this.down.has(code);
    const hit = (code) => {
      if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
      return false;
    };
    return {
      left: held(keys.left), right: held(keys.right),
      jump: hit(keys.jump), crouch: held(keys.crouch),
      light: hit(keys.light), heavy: hit(keys.heavy), special: hit(keys.special),
    };
  }

  /** True once when the mouse was clicked inside rect {x,y,w,h} (canvas coords). */
  clickIn(rect) {
    if (!this.mouse.clicked) return false;
    const inside = this.mouse.x >= rect.x && this.mouse.x <= rect.x + rect.w
      && this.mouse.y >= rect.y && this.mouse.y <= rect.y + rect.h;
    this.mouse.clicked = false;
    return inside;
  }

  consumeClick() { this.mouse.clicked = false; }

  /** True once when this code was pressed this frame (menu keys). */
  wasPressed(code) {
    if (this.pressed.has(code)) { this.pressed.delete(code); return true; }
    return false;
  }

  endFrame() { this.pressed.clear(); this.mouse.clicked = false; }
}
