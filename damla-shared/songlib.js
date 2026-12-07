// SONGLIB — the shared soundtrack of the series. A gentle children's score that follows the story's
// moods, the "babble" voices that speak every bubble (one blip per syllable, the same syllables the
// mouths move on) and the sound effects named in score.js. Everything is timed from the score.
const path = require('path');
const { SR, Bus, reverb, pingpong } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const Story = require('./story');

module.exports = function renderSong(sc, outDir) {
  const { DURATION, clock, m } = sc;
  const { BEAT, BAR } = clock;
  const N = Math.ceil((DURATION + 0.5) * SR);
  const bus = () => new Bus(N);
  const pad = bus(), bass = bus(), keys = bus(), bells = bus(), perc = bus(), fx = bus(), vox = bus();
  const verb = bus(), dly = bus();

  // ---------- harmony per mood (F major home) ----------
  const PROG = {
    happy: ['F', 'C', 'Dm', 'Bb'],
    joy: ['F', 'C', 'Dm', 'Bb'],
    calm: ['F', 'Bb', 'F', 'C'],
    think: ['Bb', 'F', 'Gm', 'C'],
    tension: ['Dm', 'Bb', 'Gm', 'A'],
    sad: ['Dm', 'Gm', 'Bb', 'A'],
    wind: ['Dm', 'C', 'Bb', 'A'],
    end: ['Bb', 'C', 'F', 'F'],
  };
  const CH = {
    F: ['F3', 'A3', 'C4', 'F2'], C: ['E3', 'G3', 'C4', 'C2'], Dm: ['F3', 'A3', 'D4', 'D2'], Bb: ['F3', 'Bb3', 'D4', 'Bb1'],
    Gm: ['G3', 'Bb3', 'D4', 'G2'], A: ['E3', 'A3', 'C#4', 'A1'],
  };
  const nBars = Math.ceil(DURATION / BAR) + 1;
  const bars = [];
  for (let b = 0; b < nBars; b++) {
    const t0 = clock.T(b);
    if (t0 >= DURATION) break;
    const mood = sc.musicMoodAt ? sc.musicMoodAt(t0 + 0.01) : Story.moodAt(sc.moods, t0 + 0.01);
    const prog = PROG[mood] || PROG.happy;
    const name = prog[b % 4];
    const [n1, n2, n3, bs] = CH[name].map(m);
    bars.push({ b, t0, mood, name, notes: [n1, n2, n3], bass: bs });
  }
  const rng = require('./engine/util').mulberry32(sc.SEED || 7);

  for (const br of bars) {
    const { t0, mood, notes } = br;
    const quiet = mood === 'think' || mood === 'sad' || mood === 'calm';
    // pads: always, warmer when calm
    for (const n of notes) {
      const { L, R } = I.padNote(n, BAR * 1.02, { cutoff: mood === 'joy' ? 2200 : quiet ? 900 : 1400, attack: quiet ? 0.6 : 0.25, release: 1.0 });
      pad.addStereo(L, R, t0, mood === 'tension' || mood === 'wind' ? 0.075 : 0.06);
    }
    // bass
    if (mood !== 'think' && mood !== 'sad') {
      bass.addMono(I.bass(br.bass + 12, BEAT * 1.6, { bright: 0.2, sub: 0.9 }), t0, 0.42);
      bass.addMono(I.bass(br.bass + (mood === 'tension' || mood === 'wind' ? 12 : 19), BEAT * 1.4, { bright: 0.2, sub: 0.8 }), t0 + 2 * BEAT, 0.34);
    } else {
      bass.addMono(I.bass(br.bass + 12, BAR * 0.9, { bright: 0.1, sub: 1 }), t0, 0.3);
    }
    // keys
    const arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 12];
    if (mood === 'happy' || mood === 'joy' || mood === 'end') {
      for (let s = 0; s < 8; s++) {
        const t = t0 + s * BEAT / 2;
        if (mood === 'happy' && s % 2 === 1 && rng() < 0.5) continue;
        const x = I.marimba(arp[s % 4] + (s >= 4 ? 12 : 0) * (mood === 'joy' ? 1 : 0), { thock: 0.2 });
        keys.addMono(x, t, 0.22, (s % 2 ? 0.3 : -0.3)); verb.addMono(x, t, 0.06);
      }
    } else if (mood === 'tension' || mood === 'wind') {
      for (let s = 0; s < 4; s++) { const x = I.pizz(arp[s % 3]); keys.addMono(x, t0 + s * BEAT, 0.35, s % 2 ? 0.25 : -0.25); verb.addMono(x, t0 + s * BEAT, 0.08); }
    } else {
      // music box twinkle, sparse
      for (const [s, k] of [[0, 2], [3, 1], [5, 0]]) {
        if (s > 0 && rng() < 0.3) continue;
        const x = I.musicBox(notes[k] + 24);
        bells.addMono(x, t0 + s * BEAT / 2, 0.12, k - 1); verb.addMono(x, t0 + s * BEAT / 2, 0.12); dly.addMono(x, t0 + s * BEAT / 2, 0.05);
      }
    }
    // a little melody on joy / end
    if (mood === 'joy' || mood === 'end') {
      const mel = [notes[2] + 12, notes[1] + 12, notes[2] + 12, notes[0] + 24];
      [0, 1.5, 2, 3].forEach((bt, i) => { const x = I.musicBox(mel[i] + 12); bells.addMono(x, t0 + bt * BEAT, 0.13); verb.addMono(x, t0 + bt * BEAT, 0.1); });
    }
    // percussion: soft shaker + kick on happy/joy
    if (mood === 'joy' || mood === 'happy') {
      for (let s = 0; s < 8; s++) perc.addMono(I.shaker(s % 2 ? 0.6 : 1, 15 + (s % 2)), t0 + s * BEAT / 2, mood === 'joy' ? 0.16 : 0.1, 0.3);
      if (mood === 'joy') for (const k of [0, 2]) perc.addMono(I.kick({ punch: 0.6, tail: 0.2 }), t0 + k * BEAT, 0.35);
    }
    if (mood === 'tension') perc.addMono(I.tom(110, 0.25), t0, 0.25);
  }

  // ---------- babble voices: one blip per syllable ----------
  const SYL = { a: 'a', e: 'e', 'ı': 'e', i: 'e', o: 'o', 'ö': 'o', u: 'u', 'ü': 'u', 'â': 'a', 'î': 'e', 'û': 'u' };
  // real voices: each line's recording, placed where its bubble speaks
  const voiced = new Set();
  for (const l of [...sc.lines, ...(sc.NARR || [])]) {
    if (!l.voice) continue;
    voiced.add(l.t);
    const sp = sc.SPEAKERS[l.who] || {};
    const v = MIX.loadAudio(path.join(outDir, '..', l.voice.file), { at: l.voice.at, gain: sp.vgain || 1 });
    const n = Math.min(v.n, vox.n);
    for (let i = Math.round(l.voice.at * SR); i < n; i++) {
      vox.L[i] += v.L[i]; vox.R[i] += v.R[i];
      verb.L[i] += v.L[i] * 0.06; verb.R[i] += v.R[i] * 0.06; // a touch of room
    }
  }
  for (const s of sc.syl) {
    if (sc.lines.some((l) => l.voice && s.t >= l.t && s.t <= l.end)) continue; // voiced lines need no babble
    const sp = (sc.SPEAKERS[s.who]) || { pitch: 76 };
    const contour = Math.sin((s.i / Math.max(1, s.n - 1)) * Math.PI) * 2 - (s.i === s.n - 1 ? 2 : 0) + (s.q ? 3 : 0);
    const jitter = Math.round((U_hash(s.i, s.t) - 0.5) * 4);
    const midi = sp.pitch + Math.round(contour) + jitter;
    const x = I.voice(midi, sp.blip || 0.1, { syl: SYL[s.v] || 'a', type: sp.type || 'alto', seed: s.i + 3, vib: 0.05, breath: 0.03 });
    vox.addMono(x, s.t, sp.gain || 0.5, sp.pan || 0);
    // a soft pluck doubles it so the blips read as cute "words"
    const p = I.pluck ? I.pluck(midi, { decay: 0.08, cutoff: 3200 }) : null;
    if (p) vox.addMono(p, s.t, 0.12, sp.pan || 0);
  }

  // ---------- sound effects named in the score ----------
  const SFX = {
    plop: (e) => { fx.addMono(I.pop(e.p || 900, 31), e.t, 0.55 * (e.gain || 1), e.pan || 0); fx.addMono(I.thud(140, 0.06), e.t, 0.35 * (e.gain || 1)); },
    land: (e) => { fx.addMono(I.thud(90, 0.08), e.t, 0.6); fx.addMono(I.pop(700, 33), e.t, 0.45); fx.addMono(I.boing(), e.t + 0.06, 0.22); },
    whoosh: (e) => fx.addMono(I.noiseSweep(e.len || 0.6, e.f0 || 400, e.f1 || 3200, { q: 1.1, pink: true }), e.t, 0.35 * (e.gain || 1), e.pan || 0),
    fall: (e) => fx.addMono(I.noiseSweep(e.len || 0.7, 3000, 500, { q: 1, pink: true }), e.t, 0.3),
    wind: (e) => { const w = I.noiseSweep(e.len || 3, 300, 900, { q: 0.7, pink: true }); fx.addMono(w, e.t, 0.5 * (e.gain || 1), -0.3); fx.addMono(I.noiseSweep(e.len || 3, 500, 1400, { q: 0.9, pink: true, seed: 22 }), e.t + 0.2, 0.35 * (e.gain || 1), 0.3); },
    note: (e) => { const x = I.marimba(e.midi, { thock: 0.1 }); fx.addMono(x, e.t, 0.5, e.pan || 0); verb.addMono(x, e.t, 0.2); fx.addMono(I.pop(1600 + (e.midi - 60) * 40, 40), e.t, 0.18); },
    sparkle: (e) => { [0, 4, 7, 12, 16].forEach((d, i) => { const x = I.musicBox((e.midi || m('C6')) + d); bells.addMono(x, e.t + i * 0.07, 0.18, (i - 2) * 0.2); verb.addMono(x, e.t + i * 0.07, 0.15); }); },
    magic: (e) => { [0, 2, 4, 7, 9, 12, 14, 16].forEach((d, i) => { const x = I.bell(I_mtof((e.midi || m('F5')) + d), 0.5, 1.6, 2.0); bells.addMono(x, e.t + i * 0.06, 0.12, (i - 3.5) * 0.15); verb.addMono(x, e.t + i * 0.06, 0.15); }); },
    chime: (e) => { const x = I.bell(I_mtof(e.midi || m('C6')), 0.9, 1.5, 3.5); bells.addMono(x, e.t, 0.25); verb.addMono(x, e.t, 0.25); },
    chirp: (e) => { for (let i = 0; i < (e.n || 3); i++) { const x = I.whistle(0.09); fx.addMono(x, e.t + i * 0.13, 0.22, 0.3); } },
    splash: (e) => { fx.addMono(I.noiseSweep(0.45, 4000, 800, { q: 0.8, pink: true, seed: 5 }), e.t, 0.45, e.pan || 0); fx.addMono(I.pop(500, 3), e.t, 0.4, e.pan || 0); },
    boing: (e) => fx.addMono(I.boing(), e.t, 0.4),
    pop: (e) => fx.addMono(I.pop(e.p || 1400, 7), e.t, 0.45, e.pan || 0),
    gasp: (e) => fx.addMono(I.noiseSweep(0.25, 1500, 3500, { q: 2, seed: 9 }), e.t, 0.2),
    hug: (e) => { for (const n of [m('F4'), m('A4'), m('C5')]) { const { L, R } = I.strings(n, 2.2, { attack: 0.3, release: 0.8 }); pad.addStereo(L, R, e.t, 0.12); } },
    tick: (e) => fx.addMono(I.woodTick(e.p || 1), e.t, 0.3),
    heart: (e) => fx.addMono(I.heartbeat(), e.t, 0.35),
    title: (e) => { [m('F5'), m('A5'), m('C6'), m('F6')].forEach((n, i) => { const x = I.bell(I_mtof(n), 0.8, 1.4, 3.5); bells.addMono(x, e.t + i * 0.11, 0.18); verb.addMono(x, e.t + i * 0.11, 0.2); }); },
    rumble: (e) => fx.addMono(I.subBoom(e.len || 1.2, 70, 40), e.t, 0.35),
  };
  for (const e of sc.SFX) { const f = SFX[e.kind]; if (f) f(e); else console.warn('unknown sfx', e.kind); }

  // ---------- mix ----------
  const musicBuses = [pad, bass, keys, bells, perc];
  MIX.duck(musicBuses, vox, { depth: 0.6, attack: 0.03, release: 0.35, threshold: 0.01 });
  const stems = {
    pad, bass, keys, bells, perc, fx, vox,
    verb: reverb(verb, { room: 0.82, damp: 0.35 }),
    dly: pingpong(dly, BEAT * 0.75, 0.35, 3500),
  };
  const GAIN = Object.assign({ pad: 2.2, bass: 0.5, keys: 0.85, bells: 0.9, perc: 0.5, fx: 0.9, vox: 2.8, verb: 1, dly: 1 }, sc.GAIN || {});
  const mix = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? outDir : null });
  MIX.highpass(mix, 30);
  MIX.fadeOut(mix, DURATION - 2.0, DURATION);
  const M = MIX.master(mix, 0.8, undefined, { lufs: process.env.LUFS ? parseFloat(process.env.LUFS) : -15 });
  MIX.writeWav(path.join(outDir, 'music.wav'), mix);
  console.log(`wrote out/music.wav (${DURATION.toFixed(2)}s${M && M.lufs !== undefined ? `, ${M.lufs.toFixed(1)} LUFS` : ''})`);
};

function I_mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }
function U_hash(a, b) { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); }
