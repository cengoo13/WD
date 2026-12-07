// DAMLA — the shared look of the series: the water-drop family, flowers, sky, clouds, birds,
// speech bubbles, the title card and the closing value card. Every function is a pure function
// of its arguments (and t), so any frame can be drawn by any worker.
(function () {
  const U = globalThis.U, G = globalThis.G;
  const { clamp, lerp, ease } = U;
  const TAU = Math.PI * 2;
  const D = {};

  // ---------------------------------------------------------------- palette
  D.HUES = {
    damla: { light: '#D4F0FF', body: '#6CC4F7', dark: '#2A86D6', line: '#1F6FB8' },
    anne: { light: '#E0F2FF', body: '#82CDF5', dark: '#3A90D4', line: '#2A78BC' },
    baba: { light: '#C6E4FF', body: '#4FA6EC', dark: '#1F68BC', line: '#1A579E' },
    mavi: { light: '#D8FBFF', body: '#5FD6E8', dark: '#1F9AB4', line: '#17839A' }, // friend: teal-ish
    mor: { light: '#E6E6FF', body: '#8FA8F5', dark: '#4F64CC', line: '#4255AE' }, // friend: periwinkle
    komsu: { light: '#DDF7F0', body: '#78D9C6', dark: '#2FA08C', line: '#25877A' },
  };
  D.INK = '#1D3557';

  // ---------------------------------------------------------------- helpers
  D.cam = (ctx, { x = G.W / 2, y = G.H / 2, zoom = 1, rot = 0, fx = G.W / 2, fy = G.H / 2 } = {}, draw) => {
    ctx.save();
    ctx.translate(fx, fy); ctx.scale(zoom, zoom); ctx.rotate(rot); ctx.translate(-x, -y);
    draw();
    ctx.restore();
  };
  D.blinkAt = (t, seed) => { // natural blinks: ~every 3 s, 0.14 s long
    const per = 2.6 + U.hash(seed, 7) * 1.6;
    const ph = ((t + U.hash(seed, 3) * per) % per);
    return ph < 0.14 ? Math.sin((ph / 0.14) * Math.PI) : 0;
  };
  // mouth openness from the babble syllables of one speaker (pure function of t)
  D.mouthFrom = (syl, who, t) => {
    // a real voice: the mouth follows the loudness of the recording (30 values a second)
    const S0 = globalThis.SCORE;
    const L = S0 && S0.lines && [...S0.lines, ...(S0.NARR || [])];
    if (L && L.some((l) => l.voice)) {
      for (const l of L) {
        if (l.who !== who || !l.voice) continue;
        const a = t - l.voice.at;
        if (a < 0 || a > l.voice.dur) continue;
        const f = a * 30, i = Math.floor(f), e = l.voice.env;
        const v = (e[i] || 0) * (1 - (f - i)) + (e[i + 1] || 0) * (f - i);
        return Math.min(1, v * 1.15);
      }
      return 0;
    }
    let o = 0;
    for (const s of syl) {
      if (s.who !== who) continue;
      const a = t - s.t;
      if (a < -0.02 || a > 0.2) continue;
      const v = /[aeâ]/.test(s.v) ? 1 : /[oöuü]/.test(s.v) ? 0.75 : 0.55;
      o = Math.max(o, v * Math.sin(Math.PI * clamp((a + 0.02) / 0.2)));
    }
    return o;
  };
  const round = (s) => (s.match(/[oöuü]/) ? 1 : 0);
  D.mouthShape = (syl, who, t) => { // 0 = wide vowel, 1 = rounded
    const S0 = globalThis.SCORE;
    const L = S0 && S0.lines && [...S0.lines, ...(S0.NARR || [])];
    if (L && L.some((l) => l.voice)) {
      for (const l of L) if (l.who === who && l.voice && t >= l.voice.at && t <= l.voice.at + l.voice.dur) {
        // follow the text's vowels across the recording
        const vs = (l.text.match(/[aeıioöuü]/gi) || ['a']);
        const k = Math.min(vs.length - 1, Math.floor(((t - l.voice.at) / l.voice.dur) * vs.length));
        return /[oöuü]/i.test(vs[k]) ? 1 : 0;
      }
      return 0;
    }
    let best = null;
    for (const s of syl) if (s.who === who && t >= s.t - 0.02 && t <= s.t + 0.2) best = s;
    return best ? round(best.v) : 0;
  };

  // ================================================================= THE DROP CHARACTER
  // o: { x, y (feet), s, hue, sx, sy, rot, lean, eyes: 'open'|'happy'|'closed'|'wide'|'sad',
  //      look, lookY, blink, mouth (0..1 open), round (0..1), smile (-1..1), brows: 'neutral'|'worried'|'up'|'angry'|'sure',
  //      armL, armR (0 = down, PI/2 = out, PI = up), bendL, bendR, walk (phase) | null, legs: 'stand'|'tuck'|'kick',
  //      lashes, blush, tear (0..1), sweat, shiver, extra: 'bow'|'flower'|'mustache'|null, curl (+1 right / -1 left), alpha, glow }
  D.drop = (ctx, o) => {
    const hue = typeof o.hue === 'string' ? D.HUES[o.hue] : (o.hue || D.HUES.damla);
    const s = o.s || 1, R = 100, L = 36;
    const t = G.t || 0;
    ctx.save();
    ctx.translate(o.x, o.y);
    if (o.shadow !== false && !o.noShadow) {
      const sh = o.shadowY !== undefined ? o.shadowY : 0;
      const k = 1 / (1 + Math.max(0, -sh) / 260);
      ctx.save(); ctx.globalAlpha = (o.alpha ?? 1) * 0.22 * k;
      ctx.fillStyle = '#0B2A3E';
      ctx.beginPath(); ctx.ellipse(0, -sh, R * 0.95 * s * k, R * 0.2 * s * k, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.rotate(o.rot || 0);
    ctx.scale(s * (o.sx || 1), s * (o.sy || 1));
    if (o.shiver) ctx.translate(Math.sin(t * 70) * 3 * o.shiver, 0);
    ctx.globalAlpha = o.alpha ?? 1;

    // ---- legs + feet (behind the body)
    const legs = o.legs || 'stand';
    const walk = o.walk;
    for (const side of [-1, 1]) {
      let lift = 0, fx = side * 42;
      if (walk !== undefined && walk !== null) { const p = walk * TAU + (side > 0 ? Math.PI : 0); lift = Math.max(0, Math.sin(p)) * 20; fx += Math.cos(p) * 12 * side; }
      if (legs === 'tuck') lift = 22;
      if (legs === 'kick') lift = side > 0 ? 30 : 6;
      const hipX = side * 34, hipY = -L - 10;
      ctx.lineCap = 'round';
      ctx.strokeStyle = hue.line; ctx.lineWidth = 26;
      ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(fx, -lift - 8); ctx.stroke();
      ctx.strokeStyle = hue.body; ctx.lineWidth = 19;
      ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(fx, -lift - 8); ctx.stroke();
      // foot
      const fg = ctx.createLinearGradient(0, -lift - 24, 0, -lift + 2);
      fg.addColorStop(0, hue.light); fg.addColorStop(1, hue.body);
      ctx.fillStyle = fg; ctx.strokeStyle = hue.line; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(fx + side * 8, -lift - 10, 26, 14, side * 0.12, 0, TAU); ctx.fill(); ctx.stroke();
    }

    // ---- body (the drop) — centre of the round part at (0, -L-R)
    ctx.save();
    ctx.translate(0, -L - R);
    if (o.lean) ctx.rotate(o.lean);
    const curl = o.curl || -1; // tip leans to this side
    const bodyPath = () => {
      ctx.beginPath();
      ctx.moveTo(curl * 0.05 * R, -2.42 * R);
      ctx.bezierCurveTo(curl * -0.2 * R + 0.55 * R, -1.75 * R, 1.06 * R, -0.95 * R, 1.0 * R, 0.02 * R);
      ctx.bezierCurveTo(1.0 * R, 0.62 * R, 0.56 * R, 1.0 * R, 0, 1.0 * R);
      ctx.bezierCurveTo(-0.56 * R, 1.0 * R, -1.0 * R, 0.62 * R, -1.0 * R, 0.02 * R);
      ctx.bezierCurveTo(-1.06 * R, -0.95 * R, curl * -0.2 * R - 0.55 * R, -1.75 * R, curl * 0.05 * R, -2.42 * R);
      ctx.closePath();
    };
    // the curl at the tip
    const tipX = curl * 0.05 * R, tipY = -2.42 * R;
    const curlPts = [[tipX, tipY], [tipX + curl * 0.12 * R, tipY - 0.3 * R], [tipX + curl * 0.42 * R, tipY - 0.36 * R], [tipX + curl * 0.55 * R, tipY - 0.2 * R]];
    const drawCurl = (col, lw) => {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(curlPts[0][0], curlPts[0][1] + 10);
      ctx.bezierCurveTo(curlPts[1][0], curlPts[1][1], curlPts[2][0], curlPts[2][1], curlPts[3][0], curlPts[3][1]); ctx.stroke();
    };
    drawCurl(hue.line, 30); drawCurl(hue.light, 22);
    ctx.fillStyle = hue.light; ctx.beginPath(); ctx.arc(curlPts[3][0], curlPts[3][1] + 4, 12, 0, TAU); ctx.fill();
    ctx.strokeStyle = hue.line; ctx.lineWidth = 3; ctx.stroke();

    // body fill: light top → body → deep bottom, translucent water
    const bg = ctx.createLinearGradient(0, -2.4 * R, 0, R);
    bg.addColorStop(0, hue.light); bg.addColorStop(0.45, hue.body); bg.addColorStop(1, hue.dark);
    bodyPath();
    ctx.fillStyle = bg; ctx.fill();
    // refraction glow at the bottom + left highlight + right rim shade
    ctx.save(); bodyPath(); ctx.clip();
    let rg = ctx.createRadialGradient(0.1 * R, 0.75 * R, 0, 0.1 * R, 0.75 * R, 0.9 * R);
    rg.addColorStop(0, 'rgba(230,250,255,0.75)'); rg.addColorStop(1, 'rgba(230,250,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(-R * 1.2, -R, R * 2.4, R * 2.2);
    rg = ctx.createRadialGradient(1.2 * R, -0.2 * R, 0.2 * R, 1.2 * R, -0.2 * R, 0.95 * R);
    rg.addColorStop(0, 'rgba(15,60,140,0.38)'); rg.addColorStop(1, 'rgba(15,60,140,0)');
    ctx.fillStyle = rg; ctx.fillRect(-R * 1.2, -2.5 * R, R * 2.6, R * 3.6);
    if (o.glow) { ctx.fillStyle = `rgba(255,255,220,${0.45 * o.glow})`; ctx.fillRect(-R * 1.3, -2.6 * R, R * 2.6, R * 3.8); }
    ctx.restore();
    bodyPath();
    ctx.strokeStyle = hue.line; ctx.lineWidth = 4.5; ctx.stroke();
    // speculars
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-0.58 * R, -0.95 * R, 0.11 * R, 0.32 * R, 0.45, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(-0.48 * R, -1.42 * R, 0.07 * R, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(0.55 * R, 0.62 * R, 0.2 * R, 0.07 * R, -0.6, 0, TAU); ctx.fill();
    // tiny droplets on the skin
    for (const [dx, dy, r] of [[0.72, -0.6, 0.05], [-0.8, 0.1, 0.04], [0.35, -1.55, 0.035]]) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(dx * R, dy * R, r * R, 0, TAU); ctx.fill();
    }
    ctx.restore();

    // ---- extras on the head
    if (o.extra === 'flower') D.tinyFlower(ctx, curl * -0.42 * R, -1.55 * R, 0.9, '#FF8FB1');
    if (o.extra === 'bow') D.bow(ctx, curl * -0.4 * R, -1.6 * R, 1, '#FF6F91');

    // ---- face
    D.face(ctx, R, o, hue);
    ctx.restore(); // body transform

    // ---- arms (in front)
    for (const side of [-1, 1]) {
      const a = side < 0 ? (o.armL ?? 0.35) : (o.armR ?? 0.35);
      const bend = side < 0 ? (o.bendL ?? 0.35) : (o.bendR ?? 0.35);
      const sx = side * 0.9 * R, sy = -L - R + 0.08 * R;
      const len = 0.95 * R;
      const dx = Math.sin(a) * side, dy = Math.cos(a);
      const hx = sx + dx * len, hy = sy + dy * len;
      // elbow bulge outward
      const mx = (sx + hx) / 2 + side * bend * 0.3 * R * Math.cos(a), my = (sy + hy) / 2 - bend * 0.18 * R * Math.sin(a) + bend * 0.12 * R;
      ctx.lineCap = 'round';
      ctx.strokeStyle = hue.line; ctx.lineWidth = 24;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
      ctx.strokeStyle = hue.body; ctx.lineWidth = 17;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, hx, hy); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(sx, sy - 3); ctx.quadraticCurveTo(mx, my - 4, hx, hy - 3); ctx.stroke();
      // hand (mitten + thumb)
      const ha = Math.atan2(hy - my, hx - mx);
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(ha);
      const hg = ctx.createRadialGradient(-4, -6, 2, 0, 0, 22);
      hg.addColorStop(0, hue.light); hg.addColorStop(1, hue.body);
      ctx.fillStyle = hg; ctx.strokeStyle = hue.line; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(8, 0, 20, 16, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(2, side * -13, 8, 6, side * -0.6, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  };

  D.face = (ctx, R, o, hue) => {
    const t = G.t || 0;
    const eyes = o.eyes || 'open';
    const look = (o.look || 0) * 0.07 * R, lookY = (o.lookY || 0) * 0.06 * R;
    const blink = clamp(o.blink || 0);
    const eY = -0.28 * R, eX = 0.4 * R;
    const ex = (o.eyeScale || 1) * (eyes === 'wide' ? 1.12 : 1);
    // blush
    const bl = o.blush ?? 0.5;
    if (bl > 0) for (const side of [-1, 1]) {
      const g = ctx.createRadialGradient(side * 0.62 * R, 0.12 * R, 0, side * 0.62 * R, 0.12 * R, 0.24 * R);
      g.addColorStop(0, `rgba(255,120,150,${0.55 * bl})`); g.addColorStop(1, 'rgba(255,120,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(side * 0.62 * R, 0.12 * R, 0.24 * R, 0, TAU); ctx.fill();
    }
    for (const side of [-1, 1]) {
      const cx = side * eX, cy = eY;
      if (eyes === 'happy' || eyes === 'closed' || blink > 0.85) {
        ctx.strokeStyle = D.INK; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath();
        if (eyes === 'happy') ctx.arc(cx, cy + 0.08 * R, 0.17 * R, Math.PI * 1.15, Math.PI * 1.85);
        else ctx.arc(cx, cy - 0.02 * R, 0.17 * R, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        if (o.lashes) { ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + side * 0.16 * R, cy - 0.0 * R); ctx.lineTo(cx + side * 0.26 * R, cy - 0.07 * R); ctx.stroke(); }
        continue;
      }
      const rx = 0.25 * R * ex, ry = 0.3 * R * ex * (1 - blink) * (eyes === 'sad' ? 0.9 : 1);
      // white
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, Math.max(2, ry), 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, Math.max(2, ry), 0, 0, TAU); ctx.clip();
      // iris
      const ir = 0.17 * R * (eyes === 'wide' ? 0.85 : 1);
      const ix = cx + look, iy = cy + lookY + 0.03 * R;
      const ig = ctx.createRadialGradient(ix - ir * 0.3, iy - ir * 0.3, 1, ix, iy, ir);
      ig.addColorStop(0, '#6FA8FF'); ig.addColorStop(0.6, '#2F5FCC'); ig.addColorStop(1, '#1A2F78');
      ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(ix, iy, ir, 0, TAU); ctx.fill();
      ctx.fillStyle = '#0B1030'; ctx.beginPath(); ctx.arc(ix, iy, ir * 0.55, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(ix - ir * 0.35, iy - ir * 0.38, ir * 0.3, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(ix + ir * 0.3, iy + ir * 0.32, ir * 0.13, 0, TAU); ctx.fill();
      // upper lid shade
      ctx.fillStyle = 'rgba(40,90,170,0.18)'; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 0.35);
      ctx.restore();
      ctx.strokeStyle = D.INK; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, Math.max(2, ry), 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      if (o.lashes) {
        ctx.lineWidth = 4.5; ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + side * (0.55 + k * 0.28);
          const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * 15 + side * 5, py + Math.sin(a) * 15 - 3); ctx.stroke();
        }
      }
    }
    // brows
    const brows = o.brows || 'neutral';
    ctx.strokeStyle = o.browColor || D.INK; ctx.lineWidth = o.thickBrows ? 10 : 7; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const cx = side * eX, cy = eY - 0.43 * R - (eyes === 'wide' ? 0.06 * R : 0);
      let inner = 0, outer = 0;
      if (brows === 'worried' || brows === 'sad') { inner = -0.1 * R; outer = 0.04 * R; }
      if (brows === 'up') { inner = -0.07 * R; outer = -0.07 * R; }
      if (brows === 'angry') { inner = 0.09 * R; outer = -0.05 * R; }
      if (brows === 'sure') { inner = 0.03 * R; outer = -0.03 * R; }
      ctx.beginPath();
      ctx.moveTo(cx - side * 0.14 * R, cy + inner);
      ctx.quadraticCurveTo(cx, cy - 0.05 * R + (inner + outer) / 2, cx + side * 0.16 * R, cy + outer);
      ctx.stroke();
    }
    // tear / sweat
    if (o.tear > 0) {
      ctx.fillStyle = `rgba(200,240,255,${0.9 * o.tear})`; ctx.strokeStyle = `rgba(40,110,190,${o.tear})`; ctx.lineWidth = 2.5;
      const ty = eY + 0.3 * R + ((t * 0.6) % 1) * 0.35 * R;
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 0.48 * R, ty, 0.05 * R, 0.08 * R, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    }
    if (o.sweat) {
      ctx.fillStyle = 'rgba(220,245,255,0.95)'; ctx.strokeStyle = '#2A78BC'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0.82 * R, -0.75 * R, 0.07 * R, 0.11 * R, 0.2, 0, TAU); ctx.fill(); ctx.stroke();
    }
    // mustache (baba)
    if (o.extra === 'mustache') {
      ctx.fillStyle = '#1F4E86';
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 0.13 * R, 0.14 * R, 0.15 * R, 0.06 * R, side * -0.25, 0, TAU); ctx.fill(); }
    }
    // mouth
    const open = clamp(o.mouth || 0), smile = o.smile ?? 0.8, rnd = clamp(o.round || 0);
    const my = 0.24 * R;
    if (open < 0.08) {
      ctx.strokeStyle = D.INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath();
      const w = 0.2 * R;
      ctx.moveTo(-w, my - smile * 0.03 * R);
      ctx.quadraticCurveTo(0, my + smile * 0.16 * R, w, my - smile * 0.03 * R);
      ctx.stroke();
    } else {
      const w = lerp(0.24, 0.12, rnd) * R * (0.85 + 0.15 * open);
      const h = (0.08 + 0.22 * open) * R;
      ctx.save();
      ctx.beginPath();
      if (rnd > 0.5) {
        ctx.ellipse(0, my + h * 0.35, Math.max(w * 1.15, 0.13 * R), h * 0.6 + 0.03 * R, 0, 0, Math.PI * 2);
      } else if (smile >= 0) {
        ctx.moveTo(-w, my - 0.02 * R);
        ctx.quadraticCurveTo(0, my - 0.02 * R - 0.04 * R * smile * (1 - rnd), w, my - 0.02 * R);
        ctx.bezierCurveTo(w, my + h * 0.9, -w, my + h * 0.9, -w, my - 0.02 * R);
      } else {
        ctx.ellipse(0, my + h * 0.3, w * 0.8, h * 0.5, 0, 0, TAU);
      }
      ctx.closePath();
      ctx.fillStyle = '#5A1A2E'; ctx.fill();
      ctx.strokeStyle = D.INK; ctx.lineWidth = 4; ctx.stroke();
      ctx.clip();
      ctx.fillStyle = '#FF8A9A'; ctx.beginPath(); ctx.ellipse(0, my + h * 0.75, w * 0.7, h * 0.45, 0, 0, TAU); ctx.fill();
      if (smile >= 0 && rnd < 0.5) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-w * 0.7, my - 0.05 * R, w * 1.4, 0.06 * R); }
      ctx.restore();
    }
  };

  D.tinyFlower = (ctx, x, y, s, col) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      ctx.fillStyle = col; ctx.strokeStyle = '#C2185B'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 14, Math.sin(a) * 14, 11, 8, a, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#FFD54F'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
    ctx.restore();
  };
  D.bow = (ctx, x, y, s, col) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = col; ctx.strokeStyle = '#B0284F'; ctx.lineWidth = 3;
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(side * 30, -16); ctx.lineTo(side * 30, 16); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  // ================================================================= FLOWERS
  // o: { x, y (ground), s, h (stem), petals, petal, petalDark, center, n, wilt 0..1, bloom 0..1, eyes, mouth, smile, brows,
  //      look, blink, armL, armR (leaf arms: 0 = down, 1 = out, 'hips'), sway }
  D.flower = (ctx, o) => {
    const t = G.t || 0;
    const s = o.s || 1, wilt = clamp(o.wilt || 0), h = (o.h || 300);
    const sway = (o.sway ?? 1) * Math.sin(t * 1.6 + (o.x || 0) * 0.01) * 0.03 * (1 - wilt);
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(s, s);
    // shadow
    ctx.fillStyle = 'rgba(20,50,20,0.18)'; ctx.beginPath(); ctx.ellipse(0, 4, 70, 14, 0, 0, TAU); ctx.fill();
    // stem: a curve that droops when wilted
    const droop = wilt * 1.15; // head bends forward/down
    const topX = Math.sin(droop) * h * 0.45 + sway * h, topY = -h * (1 - 0.38 * wilt);
    const mid = [sway * h * 0.4 + wilt * 30, -h * 0.55];
    const stemCol = mixHex('#4CAF50', '#9E8F4A', wilt);
    ctx.lineCap = 'round';
    ctx.strokeStyle = mixHex('#2E7D32', '#6B5E2E', wilt); ctx.lineWidth = 22;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(mid[0], mid[1], topX, topY); ctx.stroke();
    ctx.strokeStyle = stemCol; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(mid[0], mid[1], topX, topY); ctx.stroke();
    // leaf arms
    const leafAt = (side, ang) => {
      const lx = mid[0] * 0.7, ly = -h * 0.42;
      ctx.save(); ctx.translate(lx, ly);
      ctx.rotate(side * (Math.PI / 2 - ang) + (side > 0 ? 0 : Math.PI));
      if (side < 0) ctx.scale(1, -1);
      const lg = ctx.createLinearGradient(0, 0, 110, 0);
      lg.addColorStop(0, mixHex('#43A047', '#8D7B3A', wilt)); lg.addColorStop(1, mixHex('#81C784', '#C2A85A', wilt));
      ctx.fillStyle = lg; ctx.strokeStyle = mixHex('#2E7D32', '#6B5E2E', wilt); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(50, -40, 110, 0); ctx.quadraticCurveTo(50, 32, 0, 0); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(96, 0); ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    };
    const aL = o.armL === 'hips' ? 2.4 : (o.armL ?? 0.5) - wilt * 0.6, aR = o.armR === 'hips' ? 2.4 : (o.armR ?? 0.5) - wilt * 0.6;
    leafAt(-1, aL); leafAt(1, aR);
    // head
    ctx.save(); ctx.translate(topX, topY); ctx.rotate(droop * 0.9 + sway);
    const n = o.n || 10, bloom = o.bloom ?? 1;
    const pr = (o.petalLen || 78) * (0.6 + 0.4 * bloom) * (1 - 0.15 * wilt);
    const pw = (o.petalW || 34) * (1 - 0.2 * wilt);
    const petal = mixHex(o.petal || '#FF7FA8', '#B59A7A', wilt * 0.8), dark = mixHex(o.petalDark || '#E0507E', '#8A7356', wilt * 0.8);
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + layer * (Math.PI / n);
        const dr = layer ? 0.85 : 1;
        const sag = wilt * 0.6 * Math.max(0, Math.sin(a)); // lower petals hang
        ctx.save(); ctx.rotate(a + sag * Math.cos(a) * 0.5);
        const g = ctx.createLinearGradient(0, 0, pr * dr + 40, 0);
        g.addColorStop(0, dark); g.addColorStop(1, layer ? petal : mixHex(petal, '#FFFFFF', 0.25));
        ctx.fillStyle = g; ctx.strokeStyle = mixHex(dark, '#000000', 0.25); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(20, 0);
        ctx.quadraticCurveTo(20 + pr * dr * 0.5, -pw, 20 + pr * dr, 0);
        ctx.quadraticCurveTo(20 + pr * dr * 0.5, pw, 20, 0);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    // centre face
    const cr = o.centerR || 64;
    const cg = ctx.createRadialGradient(-cr * 0.3, -cr * 0.3, 4, 0, 0, cr);
    const cc = mixHex(o.center || '#FFC94D', '#C9A15B', wilt * 0.7);
    cg.addColorStop(0, mixHex(cc, '#FFFFFF', 0.35)); cg.addColorStop(1, mixHex(cc, '#B06A00', 0.35));
    ctx.fillStyle = cg; ctx.strokeStyle = mixHex(cc, '#5A3000', 0.5); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, cr, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.rotate(-(droop * 0.9 + sway) * 0.5); // keep the face a bit upright
    flowerFace(ctx, cr, o, wilt);
    ctx.restore();
    ctx.restore();
  };
  function flowerFace(ctx, cr, o, wilt) {
    const eyes = o.eyes || (wilt > 0.5 ? 'sad' : 'open');
    const blink = o.blink || 0;
    const eY = -cr * 0.18, eX = cr * 0.36;
    for (const side of [-1, 1]) {
      const cx = side * eX;
      if (eyes === 'happy' || eyes === 'closed' || blink > 0.85) {
        ctx.strokeStyle = '#3B2200'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath();
        if (eyes === 'happy') ctx.arc(cx, eY + cr * 0.08, cr * 0.15, Math.PI * 1.15, Math.PI * 1.85);
        else ctx.arc(cx, eY, cr * 0.14, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke(); continue;
      }
      const rx = cr * 0.17, ry = cr * 0.21 * (1 - blink) * (eyes === 'sad' ? 0.8 : 1);
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(cx, eY, rx, Math.max(2, ry), 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#2B1A0A'; ctx.beginPath(); ctx.arc(cx + (o.look || 0) * cr * 0.05, eY + cr * 0.03 + (eyes === 'sad' ? cr * 0.04 : 0), cr * 0.1, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(cx + (o.look || 0) * cr * 0.05 - cr * 0.04, eY - cr * 0.02, cr * 0.035, 0, TAU); ctx.fill();
    }
    const brows = o.brows || (eyes === 'sad' ? 'worried' : 'neutral');
    ctx.strokeStyle = '#3B2200'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const cx = side * eX, cy = eY - cr * 0.33;
      let inner = 0, outer = 0;
      if (brows === 'worried') { inner = -cr * 0.08; outer = cr * 0.04; }
      if (brows === 'angry') { inner = cr * 0.09; outer = -cr * 0.06; }
      if (brows === 'up') { inner = -cr * 0.05; outer = -cr * 0.05; }
      ctx.beginPath(); ctx.moveTo(cx - side * cr * 0.12, cy + inner); ctx.lineTo(cx + side * cr * 0.14, cy + outer); ctx.stroke();
    }
    // cheeks
    ctx.fillStyle = 'rgba(255,110,110,0.35)';
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * cr * 0.58, cr * 0.12, cr * 0.13, cr * 0.08, 0, 0, TAU); ctx.fill(); }
    const open = clamp(o.mouth || 0), smile = o.smile ?? (wilt > 0.5 ? -0.6 : 0.6);
    const my = cr * 0.3;
    if (open < 0.08) {
      ctx.strokeStyle = '#3B2200'; ctx.lineWidth = 5; ctx.beginPath();
      ctx.moveTo(-cr * 0.18, my); ctx.quadraticCurveTo(0, my + smile * cr * 0.18, cr * 0.18, my); ctx.stroke();
    } else {
      const w = cr * 0.2, h = cr * (0.08 + 0.22 * open);
      ctx.fillStyle = '#5A1A1A'; ctx.beginPath();
      if (smile >= 0) { ctx.moveTo(-w, my - cr * 0.03); ctx.lineTo(w, my - cr * 0.03); ctx.bezierCurveTo(w, my + h, -w, my + h, -w, my - cr * 0.03); }
      else ctx.ellipse(0, my + h * 0.3, w * 0.8, h * 0.55, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#3B2200'; ctx.lineWidth = 3.5; ctx.stroke();
    }
  }

  // ================================================================= SCENERY
  D.sky = (ctx, top, bottom, y0 = 0, y1 = G.H) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(-G.W, y0 - G.H, G.W * 3, (y1 - y0) + G.H * 2);
  };
  D.sun = (ctx, x, y, r, t, { heat = 0, face = false } = {}) => {
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * (3 + heat));
    g.addColorStop(0, `rgba(255,236,150,${0.8 + 0.2 * heat})`); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * (3 + heat), 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.15);
    ctx.fillStyle = heat > 0.3 ? '#FFB74D' : '#FFE082';
    for (let i = 0; i < 12; i++) {
      ctx.rotate(TAU / 12);
      ctx.beginPath(); ctx.moveTo(r * 1.1, -r * 0.14); ctx.lineTo(r * (1.55 + 0.1 * Math.sin(t * 4 + i)), 0); ctx.lineTo(r * 1.1, r * 0.14); ctx.fill();
    }
    ctx.restore();
    const sg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r);
    sg.addColorStop(0, '#FFF8D6'); sg.addColorStop(1, heat > 0.3 ? '#FFA726' : '#FFD54F');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (face) {
      ctx.fillStyle = '#7A4A00';
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(x + side * r * 0.32, y - r * 0.12, r * 0.08, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = '#7A4A00'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y + r * 0.1, r * 0.3, 0.2, Math.PI - 0.2); ctx.stroke();
    }
  };
  // puffy cloud (o: { shade, alpha, face, eyes, mouth, blow })
  D.cloud = (ctx, x, y, w, o = {}) => {
    const h = w * 0.42;
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = o.alpha ?? 1;
    const blobs = [[-0.32, 0.08, 0.26], [-0.1, -0.12, 0.33], [0.18, -0.06, 0.3], [0.36, 0.1, 0.22], [0.02, 0.14, 0.3]];
    const shade = o.shade || '#D7E7F5';
    ctx.fillStyle = shade;
    for (const [bx, by, br] of blobs) { ctx.beginPath(); ctx.arc(bx * w, by * w + 10, br * w, 0, TAU); ctx.fill(); }
    ctx.fillStyle = o.color || '#FFFFFF';
    for (const [bx, by, br] of blobs) { ctx.beginPath(); ctx.arc(bx * w, by * w, br * w * 0.96, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(-0.14 * w, -0.2 * w, 0.12 * w, 0, TAU); ctx.fill();
    if (o.flat !== false) { ctx.fillStyle = shade; ctx.fillRect(-0.55 * w, 0.2 * w, 1.1 * w, h * 0.02); }
    if (o.face) {
      const fy = -0.02 * w;
      for (const side of [-1, 1]) {
        const ex = side * 0.12 * w;
        if (o.eyes === 'happy') { ctx.strokeStyle = '#4A5A7A'; ctx.lineWidth = w * 0.014; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(ex, fy + 0.02 * w, 0.035 * w, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
        else {
          ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#4A5A7A'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(ex, fy, 0.045 * w, 0.055 * w, 0, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#26324A'; ctx.beginPath(); ctx.arc(ex + (o.look || 0) * 0.015 * w, fy + 0.01 * w, 0.025 * w, 0, TAU); ctx.fill();
        }
        if (o.brows === 'angry') { ctx.strokeStyle = '#4A5A7A'; ctx.lineWidth = w * 0.014; ctx.beginPath(); ctx.moveTo(ex - side * 0.05 * w, fy - 0.09 * w); ctx.lineTo(ex + side * 0.04 * w, fy - 0.07 * w + (side > 0 ? -0.02 : -0.02) * w); ctx.stroke(); }
      }
      ctx.fillStyle = 'rgba(255,150,170,0.45)';
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 0.2 * w, fy + 0.06 * w, 0.04 * w, 0.025 * w, 0, 0, TAU); ctx.fill(); }
      const blow = o.blow || 0;
      if (blow > 0.05) {
        ctx.fillStyle = '#4A5A7A'; ctx.beginPath(); ctx.ellipse(0, fy + 0.1 * w, 0.03 * w * (1 + blow * 0.3), 0.035 * w * (1 + blow * 0.4), 0, 0, TAU); ctx.fill();
      } else if (o.mouth > 0.08) {
        ctx.fillStyle = '#5A2A3A'; ctx.beginPath(); ctx.ellipse(0, fy + 0.1 * w, 0.05 * w, 0.02 * w + 0.03 * w * o.mouth, 0, 0, TAU); ctx.fill();
      } else {
        ctx.strokeStyle = '#4A5A7A'; ctx.lineWidth = w * 0.012; ctx.beginPath(); ctx.arc(0, fy + 0.07 * w, 0.04 * w, 0.3, Math.PI - 0.3); ctx.stroke();
      }
    }
    ctx.restore();
  };
  // wind streaks moving to dir (+1 right)
  D.wind = (ctx, t, { y0 = 0, y1 = G.H, n = 10, dir = 1, strength = 1, seed = 1, color = 'rgba(255,255,255,0.75)' } = {}) => {
    if (strength <= 0.01) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = color;
    for (let i = 0; i < n; i++) {
      const sp = 900 + U.hash(i, seed) * 700;
      const len = 160 + U.hash(i, seed + 1) * 260;
      const y = lerp(y0, y1, U.hash(i, seed + 2));
      const x = ((t * sp * strength + U.hash(i, seed + 3) * 3000) % (G.W + 1200)) - 600;
      const X = dir > 0 ? x : G.W - x;
      ctx.globalAlpha = clamp(strength) * (0.5 + 0.5 * U.hash(i, 9));
      ctx.lineWidth = 6 + U.hash(i, seed + 4) * 6;
      ctx.beginPath();
      ctx.moveTo(X, y);
      ctx.bezierCurveTo(X - dir * len * 0.3, y - 18, X - dir * len * 0.6, y + 18, X - dir * len, y);
      // a little curl at the head
      ctx.stroke();
      ctx.beginPath(); ctx.arc(X + dir * 14, y - 14, 14, Math.PI * 0.5, Math.PI * (dir > 0 ? 2.2 : -1.2), dir < 0); ctx.stroke();
    }
    ctx.restore();
  };
  D.hills = (ctx, y, cols = ['#8BD17C', '#5DB866', '#3F9B52'], t = 0) => {
    const W = G.W;
    cols.forEach((c, i) => {
      const yy = y + i * 70;
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(-200, G.H + 200);
      for (let x = -200; x <= W + 200; x += 40) ctx.lineTo(x, yy - 60 * Math.sin(x / (380 - i * 60) + i * 1.7) - 30);
      ctx.lineTo(W + 200, G.H + 200); ctx.closePath(); ctx.fill();
    });
  };
  D.grass = (ctx, y, { color = '#4CAF50', light = '#7BD36B', seed = 3, t = 0 } = {}) => {
    const g = ctx.createLinearGradient(0, y, 0, G.H);
    g.addColorStop(0, light); g.addColorStop(1, color);
    ctx.fillStyle = g; ctx.fillRect(-200, y, G.W + 400, G.H - y + 200);
    ctx.strokeStyle = 'rgba(40,120,40,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      const x = U.hash(i, seed) * G.W, yy = y + 10 + U.hash(i, seed + 1) * (G.H - y);
      const sw = Math.sin(t * 2 + i) * 4;
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x - 6 + sw, yy - 26); ctx.moveTo(x, yy); ctx.lineTo(x + 8 + sw, yy - 22); ctx.stroke();
    }
  };
  D.tree = (ctx, x, y, s, { t = 0, seed = 1, nest = false } = {}) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const tg = ctx.createLinearGradient(-40, 0, 40, 0);
    tg.addColorStop(0, '#8D5A3B'); tg.addColorStop(1, '#5D3A24');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.moveTo(-45, 0); ctx.quadraticCurveTo(-30, -200, -22, -380); ctx.lineTo(22, -380); ctx.quadraticCurveTo(30, -200, 45, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5D3A24'; ctx.lineWidth = 24; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(10, -300); ctx.quadraticCurveTo(110, -340, 190, -330); ctx.stroke();
    const sway = Math.sin(t * 1.2 + seed) * 6;
    const blobs = [[-150, -440, 120], [0, -520, 150], [150, -450, 120], [-70, -380, 110], [90, -370, 110], [230, -360, 80]];
    ctx.fillStyle = '#2E7D32'; for (const [bx, by, r] of blobs) { ctx.beginPath(); ctx.arc(bx + sway, by + 14, r, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#43A047'; for (const [bx, by, r] of blobs) { ctx.beginPath(); ctx.arc(bx + sway, by, r * 0.95, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#66BB6A'; for (const [bx, by, r] of blobs) { ctx.beginPath(); ctx.arc(bx + sway - r * 0.25, by - r * 0.3, r * 0.45, 0, TAU); ctx.fill(); }
    ctx.restore();
  };
  // a nest on a branch with a bird and chicks; returns nothing
  D.nest = (ctx, x, y, s, t, { chicks = 2, mom = true, alarm = 0 } = {}) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    for (let i = 0; i < chicks; i++) {
      const cx = -26 + i * 52 / Math.max(1, chicks - 1), bob = Math.sin(t * 9 + i * 2) * 4;
      ctx.fillStyle = '#FFE36E'; ctx.strokeStyle = '#C79A00'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, -30 + bob, 22, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1B1B1B'; ctx.beginPath(); ctx.arc(cx - 7, -36 + bob, 3.5, 0, TAU); ctx.arc(cx + 7, -36 + bob, 3.5, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FF9800'; ctx.beginPath(); ctx.moveTo(cx - 7, -28 + bob); ctx.lineTo(cx + 7, -28 + bob); ctx.lineTo(cx, -18 + bob - 4 * Math.abs(Math.sin(t * 9 + i))); ctx.closePath(); ctx.fill();
    }
    // nest bowl
    const ng = ctx.createLinearGradient(0, -20, 0, 30);
    ng.addColorStop(0, '#A1764E'); ng.addColorStop(1, '#6D4C33');
    ctx.fillStyle = ng; ctx.beginPath(); ctx.ellipse(0, 0, 80, 34, 0, 0, Math.PI); ctx.lineTo(-80, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, -4, 82, 16, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(70,45,25,0.8)'; ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(-78 + i * 18, -6 + (i % 2) * 6); ctx.quadraticCurveTo(-60 + i * 18, 18, -40 + i * 18, -2); ctx.stroke(); }
    ctx.restore();
    if (mom) D.bird(ctx, x + 120 * s, y - 40 * s, 0.9 * s, t, { facing: -1, sing: alarm, flap: alarm });
  };
  D.bird = (ctx, x, y, s, t, { facing = 1, color = '#4FC3F7', flap = 0, sing = 0 } = {}) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * facing, s);
    const wing = Math.sin(t * 22) * flap;
    ctx.fillStyle = color; ctx.strokeStyle = '#0277BD'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 42, 32, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFF3E0'; ctx.beginPath(); ctx.ellipse(10, 10, 24, 18, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = mixHex(color, '#01579B', 0.3);
    ctx.save(); ctx.translate(-8, -4); ctx.rotate(-0.4 - wing * 0.9);
    ctx.beginPath(); ctx.ellipse(-14, 0, 30, 15, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(-38, -4); ctx.lineTo(-66, -16); ctx.lineTo(-62, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(20, -12, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(23, -12, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#FFA000';
    const op = 4 + sing * 8 * Math.abs(Math.sin(t * 14));
    ctx.beginPath(); ctx.moveTo(38, -10); ctx.lineTo(58, -6 - op * 0.3); ctx.lineTo(40, -4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(38, -2); ctx.lineTo(56, 0 + op * 0.5); ctx.lineTo(38, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  };
  // sparkles around a point
  D.sparkles = (ctx, x, y, r, t, t0, { n = 10, seed = 1, color = '#FFF59D', life = 1.4 } = {}) => {
    const a = t - t0; if (a < 0 || a > life) return;
    for (let i = 0; i < n; i++) {
      const ang = U.hash(i, seed) * TAU, d = r * (0.4 + 0.8 * ease.outCubic(clamp(a / life))) * (0.6 + 0.6 * U.hash(i, seed + 1));
      const sz = (10 + 12 * U.hash(i, seed + 2)) * (1 - a / life);
      G.star(ctx, x + Math.cos(ang) * d, y + Math.sin(ang) * d, sz, { fill: color, rot: a * 3 + i });
    }
  };
  // a water droplet (projectile)
  D.droplet = (ctx, x, y, r, { rot = 0, alpha = 1 } = {}) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.2, 1, 0, 0, r * 1.2);
    g.addColorStop(0, '#E8F8FF'); g.addColorStop(1, '#3DA2F0');
    ctx.fillStyle = g; ctx.strokeStyle = '#1F6FB8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -r * 1.9); ctx.bezierCurveTo(r * 0.5, -r * 1.1, r, -r * 0.5, r, 0); ctx.arc(0, 0, r, 0, Math.PI); ctx.bezierCurveTo(-r, -r * 0.5, -r * 0.5, -r * 1.1, 0, -r * 1.9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.35, r * 0.18, r * 0.3, 0.4, 0, TAU); ctx.fill();
    ctx.restore();
  };
  D.splash = (ctx, x, y, t, t0, { s = 1, seed = 1 } = {}) => {
    const a = t - t0; if (a < 0 || a > 0.7) return;
    const u = a / 0.7;
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI / 2 + (i - 3) * 0.38, sp = 260 * s * (0.7 + 0.5 * U.hash(i, seed));
      const px = x + Math.cos(ang) * sp * a, py = y + Math.sin(ang) * sp * a + 700 * a * a;
      D.droplet(ctx, px, py, 9 * s * (1 - u * 0.6), { alpha: 1 - u });
    }
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - u)})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(x, y, 30 + 140 * u * s, (10 + 26 * u) * s, 0, 0, TAU); ctx.stroke();
  };
  D.heart = (ctx, x, y, s, col = '#FF6B8B', alpha = 1) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = alpha;
    ctx.fillStyle = col; ctx.strokeStyle = '#C2185B'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 18); ctx.bezierCurveTo(-36, -6, -22, -36, 0, -18); ctx.bezierCurveTo(22, -36, 36, -6, 0, 18); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  // ================================================================= TEXT: bubbles, title, value card
  const SPEAKER = {};
  D.speakers = (map) => Object.assign(SPEAKER, map);
  function wrap(ctx, text, maxW, size, fam, weight) {
    const words = text.split(' '), lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (G.measure(ctx, test, size, fam, weight) > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  D.wrap = wrap;
  // the active line as a speech bubble; anchor(who) → [x, y] of the speaker's head (in screen space) or null
  D.bubbles = (ctx, t, lines, anchor, { y = null, size = 58 } = {}) => {
    const SAFE = G.SAFE;
    for (const ln of lines) {
      if (t < ln.t || t > ln.end) continue;
      const a = t - ln.t, b = ln.end - t;
      const k = Math.min(ease.outBack(clamp(a / 0.28), 2.2), clamp(b / 0.2));
      if (k <= 0.001) continue;
      const sp = SPEAKER[ln.who] || { name: ln.who, color: '#2F8FE0' };
      const fam = 'Inter', weight = 700;
      const maxW = SAFE.w - 120;
      const rows = wrap(ctx, ln.text, maxW, size, fam, weight);
      const lh = size * 1.22;
      const tw = Math.max(...rows.map((r) => G.measure(ctx, r, size, fam, weight)));
      const bw = tw + 90, bh = rows.length * lh + 70;
      const head = anchor ? anchor(ln.who, t) : null;
      const cx = clamp(head ? head[0] : SAFE.x + SAFE.w / 2, SAFE.x + bw / 2 + 4, SAFE.x + SAFE.w - bw / 2 - 4);
      const by = y !== null ? y : SAFE.y + 40;
      ctx.save();
      const ox = head ? clamp(head[0], cx - bw / 2 + 60, cx + bw / 2 - 60) : cx;
      ctx.translate(ox, by + bh); ctx.scale(k, k); ctx.translate(-ox, -(by + bh));
      // shadow + bubble
      ctx.fillStyle = 'rgba(10,40,80,0.18)';
      roundRect(ctx, cx - bw / 2 + 6, by + 10, bw, bh, 44); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = sp.color; ctx.lineWidth = 7;
      ctx.beginPath();
      roundRectPath(ctx, cx - bw / 2, by, bw, bh, 44);
      ctx.fill();
      // tail toward the speaker
      if (head) {
        const tx0 = clamp(head[0], cx - bw / 2 + 70, cx + bw / 2 - 70);
        const tipY = Math.min(head[1] - 10, by + bh + 160), tipX = lerp(tx0, head[0], 0.75);
        ctx.beginPath(); ctx.moveTo(tx0 - 34, by + bh - 4); ctx.lineTo(tipX, tipY); ctx.lineTo(tx0 + 34, by + bh - 4); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(tx0 - 30, by + bh - 12, 60, 14);
      }
      ctx.beginPath(); roundRectPath(ctx, cx - bw / 2, by, bw, bh, 44); ctx.stroke();
      ctx.fillStyle = '#FFFFFF'; if (head) { const tx0 = clamp(head[0], cx - bw / 2 + 70, cx + bw / 2 - 70); ctx.fillRect(tx0 - 30, by + bh - 9, 60, 12); }
      // name tag
      const nw = G.measure(ctx, sp.name, 40, 'Caveat', 700) + 44;
      ctx.fillStyle = sp.color; roundRect(ctx, cx - bw / 2 + 30, by - 30, nw, 56, 28); ctx.fill();
      G.text(ctx, sp.name, cx - bw / 2 + 30 + nw / 2, by + 10, { size: 42, fam: 'Caveat', color: '#FFFFFF', align: 'center', boil: 0 });
      rows.forEach((r, i) => G.text(ctx, r, cx, by + 52 + size * 0.82 + i * lh, { size, fam, weight, color: '#16324F', align: 'center', boil: 0 }));
      ctx.restore();
    }
  };
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); roundRectPath(ctx, x, y, w, h, r); }
  D.roundRect = roundRect;

  const trUp = (s) => s.toLocaleUpperCase('tr-TR');
  // series title card: { ep: 'BÖLÜM 1', value: 'ADALET', sub: 'Herkesin Hakkı Var', color, icon(ctx, x, y, s) }
  D.titleCard = (ctx, t, t0, t1, info) => {
    const a = t - t0, b = t1 - t;
    if (a < 0 || b < 0) return;
    const k = Math.min(clamp(b / 0.35), 1);
    const SAFE = G.SAFE, cx = SAFE.x + SAFE.w / 2;
    ctx.save(); ctx.globalAlpha = k;
    // logo
    const y0 = SAFE.y + 70;
    const p1 = ease.outBack(clamp(a / 0.45), 2);
    ctx.save(); ctx.translate(cx, y0 + 60); ctx.scale(p1, p1); ctx.rotate(-0.04);
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; roundRect(ctx, -440, -95, 880, 270, 60); ctx.fill();
    ctx.strokeStyle = '#2A86D6'; ctx.lineWidth = 8; roundRect(ctx, -440, -95, 880, 270, 60); ctx.stroke();
    G.text(ctx, 'Damla ile', 0, -15, { size: 74, fam: 'Caveat', color: '#2A86D6', align: 'center', boil: 0 });
    G.text(ctx, trUp('Değerlerimizi'), 0, 70, { size: 62, fam: 'Bungee', weight: 400, color: '#1F6FB8', align: 'center', boil: 0 });
    G.text(ctx, trUp('Öğreniyoruz'), 0, 140, { size: 62, fam: 'Bungee', weight: 400, color: '#F08A24', align: 'center', boil: 0 });
    ctx.restore();
    // episode badge + value
    const p2 = ease.outBack(clamp((a - 0.6) / 0.45), 2.4);
    if (p2 > 0) {
      ctx.save(); ctx.translate(cx, y0 + 420); ctx.scale(p2, p2);
      ctx.fillStyle = info.color; roundRect(ctx, -330, -110, 660, 250, 50); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; roundRect(ctx, -330, -110, 660, 250, 50); ctx.stroke();
      G.text(ctx, info.ep, 0, -45, { size: 44, fam: 'Inter', weight: 800, color: 'rgba(255,255,255,0.9)', align: 'center', boil: 0 });
      const vs = Math.min(92, 92 * 600 / Math.max(1, G.measure(ctx, trUp(info.value), 92, 'Bungee', 400)));
      G.text(ctx, trUp(info.value), 0, 45 - (92 - vs) * 0.3, { size: vs, fam: 'Bungee', weight: 400, color: '#FFFFFF', align: 'center', boil: 0 });
      G.text(ctx, info.sub, 0, 112, { size: 48, fam: 'Caveat', color: '#FFFDE7', align: 'center', boil: 0 });
      if (info.icon) info.icon(ctx, -265, -105, 1);
      ctx.restore();
    }
    ctx.restore();
  };
  // the closing value card (the lesson) + a question for the child
  D.valueCard = (ctx, t, t0, info) => {
    const a = t - t0; if (a < 0) return;
    const SAFE = G.SAFE, cx = SAFE.x + SAFE.w / 2;
    ctx.save();
    ctx.fillStyle = `rgba(255,252,240,${0.0 + 0.55 * clamp(a / 0.5)})`; ctx.fillRect(0, 0, G.W, G.H);
    const p = ease.outBack(clamp(a / 0.5), 1.8);
    const cy = SAFE.y + 360;
    ctx.translate(cx, cy); ctx.scale(p, p);
    // parchment sign
    ctx.fillStyle = 'rgba(80,50,20,0.25)'; roundRect(ctx, -400 + 10, -250 + 14, 800, 520, 50); ctx.fill();
    const g = ctx.createLinearGradient(0, -250, 0, 270);
    g.addColorStop(0, '#FFF8E1'); g.addColorStop(1, '#FFE0A3');
    ctx.fillStyle = g; roundRect(ctx, -400, -250, 800, 520, 50); ctx.fill();
    ctx.strokeStyle = info.color; ctx.lineWidth = 10; roundRect(ctx, -400, -250, 800, 520, 50); ctx.stroke();
    if (info.icon) info.icon(ctx, 0, -160, 1.25);
    const rows = wrap(ctx, info.text, 680, 74, 'Inter', 800);
    rows.forEach((r, i) => G.text(ctx, r, 0, -20 + i * 90 - (rows.length - 3) * 30, { size: 74, fam: 'Inter', weight: 800, color: '#5A3A12', align: 'center', boil: 0 }));
    ctx.restore();
    // the question
    const q = clamp((a - 1.6) / 0.5);
    if (q > 0 && info.question) {
      const qy = SAFE.y + 820;
      ctx.save(); ctx.globalAlpha = q; ctx.translate(cx, qy); const qs = ease.outBack(q, 2); ctx.scale(qs, qs);
      const qrows = wrap(ctx, info.question, 760, 52, 'Inter', 700);
      const h = qrows.length * 64 + 60;
      ctx.fillStyle = info.color; roundRect(ctx, -420, -50, 840, h, 40); ctx.fill();
      qrows.forEach((r, i) => G.text(ctx, r, 0, 12 + i * 64 + 8, { size: 52, fam: 'Inter', weight: 700, color: '#FFFFFF', align: 'center', boil: 0 }));
      ctx.restore();
    }
  };
  // icons for the three values
  D.iconScale = (ctx, x, y, s) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.strokeStyle = '#8D5A00'; ctx.fillStyle = '#FFC107'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(0, 50); ctx.moveTo(-60, -30); ctx.lineTo(60, -30); ctx.moveTo(-30, 52); ctx.lineTo(30, 52); ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 60, -30); ctx.lineTo(side * 60 - 26, 14); ctx.moveTo(side * 60, -30); ctx.lineTo(side * 60 + 26, 14); ctx.stroke();
      ctx.beginPath(); ctx.arc(side * 60, 14, 28, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, -54, 9, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  };
  D.iconBird = (ctx, x, y, s) => D.bird(ctx, x, y, s * 0.9, G.t || 0, { facing: 1, flap: 0.6, color: '#4FC3F7' });
  D.iconHome = (ctx, x, y, s) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#E53935'; ctx.strokeStyle = '#8E1A16'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-70, -5); ctx.lineTo(0, -62); ctx.lineTo(70, -5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFF3E0'; ctx.fillRect(-50, -8, 100, 64); ctx.strokeRect(-50, -8, 100, 64);
    D.heart(ctx, 0, 22, 0.9, '#FF5C7A');
    ctx.restore();
  };

  // colour mixing for wilting etc.
  function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mixHex(a, b, k) {
    k = clamp(k); const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('');
  }
  D.mix = mixHex;

  globalThis.D = D;
})();
