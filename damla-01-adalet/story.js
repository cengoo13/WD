// STORY — turns an ordered beat sheet into timed events: dialogue lines, action beats, moods,
// mouth syllables and sound effects. score.js calls Story.build(); song.js and film.js read the result,
// so a line's text, the babble that "speaks" it and the mouth that moves are always in sync.
(function () {
  const node = typeof require !== 'undefined' && typeof module !== 'undefined';

  const VOWELS = /[aeıioöuüâîû]/gi;
  const wordsOf = (s) => s.trim().split(/\s+/).filter(Boolean);

  // reading time for young viewers (no voiceover): generous, never shorter than 2.4 s
  const readTime = (text) => Math.min(6.4, Math.max(2.4, 1.5 + wordsOf(text).length * 0.42));

  // items: [{ id?, say, who, dur?, gap?, mood? } | { id, act, dur, gap?, mood?, sfx? } | { mood }]
  function build(items, { start = 0, tail = 0, speakers = {}, voices = null } = {}) {
    let t = start;
    const lines = [], beats = {}, moods = [], syl = [], sfx = [];
    let mood = null;
    for (const it of items) {
      if (it.at !== undefined) t = it.at;
      if (it.gap) t += it.gap;
      if (it.mood && it.mood !== mood) { mood = it.mood; moods.push({ t, mood }); }
      if (it.say !== undefined) {
        const v = voices && voices[it.who + '|' + it.say];
        const LEAD = 0.25; // the voice starts once the bubble has popped
        const dur = Math.max(it.dur || readTime(it.say), v ? LEAD + v.dur + 0.65 : 0);
        const line = { id: it.id, t, end: t + dur, who: it.who, text: it.say, tts: it.tts || null, act: it.do || null };
        if (v) line.voice = { file: v.file, at: t + LEAD, dur: v.dur, env: v.env };
        lines.push(line);
        if (it.id) beats[it.id] = { t0: t, t1: t + dur };
        // babble syllables: one per vowel, ~6.5 a second, starting 0.15 s after the bubble pops
        const vs = (it.say.match(VOWELS) || []).map((v) => v.toLowerCase());
        const step = Math.min(0.155, (dur - 0.8) / Math.max(1, vs.length));
        const sp = speakers[it.who] || {};
        vs.forEach((v, i) => {
          // a word gap = a tiny pause: look up how many spaces precede this vowel's position
          syl.push({ t: t + 0.15 + i * step, who: it.who, v, i, n: vs.length, pitch: sp.pitch || 76, q: /[?]\s*$/.test(it.say) && i >= vs.length - 2 });
        });
        line.talkEnd = t + 0.15 + vs.length * step + 0.1;
        t += dur;
      } else if (it.act !== undefined) {
        const dur = it.dur || 1;
        beats[it.act] = { t0: t, t1: t + dur };
        for (const s of it.sfx || []) sfx.push({ ...s, t: t + (s.at || 0) });
        if (!it.parallel) t += dur;
      }
    }
    const DURATION = t + tail;
    return { lines, beats, moods, syl, sfx, DURATION };
  }

  // mood at time t (used by song.js for the arrangement and by film.js for light)
  const moodAt = (moods, t) => { let m = moods[0] ? moods[0].mood : 'happy'; for (const x of moods) if (x.t <= t + 1e-6) m = x.mood; return m; };

  // narration outside the bubbles (title, lesson, question): [{ who, text, at } | { who, text, after }]
  function narration(voices, list) {
    const out = []; let t = 0;
    for (const n of list) {
      const v = voices && voices[n.who + '|' + n.text];
      const at = n.at !== undefined ? n.at : t + (n.after || 0);
      const item = { who: n.who, text: n.text, t: at };
      if (v) item.voice = { file: v.file, at, dur: v.dur, env: v.env };
      t = at + (v ? v.dur : 2.5);
      out.push(item);
    }
    return out;
  }

  const Story = { build, narration, readTime, moodAt, wordsOf };
  if (node) module.exports = Story; else globalThis.Story = Story;
})();
