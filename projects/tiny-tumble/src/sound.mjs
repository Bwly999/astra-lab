// Short, original non-musical one-shots. The audio graph is created only
// on a gesture. Each event is filtered noise and a damped plastic resonance.
export class ToySound {
  constructor(enabled) {
    this.enabled = enabled;
    this.ctx = null;
    this.last = -10;
  }
  unlock() {
    if (!this.enabled) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (!this.ctx) {
        const ctx = (this.ctx = new Context());
        const bus = (this.bus = ctx.createGain());
        bus.gain.value = 0.32;
        bus.connect(ctx.destination);
        const buffer = (this.noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate));
        const a = buffer.getChannelData(0);
        for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }
  toggle() {
    this.enabled = !this.enabled;
    this.unlock();
    if (this.bus) this.bus.gain.value = this.enabled ? 0.32 : 0;
  }
  play(kind, energy = 4) {
    const ctx = this.ctx;
    if (!this.enabled || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (kind === 'point') return;
    if (kind === 'click' || kind === 'boing') {
      if (now - this.last < 0.055) return;
      this.last = now;
    }
    const settings = {
      pop: [680, 143, 0.125, 0.57],
      jump: [391, 1280, 0.185, 0.46],
      boing: [258, 645, 0.145, 0.24],
      click: [417, 338, 0.061, 0.19],
      grab: [640, 795, 0.043, 0.19],
      drop: [402, 254, 0.059, 0.19],
      ui: [860, 590, 0.039, 0.22],
      build: [921, 484, 0.056, 0.29],
      win: [1340, 342, 0.225, 0.36],
      undo: [496, 904, 0.072, 0.18],
    };
    const [start, end, dur, volume] = settings[kind] || settings.ui;
    const rand = 0.91 + Math.random() * 0.18;
    const envelope = (node, v, t) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(v, now + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t);
      node.connect(g);
      g.connect(this.bus);
    };
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(start * rand, now);
    osc.frequency.exponentialRampToValueAtTime(end * rand, now + dur * 0.789);
    envelope(osc, volume, dur);
    osc.start(now);
    osc.stop(now + dur);
    const noise = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'win' ? 5750 : 2150 * rand;
    noise.buffer = this.noise;
    noise.connect(filter);
    envelope(
      filter,
      kind === 'win' ? 0.54 : Math.min(1, 0.18 + energy * 0.035),
      kind === 'win' ? 0.24 : dur * 0.66
    );
    noise.start(now);
    noise.stop(now + 0.25);
  }
}
