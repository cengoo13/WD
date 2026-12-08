// KAR NASIL YAĞAR? — the 3D film. Every frame is a pure function of t (window.renderAt(t)).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const SC = globalThis.SCORE;
const { T, BEAT, DURATION } = SC;
const MOUTH = await (await fetch('out/mouth.json')).json();
const W = 1920, H = 1080;

// ---------------------------------------------------------------- helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, x) => a + (b - a) * x;
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const easeOutBack = (u) => { u = clamp(u); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = (h) => new THREE.Color(h);

// keyframed tracks with Catmull-Rom interpolation (continuous velocity: smooth camera moves)
function track(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[keys.length - 1][0]) return keys[keys.length - 1][1];
    let i = 0; while (t > keys[i + 1][0]) i++;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(keys.length - 1, i + 2)];
    const u = (t - k1[0]) / (k2[0] - k1[0]);
    const e = u * u * (3 - 2 * u) * 0.5 + u * 0.5; // ease a little so holds breathe
    const cr = (p0, p1, p2, p3) => 0.5 * ((2 * p1) + (-p0 + p2) * e + (2 * p0 - 5 * p1 + 4 * p2 - p3) * e * e + (-p0 + 3 * p1 - 3 * p2 + p3) * e * e * e);
    const a = k1[1], b = k2[1];
    if (typeof a === 'number') return cr(k0[1], a, b, k3[1]);
    return a.map((_, j) => cr(k0[1][j], a[j], b[j], k3[1][j]));
  };
}
// step-free piecewise-linear-with-smoothstep track (for positions that should hold still)
function hold(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, a] = keys[i], [t1, b] = keys[i + 1];
      if (t <= t1) { const u = smooth(t0, t1, t); return typeof a === 'number' ? lerp(a, b, u) : a.map((v, j) => lerp(v, b[j], u)); }
    }
    return keys[keys.length - 1][1];
  };
}

// ---------------------------------------------------------------- renderer + scene
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 600);
scene.add(camera);

// sky dome
const skyU = { top: { value: col('#2E9BF0') }, horizon: { value: col('#BDE4FF') }, bottom: { value: col('#BFE3F5') }, sunDir: { value: V(0.3, 0.5, -1).normalize() }, sunGlow: { value: 1 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top, horizon, bottom, sunDir; uniform float sunGlow; varying vec3 vD;
    void main(){ float y = vD.y; vec3 c = y > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.7, y), 0.8)) : mix(horizon, bottom, smoothstep(0.0, -0.2, y));
      float s = max(0.0, dot(normalize(vD), sunDir)); c += vec3(1.0, 0.85, 0.55) * pow(s, 18.0) * 0.35 * sunGlow;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
}));
scene.add(sky);
scene.fog = new THREE.Fog(col('#BDE4FF'), 70, 260);

// environment map for soft reflections (a bright studio-sky)
{
  const envScene = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { top: { value: col('#8fd0ff') }, hor: { value: col('#f4fbff') }, bot: { value: col('#7dbf63') } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top,hor,bot; varying vec3 vD; void main(){ float y=vD.y; vec3 c = y>0.0 ? mix(hor, top, smoothstep(0.0,0.8,y)) : mix(hor, bot, smoothstep(0.0,-0.3,y)); gl_FragColor=vec4(c*1.1,1.0);} ' });
  envScene.add(new THREE.Mesh(g, m));
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.55;
}

// lights
const hemi = new THREE.HemisphereLight(col('#dff2ff'), col('#7fa05a'), 1.1);
scene.add(hemi);
const key = new THREE.DirectionalLight(col('#fff3dc'), 2.4);
key.position.set(7, 15, 11);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -16; key.shadow.camera.right = 16; key.shadow.camera.top = 16; key.shadow.camera.bottom = -16;
key.shadow.camera.near = 1; key.shadow.camera.far = 60;
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 4;
scene.add(key); scene.add(key.target);
const rim = new THREE.DirectionalLight(col('#cfe6ff'), 0.7);
rim.position.set(-8, 6, -10);
scene.add(rim);

// ---------------------------------------------------------------- snow-able materials (snow cover grows in the shader)
const snowUniforms = { uSnow: { value: 0 }, uMelt: { value: 0 }, uMeltX: { value: 0.8 }, uCaps: { value: 1 } };
const NOISE = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }`;
function snowy(mat, { capY = 999, ground = 1 } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, snowUniforms);
    sh.uniforms.uCapY = { value: capY };
    sh.uniforms.uGround = { value: ground };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWPos; varying vec3 vWN; uniform float uSnow, uMelt, uMeltX, uCaps, uCapY, uGround;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n = vnoise(vWPos.xz * 1.7) * 0.6 + vnoise(vWPos.xz * 6.0) * 0.4;
        float up = smoothstep(0.25, 0.85, vWN.y);
        float cover = uSnow * uGround;
        float melt = uMelt * smoothstep(-1.2, 1.2, vWPos.x - uMeltX);
        cover *= 1.0 - melt;
        float caps = uCaps * smoothstep(uCapY, uCapY + 4.0, vWPos.y + n * 3.0);
        float c = max(smoothstep(n * 0.7, n * 0.7 + 0.3, cover), caps) * up;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), c);
        float wet = melt * uSnow * 0.35; diffuseColor.rgb *= 1.0 - wet * 0.3;`);
  };
  return mat;
}

// ---------------------------------------------------------------- landscape
const LAKE = { x: 0, z: -10, rx: 9.5, rz: 6.2 };
{
  const g = new THREE.PlaneGeometry(320, 320, 220, 220);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, colors = [];
  const c1 = col('#86cf5f'), c2 = col('#6dbb4c'), c3 = col('#a4dc6d');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const d = Math.pow((x - LAKE.x) / LAKE.rx, 2) + Math.pow((z - LAKE.z) / LAKE.rz, 2);
    let h = -0.9 * (1 - smooth(0.55, 1.25, d));
    const far = smooth(6, 26, Math.hypot(x, z + 4));
    h += far * (0.6 * Math.sin(x * 0.17) * Math.cos(z * 0.13) + 0.35 * Math.sin(x * 0.07 + z * 0.11)) + far * 1.1;
    p.setY(i, h);
    const n = hash(Math.floor(x * 0.7) * 31 + Math.floor(z * 0.7));
    const c = c1.clone().lerp(n > 0.5 ? c3 : c2, Math.abs(n - 0.5));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, snowy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
  ground.receiveShadow = true;
  scene.add(ground);
}
// shore sand ring
{
  const g = new THREE.RingGeometry(0.93, 1.07, 96, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, snowy(new THREE.MeshStandardMaterial({ color: '#efe0b5', roughness: 1 }), { ground: 0.6 }));
  m.scale.set(LAKE.rx, 1, LAKE.rz); m.position.set(LAKE.x, -0.22, LAKE.z); m.receiveShadow = true;
  scene.add(m);
}
// water: glossy, reflects the sky; ripples from a canvas normal map
function rippleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const img = x.createImageData(256, 256);
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const a = Math.sin((i / 256) * Math.PI * 8 + Math.sin((j / 256) * Math.PI * 4) * 1.5), b = Math.sin((j / 256) * Math.PI * 6 + Math.sin((i / 256) * Math.PI * 6) * 1.2);
    const k = (j * 256 + i) * 4; img.data[k] = 128 + a * 40; img.data[k + 1] = 128 + b * 40; img.data[k + 2] = 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3); return t;
}
const ripple = rippleTexture();
const waterMat = new THREE.MeshStandardMaterial({ color: '#2f9fe0', roughness: 0.07, metalness: 0.15, normalMap: ripple, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 1.6, transparent: true, opacity: 0.93 });
const water = new THREE.Mesh(new THREE.CircleGeometry(1, 96), waterMat);
water.rotation.x = -Math.PI / 2; water.scale.set(LAKE.rx * 1.02, LAKE.rz * 1.02, 1); water.position.set(LAKE.x, -0.2, LAKE.z); water.receiveShadow = true;
scene.add(water);
// sun glitter on the water
const glitter = [];
{
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,250,220,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    const a = hash(i) * Math.PI * 2, r = Math.sqrt(hash(i + 50)) * 0.85;
    s.position.set(LAKE.x + Math.cos(a) * r * LAKE.rx, -0.15, LAKE.z + Math.sin(a) * r * LAKE.rz);
    s.userData.ph = hash(i + 9) * 6.28; glitter.push(s); scene.add(s);
  }
}
// far hills + mountains (snow caps on the high, cold peaks all film long)
{
  const hills = [
    [-40, -70, 26, 9, '#6fb653'], [0, -85, 34, 12, '#78bd5a'], [42, -72, 28, 10, '#69b04d'], [-75, -95, 30, 16, '#8bb0c9'], [70, -100, 36, 20, '#93b5cc'], [10, -125, 50, 28, '#a3bfd3'],
    [-22, -45, 14, 4.5, '#7ec45c'], [24, -48, 15, 5, '#79c05a'], [-55, -40, 16, 5, '#80c55e'], [55, -38, 16, 5.5, '#76bd57'],
  ];
  for (const [x, z, r, h, c] of hills) {
    const g = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
    const mtn = r >= 26 && (h >= 16);
    const m = new THREE.Mesh(g, snowy(new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }), { capY: mtn ? h * 0.55 : 999 }));
    m.scale.set(r, h, r * 0.6); m.position.set(x, -0.5, z); m.receiveShadow = true;
    scene.add(m);
  }
}
// trees (rounded, toy-like)
const treeMat = snowy(new THREE.MeshStandardMaterial({ color: '#3f9b4a', roughness: 0.8 }));
const trunkMat = new THREE.MeshStandardMaterial({ color: '#8a5a35', roughness: 0.9 });
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 10), trunkMat); tr.position.y = 0.35; g.add(tr);
  for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.9 - i * 0.22, 1.0, 18), treeMat); c.position.y = 0.95 + i * 0.55; c.castShadow = true; g.add(c); }
  g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g); return g;
}
[[-13.5, -8.5, 1.2], [-15, 2.5, 1.5], [-13, 1, 1.3], [10, -3, 1.3], [12.5, -7, 1.6], [13, 2, 1.1], [-16, -12, 1.8], [17, -13, 1.9], [-7, -18, 1.4], [8, -19, 1.5], [-20, -3, 1.6], [20, -1, 1.5]].forEach(([x, z, s]) => {
  const g = tree(x, z, s); g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.y = smooth(6, 26, Math.hypot(x, z + 4)) * 1.1 - 0.05;
});
// little round bushes and flowers near the action
const bushMat = snowy(new THREE.MeshStandardMaterial({ color: '#58ad45', roughness: 0.85 }));
[[-6.5, 4.8, 0.6], [7.5, 4.6, 0.55], [-14, -0.5, 0.7], [8.8, -2.2, 0.7]].forEach(([x, z, r]) => {
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(r * (1 - k * 0.2), 20, 14), bushMat); b.position.set(x + (k - 1) * r * 0.8, r * 0.5, z + hash(k + x) * 0.3); b.castShadow = true; b.receiveShadow = true; scene.add(b); }
});
const flowerCols = ['#ff7eb3', '#ffd93d', '#ffffff', '#b28dff'];
for (let i = 0; i < 26; i++) {
  const a = hash(i * 3) * Math.PI * 2, r = 3.5 + hash(i * 7) * 5;
  const x = Math.cos(a) * r, z = 1.5 + Math.sin(a) * r * 0.6;
  if (z < -3.5) continue;
  const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: flowerCols[i % 4], roughness: 0.5 }));
  f.position.set(x, 0.12, z); scene.add(f);
}

