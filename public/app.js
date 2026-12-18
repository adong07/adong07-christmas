import * as THREE from './vendor/three.module.min.js';
import { Sound } from './audio.js';

/* =====================================================================
 *  阿东的圣诞屋 —— 前端主程序
 * ===================================================================== */
const $ = (s) => document.querySelector(s);
const TAU = Math.PI * 2;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isMobile = matchMedia('(max-width: 720px)').matches || /Mobi|Android|iPhone/i.test(navigator.userAgent);
const lowEnd = isMobile && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4);
const CID = Math.random().toString(36).slice(2, 12);
const AVATARS = ['🎄','⛄','🦌','🎅','🔔','🍪','⭐','🧦'];
if (!localStorage.getItem('myAvatar')) localStorage.setItem('myAvatar', AVATARS[Math.floor(Math.random()*AVATARS.length)]);
if (!localStorage.getItem('myName')) localStorage.setItem('myName', '访客' + Math.floor(1000 + Math.random()*9000));
const myAvatar = () => localStorage.getItem('myAvatar') || '🎄';
const sound = new Sound();
const ADMIN = (() => {
  const k = new URLSearchParams(location.search).get('admin');
  if (k) localStorage.setItem('adminKey', k);
  return localStorage.getItem('adminKey');
})();
if (ADMIN) document.body.classList.add('admin');
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
const raw = (hex) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);

/* ---------------- 渲染器 ---------------- */
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, lowEnd ? 1.25 : isMobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070302);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 120);
const U = { time: { value: 0 }, scale: { value: 1 } };

/* ---------------- 程序化贴图 ---------------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const speckle = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,230,200'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

const glowTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.6)'); r.addColorStop(0.5, 'rgba(255,255,255,.15)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const wallTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#6e2419'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    g.fillStyle = 'rgba(255,190,130,0.05)'; g.fillRect(x, 0, 30, h);
    g.fillStyle = 'rgba(232,170,80,0.22)'; g.fillRect(x + 31, 0, 2, h); g.fillRect(x + 62, 0, 1, h);
  }
  g.fillStyle = 'rgba(240,185,95,0.20)';
  for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
    const cx = x + 15, cy = y + 16 + ((x / 64) % 2) * 32;
    g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 6, cy); g.lineTo(cx, cy + 9); g.lineTo(cx - 6, cy); g.closePath(); g.fill();
    g.beginPath(); g.arc(cx, cy, 2, 0, TAU); g.fill();
  }
  speckle(g, w, h, 3000, 0.06);
}, true);
const woodTex = canvasTex(512, 512, (g, w, h) => {
  const ph = 64;
  for (let row = 0; row < h / ph; row++) {
    let x = -Math.random() * 200;
    while (x < w) {
      const len = 160 + Math.random() * 260;
      const l = 22 + Math.random() * 10;
      g.fillStyle = `hsl(${20 + Math.random() * 8},${45 + Math.random() * 15}%,${l}%)`;
      g.fillRect(x, row * ph, len, ph);
      for (let k = 0; k < 14; k++) {
        g.strokeStyle = `rgba(30,12,4,${0.08 + Math.random() * 0.15})`; g.lineWidth = 1 + Math.random() * 1.5;
        g.beginPath(); const yy = row * ph + Math.random() * ph; g.moveTo(x, yy);
        for (let s = 0; s <= len; s += 20) g.lineTo(x + s, yy + Math.sin(s * 0.02 + k) * 2.5);
        g.stroke();
      }
      g.fillStyle = 'rgba(15,6,2,.7)'; g.fillRect(x, row * ph, 2, ph);
      x += len;
    }
    g.fillStyle = 'rgba(15,6,2,.8)'; g.fillRect(0, row * ph, w, 2);
  }
}, true);
const panelTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#4a2413'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 128) {
    g.fillStyle = '#3a1b0d'; g.fillRect(x + 12, 14, 104, h - 28);
    g.fillStyle = '#56301a'; g.fillRect(x + 18, 20, 92, h - 40);
    g.strokeStyle = 'rgba(255,200,140,.12)'; g.strokeRect(x + 18, 20, 92, h - 40);
  }
  speckle(g, w, h, 1500, 0.08);
}, true);
const brickTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#4a3b33'; g.fillRect(0, 0, w, h);
  const bh = 32, bw = 64;
  for (let r = 0; r < h / bh; r++) for (let c = -1; c < w / bw + 1; c++) {
    const x = c * bw + (r % 2) * 32, y = r * bh;
    g.fillStyle = `hsl(${8 + Math.random() * 14},${40 + Math.random() * 20}%,${26 + Math.random() * 12}%)`;
    g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
  }
  speckle(g, w, h, 4000, 0.15);
}, true);
const rugTex = canvasTex(512, 512, (g, w) => {
  const c = w / 2;
  const rings = ['#7a1414', '#d4a24a', '#5a0e0e', '#1d4a2a', '#d4a24a', '#8e1b1b', '#e6c98a', '#7a1414'];
  rings.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, c - i * 30, 0, TAU); g.fill(); });
  g.fillStyle = '#e6c98a';
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU; g.beginPath(); g.arc(c + Math.cos(a) * 200, c + Math.sin(a) * 200, 6, 0, TAU); g.fill(); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.save(); g.translate(c + Math.cos(a) * 110, c + Math.sin(a) * 110); g.rotate(a); g.fillRect(-14, -3, 28, 6); g.restore(); }
  speckle(g, w, w, 8000, 0.12);
});
const skyTex = canvasTex(2048, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#01030b'); gr.addColorStop(0.5, '#08122c'); gr.addColorStop(0.75, '#15214a'); gr.addColorStop(1, '#2a3766');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) { const y = Math.random() * h * 0.8; g.fillStyle = `rgba(255,255,255,${Math.random() * (1 - y / h)})`; g.fillRect(Math.random() * w, y, Math.random() < 0.05 ? 3 : 1.5, Math.random() < 0.05 ? 3 : 1.5); }
  const mx = 1480, my = 460;
  const halo = g.createRadialGradient(mx, my, 20, mx, my, 240); halo.addColorStop(0, 'rgba(255,245,210,.35)'); halo.addColorStop(1, 'rgba(255,245,210,0)');
  g.fillStyle = halo; g.fillRect(mx - 240, my - 240, 480, 480);
  const mg = g.createRadialGradient(mx - 10, my - 10, 4, mx, my, 46); mg.addColorStop(0, '#fffdf0'); mg.addColorStop(1, '#e0cf98');
  g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 46, 0, TAU); g.fill();
  g.fillStyle = 'rgba(160,140,100,.25)'; [[-12, -8, 8], [12, 10, 7], [6, -16, 4]].forEach(([dx, dy, r]) => { g.beginPath(); g.arc(mx + dx, my + dy, r, 0, TAU); g.fill(); });
});
const frostTex = canvasTex(256, 256, (g, w, h) => {
  const id = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ex = Math.min(x, w - x) / w, ey = Math.min(y, h - y) / h;
    const e = Math.min(ex, ey);
    let a = Math.max(0, 1 - e * 9) * 0.85 + (y > h * 0.8 ? (y - h * 0.8) / h * 1.5 : 0);
    a *= 0.6 + Math.random() * 0.4;
    const i = (y * w + x) * 4; id.data[i] = 230; id.data[i + 1] = 240; id.data[i + 2] = 255; id.data[i + 3] = clamp(a, 0, 1) * 200;
  }
  g.putImageData(id, 0, 0);
});
const curtainTex = canvasTex(256, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 8; i++) { gr.addColorStop(i / 8, i % 2 ? '#5c0f12' : '#9b1e22'); }
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d4a24a'; g.fillRect(0, h - 18, w, 8);
  speckle(g, w, h, 3000, 0.08);
});
const santaTex = canvasTex(512, 1024, (g) => {
  const body = g.createLinearGradient(0, 420, 0, 1024); body.addColorStop(0, '#4a0a0a'); body.addColorStop(1, '#100202');
  g.fillStyle = body;
  g.beginPath(); g.moveTo(150, 450); g.quadraticCurveTo(256, 405, 362, 450); g.lineTo(470, 1024); g.lineTo(42, 1024); g.closePath(); g.fill();
  [1, -1].forEach((s) => {
    g.save(); g.translate(256, 0); g.scale(s, 1); g.translate(-256, 0);
    g.fillStyle = body; g.beginPath(); g.moveTo(152, 455); g.quadraticCurveTo(60, 600, 78, 830); g.lineTo(122, 836); g.quadraticCurveTo(128, 640, 190, 520); g.fill();
    g.strokeStyle = '#8c8078'; g.lineWidth = 6; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(84 + k * 11, 828); g.quadraticCurveTo(76 + k * 13, 880, 88 + k * 12, 925 + (k % 2) * 14); g.stroke(); }
    g.restore();
  });
  g.fillStyle = '#6d675f'; g.fillRect(236, 520, 40, 504);
  g.beginPath(); g.moveTo(42, 1024); for (let x = 42; x <= 470; x += 20) g.lineTo(x, 975 + Math.sin(x) * 8); g.lineTo(470, 1024); g.fill();
  g.fillStyle = '#080303'; g.fillRect(103, 690, 306, 44);
  g.strokeStyle = '#6b5a2a'; g.lineWidth = 6; g.strokeRect(232, 694, 48, 36);
  const beard = g.createLinearGradient(0, 330, 0, 620); beard.addColorStop(0, '#9c968c'); beard.addColorStop(1, '#4d4840');
  g.fillStyle = beard; g.beginPath(); g.moveTo(170, 320);
  for (let i = 0; i <= 12; i++) { const x = 170 + i * 14; g.lineTo(x, 520 + Math.sin(i * 1.7) * 30 + (i % 2) * 50 + Math.max(0, 6 - Math.abs(i - 6)) * 12); }
  g.lineTo(342, 320); g.closePath(); g.fill();
  const face = g.createRadialGradient(256, 290, 10, 256, 300, 92); face.addColorStop(0, '#b5a191'); face.addColorStop(0.7, '#6b5a4e'); face.addColorStop(1, '#2e241e');
  g.fillStyle = face; g.beginPath(); g.ellipse(256, 305, 82, 92, 0, 0, TAU); g.fill();
  const shade = g.createLinearGradient(0, 220, 0, 330); shade.addColorStop(0, 'rgba(0,0,0,.85)'); shade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = shade; g.fillRect(170, 215, 172, 120);
  g.fillStyle = '#030000';
  g.beginPath(); g.ellipse(220, 300, 28, 20, -0.25, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(292, 300, 28, 20, 0.25, 0, TAU); g.fill();
  g.shadowColor = '#ff0000'; g.shadowBlur = 25; g.fillStyle = '#ff1a1a';
  g.beginPath(); g.arc(222, 301, 7, 0, TAU); g.fill(); g.beginPath(); g.arc(290, 301, 7, 0, TAU); g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#0a0000'; g.beginPath(); g.moveTo(190, 358); g.quadraticCurveTo(256, 430, 322, 358); g.quadraticCurveTo(256, 395, 190, 358); g.fill();
  g.fillStyle = '#8f877a';
  for (let i = 0; i < 9; i++) { const x = 206 + i * 12.5, y = 368 + Math.sin((i / 8) * Math.PI) * 18; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.lineTo(x, y + 11); g.fill(); }
  g.strokeStyle = '#7d776d'; g.lineWidth = 12;
  g.beginPath(); g.moveTo(256, 352); g.quadraticCurveTo(215, 340, 182, 365); g.stroke();
  g.beginPath(); g.moveTo(256, 352); g.quadraticCurveTo(297, 340, 330, 365); g.stroke();
  g.fillStyle = '#4e0b0b'; g.beginPath(); g.moveTo(166, 262); g.quadraticCurveTo(200, 110, 300, 120); g.quadraticCurveTo(380, 130, 400, 225); g.lineTo(380, 232); g.quadraticCurveTo(350, 180, 340, 262); g.closePath(); g.fill();
  g.fillStyle = '#857f74'; g.beginPath(); g.roundRect ? g.roundRect(156, 240, 200, 44, 20) : g.rect(156, 240, 200, 44); g.fill();
  g.beginPath(); g.arc(398, 236, 22, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.35})`; g.fillRect(Math.random() * 512, Math.random() * 1024, 3, 3); }
  const dark = g.createLinearGradient(0, 0, 0, 1024); dark.addColorStop(0, 'rgba(0,0,0,0)'); dark.addColorStop(0.6, 'rgba(0,0,0,.2)'); dark.addColorStop(1, 'rgba(0,0,0,.8)');
  g.fillStyle = dark; g.fillRect(0, 0, 512, 1024);
});
function textTex(w, h, draw) { return canvasTex(w, h, draw); }

/* ---------------- 粒子着色器 ---------------- */
const VERT = `
uniform float uTime, uScale, uShake, uMode, uBright;
attribute float size; attribute float phase; attribute float kind;
attribute vec3 color;
varying vec3 vColor;
vec3 hsv2rgb(vec3 c){ vec4 K=vec4(1.,2./3.,1./3.,3.); vec3 p=abs(fract(c.xxx+K.xyz)*6.-K.www); return c.z*mix(K.xxx,clamp(p-K.xxx,0.,1.),c.y); }
void main(){
  vec3 p = position; vec3 col = color; float tw = 1.0;
  if (kind > 3.5) {
    float h = fract(phase*7.31 + uTime*0.035);
    float ang = phase*6.2831 + uTime*0.5 + h*9.0;
    float r = 2.7*(1.0-h) + 0.45;
    p = vec3(cos(ang)*r, 0.5 + h*6.3, sin(ang)*r);
    col *= sin(h*3.14159);
  }
  float hg = clamp(p.y/7.0, 0.0, 1.0) * uShake;
  p.x += hg * sin(uTime*28.0 + phase*40.0) * 0.14;
  p.z += hg * cos(uTime*23.0 + phase*31.0) * 0.14;
  if (kind < 0.5) {
    tw = 0.85 + 0.15*sin(uTime*1.7 + phase*50.0);
    float lum = dot(col, vec3(0.3,0.59,0.11));
    if (uMode > 0.5 && uMode < 1.5) col = vec3(1.0,0.7,0.25)*lum*2.0;
    else if (uMode > 1.5 && uMode < 2.5) col = vec3(0.5,0.78,1.0)*lum*2.0;
    else if (uMode > 2.5) col = hsv2rgb(vec3(fract(p.y*0.12 - uTime*0.15 + atan(p.z,p.x)*0.159), 0.8, lum*2.4));
  } else if (kind < 1.5) { tw = 0.75 + 0.35*sin(uTime*2.2 + phase*20.0); }
  else if (kind < 2.5) { tw = 0.3 + 0.95*pow(0.5+0.5*sin(uTime*3.0 + phase*60.0), 2.0); }
  vColor = col * tw * uBright;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float s = size * ((kind > 1.5 && kind < 2.5) ? (0.7 + 0.45*tw) : 1.0);
  gl_PointSize = max(1.0, s * uScale / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying vec3 vColor;
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d); a *= a;
  gl_FragColor = vec4(vColor, a);
}`;
function glowMat(opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.time, uScale: U.scale, uShake: { value: 0 }, uMode: { value: 0 }, uBright: { value: opts.bright ?? 1 } },
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: opts.normal ? THREE.NormalBlending : THREE.AdditiveBlending
  });
}
class PB {
  constructor() { this.p = []; this.c = []; this.s = []; this.ph = []; this.k = []; }
  add(x, y, z, col, s, k = 0, ph = Math.random()) { this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.s.push(s); this.k.push(k); this.ph.push(ph); }
  build(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(this.s, 1));
    g.setAttribute('phase', new THREE.Float32BufferAttribute(this.ph, 1));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(this.k, 1));
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; return pts;
  }
}
// 动态粒子系统(火、雪、烟花)
function dynPoints(n, kind, mat) {
  const pb = new PB(); const black = new THREE.Color(0, 0, 0);
  for (let i = 0; i < n; i++) pb.add(0, -100, 0, black, 0, kind);
  const pts = pb.build(mat);
  pts.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  pts.geometry.attributes.color.setUsage(THREE.DynamicDrawUsage);
  pts.geometry.attributes.size.setUsage(THREE.DynamicDrawUsage);
  return pts;
}

/* =====================================================================
 *  房间
 * ===================================================================== */
const ROOM = { x0: -9, x1: 9, z0: -7, z1: 9, h: 8.5 };
const WIN = { x0: 3.0, x1: 6.2, y0: 2.3, y1: 5.9, cx: 4.6, cy: 4.1 };
const FIRE = { x: -4.6, z: -6.5 };

const std = (o) => new THREE.MeshStandardMaterial(o);
const mWall = std({ map: wallTex, bumpMap: wallTex, bumpScale: 0.35, roughness: 0.88 });
const mWood = std({ color: 0x3b1d0e, roughness: 0.7 });
const mDarkWood = std({ color: 0x24110a, roughness: 0.8 });
const mCream = std({ color: 0xe9dcc4, roughness: 0.6 });
const mGold = std({ color: 0xd4a24a, roughness: 0.3, metalness: 0.8 });

function box(w, h, d, mat, x, y, z, parent = scene) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
function wallPiece(x0, x1, y0, y1, mat, tile = 2.4) {
  const w = x1 - x0, h = y1 - y0;
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * w) / tile, (y0 + uv.getY(i) * h) / tile);
  const m = new THREE.Mesh(geo, mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); return m;
}
function repTex(t, rx, ry) { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; }

