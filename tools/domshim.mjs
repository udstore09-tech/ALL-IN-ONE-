// Minimal DOM/canvas shim so the game modules can run headless in Node.
const noop = () => {};
const gradient = { addColorStop: noop };

function makeCtx(canvas) {
  return {
    canvas,
    save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    quadraticCurveTo: noop, bezierCurveTo: noop, arc: noop, arcTo: noop, rect: noop, ellipse: noop,
    fill: noop, stroke: noop, clip: noop, translate: noop, scale: noop, rotate: noop,
    setTransform: noop, resetTransform: noop, clearRect: noop, fillRect: noop, strokeRect: noop,
    fillText: noop, strokeText: noop, drawImage: noop, putImageData: noop,
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
    createPattern: () => null, measureText: () => ({ width: 10 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
  };
}

function makeEl(tag, id) {
  const el = {
    tagName: tag, id: id || '', textContent: '', className: '', innerHTML: '',
    style: {}, dataset: {}, offsetWidth: 10, children: [], _classes: new Set(),
    addEventListener: noop, removeEventListener: noop, appendChild: noop, remove: noop,
    querySelector: () => makeEl('div'), querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    getContext: () => makeCtx(el), focus: noop, blur: noop,
  };
  Object.defineProperty(el, 'classList', {
    get() {
      const s = el._classes;
      return {
        add: (...c) => c.forEach(x => s.add(x)),
        remove: (...c) => c.forEach(x => s.delete(x)),
        toggle: (c, on) => (on === undefined ? (s.has(c) ? s.delete(c) : s.add(c)) : (on ? s.add(c) : s.delete(c))),
        contains: (c) => s.has(c),
      };
    },
  });
  return el;
}

const els = new Map();
export const getEl = (id) => {
  if (!els.has(id)) {
    const e = makeEl('div', id);
    if (id === 'game') { e.clientWidth = 1280; e.clientHeight = 720; }
    els.set(id, e);
  }
  return els.get(id);
};

export const slotEls = ['attack', 'dash', 'wave', 'slam', 'whirl', 'grasp', 'flurry', 'ult'].map(s => {
  const e = makeEl('div'); e.dataset = { slot: s }; e.querySelector = () => makeEl('div');
  return e;
});

global.document = {
  getElementById: getEl,
  querySelector: () => null,
  querySelectorAll: (sel) => (sel === '.slot' ? slotEls : []),
  createElement: (t) => makeEl(t),
  addEventListener: noop,
  body: makeEl('body'),
  hidden: false,
  fonts: { load: () => Promise.resolve() },
};
global.window = {
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener: noop, removeEventListener: noop,
  requestAnimationFrame: noop,
};
global.localStorage = {
  _d: {},
  getItem(k) { return this._d[k] ?? null; },
  setItem(k, v) { this._d[k] = v; },
};
global.performance = { now: () => Date.now() };
global.requestAnimationFrame = noop;