// foreground grass: instanced blades near the camera band
const grassMat = new THREE.MeshStandardMaterial({ color: '#5fb544', roughness: 0.8 });
const blade = new THREE.ConeGeometry(0.035, 0.55, 4); blade.translate(0, 0.27, 0);
const grass = new THREE.InstancedMesh(blade, grassMat, 1100);
{
  const d = new THREE.Object3D();
  for (let i = 0; i < grass.count; i++) {
    const near = i < 600;
    const x = (hash(i * 1.3) - 0.5) * (near ? 18 : 26), z = near ? 5.0 + hash(i * 2.1) * 4.5 : -3 + hash(i * 2.1) * 7;
    d.position.set(x, 0, z);
    d.rotation.set((hash(i * 4.4) - 0.5) * 0.5, hash(i) * 6.28, (hash(i * 5.5) - 0.5) * 0.5);
    d.scale.setScalar(near ? 0.4 + hash(i * 3.7) * 0.5 : 0.25 + hash(i * 3.7) * 0.35);
    d.updateMatrix(); grass.setMatrixAt(i, d.matrix);
    grass.setColorAt(i, col('#4fa83a').lerp(col('#9ad468'), hash(i * 6.1)));
  }
}
scene.add(grass);

// ---------------------------------------------------------------- characters
const mat = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: col('#ffffff'), ...o });
const SPH = new THREE.SphereGeometry(1, 40, 28);
const ball = (r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(SPH, m); o.scale.set(r * sx, r * sy, r * sz); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
const eyeWhite = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15, clearcoat: 1 });
const pupilM = new THREE.MeshPhysicalMaterial({ color: '#1e1730', roughness: 0.2, clearcoat: 1 });
const shineM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const mouthM = new THREE.MeshStandardMaterial({ color: '#7a1f2b', roughness: 0.6 });
const tongueM = new THREE.MeshStandardMaterial({ color: '#ff7f8e', roughness: 0.6 });
const cheekM = new THREE.MeshStandardMaterial({ color: '#ff8fa3', roughness: 0.7, transparent: true, opacity: 0.75 });
const smileM = new THREE.MeshStandardMaterial({ color: '#5a1a24', roughness: 0.5 });

// faces follow the reference: big glossy eyes with coloured irises, soft brows, a happy open smile
const browM = new THREE.MeshStandardMaterial({ color: '#6b3f22', roughness: 0.6 });
const irisCache = {};
const irisMat = (c) => (irisCache[c] ||= new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, clearcoat: 1 }));
function makeFace(s = 1, { iris = '#6b3a1c', brow = browM, cheeks = true, lashes = false } = {}) {
  const f = new THREE.Group();
  const eyes = [];
  for (const side of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(side * 0.2, 0.08, 0);
    e.add(ball(0.135, eyeWhite, 0, 0, 0, 1, 1.28, 0.55));
    e.add(ball(0.095, irisMat(iris), side * 0.01, -0.02, 0.055, 1, 1.18, 0.55));
    e.add(ball(0.052, pupilM, side * 0.01, -0.025, 0.088, 1, 1.15, 0.5));
    e.add(ball(0.03, shineM, 0.03, 0.035, 0.11));
    e.add(ball(0.014, shineM, -0.025, -0.06, 0.105));
    if (lashes) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 3, 6), pupilM); l.position.set(side * 0.12, 0.13, 0.03); l.rotation.z = -side * 0.9; e.add(l); }
    f.add(e); eyes.push(e);
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 16, 1.7), brow);
    b.position.set(side * 0.2, 0.18, 0.04); b.rotation.z = Math.PI / 2 - 0.85 + side * 0.12; b.scale.set(1, 0.7, 1);
    f.add(b);
  }
  if (cheeks) for (const side of [-1, 1]) f.add(ball(0.075, cheekM, side * 0.33, -0.1, -0.01, 1.2, 0.7, 0.35));
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 10, 24, Math.PI), smileM);
  smile.rotation.z = Math.PI; smile.position.set(0, -0.08, 0.06); smile.visible = false; f.add(smile);
  const open = new THREE.Group(); open.position.set(0, -0.12, 0.05);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mouthM); hm.scale.set(1.15, 1, 0.45); open.add(hm);
  const lid = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24, 0, Math.PI), mouthM); lid.rotation.z = Math.PI; lid.scale.x = 1.15; open.add(lid);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.01), shineM); teeth.position.set(0, -0.012, 0.012); open.add(teeth);
  open.add(ball(0.06, tongueM, 0, -0.08, 0.02, 1.25, 0.55, 0.5));
  f.add(open);
  f.scale.setScalar(s);
  f.userData = { eyes, smile, open };
  return f;
}
function makeArm(m, side, len = 0.34, r = 0.065) {
  const pivot = new THREE.Group();
  const a = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), m); a.position.y = -len / 2 - r; a.castShadow = true; pivot.add(a);
  const hand = ball(r * 1.55, m, 0, -len - r * 2.2, 0); pivot.add(hand);
  pivot.userData = { side, hand };
  return pivot;
}
function teardrop(R = 0.8, Hh = 1.0, m = 1.3, seg = 40) {
  const pts = [];
  for (let i = 0; i <= 40; i++) { const t = (i / 40) * Math.PI; pts.push(new THREE.Vector2(Math.max(1e-4, Math.sin(t) * Math.pow(Math.sin(t / 2), m) * R), Math.cos(t) * Hh)); }
  const g = new THREE.LatheGeometry(pts, seg); g.computeVertexNormals(); return g;
}
// a tube that tapers from r0 to r1 along a curve (hair strands, wisps, flames)
function taperTube(points, r0, r1, seg = 40, rad = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const fr = curve.computeFrenetFrames(seg, false);
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, p = curve.getPointAt(u), r = lerp(r0, r1, Math.pow(u, 0.9)) * Math.min(1, (u + 0.08) * 6);
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2, n = fr.normals[i].clone().multiplyScalar(Math.cos(a)).add(fr.binormals[i].clone().multiplyScalar(Math.sin(a)));
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a lumpy rock
function rockGeo(seed, detail = 5) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail)); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i));
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 2) * Math.sin(v.z * 3.3 + seed * 3);
    v.multiplyScalar(1 + n * 0.12 + Math.sin(v.x * 9 + v.y * 7 + seed) * 0.02); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
const fluff = (r, m, n, seed, x = 0, y = 0, z = 0, spread = 1) => { // a fluffy cloud of spheres
  const g = new THREE.Group();
  g.add(ball(r, m, 0, 0, 0));
  for (let i = 0; i < n; i++) { const a = hash(seed + i) * Math.PI * 2, e = (hash(seed + i * 3) - 0.3) * 1.2; g.add(ball(r * (0.45 + hash(seed + i * 5) * 0.3), m, Math.cos(a) * r * 0.85 * spread, Math.sin(e) * r * 0.75, Math.sin(a) * r * 0.55)); }
  g.position.set(x, y, z); return g;
};