(function buildRoom() {
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, CZ = (ROOM.z0 + ROOM.z1) / 2;
  // 后墙(开窗)
  const back = new THREE.Group(); back.position.z = ROOM.z0; scene.add(back);
  [[ROOM.x0, WIN.x0, 0, ROOM.h], [WIN.x1, ROOM.x1, 0, ROOM.h], [WIN.x0, WIN.x1, 0, WIN.y0], [WIN.x0, WIN.x1, WIN.y1, ROOM.h]]
    .forEach(([a, b, c, d]) => back.add(wallPiece(a, b, c, d, mWall)));
  // 左右前墙
  const left = wallPiece(-D / 2, D / 2, 0, ROOM.h, mWall); left.rotation.y = Math.PI / 2; left.position.set(ROOM.x0, ROOM.h / 2, CZ); scene.add(left);
  const right = wallPiece(-D / 2, D / 2, 0, ROOM.h, mWall); right.rotation.y = -Math.PI / 2; right.position.set(ROOM.x1, ROOM.h / 2, CZ); scene.add(right);
  const front = wallPiece(-W / 2, W / 2, 0, ROOM.h, mWall); front.rotation.y = Math.PI; front.position.set(0, ROOM.h / 2, ROOM.z1); scene.add(front);
  // 地板 / 天花板
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), std({ map: repTex(woodTex, 3, 3), bumpMap: repTex(woodTex, 3, 3), bumpScale: 0.5, roughness: 0.42 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, CZ); scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), std({ color: 0x2a160c, roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, ROOM.h, CZ); scene.add(ceil);
  [-4.5, -1, 2.5, 6].forEach((z) => box(W, 0.35, 0.4, mDarkWood, 0, ROOM.h - 0.17, z));
  // 护墙板 + 腰线 + 顶线
  const pT = (len) => std({ map: repTex(panelTex, len / 2.4, 1), roughness: 0.7 });
  box(W, 1.5, 0.05, pT(W), 0, 0.75, ROOM.z0 + 0.03);
  box(W, 1.5, 0.05, pT(W), 0, 0.75, ROOM.z1 - 0.03);
  box(0.05, 1.5, D, pT(D), ROOM.x0 + 0.03, 0.75, CZ);
  box(0.05, 1.5, D, pT(D), ROOM.x1 - 0.03, 0.75, CZ);
  [[W, 0.09, 0.1, 0, ROOM.z0 + 0.05], [W, 0.09, 0.1, 0, ROOM.z1 - 0.05]].forEach(([w, h, d, x, z]) => { box(w, h, d, mWood, x, 1.52, z); box(w, 0.18, 0.14, mWood, x, ROOM.h - 0.09, z); });
  [[ROOM.x0 + 0.05], [ROOM.x1 - 0.05]].forEach(([x]) => { box(0.1, 0.09, D, mWood, x, 1.52, CZ); box(0.14, 0.18, D, mWood, x, ROOM.h - 0.09, CZ); });
  // 地毯
  const rug = new THREE.Mesh(new THREE.CircleGeometry(4.3, 64), std({ map: rugTex, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.y = 0.012; scene.add(rug);
  // 前门
  box(1.8, 3.2, 0.12, std({ color: 0x5a2c14, roughness: 0.6 }), 0, 1.6, ROOM.z1 - 0.07);
  box(0.12, 0.12, 0.1, mGold, 0.65, 1.5, ROOM.z1 - 0.16);
})();

/* ---------------- 壁炉 ---------------- */
const brick = std({ map: brickTex, bumpMap: brickTex, bumpScale: 0.7, roughness: 0.95 });
const fireGroup = new THREE.Group(); fireGroup.position.set(FIRE.x, 0, 0); scene.add(fireGroup);
box(0.8, 1.8, 1.0, brick, -1.5, 0.9, -6.5, fireGroup);
box(0.8, 1.8, 1.0, brick, 1.5, 0.9, -6.5, fireGroup);
box(3.8, 1.2, 1.0, brick, 0, 2.4, -6.5, fireGroup);
box(2.2, 1.8, 0.05, std({ color: 0x0b0503, roughness: 1 }), 0, 0.9, -6.97, fireGroup);
box(0.05, 1.8, 1.0, std({ color: 0x140805 }), -1.09, 0.9, -6.5, fireGroup);
box(0.05, 1.8, 1.0, std({ color: 0x140805 }), 1.09, 0.9, -6.5, fireGroup);
box(4.5, 0.2, 1.35, mWood, 0, 3.08, -6.38, fireGroup);
box(4.4, 0.12, 1.7, std({ color: 0x3d3634, roughness: 0.8 }), 0, 0.06, -6.15, fireGroup);
const logMat = std({ color: 0x3a2214, roughness: 1 });
[[-0.35, 0.22, 0.4], [0.35, 0.22, -0.4], [0, 0.42, 0.1]].forEach(([x, y, r]) => {
  const l = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.5, 10), logMat); l.rotation.z = Math.PI / 2; l.rotation.y = r; l.position.set(x, y, -6.5); fireGroup.add(l);
});
const ember = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.8), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff5a10, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
ember.position.set(0, 0.35, -6.9); fireGroup.add(ember);
// 袜子
function stockingTex(col, name) {
  return canvasTex(128, 256, (g) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(30, 40); g.lineTo(90, 40); g.lineTo(92, 170); g.quadraticCurveTo(96, 240, 30, 236); g.quadraticCurveTo(4, 232, 8, 212); g.quadraticCurveTo(14, 192, 34, 180); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 60; y < 230; y += 22) g.fillRect(10, y, 90, 6);
    g.fillStyle = '#f5f0e6'; g.fillRect(22, 8, 76, 40);
    g.fillStyle = '#9b1e22'; g.font = 'bold 22px "STKaiti","KaiTi",serif'; g.textAlign = 'center'; g.fillText(name, 60, 36);
  });
}
[['#d6343a', '阿东', -1.35], ['#238547', '朋友', 0], ['#d6343a', '你', 1.35]].forEach(([c, n, x]) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 1.04), new THREE.MeshStandardMaterial({ map: stockingTex(c, n), transparent: true, roughness: 0.75, emissive: 0x331208, emissiveIntensity: 0.25, alphaTest: 0.1 }));
  m.position.set(x, 2.52, -5.76); m.rotation.z = rand(-0.06, 0.06); fireGroup.add(m);
});
// 蜡烛
const candleFlames = [];
[[-1.9, 0.35], [-1.6, 0.5], [1.75, 0.42]].forEach(([x, h]) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 12), std({ color: 0xf3ead8, roughness: 0.5, emissive: 0x442200, emissiveIntensity: 0.3 }));
  c.position.set(x, 3.18 + h / 2, -6.2); fireGroup.add(c);
  const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa040, blending: THREE.AdditiveBlending, depthWrite: false }));
  f.position.set(x, 3.18 + h + 0.08, -6.2); f.scale.set(0.22, 0.32, 1); fireGroup.add(f); candleFlames.push(f);
});
// 木柴堆 + 扶手椅 + 小桌
(function decor() {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3 - r; c++) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.0, 10), logMat);
    l.rotation.x = Math.PI / 2; l.position.set(-7.9 + c * 0.3 + r * 0.15, 0.14 + r * 0.25, -6.0); scene.add(l);
  }
  const chair = new THREE.Group(); chair.position.set(-6.6, 0, -2.3); chair.rotation.y = 2.55; scene.add(chair);
  const fab = std({ color: 0x7a2a1e, roughness: 0.95 });
  box(1.4, 0.4, 1.3, fab, 0, 0.55, 0, chair);
  box(1.4, 1.4, 0.3, fab, 0, 1.2, -0.55, chair);
  box(0.28, 0.65, 1.3, fab, -0.7, 0.85, 0, chair);
  box(0.28, 0.65, 1.3, fab, 0.7, 0.85, 0, chair);
  box(1.0, 0.18, 0.9, std({ color: 0xc9a76a, roughness: 1 }), 0, 0.82, 0.08, chair);
  [[-0.6, -0.55], [0.6, -0.55], [-0.6, 0.55], [0.6, 0.55]].forEach(([x, z]) => box(0.1, 0.35, 0.1, mDarkWood, x, 0.17, z, chair));
  const table = new THREE.Group(); table.position.set(-7.9, 0, -3.8); scene.add(table);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 24), mWood); top.position.y = 0.85; table.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.85, 10), mWood); leg.position.y = 0.42; table.add(leg);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.18, 16), std({ color: 0xc0392b, roughness: 0.4 })); mug.position.set(0.1, 0.97, 0); table.add(mug);
  const coco = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), std({ color: 0x4a2412 })); coco.rotation.x = -Math.PI / 2; coco.position.set(0.1, 1.05, 0); table.add(coco);
})();

/* ---------------- 窗户 + 窗外 ---------------- */
(function buildWindow() {
  const z = ROOM.z0, w = WIN.x1 - WIN.x0, h = WIN.y1 - WIN.y0;
  box(0.18, h + 0.36, 0.5, mCream, WIN.x0 - 0.09, WIN.cy, z);
  box(0.18, h + 0.36, 0.5, mCream, WIN.x1 + 0.09, WIN.cy, z);
  box(w + 0.36, 0.18, 0.5, mCream, WIN.cx, WIN.y1 + 0.09, z);
  box(w + 0.7, 0.12, 0.65, mCream, WIN.cx, WIN.y0 - 0.06, z + 0.12);
  box(0.07, h, 0.08, mCream, WIN.cx, WIN.cy, z - 0.1);
  box(w, 0.07, 0.08, mCream, WIN.cx, WIN.cy + 0.3, z - 0.1);
  box(w, 0.1, 0.35, std({ color: 0xf4f8ff, roughness: 1 }), WIN.cx, WIN.y0 + 0.05, z - 0.3);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: frostTex, transparent: true, depthWrite: false, opacity: 0.8 }));
  glass.position.set(WIN.cx, WIN.cy, z - 0.08); glass.renderOrder = 5; scene.add(glass);
  // 窗帘
  [[WIN.x0 - 0.55, 1], [WIN.x1 + 0.55, -1]].forEach(([x, s]) => {
    const cGeo = new THREE.PlaneGeometry(1.3, 5.6, 28, 1);
    { const cp = cGeo.attributes.position; for (let vi = 0; vi < cp.count; vi++) { const vx = cp.getX(vi), vy = cp.getY(vi); cp.setZ(vi, Math.sin(vx * 16) * 0.055 * (0.55 + 0.45 * (2.8 - vy) / 5.6)); } cGeo.computeVertexNormals(); }
    const c = new THREE.Mesh(cGeo, std({ map: curtainTex, roughness: 0.95, side: THREE.DoubleSide }));
    c.position.set(x, 4.3, z + 0.3); scene.add(c);
    const tie = box(0.2, 0.12, 0.12, mGold, x + 0.15 * s, 3.1, z + 0.38);
  });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, w + 3, 12), mGold); rod.rotation.z = Math.PI / 2; rod.position.set(WIN.cx, 7.15, z + 0.35); scene.add(rod);
  const val = new THREE.Mesh(new THREE.PlaneGeometry(w + 2.8, 0.6), std({ map: curtainTex, roughness: 0.95 })); val.position.set(WIN.cx, 6.85, z + 0.4); scene.add(val);
  // 窗外
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ map: skyTex, fog: false })); sky.position.set(0, 15, -45); scene.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 40), new THREE.MeshBasicMaterial({ color: 0x7d8bb0 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -27.2); scene.add(ground);
  const pineMat = new THREE.MeshBasicMaterial({ color: 0x07131e }), capMat = new THREE.MeshBasicMaterial({ color: 0x2d3f5e });
  for (let i = 0; i < 24; i++) {
    const x = rand(-4, 20), zz = rand(-15, -40), s = rand(1.1, 2.2);
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.85 * s, 2.8 * s, 8), pineMat); p.position.set(x, 1.4 * s, zz); scene.add(p);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32 * s, 0.75 * s, 8), capMat); cap.position.set(x, 2.8 * s - 0.36 * s, zz); scene.add(cap);
  }
  for (let i = 0; i < 6; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: 0x9aa8cc }));
    d.scale.set(rand(1.5, 3), rand(0.4, 0.8), rand(1, 2)); d.position.set(rand(1, 9), 0, rand(-8.5, -14)); scene.add(d);
  }
})();

/* ---------------- 墙上装饰：牌匾、横幅、花环 ---------------- */
(function wallDecor() {
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.43), std({
    roughness: 0.6, map: textTex(1024, 384, (g, w, h) => {
      g.fillStyle = '#4a2412'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d4a24a'; g.lineWidth = 14; g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 3; g.strokeRect(36, 36, w - 72, h - 72);
      g.fillStyle = '#f3cf7a'; g.textAlign = 'center'; g.shadowColor = 'rgba(255,170,60,.8)'; g.shadowBlur = 20;
      g.font = 'bold 128px "STKaiti","KaiTi","Kaiti SC",serif'; g.fillText('阿东的圣诞屋', w / 2, 200);
      g.font = 'italic 50px Georgia,serif'; g.shadowBlur = 8; g.fillText('~ Merry Christmas 2026 ~', w / 2, 300);
    })
  }));
  plaque.rotation.y = Math.PI / 2; plaque.position.set(ROOM.x0 + 0.06, 4.7, 1.2); scene.add(plaque);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.2), new THREE.MeshStandardMaterial({
    transparent: true, roughness: 0.8, alphaTest: 0.05, map: textTex(2048, 352, (g, w) => {
      const letters = 'MERRY★XMAS'.split(''); const n = letters.length, step = w / n;
      g.strokeStyle = '#d9c9a0'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 20); g.quadraticCurveTo(w / 2, 90, w, 20); g.stroke();
      letters.forEach((L, i) => {
        const cx = step * (i + 0.5), t = (i + 0.5) / n, y = 20 + 4 * t * (1 - t) * 70;
        g.fillStyle = ['#b3262b', '#1e6b3a', '#d4a24a'][i % 3];
        g.beginPath(); g.moveTo(cx - step * 0.42, y); g.lineTo(cx + step * 0.42, y); g.lineTo(cx, y + 260); g.closePath(); g.fill();
        g.fillStyle = '#fff4dc'; g.font = 'bold 110px Georgia,serif'; g.textAlign = 'center'; g.fillText(L, cx, y + 140);
      });
    })
  }));
  banner.rotation.y = -Math.PI / 2; banner.position.set(ROOM.x1 - 0.08, 6.4, 0.5); scene.add(banner);
  // 粒子花环
  const pb = new PB(); const cx = FIRE.x, cy = 5.0, cz = ROOM.z0 + 0.12;
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * TAU, rr = 0.72 + (Math.random() - 0.5) * 0.3, zz = (Math.random() - 0.5) * 0.15;
    pb.add(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, cz + zz, new THREE.Color().setHSL(rand(0.28, 0.38), 0.7, rand(0.1, 0.26)), rand(0.05, 0.09), 0);
  }
  for (let i = 0; i < 26; i++) { const a = Math.random() * TAU; pb.add(cx + Math.cos(a) * 0.75, cy + Math.sin(a) * 0.75, cz + 0.1, raw(0xff2a2a), 0.12, 1); }
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; pb.add(cx + Math.cos(a) * 0.72, cy + Math.sin(a) * 0.72, cz + 0.12, raw(0xffd27a), 0.1, 2); }
  scene.add(pb.build(glowMat()));
  const bow = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshStandardMaterial({
    transparent: true, alphaTest: 0.1, map: textTex(128, 96, (g) => {
      g.fillStyle = '#c0161c';
      g.beginPath(); g.ellipse(36, 40, 30, 20, -0.3, 0, TAU); g.fill(); g.beginPath(); g.ellipse(92, 40, 30, 20, 0.3, 0, TAU); g.fill();
      g.fillRect(50, 46, 10, 46); g.fillRect(68, 46, 10, 46); g.fillStyle = '#8e0f12'; g.beginPath(); g.arc(64, 42, 12, 0, TAU); g.fill();
    })
  }));
  bow.position.set(cx, cy - 0.72, cz + 0.15); scene.add(bow);
  // 壁炉台花环
  const gb = new PB();
  for (let i = 0; i < 700; i++) {
    const t = Math.random(), sw = (t * 3) % 1, x = FIRE.x - 2.2 + t * 4.4, y = 3.0 - Math.sin(sw * Math.PI) * 0.35;
    gb.add(x + rand(-0.05, 0.05), y + rand(-0.09, 0.09), -5.68 + rand(-0.06, 0.06), new THREE.Color().setHSL(rand(0.28, 0.38), 0.7, rand(0.1, 0.25)), rand(0.05, 0.09), 0);
  }
  for (let i = 0; i < 36; i++) { const t = i / 36, sw = (t * 3) % 1; gb.add(FIRE.x - 2.2 + t * 4.4, 3.0 - Math.sin(sw * Math.PI) * 0.35, -5.6, raw([0xff4040, 0xffd060, 0x60b0ff][i % 3]), 0.11, 2); }
  scene.add(gb.build(glowMat()));
})();

/* ---------------- 墙顶彩灯 ---------------- */
(function stringLights() {
  const pb = new PB(); const cols = [0xff3b3b, 0x3bff6a, 0xffcc33, 0x3fa9ff, 0xff6fb5].map(raw);
  const runs = [
    [[ROOM.x0 + 0.3, ROOM.z0 + 0.15], [ROOM.x1 - 0.3, ROOM.z0 + 0.15]],
    [[ROOM.x0 + 0.15, ROOM.z0 + 0.3], [ROOM.x0 + 0.15, ROOM.z1 - 0.3]],
    [[ROOM.x1 - 0.15, ROOM.z0 + 0.3], [ROOM.x1 - 0.15, ROOM.z1 - 0.3]],
    [[ROOM.x0 + 0.3, ROOM.z1 - 0.15], [ROOM.x1 - 0.3, ROOM.z1 - 0.15]]
  ];
  const wireMat = new THREE.LineBasicMaterial({ color: 0x0f2a12 });
  let k = 0;
  runs.forEach(([a, b]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); const swags = Math.round(len / 2.3);
    const n = Math.round(len / 0.24);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = (t * swags) % 1;
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = 8.05 - 4 * s * (1 - s) * 0.45;
      pts.push(new THREE.Vector3(x, y + 0.03, z));
      pb.add(x, y, z, cols[k++ % cols.length], 0.14, 2);
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  });
  scene.add(pb.build(glowMat()));
})();


/* =====================================================================
 *  真实场景层 (GPT-6.3 方案: 接触阴影/AO/线脚/家具/窗外景深)
 * ===================================================================== */
