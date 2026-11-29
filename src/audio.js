const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(n) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n);
  const s = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = 12 * (parseInt(m[3], 10) + 1) + s;
  return 440 * Math.pow(2, (midi - 69) / 12);
}
const CHORDS = {
  C: ['C3', 'E3', 'G3'],
  F: ['F2', 'A2', 'C3'],
  G: ['G2', 'B2', 'D3'],
  G7: ['G2', 'B2', 'F3'],
  D: ['D3', 'F#3', 'A3'],
  D7: ['D3', 'F#3', 'C4'],
  A: ['A2', 'C#3', 'E3'],
  Em: ['E2', 'G2', 'B2'],
  Am: ['A2', 'C3', 'E3'],
};

const SONGS = [
  {
    name: 'Jingle Bells',
    bpm: 168,
    bar: 4,
    pickup: 0,
    bells: true,
    // prettier-ignore
    notes: [
      ['E4',1],['E4',1],['E4',2], ['E4',1],['E4',1],['E4',2], ['E4',1],['G4',1],['C4',1.5],['D4',0.5], ['E4',4],
      ['F4',1],['F4',1],['F4',1.5],['F4',0.5], ['F4',1],['E4',1],['E4',1],['E4',0.5],['E4',0.5], ['E4',1],['D4',1],['D4',1],['E4',1], ['D4',2],['G4',2],
      ['E4',1],['E4',1],['E4',2], ['E4',1],['E4',1],['E4',2], ['E4',1],['G4',1],['C4',1.5],['D4',0.5], ['E4',4],
      ['F4',1],['F4',1],['F4',1.5],['F4',0.5], ['F4',1],['E4',1],['E4',1],['E4',0.5],['E4',0.5], ['G4',1],['G4',1],['F4',1],['D4',1], ['C4',4],
    ],
    chords: ['C', 'C', 'C', 'C', 'F', 'C', 'D7', 'G7', 'C', 'C', 'C', 'C', 'F', 'C', 'G7', 'C'],
  },
  {
    name: 'We Wish You a Merry Christmas',
    bpm: 150,
    bar: 3,
    pickup: 1,
    bells: false,
    // prettier-ignore
    notes: [
      ['D4',1],
      ['G4',1],['G4',0.5],['A4',0.5],['G4',0.5],['F#4',0.5], ['E4',1],['E4',1],['E4',1],
      ['A4',1],['A4',0.5],['B4',0.5],['A4',0.5],['G4',0.5], ['F#4',1],['D4',1],['D4',1],
      ['B4',1],['B4',0.5],['C5',0.5],['B4',0.5],['A4',0.5], ['G4',1],['E4',1],['D4',0.5],['D4',0.5],
      ['E4',1],['A4',1],['F#4',1], ['G4',2],['D4',1],
      ['G4',1],['G4',1],['G4',1], ['F#4',2],['F#4',1], ['G4',1],['F#4',1],['E4',1], ['D4',2],['A4',1],
      ['B4',1],['A4',1],['G4',1], ['D5',1],['D4',1],['D4',0.5],['D4',0.5], ['E4',1],['A4',1],['F#4',1], ['G4',3],
    ],
    chords: ['G', 'C', 'A', 'D', 'Em', 'C', 'D', 'G', 'G', 'D', 'D', 'D', 'G', 'G', 'D', 'G'],
  },
  {
    name: 'Silent Night',
    bpm: 190,
    bar: 6,
    pickup: 0,
    bells: false,
    slow: true,
    // prettier-ignore
    notes: [
      ['G4',3],['A4',1],['G4',2], ['E4',6], ['G4',3],['A4',1],['G4',2], ['E4',6],
      ['D5',4],['D5',2], ['B4',6], ['C5',4],['C5',2], ['G4',6],
      ['A4',4],['A4',2], ['C5',3],['B4',1],['A4',2], ['G4',3],['A4',1],['G4',2], ['E4',6],
      ['A4',4],['A4',2], ['C5',3],['B4',1],['A4',2], ['G4',3],['A4',1],['G4',2], ['E4',6],
      ['D5',4],['D5',2], ['F5',3],['D5',1],['B4',2], ['C5',6], ['E5',6],
      ['C5',3],['G4',1],['E4',2], ['G4',3],['F4',1],['D4',2], ['C4',12],
    ],
    chords: ['C', 'C', 'C', 'C', 'G', 'G', 'C', 'C', 'F', 'F', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'G7', 'C', 'C', 'C', 'G7', 'C', 'C'],
  },
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.playing = false;
    this.songIndex = 0;
    this.onSong = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.7;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master.connect(comp).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.8, 2.4);
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    this.reverb.connect(wet).connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(this.master);
    this.musicBus.connect(this.reverb);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.55;
    this.sfxBus.connect(this.master);
    this.sfxBus.connect(this.reverb);

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  impulse(sec, decay) {
    const ctx = this.ctx;
    const len = ctx.sampleRate * sec;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  bell(time, f, dur, vel, dest, bright = 1) {
    const ctx = this.ctx;
    const c = ctx.createOscillator();
    c.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f * 2;
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.6 * bright, time);
    mg.gain.exponentialRampToValueAtTime(f * 0.02 + 0.001, time + Math.min(dur, 1.2));
    mod.connect(mg).connect(c.frequency);

    const ting = ctx.createOscillator();
    ting.frequency.value = f * 4.02;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, time);
    tg.gain.exponentialRampToValueAtTime(0.06 * vel * bright, time + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.0001, time + 0.35);
    ting.connect(tg).connect(dest);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.22 * vel, time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    c.connect(g).connect(dest);
    const end = time + dur + 0.05;
    [c, mod, ting].forEach((o) => {
      o.start(time);
      o.stop(end);
    });
  }

  bass(time, f, dur, vel = 1) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.16 * vel, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(lp).connect(g).connect(this.musicBus);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  pad(time, notes, dur) {
    const ctx = this.ctx;
    for (const n of notes) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq(n) * 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.028, time + dur * 0.3);
      g.gain.linearRampToValueAtTime(0.0001, time + dur);
      o.connect(g).connect(this.musicBus);
      o.start(time);
      o.stop(time + dur + 0.05);
    }
  }

  jingle(time, vel = 1) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.09 * vel, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
    src.connect(bp).connect(g).connect(this.musicBus);
    src.start(time, Math.random() * 0.5, 0.2);
  }

  get song() {
    return SONGS[this.songIndex];
  }

  buildEvents(song) {
    const ev = [];
    let beat = 0;
    for (const [n, d] of song.notes) {
      if (n) ev.push({ beat, type: 'note', f: freq(n), d });
      beat += d;
    }
    const total = beat;
    song.chords.forEach((ch, bi) => {
      const b = song.pickup + bi * song.bar;
      if (b >= total) return;
      ev.push({ beat: b, type: 'chord', ch, len: song.bar });
    });
    if (song.bells) for (let b = 0; b < total; b++) ev.push({ beat: b, type: 'jingle', strong: b % 2 === 0 });
    ev.sort((a, b) => a.beat - b.beat);
    return { ev, total: total + song.bar };
  }

  startSong(i) {
    this.songIndex = (i + SONGS.length) % SONGS.length;
    const { ev, total } = this.buildEvents(this.song);
    this.events = ev;
    this.total = total;
    this.evIdx = 0;
    this.songStart = this.ctx.currentTime + 0.12;
    this.onSong?.(this.song.name, this.songIndex);
  }

  tick() {
    if (!this.playing || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const song = this.song;
    const spb = 60 / song.bpm;
    const ahead = ctx.currentTime + (document.hidden ? 1.5 : 0.3);
    while (this.evIdx < this.events.length) {
      const e = this.events[this.evIdx];
      const time = this.songStart + e.beat * spb;
      if (time > ahead) break;
      if (time >= ctx.currentTime - 0.05) {
        if (e.type === 'note')
          this.bell(time, e.f, Math.max(0.6, e.d * spb * (song.slow ? 1.6 : 2.2)), song.slow ? 0.85 : 1, this.musicBus, song.slow ? 0.6 : 1);
        else if (e.type === 'chord') {
          const notes = CHORDS[e.ch];
          const barDur = e.len * spb;
          this.bass(time, freq(notes[0]), barDur * 0.55);
          const half = song.bar % 2 === 0 ? song.bar / 2 : song.bar === 3 ? 1 : 3;
          this.bass(time + half * spb, freq(notes[2]) / (notes[2].endsWith('4') ? 2 : 1), barDur * 0.4, 0.7);
          this.pad(time, notes, barDur * 1.05);
        } else if (e.type === 'jingle') {
          this.jingle(time, e.strong ? 1 : 0.6);
          this.jingle(time + spb / 2, 0.4);
        }
      }
      this.evIdx++;
    }
    const endTime = this.songStart + this.total * spb;
    if (this.evIdx >= this.events.length && ctx.currentTime > endTime - 0.2) {
      this.startSong(this.songIndex + 1);
    }
  }

  get songName() {
    return SONGS[this.songIndex].name;
  }

  setSong(i) {
    this.songIndex = ((i % SONGS.length) + SONGS.length) % SONGS.length;
  }

  play() {
    if (this.playing || !this.ensure()) return;
    this.playing = true;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
    this.musicBus.gain.linearRampToValueAtTime(0.9, now + 0.4);
    this.startSong(this.songIndex);
    this.timer = setInterval(() => this.tick(), 60);
    this.tick();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
    this.musicBus.gain.linearRampToValueAtTime(0, now + 0.25);
  }

  get unlocked() {
    return this.ctx?.state === 'running';
  }

  /** Runs cb once audio may play; browsers block it until the first user gesture. */
  whenUnlocked(cb) {
    if (!this.ensure()) return;
    if (this.unlocked) return cb();
    const events = ['pointerdown', 'keydown', 'touchend'];
    let done = false;
    const unlock = () => {
      this.ctx.resume().then(() => {
        if (done || !this.unlocked) return;
        done = true;
        events.forEach((e) => removeEventListener(e, unlock, true));
        cb();
      });
    };
    events.forEach((e) => addEventListener(e, unlock, true));
    this.ctx.resume().then(() => this.unlocked && unlock());
  }

  get audible() {
    return this.playing && this.unlocked;
  }

  nextSong() {
    if (!this.playing) {
      this.setSong(this.songIndex + 1);
      this.onSong?.(this.songName, this.songIndex);
      return;
    }
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(0, now);
    this.musicBus.gain.linearRampToValueAtTime(0.9, now + 0.5);
    this.startSong(this.songIndex + 1);
  }

  chime() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    ['C6', 'E6', 'G6', 'C7', 'E7'].forEach((n, i) => this.bell(t + i * 0.045, freq(n), 0.9, 0.5, this.sfxBus, 0.5));
  }

  sparkle() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    const scale = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7'];
    for (let i = 0; i < 4; i++) this.bell(t + i * 0.06 + Math.random() * 0.02, freq(scale[(Math.random() * scale.length) | 0]), 0.7, 0.35, this.sfxBus, 0.4);
  }

  noiseHit(time, dur, fType, fFreq, vel, q = 1) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = fType;
    f.frequency.value = fFreq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vel, time + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(time, Math.random() * 0.5, dur + 0.05);
  }

  scoop() {
    if (!this.ensure()) return;
    this.noiseHit(this.ctx.currentTime, 0.18, 'bandpass', 1400 + Math.random() * 600, 0.35, 0.8);
  }

  dump() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    this.noiseHit(t, 0.35, 'lowpass', 900, 0.6);
    this.thud(0.8);
  }

  thud(v = 1) {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5 * v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.3);
  }

  pop(pitch = 1) {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(260 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(720 * pitch, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + 0.2);
  }

  honk(times = 2) {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    [0, 0.28].slice(0, times).forEach((dt) => {
      const t = t0 + dt;
      [349, 440].forEach((f) => {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = f;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1400;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
        g.gain.setValueAtTime(0.09, t + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        o.connect(lp).connect(g).connect(this.sfxBus);
        o.start(t);
        o.stop(t + 0.3);
      });
    });
  }
  tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.15, vol = 0.15, delay = 0, lp = 0 }) {
    if (!this.ensure()) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      node = o.connect(f);
    }
    node.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  beep() {
    this.tone({ type: 'square', f0: 1180, dur: 0.22, vol: 0.035, lp: 2600 });
  }

  bonk() {
    if (!this.ensure()) return;
    this.tone({ type: 'triangle', f0: 620, f1: 180, dur: 0.12, vol: 0.22 });
    this.tone({ type: 'sine', f0: 2400, f1: 2100, dur: 0.18, vol: 0.05, delay: 0.01 });
    this.noiseHit(this.ctx.currentTime, 0.06, 'highpass', 3000, 0.25);
  }

  door() {
    if (!this.ensure()) return;
    this.noiseHit(this.ctx.currentTime, 0.12, 'bandpass', 700, 0.3, 2);
    this.tone({ type: 'sine', f0: 160, f1: 70, dur: 0.12, vol: 0.2, delay: 0.02 });
  }

  grr() {
    const f = 150 + Math.random() * 40;
    this.tone({ type: 'sawtooth', f0: f, f1: f * 0.7, dur: 0.22, vol: 0.06, lp: 900 });
    this.thud(0.5);
  }

  boing() {
    this.tone({ type: 'sine', f0: 300, f1: 900, dur: 0.18, vol: 0.09 });
  }

  fizz() {
    if (!this.ensure()) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4; i++) this.noiseHit(t + i * 0.09 + Math.random() * 0.04, 0.05, 'highpass', 4000, 0.18);
    this.tone({ type: 'square', f0: 120, dur: 0.35, vol: 0.03, lp: 600 });
  }
}