class Char {
  constructor(name, opts = {}) {
    this.name = name; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.arms = []; this.face = null; this.faceYaw = 0; this.opts = opts; this.mouthSm = 0;
    scene.add(this.root);
  }
  addFace(f, x, y, z) { f.position.set(x, y, z); this.body.add(f); this.face = f; return f; }
  addArms(m, y, x, z = 0, len, r) { for (const s of [-1, 1]) { const a = makeArm(m, s, len, r); a.position.set(s * x, y, z); this.body.add(a); this.arms.push(a); } }
  addLegs(m, x, r = 0.1, len = 0.25, kneel = 0) {
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), m); l.position.set(s * x, r + len / 2 * (1 - kneel), kneel * 0.15); l.rotation.x = kneel * 1.4; l.castShadow = true; this.body.add(l);
      this.body.add(ball(r * 1.3, m, s * x, r * 0.8, 0.12 + kneel * 0.3, 1, 0.7, 1.4));
    }
  }
}

// Güneş — a warm yellow sun with soft petal rays, a body, arms and legs
const gunes = new Char('gunes');
{
  const m = mat('#FFD43B', { emissive: col('#FFB000'), emissiveIntensity: 0.3, roughness: 0.55, sheen: 0.6, sheenColor: col('#fff3b0') });
  const head = new THREE.Group(); head.position.y = 1.55; gunes.body.add(head); gunes.head = head;
  head.add(ball(0.78, m));
  const rays = new THREE.Group(); const rm = mat('#FFC61A', { emissive: col('#FFA000'), emissiveIntensity: 0.3, roughness: 0.55 });
  const petal = teardrop(0.26, 0.42, 1.0, 24);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.15; const r = new THREE.Mesh(petal, rm); r.position.set(Math.cos(a) * 1.0, Math.sin(a) * 1.0, -0.12); r.rotation.z = a - Math.PI / 2; r.scale.set(1, 1, 0.55); r.castShadow = true; rays.add(r); }
  head.add(rays); gunes.rays = rays;
  const face = makeFace(1.15, { iris: '#7a4519' }); face.position.set(0, -0.02, 0.72); head.add(face); gunes.face = face;
  gunes.body.add(ball(0.42, m, 0, 0.62, 0, 1, 1.15, 0.9));
  gunes.addArms(m, 0.9, 0.4, 0, 0.3, 0.09);
  gunes.addLegs(m, 0.2, 0.11, 0.18);
}
// Su — a clear blue drop with a curled tip, sitting in a little splash
const SUM = new THREE.MeshPhysicalMaterial({ color: '#3EA6FF', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.9, emissive: col('#0b5fb0'), emissiveIntensity: 0.12, envMapIntensity: 1.6, sheen: 0.3, sheenColor: col('#bfe6ff') });
const su = new Char('su');
{
  const head = new THREE.Mesh(teardrop(0.6, 0.78, 1.15), SUM); head.position.y = 1.32; head.castShadow = true; su.body.add(head);
  const curl = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.055, 10, 24, Math.PI * 1.2), SUM); curl.position.set(0.12, 2.06, 0); curl.rotation.z = -0.4; su.body.add(curl);
  su.body.add(ball(0.11, new THREE.MeshBasicMaterial({ color: '#e9f7ff', transparent: true, opacity: 0.8 }), -0.25, 1.62, 0.3, 0.7, 1.5, 0.4));
  su.addFace(makeFace(0.95, { iris: '#1d64d6' }), 0, 1.15, 0.55);
  su.body.add(ball(0.38, SUM, 0, 0.45, 0, 1, 1.05, 0.9));
  su.addArms(SUM, 0.66, 0.34, 0, 0.24, 0.065);
  su.addLegs(SUM, 0.17, 0.1, 0.12);
}
// Rüzgâr — a mint, translucent breeze spirit with long flowing hair and dancing leaves
const RUZM = new THREE.MeshPhysicalMaterial({ color: '#9DEFE2', roughness: 0.3, clearcoat: 0.6, transparent: true, opacity: 0.88, emissive: col('#5fd6c4'), emissiveIntensity: 0.15, sheen: 0.8, sheenColor: col('#ffffff') });
const ruzgar = new Char('ruzgar');
{
  ruzgar.body.add(ball(0.55, RUZM, 0, 0, 0, 1, 1.05, 0.95));
  const hairM = new THREE.MeshPhysicalMaterial({ color: '#8FE6DC', roughness: 0.25, clearcoat: 0.8, transparent: true, opacity: 0.72, emissive: col('#6fdccc'), emissiveIntensity: 0.2, side: THREE.DoubleSide });
  const hair = new THREE.Group();
  for (let k = 0; k < 6; k++) {
    const y0 = 0.35 - k * 0.12, sw = hash(k + 3) - 0.5;
    const pts = [V(0.1, y0 + 0.15, -0.1), V(-0.6, y0 + 0.45 + sw * 0.3, -0.35), V(-1.3, y0 + 0.2 + sw * 0.6, -0.4), V(-1.9, y0 + 0.5 + sw, -0.3), V(-2.4 - k * 0.1, y0 + 0.1 + sw * 0.4, -0.25)];
    const h = new THREE.Mesh(taperTube(pts, 0.26 - k * 0.015, 0.02, 40, 10), hairM); h.castShadow = true; hair.add(h);
  }
  ruzgar.body.add(hair); ruzgar.hair = hair;
  const tail = new THREE.Mesh(taperTube([V(0, -0.35, 0), V(-0.15, -0.85, 0.05), V(-0.6, -1.15, 0), V(-1.15, -1.0, -0.1), V(-1.5, -0.7, -0.1)], 0.34, 0.02, 40, 12), RUZM); ruzgar.body.add(tail);
  const leaves = new THREE.Group(); const lm = mat('#6CC24A', { roughness: 0.5 });
  for (let i = 0; i < 9; i++) { const l = ball(0.09, lm, 0, 0, 0, 1.6, 0.35, 0.9); const a = (i / 9) * Math.PI * 2; l.position.set(-1.2 + Math.cos(a) * 1.5, 0.2 + Math.sin(a * 2) * 0.7, Math.sin(a) * 0.8); l.rotation.set(a, a * 2, a); leaves.add(l); }
  ruzgar.body.add(leaves); ruzgar.swirls = leaves;
  ruzgar.addFace(makeFace(0.95, { iris: '#1f9c8e', lashes: true, brow: new THREE.MeshStandardMaterial({ color: '#4aa79a' }) }), 0.05, 0.0, 0.52);
  ruzgar.addArms(RUZM, -0.15, 0.5, 0.05, 0.3, 0.06);
}
// Şimşek — a soft lavender storm cloud with a friendly little lightning bolt
const simsek = new Char('simsek');
{
  const m = new THREE.MeshPhysicalMaterial({ color: '#B7A3F2', roughness: 0.75, sheen: 1, sheenColor: col('#efe6ff'), emissive: col('#7d63d6'), emissiveIntensity: 0.12 });
  [[0, 0, 0, 0.75], [-0.7, -0.15, -0.05, 0.55], [0.72, -0.12, -0.05, 0.58], [-0.35, 0.48, -0.15, 0.5], [0.38, 0.52, -0.15, 0.52], [-1.15, -0.32, -0.1, 0.36], [1.18, -0.3, -0.1, 0.38], [0, -0.38, 0.22, 0.48]].forEach(([x, y, z, r]) => simsek.body.add(ball(r, m, x, y, z)));
  const s = new THREE.Shape();
  [[-0.12, 0.5], [0.3, 0.5], [0.06, 0.05], [0.28, 0.05], [-0.2, -0.65], [-0.04, -0.1], [-0.26, -0.1]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 4 }); g.translate(0, 0, -0.05);
  const bolt = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#E9D8FF', emissive: col('#9C6BFF'), emissiveIntensity: 0.9 })); bolt.position.set(0.3, -1.15, 0.25); bolt.rotation.z = 0.15; bolt.scale.setScalar(1.35); simsek.body.add(bolt); simsek.bolt = bolt;
  simsek.addFace(makeFace(0.85, { iris: '#6a3fc4' }), 0, 0.05, 0.72);
  simsek.addArms(m, 0.0, 1.05, 0.15, 0.26, 0.07);
}
// Toprak — a gentle mossy rock friend with flowers and a sprout
const toprak = new Char('toprak');
{
  const rm = mat('#9C7650', { roughness: 0.85, clearcoat: 0.05, sheen: 0.2 });
  const rm2 = mat('#86643f', { roughness: 0.9, clearcoat: 0 });
  const moss = mat('#6FAE3A', { roughness: 0.9, clearcoat: 0, sheen: 0.8, sheenColor: col('#c9f08a') });
  const r = (g, m, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; toprak.body.add(o); return o; };
  r(rockGeo(1), rm2, 0, 0.62, -0.05, 0.85, 0.66, 0.7);           // body
  r(rockGeo(2), rm, 0, 1.38, 0.05, 0.68, 0.62, 0.6);              // head
  r(rockGeo(3), rm2, -0.88, 0.5, 0.15, 0.36, 0.42, 0.36);         // shoulders / fists
  r(rockGeo(4), rm2, 0.88, 0.5, 0.15, 0.36, 0.42, 0.36);
  r(rockGeo(5), rm, -0.75, 0.2, 0.55, 0.3, 0.24, 0.3);
  r(rockGeo(6), rm, 0.75, 0.2, 0.55, 0.3, 0.24, 0.3);
  [[0, 1.88, -0.05, 0.42, 0.14, 0.4], [-0.45, 1.65, 0.0, 0.2, 0.1, 0.2], [0.5, 1.62, 0.05, 0.22, 0.1, 0.22], [-0.85, 0.85, 0.1, 0.2, 0.08, 0.2], [0.82, 0.88, 0.12, 0.2, 0.08, 0.2], [-0.6, 0.35, 0.62, 0.18, 0.07, 0.15]].forEach(([x, y, z, a, b, c]) => toprak.body.add(ball(1, moss, x, y, z, a, b, c)));
  const fl = ['#FF8CC6', '#FFE15C', '#ffffff', '#C59BFF'];
  [[-0.25, 1.96, 0.15], [0.2, 1.98, 0.1], [0.55, 1.7, 0.2], [-0.55, 1.72, 0.18], [0.0, 1.95, 0.3]].forEach(([x, y, z], i) => { toprak.body.add(ball(0.065, mat(fl[i % 4], { roughness: 0.5 }), x, y, z, 1, 0.6, 1)); toprak.body.add(ball(0.03, mat('#ffb703'), x, y + 0.03, z + 0.02)); });
  const lm = mat('#63C34A', { roughness: 0.5 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.3, 8), lm); stem.position.set(0.05, 2.1, 0); toprak.body.add(stem);
  const l1 = ball(0.14, lm, -0.08, 2.26, 0, 1.4, 0.45, 0.8); l1.rotation.z = -0.5; toprak.body.add(l1);
  const l2 = ball(0.14, lm, 0.18, 2.29, 0, 1.4, 0.45, 0.8); l2.rotation.z = 0.5; toprak.body.add(l2);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2.4), mat('#FAFDFF', { roughness: 0.8, clearcoat: 0, sheen: 1, emissive: col('#dfefff'), emissiveIntensity: 0.15 }));
  cap.scale.set(0.72, 0.5, 0.64); cap.position.y = 1.5; cap.castShadow = true; toprak.body.add(cap); toprak.cap = cap; toprak.capY = 1.5; toprak.capS = [0.72, 0.5, 0.64];
  toprak.addFace(makeFace(1.05, { iris: '#7a4519', brow: new THREE.MeshStandardMaterial({ color: '#4d3018' }) }), 0, 1.36, 0.56);
  toprak.addArms(rm2, 0.9, 0.78, 0.05, 0.22, 0.12);
}
// Kar — a sparkly, fluffy snowflake friend sitting on a little snow pile
const SNOWM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.6, sheen: 1, sheenColor: col('#cfe7ff'), emissive: col('#e8f3ff'), emissiveIntensity: 0.14 });
const ICE = new THREE.MeshPhysicalMaterial({ color: '#bfe8ff', roughness: 0.15, clearcoat: 1, emissive: col('#7cc8ff'), emissiveIntensity: 0.45 });
function flakeGeo(kind) {
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const add = (g) => { g.rotateZ(a); parts.push(g); };
    if (kind === 0) {
      const arm = new THREE.BoxGeometry(0.06, 0.5, 0.04); arm.translate(0, 0.25, 0); add(arm);
      for (const [y, l] of [[0.22, 0.16], [0.36, 0.11]]) for (const s of [-1, 1]) { const b = new THREE.BoxGeometry(0.04, l, 0.035); b.translate(0, l / 2, 0); b.rotateZ(s * 0.9); b.translate(0, y, 0); add(b); }
      const tip = new THREE.OctahedronGeometry(0.05); tip.translate(0, 0.5, 0); add(tip);
    } else if (kind === 1) {
      const arm = new THREE.BoxGeometry(0.07, 0.46, 0.04); arm.translate(0, 0.23, 0); add(arm);
      const d = new THREE.CylinderGeometry(0.07, 0.07, 0.04, 6); d.rotateX(Math.PI / 2); d.translate(0, 0.42, 0); add(d);
    } else {
      const arm = new THREE.BoxGeometry(0.045, 0.52, 0.035); arm.translate(0, 0.26, 0); add(arm);
      for (const y of [0.14, 0.24, 0.34, 0.43]) for (const s of [-1, 1]) { const l = 0.2 - y * 0.25; const b = new THREE.BoxGeometry(0.03, l, 0.03); b.translate(0, l / 2, 0); b.rotateZ(s * 1.0); b.translate(0, y, 0); add(b); }
    }
  }
  if (kind === 1) { const p = new THREE.CylinderGeometry(0.22, 0.22, 0.05, 6); p.rotateX(Math.PI / 2); parts.push(p); }
  else { const c = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 6); c.rotateX(Math.PI / 2); parts.push(c); }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}