scene.fog = new THREE.Fog(0x101a33, 20, 75);
const shadowTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(0.55, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
function contactShadow(x, z, w, d, op = 0.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); m.renderOrder = 1; scene.add(m); return m;
}
contactShadow(0, 0, 6.4, 6.4, 0.55);            // 树底
contactShadow(-6.6, -2.3, 2.6, 2.4, 0.5);       // 扶手椅
contactShadow(-7.9, -3.8, 1.3, 1.3, 0.45);      // 小桌
contactShadow(FIRE.x, -6.0, 5.4, 2.4, 0.5);     // 壁炉
contactShadow(-7.6, -6.0, 1.8, 1.4, 0.45);      // 木柴堆
contactShadow(7.6, 2.5, 3.4, 2.2, 0.5);         // 沙发(下方新增)
contactShadow(8.2, -3.5, 1.6, 3.6, 0.45);       // 书架
// 墙角/踢脚 AO 暗带(烘焙感)
(function aoStrips() {
  const grad = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const mat = new THREE.MeshBasicMaterial({ map: grad, transparent: true, depthWrite: false });
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, CZ = (ROOM.z0 + ROOM.z1) / 2;
  const mk = (w, x, y, z, ry, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.85), mat); m.position.set(x, y, z); m.rotation.y = ry; m.rotation.x = rx; m.renderOrder = 2; scene.add(m); };
  mk(W, 0, 0.42, ROOM.z0 + 0.06, 0); mk(W, 0, 0.42, ROOM.z1 - 0.06, Math.PI);
  mk(D, ROOM.x0 + 0.06, 0.42, CZ, Math.PI / 2); mk(D, ROOM.x1 - 0.06, 0.42, CZ, -Math.PI / 2);
})();
// 踢脚线 + 叠级顶线 + 墙角柱
(function trim() {
  const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, CZ = (ROOM.z0 + ROOM.z1) / 2;
  const mSkirt = std({ color: 0xe3d3b8, roughness: 0.55 });
  box(W, 0.22, 0.06, mSkirt, 0, 0.11, ROOM.z0 + 0.04); box(W, 0.22, 0.06, mSkirt, 0, 0.11, ROOM.z1 - 0.04);
  box(0.06, 0.22, D, mSkirt, ROOM.x0 + 0.04, 0.11, CZ); box(0.06, 0.22, D, mSkirt, ROOM.x1 - 0.04, 0.11, CZ);
  [[0.34, 0.1], [0.22, 0.2], [0.12, 0.3]].forEach(([h, dep], i) => {
    const y = ROOM.h - 0.42 + i * 0.15;
    box(W, h * 0.5, dep, mCream, 0, y, ROOM.z0 + dep / 2); box(W, h * 0.5, dep, mCream, 0, y, ROOM.z1 - dep / 2);
    box(dep, h * 0.5, D, mCream, ROOM.x0 + dep / 2, y, CZ); box(dep, h * 0.5, D, mCream, ROOM.x1 - dep / 2, y, CZ);
  });
  [[ROOM.x0 + 0.14, ROOM.z0 + 0.14], [ROOM.x1 - 0.14, ROOM.z0 + 0.14], [ROOM.x0 + 0.14, ROOM.z1 - 0.14], [ROOM.x1 - 0.14, ROOM.z1 - 0.14]]
    .forEach(([x, z]) => { box(0.28, ROOM.h, 0.28, mDarkWood, x, ROOM.h / 2, z); box(0.4, 0.3, 0.4, mWood, x, ROOM.h - 0.55, z); box(0.4, 0.3, 0.4, mWood, x, 0.35, z); });
})();
// 前门细节: 门套/六格门板/黄铜把手/门上花环
(function doorDetail() {
  const z = ROOM.z1;
  box(0.22, 3.5, 0.18, mCream, -1.02, 1.75, z - 0.08); box(0.22, 3.5, 0.18, mCream, 1.02, 1.75, z - 0.08);
  box(2.26, 0.24, 0.18, mCream, 0, 3.42, z - 0.08);
  const mPanel = std({ color: 0x4a2210, roughness: 0.6 });
  [-0.42, 0.42].forEach((x) => [2.55, 1.65, 0.75].forEach((y) => { box(0.62, 0.72, 0.05, mPanel, x, y, z - 0.15); box(0.5, 0.6, 0.03, mWood, x, y, z - 0.18); }));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), mGold); knob.position.set(0.68, 1.5, z - 0.24); scene.add(knob);
  box(0.16, 0.34, 0.04, mGold, 0.68, 1.5, z - 0.15);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.11, 10, 28), std({ color: 0x1d4a2a, roughness: 1 }));
  ring.position.set(0, 2.6, z - 0.24); scene.add(ring);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), std({ color: 0xc0161c, roughness: 0.35 })); b.position.set(Math.cos(a) * 0.34, 2.6 + Math.sin(a) * 0.34, z - 0.33); scene.add(b); }
})();
// 窗户细节: 进深窗洞/多格窗棂/窗台托架/窗帘褶皱
(function windowDetail() {
  const z = ROOM.z0, w = WIN.x1 - WIN.x0, h = WIN.y1 - WIN.y0;
  box(0.1, h, 0.55, mCream, WIN.x0 + 0.05, WIN.cy, z - 0.22); box(0.1, h, 0.55, mCream, WIN.x1 - 0.05, WIN.cy, z - 0.22);
  box(w, 0.1, 0.55, mCream, WIN.cx, WIN.y1 - 0.05, z - 0.22);
  [WIN.x0 + w / 4, WIN.x0 + w * 3 / 4].forEach((x) => box(0.055, h, 0.06, mCream, x, WIN.cy, z - 0.12));
  [WIN.y0 + h / 4, WIN.y0 + h * 3 / 4].forEach((y) => box(w, 0.055, 0.06, mCream, WIN.cx, y, z - 0.12));
  [-1.3, 0, 1.3].forEach((dx) => box(0.14, 0.3, 0.4, mWood, WIN.cx + dx, WIN.y0 - 0.27, z + 0.18));
  // 窗台小盆栽+蜡烛
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 12), std({ color: 0xa84a2a, roughness: 0.8 }));
  pot.position.set(WIN.x0 + 0.45, WIN.y0 + 0.12, z + 0.15); scene.add(pot);
  const plant = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 10), std({ color: 0x1e5a30, roughness: 1 }));
  plant.position.set(WIN.x0 + 0.45, WIN.y0 + 0.5, z + 0.15); scene.add(plant);
})();
// 壁炉结构: 烟囱墙/拱形砖边/铸铁栅栏/炉台石板/搁板托架/灰烬
(function fireplaceDetail() {
  const g = fireGroup;
  const chimney = box(3.2, ROOM.h - 3.0, 0.75, brick, 0, (ROOM.h + 3.0) / 2, -6.62, g);
  chimney.material = std({ map: repTex(brickTex, 2, 2), roughness: 0.95, bumpMap: brickTex, bumpScale: 0.6 });
  for (let i = 0; i < 9; i++) { const a = Math.PI * (i / 8); const b = box(0.34, 0.22, 0.18, brick, Math.cos(a) * 1.28, 1.78 + Math.sin(a) * 0.42, -5.95, g); b.rotation.z = a - Math.PI / 2; }
  const iron = std({ color: 0x1a1a1c, roughness: 0.45, metalness: 0.85 });
  for (let i = 0; i < 7; i++) { const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.85, 8), iron); bar.position.set(-0.75 + i * 0.25, 0.45, -5.92); g.add(bar); }
  [0.14, 0.82].forEach((y) => { const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), iron); rail.rotation.z = Math.PI / 2; rail.position.set(0, y, -5.92); g.add(rail); });
  [-1.8, 1.8].forEach((x) => box(0.22, 0.42, 0.9, mDarkWood, x, 2.82, -6.42, g));
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), std({ color: 0x5a534c, roughness: 1 }));
  ash.rotation.x = -Math.PI / 2; ash.scale.set(1.25, 0.55, 1); ash.position.set(0, 0.14, -6.45); g.add(ash);
  for (let i = 0; i < 4; i++) box(1.05, 0.035, 1.6, std({ color: i % 2 ? 0x4a4440 : 0x3d3835, roughness: 0.65 }), -1.62 + i * 1.08, 0.135, -6.12, g);
  // 壁炉工具架
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 8), iron); stand.position.set(2.35, 0.52, -5.9); g.add(stand);
  [-0.12, 0, 0.12].forEach((dx, i) => { const tool = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 8), iron); tool.position.set(2.35 + dx, 0.48, -5.82); tool.rotation.z = dx * 1.4; g.add(tool); });
})();
// 书架(右墙)+书本 InstancedMesh
(function bookshelf() {
  const g = new THREE.Group(); g.position.set(8.55, 0, -3.5); g.rotation.y = -Math.PI / 2; scene.add(g);
  box(3.2, 4.6, 0.12, mDarkWood, 0, 2.3, -0.28, g);
  box(0.14, 4.6, 0.65, mWood, -1.58, 2.3, 0, g); box(0.14, 4.6, 0.65, mWood, 1.58, 2.3, 0, g);
  box(3.3, 0.16, 0.72, mWood, 0, 4.66, 0, g); box(3.3, 0.3, 0.72, mWood, 0, 0.15, 0, g);
  const shelves = [0.32, 1.18, 2.04, 2.9, 3.76];
  shelves.forEach((y) => box(3.05, 0.08, 0.6, mWood, 0, y, 0, g));
  const bookGeo = new THREE.BoxGeometry(1, 1, 1);
  const bookMat = std({ roughness: 0.85 });
  const books = new THREE.InstancedMesh(bookGeo, bookMat, 110);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  let idx = 0;
  shelves.forEach((sy) => {
    let x = -1.42;
    while (x < 1.35 && idx < 110) {
      if (Math.random() < 0.12) { x += rand(0.15, 0.4); continue; }
      const bw = rand(0.05, 0.1), bh = rand(0.5, 0.74), bd = rand(0.34, 0.46);
      e.set(0, 0, Math.random() < 0.06 ? rand(-0.12, 0.12) : 0); q.setFromEuler(e);
      mtx.compose(new THREE.Vector3(x + bw / 2, sy + 0.04 + bh / 2, rand(-0.04, 0.04)), q, new THREE.Vector3(bw, bh, bd));
      books.setMatrixAt(idx, mtx);
      books.setColorAt(idx, col.setHSL(rand(0, 1), rand(0.35, 0.65), rand(0.18, 0.4)));
      idx++; x += bw + 0.012;
    }
  });
  books.count = idx; g.add(books);
})();
// 沙发(右侧)+抱枕+毯子
(function sofa() {
  const g = new THREE.Group(); g.position.set(7.55, 0, 2.5); g.rotation.y = -Math.PI / 2; scene.add(g);
  const fab = std({ color: 0x2e4a3a, roughness: 0.98 });
  const fab2 = std({ color: 0x36543f, roughness: 0.98 });
  box(3.4, 0.75, 1.45, fab, 0, 0.55, 0, g);
  box(3.4, 1.25, 0.35, fab, 0, 1.25, -0.58, g);
  [-1.62, 1.62].forEach((x) => { box(0.42, 0.95, 1.5, fab, x, 0.95, 0, g); const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 1.5, 14), fab2); roll.rotation.x = Math.PI / 2; roll.position.set(x, 1.45, 0); g.add(roll); });
  [-0.78, 0.78].forEach((x) => { box(1.42, 0.28, 1.15, fab2, x, 1.0, 0.08, g); const back = box(1.42, 0.85, 0.24, fab2, x, 1.55, -0.38, g); back.rotation.x = -0.14; });
  [[-1.15, 0xb3262b, 0.2], [1.2, 0xd4a24a, -0.18]].forEach(([x, c, r]) => { const p = box(0.62, 0.62, 0.2, std({ color: c, roughness: 1 }), x, 1.42, -0.18, g); p.rotation.z = r; p.rotation.x = -0.2; });
  const throw_ = box(0.95, 0.07, 1.25, std({ color: 0x9b1e22, roughness: 1 }), -0.85, 1.18, 0.18, g); throw_.rotation.y = 0.12;
  [[-1.5, -0.6], [1.5, -0.6], [-1.5, 0.6], [1.5, 0.6]].forEach(([x, z]) => box(0.11, 0.2, 0.11, mDarkWood, x, 0.1, z, g));
})();
// 落地灯(椅旁)+吊灯
const lampBulbs = [];
(function lamps() {
  const g = new THREE.Group(); g.position.set(-7.85, 0, -1.15); scene.add(g);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.08, 20), mGold); base.position.y = 0.04; g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 10), mGold); pole.position.y = 1.3; g.add(pole);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.48, 0.62, 24, 1, true),
    std({ color: 0xf3dfba, roughness: 0.9, emissive: 0xffb45e, emissiveIntensity: 0.85, side: THREE.DoubleSide }));
  shade.position.y = 2.72; g.add(shade);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc478, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  glow.scale.set(1.7, 1.7, 1); glow.position.y = 2.7; g.add(glow); lampBulbs.push(glow);
  contactShadow(-7.85, -1.15, 1.1, 1.1, 0.4);
  // 吊灯
  const ch = new THREE.Group(); ch.position.set(0, ROOM.h, 1.2); scene.add(ch);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 8), mGold); chain.position.y = -0.57; ch.add(chain);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.055, 10, 40), mGold); ring.rotation.x = Math.PI / 2; ring.position.y = -1.35; ch.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 10, 32), mGold); ring2.rotation.x = Math.PI / 2; ring2.position.y = -1.02; ch.add(ring2);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, x = Math.cos(a) * 1.05, z = Math.sin(a) * 1.05;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10), std({ color: 0xf5ecd8, emissive: 0x553311, emissiveIntensity: 0.5 }));
    candle.position.set(x, -1.16, z); ch.add(candle);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb45e, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.75 }));
    f.scale.set(0.34, 0.44, 1); f.position.set(x, -0.94, z); ch.add(f); lampBulbs.push(f);
    const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), std({ color: 0xdfe8ff, roughness: 0.15, metalness: 0.4 }));
    drop.position.set(Math.cos(a + 0.39) * 1.05, -1.52, Math.sin(a + 0.39) * 1.05); ch.add(drop);
  }
})();
// 墙面风景画(双层框)
(function paintings() {
  const art = (seedHue) => textTex(512, 384, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#1a2a52'); sky.addColorStop(0.62, '#7a5a6a'); sky.addColorStop(0.75, '#e8b478'); sky.addColorStop(1, '#f4e8d8');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff2cf'; g.beginPath(); g.arc(w * (0.3 + seedHue), h * 0.34, 34, 0, TAU); g.fill();
    g.fillStyle = '#2c3a5e'; g.beginPath(); g.moveTo(0, h * 0.72);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.72 - Math.abs(Math.sin(x * 0.012 + seedHue * 9)) * 95);
    g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#e9eef8'; g.beginPath(); g.moveTo(0, h * 0.86);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.86 + Math.sin(x * 0.02 + seedHue * 5) * 12);
    g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#12243a';
    for (let i = 0; i < 16; i++) { const x = (i * 67 + seedHue * 300) % w, y = h * 0.84 + (i % 4) * 9, s = 16 + (i % 5) * 6; g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x - s * 0.55, y); g.lineTo(x + s * 0.55, y); g.fill(); }
  });
  const mk = (x, y, z, ry, w, h, seed) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
    box(w + 0.22, h + 0.22, 0.09, mGold, 0, 0, 0, g);
    box(w + 0.1, h + 0.1, 0.11, mDarkWood, 0, 0, 0.01, g);
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: art(seed), roughness: 0.85 })); cv.position.z = 0.075; g.add(cv);
  };
  mk(ROOM.x0 + 0.09, 5.1, 5.6, Math.PI / 2, 2.3, 1.7, 0.2);
  mk(ROOM.x1 - 0.09, 5.3, 2.5, -Math.PI / 2, 2.6, 1.9, 0.55);
  mk(-1.2, 5.6, ROOM.z0 + 0.09, 0, 2.2, 1.6, 0.8);
})();
// 树裙+树座
(function treeBase() {
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.15, 0.16, 40), std({ color: 0x8e1620, roughness: 1 }));
  skirt.position.y = 0.09; scene.add(skirt);
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.045, 8, 48), mGold);
  trimRing.rotation.x = Math.PI / 2; trimRing.position.y = 0.05; scene.add(trimRing);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.42, 20), std({ color: 0x6e1420, roughness: 0.45, metalness: 0.35 }));
  stand.position.y = 0.3; scene.add(stand);
})();
/* ---------------- 窗外真实化: 起伏雪地/远山/邻居屋/松林层次 ---------------- */
(function outsideRealism() {
  // 起伏雪地(覆盖原平面)
  const geo = new THREE.PlaneGeometry(130, 55, 56, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const d = Math.hypot(x - WIN.cx, y + 20);
    pos.setZ(i, (Math.sin(x * 0.16) * Math.cos(y * 0.21) * 0.55 + Math.sin(x * 0.045 + 2) * 1.1) * clamp((d - 6) / 16, 0, 1));
  }
  geo.computeVertexNormals();
  const snow = new THREE.Mesh(geo, std({ color: 0xaebadb, roughness: 0.92 }));
  snow.rotation.x = -Math.PI / 2; snow.position.set(0, -0.04, -34); scene.add(snow);
  // 远山两层
  const ridge = (z, baseY, amp, color, seed) => {
    const shape = new THREE.Shape(); shape.moveTo(-70, 0);
    for (let x = -70; x <= 70; x += 4) shape.lineTo(x, baseY + Math.abs(Math.sin(x * 0.055 + seed)) * amp + Math.sin(x * 0.21 + seed) * amp * 0.22);
    shape.lineTo(70, 0); shape.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color }));
    m.position.set(0, 0, z); scene.add(m);
    const capShape = new THREE.Shape(); capShape.moveTo(-70, 0);
    for (let x = -70; x <= 70; x += 4) { const y = baseY + Math.abs(Math.sin(x * 0.055 + seed)) * amp + Math.sin(x * 0.21 + seed) * amp * 0.22; capShape.lineTo(x, y); capShape.lineTo(x + 2, y - amp * 0.16); }
    capShape.lineTo(70, 0); capShape.closePath();
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(capShape), new THREE.MeshBasicMaterial({ color: 0xc9d4ee, transparent: true, opacity: 0.5 }));
    cap.position.set(0, 0.15, z + 0.1); scene.add(cap);
  };
  ridge(-62, 7, 11, 0x1d2c52, 1.7);
  ridge(-48, 4.5, 7.5, 0x273a68, 4.2);
  // 邻居房屋: 墙体/雪屋顶/暖窗/烟囱
  const house = (x, z, s, wallCol, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g);
    const wall = std({ color: wallCol, roughness: 0.9 });
    box(4.4, 2.9, 3.6, wall, 0, 1.45, 0, g);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.55, 1.9, 4), std({ color: 0x4a2c20, roughness: 0.9 }));
    roof.rotation.y = Math.PI / 4; roof.scale.set(1.12, 1, 0.92); roof.position.y = 3.85; g.add(roof);
    const snowRoof = new THREE.Mesh(new THREE.ConeGeometry(3.62, 1.95, 4), std({ color: 0xe6edfb, roughness: 0.95 }));
    snowRoof.rotation.y = Math.PI / 4; snowRoof.scale.set(1.12, 0.92, 0.92); snowRoof.position.y = 4.02; g.add(snowRoof);
    box(0.55, 1.5, 0.55, brick, 1.35, 4.35, -0.5, g);
    box(0.75, 0.16, 0.75, std({ color: 0xe6edfb, roughness: 1 }), 1.35, 5.14, -0.5, g);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffc46a });
    [[-1.25, 1.75], [1.25, 1.75], [-1.25, 0.95]].forEach(([wx, wy]) => {
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.9), winMat); wm.position.set(wx, wy, 1.82); g.add(wm);
      box(0.8, 0.07, 0.06, mCream, wx, wy, 1.85, g); box(0.07, 0.98, 0.06, mCream, wx, wy, 1.85, g);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa64d, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 }));
      gl.scale.set(1.9, 1.9, 1); gl.position.set(wx, wy, 2.0); g.add(gl);
    });
    box(0.95, 1.9, 0.1, std({ color: 0x5a2c14, roughness: 0.7 }), 0.75, 0.95, 1.82, g);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.09, 8, 20), std({ color: 0x1d4a2a, roughness: 1 }));
    wreath.position.set(0.75, 1.45, 1.92); g.add(wreath);
    // 烟囱烟雾
    for (let i = 0; i < 5; i++) {
      const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb9c4da, transparent: true, opacity: 0.16 - i * 0.02, depthWrite: false }));
      sm.scale.set(0.7 + i * 0.45, 0.7 + i * 0.45, 1); sm.position.set(1.35 + i * 0.34, 5.5 + i * 0.62, -0.5); g.add(sm);
    }
  };
  house(-7.5, -26, 1.05, 0x7a4a3a, 0.32);
  house(13.5, -31, 1.25, 0x5e4a5e, -0.28);
  house(3.5, -40, 1.5, 0x4a5a72, 0.12);
  // 松林层次: InstancedMesh 三层锥+雪帽
  const N = lowEnd ? 42 : 84;
  const trunkI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 0.9, 7), std({ color: 0x3a2415, roughness: 1 }), N);
  const coneI = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9), std({ color: 0x14301f, roughness: 1 }), N * 3);
  const capI = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 9), std({ color: 0xdde7f8, roughness: 0.95 }), N);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let x = rand(-26, 34), z = rand(-13, -44);
    if (Math.abs(x - WIN.cx) < 4.5 && z > -20) x += x < WIN.cx ? -6 : 6; // 不挡窗
    const s = rand(0.9, 2.3) * (1 + (-z - 13) / 60);
    mtx.compose(new THREE.Vector3(x, 0.45 * s, z), q, new THREE.Vector3(s, s, s)); trunkI.setMatrixAt(i, mtx);
    [[1.15, 2.1, 1.55], [0.88, 1.8, 2.65], [0.58, 1.5, 3.7]].forEach(([r, h, y], k) => {
      mtx.compose(new THREE.Vector3(x, y * s, z), q, new THREE.Vector3(r * s, h * s, r * s));
      coneI.setMatrixAt(i * 3 + k, mtx);
      coneI.setColorAt(i * 3 + k, col.setHSL(rand(0.32, 0.4), rand(0.4, 0.6), rand(0.07, 0.14)));
    });
    mtx.compose(new THREE.Vector3(x, 4.32 * s, z), q, new THREE.Vector3(0.3 * s, 0.62 * s, 0.3 * s)); capI.setMatrixAt(i, mtx);
  }
  scene.add(trunkI, coneI, capI);
  // 雪地暖光反射(窗前)
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(7, 6), new THREE.MeshBasicMaterial({ map: shadowTex, color: 0xff9a3d, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(WIN.cx, 0.06, -10.5); scene.add(spill);
})();


