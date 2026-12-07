// BÖLÜM 2 — ÖZGÜRLÜK: Kendi Yolumu Seçiyorum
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
    pitir: { name: 'Pıtır', color: '#1F9AB4', pitch: m('D6'), type: 'alto', gain: 0.42, pan: -0.3, blip: 0.08 },
    sipsip: { name: 'Şıpşıp', color: '#4F64CC', pitch: m('E5'), type: 'alto', gain: 0.45, pan: 0.3 },
    ruzgar: { name: 'Rüzgâr', color: '#5C6F91', pitch: m('G3'), type: 'tenor', gain: 0.55 },
  };

  const story = Story.build([
    { at: 0.3, mood: 'happy', act: 'open', dur: 2.4, sfx: [{ kind: 'boing', at: 0.25 }, { kind: 'land', at: 1.0 }] },
    { act: 'title', dur: 4.6, sfx: [{ kind: 'title', at: 0.05 }] },
    { id: 'yolculuk', who: 'damla', say: 'Bugün gökyüzünde heyecanlı bir yolculuk var!' },
    { id: 'nereye', who: 'damla', say: 'Hepimiz nereye gideceğiz?' },
    { mood: 'wind', act: 'windCome', dur: 2.0, sfx: [{ kind: 'wind', at: 0, len: 2.6 }] },
    { id: 'ayniyon', who: 'ruzgar', say: 'Hepiniz aynı yöne gitmelisiniz!' },
    { id: 'orman', who: 'damla', say: 'Ama ben ormandaki çiçekleri ziyaret etmek istiyorum!' },
    { mood: 'happy', id: 'deniz', who: 'pitir', say: 'Ben denize gitmek istiyorum!' },
    { id: 'gol', who: 'sipsip', say: 'Ben de göle!' },
    { id: 'farkli', who: 'pitir', say: 'Hepimiz farklı yerlere gitmek isteyebilir miyiz?' },
    { id: 'elbette', who: 'damla', say: 'Elbette! Hepimizin farklı istekleri olabilir.' },
    { id: 'hakli', who: 'ruzgar', say: 'Haklısınız. Herkes kendi yolunu seçebilir!' },
    { mood: 'joy', act: 'friendsGo', dur: 3.0, sfx: [{ kind: 'boing', at: 0.2 }, { kind: 'whoosh', at: 0.45 }, { kind: 'boing', at: 1.0 }, { kind: 'whoosh', at: 1.25 }] },
    { act: 'damlaJump', dur: 1.8, sfx: [{ kind: 'boing', at: 0.35 }, { kind: 'fall', at: 0.6, len: 1.2 }] },
    { mood: 'think', act: 'descend', dur: 2.2, sfx: [{ kind: 'chirp', at: 1.3, n: 3 }] },
    { id: 'dur', who: 'damla', say: 'Dur! Aşağıda bir kuş yuvası var!' },
    { id: 'dikkat', who: 'damla', say: 'Dikkatli olmalıyım. Yuvaya zarar vermemeliyim!' },
    { act: 'steer', dur: 2.6, sfx: [{ kind: 'whoosh', at: 0.2, len: 1.0 }, { kind: 'plop', at: 2.4, p: 700 }] },
    { mood: 'joy', act: 'water', dur: 2.6, sfx: [{ kind: 'magic', at: 0.1 }, { kind: 'chirp', at: 1.2, n: 4 }] },
    { act: 'friends', dur: 4.2, sfx: [{ kind: 'splash', at: 0.4, pan: -0.3 }, { kind: 'splash', at: 1.6, pan: 0.3 }, { kind: 'sparkle', at: 2.4 }] },
    { mood: 'end', id: 'ozgurluk', who: 'damla', say: 'Özgürlük, seçim yapabilmektir.' },
    { id: 'zarar', who: 'damla', say: 'Ama seçimlerimizle başkalarına zarar vermemeliyiz!' },
    { act: 'value', dur: 8.6, sfx: [{ kind: 'chime', at: 0.0 }, { kind: 'sparkle', at: 1.6 }] },
  ], { speakers: SPEAKERS, voices: VOICES });

  const { lines, beats, moods, syl } = story;
  const DURATION = story.DURATION;
  const B = beats;
  const SFX = [...story.sfx];

  const markers = {
    land: { t: B.open.t0 + 1.0, sync: 'av' },
    title: B.title.t0,
    wind: B.windCome.t0,
    go: B.friendsGo.t0,
    jump: B.damlaJump.t0,
    descend: { t: B.descend.t0, sync: 'v' },
    steer: B.steer.t0,
    water: { t: B.water.t0, sync: 'v' },
    friends: { t: B.friends.t0, sync: 'v' },
    value: B.value.t0,
  };
  const subtitles = lines.map((l) => ({ t: l.t, end: l.end, text: `${SPEAKERS[l.who].name}: ${l.text}` }));
  const S = {};
  moods.forEach((x, i) => { S[`${i}-${x.mood}`] = [x.t, i + 1 < moods.length ? moods[i + 1].t : DURATION]; });

  const SCORE = {
    FPS, FORMAT, W, H, SAFE, STYLE, DURATION, clock, T, BEAT, m, S, SEED: 22,
    SPEAKERS, lines, beats, moods, syl, SFX, markers, subtitles,
    EPISODE: { ep: 'BÖLÜM 2', value: 'Özgürlük', sub: 'Kendi Yolumu Seçiyorum', color: '#2E8BC9',
      lesson: 'Özgürlük, sorumlulukla güzelleşir.', question: 'Bugün sen neyi kendin seçtin?' },
  };
  // Damla reads the title, the lesson and the question aloud
  SCORE.NARR = Story.narration(VOICES, [
    { who: 'damla', text: 'Damla ile Değerlerimizi Öğreniyoruz! İkinci bölüm: Özgürlük!', at: B.title.t0 + 0.3 },
    { who: 'damla', text: SCORE.EPISODE.lesson, at: B.value.t0 + 0.5 },
    { who: 'damla', text: SCORE.EPISODE.question, after: 0.6 },
  ]);
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