const FLAKE_G = [flakeGeo(0), flakeGeo(1), flakeGeo(2)];
const kar = new Char('kar');
{
  const head = new THREE.Group(); head.position.y = 1.15; kar.body.add(head);
  head.add(ball(0.5, SNOWM));
  const crown = new THREE.Group();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 2, arm = new THREE.Group(); arm.rotation.z = a - Math.PI / 2;
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.3, 6, 12), SNOWM); c.position.y = 0.62; c.castShadow = true; arm.add(c);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 6, 10), SNOWM); b.position.set(s * 0.13, 0.78, 0); b.rotation.z = -s * 0.8; arm.add(b); }
    arm.add(ball(0.12, SNOWM, 0, 0.92, 0));
    crown.add(arm);
  }
  crown.position.z = -0.18; head.add(crown); kar.crown = crown;
  kar.addFace(makeFace(0.95, { iris: '#3b8be0', lashes: true, brow: new THREE.MeshStandardMaterial({ color: '#a9b9cc' }) }), 0, 1.13, 0.47);
  kar.body.add(ball(0.36, SNOWM, 0, 0.5, 0, 1, 1, 0.9));
  kar.addArms(SNOWM, 0.68, 0.32, 0.05, 0.22, 0.07);
  [[0, 0.06, 0.1, 0.55], [-0.45, 0.04, 0.2, 0.32], [0.45, 0.04, 0.25, 0.3], [0.1, 0.04, 0.5, 0.28]].forEach(([x, y, z, r]) => kar.body.add(ball(r, SNOWM, x, y, z, 1, 0.35, 1)));
  // sparkle dots on the fluff
  const sp = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  for (let i = 0; i < 14; i++) { const a = hash(i * 3) * Math.PI * 2, e = (hash(i * 5) - 0.5) * 2.4; kar.body.add(ball(0.018, sp, Math.cos(a) * Math.cos(e) * 0.51, 1.15 + Math.sin(e) * 0.51, Math.abs(Math.sin(a) * Math.cos(e)) * 0.51)); }
}
// Bulut — a big friendly white cloud, in the same soft style
const bulut = new Char('bulut');
{
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.85, sheen: 1, sheenColor: col('#ffffff'), emissive: col('#eef6ff'), emissiveIntensity: 0.18 });
  [[0, 0, 0, 1.3], [-1.2, -0.25, 0, 0.95], [1.25, -0.2, 0, 1.0], [-0.6, 0.72, -0.15, 0.92], [0.62, 0.78, -0.15, 0.95], [-2.0, -0.5, 0, 0.62], [2.05, -0.45, 0, 0.66], [0, -0.55, 0.4, 0.8]].forEach(([x, y, z, r]) => { const b = ball(r, m, x, y, z); b.castShadow = false; bulut.body.add(b); });
  bulut.addFace(makeFace(1.6, { iris: '#4a7fd6', brow: new THREE.MeshStandardMaterial({ color: '#9fb2c9' }) }), 0, 0.05, 1.3);
  bulut.addArms(m, -0.3, 1.9, 0.3, 0.3, 0.1);
}
// Gökkuşağı — a glowing pastel rainbow with a happy face at the top and a waving hand
const gok = new Char('gokkusagi');
{
  const C = ['#FF7B7B', '#FFAE5C', '#FFE066', '#8FE08F', '#7FBCFF', '#BE97FF'];
  C.forEach((c, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(1.6 - i * 0.17, 0.095, 14, 72, Math.PI), mat(c, { roughness: 0.35, emissive: col(c), emissiveIntensity: 0.35, transparent: true, opacity: 0.95 })); t.castShadow = true; gok.body.add(t); });
  const hm = mat('#FFE9A8', { emissive: col('#FFD36E'), emissiveIntensity: 0.3 });
  const hand = new THREE.Group(); hand.position.set(1.85, 0.25, 0.1); gok.body.add(hand);
  hand.add(ball(0.17, hm, 0, 0, 0, 1.2, 0.8, 0.6)); for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.11, 4, 8), hm); f.position.set(0.12 + k * 0.03, 0.12 - k * 0.07, 0); f.rotation.z = -0.9 - k * 0.15; hand.add(f); }
  gok.hand = hand;
  const cm = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.85, sheen: 1, emissive: col('#eef6ff'), emissiveIntensity: 0.15 });
  [[0, 0, 0.36], [-0.28, -0.06, 0.26], [0.28, -0.06, 0.26]].forEach(([x, y, r]) => gok.body.add(ball(r, cm, -1.15 + x, y + 0.05, 0.05)));
  gok.addFace(makeFace(0.9, { iris: '#6a3fc4', lashes: true }), 0, 1.32, 0.16);
}
// Ateş — a cheerful little flame kid with flickering flame hair (always at a safe distance)
const ates = new Char('ates');
{
  const bodyM = mat('#FF8A2A', { emissive: col('#FF5A00'), emissiveIntensity: 0.35, roughness: 0.45 });
  const faceM = mat('#FFC04D', { emissive: col('#FF9A1A'), emissiveIntensity: 0.4, roughness: 0.45 });
  const head = ball(0.48, faceM, 0, 1.2, 0); ates.body.add(head);
  const hair = new THREE.Group(); hair.position.set(0, 1.2, 0);
  const hc = ['#FF4B1F', '#FF6A1A', '#FF8C1A', '#FFB020'];
  [[0, 0.35, -0.15, 0.36, 0.75, 0], [-0.32, 0.25, -0.1, 0.27, 0.6, 0.45], [0.32, 0.25, -0.1, 0.27, 0.6, -0.45], [-0.45, -0.05, -0.05, 0.22, 0.5, 0.9], [0.45, -0.05, -0.05, 0.22, 0.5, -0.9], [0.15, 0.4, 0.05, 0.2, 0.55, -0.25], [-0.15, 0.42, 0.02, 0.2, 0.5, 0.3]].forEach(([x, y, z, R, Hh, rz], i) => {
    const f = new THREE.Mesh(teardrop(R, Hh, 0.9, 24), mat(hc[i % 4], { emissive: col(hc[i % 4]), emissiveIntensity: 0.6, roughness: 0.4 }));
    f.position.set(x * 0.9, y + Hh * 0.35, z - 0.05); f.rotation.z = rz * 0.8; f.scale.set(1.35, 0.85, 1); f.castShadow = true; hair.add(f);
  });
  ates.body.add(hair); ates.outer = hair;
  ates.addFace(makeFace(0.9, { iris: '#6b3a1c' }), 0, 1.15, 0.43);
  ates.body.add(ball(0.33, bodyM, 0, 0.5, 0, 1, 1.1, 0.9));
  ates.addArms(bodyM, 0.7, 0.3, 0.05, 0.2, 0.065);
  ates.addLegs(bodyM, 0.15, 0.09, 0.12);
  const spark = new THREE.Mesh(teardrop(0.08, 0.14, 1.5, 16), mat('#FFE37A', { emissive: col('#FFC400'), emissiveIntensity: 1.2 }));
  ates.arms[1].userData.hand.add(spark); spark.position.set(0, 0.1, 0); spark.scale.setScalar(6); ates.inner = spark;
  const st = mat('#9aa3ad', { roughness: 0.9, clearcoat: 0 });
  ates.stones = new THREE.Group();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const s = new THREE.Mesh(rockGeo(i + 10, 2), st); s.scale.set(0.24, 0.15, 0.2); s.position.set(Math.cos(a) * 0.8, 0.08, Math.sin(a) * 0.8); s.castShadow = true; ates.stones.add(s); }
  ates.root.add(ates.stones);
}

