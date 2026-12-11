// THE SONG: a small fairy-tale orchestra, rendered from the score into out/music.wav.
const path = require('path');
const { SR, Bus, reverb, pingpong } = require('./engine/audio/dsp');
const I = require('./engine/audio/instruments');
const MIX = require('./engine/audio/mix');
const sc = require('./score');
const { T, BEAT, DURATION, m, ev, clock, S } = sc;

const N = Math.ceil(DURATION * SR);
const bus = () => new Bus(N);
const strings = bus(), lows = bus(), pizz = bus(), keys = bus(), brass = bus(), perc = bus(), fx = bus();
const verb = bus(), hall = bus(), dly = bus();
const inS = (t, [a, b]) => t >= a && t < b;

// ---------- string pads: soft and dark in the intro, darker at the castle, bright in the drop ----------
for (const c of sc.chords) {
  if (c.t0 >= S.breath[0] && c.t0 < S.drop[0]) continue;
  const t1 = Math.min(c.t1, c.t0 < ev.breath && c.t1 > ev.breath ? ev.breath : c.t1, DURATION - 0.2);
  const dur = t1 - c.t0;
  const castle = inS(c.t0, S.castle);
  const drop = inS(c.t0, S.drop);
  const bright = drop ? 1.0 : castle ? 0.35 : 0.55;
  const g = drop ? 0.11 : inS(c.t0, S.intro) ? 0.06 : 0.08;
  for (const n of c.notes) {
    const s = I.strings(castle ? n - 12 : n, dur, { attack: drop ? 0.08 : 0.6, release: 0.9, bright, seed: n });
    strings.addStereo(s.L, s.R, c.t0, g); hall.addStereo(s.L, s.R, c.t0, g * 0.4);
  }
  // cellos / basses on the root
  const b = I.strings(c.bass + 12, dur, { attack: drop ? 0.05 : 0.5, release: 0.9, bright: 0.4, seed: 5 + c.bass });
  lows.addStereo(b.L, b.R, c.t0, drop ? 0.16 : castle ? 0.18 : 0.1);
}

// ---------- intro: the music box draws the stars ----------
for (const n of sc.starNotes) {
  const x = I.musicBox(n.midi);
  keys.addMono(x, n.t, 0.2, (n.x / sc.W - 0.5) * 1.2);
  hall.addMono(x, n.t, 0.2); dly.addMono(x, n.t, 0.08);
}
// title hit: a bell + timpani on the downbeat, then a harp glissando rising after it
perc.addMono(I.timpani(m('D2')), ev.title, 0.7);
keys.addMono(I.bell(880, 2.2, 1.6, 3.5), ev.title, 0.25);
hall.addMono(I.bell(880, 2.2, 1.6, 3.5), ev.title, 0.15);
['D4', 'F4', 'A4', 'D5', 'F5', 'A5', 'D6', 'F6', 'A6'].forEach((nm, i) => {
  const g = I.guitar(m(nm), 1.6, { bright: 0.7, sustain: 0.996, seed: i });
  keys.addMono(g, ev.title + i * 0.045, 0.5, -0.4 + i * 0.1); hall.addMono(g, ev.title + i * 0.045, 0.25);
});

// ---------- walk: pizzicato on every step, the theme on solo strings ----------
const arp = [0, 7, 12, 7];
sc.steps.forEach((t, i) => {
  const c = sc.chordAt(t);
  const p = I.pizz(c.bass + 12 + arp[i % 4]);
  pizz.addMono(p, t, 0.55, i % 2 ? 0.25 : -0.25); verb.addMono(p, t, 0.12);
});
for (const n of sc.walkMel) {
  const s = I.strings(n.midi, n.dur * 0.95, { attack: 0.08, release: 0.35, bright: 0.8, seed: n.midi });
  strings.addStereo(s.L, s.R, n.t, 0.3); hall.addStereo(s.L, s.R, n.t, 0.12);
}

// ---------- firefly: a chime when she lights up, then every blink is a note ----------
fx.addMono(I.bell(1568, 1.8, 2.2, 2.76), ev.fireflyIn, 0.3);
hall.addMono(I.bell(1568, 1.8, 2.2, 2.76), ev.fireflyIn, 0.2);
fx.addMono(I.pop(1.4), ev.fireflyIn, 0.35);
sc.fireflyNotes.forEach((n, i) => {
  const x = I.musicBox(n.midi - 12, { decay: 1.2 });
  const mb = I.marimba(n.midi - 12, { thock: 0 });
  keys.addMono(x, n.t, 0.22, Math.sin(i * 0.7) * 0.5); keys.addMono(mb, n.t, 0.16);
  hall.addMono(x, n.t, 0.16); dly.addMono(x, n.t, 0.06);
});
for (let b = 8; b < 12; b++) for (const k of [0, 2]) {
  const c = sc.chordAt(T(b, k));
  pizz.addMono(I.pizz(c.bass + 12 + (k ? 7 : 0)), T(b, k), 0.45);
}

// ---------- castle: timpani heartbeat, thunder ----------
for (const t of sc.heart) {
  if (Math.abs(t - ev.thunder) < 0.01) continue;
  const c = sc.chordAt(t);
  perc.addMono(I.timpani(c.bass + 12, { decay: 0.9 }), t, 0.5);
  perc.addMono(I.heartbeat(), t, 0.25);
}
fx.addMono(I.thud(60, 0.2), ev.thunder, 0.9);
fx.addMono(I.crash(31), ev.thunder, 0.35, -0.2);
fx.addMono(I.subBoom(2.4, 70, 30), ev.thunder, 0.6);
fx.addMono(I.noiseSweep(2.2, 2500, 150, { q: 0.7, pink: true }), ev.thunder, 0.45); // the rumble rolls away
hall.addMono(I.crash(32), ev.thunder, 0.2);

