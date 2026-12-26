import { World, STEP, MAX_BODIES, MAX_DUST, colors, massDefault, defaultStyle, clamp } from './dynamics.mjs';
import { makeScene, scenes } from './scenes.mjs';
import { Trial, levels, initialTrial, visitorEnergy } from './challenges.mjs';
import { Camera, MIN_ZOOM, MAX_ZOOM } from './camera.mjs';
import { applyLaunch } from './forecast.mjs';

export const toolList = [
  { id: 'planet', name: '行星', icon: 'ocean', desc: '轻点自动入轨，拖动设置速度' },
  { id: 'sun', name: '太阳', icon: 'gold', desc: '再点一颗太阳，让双星围绕质心旋转' },
  { id: 'hole', name: '黑洞', icon: 'violet', desc: '轻点放置黑洞，拖动让它飞行' },
  { id: 'comet', name: '彗星', icon: 'ice', desc: '按住拖出彗星，留意预测线的弯曲' },
  { id: 'dust', name: '星尘', icon: 'dust', desc: '沿星空涂抹，让星尘随引力流动' },
  { id: 'view', name: '观察', icon: 'view', desc: '拖动平移，点天体查看，再点观察可清屏' }
];
export const styleName = {
  ocean: '海洋', amber: '星环', rust: '赤岩', jade: '冰巨星', gold: '金色', blue: '蓝白',
  rose: '赤红', violet: '紫辉', ice: '冰晶'
};
export const styleChoices = {
  planet: ['ocean', 'amber', 'rust', 'jade'], sun: ['gold', 'blue', 'rose'],
  hole: ['violet'], comet: ['ice'], dust: ['ocean', 'gold', 'rose', 'violet']
};
export const STYLE_MASS = { ocean: .15, rust: .095, amber: .73, jade: .32 };
const prefix = { planet: '行星', sun: '太阳', comet: '彗星', hole: '黑洞' };
const startTool = id => id === 'blank' ? 'sun' : 'planet';

// Monitor changes caused by motion only. Never attribute a manual edit,
// a newly added star or a merger to gravitational capture.
function resetVisitors(w) {
  for (const b of w.bodies) if (b.type === 'comet') {
    b.inbound = b.captured = false;
    b.boundSince = 0;
  }
}
function sampleVisitors(w, onEvent) {
  if (w.bodies.length < 3 || !w.bodies.some(b => b.type === 'comet')) return;
  const stars = w.bodies.filter(b => b.type === 'sun');
  if (stars.length !== 2 || w.bodies.some(b => b.type === 'hole')) return;
  for (const b of w.bodies) {
    if (b.type !== 'comet') continue;
    const energy = visitorEnergy(w, b, stars);
    if (energy >= 0) {
      b.inbound = true; b.captured = false; b.boundSince = 0;
    } else if (b.inbound && !b.captured) {
      if (!b.boundSince) b.boundSince = w.tick;
      if ((w.tick - b.boundSince) * STEP >= 1) {
        b.captured = true;
        if (onEvent) onEvent({ capture: true, id: b.id, name: b.name, style: b.style, r: b.r, x: b.x, y: b.y });
      }
    }
  }
}