/* ---------------- 灯光 ---------------- */
scene.add(new THREE.HemisphereLight(0xffd2a0, 0x2a1208, 0.55));
const fireLight = new THREE.PointLight(0xff7a2a, 26, 22, 1.4); fireLight.position.set(FIRE.x, 1.1, -5.7); scene.add(fireLight);
const treeLight = new THREE.PointLight(0xffb866, 14, 16, 1.4); treeLight.position.set(0, 3, 1.2); scene.add(treeLight);
const fillLight = new THREE.PointLight(0xffa860, 10, 22, 1.2); fillLight.position.set(2, 7.2, 5); scene.add(fillLight);
const winLight = new THREE.PointLight(0x6a8cff, 5, 9, 1.4); winLight.position.set(WIN.cx, WIN.cy, ROOM.z0 + 0.8); scene.add(winLight);
const WIN_BLUE = new THREE.Color(0x6a8cff), WIN_RED = new THREE.Color(0xff1010);

/* =====================================================================
 *  粒子圣诞树
 * ===================================================================== */
const TREE = { H: 5.9, R: 2.6, BASE: 0.45, TIERS: 7 };
const tierF = (t) => 1 - ((t * TREE.TIERS) % 1);
const surfR = (t) => TREE.R * (1 - t) * (0.6 + 0.5 * tierF(t)) + 0.04;
const treeMat = glowMat();
const lightsMat = glowMat();
const treeGroup = new THREE.Group(); scene.add(treeGroup);
(function buildTree() {
  const leaves = new PB(), lights = new PB();
  const NL = lowEnd ? 5500 : isMobile ? 9000 : 16000;
  for (let i = 0; i < NL; i++) {
    const t = (1 - Math.sqrt(Math.random())) * 0.985;
    const a = Math.random() * TAU, rs = surfR(t), q = Math.pow(Math.random(), 0.32), r = rs * q;
    const y = TREE.BASE + t * TREE.H - q * q * 0.32 * tierF(t);
    let col;
    if (q > 0.88 && Math.random() < 0.1) col = new THREE.Color(0.75, 0.8, 0.9);
    else col = new THREE.Color().setHSL(rand(0.27, 0.39), rand(0.55, 0.9), 0.07 + q * 0.17 + rand(0, 0.05));
    leaves.add(Math.cos(a) * r, y, Math.sin(a) * r, col, rand(0.05, 0.095), 0);
  }
  for (let i = 0; i < 360; i++) { const r = 0.26 * Math.sqrt(Math.random()), a = Math.random() * TAU; leaves.add(Math.cos(a) * r, rand(0, TREE.BASE + 0.4), Math.sin(a) * r, new THREE.Color(0.2, 0.09, 0.03), 0.06, 0); }
  const pal = [0xff2a2a, 0xffc22e, 0x3aa0ff, 0xff5fb0, 0xdfe8ff, 0xb36bff].map(raw);
  for (let i = 0; i < (isMobile ? 200 : 300); i++) {
    const t = (1 - Math.sqrt(Math.random())) * 0.95, a = Math.random() * TAU, r = surfR(t) * 0.96;
    lights.add(Math.cos(a) * r, TREE.BASE + t * TREE.H - 0.3 * tierF(t) * 0.8, Math.sin(a) * r, pal[i % pal.length], rand(0.14, 0.22), 1);
  }
  const warm = [raw(0xffe0a0), raw(0xffc870), raw(0xfff2d0)];
  for (let k = 0; k < 3; k++) for (let i = 0; i < 420; i++) {
    const t = i / 420 * 0.95, a = t * 5.5 * TAU + k * TAU / 3, r = TREE.R * (1 - t) * 0.98 + 0.08;
    lights.add(Math.cos(a) * r, TREE.BASE + t * TREE.H - 0.15, Math.sin(a) * r, warm[i % 3], 0.1, 2);
  }
  for (let i = 0; i < 260; i++) lights.add(0, 0, 0, raw(0xffd27a), rand(0.05, 0.1), 4, Math.random());
  treeGroup.add(leaves.build(treeMat));
  treeGroup.add(lights.build(lightsMat));
})();
// 星星
const STAR_Y = TREE.BASE + TREE.H + 0.35;
const star = new THREE.Group(); star.position.y = STAR_Y; treeGroup.add(star);
(function buildStar() {
  const pb = new PB(); const pts = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.2 : 0.48; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const inside = (x, y) => { let c = false; for (let i = 0, j = 9; i < 10; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  let n = 0; while (n < 700) { const x = rand(-0.5, 0.5), y = rand(-0.5, 0.5); if (inside(x, y)) { pb.add(x, y, rand(-0.05, 0.05), raw(0xffd257), rand(0.04, 0.08), 1); n++; } }
  for (let i = 0; i < 10; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 10]; for (let k = 0; k < 20; k++) { const t = k / 20; pb.add(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0, raw(0xfff4c0), 0.06, 2); } }
  star.add(pb.build(glowMat()));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffc860, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
  glow.scale.set(2.4, 2.4, 1); star.add(glow); star.userData.glow = glow;
})();
const starPick = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
starPick.position.y = STAR_Y; starPick.userData.type = 'star'; treeGroup.add(starPick);
const treePick = new THREE.Mesh(new THREE.ConeGeometry(TREE.R * 0.95, TREE.H, 16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
treePick.position.y = TREE.BASE + TREE.H / 2; treePick.userData.type = 'tree'; treeGroup.add(treePick);
let shake = 0;

/* ---------------- 动态粒子：火焰 / 雪 / 烟花 / 灰尘 ---------------- */
const FIRE_N = 520;
const fire = dynPoints(FIRE_N, 3, glowMat()); scene.add(fire);
const fireS = Array.from({ length: FIRE_N }, () => ({ life: Math.random(), max: 1, vx: 0, vy: 0, spark: false }));
function spawnFlame(i, p) {
  const s = fireS[i]; s.spark = Math.random() < 0.07; s.life = 0; s.max = s.spark ? rand(1.2, 2.4) : rand(0.5, 1.1);
  s.vy = s.spark ? rand(1.4, 2.6) : rand(0.7, 1.5); s.vx = s.spark ? rand(-0.3, 0.3) : 0;
  const spread = Math.pow(Math.random(), 0.7) * 0.8 * (Math.random() < 0.5 ? -1 : 1);
  p[i * 3] = FIRE.x + spread; p[i * 3 + 1] = 0.3 + Math.random() * 0.15; p[i * 3 + 2] = FIRE.z + rand(-0.25, 0.25);
}
function updateFire(dt, t, dim) {
  const p = fire.geometry.attributes.position.array, c = fire.geometry.attributes.color.array, sz = fire.geometry.attributes.size.array;
  for (let i = 0; i < FIRE_N; i++) {
    const s = fireS[i]; s.life += dt / s.max;
    if (s.life >= 1 || p[i * 3 + 1] < -50) spawnFlame(i, p);
    const l = s.life;
    p[i * 3 + 1] += s.vy * dt;
    if (s.spark) { p[i * 3] += s.vx * dt; p[i * 3 + 2] += 0.15 * dt; if (p[i * 3 + 1] > 1.75) { p[i * 3 + 2] += 0.6 * dt; } }
    else { p[i * 3] += (FIRE.x - p[i * 3]) * dt * 1.6 * l + Math.sin(t * 9 + i) * 0.006; p[i * 3 + 1] = Math.min(p[i * 3 + 1], 1.75); }
    let r, g, b;
    if (s.spark) { r = 1; g = 0.55; b = 0.15; sz[i] = 0.05; const f = 1 - l; r *= f; g *= f; b *= f; }
    else {
      if (l < 0.25) { const k = l / 0.25; r = 1; g = 0.9 - 0.3 * k; b = 0.5 - 0.4 * k; }
      else if (l < 0.6) { const k = (l - 0.25) / 0.35; r = 1; g = 0.6 - 0.35 * k; b = 0.1 - 0.08 * k; }
      else { const k = (l - 0.6) / 0.4; r = 1 - 0.5 * k; g = 0.25 - 0.2 * k; b = 0.02; }
      const f = Math.sin(Math.min(1, l * 1.2) * Math.PI) * 0.55 * dim; r *= f; g *= f; b *= f;
      sz[i] = 0.42 * (1 - l * 0.65);
    }
    c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b;
  }
  fire.geometry.attributes.position.needsUpdate = fire.geometry.attributes.color.needsUpdate = fire.geometry.attributes.size.needsUpdate = true;
}
function makeSnow(n, bx, by, bz, size, bright) {
  const pts = dynPoints(n, 1, glowMat({ bright }));
  const p = pts.geometry.attributes.position.array, c = pts.geometry.attributes.color.array, s = pts.geometry.attributes.size.array;
  const vel = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    p[i * 3] = rand(bx[0], bx[1]); p[i * 3 + 1] = rand(by[0], by[1]); p[i * 3 + 2] = rand(bz[0], bz[1]);
    c[i * 3] = c[i * 3 + 1] = 0.85; c[i * 3 + 2] = 1; s[i] = size * rand(0.6, 1.4); vel[i] = rand(0.4, 1.0);
  }
  pts.userData = { bx, by, bz, vel, n };
  return pts;
}
function updateSnow(pts, dt, t) {
  const { bx, by, bz, vel, n } = pts.userData; const p = pts.geometry.attributes.position.array;
  for (let i = 0; i < n; i++) {
    p[i * 3 + 1] -= vel[i] * dt; p[i * 3] += Math.sin(t * 0.8 + i) * 0.25 * dt;
    if (p[i * 3 + 1] < by[0]) { p[i * 3 + 1] = by[1]; p[i * 3] = rand(bx[0], bx[1]); p[i * 3 + 2] = rand(bz[0], bz[1]); }
  }
  pts.geometry.attributes.position.needsUpdate = true;
}
const snowOut = makeSnow(lowEnd ? 450 : isMobile ? 900 : 1600, [-2, 12], [0, 11], [-7.6, -22], 0.08, 0.9); scene.add(snowOut);
const snowIn = makeSnow(lowEnd ? 400 : isMobile ? 800 : 1500, [-8.5, 8.5], [0, 8.3], [-6.5, 8.5], 0.06, 0.7); snowIn.visible = false; scene.add(snowIn);
const dust = makeSnow(220, [-8.5, 8.5], [0, 8], [-6.5, 8.5], 0.035, 0.45); scene.add(dust);
{ const c = dust.geometry.attributes.color.array; for (let i = 0; i < 220; i++) { c[i * 3] = 1; c[i * 3 + 1] = 0.75; c[i * 3 + 2] = 0.4; dust.userData.vel[i] *= 0.08; } }

const FW_N = 5000;
const fw = dynPoints(FW_N, 3, glowMat()); scene.add(fw);
const fwS = { vel: new Float32Array(FW_N * 3), life: new Float32Array(FW_N), max: new Float32Array(FW_N), base: new Float32Array(FW_N * 3), grav: new Float32Array(FW_N), idx: 0 };
function burst(o, n = 260, speed = 3.2, colors, opts = {}) {
  const p = fw.geometry.attributes.position.array;
  const pal = colors || [[1, 0.3, 0.3], [1, 0.85, 0.3], [0.4, 0.8, 1], [1, 0.5, 0.9], [0.5, 1, 0.5], [1, 1, 1]].sort(() => Math.random() - 0.5).slice(0, 2);
  for (let k = 0; k < n; k++) {
    const i = fwS.idx = (fwS.idx + 1) % FW_N;
    const th = Math.random() * TAU, ph = Math.acos(2 * Math.random() - 1), sp = speed * (opts.ring ? 1 : rand(0.4, 1));
    p[i * 3] = o.x; p[i * 3 + 1] = o.y; p[i * 3 + 2] = o.z;
    fwS.vel[i * 3] = Math.sin(ph) * Math.cos(th) * sp + (opts.vx || 0); fwS.vel[i * 3 + 1] = Math.cos(ph) * sp + (opts.vy || 0); fwS.vel[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp;
    fwS.max[i] = fwS.life[i] = rand(1.0, 2.0) * (opts.life || 1);
    fwS.grav[i] = opts.grav ?? 1.6;
    const col = pal[k % pal.length]; fwS.base[i * 3] = col[0]; fwS.base[i * 3 + 1] = col[1]; fwS.base[i * 3 + 2] = col[2];
  }
}
function updateFireworks(dt, t) {
  const p = fw.geometry.attributes.position.array, c = fw.geometry.attributes.color.array, s = fw.geometry.attributes.size.array;
  for (let i = 0; i < FW_N; i++) {
    if (fwS.life[i] <= 0) { if (s[i] !== 0) { s[i] = 0; } continue; }
    fwS.life[i] -= dt;
    const v = fwS.vel; v[i * 3 + 1] -= fwS.grav[i] * dt; v[i * 3] *= 0.985; v[i * 3 + 1] *= 0.985; v[i * 3 + 2] *= 0.985;
    p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
    const f = Math.pow(Math.max(0, fwS.life[i] / fwS.max[i]), 1.3) * (0.7 + 0.3 * Math.sin(t * 30 + i));
    c[i * 3] = fwS.base[i * 3] * f; c[i * 3 + 1] = fwS.base[i * 3 + 1] * f; c[i * 3 + 2] = fwS.base[i * 3 + 2] * f;
    s[i] = 0.1;
  }
  fw.geometry.attributes.position.needsUpdate = fw.geometry.attributes.color.needsUpdate = fw.geometry.attributes.size.needsUpdate = true;
}

/* =====================================================================
 *  红眼圣诞老人
 * ===================================================================== */
const santa = new THREE.Group(); santa.visible = false; scene.add(santa);
const santaMat = new THREE.MeshBasicMaterial({ map: santaTex, transparent: true, opacity: 0, depthWrite: false, color: 0xb0b2c4 });
const santaMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.4), santaMat); santaMesh.userData.type = 'santa'; santa.add(santaMesh);
const eyes = [];
[-0.115, 0.115].forEach((x) => {
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff0a0a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  glow.scale.set(0.48, 0.34, 1); glow.position.set(x, 0.705, 0.03); santa.add(glow);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff8080, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  core.scale.set(0.11, 0.07, 1); core.position.set(x, 0.705, 0.04); santa.add(core);
  eyes.push(glow, core);
});
const S = { state: 'idle', t: 0, next: rand(18, 32), dur: 6, mode: 'far', level: 0, count: 0, firstDone: false };
const winCenter = new THREE.Vector3(WIN.cx, WIN.cy, ROOM.z0);
function santaCanSee() {
  if (document.hidden || anyModalOpen()) return false;
  const v = winCenter.clone().project(camera);
  return Math.abs(v.x) < 1.05 && Math.abs(v.y) < 0.95 && v.z < 1;
}
function santaAppear() {
  S.mode = S.firstDone && Math.random() < 0.35 ? 'close' : 'far';
  S.firstDone = true;
  if (S.mode === 'far') {
    const z = rand(-7.8, -8.4);
    // 避开窗户中间的十字木框，正好站在左格或右格窗外盯着屋内
    const paneX = Math.random() < 0.5 ? 4.05 : 5.55;
    const sc = 1.18;
    santa.scale.setScalar(sc); santa.position.set(paneX + rand(-0.12, 0.12), 3.78 - 0.705 * sc, z); S.dur = rand(5.5, 8.5);
  } else {
    const sc = 2.35;
    santa.scale.setScalar(sc); santa.position.set(WIN.cx + rand(-0.35, 0.35), 3.85 - 0.705 * sc, ROOM.z0 - 0.55); S.dur = rand(2.8, 4.5);
  }
  santa.visible = true; S.state = 'in'; S.t = 0; S.count++;
  if (soundOn.fx) sound.santa(S.dur + 3.5);
  api('/api/santa', {}).then((r) => { stats.santaSeen = r.santaSeen; renderStats(); }).catch(() => {});
}
function santaVanish(clicked) {
  if (S.state === 'idle' || S.state === 'gone') return;
  S.state = 'gone'; S.t = 0;
  if (clicked) { sound.santaGone(); toast('他消失了……', 'scary', 2500); }
}
const scaryLines = ['你刚才……看到窗外了吗？', '他走了……吗？', '他每年都会来看看。', '别回头。', '刚刚窗外好像有人……', '他记住你了。'];
function updateSanta(dt, t) {
  if (!entered) return;
  S.t += dt;
  let op = 0, eye = 0;
  switch (S.state) {
    case 'idle':
      S.next -= dt;
      if (S.next <= 0) { if (santaCanSee()) santaAppear(); else S.next = 3; }
      break;
    case 'in': op = Math.min(1, S.t / (S.mode === 'close' ? 0.25 : 2.2)); eye = op; if (S.t > (S.mode === 'close' ? 0.25 : 2.2)) { S.state = 'stare'; S.t = 0; } break;
    case 'stare': op = 1; eye = 0.85 + 0.15 * Math.sin(t * 9) + (Math.random() < 0.02 ? -0.8 : 0); if (S.t > S.dur) { S.state = 'out'; S.t = 0; } break;
    case 'out': op = Math.max(0, 1 - S.t / 1.4); eye = S.t < 1.6 ? 1 - S.t / 2 : 0;
      if (S.t > 1.9) { endSanta(); } break;
    case 'gone': op = 0; eye = S.t < 0.25 ? 1.6 : 0; if (S.t > 0.4) endSanta(); break;
  }
  if (santa.visible) {
    santaMat.opacity = op * (S.mode === 'close' ? 0.95 : 0.9);
    eyes.forEach((e, i) => { e.material.opacity = eye * (i % 2 ? 1 : 0.9); });
    santa.rotation.y = Math.atan2(camera.position.x - santa.position.x, camera.position.z - santa.position.z) * 0.8;
    santa.rotation.z = Math.sin(t * 0.7) * 0.05 + (S.state === 'stare' ? Math.sin(S.t * 0.6) * 0.08 : 0);
  }
  const target = S.state === 'idle' ? 0 : Math.max(op, eye > 0.5 ? 0.6 : 0);
  S.level += (target - S.level) * Math.min(1, dt * 3);
  document.getElementById('redVignette').classList.toggle('on', S.level > 0.55 && S.state === 'stare');
}
function endSanta() {
  santa.visible = false; S.state = 'idle'; S.next = rand(45, 110);
  if (Math.random() < 0.4) setTimeout(() => toast(scaryLines[Math.floor(Math.random() * scaryLines.length)], 'scary', 3500), 1200);
}

/* =====================================================================
 *  照片 & 礼物
 * ===================================================================== */
const photos = new Map(), gifts = new Map();
const pickables = [starPick, treePick, santaMesh];
const loader = new THREE.TextureLoader();
const FRAME_COL = { gold: 0xd9a842, red: 0xb3262b, green: 0x1e7a3a, silver: 0xd5d8dc };
function treePoint(h, a, out) { const r = surfR(h) + out; return new THREE.Vector3(Math.cos(a) * r, TREE.BASE + h * TREE.H - 0.12, Math.sin(a) * r); }

function addPhoto(p, animate) {
  if (photos.has(p.id)) return;
  const g = new THREE.Group();
  const pos = treePoint(p.h, p.a, 0.2);
  g.position.copy(pos); g.lookAt(pos.x * 3, pos.y, pos.z * 3);
  const pivot = new THREE.Group(); g.add(pivot);
  const entry = { data: p, group: g, pivot, meshes: [], swing: Math.random() * TAU, scale: animate ? 0.01 : 1 };
  photos.set(p.id, entry);
  treeGroup.add(g);
  const hook = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mGold); pivot.add(hook);
  loader.load(p.url, (tex) => {
    if (!photos.has(p.id)) { tex.dispose(); return; }
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const img = tex.image, asp = img.width / img.height, s = 0.8 * (1 - p.h * 0.45);
    const w = asp >= 1 ? s : s * asp, h = asp >= 1 ? s / asp : s;
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, -h / 2 - 0.09, 0.006), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xdddddd }));
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, h + 0.08).translate(0, -h / 2 - 0.09, 0), std({ color: FRAME_COL[p.frame] || FRAME_COL.gold, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
    const str = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.06).translate(0, -0.03, 0), mGold);
    pivot.add(fm, pm, str);
    [pm, fm].forEach((m) => { m.userData = { type: 'photo', id: p.id }; pickables.push(m); entry.meshes.push(m); });
  }, undefined, () => {});
}
function removePhoto(id) {
  const e = photos.get(id); if (!e) return;
  treeGroup.remove(e.group);
  e.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== mGold) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
  e.meshes.forEach((m) => { const i = pickables.indexOf(m); if (i >= 0) pickables.splice(i, 1); });
  photos.delete(id);
}

