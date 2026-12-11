// THE FILM: "Damla ve Sihirli Işık" (daytime, colourful). Every frame is a pure function of t.
(function () {
  const U = globalThis.U, G = globalThis.G, Ch = globalThis.Ch, S = globalThis.SCORE, Studio = globalThis.Studio, Shots = globalThis.Shots;
  const { T, BEAT, ev, clock } = S;
  const { clamp, lerp, ease, pulse } = U;
  const W = G.W, H = G.H;

  // ---------- colour helpers ----------
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); const f = (i) => Math.round(A[i] + (B[i] - A[i]) * clamp(k)).toString(16).padStart(2, '0'); return '#' + f(0) + f(1) + f(2); };
  const grey = (c, k) => { const A = hex(c); const y = Math.round(0.3 * A[0] + 0.55 * A[1] + 0.15 * A[2]) * 0.8 + 20; const g = '#' + [y, y, y + 12].map((v) => Math.min(255, Math.round(v)).toString(16).padStart(2, '0')).join(''); return mix(g, c, k); }; // k: 0 grey … 1 colour
  const lastBefore = (list, t) => { let r = null; for (const n of list) { if (n.t <= t) r = n; else break; } return r; };
  const glowAt = (ctx, x, y, r, rgba0, rgba1) => {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba0); g.addColorStop(1, rgba1);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  };

  // ---------- Damla ----------
  const DAMLA = { skin: '#EDC09A', hair: '#6B3E1F', hairStyle: 'ponytail', outfit: 'dress', shirt: '#2F7F86', shoes: '#5B3420', build: 'slim', freckles: true, sleeves: 'long' };
  const CAPE = '#D2342E';
  globalThis.CAST = { damla: DAMLA };

  // the magic wand, held at the hand point (x, y); returns the star tip
  function wand(ctx, x, y, s, glow, t, tilt = 0.15) {
    const tip = [x + Math.sin(tilt) * 130 * s, y - Math.cos(tilt) * 130 * s];
    glowAt(ctx, tip[0], tip[1], (70 + 240 * glow) * s, `rgba(255,236,150,${0.45 + 0.4 * clamp(glow)})`, 'rgba(255,220,120,0)');
    G.line(ctx, [[x - Math.sin(tilt) * 20 * s, y + Math.cos(tilt) * 20 * s], tip], { lw: 9 * s, color: '#7A4A22', seed: 501 });
    G.star(ctx, tip[0], tip[1], (30 + 8 * Math.sin(t * 6)) * s, { fill: '#FFD23F', seed: 502, rot: t * 0.8 });
    for (let i = 0; i < 6; i++) {
      const a = t * 2 + i * 1.05, r = (50 + 18 * Math.sin(t * 3 + i)) * s * (0.8 + glow);
      const sx = tip[0] + Math.cos(a) * r, sy = tip[1] + Math.sin(a) * r;
      ctx.save(); ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 7 + i * 2); ctx.fillStyle = i % 2 ? '#FFFFFF' : '#FFE27A';
      ctx.beginPath(); ctx.arc(sx, sy, 4 * s + 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    return tip;
  }

  // o: { x, y, s, t, hold (the wand), wandGlow, handR, ...Ch.person acting params } → { tip }
  function damla(ctx, o) {
    const { x, y, s = 0.62, t, hold = true, wandGlow = 0.3, capeWave = 0, tilt = 0.15, ...rest } = o;
    const bob = rest.pose === 'walk' ? Math.abs(Math.sin(2 * Math.PI * (rest.walk || 0))) * 12 * s : 0;
    const handR = rest.handR || (hold ? [122, -190] : undefined);
    const sh = -322;
    const w = Math.sin(t * 3.1) * 10 + capeWave;
    ctx.save(); ctx.translate(x, y - bob); ctx.scale(s * (rest.sx || 1), s * (rest.sy || 1));
    G.poly(ctx, [[-50, sh + 2], [50, sh + 2], [86, sh + 80], [112 + w, -36], [60 + w * 0.6, -16], [0, -30 + w * 0.3], [-60 - w * 0.6, -16], [-112 - w, -36], [-86, sh + 80]],
      { fill: CAPE, lw: 4.5, seed: 520, step: 26, hatch: { color: 'rgba(90,10,10,0.3)', gap: 8 } });
    ctx.restore();
    Ch.person(ctx, { x, y, s, style: DAMLA, ...rest, handR });
    ctx.save(); ctx.translate(x, y - bob); ctx.scale(s * (rest.sx || 1), s * (rest.sy || 1));
    for (const sd of [-1, 1]) G.poly(ctx, [[sd * 14, sh - 6], [sd * 78, sh + 4], [sd * 70, sh + 34], [sd * 18, sh + 22]], { fill: CAPE, lw: 4, seed: 530 + sd, step: 18 });
    G.ellipse(ctx, 0, sh + 10, 13, 13, { fill: '#F2B84B', lw: 3.5, seed: 533 });
    ctx.restore();
    let tip = null;
    if (hold) tip = wand(ctx, x + handR[0] * s, y - bob + handR[1] * s, s * 1.1, wandGlow, t, tilt);
    return { tip };
  }

  // ---------- Pıtır, the little bird ----------
  function musicNote(ctx, x, y, a, s = 1) {
    ctx.save(); ctx.globalAlpha = clamp(a); ctx.translate(x, y); ctx.scale(s, s);
    G.ellipse(ctx, 0, 0, 11, 8, { fill: '#2A2320', lw: 0, seed: 560 });
    G.line(ctx, [[9, -2], [9, -38], [24, -30]], { lw: 4, seed: 561 });
    ctx.restore();
  }
  function bird(ctx, x, y, s, t, sing = 0, facing = 1) {
    Ch.bird(ctx, { x, y, s, t, color: '#F59E2C', flap: 1, facing, sing, seed: 780 });
  }

  // ---------- the world ----------
  const SKIES = {
    day: ['#3D8FE0', '#7CC2F2', '#D4EEFA'],
    storm: ['#2B2638', '#4C445E', '#6E6680'],
    joy: ['#2E8BE6', '#72C6F6', '#FFE6B0'],
  };
  function sky(ctx, mood, k = 0, mood2) {
    const a = SKIES[mood], b = SKIES[mood2 || mood];
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix(a[0], b[0], k)); g.addColorStop(0.55, mix(a[1], b[1], k)); g.addColorStop(1, mix(a[2], b[2], k));
    ctx.fillStyle = g; ctx.fillRect(-300, -300, W + 600, H + 600);
  }
  function sun(ctx, x, y, r, t) {
    if (r <= 1) return;
    glowAt(ctx, x, y, r * 4, 'rgba(255,240,180,0.55)', 'rgba(255,240,180,0)');
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.15);
    for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); G.line(ctx, [[r * 1.25, 0], [r * 1.6, 0]], { lw: 7, color: '#F7B733', seed: 610 + i }); }
    ctx.restore();
    G.ellipse(ctx, x, y, r, r, { fill: '#FFD84D', lw: 5, seed: 605, hatch: { color: 'rgba(230,140,20,0.25)', gap: 9 } });
  }
  function cloud(ctx, x, y, s, seed, col = '#FFFFFF') {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const puffs = [[-90, 10, 70, 46], [-30, -18, 80, 62], [50, -6, 76, 54], [110, 14, 56, 40], [10, 24, 130, 36]];
    puffs.forEach(([px, py, rx, ry], i) => G.ellipse(ctx, px, py, rx, ry, { fill: col, lw: 0, seed: seed + i, amp: 1.2 }));
    ctx.restore();
  }
  function clouds(ctx, t, col = '#FFFFFF', alpha = 1, n = 5) {
    ctx.save(); ctx.globalAlpha = alpha;
    for (let i = 0; i < n; i++) {
      const sp = 12 + U.hash(i, 21) * 18;
      const x = ((U.hash(i, 22) * (W + 600) + t * sp) % (W + 600)) - 300;
      cloud(ctx, x, H * (0.1 + 0.22 * U.hash(i, 23)), 0.7 + 0.6 * U.hash(i, 24), 620 + i * 10, col);
    }
    ctx.restore();
  }
  function mountains(ctx, gy, k = 1) {
    const far = grey('#8FB3D9', k), near = grey('#6E9CC6', k);
    G.poly(ctx, [[-100, gy], [W * 0.08, gy - 300], [W * 0.2, gy - 170], [W * 0.34, gy - 380], [W * 0.5, gy - 190], [W * 0.66, gy - 330], [W * 0.82, gy - 160], [W * 0.95, gy - 290], [W + 100, gy - 140], [W + 100, gy + 50], [-100, gy + 50]], { fill: far, lw: 4, seed: 640, step: 60 });
    for (const [px, py] of [[0.08, 300], [0.34, 380], [0.66, 330], [0.95, 290]]) {
      const X = W * px, Y = gy - py;
      G.poly(ctx, [[X, Y], [X + 52, Y + 62], [X + 20, Y + 50], [X - 6, Y + 70], [X - 50, Y + 58]], { fill: '#FFFFFF', lw: 3, seed: 645 + Math.round(px * 10), step: 14 });
    }
    G.poly(ctx, [[-100, gy + 10], [W * 0.15, gy - 120], [W * 0.42, gy - 60], [W * 0.72, gy - 140], [W + 100, gy - 40], [W + 100, gy + 60], [-100, gy + 60]], { fill: near, lw: 4, seed: 650, step: 60 });
  }
  function pine(ctx, x, gy, h, seed, col, lw = 4) {
    G.rrect(ctx, x - h * 0.05, gy - h * 0.22, h * 0.1, h * 0.24, 4, { fill: '#7A4A2A', lw, seed });
    for (let i = 0; i < 3; i++) {
      const y0 = gy - h * (0.16 + i * 0.26), w = h * (0.36 - i * 0.08);
      G.poly(ctx, [[x - w, y0], [x + w, y0], [x, y0 - h * 0.42]], { fill: col, lw, seed: seed + i + 1, step: 30, hatch: { color: 'rgba(0,60,20,0.25)', gap: 9 } });
    }
  }
  function roundTree(ctx, x, gy, h, seed, col) {
    G.rrect(ctx, x - h * 0.06, gy - h * 0.5, h * 0.12, h * 0.52, 6, { fill: '#8A5530', lw: 4, seed });
    G.ellipse(ctx, x, gy - h * 0.7, h * 0.36, h * 0.3, { fill: col, lw: 4.5, seed: seed + 1, hatch: { color: 'rgba(0,60,20,0.22)', gap: 9 } });
    G.ellipse(ctx, x - h * 0.2, gy - h * 0.58, h * 0.2, h * 0.17, { fill: col, lw: 4, seed: seed + 2 });
    G.ellipse(ctx, x + h * 0.22, gy - h * 0.6, h * 0.2, h * 0.17, { fill: col, lw: 4, seed: seed + 3 });
    for (let i = 0; i < 4; i++) G.ellipse(ctx, x + (U.hash(seed, i) - 0.5) * h * 0.5, gy - h * (0.6 + 0.25 * U.hash(seed, i + 9)), 9, 9, { fill: '#E8504A', lw: 2.5, seed: seed + 10 + i });
  }
  function ground(ctx, gy, col, seed = 660) {
    G.poly(ctx, [[-300, gy], [W * 0.3, gy - 18], [W * 0.7, gy + 8], [W + 300, gy - 10], [W + 300, H + 300], [-300, H + 300]], { fill: col, lw: 5, seed, step: 40, hatch: { color: 'rgba(0,70,20,0.18)', gap: 10 } });
  }
  const FLOWER_COLS = ['#E8504A', '#F2B84B', '#E8718D', '#B79CFF', '#FFFFFF', '#5AB0F0'];
  function flower(ctx, x, y, r, col, seed, k = 1) {
    if (r < 1) return;
    G.line(ctx, [[x, y], [x + 2, y + r * 2.6]], { lw: 3.5, color: grey('#3E8A4A', k), seed });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; G.ellipse(ctx, x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.55, r * 0.55, { fill: grey(col, k), lw: 2.5, seed: seed + i, amp: 0.6 }); }
    G.ellipse(ctx, x, y, r * 0.4, r * 0.4, { fill: grey('#F7C531', k), lw: 2.5, seed: seed + 6, amp: 0.5 });
  }
  function meadowFlowers(ctx, y0, y1, n, seed, k = 1, scroll = 0) {
    for (let i = 0; i < n; i++) {
      let x = U.hash(i, seed) * (W + 200) - 100 - scroll;
      x = ((x % (W + 200)) + W + 200) % (W + 200) - 100;
      flower(ctx, x, lerp(y0, y1, U.hash(i, seed + 1)), 9 + 7 * U.hash(i, seed + 2), FLOWER_COLS[i % FLOWER_COLS.length], seed * 7 + i * 13, k);
    }
  }
  function rainbow(ctx, cx, cy, r, alpha) {
    if (alpha <= 0) return;
    const cols = ['#E8504A', '#F59E2C', '#FFD23F', '#5CC46A', '#4A9BE8', '#8E5FD0'];
    ctx.save(); ctx.globalAlpha = alpha * 0.7;
    cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(cx, cy, r - i * 26, Math.PI, 0); ctx.stroke(); });
    ctx.restore();
  }

  // a cliff with a waterfall (k: 0 grey … 1 colour)
  function waterfall(ctx, x, gy, s, k, t) {
    ctx.save(); ctx.translate(x, gy); ctx.scale(s, s);
    G.poly(ctx, [[-260, 40], [-230, -420], [-140, -470], [-40, -440], [40, -460], [120, -400], [150, 40]], { fill: grey('#A88A72', k), lw: 5, seed: 700, step: 40, hatch: { color: 'rgba(60,30,10,0.22)', gap: 9 } });
    G.poly(ctx, [[-250, -380], [-140, -470], [-40, -440], [40, -460], [130, -390], [60, -400], [-60, -405], [-180, -390]], { fill: grey('#5CB85C', k), lw: 4, seed: 701, step: 30 });
    G.rrect(ctx, -70, -440, 120, 470, 20, { fill: grey('#7CC8F2', k), lw: 4, seed: 702 });
    ctx.save(); ctx.beginPath(); ctx.rect(-66, -436, 112, 462); ctx.clip();
    for (let i = 0; i < 7; i++) {
      const lx = -56 + i * 16, off = ((t * 260 + i * 70) % 160);
      for (let j = -1; j < 4; j++) G.line(ctx, [[lx, -440 + off + j * 160], [lx, -380 + off + j * 160]], { lw: 3.5, color: 'rgba(255,255,255,0.85)', seed: 703 + i });
    }
    ctx.restore();
    for (let i = 0; i < 6; i++) G.ellipse(ctx, -60 + i * 22, 28 + Math.sin(t * 5 + i) * 4, 26, 16, { fill: '#FFFFFF', lw: 3, seed: 710 + i });
    ctx.restore();
  }

  // the castle. k: 0 = grey … 1 = full colour. lit(i): 0..1 per window.
  const WINDOWS = [[-70, -300], [0, -300], [70, -300], [-70, -200], [70, -200], [-185, -420], [-185, -300], [185, -440], [185, -320], [0, -520], [-185, -180], [185, -200]];
  function castle(ctx, x, gy, s, k, lit, t) {
    const wall = grey('#F4DDBA', k), wall2 = grey('#E6C08E', k);
    const roofs = ['#D9463E', '#3D7AE0', '#9A55D0'].map((c) => grey(c, k));
    ctx.save(); ctx.translate(x, gy); ctx.scale(s, s);
    G.ellipse(ctx, 0, 40, 520, 110, { fill: grey('#56B85A', k), lw: 5, seed: 620, hatch: { color: 'rgba(0,70,20,0.2)', gap: 9 } });
    const tower = (tx, top, w, roof, seed) => {
      G.rrect(ctx, tx - w / 2, top, w, -top + 10, 8, { fill: wall2, lw: 5, seed, hatch: { color: 'rgba(120,70,20,0.15)', gap: 8 } });
      G.poly(ctx, [[tx - w / 2 - 22, top + 6], [tx + w / 2 + 22, top + 6], [tx, top - w * 1.3]], { fill: roof, lw: 5, seed: seed + 1, step: 26, hatch: { color: 'rgba(0,0,0,0.2)', gap: 8 } });
      const fy = top - w * 1.3;
      G.line(ctx, [[tx, fy], [tx, fy - 60]], { lw: 4, seed: seed + 2 });
      const fw = Math.sin(t * 4 + seed) * 8;
      G.poly(ctx, [[tx, fy - 60], [tx + 50, fy - 48 + fw], [tx, fy - 34]], { fill: grey('#FFD23F', k), lw: 3.5, seed: seed + 3, step: 14 });
    };
    tower(-185, -520, 110, roofs[0], 630);
    tower(185, -540, 110, roofs[1], 640);
    G.rrect(ctx, -130, -380, 260, 390, 8, { fill: wall, lw: 5, seed: 650, hatch: { color: 'rgba(120,70,20,0.12)', gap: 8 } });
    for (let i = 0; i < 5; i++) G.rrect(ctx, -130 + i * 58, -410, 34, 36, 4, { fill: wall, lw: 4, seed: 655 + i });
    tower(0, -600, 100, roofs[2], 660);
    G.rrect(ctx, -46, -120, 92, 132, 44, { fill: grey('#8A5530', k), lw: 5, seed: 670 });
    G.line(ctx, [[0, -116], [0, 10]], { lw: 3, seed: 671, color: 'rgba(40,20,10,0.6)' });
    WINDOWS.forEach(([wx, wy], i) => {
      const L = clamp(lit(i));
      if (L > 0) glowAt(ctx, wx, wy, 70, `rgba(255,220,120,${0.55 * L})`, 'rgba(255,200,100,0)');
      G.rrect(ctx, wx - 16, wy - 26, 32, 48, 14, { fill: mix(grey('#3D5A80', k), '#FFD84D', L), lw: 4, seed: 680 + i });
    });
    if (k > 0.05) for (let i = 0; i < 6; i++) G.ellipse(ctx, -110 + i * 44, -376 + Math.sin(i) * 4, 9, 9, { fill: grey(FLOWER_COLS[i], k), lw: 2.5, seed: 690 + i });
    ctx.restore();
  }

  function spellClouds(ctx, cx, cy, t, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    for (let i = 0; i < 9; i++) {
      const a = t * 0.25 + (i / 9) * Math.PI * 2;
      const R = 330 + 60 * Math.sin(t * 0.7 + i);
      G.ellipse(ctx, cx + Math.cos(a) * R * 1.4, cy + Math.sin(a) * R * 0.45, 150 + 30 * Math.sin(i), 60, { fill: i % 2 ? '#4B2E5E' : '#3A2850', lw: 4, seed: 720 + i, hatch: { color: 'rgba(160,90,200,0.25)', gap: 9 } });
    }
    ctx.restore();
  }
  function sunburst(ctx, cx, cy, t, t0, alpha) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((t - t0) * 0.2); ctx.globalAlpha = alpha;
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,214,90,0.5)' : 'rgba(255,255,255,0.35)';
      const a0 = (i / 28) * Math.PI * 2, a1 = ((i + 1) / 28) * Math.PI * 2, R = 2400;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * R, Math.sin(a0) * R); ctx.lineTo(Math.cos(a1) * R, Math.sin(a1) * R); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- shots ----------
  // 1. intro: a sunny valley; every music-box note makes a flower bloom, then the title
  function shotIntro(ctx, t) {
    sky(ctx, 'day');
    sun(ctx, W * 0.86, H * 0.17, 70, t);
    clouds(ctx, t, '#FFFFFF', 0.95, 5);
    mountains(ctx, H * 0.62);
    waterfall(ctx, W * 0.56, H * 0.68, 0.45, 1, t);
    castle(ctx, W * 0.74, H * 0.68, 0.42, 1, () => 0, t);
    ground(ctx, H * 0.7, '#6CC46A', 661);
    G.poly(ctx, [[-300, H * 0.82], [W * 0.4, H * 0.78], [W + 300, H * 0.84], [W + 300, H + 300], [-300, H + 300]], { fill: '#58B05A', lw: 5, seed: 662, step: 40, hatch: { color: 'rgba(0,70,20,0.18)', gap: 10 } });
    for (const n of S.starNotes) {
      const a = t - n.t; if (a < 0) continue;
      const pop = ease.outBack(clamp(a / 0.3), 3);
      const fx = n.x, fy = H * 0.76 + (n.y - H * 0.1) * 0.5;
      if (a < 0.6) glowAt(ctx, fx, fy, 80, `rgba(255,240,170,${0.6 * (1 - a / 0.6)})`, 'rgba(255,240,170,0)');
      flower(ctx, fx, fy, (16 + (n.midi % 4) * 3) * pop, FLOWER_COLS[n.i % FLOWER_COLS.length], 900 + n.i * 9);
    }
    const a = t - ev.title;
    if (a >= 0) {
      const u = ease.outBack(clamp(a / 0.35), 2.4);
      ctx.save(); ctx.translate(W / 2, H * 0.36); ctx.scale(0.6 + 0.4 * u, 0.6 + 0.4 * u); ctx.globalAlpha = clamp(a / 0.15);
      G.text(ctx, 'Damla', 0, -30, { size: 200, align: 'center', color: '#FFD23F', stroke: '#2A2320', strokeW: 16 });
      G.text(ctx, 've Sihirli Işık', 0, 90, { size: 104, align: 'center', color: '#FFFFFF', stroke: '#2A2320', strokeW: 12 });
      ctx.restore();
    }
  }

  // 2. the forest walk: the camera follows Damla, every step lands on a beat (pizzicato)
  const SPEED = 150;
  function shotWalk(ctx, t) {
    const d = Math.max(0, t - ev.damlaIn) * SPEED;
    sky(ctx, 'day');
    sun(ctx, W * 0.84, H * 0.16, 58, t);
    clouds(ctx, t + 40, '#FFFFFF', 0.95, 4);
    ctx.save(); ctx.translate(-((d * 0.1) % W), 0); mountains(ctx, H * 0.6); ctx.translate(W, 0); mountains(ctx, H * 0.6); ctx.restore();
    ground(ctx, H * 0.74, '#78C870', 663);
    const b0 = Math.floor(d * 0.4 / 150);
    for (let i = -2; i < 16; i++) { const x = (i + b0) * 150 - d * 0.4; pine(ctx, x, H * 0.78, 160 + U.hash(i + b0, 41) * 90, 760 + ((i + b0) & 7) * 4, '#3E9A5A', 3); }
    ground(ctx, H * 0.84, '#62BA5E', 664);
    meadowFlowers(ctx, H * 0.86, H * 0.98, 26, 31, 1, d);
    const base = Math.floor(d / 560);
    for (let i = -1; i < 6; i++) {
      const x = (i + base) * 560 - d + 180;
      if (x < -300 || x > W + 300) continue;
      if ((i + base) % 2) roundTree(ctx, x, H * 0.9, 520 + U.hash(i + base, 61) * 120, 800 + ((i + base) & 7) * 20, '#4FAF4F');
      else pine(ctx, x, H * 0.92, 560 + U.hash(i + base, 61) * 140, 840 + ((i + base) & 7) * 10, '#2F8A50');
    }
    for (let i = 0; i < 5; i++) {
      const bx = ((U.hash(i, 51) * W * 1.4 - d * 0.5 + t * 40) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * 0.2, by = H * (0.45 + 0.3 * U.hash(i, 52)) + Math.sin(t * 2 + i) * 30;
      const fl = Math.abs(Math.sin(t * 14 + i));
      const c = FLOWER_COLS[(i + 2) % 6];
      G.ellipse(ctx, bx - 10 * fl, by, 12 * fl + 2, 10, { fill: c, lw: 2.5, seed: 870 + i });
      G.ellipse(ctx, bx + 10 * fl, by, 12 * fl + 2, 10, { fill: c, lw: 2.5, seed: 875 + i });
    }
    const walk = (Math.max(0, t - ev.damlaIn) / (2 * BEAT)) % 1;
    damla(ctx, { x: W * 0.46, y: H * 0.92, s: 0.62, t, pose: 'walk', walk, eyes: 'normal', mouth: 'smile', look: 0.5 });
  }

  // 3. the meadow: Pıtır appears; every note of the melody is a hop and a chirp
  function birdPos(t) {
    const u = t - ev.fireflyIn;
    if (u < 0) return null;
    if (t < T(10)) return [W * 0.64 + Math.sin(u * 1.3) * 160, H * 0.42 + Math.sin(u * 2.1) * 70];
    const v = t - T(10);
    const tx = v < 2.7 ? W * 0.4 + Math.cos(v * 2.4) * 150 : lerp(W * 0.4 + Math.cos(2.7 * 2.4) * 150, W * 0.78, ease.inOutQuad(clamp((v - 2.7) / 2)));
    const ty = v < 2.7 ? H * 0.36 + Math.sin(v * 2.4) * 50 : H * 0.42 + Math.sin(v * 3) * 30;
    const k = ease.inOutQuad(clamp(v / 0.8));
    const p0 = [W * 0.64 + Math.sin((T(10) - ev.fireflyIn) * 1.3) * 160, H * 0.42 + Math.sin((T(10) - ev.fireflyIn) * 2.1) * 70];
    return [lerp(p0[0], tx, k), lerp(p0[1], ty, k)];
  }
  function shotBird(ctx, t) {
    sky(ctx, 'day');
    sun(ctx, W * 0.82, H * 0.16, 64, t);
    clouds(ctx, t + 90, '#FFFFFF', 0.95, 5);
    mountains(ctx, H * 0.6);
    ground(ctx, H * 0.74, '#78C870', 665);
    for (let i = 0; i < 16; i++) pine(ctx, (i / 15) * W * 1.1 - 50, H * 0.8, 150 + U.hash(i, 71) * 90, 880 + i * 4, '#3E9A5A', 3);
    ground(ctx, H * 0.83, '#62BA5E', 666);
    meadowFlowers(ctx, H * 0.86, H * 1.0, 30, 37);
    roundTree(ctx, W * 0.07, H * 1.0, 700, 950, '#4FAF4F');
    pine(ctx, W * 0.95, H * 1.02, 700, 980, '#2F8A50');
    const surprised = t >= ev.fireflyIn && t < ev.fireflyIn + 1.4;
    const p = birdPos(t);
    const look = p ? clamp((p[0] - W * 0.4) / 400, -1, 1) : 0.3;
    const lookY = p ? clamp((p[1] - H * 0.5) / 300, -1, 1) : 0;
    const gesture = t >= T(11, 1) ? 'point' : null;
    damla(ctx, { x: W * 0.4, y: H * 0.92, s: 0.7, t, pose: 'stand', eyes: surprised ? 'wide' : 'happy', mouth: surprised ? 'o' : 'grin', brows: surprised ? 'up' : 'neutral', look, lookY, blush: t > ev.fireflyIn + 1.4 ? 0.5 : 0, gesture, hold: !gesture });
    if (p) {
      const n = lastBefore(S.fireflyNotes, t);
      const ch = n ? pulse(t, n.t, 7) : 0;
      const intro = ease.outBack(clamp((t - ev.fireflyIn) / 0.25), 2);
      const prev = birdPos(t - 0.05) || p;
      bird(ctx, p[0], p[1] - 16 * ch, 1.7 * intro, t, ch, p[0] >= prev[0] ? 1 : -1);
      for (const m of S.fireflyNotes) {
        const a = t - m.t; if (a < 0 || a > 1.1) continue;
        const q = birdPos(m.t) || p;
        musicNote(ctx, q[0] + 40 + a * 40, q[1] - 50 - a * 90, 1 - a / 1.1, 0.9);
      }
    }
    const f = t >= ev.fireflyIn ? Math.exp(-(t - ev.fireflyIn) * 8) : 0;
    if (f > 0.01) { glowAt(ctx, W * 0.64, H * 0.42, 600, `rgba(255,250,210,${0.9 * f})`, 'rgba(255,250,210,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,250,220,${0.35 * f})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }

  // 4. the castle under the spell: grey world, stormy sky, timpani heartbeat, thunder
  function shotCastle(ctx, t) {
    const th = t >= ev.thunder ? Math.exp(-(t - ev.thunder) * 3) : 0;
    sky(ctx, 'storm');
    clouds(ctx, t, '#77708A', 0.9, 6);
    spellClouds(ctx, W * 0.6, H * 0.26, t, 0.85);
    mountains(ctx, H * 0.62, 0);
    waterfall(ctx, W * 0.34, H * 0.8, 0.75, 0, t);
    castle(ctx, W * 0.66, H * 0.8, 0.9, 0, () => 0, t);
    if (t >= ev.thunder && t < ev.thunder + 0.5) {
      const pts = []; let x = W * 0.78, y = -20;
      for (let i = 0; i < 9; i++) { pts.push([x, y]); x += (U.hash(i, 91) - 0.5) * 90; y += 52; }
      ctx.save(); ctx.globalAlpha = 1 - (t - ev.thunder) / 0.5;
      G.line(ctx, pts, { color: '#FFFBE6', lw: 9, seed: 92, amp: 1 });
      ctx.restore();
    }
    ground(ctx, H * 0.86, '#5E6262', 667);
    meadowFlowers(ctx, H * 0.89, H * 1.0, 18, 43, 0);
    const brave = t >= ev.thunder + 0.3;
    const scared = t >= ev.thunder && !brave;
    damla(ctx, { x: W * 0.16, y: H * 0.98, s: 0.78, t, pose: 'stand', eyes: scared ? 'wide' : 'normal', brows: brave ? 'determined' : 'worried', mouth: brave ? 'flat' : scared ? 'o' : 'wavy', look: 0.9, lookY: -0.7, wandGlow: brave ? 0.5 : 0.15 });
    bird(ctx, W * 0.16 - 60, H * 0.98 - 400 + Math.sin(t * 3) * 4, 1.3, t, 0, 1);
    const hb = lastBefore(S.heart.map((x) => ({ t: x })), t);
    const dark = hb ? 0.2 * pulse(t, hb.t, 5) : 0;
    ctx.fillStyle = `rgba(20,10,30,${0.08 + dark})`; ctx.fillRect(-100, -100, W + 200, H + 200);
    if (th > 0.01) { ctx.fillStyle = `rgba(250,250,255,${0.85 * th})`; ctx.fillRect(-100, -100, W + 200, H + 200); }
  }

  // 5. the build: the wand goes up, three counts
  function shotBuild(ctx, t) {
    const tt = Math.min(t, ev.breath);
    const u = clamp((tt - ev.lanternUp) / (ev.counts[0] - ev.lanternUp));
    sky(ctx, 'storm');
    clouds(ctx, tt, '#77708A', 0.9, 5);
    spellClouds(ctx, W * 0.5, H * 0.25, tt, 0.6);
    castle(ctx, W * 0.8, H * 0.76, 0.45, 0, () => 0, tt);
    const lastCount = ev.counts.filter((c) => c <= tt).length;
    const glow = 0.3 + 0.7 * u + 0.4 * lastCount;
    const raise = ease.inOutCubic(clamp((tt - ev.lanternUp) / (BEAT * 3)));
    const hand = [lerp(122, 110, raise), lerp(-190, -450, raise)];
    const DX = W * 0.5, DY = H * 1.08, DS = 0.95;
    const tipEst = [DX + hand[0] * DS + 14, DY + hand[1] * DS - 140];
    G.rays(ctx, tipEst[0], tipEst[1], { n: 30, r0: 120, r1: 1500, color: 'rgba(255,230,140,0.6)', lw: 5, seed: 801, alpha: clamp(u * 0.8 + lastCount * 0.1), spin: tt * 0.3 });
    ground(ctx, H * 0.9, '#5E6262', 668);
    const { tip } = damla(ctx, { x: DX, y: DY, s: DS, t: tt, pose: 'stand', handR: hand, eyes: 'normal', brows: 'determined', mouth: lastCount ? 'open' : 'flat', look: 0.2, lookY: -0.9, wandGlow: glow, capeWave: 20 * u, tilt: 0.1 });
    const a = tt * 4;
    bird(ctx, tip[0] + Math.cos(a) * 170, tip[1] + Math.sin(a) * 60, 1.4, tt, 0.5 + 0.5 * Math.sin(tt * 8), Math.sin(a) > 0 ? -1 : 1);
    ev.counts.forEach((c, i) => {
      const a2 = tt - c; if (a2 < 0) return;
      const p = ease.outBack(clamp(a2 / 0.16), 2.6);
      const x = [W * 0.2, W * 0.5, W * 0.8][i], y = H * 0.2;
      ctx.save(); ctx.translate(x, y); ctx.rotate([-0.12, 0.06, -0.04][i]); ctx.scale(2.4 - 1.4 * p, 2.4 - 1.4 * p);
      G.text(ctx, S.counts[i], 0, 50, { size: 150, align: 'center', color: ['#FFD23F', '#FFFFFF', '#FF8FB1'][i], stroke: '#2A2320', strokeW: 12 });
      ctx.restore();
    });
    if (t >= ev.breath) { ctx.fillStyle = 'rgba(10,8,20,0.45)'; ctx.fillRect(-100, -100, W + 200, H + 200); }
  }

  // 6. the spell breaks: colour floods back, a window lights on every brass note, fireworks, a rainbow
  const windowOn = (i, t) => (S.brass.some((n, j) => j % WINDOWS.length === i && n.t <= t) ? 1 : 0);
  const FW = ev.fireworks.map((ft, i) => ({ t: ft, launch: 0.75, seed: 900 + i, size: 1.1, color: ['#FF4F6D', '#FFD23F', '#9A55D0', '#3D7AE0'][i], color2: '#FFFFFF', x: [0.3, 0.88, 0.55, 0.12][i], y: [0.22, 0.2, 0.12, 0.3][i] }));
  function shotDrop(ctx, t) {
    const k = ease.outCubic(clamp((t - ev.drop) / 0.6));
    sky(ctx, 'storm', k, 'joy');
    sunburst(ctx, W * 0.66, H * 0.5, t, ev.drop, 0.45 * k);
    sun(ctx, W * 0.9, H * 0.15, 66 * k, t);
    rainbow(ctx, W * 0.62, H * 0.95, 760, clamp((t - ev.drop - 0.4) / 1.2));
    clouds(ctx, t, mix('#77708A', '#FFFFFF', k), 0.9, 5);
    for (const f of FW) G.firework(ctx, f, t, W * f.x, H * f.y, 1.1);
    mountains(ctx, H * 0.62, k);
    waterfall(ctx, W * 0.34, H * 0.8, 0.75, k, t);
    castle(ctx, W * 0.66, H * 0.8, 0.9, k, (i) => windowOn(i, t), t);
    ground(ctx, H * 0.86, mix('#5E6262', '#62BA5E', k), 667);
    meadowFlowers(ctx, H * 0.89, H * 1.0, 18, 43, k);
    const hop = 60 * Math.sin(Math.PI * clock.phase(t));
    damla(ctx, { x: W * 0.16, y: H * 1.0 - hop, s: 0.75, t, pose: 'stand', gesture: 'cheer', hold: false, eyes: 'happy', mouth: 'open', blush: 0.7, capeWave: 20 * Math.sin(t * 6) });
    const a = (t - ev.drop) * 2.2;
    bird(ctx, W * 0.16 + Math.cos(a) * 190, H * 0.48 + Math.sin(a) * 70, 1.5, t, 0.5 + 0.5 * Math.sin(t * 9), Math.sin(a) > 0 ? -1 : 1);
    G.confetti(ctx, t, ev.drop, { n: 150, seed: 7, spawn: 2.5 });
  }

  // 7. outro
  function shotOutro(ctx, t) {
    sky(ctx, 'joy');
    sun(ctx, W * 0.9, H * 0.15, 62, t);
    rainbow(ctx, W * 0.66, H * 0.95, 700, 0.8);
    clouds(ctx, t, '#FFFFFF', 0.9, 4);
    mountains(ctx, H * 0.64);
    waterfall(ctx, W * 0.42, H * 0.82, 0.6, 1, t);
    castle(ctx, W * 0.7, H * 0.82, 0.78, 1, () => 1, t);
    ground(ctx, H * 0.88, '#62BA5E', 669);
    meadowFlowers(ctx, H * 0.9, H * 1.0, 24, 47);
    damla(ctx, { x: W * 0.2, y: H * 0.98, s: 0.72, t, pose: 'stand', gesture: 'wave', hold: false, eyes: 'happy', mouth: 'smile', blush: 0.5, look: 0.3 });
    bird(ctx, W * 0.2 + 140 + Math.sin(t * 1.4) * 40, H * 0.5 + Math.sin(t * 2) * 25, 1.5, t, 0.3 + 0.3 * Math.sin(t * 5), -1);
    const e = S.endText;
    const p = clamp((t - e.t) / 1.6);
    if (p > 0) {
      const size = 96;
      ctx.save();
      const tw = G.measure(ctx, e.line, size);
      ctx.beginPath(); ctx.rect(W / 2 - tw / 2 - 20, 60, (tw + 40) * ease.inOutQuad(p), 260); ctx.clip();
      G.text(ctx, e.line, W / 2, 200, { size, align: 'center', color: '#FFFFFF', stroke: '#2A2320', strokeW: 12 });
      ctx.restore();
    }
    const sa = clamp((t - e.sub.t) / 0.8);
    if (sa > 0) G.text(ctx, e.sub.text, W / 2, 300, { size: 68, align: 'center', color: '#FFD23F', alpha: sa, stroke: '#2A2320', strokeW: 9 });
  }

  const film = Shots.film([
    { at: 0, draw: shotIntro, cam: Shots.push(1.0, 1.06) },
    { at: ev.damlaIn, draw: shotWalk, in: { type: 'fade', dur: 0.8 } },
    { at: ev.fireflyIn, draw: shotBird, in: 'cut', cam: Shots.push(1.0, 1.05) },
    { at: ev.castleCut, draw: shotCastle, in: { type: 'dip', dur: 0.8, color: '#05060F' }, cam: Shots.combine(Shots.push(1.0, 1.08), Shots.shake(22, ev.thunder, 4)) },
    { at: ev.lanternUp, draw: shotBuild, in: 'cut', cam: (s) => { const tt = Math.min(s.t, ev.breath); const sh = ev.counts.filter((c) => c <= tt).pop(); const a = sh ? 16 * Math.exp(-(tt - sh) * 9) : 0; return { zoom: lerp(1, 1.1, ease.inOutQuad(s.u)), x: U.noise1(tt * 30, 3) * a, y: U.noise1(tt * 30, 4) * a }; } },
    { at: ev.drop, draw: shotDrop, in: 'cut', cam: Shots.combine(Shots.shake(20, ev.drop, 5), (s) => ({ zoom: 1 + 0.012 * pulse(s.t, T(18) + Math.floor((s.t - ev.drop) / BEAT) * BEAT, 8) })) },
    { at: ev.outro, draw: shotOutro, in: { type: 'fade', dur: 1.2 }, cam: Shots.push(1.0, 1.04) },
  ], { end: S.DURATION });

  Studio.film({
    draw(ctx, t) {
      film(ctx, t);
      const flash = t >= ev.drop ? 0.9 * Math.exp(-(t - ev.drop) * 10) : 0;
      if (flash > 0.01) { ctx.fillStyle = `rgba(255,250,235,${flash})`; ctx.fillRect(0, 0, W, H); }
      for (const c of S.captions) G.caption(ctx, c, t);
    },
    post: { paper: 0.3, vignette: 0.25, grain: 0.04 },
    fadeOut: 2.0,
  });
})();
