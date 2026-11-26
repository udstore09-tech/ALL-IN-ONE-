// ── Input: keyboard + mouse + touch, action-mapped ──────────────────────
const KEYMAP = {
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyW: 'jump', ArrowUp: 'jump', Space: 'jump',
  KeyS: 'down', ArrowDown: 'down',
  KeyJ: 'attack',
  ShiftLeft: 'dash', ShiftRight: 'dash',
  KeyK: 'wave',
  KeyI: 'slam',
  KeyU: 'whirl',
  KeyQ: 'grasp',
  KeyE: 'flurry',
  KeyR: 'ult',
  KeyP: 'pause', Escape: 'pause',
  KeyM: 'mute',
  Enter: 'confirm',
};

export const Input = {
  held: {},        // action -> bool
  pressed: {},     // action -> consumed-once press
  attackHeld: false,
  anyKeyCallback: null,

  init(canvas) {
    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.press(a);
      this.held[a] = true;
      if (a === 'attack') this.attackHeld = true;
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (!a) return;
      this.held[a] = false;
      if (a === 'attack') this.attackHeld = false;
    });
    window.addEventListener('blur', () => { this.held = {}; this.attackHeld = false; });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.press('attack'); this.attackHeld = true; }
      if (e.button === 2) this.press('dash');
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.attackHeld = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // touch buttons (data-action)
    document.querySelectorAll('[data-action]').forEach(el => {
      const a = el.dataset.action;
      const down = (e) => { e.preventDefault(); this.press(a); this.held[a] = true; if (a === 'attack') this.attackHeld = true; el.classList.add('active'); };
      const up = (e) => { e.preventDefault(); this.held[a] = false; if (a === 'attack') this.attackHeld = false; el.classList.remove('active'); };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up, { passive: false });
      el.addEventListener('touchcancel', up, { passive: false });
      el.addEventListener('mousedown', down);
      el.addEventListener('mouseup', up);
      el.addEventListener('mouseleave', up);
    });
  },

  press(a) { this.pressed[a] = true; },

  consume(a) {
    if (this.pressed[a]) { this.pressed[a] = false; return true; }
    return false;
  },

  endFrame() { this.pressed = {}; },
};