function addGift(d, animate) {
  if (gifts.has(d.id)) return;
  const s = 0.6 * d.size, hb = s * 0.78;
  const ang = Math.atan2(d.z, d.x) || hash(d.id) * TAU, rad = 2.5 + hash(d.id + 'r') * 1.6;
  const g = new THREE.Group(); g.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad); g.rotation.y = hash(d.id + 'y') * TAU;
  const mBox = std({ color: d.color, roughness: 0.45, metalness: 0.05 }), mRib = std({ color: d.ribbon, roughness: 0.3, metalness: 0.4 });
  const body = box(s, hb, s, mBox, 0, hb / 2, 0, g);
  box(s * 1.01, hb * 1.005, s * 0.16, mRib, 0, hb / 2, 0, g);
  box(s * 0.16, hb * 1.005, s * 1.01, mRib, 0, hb / 2, 0, g);
  const lid = new THREE.Group(); lid.position.y = hb; g.add(lid);
  const lt = box(s * 1.07, s * 0.16, s * 1.07, mBox, 0, s * 0.08, 0, lid);
  box(s * 1.08, s * 0.165, s * 0.16, mRib, 0, s * 0.08, 0, lid);
  box(s * 0.16, s * 0.165, s * 1.08, mRib, 0, s * 0.08, 0, lid);
  [-1, 1].forEach((k) => { const t = new THREE.Mesh(new THREE.TorusGeometry(s * 0.13, s * 0.04, 8, 16), mRib); t.position.set(k * s * 0.12, s * 0.24, 0); t.rotation.y = Math.PI / 2; t.rotation.x = k * 0.5; lid.add(t); });
  scene.add(g);
  const entry = { data: d, group: g, lid, meshes: [body, lt], open: 0, scale: animate ? 0.01 : 1, drop: animate ? 4 : 0 };
  [body, lt].forEach((m) => { m.userData = { type: 'gift', id: d.id }; pickables.push(m); });
  gifts.set(d.id, entry);
}
function removeGift(id) {
  const e = gifts.get(id); if (!e) return;
  scene.remove(e.group);
  e.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  e.meshes.forEach((m) => { const i = pickables.indexOf(m); if (i >= 0) pickables.splice(i, 1); });
  gifts.delete(id);
}

/* =====================================================================
 *  相机控制
 * ===================================================================== */
const cam = { th: 0.7, ph: 0.45, dist: 8.8, tTh: 0, tPh: 0.08, tDist: isMobile ? 8.6 : 8.5, target: new THREE.Vector3(0, 3.45, 0), last: performance.now() };
const pointers = new Map(); let dragMoved = 0, pinch0 = 0, aimMode = false;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragMoved = 0; cam.last = performance.now();
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
});
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') hover(e); return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; dragMoved += Math.abs(dx) + Math.abs(dy);
  if (pointers.size === 1) { cam.tTh -= dx * 0.005; cam.tPh = clamp(cam.tPh + dy * 0.004, -0.1, 0.75); }
  else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) cam.tDist = clamp(cam.tDist * pinch0 / d, 3.5, 9); pinch0 = d; }
  cam.last = performance.now();
});
const endPtr = (e) => {
  const had = pointers.has(e.pointerId); pointers.delete(e.pointerId);
  if (had && dragMoved < 8 && pointers.size === 0) click(e);
  if (pointers.size < 2) pinch0 = 0;
};
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.tDist = clamp(cam.tDist * (1 + e.deltaY * 0.001), 3.5, 9); cam.last = performance.now(); }, { passive: false });
function updateCamera(dt, t) {
  if (typeof worldFollow !== 'undefined' && worldFollow && entered) { updateFollowCamera(dt); return; }
  const idle = performance.now() - cam.last > 25000;
  if (idle) cam.tTh += (Math.sin(t * 0.05) * 0.35 - cam.tTh) * dt * 0.2;
  const k = Math.min(1, dt * 4);
  cam.th += (cam.tTh - cam.th) * k; cam.ph += (cam.tPh - cam.ph) * k; cam.dist += (cam.tDist - cam.dist) * k;
  const cp = Math.cos(cam.ph);
  camera.position.set(cam.target.x + Math.sin(cam.th) * cp * cam.dist, cam.target.y + Math.sin(cam.ph) * cam.dist, cam.target.z + Math.cos(cam.th) * cp * cam.dist);
  camera.position.x = clamp(camera.position.x, ROOM.x0 + 0.5, ROOM.x1 - 0.5);
  camera.position.z = clamp(camera.position.z, ROOM.z0 + 0.6, ROOM.z1 - 0.5);
  camera.position.y = clamp(camera.position.y, 0.6, ROOM.h - 0.6);
  camera.lookAt(cam.target);
}

/* ---------------- 拾取 ---------------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e) {
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(pickables, false);
  for (const h of hits) {
    const ud = h.object.userData;
    if (ud.type === 'santa' && (!santa.visible || santaMat.opacity < 0.2)) continue;
    return { ...ud, point: h.point };
  }
  return null;
}
const tip = $('#tooltip'); let hoverT = 0;
function hover(e) {
  const now = performance.now(); if (now - hoverT < 50) return; hoverT = now;
  const h = pick(e);
  let text = '';
  if (h) {
    if (h.type === 'photo') { const p = photos.get(h.id)?.data; if (p) text = `📷 ${p.name}${p.caption ? '：' + p.caption : ''}`; }
    else if (h.type === 'gift') { const g = gifts.get(h.id)?.data; if (g) text = `${g.emoji} ${g.from} → ${g.to}（点我拆开）`; }
    else if (h.type === 'star') text = '⭐ 点我放烟花';
    else if (h.type === 'tree') text = '🎄 摇一摇圣诞树';
    else if (h.type === 'santa') text = '……';
  }
  canvas.style.cursor = aimMode ? 'crosshair' : h ? 'pointer' : 'grab';
  tip.textContent = text; tip.classList.toggle('on', !!text);
  tip.style.left = e.clientX + 'px'; tip.style.top = e.clientY + 'px';
}
function click(e) {
  if (!entered) return;
  if (typeof worldClick === 'function' && worldClick(e)) return;
  if (aimMode) { throwSnowball(e.clientX, e.clientY); return; }
  const h = pick(e); if (!h) return;
  if (h.type === 'photo') openPhotoView(h.id);
  else if (h.type === 'gift') openGiftView(h.id);
  else if (h.type === 'star') { doFirework(starWorld()); react('firework', null, starWorld()); }
  else if (h.type === 'santa') santaVanish(true);
  else if (h.type === 'tree') { doShake(h.point); react('shake'); }
}
const starWorld = () => new THREE.Vector3(0, STAR_Y, 0);

/* =====================================================================
 *  互动效果
 * ===================================================================== */
function doShake(pt) {
  shake = 1; if (soundOn.fx) sound.jingle();
  const o = pt || new THREE.Vector3(rand(-1, 1), rand(2, 5), rand(-1, 1));
  burst(o, 120, 1.2, [[1, 0.85, 0.4], [1, 1, 0.9]], { grav: 1.2, life: 1.3 });
}
function doFirework(o) {
  o = o || new THREE.Vector3(rand(-3, 3), rand(5.5, 7.3), rand(-3, 2));
  if (soundOn.fx) sound.boom();
  burst(o, 320, 3.4);
  setTimeout(() => burst(o.clone().add(new THREE.Vector3(rand(-1.5, 1.5), rand(-0.5, 0.5), rand(-1, 1))), 200, 2.4), 250);
}
function floatEmoji(em, x) {
  const el = document.createElement('div'); el.className = 'float-emoji'; el.textContent = em;
  el.style.left = (x * 100) + '%'; el.style.bottom = (isMobile ? 150 : 100) + 'px';
  el.style.setProperty('--dx', rand(-120, 120) + 'px'); el.style.setProperty('--rot', rand(-40, 40) + 'deg');
  $('#fx').appendChild(el); setTimeout(() => el.remove(), 3300);
}
function splat(x, y, mine) {
  const el = document.createElement('div'); el.className = 'snow-splat';
  el.style.left = x + 'px'; el.style.top = y + 'px';
  for (let i = 0; i < 7; i++) { const d = document.createElement('i'); const a = rand(0, TAU), r = rand(60, 95); d.style.left = 80 + Math.cos(a) * r + 'px'; d.style.top = 80 + Math.sin(a) * r + 'px'; d.style.transform = `scale(${rand(0.3, 1)})`; el.appendChild(d); }
  $('#fx').appendChild(el); setTimeout(() => el.remove(), 4600);
  if (soundOn.fx) sound.splat();
  if (!mine) toast('啪！有人扔了个雪球 ⛄', '', 1800);
}
function throwSnowball(x, y) {
  setAim(false);
  const b = document.createElement('div'); b.className = 'snowball-fly'; $('#fx').appendChild(b);
  const sx = innerWidth / 2, sy = innerHeight + 30, t0 = performance.now(), D = 380;
  if (soundOn.fx) sound.whoosh();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / D);
    b.style.left = sx + (x - sx) * k + 'px'; b.style.top = sy + (y - sy) * k - Math.sin(k * Math.PI) * 160 + 'px';
    b.style.transform = `translate(-50%,-50%) scale(${1.6 - k * 0.9})`;
    if (k < 1) requestAnimationFrame(step);
    else {
      b.remove(); splat(x, y, true);
      const h = pick({ clientX: x, clientY: y });
      if (h && h.type === 'santa') { santaVanish(false); toast('你用雪球砸中了他！……他看起来不太高兴', 'scary', 3500); }
      else if (h && h.type === 'tree') doShake(h.point);
      react('snowball', null, null, x / innerWidth, y / innerHeight);
    }
  };
  requestAnimationFrame(step);
}
function setAim(on) {
  aimMode = on; canvas.style.cursor = on ? 'crosshair' : 'grab';
  $('#btnSnowball').classList.toggle('primary', on);
  if (on) toast('点击屏幕任意位置扔出雪球（按 Esc 取消）', '', 2200);
}
async function react(kind, emoji, pos, x, y) {
  try { await api('/api/react', { kind, emoji, x: x ?? (pos ? 0.5 : Math.random()), y: y ?? 0.5 }); } catch (e) {}
}

/* =====================================================================
 *  网络 & 数据
 * ===================================================================== */
const stats = { visits: 0, santaSeen: 0 };
let wishes = [];
const seenWish = new Set();
async function api(path, body, method) {
  const opt = { method: method || (body ? 'POST' : 'GET'), headers: {} };
  if (body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify({ ...body, cid: CID }); }
  if (ADMIN) opt.headers['x-admin-key'] = ADMIN;
  const r = await fetch(path, opt);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || '网络开小差了');
  return j;
}
async function loadState() {
  try {
    const s = await api('/api/state');
    s.photos.forEach((p) => addPhoto(p, false));
    s.gifts.forEach((g) => addGift(g, false));
    wishes = s.wishes; wishes.forEach((w) => seenWish.add(w.id));
    Object.assign(stats, s.stats); $('#online').textContent = s.online || 1; $('#heartTotal').textContent = s.stats.hearts || 0; renderPlayers(s.players || []); (s.chats || []).forEach((c) => chatBubble(c, false));
    renderLists(); renderStats();
  } catch (e) {
    console.warn(e); toast('连不上服务器，当前是离线模式（照片和礼物无法保存）', '', 5000);
  }
}
function connectEvents() {
  if (!window.EventSource) return;
  const es = new EventSource('/api/events?cid=' + CID + '&name=' + encodeURIComponent(myName()) + '&avatar=' + encodeURIComponent(myAvatar()));
  es.addEventListener('online', (e) => { const d = JSON.parse(e.data); $('#online').textContent = d.count; renderPlayers(d.players || []); });
  es.addEventListener('join', (e) => { const d = JSON.parse(e.data); if (d.cid !== CID) toast(`${d.avatar} ${d.name} 推门进来了，欢迎！`); });
  es.addEventListener('leave', (e) => { const d = JSON.parse(e.data); if (d.cid !== CID) toast(`${d.avatar} ${d.name} 离开了小屋`, '', 2000); });
  es.addEventListener('chat', (e) => { const c = JSON.parse(e.data); if (c.cid !== CID) chatBubble(c, false); });
  es.addEventListener('photo:add', (e) => { const p = JSON.parse(e.data); if (!photos.has(p.id)) { addPhoto(p, true); toast(`📷 ${p.name} 在树上挂了一张照片`); renderLists(); } });
  es.addEventListener('photo:remove', (e) => { removePhoto(JSON.parse(e.data).id); renderLists(); });
  es.addEventListener('photo:like', (e) => { const d = JSON.parse(e.data); const p = photos.get(d.id); if (p) { p.data.likes = d.likes; if (viewing.photo === d.id) $('#pvLikes').textContent = d.likes; } });
  es.addEventListener('gift:add', (e) => { const g = JSON.parse(e.data); if (!gifts.has(g.id)) { addGift(g, true); toast(`🎁 ${g.from} 在树下放了一份礼物给 ${g.to}`); renderLists(); } });
  es.addEventListener('gift:remove', (e) => { removeGift(JSON.parse(e.data).id); renderLists(); });
  es.addEventListener('gift:open', (e) => { const d = JSON.parse(e.data); const g = gifts.get(d.id); if (g) { g.data.opens = d.opens; g.open = Math.max(g.open, 0.001); } });
  es.addEventListener('wish', (e) => { const w = JSON.parse(e.data); if (!seenWish.has(w.id)) { seenWish.add(w.id); wishes.push(w); danmaku(w, false); renderLists(); } });
  es.addEventListener('wish:remove', (e) => { const id = JSON.parse(e.data).id; wishes = wishes.filter((w) => w.id !== id); renderLists(); });
  es.addEventListener('react', (e) => {
    const d = JSON.parse(e.data); if (d.cid === CID) return;
    if (d.kind === 'heart') { floatEmoji('❤️', d.x); if (d.hearts != null) $('#heartTotal').textContent = d.hearts; }
    else if (d.kind === 'emoji') floatEmoji(d.emoji, d.x);
    else if (d.kind === 'shake') { doShake(); }
    else if (d.kind === 'firework') doFirework();
    else if (d.kind === 'snowball') splat(d.x * innerWidth, d.y * innerHeight, false);
  });
}

/* =====================================================================
 *  UI
 * ===================================================================== */
function toast(msg, cls = '', life = 3000) {
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.textContent = msg; t.style.setProperty('--life', life / 1000 + 's');
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), life + 500);
}
const lanes = new Array(isMobile ? 5 : 7).fill(0);
function danmaku(w, mine, ambient) {
  const now = performance.now();
  let lane = 0; for (let i = 1; i < lanes.length; i++) if (lanes[i] < lanes[lane]) lane = i;
  if (ambient && lanes[lane] > now) return;
  lanes[lane] = now + 2600;
  const el = document.createElement('div'); el.className = 'dm' + (mine ? ' mine' : '');
  const b = document.createElement('b'); b.textContent = w.name; el.append(b, document.createTextNode(w.text));
  el.style.top = lane * (isMobile ? 34 : 42) + 'px';
  const dur = rand(10, 14); el.style.animationDuration = dur + 's';
  if (ambient) el.style.opacity = 0.7;
  $('#danmaku').appendChild(el); setTimeout(() => el.remove(), dur * 1000 + 200);
}
setInterval(() => { if (entered && wishes.length && !document.hidden) danmaku(wishes[Math.floor(Math.random() * wishes.length)], false, true); }, 5200);

const mask = $('#mask');
const modals = ['#mPhoto', '#mGift', '#mWish', '#mPhotoView', '#mGiftView', '#mChar', '#mBag', '#mQuality'];
const viewing = { photo: null, gift: null };
function anyModalOpen() { return modals.some((m) => !$(m).classList.contains('hidden')); }
function openModal(id) { closeModals(); $(id).classList.remove('hidden'); mask.classList.remove('hidden'); }
function closeModals() { modals.forEach((m) => $(m).classList.add('hidden')); mask.classList.add('hidden'); viewing.photo = viewing.gift = null; }
mask.addEventListener('click', closeModals);
document.querySelectorAll('.modal .close').forEach((b) => b.addEventListener('click', closeModals));
addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModals(); setAim(false); $('#drawer').classList.remove('open'); } });

const myName = () => localStorage.getItem('myName') || '';
const saveName = (n) => { if (n) localStorage.setItem('myName', n); };
const fmtTime = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// --- 挂照片 ---
let photoData = null;
$('#btnPhoto').onclick = () => { openModal('#mPhoto'); $('#photoName').value = myName(); };
$('#photoFile').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    photoData = await compressImage(f);
    $('#photoPreview').src = photoData; $('#drop').classList.add('has');
  } catch (err) { toast('这张图片读不出来，换一张试试'); }
};
async function compressImage(file) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const max = 720, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', 0.85);
}
$('#photoSubmit').onclick = async () => {
  if (!photoData) return toast('先选一张照片吧 📷');
  const btn = $('#photoSubmit'); btn.disabled = true; btn.textContent = '正在挂上去…';
  try {
    const name = $('#photoName').value.trim(); saveName(name);
    const p = await api('/api/photo', { image: photoData, name, caption: $('#photoCaption').value.trim(), frame: document.querySelector('input[name=frame]:checked').value });
    addPhoto(p, true); renderLists(); closeModals(); sound.chime();
    toast('✨ 照片已经挂在圣诞树上啦！转一转找找它');
    burst(treePoint(p.h, p.a, 0.3), 120, 1.5, [[1, 0.9, 0.5], [1, 1, 1]], { grav: 0.6 });
    focusAngle(p.a);
    photoData = null; $('#drop').classList.remove('has'); $('#photoFile').value = ''; $('#photoCaption').value = '';
  } catch (e) { toast('😢 ' + e.message); }
  btn.disabled = false; btn.textContent = '挂上去 ✨';
};
function focusAngle(a) {
  // 相机转到照片那一面：照片朝向 (cos a, sin a) → 相机 th 满足 sin(th)=cos a, cos(th)=sin a
  let th = Math.atan2(Math.cos(a), Math.sin(a));
  while (th - cam.th > Math.PI) th -= TAU; while (th - cam.th < -Math.PI) th += TAU;
  cam.tTh = th; cam.last = performance.now();
}

