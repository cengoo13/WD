// THE SCORE: "Damla ve Sihirli Işık". The single source of truth for music AND picture.
(function () {
  const node = typeof require !== 'undefined';
  const U = node ? require('./engine/util') : globalThis.U;
  const MU = node ? require('./engine/music') : globalThis.MUSIC;
  const { m, makeClock, placeBar, makeChords } = MU;

  const FPS = 30;
  const FORMAT = U.pickFormat('16:9');
  const [W, H] = U.formatSize(FORMAT);
  const SAFE = U.safeArea(W, H);
  const WIDE = W / H > 1.2;
  const clock = makeClock({ bpm: 90, offset: 0.5 }); // 1 beat = 0.667s, 1 bar = 2.667s
  const { T, BEAT } = clock;
  const DURATION = T(24) + 2.2; // ~66.7s

  const S = {
    intro: [0, T(4)], // night sky, stars = music box notes, title
    walk: [T(4), T(8)], // Damla walks through the forest, steps = pizzicato
    firefly: [T(8), T(12)], // Işıltı appears, every blink = a note
    castle: [T(12), T(16)], // the castle under the spell, timpani heartbeat
    build: [T(16), T(17, 3)], // lantern raised, count "Bir! İki! Üç!"
    breath: [T(17, 3), T(18)],
    drop: [T(18), T(22)], // the spell breaks: colours return
    outro: [T(22), DURATION],
  };

  const { chords, chordAt } = makeChords(clock, {
    Dm: { notes: ['A3', 'D4', 'F4'], bass: 'D2' },
    Bb: { notes: ['Bb3', 'D4', 'F4'], bass: 'Bb1' },
    F: { notes: ['A3', 'C4', 'F4'], bass: 'F2' },
    C: { notes: ['G3', 'C4', 'E4'], bass: 'C2' },
    Gm: { notes: ['G3', 'Bb3', 'D4'], bass: 'G1' },
    A: { notes: ['A3', 'C#4', 'E4'], bass: 'A1' },
    Csus: { notes: ['G3', 'C4', 'F4'], bass: 'C2' },
    Fmaj9: { notes: ['A3', 'C4', 'E4', 'G4'], bass: 'F1' },
  }, [
    // intro + walk (mystery, minor)
    [0, 0, 4, 'Dm'], [1, 0, 4, 'Bb'], [2, 0, 4, 'F'], [3, 0, 4, 'C'],
    [4, 0, 4, 'Dm'], [5, 0, 4, 'Bb'], [6, 0, 4, 'F'], [7, 0, 4, 'C'],
    // firefly (wonder)
    [8, 0, 4, 'F'], [9, 0, 4, 'C'], [10, 0, 4, 'Dm'], [11, 0, 4, 'Bb'],
    // castle (dark)
    [12, 0, 4, 'Dm'], [13, 0, 4, 'Gm'], [14, 0, 4, 'Dm'], [15, 0, 4, 'A'],
    // build
    [16, 0, 4, 'Bb'], [17, 0, 3, 'Csus'],
    // drop (triumph, major)
    [18, 0, 4, 'F'], [19, 0, 4, 'C'], [20, 0, 4, 'Dm'], [21, 0, 2, 'Bb'], [21, 2, 2, 'C'],
    // outro
    [22, 0, 4, 'F'], [23, 0, 4, 'Fmaj9'], [24, 0, 4, 'Fmaj9'],
  ]);

  // ---------- melodies (8th-note grid: [note, start8th, dur8ths]) ----------
  const MYST = { // the minor theme
    0: [['A4', 0, 2], ['D5', 2, 1], ['E5', 3, 1], ['F5', 4, 3], ['E5', 7, 1]],
    1: [['D5', 0, 4], ['F5', 4, 2], ['D5', 6, 2]],
    2: [['C5', 0, 2], ['F5', 2, 1], ['A5', 3, 1], ['G5', 4, 3], ['F5', 7, 1]],
    3: [['E5', 0, 6], ['G4', 6, 2]],
  };
  const WONDER = { // firefly: lighter, higher, more notes
    0: [['C6', 0, 1], ['A5', 1, 1], ['F5', 2, 1], ['A5', 3, 1], ['C6', 4, 2], ['F6', 6, 2]],
    1: [['E6', 0, 1], ['C6', 1, 1], ['G5', 2, 1], ['C6', 3, 1], ['E6', 4, 2], ['G6', 6, 2]],
    2: [['F6', 0, 1], ['D6', 1, 1], ['A5', 2, 1], ['D6', 3, 1], ['F6', 4, 2], ['A6', 6, 2]],
    3: [['F6', 0, 2], ['D6', 2, 2], ['Bb5', 4, 4]],
  };
  const HERO = { // the triumphant theme for the drop
    0: [['C5', 0, 2], ['F5', 2, 1], ['A5', 3, 1], ['G5', 4, 2], ['F5', 6, 1], ['E5', 7, 1]],
    1: [['E5', 0, 3], ['C5', 3, 1], ['D5', 4, 2], ['E5', 6, 2]],
    2: [['F5', 0, 2], ['A5', 2, 1], ['F5', 3, 1], ['E5', 4, 2], ['D5', 6, 1], ['C5', 7, 1]],
    3: [['D5', 0, 3], ['C5', 3, 1], ['E5', 4, 2], ['G5', 6, 2]],
  };

  const ev = {
    title: T(2), // the title appears on a harp + bell hit
    damlaIn: T(4),
    fireflyIn: T(8), // Işıltı lights up
    castleCut: T(12),
    thunder: T(14), // lightning over the castle
    lanternUp: T(16),
    counts: [T(17, 0), T(17, 1), T(17, 2)], // "Bir! İki! Üç!"
    breath: T(17, 3),
    drop: T(18),
    fireworks: [T(19), T(20), T(21), T(21, 2)],
    outro: T(22),
  };

  // stars in the intro: every music-box note lights one star (higher note = higher star)
  const starNotes = [0, 1, 2, 3].flatMap((b) => placeBar(clock, MYST[b], b, 12)).map((n, i, all) => ({
    ...n, i,
    x: U.remap(n.t, all[0].t, all[all.length - 1].t, W * 0.12, W * 0.88) + (U.hash(i, 7) - 0.5) * 60,
    y: U.remap(n.midi, m('G5'), m('A6'), H * 0.42, H * 0.1) + (U.hash(i, 9) - 0.5) * 40,
  }));
  // walk melody: the theme again, on strings
  const walkMel = [4, 5, 6, 7].flatMap((b) => placeBar(clock, MYST[b - 4], b));
  // Damla's footsteps, one on every beat of the walk
  const steps = []; for (let b = 4; b < 8; b++) for (let k = 0; k < 4; k++) steps.push(T(b, k));
  // firefly melody: every note = a blink
  const fireflyNotes = [8, 9, 10, 11].flatMap((b) => placeBar(clock, WONDER[b - 8], b));
  // the castle heartbeat (timpani on beats 1 and 3)
  const heart = []; for (let b = 12; b < 16; b++) { heart.push(T(b, 0)); heart.push(T(b, 2)); }
  // drop: the hero theme on brass; each note lights a castle window
  const brass = [18, 19, 20, 21].flatMap((b) => placeBar(clock, HERO[b - 18], b));
  // outro reprise on the music box
  const outroMel = [...placeBar(clock, HERO[0], 22, 12), { t: T(23), dur: 3, midi: m('F6') }];

  const markers = {
    title: { t: ev.title, sync: 'av' },
    damla: ev.damlaIn,
    firefly: { t: ev.fireflyIn, sync: 'av' },
    castle: ev.castleCut,
    thunder: { t: ev.thunder, sync: 'av' },
    count: ev.counts[0],
    breath: ev.breath,
    drop: { t: ev.drop, sync: 'av' },
    fw1: { t: ev.fireworks[0], sync: 'a' },
    outro: ev.outro,
  };

  const cx = (w) => (W - w) / 2;
  const captions = [
    { t: T(0, 1), end: T(1, 3), text: 'Bir varmış, bir yokmuş...', x: 140, y: 120, rot: -0.03, size: 64 },
    { t: T(4, 1), end: T(5, 3.4), text: 'Cesur bir kız varmış: adı Damla\'ymış.', x: 130, y: 110, rot: -0.03, size: 58 },
    { t: T(6, 0), end: T(7, 3.4), text: 'Kırmızı pelerini ve sihirli asası hep yanındaymış.', x: 120, y: 110, rot: 0.025, size: 54 },
    { t: T(8, 1), end: T(9, 3.4), text: 'Bir gün, minik bir kuş ona şarkı söylemiş.', x: 130, y: 110, rot: -0.025, size: 56 },
    { t: T(10, 0), end: T(11, 3.4), text: '"Benimle gel!" demiş Pıtır.', x: 180, y: 110, rot: 0.03, size: 60 },
    { t: T(12, 1), end: T(13, 3.4), text: 'Kara bir büyü, şatonun bütün renklerini çalmış.', x: 110, y: 100, rot: -0.02, size: 54 },
    { t: T(14, 1), end: T(15, 3.4), text: 'Damla korkmamış. Asasını havaya kaldırmış!', x: 120, y: 100, rot: 0.025, size: 56 },
    { t: T(18, 2), end: T(20, 3.4), text: 'Büyü bozulmuş! Renkler geri gelmiş!', x: 220, y: 100, rot: -0.03, size: 64 },
  ];
  const counts = ['Bir!', 'İki!', 'Üç!'];
  const endText = { line: 'Cesaret, en parlak ışıktır.', t: T(22, 1), sub: { t: T(23, 1), text: '~ Son ~' } };

  const SCORE = { FPS, FORMAT, W, H, SAFE, WIDE, DURATION, clock, T, BEAT, S, m, chords, chordAt, MYST, WONDER, HERO, ev, markers, starNotes, walkMel, steps, fireflyNotes, heart, brass, outroMel, captions, counts, endText, cx };
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
