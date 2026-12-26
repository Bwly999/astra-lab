// Short diegetic and interface effects only. No music or sampled recordings.
export class Foley {
  constructor() {
    this.enabled = true
    this.audio = null
    this.lastBounce = -Infinity
  }

  unlock() {
    if (!this.enabled) return
    try {
      if (!this.audio) {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return
        const a = (this.audio = new Audio())
        this.mix = a.createGain()
        this.mix.gain.value = 0.52
        this.mix.connect(a.destination)
        this.noise = a.createBuffer(1, Math.floor(a.sampleRate * 0.57), a.sampleRate)
        const samples = this.noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      if (this.audio.state === 'suspended') this.audio.resume().catch(() => {})
    } catch {
      this.audio = null
    }
  }

  silence(mute) {
    if (this.audio) this.mix.gain.setTargetAtTime(mute ? 0 : 0.52, this.audio.currentTime, 0.012)
  }

  envelope(source, start, volume, length, attack = 0.006) {
    const a = this.audio
    const gain = a.createGain()
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(volume, start + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    source.connect(gain)
    gain.connect(this.mix)
  }

  slide(startFreq, endFreq, length, volume, type = 'sine', delay = 0) {
    const a = this.audio,
      start = a.currentTime + delay
    const o = a.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(startFreq, start)
    o.frequency.exponentialRampToValueAtTime(endFreq, start + length)
    this.envelope(o, start, volume, length)
    o.start(start)
    o.stop(start + length + 0.01)
  }

  rustle(pitch, volume, length, delay = 0) {
    const a = this.audio,
      start = a.currentTime + delay
    const n = a.createBufferSource()
    n.buffer = this.noise
    const filter = a.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = 0.85
    filter.frequency.setValueAtTime(pitch, start)
    filter.frequency.exponentialRampToValueAtTime(pitch * 0.45, start + length)
    n.connect(filter)
    this.envelope(filter, start, volume, length, 0.014)
    n.start(start)
    n.stop(start + length + 0.01)
  }

  voice(sad = false) {
    const a = this.audio,
      t = a.currentTime
    const source = a.createOscillator()
    source.type = 'sawtooth'
    source.frequency.setValueAtTime(sad ? 511 : 563, t)
    source.frequency.exponentialRampToValueAtTime(sad ? 537 : 873, t + 0.081)
    source.frequency.exponentialRampToValueAtTime(sad ? 309 : 748, t + 0.219)
    source.frequency.exponentialRampToValueAtTime(sad ? 167 : 337, t + 0.432)
    const mouth = a.createBiquadFilter()
    mouth.type = 'lowpass'
    mouth.frequency.setValueAtTime(987, t)
    mouth.frequency.exponentialRampToValueAtTime(2861, t + 0.095)
    mouth.frequency.exponentialRampToValueAtTime(654, t + 0.359)
    mouth.Q.value = 3
    source.connect(mouth)
    this.envelope(mouth, t, 0.137, 0.54, 0.079)
    source.start(t)
    source.stop(t + 0.56)
    this.rustle(1491, 0.043, 0.095)
  }

  play(type, e = {}) {
    if (!this.audio || !this.enabled || this.audio.state === 'closed') return
    switch (type) {
      case 'tap':
        this.slide(643, 322, 0.099, 0.145, 'triangle')
        break
      case 'shop':
        this.slide(732, 1483, 0.201, 0.15)
        this.rustle(5074, 0.087, 0.143)
        break
      case 'warn':
        this.slide(537, 1106, 0.243, 0.174)
        break
      case 'call':
        this.voice()
        break
      case 'smack':
        this.rustle(2472, 0.213, 0.178)
        this.slide(233, 62, 0.174, 0.272, 'triangle')
        if (e.toy?.kind === 'duck') this.slide(1289, 746, 0.278, 0.206, 'triangle', 0.049)
        if (e.toy?.kind === 'paper') this.rustle(5541, 0.32, 0.316, 0.045)
        break
      case 'leap':
        this.slide(141, 411, 0.173, 0.124)
        break
      case 'land':
        this.slide(98, 55, 0.106, 0.169)
        break
      case 'bounce':
        if (this.audio.currentTime - this.lastBounce < 0.048) return
        this.lastBounce = this.audio.currentTime
        this.slide(275, 64, 0.138, Math.min(0.186, e.speed * 0.032))
        break
      case 'enter':
      case 'basket':
        this.rustle(1693, 0.437, 0.318)
        this.slide(213, 55, 0.273, 0.2, 'triangle', 0.086)
        break
      case 'out':
        this.rustle(2196, 0.197, 0.203)
        break
      case 'pose':
        this.slide(748, 1128, 0.137, 0.089)
        break
      case 'danger':
        this.rustle(673, 0.159, 0.223)
        break
      case 'paired':
      case 'posed':
      case 'second':
      case 'restock':
        this.slide(461, 1077, 0.183, 0.126)
        break
      case 'win':
        this.rustle(4542, 0.171, 0.276)
        this.voice()
        break
      case 'timeout':
      case 'caught':
        this.voice(true)
        break
    }
  }
}
