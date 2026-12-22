// 道（まがりくねる1本の線）と、質感・小道具の土台
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a, b) => a + Math.random() * (b - a);
export const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
let seed = 7; export const srand = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

// ---- 道 ----  u = 右へのずれ, y = 高さ, s = 道のり。ゲームの計算は全部 (u,y,s) でおこなう
const TURNS = [[8, 24, 0.55], [24, 38, -0.75], [40, 60, 0.95], [60, 82, -1.15], [84, 96, 0.75], [116, 124, -0.45], [156, 165, 0.5]];
export const S0 = -14, S1 = 216; const DS = 0.25;
const heading = s => { let h = 0; for (const [a, b, t] of TURNS) h += t * smooth((s - a) / (b - a)); return h; };
const tab = []; {
  let x = 0, z = 0;
  for (let s = S0; s <= S1 + 1; s += DS) { const h = heading(s); tab.push([x, z]); const m = heading(s + DS / 2); x += Math.sin(m) * DS; z += Math.cos(m) * DS; }
}
export const headingAt = heading;
export function toWorld(u, y, s, out = V()) {
  const f = clamp((s - S0) / DS, 0, tab.length - 1.001), i = Math.floor(f), k = f - i, h = heading(s);
  const over = s < S0 ? s - S0 : 0;
  return out.set(lerp(tab[i][0], tab[i + 1][0], k) - Math.cos(h) * u + Math.sin(h) * over, y, lerp(tab[i][1], tab[i + 1][1], k) + Math.sin(h) * u + Math.cos(h) * over);
}
export function place(o, u, y, s, a = 0) { toWorld(u, y, s, o.position); o.rotation.y = heading(s) - a; return o; }

// ---- 床の高さ・はば ----
export const PITS = [[13, 15.6], [130, 152]];
const HK = [[-20, 0], [35, 0], [82, 11], [141, 11], [142, 9], [230, 9]];
export function baseY(s) { for (let i = 1; i < HK.length; i++) if (s <= HK[i][0]) { const [a, ya] = HK[i - 1], [b, yb] = HK[i]; return lerp(ya, yb, clamp((s - a) / (b - a), 0, 1)); } return 9; }
export const inPit = s => PITS.some(([a, b]) => s > a && s < b);
// [はじまり, 左はば, 右はば]
export const WK = [[-20, 5.5, 5.5], [23, 3, 3], [30, 3.2, 3.2], [44, 5.8, 3.2], [47.6, 3.2, 3.2], [56, 3.2, 5.8], [59.6, 3.2, 3.2], [68, 5.8, 3.2], [71.6, 3.2, 3.2], [84, 4.5, 4.5], [96, 5, 5], [130, 8, 8], [152, 4.5, 4.5], [163, 2.4, 2.4], [166, 10, 10], [194, 2.4, 2.4], [197, 6, 6], [230, 6, 6]];
export function widthAt(s) { let r = WK[0]; for (const k of WK) if (s >= k[0]) r = k; else break; return r; }

