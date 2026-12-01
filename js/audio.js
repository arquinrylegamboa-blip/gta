export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.started = false;
    this.step = 0;
    this.nextTime = 0;
    this.timer = null;
    this.master = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.muted = false;
    this.track = 0;
    this.tracks = [
      { name: 'WAVE 103.7 · NIGHT DRIVE', root: 110, tempo: 0.235, mode: [0, 3, 7, 10, 12, 15, 19, 22] },
      { name: 'FM 88.1 · COASTLINE', root: 98, tempo: 0.29, mode: [0, 4, 7, 11, 12, 16, 19, 23] },
      { name: 'VICE AM · AFTERGLOW', root: 82.4, tempo: 0.32, mode: [0, 5, 7, 12, 17, 19, 24, 27] },
    ];
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.32;
    this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.5;
    this.sfxBus.connect(this.master);
  }

  start() {
    this.init();
    if (!this.ctx || this.started) return;
    this.started = true;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.nextTime = this.ctx.currentTime + 0.15;
    this.timer = window.setInterval(() => this.schedule(), 90);
    this.schedule();
    this.engine();
    this.siren();
  }

  schedule() {
    if (!this.ctx || this.muted) return;
    const track = this.tracks[this.track];
    while (this.nextTime < this.ctx.currentTime + 0.3) {
      const t = this.nextTime;
      const s = this.step;
      const mode = track.mode;
      const root = track.root;
      // bass pulse
      if (s % 2 === 0) {
        const semis = mode[(s / 2) % 4];
        this.tone(root / 2 * Math.pow(2, semis / 12), t, .20, 'sawtooth', .07, 380);
      }
      // arpeggio
      if (s % 1 === 0) {
        const note = mode[(s * 3) % mode.length];
        const octave = s % 8 === 0 ? 4 : 2;
        this.tone(root * octave * Math.pow(2, note / 12), t + .012, .085, s % 4 === 0 ? 'triangle' : 'square', .024, 1450);
      }
      // pad wash every 8 steps
      if (s % 8 === 0) {
        this.pad(root * 2 * Math.pow(2, mode[(s / 8) % 4] / 12), t, track.tempo * 7, .028);
      }
      // sparkle
      if (s % 4 === 2) {
        this.tone(root * 8 * Math.pow(2, mode[(s + 5) % mode.length] / 12), t + .02, .035, 'sine', .015, 4000);
      }
      this.nextTime += track.tempo;
      this.step++;
    }
  }

  tone(freq, time, dur, type = 'sine', gain = .05, cutoff = 2500) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * .45), time + dur);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + .012);
    g.gain.exponentialRampToValueAtTime(.0001, time + dur);
    osc.connect(filter).connect(g).connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + .02);
  }

  pad(freq, time, dur, gain) {
    if (!this.ctx || this.muted) return;
    for (const detune of [-4, 4]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, time);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.value = detune;
      g.gain.setValueAtTime(.0001, time);
      g.gain.linearRampToValueAtTime(gain, time + .8);
      g.gain.linearRampToValueAtTime(gain * .7, time + dur * .72);
      g.gain.exponentialRampToValueAtTime(.0001, time + dur);
      osc.connect(filter).connect(g).connect(this.musicBus);
      osc.start(time);
      osc.stop(time + dur + .05);
    }
  }

  engine() {
    if (!this.ctx) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 45;
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 140;
    this.engineGain.gain.value = 0.0001;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.sfxBus);
    this.engineOsc.start();
  }

  siren() {
    if (!this.ctx) return;
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenGain = this.ctx.createGain();
    this.sirenOsc.type = 'sine';
    this.sirenOsc.frequency.value = 640;
    this.sirenGain.gain.value = 0.0001;
    this.sirenOsc.connect(this.sirenGain).connect(this.sfxBus);
    this.sirenOsc.start();
  }

  setEngine(speed, max) {
    if (!this.ctx || !this.engineGain) return;
    const r = Math.min(1, Math.abs(speed) / Math.max(1, max));
    const gain = this.muted ? 0.0001 : 0.012 + r * .055;
    this.engineGain.gain.setTargetAtTime(gain, this.ctx.currentTime, .08);
    this.engineOsc.frequency.setTargetAtTime(42 + r * 95 + Math.sin(performance.now() * .004) * 2, this.ctx.currentTime, .08);
    this.engineFilter.frequency.setTargetAtTime(120 + r * 620, this.ctx.currentTime, .1);
  }

  setSiren(active, proximity = 1) {
    if (!this.ctx || !this.sirenGain) return;
    const time = this.ctx.currentTime;
    const on = active && !this.muted;
    this.sirenGain.gain.setTargetAtTime(on ? .018 * Math.min(1, proximity) : .0001, time, .2);
    if (on) {
      this.sirenOsc.frequency.setTargetAtTime(620 + Math.sin(time * 7) * 180, time, .06);
    }
  }

  shot() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const length = Math.floor(this.ctx.sampleRate * .12);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1900;
    const g = this.ctx.createGain();
    g.gain.value = .26;
    src.connect(filter).connect(g).connect(this.sfxBus);
    src.start(t);
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + .12);
    og.gain.setValueAtTime(.12, t);
    og.gain.exponentialRampToValueAtTime(.0001, t + .14);
    osc.connect(og).connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + .15);
  }

  hit() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.blip(920, t, .03, .045);
    this.blip(1360, t + .025, .025, .025);
  }

  pickup() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => this.blip(f, t + i * .055, .16, .05));
  }

  ui() {
    if (!this.ctx || this.muted) return;
    this.blip(560, this.ctx.currentTime, .08, .04);
  }

  hurt() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + .18);
    g.gain.setValueAtTime(.055, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + .2);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t); osc.stop(t + .21);
  }

  blip(freq, time, dur, gain) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + .008);
    g.gain.exponentialRampToValueAtTime(.0001, time + dur);
    osc.connect(g).connect(this.sfxBus);
    osc.start(time);
    osc.stop(time + dur + .02);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, .05);
    return this.muted;
  }

  nextTrack() {
    this.track = (this.track + 1) % this.tracks.length;
    this.step = 0;
    return this.tracks[this.track];
  }

  get trackName() { return this.tracks[this.track].name; }
}