export class Game {
  constructor() {
    this.camera = new Camera();
    this.speed = 1;
    this.paused = false;
    this.labels = true;
    this.trails = true;
    this.selected = 0;
    this.theater = false;
    this.scene = scenes[0];
    this.world = makeScene(this.scene.id);
    this.camera.reset(this.scene.scale);
    this.tool = 'planet';
    this.config = {};
    for (const type of Object.keys(styleChoices)) {
      this.config[type] = { style: styleChoices[type][0], mass: 1, auto: type === 'hole' ? 0 : 1 };
    }
    this.trial = null;
    this.history = []; this.future = [];
    this.sandbox = null;
    this.debt = 0;
  }
  current() { return this.world.get(this.selected); }
  get held() { return this.paused || Boolean(this.trial && this.trial.phase !== 'active'); }
  snapshot() {
    return { world: this.world.clone(), scene: this.scene, camera: this.camera.save(),
      paused: this.paused, speed: this.speed, trial: this.trial?.clone() || null,
      tool: this.tool, selected: this.selected };
  }
  restore(s) {
    this.world = s.world; this.scene = s.scene; this.camera.restore(s.camera);
    this.paused = s.paused; this.speed = s.speed; this.trial = s.trial;
    this.tool = s.tool; this.selected = s.selected; this.debt = 0;
  }
  remember() {
    this.history.push(this.snapshot());
    if (this.history.length > 20) this.history.shift();
    this.future.length = 0;
  }
  travel(redo = false) {
    const from = redo ? this.future : this.history, to = redo ? this.history : this.future;
    if (!from.length) return false;
    to.push(this.snapshot()); this.restore(from.pop());
    return true;
  }
  chooseScene(id) {
    const s = scenes.find(item => item.id === id);
    if (!s) return;
    if (this.trial) this.leaveTrial();
    this.remember();
    this.scene = s;
    this.tool = startTool(s.id);
    this.selected = 0; this.speed = 1; this.debt = 0; this.paused = false;
    this.camera.reset(s.scale);
    this.world = makeScene(s.id);
  }
  enterTrial(id) {
    const spec = levels.find(s => s.id === id);
    if (!spec) return;
    if (!this.trial) this.sandbox = { state: this.snapshot(), history: this.history, future: this.future };
    this.history = []; this.future = [];
    this.trial = new Trial(spec); this.world = initialTrial(spec);
    this.camera.reset(spec.scale);
    this.tool = spec.tool; this.speed = 1; this.selected = 0;
    this.paused = false; this.debt = 0;
  }
  leaveTrial() {
    if (!this.sandbox) return;
    this.history = this.sandbox.history;
    this.future = this.sandbox.future;
    this.restore(this.sandbox.state);
    this.sandbox = null;
  }
  restart() {
    if (this.trial) {
      const hints = this.trial.hints;
      this.enterTrial(this.trial.spec.id);
      this.trial.hints = hints;
    } else this.chooseScene(this.scene.id);
  }
  request(origin, velocity, dragged, edit = 0) {
    if (edit) return { edit, options: { vx: dragged ? velocity.x : 0, vy: dragged ? velocity.y : 0 } };
    const type = this.tool, conf = this.config[type];
    const rule = this.trial?.spec;
    let style = conf.style;
    if (rule) style = rule.id === 'trio' ? ['ocean', 'rust', 'amber'][this.trial.ids.length]
      : type === 'sun' ? 'blue' : defaultStyle[type];
    const m = (STYLE_MASS[style] || massDefault[type]) * (rule ? 1 : conf.mass);
    const options = { type, style, m, x: origin.x, y: origin.y, made: true,
      vx: dragged ? velocity.x : 0, vy: dragged ? velocity.y : 0,
      name: prefix[type] + ' ' + this.world.next };
    const auto = rule ? (type === 'hole' || rule.pad ? 0 : 1) : conf.auto;
    return { options, auto: dragged ? 0 : auto };
  }
  launch(request) {
    if (!request.edit && this.world.bodies.length >= MAX_BODIES) return null;
    if (this.trial && (request.edit || request.options.type !== this.trial.spec.tool || this.trial.allow(request.options))) return null;
    this.remember();
    const body = applyLaunch(this.world, request);
    if (!body) { this.restore(this.history.pop()); return null; }
    this.selected = request.edit || 0;
    if (this.trial) this.trial.placed(this.world, body);
    else resetVisitors(this.world);
    return body;
  }
  brush(points) {
    if (!points.length || this.tool !== 'dust' || this.trial?.finished) return;
    this.remember();
    this.selected = 0;
    const conf = this.config.dust;
    for (const p of points) {
      this.world.paint(p.x, p.y, 10, this.trial ? 9 : 9 * Math.sqrt(conf.mass),
        this.trial ? 1 : conf.auto, 'paint', this.trial ? 'jade' : conf.style);
    }
    if (this.trial) this.trial.placed(this.world, null);
  }
  remove() {
    if (this.trial || !this.selected) return;
    this.remember();
    this.world.remove(this.selected);
    resetVisitors(this.world);
    if (this.camera.follow === this.selected) this.camera.follow = 0;
    this.selected = 0;
  }
  advance(realSeconds, onEvent = null) {
    if (this.held) { this.debt = 0; return 0; }
    this.debt += clamp(realSeconds, 0, .18) * this.speed;
    let steps = 0;
    const w = this.world;
    while (this.debt >= STEP - 1e-10 && steps < 120) {
      if (!this.trial && w.tick % 8 === 0) sampleVisitors(w, onEvent);
      w.step(); ++steps; this.debt -= STEP;
      if (this.trial) this.trial.update(w, w.events);
      else if (w.events.length) resetVisitors(w);
      for (const event of w.events) {
        if (this.camera.follow === event.lost) this.camera.follow = event.keep;
        if (this.selected === event.lost) this.selected = event.keep;
        if (onEvent) onEvent(event);
      }
      w.events.length = 0;
      if (this.trial?.finished) { this.debt = 0; break; }
    }
    if (this.debt > .2) this.debt = .2;
    if (this.camera.follow) {
      const b = w.get(this.camera.follow);
      if (b) this.camera.track(b);
      else this.camera.follow = 0;
    }
    return steps;
  }
}

