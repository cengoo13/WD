// BÖLÜM 3 — AİLE BÜTÜNLÜĞÜ: Birlikte Daha Güçlüyüz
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
  const clock = makeClock({ bpm: 92, offset: 0 });
  const { T, BEAT } = clock;
  const STYLE = 'flat';

  const SPEAKERS = {
    damla: { name: 'Damla', color: '#2A86D6', pitch: m('A5'), type: 'alto', gain: 0.5 },
    anne: { name: 'Anne Damla', color: '#D9567F', pitch: m('E5'), type: 'alto', gain: 0.5, pan: -0.25 },
    baba: { name: 'Baba Damla', color: '#1F5FA8', pitch: m('C4'), type: 'tenor', gain: 0.55, pan: 0.25 },
    komsu: { name: 'Komşu Damla', color: '#25877A', pitch: m('G5'), type: 'alto', gain: 0.45, pan: 0.35 },
  };

  const story = Story.build([
    { at: 0.3, mood: 'happy', act: 'open', dur: 2.4, sfx: [{ kind: 'boing', at: 0.25 }, { kind: 'land', at: 1.0 }] },
    { act: 'title', dur: 4.6, sfx: [{ kind: 'title', at: 0.05 }] },
    { id: 'mutlu', who: 'damla', say: 'Ailemle birlikte bulutlarda mutlu mutlu yaşıyoruz!' },
    { id: 'uyari', who: 'anne', say: 'Damla, bugün rüzgâr çıkabilir. Yanımızdan ayrılma, olur mu?' },
    { id: 'tamam', who: 'damla', say: 'Tamam anneciğim!' },
    { mood: 'wind', act: 'gust', dur: 1.4, sfx: [{ kind: 'wind', at: 0, len: 4.5, gain: 1.2 }] },
    { id: 'aman', who: 'damla', say: 'Aman! Rüzgâr çok güçlü!' },
    { act: 'blown', dur: 2.2, sfx: [{ kind: 'whoosh', at: 0.1, len: 1.0, f0: 300, f1: 2500 }, { kind: 'whoosh', at: 0.9, len: 1.2 }] },
    { mood: 'sad', act: 'alone', dur: 2.4, sfx: [{ kind: 'plop', at: 0.6, p: 600 }] },
    { id: 'nerede', who: 'damla', say: 'Anne! Baba! Neredesiniz?' },
    { act: 'scared', dur: 2.0, sfx: [{ kind: 'heart', at: 0.2 }, { kind: 'heart', at: 1.1 }] },
    { mood: 'calm', id: 'hatirla', who: 'damla', say: 'Annem ne demişti? Kaybolursam olduğum yerde kalıp seslenmeliyim.' },
    { id: 'cesur', who: 'damla', say: 'Korkmayacağım. Burada bekleyip sesleneceğim!' },
    { mood: 'tension', act: 'search', dur: 2.4, sfx: [{ kind: 'whoosh', at: 0.2, len: 0.9 }] },
    { id: 'yardim', who: 'komsu', say: 'Biz de yardım edelim! Hep birlikte arayalım!' },
    { id: 'duyuyor', who: 'anne', say: 'Damla! Sesimizi duyabiliyor musun?' },
    { mood: 'happy', id: 'buradayim', who: 'damla', say: 'Buradayım! Buradayım!' },
    { id: 'geliyoruz', who: 'baba', say: 'Hemen geliyoruz!' },
    { mood: 'joy', act: 'reunite', dur: 3.0, sfx: [{ kind: 'land', at: 1.2 }, { kind: 'hug', at: 1.8 }, { kind: 'sparkle', at: 1.9 }] },
    { id: 'ozledim', who: 'damla', say: 'Sizi çok özledim!' },
    { id: 'akilli', who: 'anne', say: 'Biz de seni! Olduğun yerde beklemen çok akıllıcaydı.' },
    { id: 'destek', who: 'baba', say: 'Zor zamanlarda birbirimize destek oluruz.' },
    { act: 'home', dur: 2.4, sfx: [{ kind: 'magic', at: 0.1 }] },
    { mood: 'end', id: 'aile', who: 'damla', say: 'Aile, birbirimizi sevdiğimiz, koruduğumuz ve desteklediğimiz yerdir!' },
    { act: 'value', dur: 8.6, sfx: [{ kind: 'chime', at: 0.0 }, { kind: 'sparkle', at: 1.6 }] },
  ], { speakers: SPEAKERS, voices: VOICES });

  const { lines, beats, moods, syl } = story;
  const DURATION = story.DURATION;
  const B = beats;
  const SFX = [...story.sfx];

  const markers = {
    land: { t: B.open.t0 + 1.0, sync: 'av' },
    title: B.title.t0,
    gust: B.gust.t0,
    alone: { t: B.alone.t0, sync: 'v' },
    search: { t: B.search.t0, sync: 'v' },
    reunite: B.reunite.t0,
    home: { t: B.home.t0, sync: 'v' },
    value: B.value.t0,
  };
  const subtitles = lines.map((l) => ({ t: l.t, end: l.end, text: `${SPEAKERS[l.who].name}: ${l.text}` }));
  const S = {};
  moods.forEach((x, i) => { S[`${i}-${x.mood}`] = [x.t, i + 1 < moods.length ? moods[i + 1].t : DURATION]; });

  const SCORE = {
    FPS, FORMAT, W, H, SAFE, STYLE, DURATION, clock, T, BEAT, m, S, SEED: 33,
    SPEAKERS, lines, beats, moods, syl, SFX, markers, subtitles,
    EPISODE: { ep: 'BÖLÜM 3', value: 'Aile Bütünlüğü', sub: 'Birlikte Daha Güçlüyüz', color: '#D94A5A',
      lesson: 'Ailede sevgi ve dayanışma bizi güçlendirir.', question: 'Sen bugün ailene nasıl destek oldun?' },
  };
  // Damla reads the title, the lesson and the question aloud
  SCORE.NARR = Story.narration(VOICES, [
    { who: 'damla', text: 'Damla ile Değerlerimizi Öğreniyoruz! Üçüncü bölüm: Aile bütünlüğü!', at: B.title.t0 + 0.3 },
    { who: 'damla', text: SCORE.EPISODE.lesson, at: B.value.t0 + 0.5 },
    { who: 'damla', text: SCORE.EPISODE.question, after: 0.6 },
  ]);
  if (node) module.exports = SCORE; else globalThis.SCORE = SCORE;
})();