// ---------- build: timpani roll, riser, then three counts ----------
const rollEnd = ev.counts[0] - BEAT / 2; // ends an 8th early so the first count is a clean hit
for (let t = ev.lanternUp, i = 0; t < rollEnd; i++) {
  const u = (t - ev.lanternUp) / (rollEnd - ev.lanternUp);
  perc.addMono(I.timpani(m('A2'), { decay: 0.35 }), t, 0.12 + 0.35 * u);
  t += BEAT / (u < 0.5 ? 2 : 4);
}
fx.addMono(I.noiseSweep(ev.breath - ev.lanternUp, 200, 7000, { q: 0.9, shape: (x) => x * x, pink: true }), ev.lanternUp, 0.35);
ev.counts.forEach((t, i) => {
  const midi = m(['C3', 'E3', 'G3'][i]);
  const a = I.brassNote(midi + 12, BEAT * 0.7, { stab: true, bright: 1 }), b = I.brassNote(midi, BEAT * 0.7, { stab: true, seed: 7 });
  brass.addStereo(a.L, a.R, t, 0.35); brass.addStereo(b.L, b.R, t, 0.25);
  perc.addMono(I.timpani(midi - 12), t, 0.7);
  perc.addMono(I.kick({ punch: 1.2, tail: 0.5 }), t, 0.5);
  hall.addStereo(a.L, a.R, t, 0.12);
});

// ---------- drop: the spell breaks ----------
perc.addMono(I.crash(18), ev.drop, 0.5, -0.2);
perc.addMono(I.crash(19), ev.drop, 0.4, 0.2);
perc.addMono(I.timpani(m('F2')), ev.drop, 0.9);
fx.addMono(I.subBoom(2.2), ev.drop, 0.7);
fx.addMono(I.bell(2093, 2.5, 2.5, 2.76), ev.drop, 0.25);
for (const n of sc.brass) {
  const a = I.brassNote(n.midi, n.dur * 0.92), b = I.brassNote(n.midi - 12, n.dur * 0.92, { bright: 0.8, seed: 99 });
  brass.addStereo(a.L, a.R, n.t, 0.3); brass.addStereo(b.L, b.R, n.t, 0.17);
  hall.addStereo(a.L, a.R, n.t, 0.1); dly.addStereo(a.L, a.R, n.t, 0.04);
  const sp = I.musicBox(n.midi + 12, { decay: 0.6 }); keys.addMono(sp, n.t, 0.08); // sparkle on each lit window
}
// an orchestral march under it: bass drum on 1 & 3, snare on 2 & 4, timpani on the downbeats, octave bass 8ths
const kicks = [];
clock.eachStep(18, 22, 8, (t, b, s) => {
  const c = sc.chordAt(t);
  if (s % 4 === 0) { perc.addMono(I.kick({ punch: 0.9, tail: 0.8 }), t, 0.55); kicks.push(t); }
  if (s % 4 === 2) { perc.addMono(I.snare({ tone: 0.6 }), t, 0.22); verb.addMono(I.snare(), t, 0.08); }
  if (s === 0) perc.addMono(I.timpani(c.bass + 12), t, 0.45);
  perc.addMono(I.hat(false, 11 + (s % 2)), t, s % 2 ? 0.06 : 0.1, 0.3);
  const bm = c.bass + 12 + (s % 2 ? 12 : 0);
  lows.addMono(I.bass(bm, BEAT / 2 * 0.8, { sub: 0.6, bright: 0.3 }), t, 0.3);
});
for (const t of ev.fireworks) {
  fx.addMono(I.fireworkBurst(Math.round(t * 10), 1), t, 0.45, (Math.round(t) % 2 ? 0.4 : -0.4));
  fx.addMono(I.launchWhistle(0.7), t - 0.75, 0.1);
}

// ---------- outro: music box reprise ----------
for (const n of sc.outroMel) {
  const x = I.musicBox(n.midi, { decay: n.dur > 1 ? 3 : 1.4 });
  keys.addMono(x, n.t, 0.22); hall.addMono(x, n.t, 0.22); dly.addMono(x, n.t, 0.08);
}
perc.addMono(I.timpani(m('F2'), { decay: 2 }), ev.outro, 0.4);
perc.addMono(I.crash(40), ev.outro, 0.18);

// ---------- mix ----------
MIX.sidechain([lows], kicks, { depth: 0.3 });
const stems = {
  strings, lows, pizz, keys, brass, perc, fx,
  verb: reverb(verb, { room: 0.8, damp: 0.35 }),
  hall: reverb(hall, { room: 0.92, damp: 0.25, predelay: 0.03 }),
  dly: pingpong(dly, BEAT * 0.75, 0.38, 3500),
};
const GAIN = { strings: 3.6, lows: 2.2, pizz: 2.4, keys: 1.0, brass: 2.0, perc: 0.9, fx: 0.8, verb: 1, hall: 1.1, dly: 0.9 };
const out = path.join(__dirname, 'out');
const mix = MIX.mixdown(stems, GAIN, { stemDir: process.env.STEMS ? out : null });
MIX.highpass(mix, 24);
MIX.gate(mix, ev.breath, ev.drop); // the world holds its breath
MIX.fadeOut(mix, DURATION - 2.0, DURATION);
const M = MIX.master(mix, parseFloat(process.env.DRIVE || '0.8'), undefined, { lufs: process.env.LUFS ? parseFloat(process.env.LUFS) : -15 });
MIX.writeWav(path.join(out, 'music.wav'), mix);
console.log(`wrote out/music.wav (${DURATION.toFixed(2)}s${M.lufs !== undefined ? `, ${M.lufs.toFixed(1)} LUFS at drive ${M.drive.toFixed(2)}` : ''})`);
