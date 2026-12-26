// Short, procedural collision and UI effects. No samples or music track.
export class Chimes {
  constructor(enabled) {
    this.enabled = enabled
    this.last = -1
  }
  open() {
    if (!this.enabled) return
    try {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!this.ctx) {
        this.ctx = new Context()
        const master = this.ctx.createGain()
        master.gain.value = 0.27
        master.connect(this.ctx.destination)
        this.master = master
        const clip = this.ctx.createBuffer(
          1,
          Math.round(this.ctx.sampleRate * 0.4),
          this.ctx.sampleRate,
        )
        const data = clip.getChannelData(0)
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
        this.air = clip
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch {
      this.enabled = false
    }
  }
  enable(on) {
    this.enabled = on
    if (on) {
      this.open()
      this.ping(720, 0.16, 0.29)
    } else this.ctx?.suspend().catch(() => {})
  }
  ping(hz, length, volume = 1, fall = 0.97) {
    if (!this.enabled || !this.ctx) return
    const c = this.ctx,
      t = c.currentTime
    for (const [scale, power, decay] of [
      [1, 1, 1],
      [2.37, 0.19, 0.47],
      [4.03, 0.079, 0.24],
    ]) {
      const o = c.createOscillator(),
        amp = c.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(hz * scale, t)
      o.frequency.exponentialRampToValueAtTime(hz * scale * fall, t + length)
      amp.gain.setValueAtTime(0.0001, t)
      amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, power * volume * 0.43), t + 0.009)
      amp.gain.exponentialRampToValueAtTime(0.0001, t + length * decay + 0.01)
      o.connect(amp)
      amp.connect(this.master)
      o.start(t)
      o.stop(t + length + 0.03)
    }
  }
  whoosh(up = true) {
    if (!this.enabled || !this.ctx) return
    const c = this.ctx,
      t = c.currentTime
    const src = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      amp = c.createGain()
    src.buffer = this.air
    filter.type = 'bandpass'
    filter.Q.value = 2.4
    filter.frequency.setValueAtTime(up ? 270 : 1750, t)
    filter.frequency.exponentialRampToValueAtTime(up ? 2150 : 390, t + 0.36)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(0.43, t + 0.098)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.39)
    src.connect(filter)
    filter.connect(amp)
    amp.connect(this.master)
    src.start()
  }
  event(e) {
    if (!this.ctx || !this.enabled) return
    const hz = { r: 539, b: 781, g: 947, s: 423 }[e.color] || 610
    const t = this.ctx.currentTime
    if (e.type === 'gravity') this.whoosh(e.dir > 0)
    if (e.type === 'cast') this.ping(472, 0.33, 0.42, 1.42)
    if (e.type === 'fling') this.whoosh(true)
    if (e.type === 'gate') this.ping(hz, 1.22, 0.87, 1.019)
    if (e.type === 'won') {
      this.whoosh()
      this.ping(1294, 1.72, 0.44, 1.022)
    }
    if (e.type === 'birth' && t - this.last > 0.08) {
      this.last = t
      this.ping(hz, 0.36, 0.31, 1.61)
    }
    if (e.type === 'impact' && e.strength > 1.2 && t - this.last > 0.126) {
      this.last = t
      this.ping(hz * 0.48, 0.18, Math.min(0.47, 0.078 * e.strength), 0.65)
    }
  }
}
