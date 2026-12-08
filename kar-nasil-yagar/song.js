// THE SONG — ukulele, piano, bells, claps + the sung vocals (out/vox_*.wav from vocals.py).
//   node song.js     (STEMS=1 writes out/stem-*.wav, LUFS=-14 masters to a loudness target)
const path = require('path');
const { SR, Bus, reverb, pingpong } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const S = require('./score');
const { T, BEAT, BAR, SLOT, DURATION, m } = S;

const N = Math.ceil(DURATION * SR);
const bus = () => new Bus(N);
const uke = bus(), piano = bus(), bells = bus(), perc = bus(), bass = bus(), fx = bus(), verb = bus(), dly = bus();
const out = path.join(__dirname, 'out');
const chordAt = (t) => S.chords.find((c) => t >= c.t0 - 1e-6 && t < c.t1 - 1e-6);
const isChorus = (bar) => S.lines.some((l) => l.who === 'chorus' && bar >= l.bar && bar < l.bar + l.bars);
const END = T(35);

// ---------- ukulele: re-entrant voicing (G4 C4 E4 A4 style), strum D - D U - U D U ----------
const UKE = { C: ['G4', 'C4', 'E4', 'C5'], F: ['A4', 'C4', 'F4', 'A4'], G: ['G4', 'D4', 'G4', 'B4'], Am: ['A4', 'C4', 'E4', 'A4'], Em: ['G4', 'E4', 'G4', 'B4'], Dm: ['A4', 'D4', 'F4', 'A4'] };
const STRUM = [[0, 'D', 1], [2, 'D', 0.7], [3, 'U', 0.55], [5, 'U', 0.55], [6, 'D', 0.75], [7, 'U', 0.5]];
let seed = 1;
for (let b = 0; b < 35; b++) {
  for (const [slot, dir, vel] of STRUM) {
    const t = T(b) + slot * SLOT;
    if (b < 2 && slot % 2) continue; // gentler intro
    const c = chordAt(t + 0.01); if (!c) continue;
    const notes = UKE[c.name].map(m);
    const order = dir === 'D' ? notes : [...notes].reverse();
    order.forEach((n, i) => {
      const x = I.guitar(n, SLOT * 1.7, { bright: 0.72, sustain: 0.993, seed: seed++ });
      const tt = t + i * 0.011;
      uke.addMono(x, tt, 0.16 * vel, -0.25);
      verb.addMono(x, tt, 0.03 * vel);
    });
  }
}
// final strum + ring
UKE.C.map(m).forEach((n, i) => { const x = I.guitar(n, 2.2, { bright: 0.7, sustain: 0.998, seed: 500 + i }); uke.addMono(x, END + i * 0.03, 0.2, -0.25); verb.addMono(x, END + i * 0.03, 0.06); });

// ---------- piano: soft chord on beats 1 and 3, bass note on 1 ----------
for (const c of S.chords) {
  if (c.t0 >= END + 0.01) continue;
  const len = Math.min(c.t1, END) - c.t0;
  c.notes.forEach((n) => { const x = I.epiano(n + 12, len * 0.9, { index: 0.9, decay: 1.3 }); piano.addMono(x, c.t0, 0.075, 0.2); verb.addMono(x, c.t0, 0.03); });
  const bx = I.epiano(c.root + 12, len * 0.95, { index: 0.6, decay: 1.6 }); bass.addMono(bx, c.t0, 0.2);
  const sb = I.bass(c.root + 12, Math.min(len, BEAT * 1.5), { bright: 0.25, sub: 0.9 }); bass.addMono(sb, c.t0, 0.22);
}
S.chords.at(-1).notes.forEach((n) => { const x = I.epiano(n + 12, 2.4, { index: 0.9, decay: 2 }); piano.addMono(x, END, 0.09, 0.2); verb.addMono(x, END, 0.05); });

// ---------- bells: the melody an octave up (a glockenspiel that sings along) ----------
for (const l of S.lines) {
  const g = l.who === 'chorus' ? 0.085 : 0.05;
  for (const n of l.notes) {
    const x = I.musicBox(n.midi + 12, { decay: 0.9 });
    bells.addMono(x, n.t, g, 0.3); verb.addMono(x, n.t, g * 0.6); dly.addMono(x, n.t, g * 0.25);
  }
}
// intro music box: falling-snow arpeggio
const ARP = ['E5', 'G5', 'C6', 'G5', 'A5', 'F5', 'C6', 'A5', 'D6', 'B5', 'G5', 'D5', 'B5', 'G5', 'D6', 'G5'].map(m);
ARP.forEach((n, i) => { const t = T(0) + i * SLOT; const x = I.musicBox(n); bells.addMono(x, t, 0.1, (i % 2 ? 0.4 : -0.1)); verb.addMono(x, t, 0.08); dly.addMono(x, t, 0.05); });

