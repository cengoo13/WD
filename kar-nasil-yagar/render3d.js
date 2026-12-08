// Renders the 3D film in headless Chromium (WebGL via SwiftShader).
//   node render3d.js stills 4 12.5 30      -> out/stills/3d-<t>.png
//   node render3d.js sheet                 -> out/sheet3d.png (24 frames across the film)
//   node render3d.js video [workers]       -> out/video3d.mp4 (silent), then
//   node render3d.js mux                   -> out/kar-nasil-yagar.mp4 (H.264 + AAC)
const http = require('http'), fs = require('fs'), path = require('path'), { spawn, spawnSync } = require('child_process');
const { chromium } = require('playwright');
const S = require('./score');
const ROOT = __dirname, OUT = path.join(ROOT, 'out');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav' };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}
async function page(browser, port) {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', (e) => console.error('[page error]', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.error('[console]', m.text()); });
  await p.goto(`http://127.0.0.1:${port}/film3d.html`);
  await p.waitForFunction(() => window.READY === true, null, { timeout: 120000 });
  return p;
}
const launch = () => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function frame(p, t, type = 'jpeg') {
  const url = await p.evaluate(([t, type]) => { window.renderAt(t); return document.querySelector('canvas').toDataURL(type === 'png' ? 'image/png' : 'image/jpeg', 0.94); }, [t, type]);
  return Buffer.from(url.split(',')[1], 'base64');
}

(async () => {
  const [mode, ...args] = process.argv.slice(2);
  fs.mkdirSync(path.join(OUT, 'stills'), { recursive: true });
  if (mode === 'mux') {
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(OUT, 'video3d.mp4'), '-i', path.join(OUT, 'music.wav'), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', path.join(OUT, 'kar-nasil-yagar.mp4')], { stdio: 'inherit' });
    process.exit(r.status);
  }
  const srv = await serve(); const port = srv.address().port;
  if (mode === 'stills' || mode === 'sheet') {
    const times = mode === 'sheet' ? Array.from({ length: 24 }, (_, i) => +(0.5 + (i * (S.DURATION - 1)) / 23).toFixed(2)) : args.map(Number);
    const b = await launch(); const p = await page(b, port);
    const files = [];
    for (const t of times) {
      const t0 = Date.now();
      const buf = await frame(p, t, mode === 'sheet' ? 'jpeg' : 'png');
      const f = path.join(OUT, 'stills', `3d-${t.toFixed(2)}.${mode === 'sheet' ? 'jpg' : 'png'}`);
      fs.writeFileSync(f, buf); files.push(f);
      console.log(`${f}  (${Date.now() - t0} ms)`);
    }
    await b.close();
    if (mode === 'sheet') {
      const list = files.map((f) => ['-i', f]).flat();
      const n = files.length, cols = 4;
      const filt = files.map((_, i) => `[${i}:v]scale=480:270[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${n}:layout=${files.map((_, i) => `${(i % cols) * 480}_${Math.floor(i / cols) * 270}`).join('|')}`;
      spawnSync('ffmpeg', ['-y', '-v', 'error', ...list, '-filter_complex', filt, '-frames:v', '1', path.join(OUT, 'sheet3d.png')], { stdio: 'inherit' });
      console.log('out/sheet3d.png');
    }
    srv.close(); return;
  }
  if (mode === 'video') {
    const workers = parseInt(args[0] || '4', 10);
    const from = parseFloat(args[1] || '0'), to = parseFloat(args[2] || String(S.DURATION));
    const N = Math.round((to - from) * S.FPS);
    const per = Math.ceil(N / workers);
    const t0 = Date.now(); let done = 0;
    const segs = [];
    await Promise.all(Array.from({ length: workers }, async (_, w) => {
      const a = w * per, z = Math.min(N, a + per); if (a >= z) return;
      const seg = path.join(OUT, `seg-${w}.mp4`); segs[w] = seg;
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(S.FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(S.FPS), seg], { stdio: ['pipe', 'inherit', 'inherit'] });
      const b = await launch(); const p = await page(b, port);
      for (let i = a; i < z; i++) {
        const buf = await frame(p, from + i / S.FPS);
        if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
        done++;
        if (done % 60 === 0) { const el = (Date.now() - t0) / 1000; console.log(`${done}/${N} frames, ${el.toFixed(0)}s elapsed, ~${((el / done) * (N - done)).toFixed(0)}s left`); }
      }
      ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await b.close();
    }));
    const listF = path.join(OUT, 'segs.txt');
    fs.writeFileSync(listF, segs.filter(Boolean).map((s) => `file '${s}'`).join('\n'));
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listF, '-c', 'copy', path.join(OUT, 'video3d.mp4')], { stdio: 'inherit' });
    segs.filter(Boolean).forEach((s) => fs.unlinkSync(s));
    console.log(`out/video3d.mp4 done (${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    srv.close(); return;
  }
  console.log('modes: stills <t…> | sheet | video [workers] [from] [to] | mux'); srv.close();
})();