// ---- 質感 ----
const cache = {};
export function tex(name, size, draw, srgb = true) {
  if (cache[name]) return cache[name];
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return cache[name] = t;
}
function grain(g, n, amt, big = 1) { for (let i = 0; i < n; i++) { const v = srand() > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${srand(0, amt)})`; const r = srand(.5, 2.4) * big; g.fillRect(srand(0, g.canvas.width), srand(0, g.canvas.width), r, r); } }
function blotch(g, n, S, amt) { for (let i = 0; i < n; i++) { const x = srand(0, S), y = srand(0, S), r = srand(S * .04, S * .16), v = srand() > .5 ? 255 : 0; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, `rgba(${v},${v},${v},${amt})`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } }
export const T = {
  rock: () => tex('rock', 512, (g, S) => { g.fillStyle = '#9c948c'; g.fillRect(0, 0, S, S); blotch(g, 60, S, .16); for (let i = 0; i < 70; i++) { let x = srand(0, S), y = srand(0, S); g.strokeStyle = `rgba(20,16,14,${srand(.12, .4)})`; g.lineWidth = srand(1, 3); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += srand(-34, 34); y += srand(-14, 14); g.lineTo(x, y); } g.stroke(); } grain(g, 5000, .14); }),
  slab: () => tex('slab', 512, (g, S) => { g.fillStyle = '#3a342f'; g.fillRect(0, 0, S, S); const R = 4, h = S / R; for (let r = 0; r < R; r++) { let x = -srand(20, 90); const x0 = x; while (x < S) { const w = srand(90, 170), l = srand(140, 178); for (const o of [0, S]) { g.fillStyle = `rgb(${l},${l * .95},${l * .88})`; g.beginPath(); g.roundRect(x + 4 + o, r * h + 4, Math.min(w, S + x0 - x) - 8, h - 8, 9); g.fill(); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 3; g.stroke(); } x += w; if (x > S + x0) break; } } blotch(g, 40, S, .12); grain(g, 6000, .13); }),
  brick: () => tex('brick', 512, (g, S) => { g.fillStyle = '#39332f'; g.fillRect(0, 0, S, S); const R = 6, h = S / R; for (let r = 0; r < R; r++) for (let c = -1; c < 4; c++) { const w = S / 4, l = srand(130, 175); if (c === 3 && r % 2) continue; g.fillStyle = `rgb(${l},${l * .94},${l * .88})`; const x = c * w + (r % 2 ? w / 2 : 0); for (const o of [0, S]) { g.beginPath(); g.roundRect(x + 4 + o, r * h + 4, w - 8, h - 8, 7); g.fill(); } } blotch(g, 40, S, .13); grain(g, 6000, .13); }),
  sand: () => tex('sand', 512, (g, S) => { g.fillStyle = '#c9a887'; g.fillRect(0, 0, S, S); blotch(g, 70, S, .09); grain(g, 9000, .13); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,60,40,${srand(.2, .5)})`; g.beginPath(); g.ellipse(srand(0, S), srand(0, S), srand(3, 9), srand(2, 6), 0, 0, 7); g.fill(); } }),
  marble: () => tex('marble', 512, (g, S) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const d = (i + j) % 2, h = S / 4; g.fillStyle = d ? '#7d7884' : '#c9c2bd'; g.fillRect(i * h, j * h, h, h); g.strokeStyle = 'rgba(20,14,20,.65)'; g.lineWidth = 3; g.strokeRect(i * h, j * h, h, h); } blotch(g, 40, S, .1); for (let i = 0; i < 26; i++) { let x = srand(0, S), y = srand(0, S); g.strokeStyle = `rgba(30,20,30,${srand(.15, .4)})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += srand(-26, 26); y += srand(-26, 26); g.lineTo(x, y); } g.stroke(); } grain(g, 3000, .1); }),
  wood: () => tex('wood', 256, (g, S) => { g.fillStyle = '#b08a62'; g.fillRect(0, 0, S, S); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(50,28,12,${srand(.08, .35)})`; g.lineWidth = srand(.6, 2.4); const x = srand(0, S); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + srand(-6, 6), S * .3, x + srand(-6, 6), S * .7, x, S); g.stroke(); } grain(g, 900, .12); }),
  denim: () => tex('denim', 128, (g, S) => { g.fillStyle = '#dfe6f2'; g.fillRect(0, 0, S, S); g.lineWidth = 1; for (let i = -S; i < S; i += 3) { g.strokeStyle = `rgba(20,40,90,${srand(.12, .34)})`; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); } grain(g, 700, .16); }),
  scuff: () => tex('scuff', 256, (g, S) => { g.fillStyle = '#ece8e2'; g.fillRect(0, 0, S, S); blotch(g, 24, S, .07); for (let i = 0; i < 40; i++) { const x = srand(0, S), y = srand(0, S); g.strokeStyle = `rgba(70,50,35,${srand(.15, .5)})`; g.lineWidth = srand(.6, 1.8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + srand(-18, 18), y + srand(-8, 8)); g.stroke(); } grain(g, 1200, .12); }),
  beam: () => tex('beam', 128, (g, S) => { const q = g.createLinearGradient(0, 0, S, 0); q.addColorStop(0, '#000'); q.addColorStop(.5, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, S, S); const v = g.createLinearGradient(0, 0, 0, S); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = v; g.fillRect(0, 0, S, S); }),
  glow: () => tex('glow', 64, (g, S) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.3, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); }),
};
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...o });
export const tx = (color, t, o = {}) => std(color, { map: t, bumpMap: t, bumpScale: 2.2, ...o });

// 同じ関節・同じ材料のメッシュをまとめて軽くする
export function bake(group) {
  const by = new Map(), rest = [];
  for (const c of [...group.children]) {
    if (c.isMesh && !c.userData.keep && !c.isInstancedMesh && c.children.length === 0) {
      c.updateMatrix(); let g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      g.applyMatrix4(c.matrix); if (c.matrix.determinant() < 0) flip(g);
      if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(g); group.remove(c);
    } else rest.push(c);
  }
  for (const [m, l] of by) { const mesh = new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); }
  for (const c of rest) if (!c.isMesh && !c.isLight && !c.isSprite && !c.userData.keep) bake(c);
  return group;
}
function flip(g) { for (const k in g.attributes) { const a = g.attributes[k], n = a.itemSize; for (let i = 0; i < a.count; i += 3) for (let j = 0; j < n; j++) { const p = a.array[(i + 1) * n + j]; a.array[(i + 1) * n + j] = a.array[(i + 2) * n + j]; a.array[(i + 2) * n + j] = p; } } }
export const M = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; return m; };
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rbox = (w, h, d, r = .05, n = 2) => new RoundedBoxGeometry(w, h, d, n, r);
export const cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
export const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export function glow(color, size, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow(), color, blending: THREE.AdditiveBlending, transparent: true, opacity: op, depthWrite: false })); s.scale.setScalar(size); return s; }