const CHARS = { gunes, su, ruzgar, simsek, toprak, kar, bulut, gokkusagi: gok, ates };

// ---------------------------------------------------------------- particles
function spriteTex(draw, size = 128) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const puffTex = spriteTex((x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
const sparkTex = spriteTex((x, s) => {
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,245,200,0.8)'); g.addColorStop(1, 'rgba(255,240,150,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  x.strokeStyle = 'rgba(255,255,240,0.9)'; x.lineWidth = s * 0.03; x.lineCap = 'round';
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI; x.beginPath(); x.moveTo(s / 2 - Math.cos(a) * s * 0.48, s / 2 - Math.sin(a) * s * 0.48); x.lineTo(s / 2 + Math.cos(a) * s * 0.48, s / 2 + Math.sin(a) * s * 0.48); x.stroke(); }
}, 256);
// a blurred snowflake: the out-of-focus flakes right in front of the lens (the depth-of-field cue)
const bokehFlakeTex = spriteTex((x, s) => {
  x.filter = 'blur(5px)'; x.translate(s / 2, s / 2); x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineCap = 'round'; x.lineWidth = s * 0.06;
  for (let k = 0; k < 6; k++) { x.save(); x.rotate((k / 6) * Math.PI * 2); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -s * 0.36); x.moveTo(0, -s * 0.18); x.lineTo(-s * 0.09, -s * 0.27); x.moveTo(0, -s * 0.18); x.lineTo(s * 0.09, -s * 0.27); x.stroke(); x.restore(); }
  x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(0, 0, s * 0.06, 0, 7); x.fill();
}, 256);

// steam wisps
const STEAM_N = 70;
const steam = [];
for (let i = 0; i < STEAM_N; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#f2f9ff', transparent: true, depthWrite: false, opacity: 0 })); scene.add(s); steam.push(s); }
const dropMat = new THREE.MeshPhysicalMaterial({ color: '#8fd3ff', roughness: 0.1, clearcoat: 1, emissive: col('#5fb8ff'), emissiveIntensity: 0.35 });
const droplets = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), dropMat, STEAM_N);
droplets.frustumCulled = false; scene.add(droplets);
// ice crystals inside the cloud
const CRY_N = 46;
const crystals = new THREE.InstancedMesh((() => { const g = new THREE.CylinderGeometry(1, 1, 0.3, 6); g.rotateX(Math.PI / 2); return g; })(), ICE, CRY_N);
crystals.frustumCulled = false; scene.add(crystals);
const crySparks = [];
for (let i = 0; i < 12; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); scene.add(s); crySparks.push(s); }
// hero snowflakes (three different shapes)
const heroFlakes = FLAKE_G.map((g) => { const m = new THREE.Mesh(g, ICE); m.castShadow = true; scene.add(m); return m; });
// falling snow, three shapes
const FALL_N = 170;
const falling = FLAKE_G.map((g) => { const im = new THREE.InstancedMesh(g, SNOWM, FALL_N); im.frustumCulled = false; scene.add(im); return im; });
const rainMat = new THREE.MeshPhysicalMaterial({ color: '#7cc7ff', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85, emissive: col('#3d9cf0'), emissiveIntensity: 0.3 });
const rain = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.03, 0.16, 4, 8), rainMat, FALL_N * 3);
rain.frustumCulled = false; scene.add(rain);
// warm air near the ground on the sunny side (where snow turns to rain)
const warmAir = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({
  map: spriteTex((x, s) => { x.translate(s / 2, s * 0.78); x.scale(1, 0.62); const g = x.createRadialGradient(0, 0, 0, 0, 0, s * 0.48); g.addColorStop(0, 'rgba(255,190,110,0.8)'); g.addColorStop(0.55, 'rgba(255,200,120,0.35)'); g.addColorStop(1, 'rgba(255,210,140,0)'); x.fillStyle = g; x.fillRect(-s, -s * 2, s * 2, s * 4); }),
  transparent: true, depthWrite: false, opacity: 0, fog: false,
}));
warmAir.position.set(6.2, 1.5, -1.5); scene.add(warmAir);
// the stream from Toprak to the lake
const streamCurve = new THREE.CatmullRomCurve3([V(3.1, 0.03, -0.55), V(3.5, 0.03, -1.6), V(2.7, 0.02, -2.6), V(1.9, -0.05, -3.4), V(1.4, -0.15, -4.3)]);
const STREAM_SEG = 80;
const streamGeo = (() => {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= STREAM_SEG; i++) {
    const u = i / STREAM_SEG, p = streamCurve.getPoint(u), tg = streamCurve.getTangent(u);
    const side = V(-tg.z, 0, tg.x).normalize().multiplyScalar(0.22 + 0.12 * u);
    pos.push(p.x + side.x, p.y + 0.02, p.z + side.z, p.x - side.x, p.y + 0.02, p.z - side.z);
    uv.push(0, u * 6, 1, u * 6);
    if (i < STREAM_SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
})();
const streamTex = spriteTex((x, s) => { x.fillStyle = '#4fc0ff'; x.fillRect(0, 0, s, s); for (let k = 0; k < 14; k++) { x.strokeStyle = 'rgba(220,245,255,0.7)'; x.lineWidth = 3; x.beginPath(); const y = hash(k) * s; x.moveTo(s * 0.2 + hash(k + 3) * s * 0.3, y); x.lineTo(s * 0.5 + hash(k + 5) * s * 0.3, y + s * 0.12); x.stroke(); } });
streamTex.wrapS = streamTex.wrapT = THREE.RepeatWrapping;
const stream = new THREE.Mesh(streamGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: streamTex, roughness: 0.1, metalness: 0.1, envMapIntensity: 1.5, emissive: col('#1f8fe0'), emissiveIntensity: 0.15 }));
scene.add(stream);
// drips falling off Toprak's melting snow cap
const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), dropMat, 10); drips.frustumCulled = false; scene.add(drips);
// sun shafts (soft volumetric light)
const shaftTex = spriteTex((x, s) => { const g = x.createLinearGradient(0, 0, s, 0); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(0.5, 'rgba(255,240,200,1)'); g.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); const v = x.createLinearGradient(0, 0, 0, s); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, s, s); });
const shafts = [];
for (let i = 0; i < 6; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + hash(i) * 1.6, 26), new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false, side: THREE.DoubleSide }));
  scene.add(m); shafts.push(m);
}
// spark (Şimşek) + rainbow shimmer sprites
const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); scene.add(spark);
// out-of-focus foreground flakes, attached to the camera
const BOKEH_N = 9;
const bokeh = [];
for (let i = 0; i < BOKEH_N; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bokehFlakeTex, transparent: true, depthWrite: false, opacity: 0, fog: false })); camera.add(s); bokeh.push(s); }

