// THE FILM: "Damla ve Sihirli Işık". Every frame is a pure function of t.
(function () {
  const U = globalThis.U, G = globalThis.G, Ch = globalThis.Ch, S = globalThis.SCORE, Studio = globalThis.Studio, Shots = globalThis.Shots;
  const { T, BEAT, ev, clock } = S;
  const { clamp, lerp, ease, pulse } = U;
  const W = G.W, H = G.H;

  // ---------- colour helpers ----------
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); const f = (i) => Math.round(A[i] + (B[i] - A[i]) * k).toString(16).padStart(2, '0'); return '#' + f(0) + f(1) + f(2); };
  const lastBefore = (list, t) => { let r = null; for (const n of list) { if (n.t <= t) r = n; else break; } return r; };

  // ---------- Damla ----------
  const DAMLA = { skin: '#EDC09A', hair: '#6B3E1F', hairStyle: 'ponytail', outfit: 'dress', shirt: '#2F7F86', shoes: '#5B3420', build: 'slim', freckles: true, sleeves: 'long' };
  const CAPE = '#C8302E';
  globalThis.CAST = { damla: DAMLA };

  function lantern(ctx, x, y, s, glow, t) {
    // glow first (additive), then the lantern hanging from the hand point (x, y)
    const r = (90 + 260 * glow) * s;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y + 70 * s, 0, x, y + 70 * s, r);
    g.addColorStop(0, `rgba(255,214,120,${0.55 * Math.min(1, 0.4 + glow)})`); g.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y + 70 * s - r, r * 2, r * 2); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(Math.sin(t * 2.3) * 0.08);
    G.line(ctx, [[0, 0], [0, 26]], { lw: 4, seed: 501 });
    G.ellipse(ctx, 0, 30, 14, 8, { fill: '#C99A3A', lw: 3, seed: 502 });
    G.rrect(ctx, -26, 36, 52, 70, 12, { fill: mix('#F7C65A', '#FFF4C8', clamp(glow)), lw: 4, seed: 503 });
    G.line(ctx, [[-12, 40], [-12, 102]], { lw: 3, seed: 504, color: '#8A5A1E' });
    G.line(ctx, [[12, 40], [12, 102]], { lw: 3, seed: 505, color: '#8A5A1E' });
    G.rrect(ctx, -32, 100, 64, 14, 6, { fill: '#C99A3A', lw: 3.5, seed: 506 });
    G.ellipse(ctx, 0, 72, 8 + 3 * Math.sin(t * 9), 12, { fill: '#FFFFFF', lw: 0, seed: 507, amp: 0.6 }); // the flame
    ctx.restore();
  }

  // o: { x, y, s, t, lanternGlow, handR, hold (lantern on), ...Ch.person acting params }
  function damla(ctx, o) {
    const { x, y, s = 0.62, t, hold = true, lanternGlow = 0.5, capeWave = 0, ...rest } = o;
    const bob = rest.pose === 'walk' ? Math.abs(Math.sin(2 * Math.PI * (rest.walk || 0))) * 12 * s : 0;
    const handR = rest.handR || (hold ? [122, -178] : undefined);
    // the cape, behind the body
    const sh = -322;
    const w = Math.sin(t * 3.1) * 10 + capeWave;
    ctx.save(); ctx.translate(x, y - bob); ctx.scale(s * (rest.sx || 1), s * (rest.sy || 1));
    G.poly(ctx, [[-50, sh + 2], [50, sh + 2], [86, sh + 80], [112 + w, -36], [60 + w * 0.6, -16], [0, -30 + w * 0.3], [-60 - w * 0.6, -16], [-112 - w, -36], [-86, sh + 80]],
      { fill: CAPE, lw: 4.5, seed: 520, step: 26, hatch: { color: 'rgba(90,10,10,0.3)', gap: 8 } });
    ctx.restore();
    Ch.person(ctx, { x, y, s, style: DAMLA, ...rest, handR });
    // the cape's collar over the shoulders + a gold clasp
    ctx.save(); ctx.translate(x, y - bob); ctx.scale(s * (rest.sx || 1), s * (rest.sy || 1));
    for (const sd of [-1, 1]) G.poly(ctx, [[sd * 14, sh - 6], [sd * 78, sh + 4], [sd * 70, sh + 34], [sd * 18, sh + 22]], { fill: CAPE, lw: 4, seed: 530 + sd, step: 18 });
    G.ellipse(ctx, 0, sh + 10, 13, 13, { fill: '#F2B84B', lw: 3.5, seed: 533 });
    ctx.restore();
    if (hold) lantern(ctx, x + handR[0] * s, y - bob + handR[1] * s, s * 1.15, lanternGlow, t);
  }

  // ---------- Işıltı, the firefly ----------
  function firefly(ctx, x, y, s, glow, t) {
    const r = (40 + 110 * glow) * s;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(230,255,150,${0.35 + 0.55 * glow})`); g.addColorStop(0.4, `rgba(200,255,120,${0.15 + 0.3 * glow})`); g.addColorStop(1, 'rgba(150,255,100,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const flap = Math.sin(t * 38) * 0.5;
    for (const sd of [-1, 1]) {
      ctx.save(); ctx.rotate(sd * (0.5 + flap));
      G.ellipse(ctx, sd * 20, -18, 18, 10, { fill: 'rgba(230,245,255,0.75)', lw: 2.5, seed: 540 + sd });
      ctx.restore();
    }
    G.ellipse(ctx, 0, 8, 12, 15, { fill: mix('#C8E06A', '#F4FF9A', glow), lw: 3, seed: 543 });
    G.ellipse(ctx, 0, -10, 13, 12, { fill: '#3A3550', lw: 3, seed: 544 });
    ctx.fillStyle = '#FFFFFF';
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 5, -11, 3.2, 0, Math.PI * 2); ctx.fill(); }
    G.line(ctx, [[-5, -20], [-12, -34]], { lw: 2.5, seed: 545 }); G.line(ctx, [[5, -20], [12, -34]], { lw: 2.5, seed: 546 });
    ctx.restore();
  }

  // ---------- the world ----------
  const SKIES = {
    night: ['#10153D', '#2E2A62', '#4A3C78'],
    spell: ['#120C1E', '#2A1838', '#3E2A44'],
    joy: ['#1E2470', '#5A3C8E', '#D9806A'],
  };
  function sky(ctx, mood, k = 0, mood2) {
    const a = SKIES[mood], b = SKIES[mood2 || mood];
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix(a[0], b[0], k)); g.addColorStop(0.6, mix(a[1], b[1], k)); g.addColorStop(1, mix(a[2], b[2], k));
    ctx.fillStyle = g; ctx.fillRect(-200, -200, W + 400, H + 400);
  }
  function starfield(ctx, t, n = 150, alpha = 1) {
    ctx.save();
    for (let i = 0; i < n; i++) {
      const x = U.hash(i, 1) * W, y = U.hash(i, 2) * H * 0.65;
      const tw = 0.55 + 0.45 * Math.sin(t * (1 + U.hash(i, 3) * 3) + i);
      ctx.globalAlpha = alpha * tw * (0.4 + 0.6 * U.hash(i, 4));
      ctx.fillStyle = '#FFF4D6';
      ctx.beginPath(); ctx.arc(x, y, 1 + U.hash(i, 5) * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function moon(ctx, x, y, r) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 3.5);
    g.addColorStop(0, 'rgba(255,240,200,0.25)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); ctx.restore();
    G.ellipse(ctx, x, y, r, r, { fill: '#FBF0D2', lw: 4, seed: 600, hatch: { color: 'rgba(180,150,90,0.2)', gap: 9 } });
    G.ellipse(ctx, x - r * 0.3, y - r * 0.2, r * 0.18, r * 0.16, { fill: '#EADFC0', lw: 2, seed: 601 });
    G.ellipse(ctx, x + r * 0.25, y + r * 0.3, r * 0.12, r * 0.1, { fill: '#EADFC0', lw: 2, seed: 602 });
  }
  function pine(ctx, x, gy, h, seed, col, lw = 4) {
    G.rrect(ctx, x - h * 0.05, gy - h * 0.22, h * 0.1, h * 0.24, 4, { fill: '#3B2A22', lw, seed });
    for (let i = 0; i < 3; i++) {
      const y0 = gy - h * (0.16 + i * 0.26), w = h * (0.36 - i * 0.08);
      G.poly(ctx, [[x - w, y0], [x + w, y0], [x, y0 - h * 0.42]], { fill: col, lw, seed: seed + i + 1, step: 30, hatch: { color: 'rgba(0,0,0,0.2)', gap: 9 } });
    }
  }
  function silhouettePine(ctx, x, gy, h, col) { // cheap far trees
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, gy - h); ctx.lineTo(x + h * 0.28, gy); ctx.lineTo(x - h * 0.28, gy); ctx.closePath(); ctx.fill();
  }
  function ground(ctx, gy, col, seed = 610) {
    G.poly(ctx, [[-300, gy], [W * 0.3, gy - 14], [W * 0.7, gy + 6], [W + 300, gy - 8], [W + 300, H + 300], [-300, H + 300]], { fill: col, lw: 5, seed, step: 40, hatch: { color: 'rgba(0,0,0,0.18)', gap: 9 } });
  }

  // the castle. k: 0 = grey (under the spell) … 1 = full colour. lit(i): 0..1 per window.
  const WINDOWS = [[-70, -300], [0, -300], [70, -300], [-70, -200], [70, -200], [-185, -420], [-185, -300], [185, -440], [185, -320], [0, -520], [-185, -180], [185, -200]];
  function castle(ctx, x, gy, s, k, lit, t) {
    const wall = mix('#5F5B6B', '#F1D9B5', k), wall2 = mix('#4F4B5C', '#E2BF92', k);
    const roofs = ['#C8433B', '#3D7AB8', '#8E4FB5'].map((c) => mix('#3E3A4C', c, k));
    ctx.save(); ctx.translate(x, gy); ctx.scale(s, s);
    G.ellipse(ctx, 0, 40, 520, 110, { fill: mix('#2E3A36', '#3E8A5A', k), lw: 5, seed: 620, hatch: { color: 'rgba(0,0,0,0.2)', gap: 9 } }); // the hill
    const tower = (tx, top, w, roof, seed) => {
      G.rrect(ctx, tx - w / 2, top, w, -top + 10, 8, { fill: wall2, lw: 5, seed, hatch: { color: 'rgba(0,0,0,0.15)', gap: 8 } });
      G.poly(ctx, [[tx - w / 2 - 22, top + 6], [tx + w / 2 + 22, top + 6], [tx, top - w * 1.3]], { fill: roof, lw: 5, seed: seed + 1, step: 26, hatch: { color: 'rgba(0,0,0,0.2)', gap: 8 } });
      const fy = top - w * 1.3;
      G.line(ctx, [[tx, fy], [tx, fy - 60]], { lw: 4, seed: seed + 2 });
      const fw = Math.sin(t * 4 + seed) * 8;
      G.poly(ctx, [[tx, fy - 60], [tx + 50, fy - 48 + fw], [tx, fy - 34]], { fill: mix('#4A4658', '#F2B84B', k), lw: 3.5, seed: seed + 3, step: 14 });
    };
    tower(-185, -520, 110, roofs[0], 630);
    tower(185, -540, 110, roofs[1], 640);
    G.rrect(ctx, -130, -380, 260, 390, 8, { fill: wall, lw: 5, seed: 650, hatch: { color: 'rgba(0,0,0,0.12)', gap: 8 } });
    for (let i = 0; i < 5; i++) G.rrect(ctx, -130 + i * 58, -410, 34, 36, 4, { fill: wall, lw: 4, seed: 655 + i }); // battlements
    tower(0, -600, 100, roofs[2], 660);
    // gate
    G.rrect(ctx, -46, -120, 92, 132, 44, { fill: '#2A2230', lw: 5, seed: 670 });
    // windows
    WINDOWS.forEach(([wx, wy], i) => {
      const L = clamp(lit(i));
      if (L > 0) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, 70);
        g.addColorStop(0, `rgba(255,210,110,${0.6 * L})`); g.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = g; ctx.fillRect(wx - 70, wy - 70, 140, 140); ctx.restore();
      }
      G.rrect(ctx, wx - 16, wy - 26, 32, 48, 14, { fill: mix('#26222F', '#FFD36B', L), lw: 4, seed: 680 + i });
    });
    ctx.restore();
  }

  // swirling spell clouds
  function spellClouds(ctx, cx, cy, t, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    for (let i = 0; i < 9; i++) {
      const a = t * 0.25 + (i / 9) * Math.PI * 2;
      const R = 330 + 60 * Math.sin(t * 0.7 + i);
      G.ellipse(ctx, cx + Math.cos(a) * R * 1.4, cy + Math.sin(a) * R * 0.45, 150 + 30 * Math.sin(i), 60, { fill: i % 2 ? '#4B2E5E' : '#3A2850', lw: 4, seed: 700 + i, hatch: { color: 'rgba(160,90,200,0.25)', gap: 9 } });
    }
    ctx.restore();
  }

  function sunburst(ctx, cx, cy, t, t0, alpha) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((t - t0) * 0.2); ctx.globalAlpha = alpha;
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(242,184,75,0.55)' : 'rgba(255,236,200,0.35)';
      const a0 = (i / 28) * Math.PI * 2, a1 = ((i + 1) / 28) * Math.PI * 2, R = 2400;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a0) * R, Math.sin(a0) * R); ctx.lineTo(Math.cos(a1) * R, Math.sin(a1) * R); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- shots ----------
  // 1. intro: the night sky; every music-box note lights a star, then the title
  function shotIntro(ctx, t) {
    sky(ctx, 'night');
    starfield(ctx, t, 120, 0.7);
    moon(ctx, W * 0.83, H * 0.2, 70);
    for (const n of S.starNotes) {
      const a = t - n.t; if (a < 0) continue;
      const pop = ease.outBack(clamp(a / 0.3), 3);
      if (a < 0.7) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const gl = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, 90);
        gl.addColorStop(0, `rgba(255,233,168,${0.7 * (1 - a / 0.7)})`); gl.addColorStop(1, 'rgba(255,233,168,0)');
        ctx.fillStyle = gl; ctx.fillRect(n.x - 90, n.y - 90, 180, 180); ctx.restore();
      }
      G.star(ctx, n.x, n.y, (12 + (n.midi % 4) * 3) * pop, { fill: n.i % 3 ? '#F2B84B' : '#FFF1D2', seed: 100 + n.i, rot: Math.sin(t * 2 + n.i) * 0.2 });
    }
    // distant hills, forest and the castle silhouette
    for (let i = 0; i < 26; i++) silhouettePine(ctx, (i / 25) * W * 1.1 - 40, H * 0.86, 90 + U.hash(i, 31) * 90, '#1A1E3A');
    castle(ctx, W * 0.72, H * 0.8, 0.42, 0, () => 0.6, t);
    ground(ctx, H * 0.86, '#1E2A3A');
    // title
    const a = t - ev.title;
    if (a >= 0) {
      const u = ease.outBack(clamp(a / 0.35), 2.4);
      ctx.save(); ctx.translate(W / 2, H * 0.52); ctx.scale(0.6 + 0.4 * u, 0.6 + 0.4 * u); ctx.globalAlpha = clamp(a / 0.15);
      G.text(ctx, 'Damla', 0, -40, { size: 190, align: 'center', color: '#FFF1D2', stroke: '#2A2320', strokeW: 14 });
      G.text(ctx, 've Sihirli Işık', 0, 80, { size: 100, align: 'center', color: '#F2B84B', stroke: '#2A2320', strokeW: 10 });
      ctx.restore();
    }
  }

  // 2. the forest walk: the camera follows Damla, every step lands on a beat (pizzicato)
  const SPEED = 150;
  function shotWalk(ctx, t) {
    const d = (t - ev.damlaIn) * SPEED;
    sky(ctx, 'night');
    starfield(ctx, t, 90, 0.6);
    moon(ctx, W * 0.84, H * 0.17, 55);
    for (let i = -2; i < 40; i++) { const x = i * 110 - (d * 0.3) % 110; silhouettePine(ctx, x, H * 0.82, 150 + U.hash(i + Math.floor(d * 0.3 / 110), 41) * 120, '#1B2140'); }
    ground(ctx, H * 0.84, '#24343A');
    const GY = H * 0.9;
    // fireflies in the air
    for (let i = 0; i < 14; i++) {
      const fx = ((U.hash(i, 51) * W * 1.4 - d * 0.6) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * 0.2, fy = H * (0.35 + 0.4 * U.hash(i, 52)) + Math.sin(t * 1.5 + i) * 20;
      const gl = 0.5 + 0.5 * Math.sin(t * 3 + i * 2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(220,255,140,${0.5 * gl})`;
      ctx.beginPath(); ctx.arc(fx, fy, 4 + 3 * gl, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // near trees scroll past behind her
    for (let i = -1; i < 6; i++) {
      const base = Math.floor(d / 520);
      const x = (i + base) * 520 - d + 180;
      if (x < -300 || x > W + 300) continue;
      pine(ctx, x, H * 1.02, 560 + U.hash(i + base, 61) * 160, 700 + ((i + base) & 7) * 10, '#22473A');
      // Damla walks: one step per beat (a full walk cycle = 2 beats)
    const walk = ((t - ev.damlaIn) / (2 * BEAT)) % 1;
    damla(ctx, { x: W * 0.46, y: GY, s: 0.62, t, pose: 'walk', walk: Math.max(0, walk), eyes: 'normal', mouth: 'smile', look: 0.5, lanternGlow: 0.5 });
  }
  }

  // 3. the clearing: Işıltı appears; every note of the melody is a blink
  function fireflyPos(t) {
    const u = t - ev.fireflyIn;
    if (u < 0) return null;
    if (t < T(10)) return [W * 0.64 + Math.sin(u * 1.3) * 160, H * 0.42 + Math.sin(u * 2.1) * 70];
    // bars 10-11: comes to Damla, circles her head, then beckons to the right
    const v = t - T(10);
    const tx = v < 2.7 ? W * 0.4 + Math.cos(v * 2.4) * 150 : lerp(W * 0.4 + Math.cos(2.7 * 2.4) * 150, W * 0.78, ease.inOutQuad(clamp((v - 2.7) / 2)));
    const ty = v < 2.7 ? H * 0.38 + Math.sin(v * 2.4) * 50 : H * 0.42 + Math.sin(v * 3) * 30;
    const k = ease.inOutQuad(clamp(v / 0.8));
    const p0 = [W * 0.64 + Math.sin((T(10) - ev.fireflyIn) * 1.3) * 160, H * 0.42 + Math.sin((T(10) - ev.fireflyIn) * 2.1) * 70];
    return [lerp(p0[0], tx, k), lerp(p0[1], ty, k)];
  }
  function shotFirefly(ctx, t) {
    sky(ctx, 'night');
    starfield(ctx, t, 140, 0.8);
    moon(ctx, W * 0.8, H * 0.18, 64);
    for (let i = 0; i < 22; i++) silhouettePine(ctx, (i / 21) * W * 1.1 - 50, H * 0.8, 140 + U.hash(i, 71) * 120, '#1B2140');
    ground(ctx, H * 0.82, '#2A3E3E');
    pine(ctx, W * 0.06, H * 1.0, 720, 760, '#22473A');
    pine(ctx, W * 0.95, H * 1.0, 680, 780, '#22473A');
    const surprised = t >= ev.fireflyIn && t < ev.fireflyIn + 1.4;
    const p = fireflyPos(t);
    const look = p ? clamp((p[0] - W * 0.4) / 400, -1, 1) : 0.3;
    const lookY = p ? clamp((p[1] - H * 0.5) / 300, -1, 1) : 0;
    const gesture = t >= T(11, 1) ? 'point' : null;
    damla(ctx, { x: W * 0.4, y: H * 0.9, s: 0.7, t, pose: 'stand', eyes: surprised ? 'wide' : 'happy', mouth: surprised ? 'o' : 'grin', brows: surprised ? 'up' : 'neutral', look, lookY, blush: t > ev.fireflyIn + 1.4 ? 0.5 : 0, gesture, lanternGlow: 0.5 });
    if (p) {
      const n = lastBefore(S.fireflyNotes, t);
      const blink = n ? pulse(t, n.t, 7) : 0;
      const intro = clamp((t - ev.fireflyIn) / 0.12);
      firefly(ctx, p[0], p[1], 1.25 * intro, 0.35 + 0.65 * blink + (t - ev.fireflyIn < 0.5 ? 1 - (t - ev.fireflyIn) / 0.5 : 0), t);
      // a little sparkle trail
      for (let k = 1; k <= 6; k++) {
        const q = fireflyPos(t - k * 0.06); if (!q) break;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(230,255,160,${0.35 - k * 0.05})`;
        ctx.beginPath(); ctx.arc(q[0], q[1], 6 - k * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
    }
    // the flash when she appears
    const f = t >= ev.fireflyIn ? Math.exp(-(t - ev.fireflyIn) * 8) : 0;
    if (f > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(220,255,170,${0.6 * f})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }

  // 4. the castle under the spell; timpani heartbeat; thunder
  function shotCastle(ctx, t) {
    const th = t >= ev.thunder ? Math.exp(-(t - ev.thunder) * 3) : 0;
    sky(ctx, 'spell');
    starfield(ctx, t, 60, 0.3);
    spellClouds(ctx, W * 0.6, H * 0.3, t, 0.9);
    castle(ctx, W * 0.62, H * 0.78, 0.92, 0, () => 0, t);
    // lightning
    if (t >= ev.thunder && t < ev.thunder + 0.5) {
      const pts = []; let x = W * 0.75, y = -20;
      for (let i = 0; i < 9; i++) { pts.push([x, y]); x += (U.hash(i, 91) - 0.5) * 90; y += 52; }
      ctx.save(); ctx.globalAlpha = 1 - (t - ev.thunder) / 0.5;
      G.line(ctx, pts, { color: '#FFFBE6', lw: 9, seed: 92, amp: 1 });
      ctx.restore();
    }
    ground(ctx, H * 0.86, '#231C2C');
    // Damla in the foreground, small and brave
    const brave = t >= ev.thunder + 0.3;
    const scared = t >= ev.thunder && !brave;
    damla(ctx, { x: W * 0.2, y: H * 0.98, s: 0.78, t, pose: 'stand', eyes: scared ? 'wide' : 'normal', brows: brave ? 'determined' : 'worried', mouth: brave ? 'flat' : scared ? 'o' : 'wavy', look: 0.9, lookY: -0.7, lanternGlow: 0.35 + (brave ? 0.25 : 0) });
    firefly(ctx, W * 0.2 + 70, H * 0.98 - 390 + Math.sin(t * 3) * 6, 0.8, 0.25, t);
    // heartbeat: the world darkens on every timpani beat
    const hb = lastBefore(S.heart.map((x) => ({ t: x })), t);
    const dark = hb ? 0.25 * pulse(t, hb.t, 5) : 0;
    ctx.fillStyle = `rgba(10,0,20,${0.15 + dark})`; ctx.fillRect(-100, -100, W + 200, H + 200);
    if (th > 0.01) { ctx.fillStyle = `rgba(250,250,255,${0.85 * th})`; ctx.fillRect(-100, -100, W + 200, H + 200); }
  }

  // 5. the build: lantern up, Işıltı flies into it, three counts
  function shotBuild(ctx, t) {
    const tt = Math.min(t, ev.breath); // freeze on the held breath
    const u = clamp((tt - ev.lanternUp) / (ev.counts[0] - ev.lanternUp));
    sky(ctx, 'spell');
    spellClouds(ctx, W * 0.5, H * 0.25, tt, 0.6);
    castle(ctx, W * 0.78, H * 0.75, 0.45, 0, () => 0, tt);
    const lastCount = ev.counts.filter((c) => c <= tt).length;
    const glow = 0.3 + 0.7 * u + 0.4 * lastCount;
    const raise = ease.inOutCubic(clamp((tt - ev.lanternUp) / (BEAT * 3)));
    const hand = [lerp(122, 110, raise), lerp(-178, -450, raise)];
    const DX = W * 0.5, DY = H * 1.08, DS = 0.95;
    const lx = DX + hand[0] * DS, ly = DY + hand[1] * DS + 80;
    G.rays(ctx, lx, ly, { n: 30, r0: 140, r1: 1500, color: 'rgba(255,220,140,0.5)', lw: 4, seed: 801, alpha: clamp(u * 0.8 + lastCount * 0.1), spin: tt * 0.3 });
    ground(ctx, H * 0.9, '#231C2C');
    damla(ctx, { x: DX, y: DY, s: DS, t: tt, pose: 'stand', handR: hand, gesture: null, eyes: 'normal', brows: 'determined', mouth: lastCount ? 'open' : 'flat', look: 0.2, lookY: -0.9, lanternGlow: glow, capeWave: 20 * u });
    // Işıltı flies into the lantern
    const fk = ease.inOutQuad(clamp((tt - T(16, 2)) / (BEAT * 1.5)));
    if (fk < 1) firefly(ctx, lerp(W * 0.3, lx, fk), lerp(H * 0.35, ly, fk), 1.1 * (1 - fk * 0.6), 0.6, tt);
    // counts
    ev.counts.forEach((c, i) => {
      const a = tt - c; if (a < 0) return;
      const p = ease.outBack(clamp(a / 0.16), 2.6);
      const x = [W * 0.2, W * 0.5, W * 0.8][i], y = H * 0.2;
      ctx.save(); ctx.translate(x, y); ctx.rotate([-0.12, 0.06, -0.04][i]); ctx.scale(2.4 - 1.4 * p, 2.4 - 1.4 * p);
      G.text(ctx, S.counts[i], 0, 50, { size: 150, align: 'center', color: ['#F2B84B', '#FFF1D2', '#E8718D'][i], stroke: '#2A2320', strokeW: 12 });
      ctx.restore();
    });
    if (t >= ev.breath) { ctx.fillStyle = 'rgba(10,8,20,0.45)'; ctx.fillRect(-100, -100, W + 200, H + 200); }
  }

  // 6. the spell breaks: colour floods back, a window lights on every brass note, fireworks
  const windowOn = (i, t) => {
    const ns = S.brass.filter((n, j) => j % WINDOWS.length === i && n.t <= t);
    return ns.length ? 1 : 0;
  };
  const FW = ev.fireworks.map((ft, i) => ({ t: ft, launch: 0.75, seed: 900 + i, size: 1.1, color: ['#F2B84B', '#E8718D', '#7FD3C8', '#B79CFF'][i], color2: '#FFF1D2', x: [0.3, 0.82, 0.55, 0.14][i], y: [0.24, 0.2, 0.14, 0.3][i] }));
  function shotDrop(ctx, t) {
    const k = ease.outCubic(clamp((t - ev.drop) / 0.6));
    sky(ctx, 'spell', k, 'joy');
    starfield(ctx, t, 140, 0.4 + 0.5 * k);
    sunburst(ctx, W * 0.6, H * 0.45, t, ev.drop, 0.5 * k);
    for (const f of FW) G.firework(ctx, f, t, W * f.x, H * f.y, 1.1);
    castle(ctx, W * 0.6, H * 0.8, 0.92, k, (i) => windowOn(i, t), t);
    ground(ctx, H * 0.88, mix('#231C2C', '#3E7A52', k));
    // Damla cheers, hopping on every beat
    const hop = 60 * Math.sin(Math.PI * clock.phase(t));
    damla(ctx, { x: W * 0.18, y: H * 1.0 - hop, s: 0.75, t, pose: 'stand', gesture: 'cheer', hold: false, eyes: 'happy', mouth: 'open', blush: 0.7, capeWave: 20 * Math.sin(t * 6) });
    const a = (t - ev.drop) * 2.2;
    firefly(ctx, W * 0.18 + Math.cos(a) * 190, H * 0.5 + Math.sin(a) * 70, 1.0, 0.7 + 0.3 * Math.sin(t * 8), t);
    G.confetti(ctx, t, ev.drop, { n: 140, seed: 7, spawn: 2.5 });
  }

  // 7. outro
  function shotOutro(ctx, t) {
    sky(ctx, 'joy', 0.4, 'night');
    starfield(ctx, t, 150, 0.9);
    moon(ctx, W * 0.86, H * 0.17, 60);
    castle(ctx, W * 0.66, H * 0.82, 0.8, 1, () => 1, t);
    ground(ctx, H * 0.88, '#2F5A48');
    damla(ctx, { x: W * 0.24, y: H * 0.98, s: 0.72, t, pose: 'stand', gesture: 'wave', hold: false, eyes: 'happy', mouth: 'smile', blush: 0.5, look: 0.3 });
    firefly(ctx, W * 0.24 + 120 + Math.sin(t * 1.4) * 40, H * 0.46 + Math.sin(t * 2) * 25, 1.0, 0.6 + 0.3 * Math.sin(t * 4), t);
    const e = S.endText;
    const p = clamp((t - e.t) / 1.6);
    if (p > 0) {
      const size = 92;
      ctx.save();
      const tw = G.measure(ctx, e.line, size);
      ctx.beginPath(); ctx.rect(W / 2 - tw / 2 - 20, 60, (tw + 40) * ease.inOutQuad(p), 260); ctx.clip();
      G.text(ctx, e.line, W / 2, 200, { size, align: 'center', color: '#FFF1D2', stroke: '#2A2320', strokeW: 10 });
      ctx.restore();
    }
    const sa = clamp((t - e.sub.t) / 0.8);
    if (sa > 0) G.text(ctx, e.sub.text, W / 2, 300, { size: 64, align: 'center', color: '#F2B84B', alpha: sa, stroke: '#2A2320', strokeW: 8 });
  }

  const film = Shots.film([
    { at: 0, draw: shotIntro, cam: Shots.push(1.0, 1.06) },
    { at: ev.damlaIn, draw: shotWalk, in: { type: 'dip', dur: 0.8, color: '#05060F' } },
    { at: ev.fireflyIn, draw: shotFirefly, in: 'cut', cam: Shots.push(1.0, 1.05) },
    { at: ev.castleCut, draw: shotCastle, in: { type: 'dip', dur: 0.8, color: '#05060F' }, cam: Shots.combine(Shots.push(1.0, 1.08), Shots.shake(22, ev.thunder, 4)) },
    { at: ev.lanternUp, draw: shotBuild, in: 'cut', cam: (s) => { const tt = Math.min(s.t, ev.breath); const sh = ev.counts.filter((c) => c <= tt).pop(); const a = sh ? 16 * Math.exp(-(tt - sh) * 9) : 0; return { zoom: lerp(1, 1.1, ease.inOutQuad(s.u)), x: U.noise1(tt * 30, 3) * a, y: U.noise1(tt * 30, 4) * a }; } },
    { at: ev.drop, draw: shotDrop, in: 'cut', cam: Shots.combine(Shots.shake(20, ev.drop, 5), (s) => ({ zoom: 1 + 0.012 * pulse(s.t, clock.T(18) + Math.floor((s.t - ev.drop) / BEAT) * BEAT, 8) })) },
    { at: ev.outro, draw: shotOutro, in: { type: 'fade', dur: 1.2 }, cam: Shots.push(1.0, 1.04) },
  ], { end: S.DURATION });

  Studio.film({
    draw(ctx, t) {
      film(ctx, t);
      // the drop flash, above everything
      const flash = t >= ev.drop ? 0.9 * Math.exp(-(t - ev.drop) * 10) : 0;
      if (flash > 0.01) { ctx.fillStyle = `rgba(255,250,235,${flash})`; ctx.fillRect(0, 0, W, H); }
      for (const c of S.captions) G.caption(ctx, c, t);
    },
    post: { paper: 0.35, vignette: 0.4, grain: 0.05 },
    fadeOut: 2.0,
  });
})();
