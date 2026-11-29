// RUBE DRAFT — synthesized sound effects. No audio files: every effect is an
// oscillator or a filtered noise burst built with WebAudio at play time.

export class SoundBank {
  constructor() {
    this.context = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      this.context = new AudioContext();
    }
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }

  unlock() {
    this.ensureContext();
  }

  tone(frequency, duration, type = 'sine', volume = 0.12, slideTo = null) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  noiseBurst(duration, volume = 0.15, cutoff = 1200) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
  }

  /** A wooden snap when a beam breaks. */
  snap() {
    this.noiseBurst(0.09, 0.2, 2600);
    this.tone(180, 0.08, 'triangle', 0.1, 70);
  }

  /** A soft thud when a heavy ball lands. */
  thud(strength) {
    const volume = Math.min(0.22, 0.04 + strength * 0.012);
    this.noiseBurst(0.12, volume, 500);
  }

  /** The goal bell: a bright three-note ring. */
  bell() {
    this.tone(880, 0.5, 'sine', 0.16);
    this.tone(1318, 0.45, 'sine', 0.1);
    this.tone(1760, 0.6, 'sine', 0.07);
  }

  /** A muffled boom for the bomb. */
  boom() {
    this.noiseBurst(0.5, 0.3, 300);
    this.tone(90, 0.4, 'sine', 0.22, 35);
  }

  /** A click when a part is placed. */
  place() {
    this.tone(520, 0.06, 'square', 0.05, 700);
  }
}
