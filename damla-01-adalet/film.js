// BÖLÜM 1 — ADALET. Draws frame t (pure function of t). Timing comes from score.js.
(function () {
  const U = globalThis.U, G = globalThis.G, D = globalThis.D, S = globalThis.SCORE, Studio = globalThis.Studio;
  const { clamp, lerp, ease } = U;
  const { beats: B, lines, syl, hops, HOP } = S;
  const W = G.W, H = G.H;
  D.speakers(S.SPEAKERS);

  const GROUND = 1470;
  const DAMLA = { x: 515, y: GROUND + 40, s: 1.1 };
  const BIG = { x: 215, y: GROUND - 6, s: 1.22, h: 420 };
  const SMALL = { x: 865, y: GROUND + 14, s: 0.92, h: 300 };
  const MINI = (i) => ({ x: 300 + i * 112, y: GROUND + 150 });

  const lineAt = (t) => lines.find((l) => t >= l.t && t <= l.end);
  const inB = (t, id) => B[id] && t >= B[id].t0 && t < B[id].t1;
  const u = (t, id) => clamp((t - B[id].t0) / (B[id].t1 - B[id].t0));
  const after = (t, id) => B[id] && t >= B[id].t0;
  const lineIs = (t, id) => { const l = lineAt(t); return l && l.id === id; };
  const lineById = (id) => lines.find((l) => l.id === id);
  const inLine = (t, id) => { const l = lineById(id); return l && t >= l.t && t <= l.end; };

  // ---------- camera ----------
  const base = { x: 540, y: 1060, zoom: 1 };
  const close = { x: 540, y: 1250, zoom: 1.3 };
  const keys = [
    [0, close], [B.toFlowers.t0, close], [B.toFlowers.t0 + 1.8, base],
    [B.notice.t0, base], [B.notice.t0 + 0.9, { x: 770, y: 1180, zoom: 1.5 }],
    [lineById('dakika').t, { x: 770, y: 1180, zoom: 1.5 }], [lineById('dakika').t + 0.7, base],
    [lineById('adalet').t, base], [lineById('adalet').t + 1.0, { x: 540, y: 1220, zoom: 1.22 }],
    [S.DURATION, { x: 540, y: 1220, zoom: 1.22 }],
  ];
  function camAt(t) {
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, a] = keys[i], [t1, b] = keys[i + 1];
      if (t >= t0 && t <= t1) {
        const k = t1 > t0 ? ease.inOutCubic((t - t0) / (t1 - t0)) : 1;
        return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), zoom: lerp(a.zoom, b.zoom, k) };
      }
    }
    return keys[keys.length - 1][1];
  }
  const toScreen = (cam, x, y) => [W / 2 + (x - cam.x) * cam.zoom, H / 2 + (y - cam.y) * cam.zoom];

  // ---------- story state ----------
  const heat = (t) => {
    const on = clamp((t - B.toFlowers.t0) / 1.5);
    const off = clamp((t - B.bloom.t0) / 1.2);
    return on * (1 - off);
  };
  const landed = (to, t) => hops.filter((h) => h.to === to && t >= h.land).length;
  const smallWilt = (t) => {
    if (after(t, 'bloom')) return lerp(0.25, 0, clamp((t - B.bloom.t0) / 0.6));
    return [0.82, 0.6, 0.42, 0.25][landed('small', t)];
  };
  const bigWilt = (t) => {
    if (after(t, 'bloom')) return 0;
    const base = lerp(0.12, 0.3, heat(t));
    return Math.max(0, base - 0.12 * landed('big', t));
  };
  const bloomKick = (t) => (after(t, 'bloom') ? U.springKick(t, B.bloom.t0, 2.2, 3) : 0);

  // ---------- scenery ----------
  function scenery(ctx, t) {
    const h = heat(t);
    D.sky(ctx, D.mix('#7CC8F8', '#F7C873', h * 0.8), D.mix('#DFF4FF', '#FFE9B8', h), -400, GROUND);
    D.sun(ctx, 860, 330, 70 + 20 * h, t, { heat: h });
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 380 + t * (14 + i * 4)) % 1700) - 300;
      D.cloud(ctx, cx, 180 + i * 140, 220 + 50 * (i % 2), { alpha: 0.9 - 0.4 * h });
    }
    D.hills(ctx, GROUND - 190, ['#A6DD8F', '#82CB72', '#5DB866']);
    D.tree(ctx, -70, GROUND - 40, 1.0, { t, seed: 1 });
    D.tree(ctx, 1150, GROUND - 60, 0.9, { t, seed: 2 });
    D.grass(ctx, GROUND - 30, { t, color: D.mix('#3E9B4F', '#8D9B4A', h * 0.6), light: D.mix('#79CF6B', '#C8C77A', h * 0.6) });
    // heat shimmer lines
    if (h > 0.05) {
      ctx.save(); ctx.strokeStyle = `rgba(255,170,60,${0.35 * h})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const x = 120 + i * 170, y0 = GROUND - 120 - ((t * 60 + i * 40) % 140);
        ctx.beginPath(); for (let k = 0; k <= 8; k++) ctx.lineTo(x + Math.sin(k * 1.2 + t * 4) * 10, y0 - k * 12); ctx.stroke();
      }
      ctx.restore();
    }
    // small decorative flowers and stones
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 120 + U.hash(i, 4) * 40, y = GROUND + 230 + U.hash(i, 5) * 160;
      D.tinyFlower(ctx, x, y, 0.9, ['#FF8FB1', '#FFD54F', '#B39DDB'][i % 3]);
    }
  }

  // ---------- characters ----------
  function bigFlower(ctx, t) {
    const o = { x: BIG.x, y: BIG.y, s: BIG.s * (1 + 0.08 * bloomKick(t)), h: BIG.h, n: 12, petal: '#FF7FA8', petalDark: '#D8437A', center: '#FFC23D', wilt: bigWilt(t), blink: D.blinkAt(t, 3) };
    o.mouth = D.mouthFrom(syl, 'buyuk', t);
    o.look = 0.6;
    if (inLine(t, 'buyuk1')) { o.brows = 'angry'; o.armL = 'hips'; o.armR = 'hips'; o.smile = 0.2; o.look = 0.4; }
    else if (t < lineById('nemli').t && after(t, 'toFlowers')) { o.brows = 'angry'; o.smile = -0.2; o.eyes = 'open'; }
    if (inLine(t, 'nemli')) { o.brows = 'worried'; o.smile = 0.15; o.look = -0.6; o.armL = 0.2; o.armR = 0.2; }
    if (after(t, 'bloom')) { o.brows = 'up'; o.smile = 0.9; o.eyes = t < B.bloom.t0 + 1.6 ? 'happy' : 'open'; o.armL = 1.2 + 0.2 * Math.sin(t * 6); o.armR = 1.2 + 0.2 * Math.sin(t * 6 + 1); }
    if (inLine(t, 'mutlu')) { o.eyes = 'open'; }
    D.flower(ctx, o);
  }
  function smallFlower(ctx, t) {
    const o = { x: SMALL.x, y: SMALL.y, s: SMALL.s * (1 + 0.12 * bloomKick(t)), h: SMALL.h, n: 14, petal: '#FFFFFF', petalDark: '#D9D4E8', center: '#FFD54F', petalLen: 70, petalW: 26, wilt: smallWilt(t), blink: D.blinkAt(t, 5) };
    o.mouth = D.mouthFrom(syl, 'kucuk', t);
    o.look = -0.6;
    if (after(t, 'bloom')) { o.eyes = t < B.bloom.t0 + 1.6 ? 'happy' : 'open'; o.smile = 0.9; o.brows = 'up'; o.armL = 1.1 + 0.25 * Math.sin(t * 7); o.armR = 1.1 + 0.25 * Math.sin(t * 7 + 2); }
    else if (landed('small', t) >= 2) { o.eyes = 'open'; o.smile = 0.4; o.brows = 'up'; }
    D.flower(ctx, o);
    // the falling petal when Damla notices
    const p = t - (B.notice.t0 + 0.5);
    if (p > -0.5 && p < 2.4 && t < B.share.t0) {
      const k = clamp(p / 2.2);
      const px = SMALL.x + 60 + Math.sin(p * 3) * 50 - 40 * k, py = lerp(SMALL.y - 200, SMALL.y - 10, ease.inOutQuad(k));
      ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(p * 4) * 0.8);
      ctx.fillStyle = '#E8E3D0'; ctx.strokeStyle = '#B5AE94'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 30, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  function headOf(who, t) {
    if (who === 'damla') return [DAMLA.x, DAMLA.y - 270 * DAMLA.s];
    if (who === 'buyuk') return [BIG.x + 40, BIG.y - BIG.h * BIG.s * (1 - 0.38 * bigWilt(t)) - 110];
    if (who === 'kucuk') return [SMALL.x + 30, SMALL.y - SMALL.h * SMALL.s * (1 - 0.38 * smallWilt(t)) - 80];
  }

  function damla(ctx, t) {
    const o = { x: DAMLA.x, y: DAMLA.y, s: DAMLA.s, hue: 'damla', lashes: true, blink: D.blinkAt(t, 1), blush: 0.6, eyes: 'open', smile: 0.8 };
    o.mouth = D.mouthFrom(syl, 'damla', t); o.round = D.mouthShape(syl, 'damla', t);
    const ln = lineAt(t);
    if (ln && ln.who !== 'damla') o.look = headOf(ln.who, t)[0] < DAMLA.x ? -1 : 1;
    // opening: falls from the cloud, lands on the hit
    const tl = B.open.t0 + 1.2;
    if (t < tl) {
      const k = clamp((t - (B.open.t0 + 0.2)) / 1.0);
      o.y = lerp(-500, DAMLA.y, ease.inQuad(k)); o.sx = 0.86; o.sy = 1.16; o.eyes = 'wide'; o.mouth = 0.6; o.round = 1;
      o.armL = 2.6; o.armR = 2.6; o.legs = 'tuck'; o.shadowY = o.y - DAMLA.y;
      o.y = Math.min(o.y, DAMLA.y);
    } else if (t < tl + 0.6) {
      const k = Math.exp(-(t - tl) * 9) * Math.cos((t - tl) * 30);
      o.sx = 1 + 0.22 * k; o.sy = 1 - 0.22 * k; o.eyes = 'happy'; o.armL = 1.2; o.armR = 1.2;
    }
    if (inB(t, 'title') || inLine(t, 'merhaba')) { o.armR = 2.5 + 0.35 * Math.sin(t * 9); o.bendR = 0.2; o.eyes = inB(t, 'title') ? 'happy' : 'open'; o.armL = 0.4; }
    if (inLine(t, 'sorun')) { o.armL = 1.6; o.bendL = 0.1; o.look = -0.6; o.brows = 'worried'; }
    if (inB(t, 'toFlowers')) { o.look = -1; o.brows = 'worried'; o.smile = 0; }
    if (inLine(t, 'buyuk1')) { o.brows = 'worried'; o.smile = -0.2; o.eyes = 'wide'; }
    if (inLine(t, 'kucuk1')) { o.brows = 'worried'; o.smile = -0.3; }
    if (inLine(t, 'hmm')) { o.armR = 2.6; o.bendR = 1.0; o.lookY = -1; o.look = 0.5; o.brows = 'up'; o.smile = 0.2; o.lean = 0.05; }
    if (inB(t, 'wrong')) { o.armL = 1.75; o.bendL = 0.1; o.look = -1; o.brows = 'sure'; o.smile = 0.5; }
    if (inB(t, 'notice')) {
      const a = t - B.notice.t0;
      o.look = 1; o.lookY = 0.3; o.armL = lerp(1.75, 0.4, clamp(a / 0.4));
      if (a > 1.3) { o.eyes = 'wide'; o.brows = 'up'; o.mouth = Math.max(o.mouth, 0.5 * clamp((a - 1.3) / 0.2)); o.round = 1; o.sy = 1 + 0.06 * Math.exp(-(a - 1.3) * 6); }
      else { o.brows = 'worried'; }
    }
    if (inLine(t, 'dakika')) { o.armR = 2.9; o.bendR = 0.05; o.brows = 'sure'; o.eyes = 'open'; }
    if (inLine(t, 'ayni')) { o.armL = 1.9; o.armR = 1.9; o.bendL = o.bendR = 0.6; o.brows = 'up'; o.look = 0; }
    if (inLine(t, 'nemli') || inLine(t, 'kuru')) { o.brows = 'up'; o.armL = 0.5; o.armR = 0.5; }
    if (inLine(t, 'paylas')) { o.armL = 2.2; o.armR = 2.2; o.eyes = 'open'; o.brows = 'up'; o.smile = 1; }
    if (inB(t, 'share')) {
      const h = hops.filter((x) => x.t >= B.share.t0).find((x) => t >= x.t - 0.3 && t < x.land + 0.2);
      o.smile = 1; o.brows = 'up';
      if (h) { if (h.to === 'big') { o.armL = 1.9; o.look = -1; } else { o.armR = 1.9; o.look = 1; } }
      o.y = DAMLA.y - Math.abs(Math.sin(t * Math.PI * 100 / 60)) * 14;
    }
    if (inB(t, 'bloom')) {
      const a = t - B.bloom.t0;
      const j = Math.max(0, Math.sin(clamp(a / 0.8) * Math.PI));
      o.y = DAMLA.y - j * 160; o.eyes = 'happy'; o.mouth = 0.8; o.round = 0; o.armL = 2.7; o.armR = 2.7; o.legs = j > 0.2 ? 'tuck' : 'stand'; o.shadowY = o.y - DAMLA.y;
      o.sy = 1 + 0.1 * j; o.sx = 1 - 0.06 * j;
    }
    if (after(t, 'bloom') && !inB(t, 'bloom')) { o.blush = 0.9; o.smile = 1; }
    if (inLine(t, 'adalet')) { o.armL = 1.4 + 0.1 * Math.sin(t * 3); o.armR = 1.4 + 0.1 * Math.sin(t * 3 + 1); o.bendL = o.bendR = 0.5; o.look = 0; o.brows = 'up'; }
    if (after(t, 'value')) { o.eyes = 'happy'; o.armR = 2.5 + 0.35 * Math.sin(t * 8); o.armL = 0.5; }
    D.drop(ctx, o);
  }

  // the little water drops that carry the water
  function minis(ctx, t) {
    const appear = B.toFlowers.t0 + 0.4;
    if (t < appear) return;
    for (let i = 0; i < 5; i++) {
      const home = MINI(i);
      const h = hops.find((x) => x.i === i);
      let x = home.x, y = home.y, alpha = 1, sx = 1, sy = 1;
      // bounce in from the left, one by one
      const tin = appear + i * 0.18, a = t - tin;
      if (a < 0) continue;
      if (a < 0.9) { const k = ease.outCubic(clamp(a / 0.9)); x = lerp(-120, home.x, k); y = home.y - Math.abs(Math.sin(k * Math.PI * 3)) * 60 * (1 - k); }
      else y = home.y - Math.abs(Math.sin((t - tin) * Math.PI * 100 / 60 + i)) * 10;
      if (h && t >= h.t - 0.25) {
        if (t >= h.land) { D.splash(ctx, tgt(h).x, tgt(h).y, t, h.land, { s: 0.8, seed: i }); continue; }
        if (t < h.t) { const c = (t - (h.t - 0.25)) / 0.25; sx = 1 + 0.25 * c; sy = 1 - 0.25 * c; }
        else {
          const k = (t - h.t) / HOP, P = tgt(h);
          x = lerp(home.x, P.x, k); y = lerp(home.y, P.y, k) - Math.sin(k * Math.PI) * 360; sx = 0.85; sy = 1.2;
        }
      }
      D.drop(ctx, { x, y, s: 0.36, sx, sy, hue: i % 2 ? 'mavi' : 'damla', eyes: (h && t >= h.t && t < h.land) ? 'happy' : 'open', blink: D.blinkAt(t, 10 + i), smile: 1, armL: 0.6 + 0.4 * Math.sin(t * 5 + i), armR: 0.6 + 0.4 * Math.sin(t * 5 + i + 1), noShadow: y < home.y - 30, look: 0, blush: 0.6 });
    }
  }
  const tgt = (h) => (h.to === 'big' ? { x: BIG.x + 40 + h.i * 6, y: BIG.y + 10 } : { x: SMALL.x - 50 + h.i * 22, y: SMALL.y + 12 });

  // thought bubble during "Hmm..."
  function thought(ctx, t, cam) {
    const l = lineById('hmm'); if (t < l.t || t > l.end + 2.0) return;
    const a = t - l.t, k = Math.min(ease.outBack(clamp(a / 0.4), 2), clamp((l.end + 2.0 - t) / 0.3));
    const [hx, hy] = toScreen(cam, DAMLA.x + 120, DAMLA.y - 330);
    ctx.save(); ctx.globalAlpha = k;
    for (const [dx, dy, r] of [[0, 0, 14], [40, -50, 22]]) { ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#2A86D6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(hx + dx, hy + dy, r * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    const cx = hx + 170, cy = hy - 170;
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#2A86D6'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(cx, cy, 150 * k, 105 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // inside: a big flower and a small one, and a question mark
    ctx.save(); ctx.translate(cx, cy); ctx.scale(0.42 * k, 0.42 * k);
    D.tinyFlower(ctx, -120, 20, 3.0, '#FF7FA8'); D.tinyFlower(ctx, 110, 60, 1.6, '#FFFFFF');
    ctx.restore();
    G.text(ctx, '?', cx + 8, cy + 26, { size: 90, fam: 'Bungee', weight: 400, color: '#2A86D6', align: 'center', boil: 0 });
    ctx.restore();
  }

  Studio.film({
    draw(ctx, t) {
      const cam = camAt(t);
      D.cam(ctx, cam, () => {
        scenery(ctx, t);
        bigFlower(ctx, t);
        smallFlower(ctx, t);
        damla(ctx, t);
        minis(ctx, t);
        // bloom sparkles over both flowers
        D.sparkles(ctx, BIG.x, BIG.y - BIG.h, 260, t, B.bloom.t0, { n: 14, seed: 3 });
        D.sparkles(ctx, SMALL.x, SMALL.y - SMALL.h * SMALL.s, 200, t, B.bloom.t0 + 0.1, { n: 12, seed: 4 });
        for (let i = 0; i < 6; i++) { const a = t - B.bloom.t0 - i * 0.2; if (a > 0 && a < 3) D.heart(ctx, 200 + i * 140, GROUND - 300 - a * 160, 0.8, '#FF7FA8', 1 - a / 3); }
      });
      // bloom flash (the hit)
      const fl = t >= B.bloom.t0 ? 0.55 * Math.exp(-(t - B.bloom.t0) * 7) : 0;
      if (fl > 0.01) { ctx.fillStyle = `rgba(255,255,230,${fl})`; ctx.fillRect(0, 0, W, H); }
      thought(ctx, t, cam);
      if (!after(t, 'value')) D.bubbles(ctx, t, lines, (who) => toScreen(cam, ...headOf(who, t)));
      D.titleCard(ctx, t, B.title.t0 - 0.3, B.title.t1 - 0.1, { ...S.EPISODE, icon: (c, x, y, s) => D.iconScale(c, x, y, 0.9 * s) });
      if (after(t, 'value')) D.valueCard(ctx, t, B.value.t0, { text: S.EPISODE.lesson, question: S.EPISODE.question, color: S.EPISODE.color, icon: (c, x, y, s) => D.iconScale(c, x, y, s) });
    },
    post: { paper: 0.12, vignette: 0.22, grain: 0.03 },
    fadeOut: 1.4,
  });
})();
