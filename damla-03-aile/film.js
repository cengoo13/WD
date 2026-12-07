// BÖLÜM 3 — AİLE BÜTÜNLÜĞÜ. Draws frame t (pure function of t). Timing comes from score.js.
(function () {
  const U = globalThis.U, G = globalThis.G, D = globalThis.D, S = globalThis.SCORE, Studio = globalThis.Studio;
  const { clamp, lerp, ease } = U;
  const { beats: B, lines, syl } = S;
  const W = G.W, H = G.H;
  const TAU = Math.PI * 2;
  D.speakers(S.SPEAKERS);

  const lineAt = (t) => lines.find((l) => t >= l.t && t <= l.end);
  const inB = (t, id) => B[id] && t >= B[id].t0 && t < B[id].t1;
  const after = (t, id) => B[id] && t >= B[id].t0;
  const lineById = (id) => lines.find((l) => l.id === id);
  const inLine = (t, id) => { const l = lineById(id); return l && t >= l.t && t <= l.end; };
  const SEARCH0 = B.search.t0, SEARCH1 = lineById('buradayim').t; // the search scene

  const LOOKS = {
    damla: { hue: 'damla', lashes: true, s: 0.82 },
    anne: { hue: 'anne', lashes: true, extra: 'flower', s: 1.02 },
    baba: { hue: 'baba', extra: 'mustache', thickBrows: true, s: 1.14, curl: 1 },
    komsu: { hue: 'komsu', s: 0.8 },
  };
  const ch = (who, t, o) => {
    const base = { ...LOOKS[who], blink: D.blinkAt(t, who.length * 3), blush: 0.6, eyes: 'open', smile: 0.8 };
    base.mouth = D.mouthFrom(syl, who, t); base.round = D.mouthShape(syl, who, t);
    return Object.assign(base, o);
  };

  // ================================================================ the cloud home
  const TOP = 1400;
  function cloudHome(ctx, t, { rainbow = 0, wind = 0 } = {}) {
    D.sky(ctx, '#5DB4F2', '#D6F1FF', -300, H + 200);
    D.sun(ctx, 860, 330, 60, t);
    if (rainbow > 0) {
      ctx.save(); ctx.globalAlpha = rainbow * 0.8; ctx.lineWidth = 34;
      ['#FF6B6B', '#FFA94D', '#FFE066', '#69DB7C', '#4DABF7', '#9775FA'].forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(540, 1250, 720 - i * 34, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); });
      ctx.restore();
    }
    for (let i = 0; i < 5; i++) D.cloud(ctx, ((i * 330 + t * (10 + i * 5) * (1 + wind * 12)) % 1600) - 260, 220 + i * 120, 150 + 40 * (i % 3), { alpha: 0.75 });
    for (let i = 0; i < 9; i++) D.cloud(ctx, -100 + i * 160, 1720 + (i % 2) * 40, 300, { alpha: 0.95, shade: '#CFE3F3' });
    // the platform
    const bumps = [[-40, 0, 170], [170, -40, 190], [380, -60, 200], [600, -70, 210], [820, -50, 200], [1030, -20, 180], [1200, 10, 170]];
    ctx.fillStyle = '#D7E7F5'; for (const [x, y, r] of bumps) { ctx.beginPath(); ctx.arc(x, TOP + 140 + y, r, 0, TAU); ctx.fill(); }
    ctx.fillRect(-200, TOP + 140, W + 400, 300);
    ctx.fillStyle = '#FFFFFF'; for (const [x, y, r] of bumps) { ctx.beginPath(); ctx.arc(x, TOP + 130 + y, r * 0.95, 0, TAU); ctx.fill(); }
    ctx.fillRect(-200, TOP + 130, W + 400, 260);
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(60 + i * 140, TOP + 50 + (i % 2) * 20, 60, 0, TAU); ctx.fill(); }
    // a little cloud house in the back
    ctx.save(); ctx.translate(1010, TOP - 10);
    ctx.fillStyle = '#EAF4FF'; D.roundRect(ctx, -110, -170, 220, 170, 50); ctx.fill();
    ctx.strokeStyle = '#B9CDE4'; ctx.lineWidth = 5; D.roundRect(ctx, -110, -170, 220, 170, 50); ctx.stroke();
    ctx.fillStyle = '#8EC5FF'; D.roundRect(ctx, -30, -90, 60, 90, 28); ctx.fill();
    ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(-60, -115, 18, 0, TAU); ctx.arc(60, -115, 18, 0, TAU); ctx.fill();
    D.heart(ctx, 0, -135, 0.6, '#FF7FA8');
    ctx.restore();
  }
  const HOME = { anne: 210, damla: 465, baba: 715 };
  function homeScene(ctx, t) {
    const w = inB(t, 'gust') || inLine(t, 'aman') || inB(t, 'blown') ? 1 : 0;
    cloudHome(ctx, t, { wind: w });
    const ln = lineAt(t);
    const look = (who) => { if (!ln || ln.who === who) return 0; return clamp((HOME[ln.who] - HOME[who]) / 200, -1, 1); };
    if (w) D.wind(ctx, t, { y0: 700, y1: TOP + 40, n: 12, strength: 1, seed: 5 });
    // parents
    const reach = inB(t, 'blown') ? clamp((t - B.blown.t0) / 0.3) : 0;
    const anne = ch('anne', t, { x: HOME.anne, y: TOP + 60, look: look('anne') });
    const baba = ch('baba', t, { x: HOME.baba, y: TOP + 60, look: look('baba') });
    if (inLine(t, 'uyari')) { anne.armR = 1.6; anne.bendR = 0.4; anne.brows = 'up'; }
    if (w) { for (const o of [anne, baba]) { o.lean = 0.12; o.shiver = 0.5; o.brows = 'worried'; o.eyes = 'wide'; o.smile = -0.2; } }
    if (reach) { anne.armR = 1.9; anne.bendR = 0.05; baba.armR = 2.0; baba.armL = 1.4; anne.mouth = Math.max(anne.mouth, 0.7); baba.mouth = Math.max(baba.mouth, 0.7); anne.round = baba.round = 1; anne.look = baba.look = 1; anne.lookY = baba.lookY = -1; }
    D.drop(ctx, anne); D.drop(ctx, baba);
    // Damla
    const o = ch('damla', t, { x: HOME.damla, y: TOP + 60, look: look('damla') });
    const op = B.open.t0;
    if (t < op + 1.0) { const k = clamp((t - op - 0.25) / 0.75); const j = Math.sin(k * Math.PI); o.y -= j * 330; o.legs = 'tuck'; o.armL = o.armR = 2.6; o.eyes = 'happy'; o.shadowY = -j * 330; }
    else if (t < op + 1.6) { const k = Math.exp(-(t - op - 1.0) * 9) * Math.cos((t - op - 1.0) * 30); o.sx = 1 + 0.2 * k; o.sy = 1 - 0.2 * k; o.eyes = 'happy'; }
    if (inB(t, 'title')) { o.armR = 2.5 + 0.35 * Math.sin(t * 9); o.eyes = 'happy'; }
    if (inLine(t, 'mutlu')) { o.armL = o.armR = 2.3 + 0.15 * Math.sin(t * 6); o.eyes = 'happy'; }
    if (inLine(t, 'tamam')) { o.eyes = 'happy'; o.armR = 2.4; o.bendR = 0.8; }
    if (inB(t, 'gust') || inLine(t, 'aman')) { o.lean = 0.25; o.shiver = 1; o.eyes = 'wide'; o.brows = 'worried'; o.smile = -0.4; o.armL = 2.0; o.armR = 1.1; o.x += 18; }
    if (inB(t, 'blown')) {
      const k = clamp((t - B.blown.t0) / 1.6);
      o.x = lerp(HOME.damla + 18, 1500, ease.inQuad(k)); o.y = TOP + 60 - Math.sin(k * Math.PI * 0.8) * 700;
      o.rot = k * 5; o.legs = 'tuck'; o.armL = o.armR = 2.7; o.eyes = 'wide'; o.mouth = 0.8; o.round = 1; o.brows = 'worried'; o.noShadow = k > 0.05;
    }
    D.drop(ctx, o);
  }
  const homeHead = (who) => [HOME[who], TOP + 60 - 300 * LOOKS[who].s];

  // ================================================================ the leaf in the forest
  const LEAF = { x: 540, y: 1330 };
  function forest(ctx, t, dark) {
    D.sky(ctx, D.mix('#7CC8F8', '#6C7FB8', dark), D.mix('#E3F6FF', '#F2B99A', dark), -200, 1500);
    D.sun(ctx, 170, 520, 55, t);
    D.hills(ctx, 1150, [D.mix('#A6DD8F', '#6F9C7C', dark), D.mix('#82CB72', '#517F62', dark)]);
    D.tree(ctx, -60, 1520, 1.0, { t, seed: 2 });
    D.tree(ctx, 1150, 1500, 1.1, { t, seed: 6 });
    D.grass(ctx, 1500, { t, color: D.mix('#3E9B4F', '#2E6B44', dark), light: D.mix('#79CF6B', '#5E9A63', dark) });
    // the big leaf on its stalk
    ctx.save();
    ctx.strokeStyle = '#3E8E41'; ctx.lineWidth = 26; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(LEAF.x - 80, 1700); ctx.quadraticCurveTo(LEAF.x - 120, 1500, LEAF.x - 330, LEAF.y + 40); ctx.stroke();
    const g = ctx.createLinearGradient(0, LEAF.y - 60, 0, LEAF.y + 80);
    g.addColorStop(0, '#8BD86F'); g.addColorStop(1, '#3E9B4F');
    ctx.fillStyle = g; ctx.strokeStyle = '#2E7D32'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(LEAF.x - 340, LEAF.y + 40);
    ctx.quadraticCurveTo(LEAF.x - 80, LEAF.y - 70, LEAF.x + 360, LEAF.y - 10);
    ctx.quadraticCurveTo(LEAF.x + 40, LEAF.y + 130, LEAF.x - 340, LEAF.y + 40);
    ctx.fill(); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(LEAF.x - 320, LEAF.y + 38); ctx.quadraticCurveTo(LEAF.x, LEAF.y + 20, LEAF.x + 340, LEAF.y - 8); ctx.stroke();
    ctx.restore();
    // fireflies when it is darker
    if (dark > 0.2) for (let i = 0; i < 10; i++) { const x = 100 + U.hash(i, 1) * 880 + Math.sin(t + i) * 30, y = 900 + U.hash(i, 2) * 500 + Math.cos(t * 1.3 + i) * 20; ctx.fillStyle = `rgba(255,240,150,${dark * (0.5 + 0.5 * Math.sin(t * 3 + i))})`; ctx.beginPath(); ctx.arc(x, y, 7, 0, TAU); ctx.fill(); }
  }
  const PAR = { anne: 290, baba: 790 }; // where the parents land on the leaf
  function leafScene(ctx, t) {
    const reun = after(t, 'reunite');
    const dark = reun ? 0.55 * (1 - clamp((t - B.reunite.t0) / 2)) : after(t, 'hatirla') ? 0.45 : 0.6;
    forest(ctx, t, dark);
    const o = ch('damla', t, { x: LEAF.x, y: LEAF.y + 20, s: 1.0 });
    // arriving
    if (inB(t, 'alone')) {
      const k = clamp((t - B.alone.t0) / 0.6);
      if (k < 1) { o.x = lerp(1300, LEAF.x, k); o.y = lerp(500, LEAF.y + 20, ease.inQuad(k)); o.rot = (1 - k) * 4; o.legs = 'tuck'; o.eyes = 'wide'; o.noShadow = true; o.armL = o.armR = 2.6; }
      else { const a = t - B.alone.t0 - 0.6; const q = Math.exp(-a * 9) * Math.cos(a * 30); o.sx = 1 + 0.22 * q; o.sy = 1 - 0.22 * q; o.look = Math.sin(a * 2.5); o.brows = 'worried'; o.smile = -0.5; o.eyes = 'sad'; }
    }
    if (inLine(t, 'nerede')) { o.armL = o.armR = 2.4; o.bendL = o.bendR = 0.9; o.brows = 'worried'; o.smile = -0.5; o.lookY = -0.7; o.look = Math.sin(t * 1.5); }
    if (inB(t, 'scared')) { o.shiver = 0.6; o.tear = 1; o.eyes = 'sad'; o.brows = 'worried'; o.smile = -0.8; o.armL = o.armR = 0.15; o.sy = 0.94; }
    if (inLine(t, 'hatirla')) { o.armR = 2.6; o.bendR = 1.0; o.lookY = -1; o.look = 0.5; o.brows = 'up'; o.smile = 0; o.tear = clamp(1 - (t - lineById('hatirla').t) / 1.5); }
    if (inLine(t, 'cesur')) { o.armL = 1.0; o.armR = 1.0; o.bendL = o.bendR = 1; o.brows = 'sure'; o.smile = 0.6; o.sy = 1.04; }
    if (inLine(t, 'buradayim')) { const j = Math.abs(Math.sin((t - lineById('buradayim').t) * 5)); o.y -= j * 90; o.legs = j > 0.3 ? 'tuck' : 'stand'; o.shadowY = -j * 90; o.armL = 2.8 + 0.2 * Math.sin(t * 14); o.armR = 2.8 + 0.2 * Math.sin(t * 14 + 2); o.eyes = 'open'; o.brows = 'up'; o.smile = 1; }
    if (inLine(t, 'geliyoruz')) { o.eyes = 'happy'; o.armL = o.armR = 2.2; o.lookY = -1; }
    // parents descend and hug
    if (reun || inLine(t, 'geliyoruz')) {
      const t0 = lineById('geliyoruz').t + 0.6, land = B.reunite.t0 + 1.2, hug = B.reunite.t0 + 1.8;
      for (const who of ['anne', 'baba']) {
        const side = who === 'anne' ? -1 : 1;
        const p = ch(who, t, { x: PAR[who], y: LEAF.y + 10 + (who === 'baba' ? -8 : 0), look: -side * 0.8 });
        if (t < land) { const k = clamp((t - t0) / (land - t0)); if (k <= 0) continue; p.y = lerp(-300, p.y, ease.outCubic(k)); p.legs = 'tuck'; p.noShadow = true; p.armL = p.armR = 2.4; p.eyes = 'open'; p.brows = 'up'; }
        else if (t < hug) { const a = t - land; const q = Math.exp(-a * 9) * Math.cos(a * 30); p.sx = 1 + 0.15 * q; p.sy = 1 - 0.15 * q; }
        if (t >= hug) {
          const k = ease.outCubic(clamp((t - hug) / 0.5));
          p.x = lerp(PAR[who], LEAF.x + side * 170, k); p.eyes = 'happy'; p.smile = 1; p.blush = 0.9;
          if (side < 0) { p.armR = lerp(0.5, 1.75, k); p.bendR = 0.9; } else { p.armL = lerp(0.5, 1.75, k); p.bendL = 0.9; }
          if (inLine(t, 'akilli') && who === 'anne') { p.eyes = 'open'; }
          if (inLine(t, 'destek') && who === 'baba') { p.eyes = 'open'; }
        }
        D.drop(ctx, p);
      }
      if (t >= hug) { o.eyes = inLine(t, 'ozledim') ? 'happy' : 'open'; o.armL = o.armR = 1.6; o.bendL = o.bendR = 0.8; o.blush = 1; o.smile = 1; o.sy = 1 + 0.03 * Math.sin(t * 4); }
    }
    D.drop(ctx, o);
    if (reun) {
      const h0 = B.reunite.t0 + 1.8;
      for (let i = 0; i < 7; i++) { const a = t - h0 - i * 0.35; if (a > 0 && a < 3.2) D.heart(ctx, LEAF.x - 260 + i * 85 + Math.sin(a * 3 + i) * 20, LEAF.y - 420 - a * 140, 0.9, i % 2 ? '#FF7FA8' : '#FF5C7A', 1 - a / 3.2); }
      D.sparkles(ctx, LEAF.x, LEAF.y - 250, 330, t, h0 + 0.1, { n: 16, seed: 12 });
    }
  }
  const leafHead = (who, t) => {
    if (who === 'damla') { let y = LEAF.y + 20 - 330; if (inLine(t, 'buradayim')) y -= 60; return [LEAF.x, y]; }
    const hug = B.reunite.t0 + 1.8;
    const x = t >= hug ? LEAF.x + (who === 'anne' ? -170 : 170) : PAR[who];
    return [x, LEAF.y - 330 * LOOKS[who].s];
  };

  // ================================================================ the search above the trees
  const SP = { anne: [380, 1150], baba: [690, 1190], komsu: [880, 840], komsu2: [170, 850] };
  function searchScene(ctx, t) {
    const a = t - SEARCH0;
    D.sky(ctx, '#6E8FC9', '#F4C6A5', -200, 1600);
    for (let i = 0; i < 4; i++) D.cloud(ctx, ((i * 400 - t * 30) % 1600 + 1600) % 1600 - 260, 300 + i * 110, 200, { alpha: 0.7 });
    // tree tops below
    for (let i = 0; i < 6; i++) D.tree(ctx, -80 + i * 230, 2150 + (i % 2) * 60, 0.95, { t, seed: i });
    const ln = lineAt(t);
    const float = (k) => Math.sin(t * 2.2 + k) * 16;
    const enter = (k) => ease.outCubic(clamp((a - k) / 1.0));
    const anne = ch('anne', t, { x: lerp(-250, SP.anne[0], enter(0)), y: SP.anne[1] + float(0), legs: 'tuck', noShadow: true, brows: 'worried', smile: -0.2, armL: 2.0, armR: 0.6, lookY: 0.8, look: Math.sin(t * 1.2) });
    const baba = ch('baba', t, { x: lerp(1350, SP.baba[0], enter(0.2)), y: SP.baba[1] + float(1), legs: 'tuck', noShadow: true, brows: 'worried', smile: -0.2, armR: 2.0, armL: 0.6, lookY: 0.8, look: -Math.sin(t * 1.1) });
    if (inLine(t, 'duyuyor')) { anne.armL = anne.armR = 2.5; anne.bendL = anne.bendR = 1.0; }
    const kIn = clamp((t - lineById('yardim').t + 0.8) / 1.0);
    D.drop(ctx, anne); D.drop(ctx, baba);
    if (kIn > 0) {
      const e = ease.outBack(kIn, 1.5);
      D.drop(ctx, ch('komsu', t, { x: lerp(1300, SP.komsu[0], e), y: SP.komsu[1] + float(2), legs: 'tuck', noShadow: true, armR: 2.6, armL: 1.2, brows: 'sure', look: -1 }));
      D.drop(ctx, { ...LOOKS.komsu, hue: 'mavi', s: 0.7, x: lerp(-250, SP.komsu2[0], e), y: SP.komsu2[1] + float(3), legs: 'tuck', noShadow: true, armL: 2.6, armR: 1.0, eyes: 'open', blink: D.blinkAt(t, 41), smile: 0.6, look: 1 });
    }
    if (ln && ln.id === 'duyuyor') { // sound rings from Anne's mouth
      for (let i = 0; i < 3; i++) { const r = ((t - ln.t) * 260 + i * 90) % 270; ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - r / 270)})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(SP.anne[0], SP.anne[1] - 120, 60 + r, 0.3, Math.PI - 0.3); ctx.stroke(); }
    }
  }
  const searchHead = (who) => { const p = SP[who]; return [p[0], p[1] - 330 * LOOKS[who].s]; };

  // ================================================================ final: home again, with a rainbow
  function finalScene(ctx, t) {
    const a = t - B.home.t0;
    cloudHome(ctx, t, { rainbow: clamp(a / 1.2) });
    const k = ease.outCubic(clamp(a / 1.4));
    const ln = lineAt(t);
    for (const who of ['anne', 'baba', 'damla']) {
      const x = { anne: 340, damla: 540, baba: 750 }[who];
      const o = ch(who, t, { x, y: TOP + 60 - (1 - k) * 900, legs: k < 1 ? 'tuck' : 'stand', noShadow: k < 0.9, eyes: 'happy', smile: 1 });
      if (who === 'anne') { o.armR = 1.5; o.bendR = 0.8; }
      if (who === 'baba') { o.armL = 1.5; o.bendL = 0.8; }
      if (who === 'damla') { o.armL = o.armR = 1.6; o.bendL = o.bendR = 0.8; if (ln && ln.id === 'aile') { o.eyes = 'open'; o.armL = o.armR = 2.3; o.bendL = o.bendR = 0.4; } }
      if (after(t, 'value')) { o.eyes = 'happy'; }
      D.drop(ctx, o);
    }
    // neighbours wave from the side
    D.drop(ctx, { ...LOOKS.komsu, x: 960, y: TOP + 40, s: 0.6, eyes: 'happy', smile: 1, armL: 2.5 + 0.3 * Math.sin(t * 8), blink: 0 });
    D.drop(ctx, { ...LOOKS.komsu, hue: 'mavi', x: 110, y: TOP + 40, s: 0.55, eyes: 'happy', smile: 1, armR: 2.5 + 0.3 * Math.sin(t * 8 + 1), blink: 0 });
    D.sparkles(ctx, 540, TOP - 250, 380, t, B.home.t0 + 0.1, { n: 18, seed: 21 });
  }

  Studio.film({
    draw(ctx, t) {
      let anchor = null;
      if (t < B.alone.t0) { homeScene(ctx, t); anchor = (who) => homeHead(who); }
      else if (t >= SEARCH0 && t < SEARCH1) { searchScene(ctx, t); anchor = (who) => searchHead(who); }
      else if (t < B.home.t0) { leafScene(ctx, t); anchor = (who) => leafHead(who, t); }
      else { finalScene(ctx, t); anchor = (who) => [{ anne: 340, damla: 540, baba: 750 }[who] || 540, TOP + 60 - 300]; }
      for (const tc of [B.alone.t0, SEARCH0, SEARCH1, B.home.t0]) {
        const fl = t >= tc ? 0.45 * Math.exp(-(t - tc) * 8) : 0;
        if (fl > 0.01) { ctx.fillStyle = `rgba(255,255,240,${fl})`; ctx.fillRect(0, 0, W, H); }
      }
      if (!after(t, 'value')) D.bubbles(ctx, t, lines, anchor);
      D.titleCard(ctx, t, B.title.t0 - 0.3, B.title.t1 - 0.1, { ...S.EPISODE, icon: (c, x, y, s) => D.iconHome(c, x + 10, y + 10, 0.6 * s) });
      if (after(t, 'value')) D.valueCard(ctx, t, B.value.t0, { text: S.EPISODE.lesson, question: S.EPISODE.question, color: S.EPISODE.color, icon: (c, x, y, s) => D.iconHome(c, x, y, 0.9 * s) });
    },
    post: { paper: 0.12, vignette: 0.22, grain: 0.03 },
    fadeOut: 1.4,
  });
})();