// ---------------------------------------------------------------- timeline
const t2 = (b, beat = 0) => T(b, beat);
const CAM = track([
  [0, [0.5, 1.6, 10, -1.2, 4.6, -16]],
  [t2(2), [1.0, 1.3, 5.5, 0.6, 2.2, -10]],
  [t2(4), [1.0, 1.0, -0.4, 1.9, 0.95, -4.2]],
  [t2(5), [-0.8, 1.4, 2.6, 1.0, 2.9, -8]],
  [t2(6), [1.4, 5.0, 3.4, 0.4, 7.4, -9.5]],
  [t2(8), [0.8, 7.2, 3.0, 0.6, 8.6, -10]],
  [t2(10), [2.8, 8.3, -3.6, 3.0, 8.9, -12]],
  [t2(12), [3.4, 7.7, -3.0, 3.6, 8.2, -11]],
  [t2(14), [2.8, 6.9, -3.6, 2.8, 6.9, -10]],
  [t2(15), [1.6, 4.4, -0.6, 1.2, 3.8, -6.0]],
  [t2(16.2), [0.4, 2.4, 4.6, -0.4, 1.5, -1.5]],
  [t2(17.5), [0.2, 2.2, 6.6, -0.6, 1.4, -1.5]],
  [t2(18), [-0.6, 2.3, 7.0, -1.6, 2.0, -1.5]],
  [t2(19.2), [-0.3, 2.2, 7.0, -1.0, 1.8, -1.0]],
  [t2(20), [1.0, 1.6, 4.6, 2.8, 1.0, -0.2]],
  [t2(21.5), [1.2, 1.7, 4.8, 2.6, 1.0, -0.4]],
  [t2(22), [0.4, 2.4, 8.0, 2.0, 2.8, -4]],
  [t2(23.6), [0.6, 2.2, 7.4, 1.8, 2.4, -4]],
  [t2(24), [-1.4, 2.6, 3.2, 1.8, 0.2, -2.6]],
  [t2(25.5), [-1.2, 2.5, 3.0, 1.6, 0.2, -2.8]],
  [t2(26), [-7.2, 1.8, 2.4, -11, 1.0, -4.5]],
  [t2(26.8), [-7.6, 1.8, 2.0, -11, 1.0, -4.5]],
  [t2(27.3), [7.8, 9.0, -5.4, 4.6, 9.2, -11.6]],
  [t2(28.8), [7.4, 9.0, -5.8, 4.6, 9.2, -11.6]],
  [t2(29.3), [0, 2.3, 6.5, 0, 3.0, -10]],
  [t2(30.6), [0, 2.3, 6.0, 0, 3.0, -10]],
  [t2(31.2), [0, 1.9, 8.2, 0, 1.8, -1]],
  [t2(35), [0, 1.8, 7.2, 0, 1.7, -0.5]],
  [DURATION, [0, 1.85, 6.9, 0, 1.75, -0.5]],
]);
const FOV = track([[0, 42], [t2(4), 38], [t2(10), 40], [t2(25.5), 40], [t2(26), 27], [t2(26.8), 26], [t2(27.3), 38], [t2(29.3), 46], [t2(31.2), 42], [DURATION, 40]]);
// character positions [x, y, z, scale]
const POS = {
  gunes: hold([[0, [-2.8, 4.8, -24, 1.7]], [t2(1.8), [-2.8, 9.0, -24, 1.9]], [t2(5.5), [-2.8, 9.0, -24, 1.9]], [t2(6.5), [-12, 15, -26, 1.7]], [t2(21), [-12, 15, -26, 1.7]], [t2(22), [6.5, 8.2, -16, 1.7]], [t2(26.5), [6.5, 8.2, -16, 1.7]], [t2(27), [11, 11, -21, 1.6]], [t2(28.9), [11, 11, -21, 1.6]], [t2(29.3), [6.2, 7.4, -15, 1.6]], [t2(30.6), [6.2, 7.4, -15, 1.6]], [t2(31.2), [3.8, 0, 0.3, 0.95]]]),
  su: hold([[0, [2.0, -0.15, -3.9, 1]], [t2(14), [2.0, -0.15, -3.9, 1]], [t2(15), [-2.4, -0.1, -3.4, 1]], [t2(23.5), [-2.4, -0.1, -3.4, 1]], [t2(24), [0.4, -0.12, -3.9, 1]], [t2(29), [-1.8, -0.12, -4.0, 1]], [t2(30.5), [-1.8, -0.12, -4.0, 1]], [t2(31), [-1.75, 0, 1.3, 1]]]),
  ruzgar: hold([[0, [-12, 8, -10, 0]], [t2(5.5), [-12, 8, -10, 0.2]], [t2(6.3), [-3.0, 7.6, -8.5, 1]], [t2(9.5), [-1.2, 8.4, -9.2, 1]], [t2(17), [-1.2, 8.4, -9.2, 1]], [t2(17.8), [-3.4, 2.8, -1.6, 1]], [t2(21), [-3.4, 2.8, -1.6, 1]], [t2(22), [-7, 5, -7, 1]], [t2(30), [-7, 5, -7, 1]], [t2(31), [-2.7, 3.5, -1.6, 0.85]]]),
  bulut: hold([[0, [3, 9.2, -12, 0]], [t2(6), [3, 9.2, -12, 0.15]], [t2(9.6), [3, 9.2, -12, 1]], [t2(26.5), [3, 9.2, -12, 1]], [t2(27), [-0.8, 9.8, -13.5, 1]], [t2(29), [-0.8, 9.8, -13.5, 1]], [t2(31), [1.0, 5.7, -7.5, 0.7]]]),
  kar: (() => { const pre = hold([[0, [4.4, 8.0, -10.6, 0]], [t2(12), [4.4, 8.0, -10.6, 0]], [t2(12.4), [4.4, 7.7, -10.0, 0.75]]]); const fall = track([[t2(14), [4.4, 7.7, -10.0, 0.75]], [t2(15), [2.2, 4.4, -5.6, 0.85]], [t2(16.2), [-0.4, 1.4, -1.2, 0.95]], [t2(17), [-1.0, 0, 0.9, 1]], [t2(17.5), [-1.0, 0, 0.9, 1]]]); const post = hold([[t2(17.5), [-1.0, 0, 0.9, 1]], [t2(23.2), [-1.0, 0, 0.9, 1]], [t2(23.9), [-3.6, 0, 0.3, 1]], [t2(30.6), [-3.6, 0, 0.3, 1]], [t2(31), [-1.0, 0, 0.9, 1]], [t2(31.4), [1.75, 0, 1.3, 1]]]); return (t) => (t < t2(14) ? pre(t) : t < t2(17.5) ? fall(t) : post(t)); })(),
  toprak: hold([[0, [3.0, 0, 0.1, 1]], [t2(30.6), [3.0, 0, 0.1, 1]], [t2(31.2), [0, 0, -0.7, 1]]]),
  ates: hold([[0, [-11, 0.05, -4.5, 1]], [t2(30), [-11, 0.05, -4.5, 1]], [t2(31), [-3.7, 0.05, 0.5, 1]]]),
  simsek: hold([[0, [4.6, 9.2, -11.0, 0]], [t2(26.8), [4.6, 9.2, -11.0, 0]], [t2(27.3), [4.6, 9.2, -11.0, 1]], [t2(30), [4.6, 9.2, -11.0, 1]], [t2(31), [3.2, 3.7, -1.8, 0.85]]]),
  gokkusagi: hold([[0, [0, -0.25, -13, 0]], [t2(29), [0, -0.25, -13, 0]], [t2(29.6), [0, -0.25, -13, 3.0]], [t2(30.6), [0, -0.25, -13, 3.0]], [t2(31.2), [0, 0.55, -6.5, 2.3]]]),
};
// who sings when (solo stems light up mouths; chorus lines light up everyone)
const fps = MOUTH.fps;
const mouthAt = (who, t) => { const a = MOUTH.mouth[who]; if (!a) return 0; const f = t * fps; const i = Math.floor(f); return lerp(a[i] || 0, a[i + 1] || 0, f - i); };
const inChorus = (t) => SC.lines.some((l) => l.who === 'chorus' && t >= l.t0 - 0.1 && t < l.t1);
const lineAt = (t) => SC.lines.find((l) => t >= l.t0 - 0.15 && t < l.t1);

// ---------------------------------------------------------------- per-frame update
const dummy = new THREE.Object3D();
const camPos = V(0, 0, 0), camTgt = V(0, 0, 0);
const SKY = {
  sunny: [col('#2E9BF0'), col('#BDE4FF')],
  snowy: [col('#7FA3CF'), col('#DCE6F2')],
};
function skyMix(t) { // 0 sunny, 1 snowy
  return smooth(t2(13), t2(15), t) * (1 - smooth(t2(21.5), t2(23), t)) + 0.35 * smooth(t2(30.5), t2(32), t);
}