// --- 放礼物 ---
function pickGroup(sel) {
  const el = $(sel); el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); });
  return () => el.querySelector('.on');
}
const gEmoji = pickGroup('#giftEmoji'), gColor = pickGroup('#giftColor'), gRibbon = pickGroup('#giftRibbon');
$('#btnGift').onclick = () => { openModal('#mGift'); $('#giftFrom').value = myName(); };
$('#giftSubmit').onclick = async () => {
  const msg = $('#giftMsg').value.trim(); if (!msg) return toast('给礼物里藏一句话吧 💌');
  const btn = $('#giftSubmit'); btn.disabled = true;
  try {
    const from = $('#giftFrom').value.trim(); saveName(from);
    const g = await api('/api/gift', { from, to: $('#giftTo').value.trim(), message: msg, emoji: gEmoji().textContent, color: gColor().dataset.c, ribbon: gRibbon().dataset.c, size: $('#giftSize').value });
    addGift(g, true); renderLists(); closeModals(); sound.chime();
    toast('🎁 礼物已经放到树下啦！');
    $('#giftMsg').value = ''; $('#giftTo').value = '';
  } catch (e) { toast('😢 ' + e.message); }
  btn.disabled = false;
};

// --- 写祝福 ---
$('#btnWish').onclick = () => { openModal('#mWish'); $('#wishName').value = myName(); setTimeout(() => $('#wishText').focus(), 50); };
$('#wishQuick').onclick = (e) => { const b = e.target.closest('button'); if (b) $('#wishText').value = b.textContent; };
const sendWish = async () => {
  const text = $('#wishText').value.trim(); if (!text) return toast('写点什么吧 ✍️');
  try {
    const name = $('#wishName').value.trim(); saveName(name);
    const w = await api('/api/wish', { name, text });
    if (!seenWish.has(w.id)) { seenWish.add(w.id); wishes.push(w); danmaku(w, true); renderLists(); }
    $('#wishText').value = ''; closeModals(); sound.pop();
  } catch (e) { toast('😢 ' + e.message); }
};
$('#wishSubmit').onclick = sendWish;
$('#wishText').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendWish(); });

// --- 查看照片 ---
function openPhotoView(id) {
  const e = photos.get(id); if (!e) return;
  const p = e.data; openModal('#mPhotoView'); viewing.photo = id;
  $('#pvImg').src = p.url; $('#pvName').textContent = p.name; $('#pvCap').textContent = p.caption || '';
  $('#pvTime').textContent = '挂于 ' + fmtTime(p.time); $('#pvLikes').textContent = p.likes;
  const f = document.querySelector('.pv-frame'); const fc = { gold: '#f3d78a,#b8862c', red: '#e05a4f,#8e1b1b', green: '#3fae6a,#145a2a', silver: '#f4f6f8,#a9b0b8' }[p.frame] || '#f3d78a,#b8862c';
  f.style.background = `linear-gradient(135deg,${fc})`;
}
$('#pvLike').onclick = async () => {
  const id = viewing.photo; if (!id) return;
  const btn = $('#pvLike'); btn.classList.remove('liked'); void btn.offsetWidth; btn.classList.add('liked'); sound.pop();
  floatEmoji('❤️', 0.5);
  try { const r = await api(`/api/photo/${id}/like`, {}); $('#pvLikes').textContent = r.likes; const p = photos.get(id); if (p) p.data.likes = r.likes; }
  catch (e) { toast(e.message, '', 1500); }
};
$('#pvDel').onclick = () => adminDelete('photo', viewing.photo);

// --- 拆礼物 ---
function openGiftView(id) {
  const e = gifts.get(id); if (!e) return;
  const g = e.data; openModal('#mGiftView'); viewing.gift = id;
  const anim = $('#gvAnim'); anim.classList.remove('open'); anim.style.setProperty('--gc', g.color); anim.style.setProperty('--rc', g.ribbon);
  $('#gvEmoji').textContent = g.emoji; $('#gvTo').textContent = g.to; $('#gvFrom').textContent = g.from; $('#gvMsg').textContent = g.message;
  $('#gvMeta').textContent = `放于 ${fmtTime(g.time)} · 已被拆开 ${g.opens} 次`;
  e.open = 0.001;
  setTimeout(() => { anim.classList.add('open'); sound.chime(); confetti(); }, 350);
  api(`/api/gift/${id}/open`, {}).then((r) => { $('#gvMeta').textContent = `放于 ${fmtTime(r.time)} · 已被拆开 ${r.opens} 次`; }).catch(() => {});
  const p = e.group.position; burst(new THREE.Vector3(p.x, 0.8, p.z), 90, 1.6, [[1, 0.85, 0.3], [1, 0.4, 0.4], [0.5, 0.9, 1]], { grav: 1.5, vy: 1.5 });
}
$('#gvDel').onclick = () => adminDelete('gift', viewing.gift);
function confetti() {
  const cols = ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#ff79c6', '#fff'];
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('div'); c.className = 'confetti';
    c.style.left = '50%'; c.style.background = cols[i % cols.length];
    c.style.setProperty('--x', rand(-260, 260) + 'px'); c.style.setProperty('--y', rand(-300, 250) + 'px'); c.style.setProperty('--r', rand(-720, 720) + 'deg');
    document.body.appendChild(c); setTimeout(() => c.remove(), 2300);
  }
}
async function adminDelete(type, id) {
  if (!id || !confirm('确定删除吗？')) return;
  try { await api(`/api/admin/${type}/${id}`, null, 'DELETE'); closeModals(); toast('已删除');
    if (type === 'photo') removePhoto(id); else if (type === 'gift') removeGift(id); else wishes = wishes.filter((w) => w.id !== id);
    renderLists();
  } catch (e) { toast(e.message); }
}

// --- 其它按钮 ---
$('#btnFirework').onclick = () => { doFirework(); react('firework'); };
$('#btnSnowball').onclick = () => setAim(!aimMode);
function renderPlayers(list) {
  const ul = $('#playersList'); if (!ul) return; ul.innerHTML = '';
  list.forEach((pl) => { const li = document.createElement('li'); li.textContent = `${pl.avatar} ${pl.name}${pl.cid === CID ? '（我）' : ''}`; ul.appendChild(li); });
  if (!list.length) ul.innerHTML = '<li>暂时只有你一个人</li>';
}
$('#onlineBtn').onclick = () => $('#playersPanel').classList.toggle('hidden');
function chatBubble(c, mine) {
  const el = document.createElement('div'); el.className = 'chat-bubble' + (mine ? ' mine' : '');
  const b = document.createElement('b'); b.textContent = `${c.avatar || '🎄'} ${c.name}`;
  el.append(b, document.createTextNode(c.text));
  const feed = $('#chatFeed'); feed.appendChild(el);
  while (feed.children.length > 6) feed.firstChild.remove();
  setTimeout(() => el.remove(), 9000);
}
$('#chatBar').onsubmit = async (e) => {
  e.preventDefault();
  const inp = $('#chatInput'), text = inp.value.trim(); if (!text) return;
  inp.value = '';
  chatBubble({ name: myName(), avatar: myAvatar(), text }, true);
  try { await api('/api/chat', { text, name: myName(), avatar: myAvatar() }); } catch (err) { toast(err.message, '', 1800); }
};
let heartCombo = 0, heartTimer = null;
$('#heartBtn').onclick = () => {
  heartCombo++; clearTimeout(heartTimer);
  $('#heartCombo').textContent = heartCombo > 1 ? 'x' + heartCombo : '';
  $('#heartBtn').classList.remove('beat'); void $('#heartBtn').offsetWidth; $('#heartBtn').classList.add('beat');
  floatEmoji('❤️', rand(0.75, 0.92)); if (soundOn.fx) sound.pop();
  react('heart', '❤️', null, rand(0.75, 0.92), 0.5);
  if (heartCombo >= 10) { for (let i = 0; i < 24; i++) setTimeout(() => floatEmoji('❤️', Math.random()), i * 60); toast('💖 爱心雨！全屋都看见啦'); heartCombo = 0; $('#heartCombo').textContent = ''; }
  heartTimer = setTimeout(() => { heartCombo = 0; $('#heartCombo').textContent = ''; }, 2500);
};
$('#reactions').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; floatEmoji(b.textContent, rand(0.3, 0.7)); if (soundOn.fx) sound.pop(); react('emoji', b.textContent); };
const soundOn = { music: true, fx: true };
$('#btnMusic').onclick = () => { soundOn.music = !soundOn.music; sound.setMusic(soundOn.music); $('#btnMusic').classList.toggle('off', !soundOn.music); };
$('#btnSound').onclick = () => { soundOn.fx = !soundOn.fx; sound.setFire(soundOn.fx); $('#btnSound').classList.toggle('off', !soundOn.fx); };
const MODES = ['经典暖光', '鎏金', '冰雪', '彩虹'];
let mode = 0;
$('#btnLights').onclick = () => { mode = (mode + 1) % 4; treeMat.uniforms.uMode.value = mode; toast('💡 圣诞树灯光：' + MODES[mode], '', 1500); if (soundOn.fx) sound.pop(); };
$('#btnSnow').onclick = () => { snowIn.visible = !snowIn.visible; $('#btnSnow').classList.toggle('off', !snowIn.visible); toast(snowIn.visible ? '❄️ 屋里下起了魔法雪' : '魔法雪停了', '', 1500); };
$('#btnSnow').classList.add('off');
if (!document.documentElement.requestFullscreen) $('#btnFull').classList.add('hidden');
$('#btnFull').onclick = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); };
// 移动端切回前台后自动恢复声音
addEventListener('pointerdown', () => { if (entered && sound.ctx && sound.ctx.state === 'suspended') sound.ctx.resume(); }, { passive: true });
$('#btnBook').onclick = () => { $('#drawer').classList.toggle('open'); renderLists(); renderStats(); };
$('#drawerClose').onclick = () => $('#drawer').classList.remove('open');
document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
  $('#listWishes').classList.toggle('hidden', b.dataset.tab !== 'wishes');
  $('#listPhotos').classList.toggle('hidden', b.dataset.tab !== 'photos');
  $('#listGifts').classList.toggle('hidden', b.dataset.tab !== 'gifts');
});

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function renderLists() {
  const lw = $('#listWishes'); lw.innerHTML = '';
  if (!wishes.length) lw.appendChild(el('div', 'empty', '还没有祝福，来写第一条吧 💌'));
  [...wishes].reverse().slice(0, 150).forEach((w) => {
    const li = el('li'); li.append(el('b', '', w.name + '：'), document.createTextNode(w.text), el('small', '', fmtTime(w.time)));
    if (ADMIN) { const d = el('button', 'del', '删除'); d.onclick = () => adminDelete('wish', w.id); li.appendChild(d); }
    lw.appendChild(li);
  });
  const lp = $('#listPhotos'); lp.innerHTML = '';
  if (!photos.size) lp.appendChild(el('div', 'empty', '树上还没有照片 📷'));
  [...photos.values()].reverse().forEach((e) => {
    const d = el('div'); d.style.backgroundImage = `url("${e.data.url}")`; d.title = e.data.name;
    d.onclick = () => { $('#drawer').classList.remove('open'); focusAngle(e.data.a); setTimeout(() => openPhotoView(e.data.id), 500); };
    lp.appendChild(d);
  });
  const lg = $('#listGifts'); lg.innerHTML = '';
  if (!gifts.size) lg.appendChild(el('div', 'empty', '树下还没有礼物 🎁'));
  [...gifts.values()].reverse().forEach((e) => {
    const g = e.data, li = el('li', 'clickable');
    li.append(document.createTextNode(g.emoji + ' '), el('b', '', g.from), document.createTextNode(' 送给 '), el('b', '', g.to), el('small', '', `${fmtTime(g.time)} · 拆开 ${g.opens} 次`));
    li.onclick = () => { $('#drawer').classList.remove('open'); openGiftView(g.id); };
    lg.appendChild(li);
  });
}
function renderStats() {
  $('#stats').textContent = `🏠 来访 ${stats.visits} 次 · 📷 ${photos.size} 张照片 · 🎁 ${gifts.size} 份礼物 · 👁 窗外的他被看到了 ${stats.santaSeen} 次`;
}
function updateCountdown() {
  const now = new Date(), y = now.getFullYear();
  const m = now.getMonth(), d = now.getDate();
  let text;
  if (m === 11 && d === 24) text = '🌙 平安夜快乐';
  else if (m === 11 && d === 25) text = '🎄 圣诞快乐！';
  else {
    let xmas = new Date(y, 11, 25); if (now > xmas) xmas = new Date(y + 1, 11, 25);
    const days = Math.ceil((xmas - now) / 86400000);
    text = `🎅 距离圣诞还有 ${days} 天`;
  }
  $('#countdown').textContent = text;
}
updateCountdown(); setInterval(updateCountdown, 60000);

/* =====================================================================
 *  入口动画
 * ===================================================================== */
let entered = false;
(function introSnow() {
  const c = $('#introSnow'), g = c.getContext('2d'); let flakes = [];
  const resize = () => { c.width = innerWidth; c.height = innerHeight; flakes = Array.from({ length: Math.round(innerWidth / 6) }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: rand(1, 3.5), v: rand(0.4, 1.4), w: rand(0, TAU) })); };
  resize(); addEventListener('resize', resize);
  const loop = () => {
    if ($('#intro').style.display === 'none') return;
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of flakes) { f.y += f.v; f.w += 0.02; f.x += Math.sin(f.w) * 0.5; if (f.y > c.height) { f.y = -5; f.x = Math.random() * c.width; } g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill(); }
    requestAnimationFrame(loop);
  };
  loop();
})();
$('#enterBtn').onclick = () => {
  sound.init(); sound.setMusic(true); sound.setFire(true);
  $('#enterBtn').disabled = true;
  $('#door').classList.add('open');
  sound.jingle();
  setTimeout(() => $('#cabinWrap').classList.add('zoom'), 700);
  setTimeout(() => {
    $('#intro').classList.add('leaving'); $('#ui').classList.remove('hidden'); entered = true;
    if (typeof enterHouse === 'function') enterHouse(currentHouse);
    cam.th = 0.9; cam.ph = 0.55; cam.dist = 8.5; cam.tTh = 0; cam.tPh = 0.1; cam.last = performance.now();
    setTimeout(() => { $('#intro').style.display = 'none'; }, 1500);
    setTimeout(() => { $('#hint').style.opacity = 0; }, 9000);
    if (!wishes.length) setTimeout(() => danmaku({ name: '阿东', text: '欢迎来到我的圣诞屋！挂张照片、放份礼物吧 🎄' }, false), 2500);
  }, 2000);
};


/* =====================================================================
 *  2.0 圣诞世界：人物 / 移动 / 玩具 / 小镇 / 圣诞老人发现机制
 * ===================================================================== */
const HOUSES = [
  { id: 'main', icon: '🏠', name: '圣诞主屋', tint: 0xffffff, game: '摇圣诞树收集星光', act: '摇树收集 ⭐' },
  { id: 'workshop', icon: '🧸', name: '玩具工坊', tint: 0xcfe0ff, game: '让玩具火车跑起来', act: '开火车 🚂' },
  { id: 'dessert', icon: '🍰', name: '圣诞甜品屋', tint: 0xffd9e8, game: '给姜饼点上糖霜', act: '做姜饼 🍪' },
  { id: 'snowman', icon: '⛄', name: '雪人小屋', tint: 0xd8f4ff, game: '堆一个大雪人', act: '堆雪人 ⛄' },
  { id: 'cinema', icon: '🎬', name: '圣诞电影院', tint: 0xb8b8d8, game: '点亮大银幕', act: '放电影 🎬' },
  { id: 'aurora', icon: '🌌', name: '极光观景屋', tint: 0xc8ffe0, game: '对着极光许愿', act: '许愿 🌟' },
];
let currentHouse = 'main';
const houseScore = JSON.parse(localStorage.getItem('houseScore') || '{}');
const townEl = $('#townHouses');
HOUSES.forEach((h) => {
  const b = document.createElement('button');
  b.className = 'town-house' + (h.id === currentHouse ? ' on' : '');
  b.innerHTML = `<b>${h.icon}</b>${h.name}`;
  b.onclick = () => { currentHouse = h.id; townEl.querySelectorAll('.town-house').forEach((x) => x.classList.toggle('on', x === b)); sound.init?.(); sound.pop?.(); };
  townEl.appendChild(b);
});

/* ---------- 人物 ---------- */
const charCfg = Object.assign({ name: myName() || '阿东', gender: 'm', hair: '#2b1a12', coat: '#b3262b', pants: '#2c3e63', scarf: '#e8b64c', hat: 1, height: 1 },
  JSON.parse(localStorage.getItem('adongChar') || '{}'));
const player = new THREE.Group(); player.position.set(0, 0, 5.2); scene.add(player);
let pParts = {};
function matC(c, r = 0.85) { return std({ color: new THREE.Color(c), roughness: r }); }
function buildPlayer() {
  while (player.children.length) player.remove(player.children[0]);
  const g = new THREE.Group(); player.add(g); pParts = { g };
  const skin = matC('#f2c49b', 0.6), coat = matC(charCfg.coat, 0.9), pants = matC(charCfg.pants), hairM = matC(charCfg.hair, 0.95);
  const sph = (r, m, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), m); o.position.set(x, y, z); parent.add(o); return o; };
  const cyl = (r1, r2, h, m, x, y, z, parent = g) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 16), m); o.position.set(x, y, z); parent.add(o); return o; };
  // 腿(枢轴在髋部)
  [-0.14, 0.14].forEach((x, i) => {
    const leg = new THREE.Group(); leg.position.set(x, 0.86, 0); g.add(leg);
    cyl(0.11, 0.09, 0.72, pants, 0, -0.36, 0, leg);
    const boot = box(0.17, 0.12, 0.3, matC('#3a2214'), 0, -0.8, 0.05, leg);
    pParts[i ? 'legR' : 'legL'] = leg;
  });
  // 躯干:外套(女生裙摆)
  cyl(0.3, charCfg.gender === 'f' ? 0.46 : 0.36, 0.78, coat, 0, 1.24, 0);
  sph(0.3, coat, 0, 1.62, 0).scale.set(1, 0.55, 0.85);
  box(0.1, 0.7, 0.04, matC('#f5ecd8'), 0, 1.26, 0.31);
  [1.45, 1.25, 1.05].forEach((y) => sph(0.035, mGold, 0, y, 0.35));
  // 手臂(枢轴在肩)
  [-0.38, 0.38].forEach((x, i) => {
    const arm = new THREE.Group(); arm.position.set(x, 1.56, 0); arm.rotation.z = (i ? -1 : 1) * 0.14; g.add(arm);
    cyl(0.09, 0.075, 0.62, coat, 0, -0.3, 0, arm);
    sph(0.085, matC('#b3262b'), 0, -0.66, 0, arm);
    pParts[i ? 'armR' : 'armL'] = arm;
  });
  // 头/脸/头发
  sph(0.27, skin, 0, 1.98, 0);
  [-0.1, 0.1].forEach((x) => sph(0.032, matC('#1a1a1a', 0.3), x, 2.02, 0.25));
  sph(0.045, matC('#e89a7a'), 0, 1.94, 0.27);
  [-0.17, 0.17].forEach((x) => { const c = sph(0.06, matC('#f2a0a0'), x, 1.9, 0.2); c.scale.z = 0.4; });
  const hair = sph(0.29, hairM, 0, 2.06, -0.04); hair.scale.set(1, 0.82, 1);
  if (charCfg.gender === 'f') { const back = box(0.44, 0.62, 0.16, hairM, 0, 1.72, -0.24); back.rotation.x = 0.08; }
  // 围巾
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.09, 12, 24), matC(charCfg.scarf, 1));
  scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.72; g.add(scarf);
  box(0.16, 0.42, 0.05, matC(charCfg.scarf, 1), 0.14, 1.42, 0.3);
  // 圣诞帽
  if (charCfg.hat) {
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.07, 12, 24), matC('#ffffff', 1));
    brim.rotation.x = Math.PI / 2; brim.position.y = 2.2; g.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.55, 20), matC('#c0392b', 0.95));
    cone.position.set(0.06, 2.48, 0); cone.rotation.z = -0.28; g.add(cone);
    sph(0.09, matC('#ffffff', 1), 0.22, 2.68, 0);
  }
  // 昵称牌
  const nameTex = textTex(512, 128, (c2, w, h) => {
    c2.fillStyle = 'rgba(30,14,8,.72)'; c2.beginPath(); c2.roundRect(56, 24, w - 112, 80, 40); c2.fill();
    c2.strokeStyle = '#e8b64c'; c2.lineWidth = 4; c2.stroke();
    c2.fillStyle = '#ffe9c9'; c2.font = 'bold 52px sans-serif'; c2.textAlign = 'center'; c2.fillText(charCfg.name || '访客', w / 2, 82);
  });
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthWrite: false }));
  tag.scale.set(1.5, 0.375, 1); tag.position.y = 2.95; g.add(tag);
  const pShadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  pShadow.rotation.x = -Math.PI / 2; pShadow.position.y = 0.02; g.add(pShadow);
  g.scale.setScalar(charCfg.height || 1);
}
buildPlayer();
player.visible = false;

