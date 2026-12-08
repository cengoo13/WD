// KAR NASIL YAĞAR? — the single timeline read by the vocals (vocals.py via out/score.json),
// the band (song.js) and the 3D film (film3d.js). Every time in the film comes from here.
(function () {
  const BPM = 128;
  const OFFSET = 0.25;                 // a breath of silence before bar 0
  const BEAT = 60 / BPM, BAR = BEAT * 4, SLOT = BEAT / 2; // SLOT = one 8th note
  const T = (bar, beat = 0) => OFFSET + bar * BAR + beat * BEAT;
  const FPS = 30;
  const BARS = 36;
  const DURATION = T(BARS) + 1.2;

  const NI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const m = (n) => { const r = /^([A-G])(#|b)?(-?\d)$/.exec(n); return NI[r[1]] + (r[2] === '#' ? 1 : r[2] === 'b' ? -1 : 0) + (+r[3] + 1) * 12; };

  // [who, bar, bars, chords (one per half bar), syllables, pitches]
  // syllables are Turkish, split with '-' inside words and ' ' between words.
  const CH = 'chorus';
  const LINES = [
    ['gunes', 2, 1, ['C', 'C'], 'Gü-neş ı-sı-tır gö-lü-mü-zü', 'E4 G4 G4 A4 G4 E4 G4 E4 C4'],
    ['gunes', 3, 1, ['F', 'G'], 'Su bu-ha-rı yük-se-lir', 'D4 E4 F4 G4 A4 B4 C5'],
    ['su', 4, 1, ['Am', 'Am'], 'Gö-ğe doğ-ru çık-tık-ça', 'C5 B4 A4 A4 G4 A4 E4'],
    ['su', 5, 1, ['G', 'G'], 'Se-rin ha-va his-se-di-lir', 'D4 E4 F4 G4 G4 F4 E4 D4'],
    [CH, 6, 1, ['C', 'C'], 'Kar kar kar ta-ne-le-ri', 'G4 G4 G4 E4 F4 G4 E4'],
    [CH, 7, 1, ['G', 'G'], 'Dö-ner dö-ner gök-yü-zün-de', 'D4 G4 D4 G4 A4 B4 A4 G4'],
    [CH, 8, 1, ['F', 'F'], 'So-ğuk-sa ha-va ye-re i-ner', 'A4 A4 A4 G4 F4 E4 D4 C4 D4'],
    [CH, 9, 1, ['G', 'C'], 'Bem-be-yaz o-lur her yer', 'E4 G4 C5 B4 A4 G4 C5'],
    ['bulut', 10, 1, ['Am', 'Am'], 'Mi-nik dam-la-lar bu-lu-şur', 'A4 A4 C5 B4 A4 G4 E4 E4'],
    ['bulut', 11, 1, ['Em', 'G'], 'Buz kris-ta-li o-lu-şur', 'E4 G4 B4 B4 A4 G4 D4'],
    ['kar', 12, 1, ['F', 'F'], 'Kris-tal-ler bü-yür bir-le-şir', 'A4 C5 A4 C5 A4 G4 A4 C5'],
    ['kar', 13, 1, ['G', 'G'], 'Kar ta-ne-si ye-re sü-zü-lür', 'D5 C5 B4 A4 G4 F4 E4 D4 D4'],
    [CH, 14, 1, ['C', 'C'], 'Kar kar kar ta-ne-le-ri', 'G4 G4 G4 E4 F4 G4 E4'],
    [CH, 15, 1, ['G', 'G'], 'Dö-ner dö-ner gök-yü-zün-de', 'D4 G4 D4 G4 A4 B4 A4 G4'],
    [CH, 16, 1, ['F', 'F'], 'So-ğuk-sa ha-va ye-re i-ner', 'A4 A4 A4 G4 F4 E4 D4 C4 D4'],
    [CH, 17, 1, ['G', 'C'], 'Bem-be-yaz o-lur her yer', 'E4 G4 C5 B4 A4 G4 C5'],
    ['ruzgar', 18, 1, ['C', 'C'], 'Huu huu e-se-rim ha-fif-çe', 'G4 E4 C4 E4 G4 E4 G4 C5'],
    ['ruzgar', 19, 1, ['F', 'F'], 'Kar-lar u-çar ne-şey-le', 'A4 A4 C5 A4 G4 F4 A4'],
    ['toprak', 20, 1, ['Am', 'Am'], 'Üs-tü-me kon kar ta-ne-si', 'E4 E4 A4 A4 C5 B4 A4 A4'],
    ['toprak', 21, 1, ['G', 'G'], 'Su o-lur-sun e-ri-yin-ce', 'D4 G4 G4 F4 E4 D4 E4 D4'],
    ['gunes', 22, 1, ['C', 'C'], 'Ha-va sı-cak-sa e-rir-sin', 'E4 G4 G4 A4 G4 E4 D4 C4'],
    ['gunes', 23, 1, ['F', 'F'], 'Yağ-mur o-lup dü-şer-sin', 'A4 A4 G4 F4 E4 D4 C4'],
    ['su', 24, 1, ['G', 'G'], 'Son-ra yi-ne yük-se-li-rim', 'D4 E4 F4 G4 A4 B4 C5 D5'],
    ['su', 25, 1, ['C', 'C'], 'Dön-gü-ye ge-ri dö-ne-rim', 'C5 B4 A4 G4 A4 G4 E4 C4'],
    ['ates', 26, 1, ['F', 'F'], 'Ben u-za-ğım kar e-ri-me-sin', 'F4 A4 A4 G4 F4 A4 A4 G4 F4'],
    ['simsek', 27, 2, ['Dm', 'Dm', 'G', 'G'], 'Her kar bu-lu-tun-da şim-şek gö-rül-me-sin', 'D4 F4 A4 A4 G4 F4 A4 A4 G4 F4 E4 D4'],
    ['gokkusagi', 29, 2, ['C', 'C', 'F', 'G'], 'Gü-neş dam-la bir-le-şin-ce renk-le-rim gö-rün-sün', 'E4 G4 C5 C5 B4 A4 G4 A4 C5 D5 E5 D5 C5 C5'],
    [CH, 31, 1, ['C', 'C'], 'Kar kar kar ta-ne-le-ri', 'G4 G4 G4 E4 F4 G4 E4'],
    [CH, 32, 1, ['G', 'G'], 'Dö-ner dö-ner gök-yü-zün-de', 'D4 G4 D4 G4 A4 B4 A4 G4'],
    [CH, 33, 1, ['F', 'F'], 'So-ğuk-sa ha-va ye-re i-ner', 'A4 A4 A4 G4 F4 E4 D4 C4 D4'],
    [CH, 34, 1, ['G', 'C'], 'Bem-be-yaz o-lur her yer', 'E4 G4 C5 B4 A4 G4 C5'],
  ];

  // Rhythm: syllables on 8th notes, the last one held for a quarter (a dotted quarter on 2-bar lines).
  // Spare slots lengthen the penultimate note, then become a rest at the start; extra syllables
  // become 16th pairs on off-beats.
  function rhythm(n, slots) {
    const L = slots > 8 ? 3 : 2, A = slots - L, k = n - 1; // A slots for the first k syllables
    const out = []; // [startSlot, lenSlots]
    if (k <= A) {
      let spare = A - k, pen = 1;
      if (spare > 0 && k > 0) { pen = Math.min(2, 1 + spare); spare -= pen - 1; }
      let s = spare;
      for (let i = 0; i < k; i++) { const len = i === k - 1 ? pen : 1; out.push([s, len]); s += len; }
    } else {
      const pairs = k - A; const pairAt = new Set([1, 3, 5, 9, 11, 13].slice(0, pairs));
      let s = 0;
      for (let slot = 0; slot < A; slot++) {
        if (pairAt.has(slot)) { out.push([s, 0.5]); out.push([s + 0.5, 0.5]); } else out.push([s, 1]);
        s += 1;
      }
    }
    out.push([A, L * 0.82]);
    return out;
  }

  const lines = LINES.map(([who, bar, bars, chords, text, pitches], li) => {
    const words = text.split(' ').map((w) => w.split('-'));
    const syl = []; words.forEach((w, wi) => w.forEach((s, si) => syl.push({ s, wi, last: si === w.length - 1 })));
    const P = pitches.split(' ').map(m);
    if (P.length !== syl.length) throw new Error(`line ${li} "${text}": ${syl.length} syllables, ${P.length} notes`);
    const R = rhythm(syl.length, bars * 8);
    const t0 = T(bar);
    const notes = syl.map((x, i) => ({ syl: x.s, word: x.wi, wordEnd: x.last, midi: P[i], t: t0 + R[i][0] * SLOT, dur: R[i][1] * SLOT }));
    return { i: li, who, bar, bars, chords, text, t0, t1: T(bar + bars), notes };
  });

  // chords, half-bar resolution (bars 0-1 intro and 35 outro included)
  const CHORD = { C: ['C3', 'E3', 'G3'], F: ['F3', 'A3', 'C4'], G: ['G3', 'B3', 'D4'], Am: ['A3', 'C4', 'E4'], Em: ['E3', 'G3', 'B3'], Dm: ['D3', 'F3', 'A3'] };
  const ROOT = { C: 'C2', F: 'F2', G: 'G2', Am: 'A2', Em: 'E2', Dm: 'D2' };
  const halves = [];
  const intro = ['C', 'C', 'F', 'G'];
  intro.forEach((c, i) => halves.push({ t: T(i / 2), c }));
  for (const l of lines) l.chords.forEach((c, i) => halves.push({ t: l.t0 + i * BAR / 2, c }));
  halves.push({ t: T(35), c: 'C' });
  halves.sort((a, b) => a.t - b.t);
  const chords = halves.map((h, i) => ({ t0: h.t, t1: i + 1 < halves.length ? halves[i + 1].t : T(35) + BAR * 1.5, name: h.c, notes: CHORD[h.c].map(m), root: m(ROOT[h.c]) }));

  // spoken lines (not sung)
  const speech = [
    { who: 'gunes', t: T(0, 0.5), text: 'Merhaba çocuklar! Kar, nasıl yağar?' },
    { who: 'kar', t: T(35, 0.3), text: 'Yaşasın, kar yağdı!' },
  ];

  // story sections (shots). cam: named camera setups the film interpolates between.
  const S = {
    intro: [0, T(2)],
    sunLake: [T(2), T(4)],          // Güneş warms the lake, steam rises
    steamUp: [T(4), T(6)],          // camera follows the steam up from the water
    windCarry: [T(6), T(10)],       // chorus: Rüzgâr carries vapour, droplets gather into Bulut
    cloud: [T(10), T(12)],          // inside Bulut: ice crystals
    crystals: [T(12), T(14)],       // Kar appears, crystals join into flakes
    fall: [T(14), T(18)],           // chorus: flakes drift down
    wind: [T(18), T(20)],           // Rüzgâr blows them gently
    ground: [T(20), T(22)],         // snow settles on Toprak
    melt: [T(22), T(24)],           // warm air: snow → rain near the ground
    flow: [T(24), T(26)],           // water flows to the stream, the cycle again
    fire: [T(26), T(27)],           // Ateş far away
    spark: [T(27), T(29)],          // Şimşek's tiny harmless spark
    rainbow: [T(29), T(31)],        // Gökkuşağı with Güneş and Su
    finale: [T(31), DURATION],      // all together to camera
  };

  const out = { BPM, BEAT, BAR, SLOT, OFFSET, FPS, BARS, DURATION, T, m, lines, chords, speech, S };
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
  else globalThis.SCORE = out;
})();