function animateChar(c, t, { singing, chorus }) {
  const P = POS[c.name](t);
  c.root.position.set(P[0], P[1], P[2]);
  const sc = Math.max(0.0001, P[3]);
  c.root.scale.setScalar(sc);
  c.root.visible = P[3] > 0.01;
  // face the camera (kids' show: friendly faces always toward us)
  const dx = camPos.x - P[0], dz = camPos.z - P[2];
  let yaw = Math.atan2(dx, dz);
  if (c.name === 'gokkusagi' || c.name === 'bulut' || c.name === 'gunes') yaw = clamp(yaw, -0.5, 0.5);
  c.root.rotation.y = clamp(yaw, -1.1, 1.1);
  // mouth
  const raw = chorus ? mouthAt('chorus', t) : singing ? mouthAt(c.name, t) : 0;
  const open = clamp((raw - 0.12) * 1.4);
  const f = c.face.userData;
  f.open.scale.set(1, 0.42 + open * 0.75, 1);
  f.open.visible = true; f.smile.visible = false;
  // blink
  const bp = (t + hash(c.name.length * 3.1) * 4) % 3.7;
  const bl = bp < 0.14 ? 1 - Math.sin((bp / 0.14) * Math.PI) * 0.92 : 1;
  f.eyes.forEach((e) => (e.scale.y = bl));
  // eyes look a little toward the camera
  // body motion: idle bob, a soft sway on every bar in the chorus, a hop while singing
  const beat = (t - SC.OFFSET) / BEAT;
  const sway = chorus ? Math.sin((beat * Math.PI) / 2) * 0.09 : singing ? Math.sin((beat * Math.PI) / 2) * 0.05 : Math.sin(t * 1.3 + c.name.length) * 0.02;
  c.body.rotation.z = sway;
  const bob = (singing || chorus) ? Math.abs(Math.sin(beat * Math.PI)) * 0.05 : Math.sin(t * 2 + c.name.length) * 0.02;
  c.body.position.y = bob;
  c.body.scale.set(1 + bob * 0.4, 1 - bob * 0.4, 1 + bob * 0.4);
  // arms: rest, wave while singing, chorus = raise and flutter down like falling snow
  const b4 = ((beat % 4) + 4) % 4;
  for (const a of c.arms) {
    const s = a.userData.side;
    let ang = s * 0.45, flutter = 0;
    if (chorus) {
      const up = b4 < 1.3 ? smooth(0, 1.3, b4) : 1 - smooth(1.3, 4, b4);
      ang = s * (0.45 + 2.1 * up);
      flutter = b4 >= 1.3 ? Math.sin(t * 15 + s) * 0.35 : 0;
    } else if (singing) {
      ang = s * (0.6 + 0.35 * (0.5 + 0.5 * Math.sin(beat * Math.PI / 2 + (s > 0 ? 0 : Math.PI))));
    }
    a.rotation.z = ang;
    a.userData.hand.rotation.x = flutter;
    a.userData.hand.position.x = flutter * 0.04;
  }
  return P;
}