/* ---------- 宠物小猫 ---------- */
const pet = new THREE.Group(); scene.add(pet);
(function buildPet() {
  const fur = matC('#e8e0d0', 1), dark = matC('#8a6a4a', 1);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), fur); body.scale.set(1.25, 0.8, 0.85); body.position.y = 0.32; pet.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), fur); head.position.set(0.34, 0.48, 0); pet.add(head);
  [-0.1, 0.1].forEach((z) => { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 8), dark); ear.position.set(0.32, 0.66, z); pet.add(ear); });
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.5, 8), dark);
  tail.position.set(-0.36, 0.5, 0); tail.rotation.z = 0.9; pet.add(tail); pet.userData.tail = tail;
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mGold); bell.position.set(0.42, 0.34, 0); pet.add(bell);
  pet.position.set(2.5, 0, 4);
})();
const petAI = { tx: 2.5, tz: 4, wait: 0 };
pet.visible = false;

/* ---------- 房屋布景(同场景切换) ---------- */
const houseProps = {};
function propGroup(id) { const g = new THREE.Group(); g.visible = false; scene.add(g); houseProps[id] = g; return g; }
(function buildHouses() {
  // 玩具工坊:工作台+火车轨道
  const ws = propGroup('workshop');
  box(4.6, 0.18, 1.4, mWood, -5.5, 1.05, 3.5, ws);
  [[-7.5, 3], [-3.5, 3], [-7.5, 4], [-3.5, 4]].forEach(([x, z]) => box(0.16, 1, 0.16, mDarkWood, x, 0.5, z, ws));
  const track = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.05, 8, 64), matC('#5a5a66', 0.4));
  track.rotation.x = Math.PI / 2; track.position.set(4.5, 0.06, 4.5); ws.add(track);
  const train = new THREE.Group(); train.position.set(4.5, 0, 4.5); ws.add(train); ws.userData.train = train;
  box(0.9, 0.45, 0.5, matC('#c0392b'), 0, 0.38, 0, train);
  box(0.4, 0.45, 0.48, matC('#2c3e63'), -0.28, 0.78, 0, train);
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.4, 12), matC('#222')); chim.position.set(0.32, 0.8, 0); train.add(chim);
  [-0.3, 0.3].forEach((x) => [-0.27, 0.27].forEach((z) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), matC('#1a1a1a')); w.rotation.x = Math.PI / 2; w.position.set(x, 0.14, z); train.add(w); }));
  // 甜品屋:柜台+大蛋糕
  const ds = propGroup('dessert');
  box(5, 1.15, 1.3, matC('#7a4a2a'), -4.5, 0.58, 4.2, ds);
  box(5.2, 0.12, 1.5, matC('#f5e6d0'), -4.5, 1.2, 4.2, ds);
  [[0.85, '#f7c8d8', 1.55], [0.62, '#fff3e0', 2.05], [0.4, '#c0392b', 2.5]].forEach(([r, c, y]) => {
    const cake = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.5, 28), matC(c, 0.7)); cake.position.set(-4.5, y, 4.2); ds.add(cake);
  });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const ch = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), matC('#c0392b', 0.35)); ch.position.set(-4.5 + Math.cos(a) * 0.62, 1.86, 4.2 + Math.sin(a) * 0.62); ds.add(ch); }
  // 雪人小屋
  const sn = propGroup('snowman');
  const snowM = matC('#f4f8ff', 1);
  [[0.95, 0.8], [0.65, 2.05], [0.45, 3.0]].forEach(([r, y]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), snowM); s.position.set(5, y, 3.5); sn.add(s); });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 12), matC('#e67e22')); nose.rotation.x = Math.PI / 2; nose.position.set(5, 3.0, 4.05); sn.add(nose);
  [-0.16, 0.16].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), matC('#111')); e.position.set(5 + x, 3.18, 3.9); sn.add(e); });
  const sc2 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 12, 24), matC('#c0392b', 1)); sc2.rotation.x = Math.PI / 2; sc2.position.set(5, 2.62, 3.5); sn.add(sc2);
  sn.userData.snowman = sn.children[0];
  // 电影院:大银幕+座椅
  const ci = propGroup('cinema');
  box(7.4, 3.9, 0.18, matC('#1a1a22'), 0, 3.4, -6.7, ci);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(6.9, 3.45),
    new THREE.MeshBasicMaterial({ map: textTex(1024, 512, (c2, w, h) => {
      const gr = c2.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d1a3a'); gr.addColorStop(1, '#3a5a8a');
      c2.fillStyle = gr; c2.fillRect(0, 0, w, h); c2.fillStyle = '#fff';
      for (let i = 0; i < 160; i++) c2.fillRect(Math.random() * w, Math.random() * h * 0.7, 3, 3);
      c2.fillStyle = '#eef3fb'; c2.beginPath(); c2.moveTo(0, h); c2.quadraticCurveTo(w / 2, h * 0.62, w, h); c2.fill();
      c2.fillStyle = '#ffe9c9'; c2.font = 'bold 84px "STKaiti",serif'; c2.textAlign = 'center';
      c2.fillText('阿东的圣诞电影', w / 2, h * 0.42);
    }) }));
  screen.position.set(0, 3.4, -6.58); ci.add(screen); ci.userData.screen = screen;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
    box(0.85, 0.55, 0.8, matC('#8e1620', 1), -2.6 + i * 1.3, 0.45, 2.2 + r * 1.7, ci);
    box(0.85, 0.9, 0.22, matC('#7a1220', 1), -2.6 + i * 1.3, 0.95, 2.55 + r * 1.7, ci);
  }
  // 极光屋:极光幕
  const au = propGroup('aurora');
  const auroraTex = canvasTex(1024, 512, (c2, w, h) => {
    c2.clearRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      const gr = c2.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(80,255,180,0)'); gr.addColorStop(0.4, `rgba(${60 + i * 30},255,${170 - i * 15},.5)`); gr.addColorStop(1, 'rgba(120,80,255,0)');
      c2.fillStyle = gr; c2.beginPath(); c2.moveTo(0, h * 0.25 + i * 36);
      for (let x = 0; x <= w; x += 32) c2.lineTo(x, h * 0.25 + i * 36 + Math.sin(x * 0.008 + i * 1.7) * 55);
      c2.lineTo(w, h); c2.lineTo(0, h); c2.fill();
    }
  });
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(26, 11),
    new THREE.MeshBasicMaterial({ map: auroraTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  aurora.position.set(0, 8.5, -19); au.add(aurora); au.userData.aurora = aurora;
})();
function enterHouse(id) {
  currentHouse = id;
  const h = HOUSES.find((x) => x.id === id) || HOUSES[0];
  Object.entries(houseProps).forEach(([k, g]) => { g.visible = k === id; });
  mWall.color.setHex(h.tint);
  $('#houseTitle').textContent = id === 'main' ? '阿东的圣诞世界' : h.name;
  player.visible = true; pet.visible = true;
  player.position.set(0, 0, 5.2); player.rotation.y = Math.PI;
  worldFollow = true;
  const panel = $('#housePanel');
  panel.innerHTML = `${h.icon} <b>${h.name}</b> · ${h.game} · 得分 <b id="houseScore">${houseScore[id] || 0}</b><button id="houseAct">${h.act}</button>`;
  panel.classList.remove('hidden');
  $('#houseAct').onclick = () => houseGame(id);
  toast(`${h.icon} 欢迎来到${h.name}！摇杆走动，靠近物品互动`, '', 3200);
}
function houseGame(id) {
  houseScore[id] = (houseScore[id] || 0) + 1;
  localStorage.setItem('houseScore', JSON.stringify(houseScore));
  const el = $('#houseScore'); if (el) el.textContent = houseScore[id];
  sound.pop?.();
  if (id === 'main') { doShake(); burst(starWorld(), 140, 2.2, [[1, 0.85, 0.3], [1, 1, 1]], { grav: 1 }); }
  else if (id === 'workshop') { houseProps.workshop.userData.spin = 6; toast('🚂 小火车出发啦！'); }
  else if (id === 'dessert') { burst(new THREE.Vector3(-4.5, 2.8, 4.2), 90, 1.4, [[1, 0.6, 0.8], [1, 1, 1]], { grav: 1.2 }); toast('🍪 姜饼做好啦，香喷喷！'); }
  else if (id === 'snowman') { const s = houseProps.snowman.userData.snowman; s.scale.multiplyScalar(1.04); toast('⛄ 雪人又长大了一点！'); }
  else if (id === 'cinema') { doFirework(new THREE.Vector3(0, 5.5, -4)); toast('🎬 电影开始啦，安静观影~'); }
  else if (id === 'aurora') { burst(new THREE.Vector3(rand(-3, 3), 6, -5), 160, 2, [[0.4, 1, 0.7], [0.6, 0.5, 1]], { grav: 0.5 }); toast('🌟 愿望送到极光里啦！'); }
}
$('#btnTown').onclick = () => backToTown();
function backToTown() {
  entered = false; worldFollow = false;
  $('#ui').classList.add('hidden');
  const intro = $('#intro');
  intro.style.display = ''; intro.classList.remove('leaving');
  $('#door').classList.remove('open'); $('#cabinWrap').classList.remove('zoom');
  $('#enterBtn').disabled = false;
}

/* ---------- 移动 / 相机 ---------- */
let worldFollow = false;
const keys = {};
addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; if (e.key === ' ') { e.preventDefault(); jump(); } if (e.key.toLowerCase() === 'e') doInteract(); });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
const joyVec = { x: 0, y: 0 };
(function joystick() {
  const joy = $('#joy'), knob = $('#joyKnob'); let pid = null;
  const set = (e) => {
    const r = joy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    joyVec.x = dx; joyVec.y = dy;
    knob.style.transform = `translate(calc(-50% + ${dx * 32}px), calc(-50% + ${dy * 32}px))`;
  };
  joy.addEventListener('pointerdown', (e) => { pid = e.pointerId; joy.setPointerCapture(pid); set(e); e.stopPropagation(); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === pid) set(e); });
  const end = (e) => { if (e.pointerId === pid) { pid = null; joyVec.x = joyVec.y = 0; knob.style.transform = 'translate(-50%,-50%)'; } };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
})();
const P = { vy: 0, grounded: true, walkT: 0, sitT: 0, waveT: 0, yaw: Math.PI };
function jump() { if (entered && P.grounded) { P.vy = 4.6; P.grounded = false; } }
$('#btnJump').onclick = jump;
$('#btnWave').onclick = () => { P.waveT = 1.6; toast('👋 你挥了挥手'); react('emoji', '👋'); };
const colliders = [
  { x: 0, z: 0, r: 2.35 }, { x: FIRE.x, z: -6.2, r: 2.1 }, { x: 7.55, z: 2.5, r: 1.9 },
  { x: 8.55, z: -3.5, r: 1.6 }, { x: -7.85, z: -1.15, r: 0.55 },
];
function collide(pos) {
  pos.x = clamp(pos.x, ROOM.x0 + 0.55, ROOM.x1 - 0.55);
  pos.z = clamp(pos.z, ROOM.z0 + 0.55, ROOM.z1 - 0.55);
  for (const c of colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.32;
    if (d < min && d > 0.001) { pos.x = c.x + dx / d * min; pos.z = c.z + dz / d * min; }
  }
}
function updatePlayer(dt, t) {
  if (!entered || !player.visible) return;
  let ix = joyVec.x, iz = joyVec.y;
  if (keys.w || keys.arrowup) iz -= 1; if (keys.s || keys.arrowdown) iz += 1;
  if (keys.a || keys.arrowleft) ix -= 1; if (keys.d || keys.arrowright) ix += 1;
  const mag = Math.min(1, Math.hypot(ix, iz));
  const run = keys.shift ? 1.7 : 1;
  const speed = 3.1 * run;
  if (mag > 0.12 && P.sitT <= 0) {
    // 相对相机方向移动
    const sin = Math.sin(cam.th), cos = Math.cos(cam.th);
    const mx = (ix * cos - iz * sin), mz = (-ix * sin - iz * cos);
    const mm = Math.hypot(mx, mz) || 1;
    player.position.x += mx / mm * speed * mag * dt;
    player.position.z += mz / mm * speed * mag * dt;
    const targetYaw = Math.atan2(mx / mm, mz / mm);
    let dy = targetYaw - P.yaw;
    while (dy > Math.PI) dy -= TAU; while (dy < -Math.PI) dy += TAU;
    P.yaw += dy * Math.min(1, dt * 10);
    P.walkT += dt * (run > 1 ? 13 : 9);
  } else P.walkT *= Math.pow(0.001, dt);
  collide(player.position);
  // 跳跃重力
  if (!P.grounded) {
    player.position.y += P.vy * dt; P.vy -= 11 * dt;
    if (player.position.y <= 0) { player.position.y = 0; P.grounded = true; P.vy = 0; }
  }
  player.rotation.y = P.yaw;
  const sw = Math.sin(P.walkT) * Math.min(1, mag + 0.001) * 0.65;
  const sitting = P.sitT > 0;
  if (sitting) P.sitT -= dt;
  pParts.legL.rotation.x = sitting ? -1.5 : sw;
  pParts.legR.rotation.x = sitting ? -1.5 : -sw;
  pParts.armL.rotation.x = sitting ? -0.4 : -sw * 0.8;
  if (P.waveT > 0) { P.waveT -= dt; pParts.armR.rotation.z = -2.6 + Math.sin(t * 14) * 0.45; pParts.armR.rotation.x = 0; }
  else { pParts.armR.rotation.z = -0.14; pParts.armR.rotation.x = sitting ? -0.4 : sw * 0.8; }
  pParts.g.position.y = sitting ? -0.52 : Math.abs(Math.sin(P.walkT)) * 0.06 * mag;
  pParts.g.rotation.x = sitting ? 0.12 : mag * 0.08;
  // 宠物跟随闲逛
  petAI.wait -= dt;
  const pd = Math.hypot(player.position.x - pet.position.x, player.position.z - pet.position.z);
  if (petAI.wait <= 0) {
    if (pd > 5) { petAI.tx = player.position.x + rand(-1.6, 1.6); petAI.tz = player.position.z + rand(-1.6, 1.6); }
    else { petAI.tx = clamp(pet.position.x + rand(-3, 3), -8, 8); petAI.tz = clamp(pet.position.z + rand(-3, 3), -6, 8); }
    petAI.wait = rand(2.5, 5);
  }
  const pdx = petAI.tx - pet.position.x, pdz = petAI.tz - pet.position.z, pdist = Math.hypot(pdx, pdz);
  if (pdist > 0.25) {
    pet.position.x += pdx / pdist * 1.5 * dt; pet.position.z += pdz / pdist * 1.5 * dt;
    pet.rotation.y = Math.atan2(pdx, pdz) - Math.PI / 2;
    pet.position.y = Math.abs(Math.sin(t * 10)) * 0.05;
  }
  if (pet.userData.tail) pet.userData.tail.rotation.x = Math.sin(t * 6) * 0.4;
  // 火车/极光动画
  const ws = houseProps.workshop;
  if (ws.visible && ws.userData.spin > 0) {
    ws.userData.spin -= dt;
    const tr = ws.userData.train, a = t * 1.4;
    tr.position.set(4.5 + Math.cos(a) * 2.6, 0, 4.5 + Math.sin(a) * 2.6);
    tr.rotation.y = -a;
  }
  const au = houseProps.aurora;
  if (au.visible) au.userData.aurora.material.opacity = 0.75 + 0.25 * Math.sin(t * 0.7);
  updateInteractPrompt();
  updateSantaDiscovery(dt);
}
function updateFollowCamera(dt) {
  const idle = performance.now() - cam.last > 25000;
  if (idle) cam.tTh += (Math.sin(performance.now() * 0.00005) * 0.3 - cam.tTh) * dt * 0.2;
  const k = Math.min(1, dt * 4);
  cam.th += (cam.tTh - cam.th) * k; cam.ph += (cam.tPh - cam.ph) * k; cam.dist += (cam.tDist - cam.dist) * k;
  const target = new THREE.Vector3(player.position.x, 1.7, player.position.z);
  const cp = Math.cos(cam.ph);
  camera.position.set(
    target.x + Math.sin(cam.th) * cp * cam.dist,
    target.y + Math.sin(cam.ph) * cam.dist,
    target.z + Math.cos(cam.th) * cp * cam.dist);
  camera.position.x = clamp(camera.position.x, ROOM.x0 + 0.4, ROOM.x1 - 0.4);
  camera.position.z = clamp(camera.position.z, ROOM.z0 + 0.4, ROOM.z1 - 0.4);
  camera.position.y = clamp(camera.position.y, 0.6, ROOM.h - 0.5);
  camera.lookAt(target.x, target.y + 0.35, target.z);
}

