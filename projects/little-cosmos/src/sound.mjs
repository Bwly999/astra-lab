/** Short one-shot UI and impact effects, never started without a user gesture. */
export class Effects {
  constructor() { this.enabled = false; this.ctx = null; this.lastHit = -1; }
  async toggle() {
    if (this.enabled) {
      this.enabled = false;
      this.ctx?.suspend().catch(() => {});
      return false;
    }
    let timeout;
    try {
      const Engine = window.AudioContext || window.webkitAudioContext;
      if (!this.ctx) this.ctx = new Engine();
      // Some file viewers expose WebAudio but never start an output stream.
      await Promise.race([this.ctx.resume(), new Promise(done => { timeout = setTimeout(done, 1500); })]);
      if (this.ctx.state !== 'running') throw Error('No running audio device');
      this.enabled = true;
      this.emit('tap');
      return this.enabled;
    } catch {
      this.enabled = false;
      this.ctx?.close().catch(() => {});
      this.ctx = null;
      return null;
    } finally { clearTimeout(timeout); }
  }
  emit(id) {
    const a = this.ctx;
    if (!a || !this.enabled || a.state !== 'running') return;
    const hit = id === 'merge' || id === 'sink';
    const t = a.currentTime;
    if (hit) {
      if (t - this.lastHit < .1) return;
      this.lastHit = t;
    }
    const [start, end, seconds, amp] = ({
      tap: [653, 510, .088, .047], place: [295, 725, .235, .067],
      merge: [183, 37, .52, .145], sink: [385, 24, .8, .104],
      dust: [1470, 757, .19, .022], victory: [371, 1090, .48, .055]
    })[id] || [320, 430, .13, .032];
    const g = a.createGain();
    g.connect(a.destination);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t + seconds);
    const osc = a.createOscillator();
    osc.type = hit ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(start, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + seconds * .73);
    osc.connect(g); osc.start(t); osc.stop(t + seconds + .02);
    if (hit) {
      const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * seconds), a.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; ++i) data[i] = Math.random() - .5;
      const noise = a.createBufferSource(); noise.buffer = buffer;
      const low = a.createBiquadFilter();
      low.type = 'lowpass'; low.frequency.setValueAtTime(2550, t);
      low.frequency.exponentialRampToValueAtTime(150, t + seconds);
      noise.connect(low); low.connect(g); noise.start(t);
    }
  }
}