// ---------- percussion: claps on 2 & 4, shaker 8ths, soft kick (gentle, kid-friendly) ----------
const CL = I.clap({ decay: 0.13 }), K = I.kick({ punch: 0.6, tail: 0.25 }), SH = [I.shaker(1, 15), I.shaker(0.6, 16)];
for (let b = 2; b < 35; b++) {
  const ch = isChorus(b);
  for (let s = 0; s < 8; s++) {
    const t = T(b) + s * SLOT;
    perc.addMono(SH[s % 2], t, ch ? 0.12 : 0.08, 0.35);
    if (s === 0 || s === 4) perc.addMono(K, t, ch ? 0.5 : 0.32);
    if ((s === 2 || s === 6) && (ch || b >= 18)) { perc.addMono(CL, t, ch ? 0.36 : 0.2, -0.1); verb.addMono(CL, t, 0.12); }
  }
}
perc.addMono(I.crash(18), T(6), 0.12, -0.2);
perc.addMono(I.crash(19), T(31), 0.14, 0.2);

// ---------- story sound effects (each tied to a story section) ----------
fx.addMono(I.noiseSweep(1.6, 300, 1800, { q: 0.8, pink: true }), T(6) - 0.4, 0.12, -0.4);     // Rüzgâr lifts the vapour
fx.addMono(I.noiseSweep(1.8, 1500, 400, { q: 0.8, pink: true }), T(18), 0.12, 0.4);            // Rüzgâr blows the flakes
for (let i = 0; i < 10; i++) { const t = T(11, 2) + i * SLOT * 0.5; const x = I.bell(1760 + i * 140, 0.25); fx.addMono(x, t, 0.035, (i % 2) - 0.5); verb.addMono(x, t, 0.04); } // crystals sparkle
fx.addMono(I.ting(m('E7')), T(27, 2.5), 0.12); fx.addMono(I.ting(m('B6')), T(27, 2.75), 0.08);     // Şimşek's tiny spark
['C6', 'E6', 'G6', 'C7'].forEach((n, i) => { const x = I.musicBox(m(n)); fx.addMono(x, T(29) + i * 0.08, 0.07); verb.addMono(x, T(29) + i * 0.08, 0.08); }); // rainbow shimmer

// ---------- vocals ----------
const vox = bus();
for (const who of ['gunes', 'su', 'bulut', 'kar', 'ruzgar', 'toprak', 'ates', 'simsek', 'gokkusagi', 'chorus']) {
  const v = MIX.loadAudio(path.join(out, `vox_${who}.wav`), { length: DURATION });
  for (let i = 0; i < Math.min(N, v.n); i++) { vox.L[i] += v.L[i]; vox.R[i] += v.R[i]; }
}
const voxVerb = bus();
for (let i = 0; i < N; i++) { voxVerb.L[i] = vox.L[i] * 0.18; voxVerb.R[i] = vox.R[i] * 0.18; }
MIX.duck([uke, piano, bells], vox, { depth: 0.25 });

const stems = {
  vox, uke, piano, bells, perc, bass, fx,
  verb: reverb(verb, { room: 0.8, damp: 0.35 }),
  voxverb: reverb(voxVerb, { room: 0.62, damp: 0.45, predelay: 0.02 }),
  dly: pingpong(dly, BEAT * 0.75, 0.3, 3500),
};
const GAIN = { vox: 1.7, uke: 2.6, piano: 1.3, bells: 1.4, perc: 0.7, bass: 0.4, fx: 1.2, verb: 1.2, voxverb: 2.2, dly: 1 };
const mix = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(mix, 30);
MIX.fadeOut(mix, DURATION - 0.8, DURATION);
const M = MIX.master(mix, 0.8, undefined, { lufs: parseFloat(process.env.LUFS || '-14') });
MIX.writeWav(path.join(out, 'music.wav'), mix);
console.log(`wrote out/music.wav (${DURATION.toFixed(2)}s, ${M.lufs.toFixed(1)} LUFS)`);