/* ---------- 物品互动 ---------- */
const interactables = [
  { id: 'fire', label: '🔥 烤火', x: FIRE.x, z: -5.2, r: 2.6 },
  { id: 'tree', label: '🎄 切换树灯', x: 0, z: 0, r: 3.4 },
  { id: 'sofa', label: '🛋️ 坐下休息', x: 6.6, z: 2.5, r: 2.2 },
  { id: 'window', label: '🪟 看窗外', x: WIN.cx, z: -5.6, r: 2.2 },
  { id: 'door', label: '🚪 回圣诞小镇', x: 0, z: 8.2, r: 1.8 },
  { id: 'pet', label: '🐱 摸摸小猫', x: 0, z: 0, r: 1.4, dyn: () => pet.position },
];
let nearInteract = null;
function updateInteractPrompt() {
  nearInteract = null;
  for (const it of interactables) {
    const p = it.dyn ? it.dyn() : it;
    if (Math.hypot(player.position.x - p.x, player.position.z - p.z) < it.r) { nearInteract = it; break; }
  }
  const el = $('#interactPrompt');
  if (nearInteract) { el.textContent = nearInteract.label + '（点互动 / 按 E）'; el.classList.remove('hidden'); }
  else el.classList.add('hidden');
}
function doInteract() {
  if (!entered || !nearInteract) return;
  const id = nearInteract.id;
  if (id === 'fire') { toast('🔥 壁炉边好暖和，脸都烤红啦'); burst(new THREE.Vector3(FIRE.x, 1.2, -5.8), 60, 1, [[1, 0.6, 0.2], [1, 0.85, 0.4]], { grav: -0.6 }); }
  else if (id === 'tree') $('#btnLights').click();
  else if (id === 'sofa') { player.position.set(7.1, 0, 2.5); P.yaw = -Math.PI / 2; P.sitT = 4; toast('🛋️ 坐下歇一会儿，听听炉火声'); }
  else if (id === 'window') { toast('🪟 窗外雪好大……远处好像有人影'); S.next = Math.min(S.next, 4); }
  else if (id === 'door') backToTown();
  else if (id === 'pet') { toast('🐱 小猫蹭了蹭你的手，叮铃~'); sound.pop?.(); floatEmoji('💕', 0.5); }
}
$('#btnInteract').onclick = doInteract;
function worldClick(e) {
  // 点击玩具触发动画
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(toyPickMeshes, false);
  if (hits.length) {
    const toy = hits[0].object.userData.toy;
    selectedToy = toy; toy.anim = 1.2;
    toast(`${toy.icon} ${toy.name} 动起来啦！背包里可旋转/放大/收回`);
    sound.pop?.();
    return true;
  }
  return false;
}

/* ---------- 圣诞老人发现机制 ---------- */
let santaMeter = 0, santaCooldown = 0;
function isHiding() {
  const behindSofa = player.position.x > 6.2 && player.position.z > 0.6 && player.position.z < 4.4;
  const behindCurtain = player.position.z < -5.4 && (player.position.x < 2.6 || player.position.x > 6.6);
  return behindSofa || behindCurtain || P.sitT > 0;
}
function updateSantaDiscovery(dt) {
  santaCooldown = Math.max(0, santaCooldown - dt);
  const nearWindow = player.position.z < -4.2 && player.position.x > 2.2 && player.position.x < 7;
  const staring = S.state === 'stare' || S.state === 'in';
  if (staring && nearWindow && !isHiding() && santaCooldown <= 0 && currentHouse === 'main') {
    santaMeter += dt;
    $('#santaWarn').classList.remove('hidden');
    if (santaMeter > 2.2) {
      santaMeter = 0; santaCooldown = 90;
      $('#santaWarn').classList.add('hidden');
      toast('🎅 糟糕！圣诞老人发现你了！被送回小镇啦', 'scary', 4000);
      sound.santaGone?.();
      saveWorld();
      setTimeout(backToTown, 900);
    }
  } else {
    santaMeter = Math.max(0, santaMeter - dt * 1.5);
    if (santaMeter <= 0) $('#santaWarn').classList.add('hidden');
  }
}
function saveWorld() {
  localStorage.setItem('adongChar', JSON.stringify(charCfg));
  localStorage.setItem('adongToys', JSON.stringify(placedToys.map((t) => ({ kind: t.kind, x: t.group.position.x, z: t.group.position.z, ry: t.group.rotation.y, s: t.group.scale.x }))));
}

/* ---------- 玩具背包 ---------- */
const TOYS = [
  { kind: 'bear', icon: '🧸', name: '泰迪熊' }, { kind: 'snowman', icon: '⛄', name: '小雪人' },
  { kind: 'train', icon: '🚂', name: '圣诞火车' }, { kind: 'deer', icon: '🦌', name: '小鹿玩偶' },
  { kind: 'robot', icon: '🤖', name: '圣诞机器人' }, { kind: 'star', icon: '⭐', name: '发光星星' },
  { kind: 'minitree', icon: '🎄', name: '小型圣诞树' }, { kind: 'gift', icon: '🎁', name: '礼物盒' },
];
const placedToys = [], toyPickMeshes = [];
let selectedToy = null;
function buildToy(kind) {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (kind === 'bear') {
    const fur = matC('#a9743f', 1);
    add(new THREE.SphereGeometry(0.3, 18, 14), fur, 0, 0.34, 0).scale.set(1, 1.1, 0.9);
    add(new THREE.SphereGeometry(0.22, 18, 14), fur, 0, 0.82, 0);
    [-0.16, 0.16].forEach((x) => add(new THREE.SphereGeometry(0.09, 12, 10), fur, x, 1.0, 0));
    add(new THREE.SphereGeometry(0.1, 12, 10), matC('#e8cfa8', 1), 0, 0.76, 0.18);
    [-0.34, 0.34].forEach((x) => add(new THREE.SphereGeometry(0.11, 12, 10), fur, x, 0.45, 0.05));
    const bow = add(new THREE.TorusGeometry(0.11, 0.045, 10, 20), matC('#c0392b', 1), 0, 0.62, 0.22); bow.rotation.x = 0.4;
  } else if (kind === 'snowman') {
    const sm = matC('#f4f8ff', 1);
    add(new THREE.SphereGeometry(0.34, 20, 16), sm, 0, 0.32, 0);
    add(new THREE.SphereGeometry(0.24, 20, 16), sm, 0, 0.82, 0);
    const nose = add(new THREE.ConeGeometry(0.05, 0.3, 10), matC('#e67e22'), 0, 0.82, 0.32); nose.rotation.x = Math.PI / 2;
    const sc3 = add(new THREE.TorusGeometry(0.22, 0.07, 10, 20), matC('#1e8449', 1), 0, 0.62, 0); sc3.rotation.x = Math.PI / 2;
  } else if (kind === 'train') {
    box(0.85, 0.42, 0.46, matC('#1e8449'), 0, 0.36, 0, g);
    box(0.38, 0.42, 0.44, matC('#c0392b'), -0.26, 0.74, 0, g);
    add(new THREE.CylinderGeometry(0.08, 0.11, 0.36, 12), matC('#222'), 0.3, 0.74, 0);
    [-0.28, 0.28].forEach((x) => [-0.25, 0.25].forEach((z) => { const w = add(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 16), matC('#111'), x, 0.13, z); w.rotation.x = Math.PI / 2; }));
  } else if (kind === 'deer') {
    const fur = matC('#b07a45', 1);
    add(new THREE.SphereGeometry(0.3, 18, 14), fur, 0, 0.5, 0).scale.set(1.25, 0.9, 0.85);
    add(new THREE.SphereGeometry(0.2, 18, 14), fur, 0.42, 0.82, 0);
    add(new THREE.SphereGeometry(0.06, 10, 8), matC('#c0392b', 0.4), 0.6, 0.78, 0);
    [-0.12, 0.12].forEach((z) => { const ant = add(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 8), matC('#7a5a34'), 0.36, 1.12, z); ant.rotation.z = -0.4; ant.rotation.x = z > 0 ? 0.4 : -0.4; });
    [[-0.22, -0.14], [-0.22, 0.14], [0.22, -0.14], [0.22, 0.14]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.05, 0.045, 0.42, 10), fur, x, 0.21, z));
  } else if (kind === 'robot') {
    const metal = std({ color: 0xb8c4d4, roughness: 0.35, metalness: 0.75 });
    box(0.52, 0.62, 0.4, metal, 0, 0.55, 0, g);
    box(0.44, 0.38, 0.38, metal, 0, 1.08, 0, g);
    [-0.11, 0.11].forEach((x) => add(new THREE.SphereGeometry(0.05, 12, 10), std({ color: 0x33ffcc, emissive: 0x11aa88, emissiveIntensity: 1.6 }), x, 1.12, 0.2));
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), metal, 0, 1.42, 0);
    add(new THREE.SphereGeometry(0.06, 12, 10), matC('#c0392b', 0.4), 0, 1.6, 0);
    [-0.36, 0.36].forEach((x) => box(0.14, 0.5, 0.16, metal, x, 0.58, 0, g));
  } else if (kind === 'star') {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 0.2 : 0.46; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? shape.lineTo(x, y) : shape.moveTo(x, y); }
    shape.closePath();
    const starM = add(new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }),
      std({ color: 0xffd76a, emissive: 0xcc8800, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.5 }), 0, 0.62, -0.07);
    add(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 10), mGold, 0, 0.15, 0);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd76a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 }));
    gl.scale.set(1.6, 1.6, 1); gl.position.y = 0.62; g.add(gl);
  } else if (kind === 'minitree') {
    add(new THREE.CylinderGeometry(0.09, 0.12, 0.3, 12), matC('#5a3a1e'), 0, 0.15, 0);
    [[0.55, 0.75, 0.62], [0.42, 0.65, 1.05], [0.28, 0.55, 1.42]].forEach(([r, h, y]) =>
      add(new THREE.ConeGeometry(r, h, 20), matC('#1e6a34', 1), 0, y, 0));
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU), y = rand(0.45, 1.55), r = 0.58 * (1 - (y - 0.4) / 1.5);
      add(new THREE.SphereGeometry(0.045, 10, 8), std({ color: [0xff4444, 0xffd76a, 0x44aaff][i % 3], emissive: [0xaa1111, 0xaa7700, 0x1155aa][i % 3], emissiveIntensity: 1.2 }),
        Math.cos(a) * r, y, Math.sin(a) * r);
    }
    add(new THREE.SphereGeometry(0.09, 12, 10), std({ color: 0xffd76a, emissive: 0xcc8800, emissiveIntensity: 1.4 }), 0, 1.78, 0);
  } else {
    box(0.62, 0.55, 0.62, matC('#8e44ad', 0.6), 0, 0.3, 0, g);
    box(0.68, 0.14, 0.68, matC('#7d3c98', 0.6), 0, 0.64, 0, g);
    box(0.14, 0.58, 0.64, mGold, 0, 0.31, 0, g);
    box(0.64, 0.58, 0.14, mGold, 0, 0.31, 0, g);
  }
  return g;
}
function placeToy(kind, x, z, ry = 0, s = 1) {
  const def = TOYS.find((t) => t.kind === kind);
  const group = buildToy(kind);
  group.position.set(clamp(x, -8.2, 8.2), 0, clamp(z, -6.2, 8.2));
  group.rotation.y = ry; group.scale.setScalar(s);
  scene.add(group);
  const toy = { kind, icon: def.icon, name: def.name, group, anim: 0, baseY: 0 };
  const pickMesh = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  pickMesh.position.y = 0.6; pickMesh.userData.toy = toy; group.add(pickMesh);
  toyPickMeshes.push(pickMesh); toy.pickMesh = pickMesh;
  placedToys.push(toy); selectedToy = toy;
  saveWorld();
  return toy;
}
try { JSON.parse(localStorage.getItem('adongToys') || '[]').forEach((t) => placeToy(t.kind, t.x, t.z, t.ry, t.s)); } catch (e) {}
function updateToys(dt, t) {
  for (const toy of placedToys) {
    if (toy.anim > 0) {
      toy.anim -= dt;
      toy.group.position.y = Math.abs(Math.sin(t * 10)) * 0.28;
      toy.group.rotation.y += dt * 5;
      if (toy.anim <= 0) toy.group.position.y = 0;
    }
  }
}
const toyGrid = $('#toyGrid');
TOYS.forEach((t) => {
  const b = document.createElement('button');
  b.innerHTML = `<b>${t.icon}</b>${t.name}`;
  b.onclick = () => {
    const fx = player.position.x + Math.sin(P.yaw) * 1.3, fz = player.position.z + Math.cos(P.yaw) * 1.3;
    placeToy(t.kind, fx, fz, P.yaw + Math.PI);
    closeModals(); toast(`${t.icon} ${t.name} 放好啦，点它试试！`); sound.chime?.();
  };
  toyGrid.appendChild(b);
});
$('#btnBag').onclick = () => openModal('#mBag');
$('#toyRotate').onclick = () => { if (selectedToy) { selectedToy.group.rotation.y += Math.PI / 4; saveWorld(); } else toast('先放一个玩具吧'); };
$('#toyScale').onclick = () => { if (selectedToy) { const s = selectedToy.group.scale.x >= 1.6 ? 0.7 : selectedToy.group.scale.x * 1.25; selectedToy.group.scale.setScalar(s); saveWorld(); } else toast('先放一个玩具吧'); };
$('#toyRecall').onclick = () => {
  if (!selectedToy) return toast('先点选一个玩具');
  scene.remove(selectedToy.group);
  placedToys.splice(placedToys.indexOf(selectedToy), 1);
  toyPickMeshes.splice(toyPickMeshes.indexOf(selectedToy.pickMesh), 1);
  toast(`${selectedToy.icon} 收回背包啦`); selectedToy = null; saveWorld();
};

/* ---------- 人物定制 UI ---------- */
const COLOR_SETS = {
  charHair: ['#2b1a12', '#5a3a1e', '#c9a24a', '#b3262b', '#3a3a4a', '#e8e0d0'],
  charCoat: ['#b3262b', '#1e6a34', '#2c3e63', '#8e44ad', '#e67e22', '#f2e6d0'],
  charPants: ['#2c3e63', '#3a2214', '#1e6a34', '#5a5a66', '#8e1620'],
  charScarf: ['#e8b64c', '#c0392b', '#1e8449', '#5dade2', '#f5f0e1'],
};
const charDraft = { ...charCfg };
function colorPick(id, key) {
  const el = document.getElementById(id);
  COLOR_SETS[id].forEach((c) => {
    const b = document.createElement('button');
    b.style.background = c; b.dataset.c = c;
    if (charDraft[key] === c) b.classList.add('on');
    b.onclick = () => { charDraft[key] = c; el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
    el.appendChild(b);
  });
}
colorPick('charHair', 'hair'); colorPick('charCoat', 'coat'); colorPick('charPants', 'pants'); colorPick('charScarf', 'scarf');
function segPick(id, key, parse = (v) => v) {
  const el = document.getElementById(id);
  el.querySelectorAll('button').forEach((b) => {
    if (String(charDraft[key]) === b.dataset.v) b.classList.add('on');
    b.onclick = () => { charDraft[key] = parse(b.dataset.v); el.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); };
  });
}
segPick('charGender', 'gender'); segPick('charHat', 'hat', Number);
$('#btnChar').onclick = () => { $('#charName').value = charCfg.name; $('#charHeight').value = charCfg.height; openModal('#mChar'); };
$('#charSave').onclick = () => {
  Object.assign(charCfg, charDraft, { name: $('#charName').value.trim() || charCfg.name, height: Number($('#charHeight').value) });
  saveName(charCfg.name); buildPlayer(); saveWorld(); closeModals();
  toast(`✨ ${charCfg.name} 准备好啦！`);
};

/* ---------- 画质 ---------- */
const QUALITY = { low: 1, med: 1.25, high: 1.75, ultra: 2 };
let quality = localStorage.getItem('adongQuality') || (lowEnd ? 'low' : isMobile ? 'med' : 'high');
function applyQuality(q) {
  quality = q; localStorage.setItem('adongQuality', q);
  renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[q]));
  dust.visible = q !== 'low';
  snowOut.visible = true;
  document.querySelectorAll('#qualityGrid button').forEach((b) => b.classList.toggle('on', b.dataset.q === q));
  resize();
}
$('#btnQuality').onclick = () => openModal('#mQuality');
document.querySelectorAll('#qualityGrid button').forEach((b) => { b.onclick = () => { applyQuality(b.dataset.q); toast('✨ 画质：' + b.textContent.trim()); }; });
applyQuality(quality);
window.adongWorld = { enterHouse, backToTown, placeToy, player };

/* =====================================================================
 *  主循环
 * ===================================================================== */
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h; camera.fov = w / h < 0.8 ? 72 : 55; camera.updateProjectionMatrix();
  U.scale.value = (h * renderer.getPixelRatio() * 0.5) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
}
addEventListener('resize', resize); resize();

const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  U.time.value = t;
  updateCamera(dt, t);
  shake *= Math.pow(0.04, dt); treeMat.uniforms.uShake.value = lightsMat.uniforms.uShake.value = shake;
  star.rotation.y = t * 0.6; star.userData.glow.material.opacity = 0.65 + 0.2 * Math.sin(t * 2.3);
  // 火光闪烁 + 恐怖时刻变暗
  const fl = 0.78 + 0.12 * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 13.1 + 1) + Math.random() * 0.06;
  const dim = 1 - S.level * 0.55;
  fireLight.intensity = 26 * fl * dim; ember.material.opacity = (0.6 + 0.3 * fl) * dim;
  treeLight.intensity = 14 * (1 - S.level * 0.4); fillLight.intensity = 10 * (1 - S.level * 0.6);
  winLight.color.copy(WIN_BLUE).lerp(WIN_RED, S.level); winLight.intensity = 5 + S.level * 14;
  candleFlames.forEach((f, i) => { const k = 0.85 + 0.15 * Math.sin(t * 11 + i * 2) + Math.random() * 0.05; f.scale.set(0.2 * k, 0.32 * k, 1); f.material.opacity = dim; });
  updateFire(dt, t, dim);
  updateSnow(snowOut, dt, t);
  if (snowIn.visible) updateSnow(snowIn, dt, t);
  updateSnow(dust, dt, t);
  updateFireworks(dt, t);
  updateSanta(dt, t);
  updatePlayer(dt, t); updateToys(dt, t);
  // 照片轻轻摆动
  for (const e of photos.values()) {
    e.swing += dt; e.pivot.rotation.z = Math.sin(e.swing * 1.3) * 0.06 + shake * Math.sin(t * 20 + e.swing) * 0.4;
    if (e.scale < 1) { e.scale = Math.min(1, e.scale + dt * 1.5); const s = 1 - Math.pow(1 - e.scale, 3) + Math.sin(e.scale * Math.PI) * 0.25; e.group.scale.setScalar(s); }
  }
  // 礼物掉落/开盖
  for (const e of gifts.values()) {
    if (e.scale < 1 || e.drop > 0) {
      e.scale = Math.min(1, e.scale + dt * 2); e.drop = Math.max(0, e.drop - dt * 9);
      e.group.scale.setScalar(e.scale); e.group.position.y = e.drop;
    }
    if (e.open > 0) {
      e.open += dt; const k = e.open;
      e.lid.position.y = e.data.size * 0.6 * 0.78 + Math.max(0, Math.sin(Math.min(k, 1.2) / 1.2 * Math.PI)) * 0.7;
      e.lid.rotation.y = Math.min(k, 1.2) / 1.2 * TAU;
      if (k > 1.25) { e.open = 0; e.lid.position.y = e.data.size * 0.6 * 0.78; e.lid.rotation.y = 0; }
    }
  }
  renderer.render(scene, camera);
  // 低帧率时自动降分辨率
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 3) { const fps = fpsN / fpsAcc; if (fps < 32 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - 0.5)); resize(); } fpsAcc = 0; fpsN = 0; }
}

// 启动
camera.position.set(0, 3.5, 8);
frame();
loadState().finally(() => {
  $('#enterBtn').disabled = false; $('#introLoading').textContent = '';
  connectEvents();
});
$('#enterBtn').disabled = true;

// 调试接口: 控制台输入 adong.santa() 立即召唤圣诞老人
window.adong = { santa: () => { S.next = 0; S.state = 'idle'; }, firework: doFirework, shake: doShake };

// 手机键盘遮挡: visualViewport 同步弹窗高度
if (window.visualViewport) {
  const syncVV = () => document.documentElement.style.setProperty('--vvh', visualViewport.height + 'px');
  visualViewport.addEventListener('resize', syncVV); syncVV();
}
document.addEventListener('focusin', (e) => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
});
