// BÖLÜM 1 — ADALET: Herkesin Hakkı Var
// The single source of truth: every line, action, mood and sound is timed here.
(function () {
  const node = typeof require !== 'undefined' && typeof module !== 'undefined';
  const U = node ? require('./engine/util') : globalThis.U;
  const MU = node ? require('./engine/music') : globalThis.MUSIC;
  const Story = node ? require('./story') : globalThis.Story;
  const { m, makeClock } = MU;
  // recorded voices (python3 voice_tts.py writes voices.js); NO_VOICES=1 lays the film out without them
  const VOICES = node ? (process.env.NO_VOICES ? null : (() => { try { return require('./voices'); } catch (e) { return null; } })()) : (globalThis.VOICES || null);

  const FPS = 30;
  const FORMAT = U.pickFormat('9:16');
  const [W, H] = U.formatSize(FORMAT);
  const SAFE = U.safeArea(W, H);
  const clock = makeClock({ bpm: 100, offset: 0 });
  const { T, BEAT } = clock;
  const STYLE = 'flat';

  const SPEAKERS = {
    damla: { name: 'Damla', color: '#2A86D6', pitch: m('A5'), type: 'alto', gain: 0.5 },
    buyuk: { name: 'Büyük Çiçek', color: '#D94A7A', pitch: m('D4'), type: 'tenor', gain: 0.55, pan: -0.3 },
    kucuk: { name: 'Küçük Çiçek', color: '#E0A100', pitch: m('E6'), type: 'alto', gain: 0.4, pan: 0.3, blip: 0.08 },
  };

  const story = Story.build([
    { at: 0.3, mood: 'happy', act: 'open', dur: 2.4, sfx: [{ kind: 'fall', at: 0.2 }, { kind: 'land', at: 1.2 }] },
    { act: 'title', dur: 4.6, sfx: [{ kind: 'title', at: 0.05 }] },
    { id: 'merhaba', who: 'damla', say: 'Merhaba arkadaşlar!' },
    { id: 'sorun', who: 'damla', say: 'Bugün ormanda küçük bir sorun var. Gelin, birlikte çözelim!' },
    { mood: 'tension', act: 'toFlowers', dur: 2.4, sfx: [{ kind: 'whoosh', at: 0.1, len: 0.8 }] },
    { id: 'buyuk1', who: 'buyuk', say: 'Ben en büyüğüm! Suyun çoğu benim olmalı!' },
    { id: 'kucuk1', who: 'kucuk', say: 'Ama benim de suya ihtiyacım var!' },
    { mood: 'think', id: 'hmm', who: 'damla', say: 'Hmm... En büyük olan, en çok mu almalı?', tts: 'Hımm... En büyük olan, en çok mu almalı?' },
    { act: 'wrong', dur: 2.0 },
    { act: 'notice', dur: 2.8, sfx: [{ kind: 'pop', at: 0.5, p: 500 }, { kind: 'gasp', at: 1.3 }] },
    { id: 'dakika', who: 'damla', say: 'Bir dakika! Herkesin suya ihtiyacı var.' },
    { id: 'ayni', who: 'damla', say: 'Ama herkesin ihtiyacı aynı mı?' },
    { id: 'nemli', who: 'buyuk', say: 'Aslında... benim toprağım hâlâ biraz nemli.' },
    { id: 'kuru', who: 'kucuk', say: 'Benim yapraklarım ise kupkuru...' },
    { mood: 'happy', id: 'paylas', who: 'damla', say: 'O zaman suyu ihtiyaca göre paylaşalım!' },
    { mood: 'joy', act: 'share', dur: 4.0 },
    { act: 'bloom', dur: 2.4, sfx: [{ kind: 'magic', at: 0.0 }] },
    { id: 'tesekkur', who: 'kucuk', say: 'Teşekkür ederim Damla!' },
    { id: 'mutlu', who: 'buyuk', say: 'Paylaşınca ikimiz de mutlu olduk!' },
    { mood: 'end', id: 'adalet', who: 'damla', say: 'Adalet, herkese hakkını vermek ve ihtiyaçları da gözetmektir!' },
    { act: 'value', dur: 8.6, sfx: [{ kind: 'chime', at: 0.0 }, { kind: 'sparkle', at: 1.6 }] },
  ], { speakers: SPEAKERS, voices: VOICES });

  const { lines, beats, moods, syl } = story;
  const DURATION = story.DURATION;
  const B = beats;

  // ---------- the little droplets that carry the water: who goes where, and when ----------
  // 0 goes to the big flower by mistake (Damla's first, wrong idea), then 1-3 to the small one and 4 to the big one.
  const HOP = 0.62;
  const hops = [
    { i: 0, to: 'big', t: B.wrong.t0 + 0.6, midi: m('C5') },
    { i: 1, to: 'small', t: B.share.t0 + 0.3, midi: m('F5') },
    { i: 2, to: 'small', t: B.share.t0 + 1.1, midi: m('A5') },
    { i: 3, to: 'small', t: B.share.t0 + 1.9, midi: m('C6') },
    { i: 4, to: 'big', t: B.share.t0 + 2.7, midi: m('F6') },
  ].map((h) => ({ ...h, land: h.t + HOP }));

  const SFX = [...story.sfx];
  for (const h of hops) { SFX.push({ kind: 'boing', t: h.t }); SFX.push({ kind: 'note', t: h.land, midi: h.midi, pan: h.to === 'big' ? -0.4 : 0.4 }); SFX.push({ kind: 'splash', t: h.land, pan: h.to === 'big' ? -0.4 : 0.4 }); }

  const markers = {
    land: { t: B.open.t0 + 1.2, sync: 'av' },
    title: B.title.t0,
    flowers: B.toFlowers.t0,
    notice: B.notice.t0,
    share: B.share.t0,
    bloom: { t: B.bloom.t0, sync: 'v' },
    value: B.value.t0,
  };
  const subtitles = lines.map((l) => ({ t: l.t, end: l.end, text: `${SPEAKERS[l.who].name}: ${l.text}` }));
  const S = {}; // sections for the level meter: one per beat/line
  moods.forEach((x, i) => { S[`${i}-${x.mood}`] = [x.t, i + 1 < moods.length ? moods[i + 1].t : DURATION]; });

  const SCORE = {
    FPS, FORMAT, W, H, SAFE, STYLE, DURATION, clock, T, BEAT, m, S, SEED: 11,
    SPEAKERS, lines, beats, moods, syl, hops, HOP, SFX, markers, subtitles,
    EPISODE: { ep: 'BÖLÜM 1', value: 'Adalet', sub: 'Herkesin Hakkı Var', color: '#E07A2E',
      lesson: 'Adalet, herkesin hakkını korumaktır.', question: 'Sen olsan suyu nasıl paylaşırdın?' },
  };
  // Damla reads the title, the lesson and the question aloud
  SCORE.NARR = Story.narration(VOICES, [
    { who: 'damla', text: 'Damla ile Değerlerimizi Öğreniyoruz! Birinci bölüm: Adalet!', at: B.title.t0 + 0.3 },
    { who: 'damla', text: SCORE.EPISODE.lesson, at: B.value.t0 + 0.5 },
    { who: 'damla', text: SCORE.EPISODE.question, after: 0.6 },
  ]);
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