// Save portable state only. No HTML, functions, history, tracking identifiers
// or frame buffers. Revalidate localStorage, which may be inaccessible on file:.
const coordinates = ['x', 'y', 'vx', 'vy'];
const finiteFields = (obj, fields) => fields.every(key => Number.isFinite(obj[key]) && Math.abs(obj[key]) < 1e12);

export function packWorld(game) {
  const { world: w } = game;
  return JSON.stringify({ v: 1, scene: game.scene.id, tick: w.tick, next: w.next, seed: w.seed,
    bodies: w.bodies.map(({ id, type, style, name, m, x, y, vx, vy, merges }) =>
      ({ id, type, style, name, m, x, y, vx, vy, merges })),
    dust: w.dust, camera: game.camera.save() });
}
export function loadWorld(game, saved) {
  try {
    const data = JSON.parse(saved);
    const scene = scenes.find(s => s.id === data.scene);
    if (data.v !== 1 || !scene || !Array.isArray(data.bodies) || data.bodies.length > MAX_BODIES ||
      !Array.isArray(data.dust) || data.dust.length > MAX_DUST || !Number.isSafeInteger(data.tick) ||
      data.tick < 0 || !Number.isSafeInteger(data.next) || data.next <= 0) return false;
    const w = new World(data.seed);
    const ids = new Set();
    for (const b of data.bodies) {
      if (!Object.hasOwn(massDefault, b.type) || !styleChoices[b.type].includes(b.style) ||
        !Number.isSafeInteger(b.id) || b.id <= 0 || b.id >= data.next || ids.has(b.id) ||
        !finiteFields(b, coordinates) || !(b.m > 0 && b.m < 1e8) || typeof b.m !== 'number' ||
        typeof b.name !== 'string' || !/^[\u3400-\u9FFF\d ]{0,32}$/.test(b.name)) return false;
      const item = w.add(b); item.id = b.id;
      item.merges = Number.isSafeInteger(b.merges) ? b.merges : 0;
      ids.add(b.id);
    }
    for (const p of data.dust) {
      if (!finiteFields(p, [...coordinates, 'life', 'size', 'ox', 'oy']) ||
          !Object.hasOwn(colors, p.style) || !['paint', 'impact', 'belt'].includes(p.source)) return false;
      w.dust.push(p);
    }
    w.tick = data.tick; w.next = data.next;
    const { x, y, zoom, radius, follow } = data.camera;
    if (!finiteFields(data.camera, ['x', 'y', 'radius', 'zoom']) || zoom < MIN_ZOOM || zoom > MAX_ZOOM ||
        radius < 30 || radius > 2000 || (follow !== 0 && !ids.has(follow))) return false;
    if (game.trial) game.leaveTrial();
    game.remember();
    game.world = w;
    game.camera.restore({ x, y, zoom, radius, follow });
    game.scene = scene; game.selected = 0; game.speed = 1; game.debt = 0;
    game.tool = 'planet'; game.paused = true;
    return true;
  } catch { return false; }
}
