// BÖLÜM 2 — ÖZGÜRLÜK. Draws frame t (pure function of t). Timing comes from score.js.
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
  const uB = (t, id) => clamp((t - B[id].t0) / (B[id].t1 - B[id].t0));

  // ================================================================ SCENE 1: the cloud
  const TOP = 1400; // the cloud's walking surface
  const POS = { pitir: { x: 230, s: 0.82, hue: 'mavi' }, damla: { x: 540, s: 1.0, hue: 'damla' }, sipsip: { x: 850, s: 0.85, hue: 'mor' } };
  const windStrength = (t) => {
    const a = clamp((t - B.windCome.t0) / 0.6);
    const b = 1 - clamp((t - lineById('ayniyon').end) / 1.0);
    return a * b;
  };
  const windX = (t) => {
    if (t < B.windCome.t0) return -500;
    const a = ease.outCubic(clamp((t - B.windCome.t0) / 1.6));
    return lerp(-500, 300, a) + Math.sin(t * 1.3) * 30;
  };
  const WIND_Y = 760;

  function skyBG(ctx, t) {
    D.sky(ctx, '#5DB4F2', '#CFEFFF', -400, H + 200);
    D.sun(ctx, 860, 340, 60, t);
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 330 + t * (10 + i * 5)) % 1600) - 260;
      D.cloud(ctx, cx, 200 + i * 120, 140 + 40 * (i % 3), { alpha: 0.75 });
    }
    // distant cloud sea below
    for (let i = 0; i < 9; i++) D.cloud(ctx, -100 + i * 160, 1720 + (i % 2) * 40, 300, { alpha: 0.95, shade: '#CFE3F3' });
  }
  function platform(ctx, t) {
    ctx.save();
    const bumps = [[-40, 0, 170], [170, -40, 190], [380, -60, 200], [600, -70, 210], [820, -50, 200], [1030, -20, 180], [1200, 10, 170]];
    ctx.fillStyle = '#D7E7F5';
    for (const [x, y, r] of bumps) { ctx.beginPath(); ctx.arc(x, TOP + 140 + y, r, 0, TAU); ctx.fill(); }
    ctx.fillRect(-200, TOP + 140, W + 400, 300);
    ctx.fillStyle = '#FFFFFF';
    for (const [x, y, r] of bumps) { ctx.beginPath(); ctx.arc(x, TOP + 130 + y, r * 0.95, 0, TAU); ctx.fill(); }
    ctx.fillRect(-200, TOP + 130, W + 400, 260);
    ctx.fillStyle = 'rgba(255,255,255,1)';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(60 + i * 140, TOP + 50 + (i % 2) * 20, 60, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drop(ctx, who, t, extra = {}) {
    const p = POS[who];
    const o = { x: p.x, y: TOP + 60, s: p.s, hue: p.hue, lashes: who === 'damla', blink: D.blinkAt(t, who.length), blush: 0.6, eyes: 'open', smile: 0.8 };
    o.mouth = D.mouthFrom(syl, who, t); o.round = D.mouthShape(syl, who, t);
    const ln = lineAt(t);
    if (ln && ln.who !== who) { const hx = ln.who === 'ruzgar' ? windX(t) : POS[ln.who] ? POS[ln.who].x : p.x; o.look = clamp((hx - p.x) / 200, -1, 1); if (ln.who === 'ruzgar') o.lookY = -1; }
    const w = windStrength(t);
    if (w > 0) { o.lean = 0.16 * w; o.shiver = 0.6 * w; o.brows = 'worried'; o.eyes = w > 0.5 ? 'wide' : o.eyes; o.armL = 0.9 + 0.4 * w; o.armR = 0.4; }
    Object.assign(o, extra);
    return o;
  }
  function cloudScene(ctx, t) {
    // camera follows Damla down at the jump
    let camY = 0;
    if (after(t, 'damlaJump')) camY = ease.inCubic(clamp((t - B.damlaJump.t0 - 0.7) / 1.1)) * 900;
    ctx.save(); ctx.translate(0, -camY);
    skyBG(ctx, t);
    // Rüzgâr
    const wx = windX(t);
    if (wx > -400) {
      const blowing = inB(t, 'windCome') || inLine(t, 'ayniyon');
      const happy = after(t, 'hakli') || (lineAt(t) && lineAt(t).id === 'hakli');
      const softened = t >= lineById('hakli').t;
      D.cloud(ctx, wx, WIND_Y + Math.sin(t * 2) * 12, 440, { face: true, color: '#F3F8FF', shade: '#B9CDE4', blow: blowing && D.mouthFrom(syl, 'ruzgar', t) < 0.1 ? 0.6 + 0.4 * Math.sin(t * 8) : 0, mouth: D.mouthFrom(syl, 'ruzgar', t), eyes: softened ? 'happy' : 'open', brows: blowing ? 'angry' : null, look: 1 });
      if (blowing) D.wind(ctx, t, { y0: WIND_Y - 80, y1: TOP + 40, n: 9, strength: windStrength(t), seed: 3 });
    }
    platform(ctx, t);
    // the three drops
    const open = B.open.t0;
    for (const who of ['pitir', 'sipsip', 'damla']) {
      const extra = {};
      if (who === 'damla') {
        // opening: hops up out of the cloud and lands on the hit
        if (t < open + 1.0) { const k = clamp((t - open - 0.25) / 0.75); const j = Math.sin(k * Math.PI); extra.y = TOP + 60 - j * 380 + (t < open + 0.25 ? 300 : 0); extra.legs = 'tuck'; extra.armL = extra.armR = 2.6; extra.eyes = 'wide'; extra.shadowY = -j * 380; if (t < open + 0.25) extra.alpha = 0; }
        else if (t < open + 1.6) { const k = Math.exp(-(t - open - 1.0) * 9) * Math.cos((t - open - 1.0) * 30); extra.sx = 1 + 0.2 * k; extra.sy = 1 - 0.2 * k; extra.eyes = 'happy'; extra.armL = extra.armR = 1.2; }
        if (inB(t, 'title')) { extra.armR = 2.5 + 0.35 * Math.sin(t * 9); extra.eyes = 'happy'; }
        if (inLine(t, 'yolculuk')) { extra.armL = 2.4; extra.armR = 2.4; extra.brows = 'up'; }
        if (inLine(t, 'nereye')) { extra.armL = 1.9; extra.armR = 1.9; extra.bendL = extra.bendR = 0.6; extra.brows = 'up'; }
        if (inLine(t, 'orman')) { extra.armL = 0.5; extra.armR = 2.7; extra.bendR = 0.1; extra.brows = 'sure'; extra.lean = 0.05; }
        if (inLine(t, 'elbette')) { extra.armL = 2.2; extra.armR = 2.2; extra.brows = 'up'; extra.eyes = 'open'; extra.smile = 1; }
        if (after(t, 'friendsGo')) { const a = t - B.friendsGo.t0; extra.armR = 2.5 + 0.35 * Math.sin(t * 9); extra.look = a < 1 ? -1 : 1; }
        if (after(t, 'damlaJump')) {
          const a = t - B.damlaJump.t0;
          extra.armR = extra.armL = 0.6; extra.look = 0; extra.lookY = 1;
          if (a < 0.35) { const c = a / 0.35; extra.sy = 1 - 0.25 * c; extra.sx = 1 + 0.2 * c; extra.brows = 'sure'; }
          else { const k = a - 0.35; extra.y = TOP + 60 - 300 * k + 1400 * k * k; extra.legs = 'tuck'; extra.armL = extra.armR = 2.6; extra.eyes = 'happy'; extra.mouth = 0.7; extra.noShadow = true; extra.rot = Math.min(0.3, k * 0.4); }
        }
      }
      if (who === 'pitir') {
        if (inLine(t, 'deniz') || inLine(t, 'farkli')) { extra.armR = 2.5; extra.bendR = 0.2; extra.brows = 'up'; }
        if (after(t, 'friendsGo')) {
          const a = t - B.friendsGo.t0 - 0.2;
          if (a > 0) { if (a > 1.6) continue; const k = a; extra.x = POS.pitir.x - 380 * k; extra.y = TOP + 60 - 420 * k + 900 * k * k; extra.legs = 'tuck'; extra.armL = extra.armR = 2.6; extra.eyes = 'happy'; extra.mouth = 0.7; extra.rot = -k * 0.6; extra.noShadow = true; }
        }
      }
      if (who === 'sipsip') {
        if (inLine(t, 'gol')) { extra.armL = 2.5; extra.bendL = 0.2; extra.eyes = 'happy'; }
        if (after(t, 'friendsGo')) {
          const a = t - B.friendsGo.t0 - 1.0;
          if (a > 0) { if (a > 1.6) continue; const k = a; extra.x = POS.sipsip.x + 380 * k; extra.y = TOP + 60 - 420 * k + 900 * k * k; extra.legs = 'tuck'; extra.armL = extra.armR = 2.6; extra.eyes = 'happy'; extra.mouth = 0.7; extra.rot = k * 0.6; extra.noShadow = true; }
        }
      }
      D.drop(ctx, drop(ctx, who, t, extra));
    }
    ctx.restore();
    return camY;
  }
  function cloudHead(who, t) {
    if (who === 'ruzgar') return [windX(t), WIND_Y + 120];
    const p = POS[who];
    return [p.x, TOP + 60 - 300 * p.s];
  }

  // ================================================================ SCENE 2: the forest from above
  const FG = 1450; // forest ground
  const TREE = { x: 200, y: FG, s: 0.8 };
  const NEST = { x: 200 + 152, y: FG - 264 + 6 };
  const BED = { x: 790, y: FG + 20 };
  const HOVER = { x: 390, y: 830 };
  function damlaFall(t) {
    // returns { x, y, rot, mode }
    const d0 = B.descend.t0, d1 = B.descend.t1, s0 = B.steer.t0, s1 = B.steer.t1;
    if (t < d1) { const k = ease.outCubic(clamp((t - d0) / (d1 - d0))); return { x: lerp(470, HOVER.x, k), y: lerp(-200, HOVER.y, k), mode: 'fall' }; }
    if (t < s0) return { x: HOVER.x + Math.sin(t * 2) * 8, y: HOVER.y + Math.sin(t * 3) * 10, mode: 'hover' };
    if (t < s1 - 0.2) { const k = ease.inOutCubic(clamp((t - s0) / (s1 - 0.2 - s0))); return { x: lerp(HOVER.x, BED.x, k) + Math.sin(k * Math.PI) * 120, y: lerp(HOVER.y, BED.y, k) - Math.sin(k * Math.PI) * 60, mode: 'steer', k }; }
    return { x: BED.x, y: BED.y, mode: 'land' };
  }
  const bloomAt = () => B.water.t0;
  function forestScene(ctx, t) {
    D.sky(ctx, '#7CC8F8', '#E3F6FF', -200, FG);
    D.sun(ctx, 880, 300, 60, t);
    for (let i = 0; i < 3; i++) D.cloud(ctx, ((i * 420 + t * 12) % 1500) - 250, 230 + i * 130, 200, { alpha: 0.85 });
    D.hills(ctx, FG - 200, ['#A6DD8F', '#82CB72', '#5DB866']);
    D.grass(ctx, FG - 30, { t });
    D.tree(ctx, TREE.x, TREE.y, TREE.s, { t, seed: 4 });
    const alarm = (inLine(t, 'dur') || inB(t, 'descend') && t > B.descend.t0 + 1.2) ? 1 : 0;
    D.nest(ctx, NEST.x, NEST.y, 0.95, t, { chicks: 3, mom: true, alarm });
    // flower bed: dry → blooming when Damla lands
    const bl = after(t, 'water') ? ease.outBack(clamp((t - bloomAt()) / 0.8), 2) : 0;
    const cols = [['#FF8FB1', '#E0507E'], ['#B39DDB', '#7E57C2'], ['#FFB74D', '#F57C00']];
    [[680, 0.62, 0], [820, 0.7, 1], [960, 0.62, 2]].forEach(([x, s, i]) => {
      D.flower(ctx, { x, y: FG + 30 - i * 4, s, h: 300, n: 10, petal: cols[i][0], petalDark: cols[i][1], wilt: 0.75 * (1 - bl), bloom: 0.5 + 0.5 * bl, eyes: bl > 0.5 ? 'happy' : null, smile: bl > 0.5 ? 0.9 : -0.4, look: -0.5, blink: D.blinkAt(t, 30 + i) });
    });
    // birds flying happily after the landing
    if (after(t, 'water')) for (let i = 0; i < 2; i++) { const a = t - B.water.t0 - i * 0.5; if (a > 0) D.bird(ctx, -100 + a * 260 + i * 140, 560 + Math.sin(a * 3 + i) * 40 + i * 90, 0.7, t, { flap: 1, sing: 1, color: i ? '#FFD54F' : '#4FC3F7' }); }
    // Damla
    const f = damlaFall(t);
    const o = { x: f.x, y: f.y, s: 0.8, hue: 'damla', lashes: true, blink: D.blinkAt(t, 1), blush: 0.6, eyes: 'open', smile: 0.8 };
    o.mouth = D.mouthFrom(syl, 'damla', t); o.round = D.mouthShape(syl, 'damla', t);
    if (f.mode === 'fall') { o.legs = 'tuck'; o.armL = o.armR = 2.5 + 0.2 * Math.sin(t * 6); o.eyes = 'happy'; o.mouth = Math.max(o.mouth, 0.5); o.noShadow = true; }
    if (f.mode === 'hover') { o.legs = 'tuck'; o.noShadow = true; o.armL = o.armR = 2.0 + 0.3 * Math.sin(t * 5); o.look = -0.3; o.lookY = 1; o.brows = 'worried'; o.eyes = 'wide'; }
    if (inLine(t, 'dur')) { o.armR = 1.5; o.armL = 2.6; o.eyes = 'wide'; o.brows = 'up'; }
    if (inLine(t, 'dikkat')) { o.brows = 'sure'; o.eyes = 'open'; o.armL = 2.0; o.armR = 2.0; o.look = 0.6; }
    if (f.mode === 'steer') { o.legs = 'tuck'; o.noShadow = true; o.rot = Math.sin(f.k * Math.PI) * 0.35; o.armL = 2.9; o.armR = 1.4; o.eyes = 'happy'; o.mouth = 0.4; }
    if (f.mode === 'land') { const a = t - (B.steer.t1 - 0.2); const k = Math.exp(-a * 9) * Math.cos(a * 30); o.sx = 1 + 0.22 * k; o.sy = 1 - 0.22 * k; o.eyes = 'happy'; o.armL = o.armR = 1.3; }
    if (after(t, 'water')) { o.armL = o.armR = 2.4 + 0.2 * Math.sin(t * 7); o.eyes = 'happy'; o.glow = Math.max(0, 1 - (t - B.water.t0) / 1.2); }
    if (after(t, 'friends')) { o.eyes = 'open'; o.armL = 0.5; o.armR = 0.5; o.glow = 0; }
    if (inLine(t, 'ozgurluk')) { o.armL = 1.5; o.armR = 1.5; o.bendL = o.bendR = 0.5; o.brows = 'up'; }
    if (inLine(t, 'zarar')) { o.armR = 2.9; o.bendR = 0.05; o.armL = 0.4; o.brows = 'sure'; o.look = -0.6; }
    if (after(t, 'value')) { o.eyes = 'happy'; o.armR = 2.5 + 0.35 * Math.sin(t * 8); }
    if (f.mode === 'hover' || f.mode === 'fall' || f.mode === 'steer') { /* a tiny wind trail */ D.wind(ctx, t, { y0: f.y - 260, y1: f.y, n: 3, strength: 0.5, seed: 9, dir: f.mode === 'steer' ? 1 : -1, color: 'rgba(255,255,255,0.6)' }); }
    D.drop(ctx, o);
    D.sparkles(ctx, BED.x, BED.y - 150, 260, t, bloomAt(), { n: 16, seed: 7 });
    return f;
  }

  // ================================================================ SCENE 3: where the friends went
  function friendsScene(ctx, t) {
    const a = t - B.friends.t0;
    const SAFE = G.SAFE;
    // top half: the sea
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H / 2); ctx.clip();
    D.sky(ctx, '#6EC6FF', '#E0F7FF', 0, H / 2 - 300);
    D.sun(ctx, 820, 360, 50, t);
    for (let i = 0; i < 2; i++) D.cloud(ctx, 200 + i * 450, 330 + i * 60, 180, { alpha: 0.9 });
    const seaY = H / 2 - 330;
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = ['#2E9BD6', '#2289C4', '#1B78B0', '#156699'][k];
      ctx.beginPath(); ctx.moveTo(0, H / 2);
      for (let x = 0; x <= W; x += 30) ctx.lineTo(x, seaY + k * 70 + Math.sin(x / 70 + t * 2 + k) * 12);
      ctx.lineTo(W, H / 2); ctx.closePath(); ctx.fill();
    }
    const py = a < 0.4 ? lerp(seaY - 500, seaY + 40, (a / 0.4) ** 2) : seaY + 40 + Math.sin(t * 3) * 10;
    D.splash(ctx, 400, seaY + 60, t, B.friends.t0 + 0.4, { s: 1.4, seed: 2 });
    D.drop(ctx, { x: 400, y: py, s: 0.9, hue: 'mavi', eyes: 'happy', mouth: 0.7, smile: 1, armL: 2.5 + 0.3 * Math.sin(t * 8), armR: 2.5 + 0.3 * Math.sin(t * 8 + 1), noShadow: true, legs: 'tuck' });
    ctx.restore();
    // bottom half: the lake
    ctx.save(); ctx.beginPath(); ctx.rect(0, H / 2, W, H / 2); ctx.clip();
    D.sky(ctx, '#8ED3FF', '#E8F8FF', H / 2, H / 2 + 300);
    D.hills(ctx, H / 2 + 300, ['#A6DD8F', '#7CC66E']);
    const lakeY = H / 2 + 470;
    ctx.fillStyle = '#4FB3E8'; ctx.beginPath(); ctx.ellipse(540, lakeY + 120, 620, 190, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(300 + i * 120, lakeY + 80 + (i % 2) * 50, 60, 6, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#5DB866'; ctx.beginPath(); ctx.ellipse(720, lakeY + 150, 110, 34, 0, 0.3, TAU - 0.1); ctx.lineTo(720, lakeY + 150); ctx.fill();
    D.grass(ctx, lakeY + 300, { t, seed: 8 });
    const b = a - 1.2;
    const sy = b < 0.4 ? lerp(lakeY - 500, lakeY + 150, clamp(b / 0.4) ** 2) : lakeY + 150 + Math.sin(t * 3) * 8;
    D.splash(ctx, 700, lakeY + 150, t, B.friends.t0 + 1.6, { s: 1.2, seed: 5 });
    if (b > -0.2) D.drop(ctx, { x: 700, y: sy, s: 0.85, hue: 'mor', eyes: 'happy', mouth: 0.7, smile: 1, armL: 2.5 + 0.3 * Math.sin(t * 8), armR: 2.5 + 0.3 * Math.sin(t * 8 + 1), noShadow: true, legs: 'tuck' });
    ctx.restore();
    // divider + labels
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, H / 2 - 6, W, 12);
    const lab = (txt, y, col, d) => { const k = ease.outBack(clamp((a - d) / 0.35), 2); if (k <= 0) return; ctx.save(); ctx.translate(SAFE.x + 40, y); ctx.scale(k, k); const w = G.measure(ctx, txt, 60, 'Inter', 800) + 60; ctx.fillStyle = col; D.roundRect(ctx, 0, -60, w, 84, 42); ctx.fill(); G.text(ctx, txt, w / 2, 0, { size: 60, fam: 'Inter', weight: 800, color: '#FFFFFF', align: 'center', boil: 0 }); ctx.restore(); };
    lab('Pıtır denizde!', SAFE.y + 90, '#1F9AB4', 0.5);
    lab('Şıpşıp gölde!', H / 2 + 120, '#4F64CC', 1.7);
  }

  Studio.film({
    draw(ctx, t) {
      let anchor;
      if (t < B.descend.t0) {
        const camY = cloudScene(ctx, t);
        anchor = (who) => { const [x, y] = cloudHead(who, t); return [x, y - camY]; };
      } else if (inB(t, 'friends')) {
        friendsScene(ctx, t);
        anchor = null;
      } else {
        const f = forestScene(ctx, t);
        anchor = () => [f.x, f.y - 300];
      }
      // flash on the cut into the forest and on the bloom
      for (const [tc, a] of [[B.descend.t0, 0.6], [B.water.t0, 0.5], [B.friends.t0, 0.4], [B.friends.t1, 0.4]]) {
        const fl = t >= tc ? a * Math.exp(-(t - tc) * 8) : 0;
        if (fl > 0.01) { ctx.fillStyle = `rgba(255,255,240,${fl})`; ctx.fillRect(0, 0, W, H); }
      }
      if (!after(t, 'value')) D.bubbles(ctx, t, lines, anchor);
      D.titleCard(ctx, t, B.title.t0 - 0.3, B.title.t1 - 0.1, { ...S.EPISODE, icon: (c, x, y, s) => D.iconBird(c, x + 20, y + 10, 0.8 * s) });
      if (after(t, 'value')) D.valueCard(ctx, t, B.value.t0, { text: S.EPISODE.lesson, question: S.EPISODE.question, color: S.EPISODE.color, icon: (c, x, y, s) => D.iconBird(c, x, y, s) });
    },
    post: { paper: 0.12, vignette: 0.22, grain: 0.03 },
    fadeOut: 1.4,
  });
})();
