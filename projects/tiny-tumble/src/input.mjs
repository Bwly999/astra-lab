// One pointer can peel, grab or pan. A second pointer switches the pair
// to camera control and suppresses taps from both until all pointers lift.
import { clamp } from './math.mjs';

export class Gestures {
  constructor(app) {
    this.app = app;
    this.pointers = new Map();
    this.intent = '';
    this.picked = -1;
    this.hover = -1;
    const surface = app.input;
    surface.addEventListener('pointerleave', () => {
      if (!this.pointers.size) {
        this.hover = -1;
        app.dirty = true;
      }
    });
    surface.addEventListener('contextmenu', e => e.preventDefault());
    for (const name of ['down', 'move', 'up', 'cancel', 'lostpointercapture']) {
      const event = name.startsWith('lost') ? name : 'pointer' + name;
      surface.addEventListener(event, e => {
        if (name === 'down') this.down(e);
        else if (name === 'move') this.move(e);
        else this.end(e, name !== 'up');
      });
    }
    surface.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        if (app.panel) return;
        app.cam.adjust(e.clientX, e.clientY, app.cam.zoom * Math.exp(-clamp(e.deltaY, -150, 150) * 0.0019));
        app.dirty = true;
      },
      { passive: false }
    );
    window.addEventListener('keydown', e => this.key(e));
  }
  cancel() {
    this.pointers.clear();
    this.picked = this.hover = -1;
    this.intent = '';
    this.app.work.ghost = null;
    this.app.session?.letGo();
    this.app.input.classList.remove('dragged');
    this.app.dirty = true;
  }
  fingers() {
    const [a, b] = this.pointers.values();
    return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, d: Math.max(18, Math.hypot(a.x - b.x, a.y - b.y)) };
  }
  down(e) {
    const app = this.app;
    if (app.panel || e.button !== 0 || this.pointers.size >= 2) return;
    e.preventDefault();
    app.sound.unlock();
    app.closeZoom();
    const x = e.clientX,
      y = e.clientY;
    app.input.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x, y });
    app.dirty = true;
    if (this.pointers.size === 2) {
      app.session?.letGo();
      app.work.ghost = null;
      this.intent = 'multi';
      this.picked = -1;
      this.pinch = this.fingers();
      return;
    }
    const [wx, wy] = app.cam.unproject(x, y);
    this.start = { x, y, wx, wy, t: e.timeStamp };
    this.last = { x, y, t: e.timeStamp };
    this.vx = this.vy = 0;
    if (app.mode === 'edit' && app.work.start(wx, wy)) {
      this.intent = 'brush';
    } else if (app.mode === 'replay' || app.mode === 'edit' || e.shiftKey) {
      this.intent = 'pan';
    } else {
      const p = app.cam.pick(app.session.world.toys, x, y, e.pointerType === 'touch' ? 7 : 3);
      this.intent = p ? 'pick' : 'pan';
      this.picked = p ? p.id : -1;
    }
  }
  move(e) {
    if (!this.pointers.has(e.pointerId)) {
      const a = this.app;
      if (
        e.pointerType === 'mouse' &&
        !this.pointers.size &&
        !a.panel &&
        (a.mode === 'play' || a.mode === 'free')
      ) {
        const id = a.cam.pick(a.session.world.toys, e.clientX, e.clientY)?.id ?? -1;
        if (id !== this.hover) {
          this.hover = id;
          a.dirty = true;
        }
      }
      return;
    }
    const x = e.clientX,
      y = e.clientY;
    this.pointers.set(e.pointerId, { x, y });
    const app = this.app,
      { cam } = app;
    app.dirty = true;
    if (this.intent === 'multi') {
      if (this.pointers.size === 2) {
        const a = this.pinch,
          b = this.fingers();
        cam.adjust(a.x, a.y, (cam.zoom * b.d) / a.d, b.x - a.x, b.y - a.y);
        this.pinch = b;
      }
      return;
    }
    const { wx, wy } = this.start;
    const [u, v] = cam.unproject(x, y);
    if (
      this.intent === 'pick' &&
      Math.hypot(x - this.start.x, y - this.start.y) > (e.pointerType === 'touch' ? 7 : 4)
    ) {
      if (app.session.grab(this.picked, wx, wy)) {
        this.intent = 'drag';
        app.acted();
        app.input.classList.add('dragged');
      } else this.intent = 'pan';
    }
    const dx = x - this.last.x,
      dy = y - this.last.y;
    if (this.intent === 'drag') {
      app.session.move(u, v);
      const dt = clamp((e.timeStamp - this.last.t) / 1000, 0.007, 0.16);
      if (dx * dx + dy * dy > 1) {
        this.vx = this.vx * 0.38 + (0.62 * dx) / (dt * cam.unit);
        this.vy = this.vy * 0.38 - (0.62 * dy) / (dt * cam.unit);
      }
    } else if (this.intent === 'pan') {
      if (dx || dy) cam.adjust(x, y, cam.zoom, dx, dy);
    } else if (this.intent === 'brush') {
      app.work.move(u, v);
    }
    this.last = { x, y, t: e.timeStamp };
  }
  end(e, cancelled) {
    if (!this.pointers.has(e.pointerId)) return;
    const app = this.app;
    this.pointers.delete(e.pointerId);
    if (this.intent === 'multi' && this.pointers.size) return;
    if (this.intent === 'drag') {
      const flick = !cancelled && e.timeStamp - this.last.t < 100;
      app.session.letGo(flick ? this.vx : 0, flick ? this.vy : 0);
    } else if (this.intent === 'pick' && !cancelled && e.timeStamp - this.start.t < 600) {
      if (app.session.tap(this.picked)) app.acted();
    } else if (this.intent === 'brush' && !cancelled) {
      const result = app.work.put();
      if (result === 'changed') app.blueprint();
      if (result === 'occupied') app.toast('这里放不下，试试旁边的格子');
      if (result === 'full') app.toast('托盘已满，先擦掉几块吧');
      if (result === 'still') app.toast('拖动能搬走，换颜色后轻点能上色');
    }
    this.cancel();
  }
  key(e) {
    const app = this.app;
    if (e.key === 'Tab' && app.panel) {
      const buttons = [...document.querySelectorAll('#dialog button:not(:disabled),#dialog textarea')];
      const i = buttons.indexOf(document.activeElement);
      e.preventDefault();
      const index = e.shiftKey && i < 0 ? 0 : i;
      buttons[(index + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      app.action(app.panel ? 'close' : app.mode === 'replay' ? 'exitReplay' : 'pause');
      return;
    }
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
    if (app.panel) {
      // Keep normal activation when a dialog button has the keyboard focus.
      if (app.panel === 'pause' && e.key === ' ' && e.target.id === 'dialog') {
        e.preventDefault();
        app.action('resume');
      }
      return;
    }
    if (e.target.matches('input,button') && (e.key === ' ' || e.key === 'Enter' || e.target.matches('input')))
      return;
    const act = {
      ' ': 'pause',
      r: 'reset',
      z: 'undo',
      m: 'sound',
      v: 'replay',
      l: 'levels',
      h: 'help',
      b: 'edit',
      f: 'home',
      '+': 'in',
      '=': 'in',
      '-': 'out',
    }[e.key.toLowerCase()];
    if (act) {
      e.preventDefault();
      app.action(app.mode === 'replay' && act === 'pause' ? 'run' : act);
    }
  }
}