window.renderAt = function (t) {
  // camera
  const C = CAM(t);
  camPos.set(C[0], C[1], C[2]); camTgt.set(C[3], C[4], C[5]);
  // handheld-free, but a tiny drift keeps it alive
  camPos.x += Math.sin(t * 0.37) * 0.04; camPos.y += Math.sin(t * 0.29) * 0.03;
  {
    const kp = POS.kar(t);
    const w = smooth(t2(13.9), t2(14.4), t) * (1 - smooth(t2(16.4), t2(17.3), t));
    if (w > 0) {
      camTgt.lerp(V(kp[0] - 0.3, kp[1] + 0.3, kp[2]), w);
      camPos.lerp(V(kp[0] - 0.6, kp[1] + 1.0, kp[2] + 6.0), w * 0.85);
    }
  }
  camera.position.copy(camPos); camera.lookAt(camTgt);
  camera.fov = FOV(t); camera.updateProjectionMatrix();

  // sky, fog, light moods
  const sm = skyMix(t);
  skyU.top.value.copy(SKY.sunny[0]).lerp(SKY.snowy[0], sm);
  skyU.horizon.value.copy(SKY.sunny[1]).lerp(SKY.snowy[1], sm);
  scene.fog.color.copy(skyU.horizon.value);
  const sunP = POS.gunes(t);
  skyU.sunDir.value.set(sunP[0], sunP[1], sunP[2]).normalize();
  skyU.sunGlow.value = 1 - sm * 0.8;
  key.intensity = lerp(2.5, 1.5, sm); hemi.intensity = lerp(1.05, 1.25, sm);
  key.color.copy(col('#fff1d6')).lerp(col('#eef4ff'), sm);
  ripple.offset.set(t * 0.02, t * 0.013);
  glitter.forEach((g, i) => { const k = 0.5 + 0.5 * Math.sin(t * 3 + g.userData.ph); g.material.opacity = k * k * (1 - sm) * 0.9; g.scale.setScalar(0.25 + k * 0.25); });

  // snow cover: falls from bar 15, melts on the sunny right side from bar 22
  snowUniforms.uSnow.value = smooth(t2(15), t2(21), t) * 0.92 + smooth(t2(31), t2(35), t) * 0.08;
  snowUniforms.uMelt.value = smooth(t2(22.3), t2(24.5), t) * (1 - smooth(t2(31), t2(35), t));
  snowUniforms.uMeltX.value = 1.0;

  // characters
  const L = lineAt(t);
  const chorus = inChorus(t);
  const speechWho = MOUTH.speech.find((s) => t >= s.t0 && t < s.t1 + 0.2);
  for (const c of Object.values(CHARS)) {
    const singing = (L && L.who === c.name) || (speechWho && speechWho.who === c.name);
    animateChar(c, t, { singing, chorus: chorus && c.root.visible });
  }
  // per-character extras
  gunes.rays.rotation.z = t * 0.25;
  ruzgar.swirls.rotation.z = Math.sin(t * 1.5) * 0.25;
  ruzgar.swirls.children.forEach((s, i) => (s.rotation.z += 0));
  const blowing = (t > t2(6) && t < t2(10)) || (t > t2(18) && t < t2(20));
  if (blowing && !(L && L.who === 'ruzgar') && !chorus) { // puffed "fuu" mouth
    const f = ruzgar.face.userData; f.open.visible = true; f.smile.visible = false; f.open.scale.set(0.55, 0.7, 1);
  }
  kar.crown.rotation.z = Math.sin(t * 1.1) * 0.12;
  ates.outer.children.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 9 + i) * 0.05, 1 + Math.sin(t * 7.3 + i * 2) * 0.1, 1); });
  ates.outer.rotation.z = Math.sin(t * 5.1) * 0.05; ates.inner.scale.set(6, 6 * (1 + Math.sin(t * 11) * 0.15), 6);
  gok.hand.rotation.z = Math.sin(t * 4) * 0.3;
  ruzgar.hair.children.forEach((h, i) => (h.rotation.y = Math.sin(t * 1.8 + i * 0.7) * 0.12));
  gunes.head.rotation.z = Math.sin(t * 0.9) * 0.05;
  // Ateş keeps its distance: a "stay back" wave with both hands in its solo
  if (t > t2(26) && t < t2(27)) for (const a of ates.arms) a.rotation.z = a.userData.side * (1.7 + Math.sin(t * 9) * 0.25);
  // Şimşek: a tiny harmless spark, then a cute "not every time!" head shake
  const sparkT = t2(27, 2.5);
  const sp = t > sparkT ? Math.exp(-(t - sparkT) * 5) * smooth(sparkT, sparkT + 0.05, t) : 0;
  spark.material.opacity = sp; spark.scale.setScalar(0.6 + sp * 0.9);
  simsek.arms[1].userData.hand.getWorldPosition(spark.position); spark.position.y += 0.1; spark.position.z += 0.15;
  if (t > sparkT - 0.4 && t < sparkT + 0.3) { const a = simsek.arms[1]; a.rotation.z = 2.4; }
  if (t > t2(28) && t < t2(29)) {
    const u = (t - t2(28)) / (t2(29) - t2(28));
    simsek.body.rotation.y = Math.sin(u * Math.PI * 6) * 0.45 * Math.sin(u * Math.PI);
    simsek.arms[0].rotation.z = -1.9 + Math.sin(t * 12) * 0.25; // a wagging little hand
  } else simsek.body.rotation.y = 0;
  // Toprak's snow cap grows (bars 15-21), then melts with drips (bars 22-24)
  const capAmt = smooth(t2(15), t2(21), t) * (1 - smooth(t2(22.3), t2(24.2), t)) + smooth(t2(31.5), t2(35), t) * 0.35;
  toprak.cap.visible = capAmt > 0.02;
  const ca = clamp(capAmt * 1.15);
  toprak.cap.scale.set(toprak.capS[0] * (0.7 + ca * 0.3), toprak.capS[1] * ca, toprak.capS[2] * (0.7 + ca * 0.3));
  toprak.cap.position.y = toprak.capY + (1 - ca) * 0.3;
  {
    const on = smooth(t2(22.3), t2(22.8), t) * (1 - smooth(t2(24.3), t2(24.8), t));
    for (let i = 0; i < 10; i++) {
      const per = 0.7, ph = ((t + hash(i) * per) % per) / per;
      const a = (i / 10) * Math.PI * 2;
      dummy.position.set(toprak.root.position.x + Math.cos(a) * 0.7, 1.55 - ph * 1.5, toprak.root.position.z + Math.sin(a) * 0.6 + 0.1);
      dummy.scale.setScalar(on * (1 - ph * 0.3)); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); drips.setMatrixAt(i, dummy.matrix);
    }
    drips.instanceMatrix.needsUpdate = true;
  }
  // the stream fills from Toprak to the lake (bars 23.5-25)
  const fill = smooth(t2(23.6), t2(25.2), t) * (1 - smooth(t2(30), t2(31), t) * 0.0);
  stream.visible = fill > 0.01;
  stream.geometry.setDrawRange(0, Math.floor(fill * STREAM_SEG) * 6);
  streamTex.offset.y = -t * 0.8;

  // steam: rises from the lake (bars 2-6), then the wind carries it up to the cloud as droplets (6-10).
  // The cycle returns as Su sings "Sonra yine yükselirim" (bars 24-26).
  const cloudP = POS.bulut(t);
  for (let i = 0; i < STEAM_N; i++) {
    const life = 4.2;
    const second = i % 3 === 0; // a few rise again at the end of the cycle
    const base = second ? t2(24.2) + hash(i * 3.3) * life : t2(1.6) + hash(i * 1.7) * life;
    const cyc = Math.floor(Math.max(0, t - base) / life);
    const t0 = base + cyc * life;
    const age = t - t0;
    const s = steam[i];
    let vis = t >= base && (second ? t0 < t2(25.6) : t0 < t2(9));
    const u = clamp(age / life);
    const bx = LAKE.x + (hash(i * 5.1) - 0.35) * 7, bz = LAKE.z + 0.5 + hash(i * 6.7) * 4.5;
    let x = bx + Math.sin(age * 1.6 + i) * 0.35, y = -0.1 + age * 1.15, z = bz + Math.cos(age * 1.1 + i) * 0.2;
    const windy = smooth(t2(5.6), t2(6.6), t0 + age * 0.5) * (second ? 0 : 1);
    // wind: carry toward the cloud
    const k = smooth(0.25, 1.0, u) * windy;
    const tx = cloudP[0] + (hash(i * 9.1) - 0.5) * 3.6, ty = cloudP[1] - 0.6 + (hash(i * 2.9) - 0.5) * 1.2, tz = cloudP[2] + 1.0 + (hash(i * 4.4) - 0.5) * 1.2;
    x = lerp(x, tx, k); y = lerp(y, ty, k); z = lerp(z, tz, k);
    const toDrop = smooth(0.45, 0.65, u) * windy; // cold air: vapour becomes tiny droplets
    s.visible = vis;
    s.position.set(x, y, z);
    s.scale.setScalar(0.7 + u * 1.7);
    s.material.opacity = vis ? Math.sin(u * Math.PI) * 0.75 * (1 - toDrop) : 0;
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(vis ? toDrop * 0.12 * (1 - smooth(0.92, 1, u)) : 0);
    dummy.updateMatrix(); droplets.setMatrixAt(i, dummy.matrix);
  }
  droplets.instanceMatrix.needsUpdate = true;

  // ice crystals form inside Bulut (bars 10-12), grow, then join into three snowflakes (12-14)
  const heroP = [V(1.4, 8.3, -9.4), V(2.6, 7.2, -9.2), V(5.9, 8.7, -9.8)];
  for (let i = 0; i < CRY_N; i++) {
    const born = t2(10) + hash(i * 3.3) * 3.2;
    const g = smooth(born, born + 0.6, t);
    const a = hash(i * 7.7) * Math.PI * 2, r = 0.6 + hash(i * 1.9) * 1.8;
    let p = V(cloudP[0] + Math.cos(a) * r * 1.2, cloudP[1] - 0.5 + Math.sin(a) * 0.7, cloudP[2] + 1.15 + hash(i) * 0.5);
    const join = smooth(t2(12.2) + hash(i) * 0.6, t2(13.2) + hash(i) * 0.6, t);
    p.lerp(heroP[i % 3], join);
    const vis = g > 0 && t < t2(14);
    dummy.position.copy(p);
    dummy.rotation.set(0, 0, t * (0.5 + hash(i)) + i);
    dummy.scale.setScalar(vis ? g * (0.05 + 0.04 * smooth(born, born + 1.5, t)) * (1 - join) : 0);
    dummy.updateMatrix(); crystals.setMatrixAt(i, dummy.matrix);
  }
  crystals.instanceMatrix.needsUpdate = true;
  crySparks.forEach((s, i) => {
    const tt = t2(10.3) + i * 0.27; const k = t > tt ? Math.exp(-(t - tt) * 3) : 0;
    s.material.opacity = (t < t2(14)) ? k * 0.9 : 0; s.scale.setScalar(0.3 + k * 0.4);
    const a = hash(i * 7.7) * Math.PI * 2, r = 0.6 + hash(i * 1.9) * 1.8;
    s.position.set(cloudP[0] + Math.cos(a) * r * 1.2, cloudP[1] - 0.5 + Math.sin(a) * 0.7, cloudP[2] + 1.6);
  });
  heroFlakes.forEach((f, i) => {
    const grow = smooth(t2(12.4) + i * 0.3, t2(13.4) + i * 0.3, t);
    const fallU = smooth(t2(14), t2(17), t);
    const p = heroP[i].clone();
    p.x += Math.sin(t * 0.9 + i * 2) * fallU * 1.5; p.y -= fallU * (7 + i); p.z += fallU * (5 + i * 2);
    f.position.copy(p);
    f.rotation.set(Math.sin(t * 0.8 + i) * 0.4, t * 0.5 + i, t * 0.35 + i);
    f.scale.setScalar(grow * 0.75 * (1 - smooth(t2(16), t2(17), t)));
    f.visible = grow > 0.01 && t < t2(17);
  });

  // falling snow (bars 14 → end). On the sunny side near the ground it turns to rain in the melt (22-26).
  const snowOn = smooth(t2(13.6), t2(15), t) * (1 - smooth(t2(25.5), t2(26.5), t) * 0.85) + smooth(t2(30.5), t2(31.5), t) * 0.85;
  const meltOn = smooth(t2(22), t2(22.8), t) * (1 - smooth(t2(25.5), t2(26.5), t));
  const gust = smooth(t2(18), t2(18.6), t) * (1 - smooth(t2(19.5), t2(20.5), t));
  const windX = (t2(18) < t ? 1 : 0) * (Math.min(t, t2(20.5)) - t2(18)) * 1.6;
  let rainI = 0;
  falling.forEach((im, kind) => {
    for (let i = 0; i < FALL_N; i++) {
      const id = kind * FALL_N + i;
      const fallSpd = 0.7 + hash(id * 1.3) * 0.5, h = 13;
      const x0 = (hash(id * 2.7) - 0.5) * 22, z0 = -13 + hash(id * 3.9) * 20;
      let y = h - ((t * fallSpd + hash(id) * h) % h);
      const sway = Math.sin(t * (0.6 + hash(id * 4.1)) + id) * 0.5;
      let x = x0 + sway + windX * (0.6 + hash(id * 8.8) * 0.6) + Math.sin(t * 4 + id) * gust * 0.3;
      x = ((x + 11) % 22 + 22) % 22 - 11;
      const z = z0 + Math.cos(t * 0.5 + id) * 0.3;
      const show = hash(id * 5.5) < snowOn;
      const warmSide = x > 1.2 && z > -6;
      const isRain = show && meltOn > 0.2 && warmSide && y < 3.2;
      dummy.position.set(x, y, z);
      dummy.rotation.set(t * (0.4 + hash(id)) + id, t * 0.7 + id, id);
      const sz = 0.16 + hash(id * 6.6) * 0.14;
      dummy.scale.setScalar(show && !isRain ? sz * (y < 3.2 && warmSide ? 1 - meltOn * smooth(3.2, 2.4, y) : 1) : 0);
      dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
      if (isRain && rainI < rain.count) {
        // rain falls faster: shift along its own faster track within the warm layer
        const ry = 3.2 - (((t * 4.2 + hash(id * 9.9) * 3.2) % 3.2));
        dummy.position.set(x, ry, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1);
        dummy.updateMatrix(); rain.setMatrixAt(rainI++, dummy.matrix);
      }
    }
    im.instanceMatrix.needsUpdate = true;
  });
  for (let i = rainI; i < rain.count; i++) { dummy.scale.setScalar(0); dummy.position.set(0, -50, 0); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix); }
  rain.instanceMatrix.needsUpdate = true;
  warmAir.material.opacity = meltOn * 0.55;
  warmAir.lookAt(camPos.x, warmAir.position.y, camPos.z);

  // sun shafts from Güneş in the sunny scenes
  const shaftOn = (1 - sm) * (smooth(0, 1.5, t) * (1 - smooth(t2(5.5), t2(6.5), t)) + smooth(t2(21.8), t2(22.6), t) * (1 - smooth(t2(25), t2(26), t)) + smooth(t2(29), t2(29.6), t) * (1 - smooth(t2(34), t2(35.5), t)) * 0.7);
  shafts.forEach((s, i) => {
    const P = sunP;
    const dir = V(-P[0] * 0.15 + (i - 2.5) * 1.6, -P[1], 8 - P[2] * 0.4).normalize();
    s.position.set(P[0], P[1], P[2]).addScaledVector(dir, 13);
    s.lookAt(camPos); s.up.set(0, 1, 0);
    // align the long side of the plane with the ray direction (billboard around the ray)
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().negate());
    s.quaternion.copy(q);
    const toCam = camPos.clone().sub(s.position).normalize();
    const n = V(0, 0, 1).applyQuaternion(q);
    const ang = Math.atan2(V(1, 0, 0).applyQuaternion(q).dot(toCam), n.dot(toCam));
    s.rotateY(ang);
    s.material.opacity = shaftOn * (0.07 + 0.04 * Math.sin(t * 0.7 + i * 1.3));
  });

  // out-of-focus flakes in front of the lens (snowy scenes + finale)
  const bOn = smooth(t2(14), t2(15), t) * (1 - smooth(t2(21.5), t2(22.5), t)) + smooth(t2(31), t2(31.8), t);
  bokeh.forEach((s, i) => {
    const per = 6 + hash(i) * 4, ph = ((t + hash(i * 2) * per) % per) / per;
    const zz = -1.3 - hash(i * 3) * 1.4;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * -zz;
    s.position.set((hash(i * 7) - 0.5) * 2 * half * 1.6 + Math.sin(t * 0.8 + i) * 0.15, half * (1.1 - ph * 2.2), zz);
    s.scale.setScalar(0.18 + hash(i * 11) * 0.22);
    s.material.opacity = bOn * 0.85 * Math.sin(ph * Math.PI);
    s.material.rotation = t * 0.3 + i;
  });

  renderer.render(scene, camera);
  return true;
};
window.READY = true;
