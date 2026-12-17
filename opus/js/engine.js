// 冒険野郎：全ステージ共通のしくみ
// （描画・当たり判定・主人公・武器・木箱・体力・ぺらぺら・カメラ・画面・進み具合）
import * as THREE from 'three';
import { Input } from './input.js';
import { sfx, initAudio, bgm } from './audio.js';
export { bgm };
import { makeRobot } from './robot.js';
export { THREE, sfx };

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const $ = id => document.getElementById(id);

// ============ 描画 ============
const canvas = $('game');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const isPhone = Math.min(screen.width, screen.height) < 500;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isPhone ? 1.3 : 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
export const hemi = new THREE.HemisphereLight(0xfff1d6, 0x6b4a2e, 1.1); scene.add(hemi);
export const sun = new THREE.DirectionalLight(0xffffff, 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
{ const c = sun.shadow.camera; c.left = -20; c.right = 20; c.top = 20; c.bottom = -20; c.near = 1; c.far = 80; }
sun.shadow.bias = -0.0008;
scene.add(sun); scene.add(sun.target);
export const sunOffset = V(8, 20, 6);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const asp = w / h; camera.fov = asp < 1 ? Math.min(80, 55 + (1 - asp) * 60) : asp < 1.6 ? 62 : 55;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

export const input = new Input();

// ============ コードで作るテクスチャ ============
export function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function speckle(g, s, n, colors, size = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(Math.random() * s, Math.random() * s, size, size); }
}
export const TEX = {
  wood: () => canvasTex(256, (g, s) => {
    g.fillStyle = '#9a6535'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#a36d3b', '#93602f', '#9e6837', '#8c5a2c'][i]; g.fillRect(0, i * 64 + 2, s, 60);
      g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 1;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, i * 64 + 8 + k * 9); g.bezierCurveTo(80, i * 64 + 4 + k * 9, 170, i * 64 + 14 + k * 9, 256, i * 64 + 8 + k * 9); g.stroke(); }
      g.fillStyle = '#4a2c12'; g.fillRect(0, i * 64, s, 3);
      g.fillStyle = '#3a2210'; g.beginPath(); g.arc(20 + i * 50, i * 64 + 32, 3, 0, 7); g.arc(230 - i * 30, i * 64 + 32, 3, 0, 7); g.fill();
    }
  }),
  stone: (base = '#8d8378', line = '#5e564d', sp = ['#7f766b', '#9a9084', '#867c70']) => canvasTex(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    speckle(g, s, 3000, sp);
    g.strokeStyle = line; g.lineWidth = 4;
    for (let r = 0; r < 4; r++) {
      g.beginPath(); g.moveTo(0, r * 64); g.lineTo(s, r * 64); g.stroke();
      for (let c = 0; c < 3; c++) { const x = (c * 96 + (r % 2) * 48) % s; g.beginPath(); g.moveTo(x, r * 64); g.lineTo(x, r * 64 + 64); g.stroke(); }
    }
  }),
  rock: (base = '#6e5a48', sp = ['#5e4c3c', '#7d6854', '#665240', '#544435']) => canvasTex(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    speckle(g, s, 5000, sp, 3);
    g.strokeStyle = 'rgba(30,20,10,.45)'; g.lineWidth = 2;
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rand(-30, 30); y += rand(-30, 30); g.lineTo(x, y); } g.stroke(); }
  }),
  grass: () => canvasTex(128, (g, s) => { g.fillStyle = '#6fae3f'; g.fillRect(0, 0, s, s); speckle(g, s, 1500, ['#5f9c33', '#80bf4c', '#679f3a', '#8ccc58'], 2); }),
  sand: () => canvasTex(128, (g, s) => { g.fillStyle = '#d9a86a'; g.fillRect(0, 0, s, s); speckle(g, s, 2000, ['#cf9c5d', '#e3b67b', '#c99457'], 2); }),
  checker: (a, b) => canvasTex(128, (g, s) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * 32, j * 32, 32, 32); } }),
};
export function water(color = 0x9fe0ff, y = -1.2, size = 400) {
  const tex = canvasTex(256, (g, s) => {
    g.fillStyle = '#2b8fb8'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (let i = 0; i < 40; i++) { const x = Math.random() * s, yy = Math.random() * s; g.beginPath(); g.arc(x, yy, rand(6, 16), 3.6, 5.8); g.stroke(); }
  }, size / 13, size / 13);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tex, color, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92 }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m);
  m.userData.tex = tex; waters.push(m);
  return m;
}
const waters = [];

export const MAT = {
  wood: new THREE.MeshStandardMaterial({ map: TEX.wood(), roughness: 0.85 }),
  stone: new THREE.MeshStandardMaterial({ map: TEX.stone(), roughness: 0.9 }),
  rock: new THREE.MeshStandardMaterial({ map: TEX.rock(), roughness: 1 }),
  grass: new THREE.MeshStandardMaterial({ map: TEX.grass(), roughness: 1 }),
  sand: new THREE.MeshStandardMaterial({ map: TEX.sand(), roughness: 1 }),
  crate: new THREE.MeshStandardMaterial({ map: TEX.wood(), color: 0xe0b07a, roughness: 0.8 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x4a4f57, metalness: 0.7, roughness: 0.4 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.8, roughness: 0.3, emissive: 0x3a2800 }),
};
// テクスチャの大きさを面の大きさにそろえた複製
export function fitMat(mat, w, h, scale = 3) {
  if (!mat.map) return mat;
  const m = mat.clone(); m.map = mat.map.clone(); m.map.needsUpdate = true;
  m.map.repeat.set(Math.max(1, w / scale), Math.max(1, h / scale));
  return m;
}

// ============ 当たり判定つきの箱 ============
export const solids = [];
export function addSolid(obj, w, h, d, opts = {}) {
  const s = { mesh: obj, half: V(w / 2, h / 2, d / 2), box: new THREE.Box3(), delta: V(), base: obj.position.clone(), move: opts.move || null, disabled: false, kind: opts.kind || 'ground', ...opts.extra };
  s.box.setFromCenterAndSize(obj.position, V(w, h, d));
  solids.push(s); return s;
}
export function removeSolid(s) { const i = solids.indexOf(s); if (i >= 0) solids.splice(i, 1); }
export function refreshSolid(s) { s.box.setFromCenterAndSize(s.mesh.position, V(s.half.x * 2, s.half.y * 2, s.half.z * 2)); }
// 上面の高さ top、中心 x,z、幅 w・奥行 d・厚み h
export function platform(x, top, z, w, d, h, mat, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), opts.noFit ? mat : fitMat(mat, w, d));
  m.position.set(x, top - h / 2, z); m.receiveShadow = true; m.castShadow = !!opts.cast;
  scene.add(m);
  return addSolid(m, w, h, d, opts);
}
export function wall(x0, x1, z0, z1, top, bottom, mat = MAT.stone, opts = {}) {
  const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0), h = top - bottom;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fitMat(mat, Math.max(w, d), h));
  m.position.set((x0 + x1) / 2, bottom + h / 2, (z0 + z1) / 2); m.castShadow = opts.cast !== false; m.receiveShadow = true;
  scene.add(m); if (h > 2.5 && !opts.noOcc) occluders.push(m);
  return addSolid(m, w, h, d, { kind: 'wall', ...opts });
}
export const occluders = [];
// 見えない壁
export function invisibleWall(x0, x1, z0, z1, top, bottom) {
  const o = new THREE.Object3D(); o.position.set((x0 + x1) / 2, (top + bottom) / 2, (z0 + z1) / 2);
  return addSolid(o, Math.abs(x1 - x0), top - bottom, Math.abs(z1 - z0), { kind: 'wall' });
}
export function pointInSolid(p, pad = 0, ignore = null) {
  for (const s of solids) {
    if (s.disabled || s === ignore || (s.carry && s.carry.state !== 'idle')) continue;
    const b = s.box;
    if (p.x > b.min.x - pad && p.x < b.max.x + pad && p.y > b.min.y - pad && p.y < b.max.y + pad && p.z > b.min.z - pad && p.z < b.max.z + pad) return s;
  }
  return null;
}
export function groundY(x, z, maxY = 999, ignore = null) {
  let gy = -999;
  for (const s of solids) {
    if (s.disabled || s === ignore || (s.carry && s.carry.state !== 'idle')) continue;
    const b = s.box;
    if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= maxY + 0.05 && b.max.y > gy) gy = b.max.y;
  }
  return gy;
}

// ============ 粒 ============
const particles = [];
const pGeo = { box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 8, 6) };
export const pMat = {
  dust: new THREE.MeshLambertMaterial({ color: 0xd8c0a0, transparent: true, opacity: 0.55, depthWrite: false }),
  splash: new THREE.MeshStandardMaterial({ color: 0xd8f4ff, roughness: 0.2 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xb07a45, roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8d8378, roughness: 1 }),
  fire: new THREE.MeshBasicMaterial({ color: 0xffa030 }),
  smoke: new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 1 }),
  spark: new THREE.MeshBasicMaterial({ color: 0xfff08a }),
  bone: new THREE.MeshStandardMaterial({ color: 0xf1ead6 }),
  red: new THREE.MeshBasicMaterial({ color: 0xff3a2a }),
  metal: new THREE.MeshStandardMaterial({ color: 0xaab4c0, metalness: 0.7, roughness: 0.3 }),
};
const confColors = [0xff4d4d, 0xffd23f, 0x3fb7ff, 0x5ee06a, 0xff7ae0].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
export function burst(pos, type, n, speed = 4, size = 0.15, opts = {}) {
  n = Math.min(n, Math.max(0, MAXP - particles.length));
  for (let i = 0; i < n; i++) {
    const conf = type === 'confetti';
    const mat = conf ? confColors[i % confColors.length] : pMat[type];
    const m = new THREE.Mesh(['wood', 'bone', 'stone', 'metal'].includes(type) || conf ? pGeo.box : pGeo.ball, mat);
    m.position.copy(pos); const s = size * rand(0.6, 1.3); m.scale.setScalar(s);
    if (conf) m.scale.set(s, s * 0.1, s * 0.6);
    const a = rand(0, Math.PI * 2), up = opts.up ?? 0.8;
    const v = V(Math.cos(a) * speed * rand(0.3, 1), speed * rand(0.4, 1) * up + (opts.lift || 0), Math.sin(a) * speed * rand(0.3, 1));
    scene.add(m);
    const life = opts.life ?? rand(0.5, 0.9);
    particles.push({ m, v, life, max: life, s, g: opts.g ?? 14, grow: opts.grow || 0, conf, spin: V(rand(-8, 8), rand(-8, 8), rand(-8, 8)) });
  }
}
let MAXP = 260;
// 当たった時の パッと ひろがる わっか＋ほし
const fxPool = [];
const fxGeo = new THREE.RingGeometry(0.55, 0.8, 24), starGeo = new THREE.CircleGeometry(0.5, 4);
export function hitFx(pos, color = 0xffffff, size = 1.2) {
  let f = fxPool.find(x => x.t <= 0);
  if (!f) {
    if (fxPool.length > 10) return;
    const ring = new THREE.Mesh(fxGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    const star = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }));
    ring.renderOrder = star.renderOrder = 10; scene.add(ring); scene.add(star);
    f = { ring, star, t: 0 }; fxPool.push(f);
  }
  f.t = 0.28; f.size = size; f.ring.position.copy(pos); f.star.position.copy(pos);
  f.ring.material.color.setHex(color); f.star.material.color.setHex(color === 0xffffff ? 0xfff27a : color);
  f.star.rotation.z = rand(0, 3); f.ring.visible = f.star.visible = true;
  burst(pos, 'spark', 6, 5, 0.08, { life: 0.3, g: 0 });
}
function updateFx(dt) {
  for (const f of fxPool) {
    if (f.t <= 0) continue;
    f.t -= dt; const k = 1 - Math.max(0, f.t) / 0.28;
    f.ring.quaternion.copy(camera.quaternion); f.star.quaternion.copy(camera.quaternion); f.star.rotateZ(f.star.rotation.z);
    f.ring.scale.setScalar(f.size * (0.4 + k * 1.4)); f.ring.material.opacity = 1 - k;
    f.star.scale.setScalar(f.size * (k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7) * 1.3); f.star.material.opacity = 1 - k * 0.6;
    if (f.t <= 0) f.ring.visible = f.star.visible = false;
  }
}
let flashEl = null;
export function dmgFlash() {
  if (!flashEl) { flashEl = document.createElement('div'); flashEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5;box-shadow:inset 0 0 120px 40px rgba(255,30,20,.75);opacity:0;transition:opacity .35s'; document.body.appendChild(flashEl); }
  flashEl.style.transition = 'none'; flashEl.style.opacity = '1';
  requestAnimationFrame(() => { flashEl.style.transition = 'opacity .45s'; flashEl.style.opacity = '0'; });
}
function updateParticles(dt) {
  updateFx(dt);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); continue; }
    p.v.y -= p.g * dt; if (p.conf) { p.v.multiplyScalar(Math.pow(0.3, dt)); }
    p.m.position.addScaledVector(p.v, dt);
    p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt;
    if (p.conf) continue;
    const k = p.life / p.max;
    p.m.scale.setScalar(p.s * (p.grow ? (1 + (1 - k) * p.grow) * k : Math.min(1, k * 2)));
  }
}

// ============ 画面の文字 ============
let msgTimer = 0;
export function showMsg(t, d = 1.6) { const el = $('msg'); el.textContent = t; el.classList.add('show'); msgTimer = d; }
export function showHint(t) { const el = $('hint'); el.textContent = t || ''; el.classList.toggle('show', !!t); }
export function setBoss(label, ratio) {
  const el = $('boss');
  if (ratio === null || ratio === undefined) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden'); $('bossName').textContent = label; $('bossFill').style.width = clamp(ratio, 0, 1) * 100 + '%';
}
export const FX = { shake: 0 };
export function addShake(v) { FX.shake = Math.max(FX.shake, v); }

// ============ 主人公 ============
export const robot = makeRobot();
scene.add(robot.root); scene.add(robot.blob);
export const P = {
  pos: V(), vel: V(), facing: 0, r: 0.42, h: 1.9, safeY: 0,
  onGround: false, ground: null, coyote: 0, jumpBuf: 0,
  hp: 100, maxHp: 100, inv: 0, state: 'normal', baseState: 'normal',
  pose: 'stand', poseT: 0,
  flatT: 0, flatFrom: V(), weapon: null, ammo: 0, held: null,
  atkT: 0, atkHit: false, walk: 0, checkpoint: V(), checkFacing: 0, land: 0,
  speed: 6.6, killY: -1.0, fallKind: 'water',
};
export function canHurt() { return (P.state === 'normal' || P.state === 'script') && P.inv <= 0; }

// ============ 武器 ============
const WEAPON_INFO = { null: ['✊', 'すで'], sword: ['🗡️', 'けん'], axe: ['🪓', 'おの'], bazooka: ['🚀', 'バズーカ'] };
export function equip(kind) {
  for (const k in robot.weapons) robot.weapons[k].visible = (k === kind);
  P.weapon = kind; P.ammo = kind === 'bazooka' ? 8 : 0;
  updateHud();
}
export function updateHud() {
  const r = clamp(P.hp / P.maxHp, 0, 1);
  $('hpFill').style.width = (r * 100) + '%';
  $('hpFill').classList.toggle('low', r <= 0.3);
  const info = WEAPON_INFO[P.weapon];
  $('weaponIcon').textContent = info[0];
  $('weaponName').textContent = info[1];
  $('ammo').textContent = P.weapon === 'bazooka' ? '×' + P.ammo : '';
}

// ============ たたける相手（敵・弱点） ============
// { active(), center(): Vector3, radius, hit(dmg, fromPos, how) → true/false, aim: bazookaが向く }
export const targets = [];
export function addTarget(t) { targets.push(t); return t; }
export function removeTarget(t) { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); }

// ============ もてる物（木箱・おたから） ============
export const carries = [];
const crateGeo = new THREE.BoxGeometry(0.9, 0.9, 0.9);
export function addCrate(x, y, z, opts = {}) {
  const m = new THREE.Mesh(crateGeo, MAT.crate); m.castShadow = true; m.receiveShadow = true;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.12, 0.94), MAT.wood); edge.position.y = 0.4; m.add(edge);
  const edge2 = edge.clone(); edge2.position.y = -0.4; m.add(edge2);
  m.position.set(x, y + 0.45, z); scene.add(m);
  const c = { m, kind: 'crate', home: V(x, y + 0.45, z), state: 'idle', vel: V(), t: 0, breakable: opts.breakable !== false, respawn: opts.respawn !== false, size: 0.9, onPick: opts.onPick, heavy: true };
  c.solid = addSolid(m, 0.9, 0.9, 0.9, { kind: 'crate', extra: { carry: c } });
  carries.push(c); return c;
}
export function addCarry(mesh, opts = {}) {
  // 箱でない、もてる物（当たり判定なし）
  scene.add(mesh);
  const c = { m: mesh, kind: opts.kind || 'item', home: mesh.position.clone(), state: 'idle', vel: V(), t: 0, breakable: false, respawn: false, size: opts.size || 0.6, onPick: opts.onPick, heavy: false, solid: null };
  carries.push(c); return c;
}
export function breakCarry(c) {
  if (c.kind === 'crate') { burst(c.m.position, 'wood', 12, 5, 0.18); sfx.crate(); }
  c.state = 'gone'; c.t = 4; c.m.visible = false; if (c.solid) c.solid.disabled = true;
  if (P.held === c) P.held = null;
}
// 投げずにその場に置く（スイッチに乗せるとき）
export function placeCarry(c) {
  const dir = V(-Math.sin(P.facing), 0, -Math.cos(P.facing));
  const p = P.pos.clone().addScaledVector(dir, 1.1);
  const gy = groundY(p.x, p.z, P.pos.y + 1);
  if (gy < P.pos.y - 1.5 || pointInSolid(V(p.x, P.pos.y + 0.5, p.z), 0.35)) return false;
  P.held = null; c.state = 'idle'; c.m.position.set(p.x, gy + c.size / 2, p.z); c.m.rotation.set(0, P.facing, 0);
  if (c.solid) { c.solid.disabled = false; refreshSolid(c.solid); }
  sfx.land(); return true;
}

// ============ ひろう武器 ============
export const pickups = [];
export function addPickup(kind, x, y, z) {
  const g = new THREE.Group();
  const model = robot.weapons[kind].clone(); model.visible = true; model.rotation.set(0, 0, kind === 'bazooka' ? 0 : 0.6); model.scale.setScalar(1.5); g.add(model);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.7; g.add(ring);
  g.position.set(x, y + 0.9, z); scene.add(g);
  const p = { kind, g, home: V(x, y, z), active: true, cool: 0 };
  pickups.push(p); return p;
}
function updatePickups(dt, time) {
  for (const p of pickups) {
    if (!p.active) { if (p.cool > 0) { p.cool -= dt; if (p.cool <= 0) { p.active = true; p.g.visible = true; } } continue; }
    p.g.rotation.y = time * 2; p.g.position.y = p.home.y + 0.9 + Math.sin(time * 3) * 0.12;
  }
}
// やられると けん・おのを おとす（すこし はなれた ところに ころがる）
function dropWeapon(from) {
  if (P.weapon !== 'sword' && P.weapon !== 'axe') return;
  const kind = P.weapon; equip(null);
  const p = pickups.find(q => q.kind === kind && !q.active) || pickups.find(q => q.kind === kind);
  if (!p) return;
  let away = from ? P.pos.clone().sub(from).setY(0) : V(rand(-1, 1), 0, rand(-1, 1));
  if (away.lengthSq() < 0.01) away.set(0, 0, 1);
  away.normalize();
  // おちる ばしょは 床の上に
  let spot = P.pos.clone().addScaledVector(away, 1.6);
  if (groundY(spot.x, spot.z, P.pos.y + 1) < P.pos.y - 0.5 || pointInSolid(spot.clone().setY(P.pos.y + 0.8), 0.3)) spot = P.pos.clone();
  spot.y = P.pos.y;
  p.home.copy(spot); p.active = false; p.cool = 0.5; p.g.position.copy(spot).add(V(0, 0.9, 0));
  burst(spot.clone().add(V(0, 0.8, 0)), 'metal', 4, 3, 0.12);
  showMsg(kind === 'sword' ? 'けんを おとした！' : 'おのを おとした！', 1.1);
}
// ============ コイン ============
const coins = []; let coinGot = 0, coinEl = null;
const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 20);
const coinMat = new THREE.MeshStandardMaterial({ color: 0xffcc22, metalness: 0.7, roughness: 0.25, emissive: 0x553300 });
export function addCoin(x, y, z) {
  const m = new THREE.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; m.position.set(x, y + 1.0, z); scene.add(m);
  coins.push({ m, got: false, base: y + 1.0 });
}
export function coinCount() { return coinGot; }
function updateCoins(dt, time) {
  if (!coinEl && coins.length) { coinEl = document.createElement('div'); coinEl.id = 'coins'; $('hud').appendChild(coinEl); }
  for (const c of coins) {
    if (c.got) { if (c.fly > 0) { c.fly -= dt; c.m.position.y += dt * 4; c.m.scale.setScalar(Math.max(0.01, c.fly * 2)); if (c.fly <= 0) c.m.visible = false; } continue; }
    c.m.rotation.z = time * 3; c.m.position.y = c.base + Math.sin(time * 3 + c.base) * 0.1;
    const dx = P.pos.x - c.m.position.x, dz = P.pos.z - c.m.position.z, dy = P.pos.y + 0.9 - c.m.position.y;
    if (dx * dx + dz * dz < 0.9 && Math.abs(dy) < 1.3 && P.state !== 'flat' && P.state !== 'sink' && P.state !== 'dead') {
      c.got = true; c.fly = 0.4; coinGot++; sfx.coin(); burst(c.m.position, 'spark', 5, 2, 0.07, { life: 0.3, g: 0 });
    }
  }
  if (coinEl) coinEl.textContent = '🪙 ' + coinGot + ' / ' + coins.length;
}
function nearPickup() {
  let best = null, bd = 1.7;
  for (const p of pickups) { if (!p.active || P.weapon === p.kind) continue; const d = Math.hypot(P.pos.x - p.home.x, P.pos.z - p.home.z); if (d < bd && Math.abs(P.pos.y - p.home.y) < 1.2) { best = p; bd = d; } }
  return best;
}
function takePickup(p) {
  {
      const old = P.weapon;
      equip(p.kind); sfx.pick();
      showMsg({ sword: 'けん：はやい！ 3かい つづけて かいてんぎり', axe: 'おの：おそいけど つよい！ たても ほねも こなごな', bazooka: 'バズーカ：とおくの てきを ねらえ' }[p.kind], 2.2);
      p.active = false; p.g.visible = false;
      if (old) { const back = pickups.find(q => q.kind === old && !q.active); if (back) { back.active = true; back.g.visible = true; } }
  }
}

// ============ ロケット ============
const rockets = [];
function fireRocket() {
  const from = P.pos.clone().add(V(0, 1.4, 0));
  let dir = V(-Math.sin(P.facing), 0, -Math.cos(P.facing));
  // 前にいる相手へ少し自動でねらう
  let best = null, bs = 0.55;
  for (const t of targets) {
    if (!t.active() || t.aim === false) continue;
    const to = t.center().sub(from); const d = to.length(); if (d > 28) continue;
    const flat = to.clone().setY(0).normalize();
    const sc = flat.dot(dir) - d * 0.004;
    if (sc > bs) { bs = sc; best = to.normalize(); }
  }
  if (best) dir = best;
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xd94a2b })); m.rotation.x = -Math.PI / 2; g.add(m);
  g.position.copy(from).addScaledVector(dir, 1.0); g.lookAt(g.position.clone().add(dir));
  scene.add(g);
  rockets.push({ g, v: dir.clone().multiplyScalar(22), life: 1.8 });
  sfx.shoot(); P.ammo--; updateHud();
  P.vel.addScaledVector(V(dir.x, 0, dir.z), -4);
}
export function explode(pos, power = 3) {
  burst(pos, 'fire', 14, 7, 0.3, { life: 0.4, g: 2 });
  burst(pos, 'smoke', 8, 3, 0.4, { life: 0.9, g: -2, grow: 1.5 });
  sfx.boom(); addShake(0.4);
  for (const t of targets) { if (t.active() && t.center().distanceTo(pos) < 2.6 + t.radius) t.hit(power, pos, 'boom'); }
  for (const c of carries) { if (c.state === 'idle' && c.breakable && c.m.position.distanceTo(pos) < 2.5) breakCarry(c); }
}
function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.life -= dt; r.g.position.addScaledVector(r.v, dt);
    if (Math.random() < 0.7) burst(r.g.position, 'smoke', 1, 0.5, 0.15, { life: 0.4, g: -1, grow: 1 });
    let boom = r.life <= 0 || r.g.position.y < P.killY || !!pointInSolid(r.g.position, 0.1);
    for (const t of targets) if (t.active() && t.center().distanceTo(r.g.position) < t.radius + 0.5) boom = true;
    if (boom) { explode(r.g.position.clone()); scene.remove(r.g); rockets.splice(i, 1); }
  }
}

// ============ 主人公の動き ============
export const cam = { yaw: 0, targetYaw: 0, dist: 8.6, height: 5.6, look: 2.2, lookUp: 1.1, follow: 0.6, custom: null };
const STEP_UP = 0.42;
function overlaps(b, minX, minY, minZ, maxX, maxY, maxZ) {
  return minX < b.max.x && maxX > b.min.x && minY < b.max.y && maxY > b.min.y && minZ < b.max.z && maxZ > b.min.z;
}
function collide(axis, d) {
  const p = P.pos, r = P.r;
  for (const s of solids) {
    if (s.disabled) continue;
    if (s.carry && s.carry.state !== 'idle') continue;
    const b = s.box;
    if (!overlaps(b, p.x - r, p.y, p.z - r, p.x + r, p.y + P.h, p.z + r)) continue;
    if (s.crush && P.state === 'normal' && p.y < b.max.y - 0.3 && Math.abs(p.x - (b.min.x + b.max.x) / 2) < s.half.x && Math.abs(p.z - (b.min.z + b.max.z) / 2) < s.half.z) { flatten('ペシャッ！'); return; }
    if (axis === 'y') {
      if (d <= 0 && p.y - d >= b.max.y - 0.3) { p.y = b.max.y; P.vel.y = 0; P.onGround = true; P.ground = s; }
      else if (d > 0) { p.y = b.min.y - P.h; P.vel.y = Math.min(0, P.vel.y); }
      else { p.y = b.max.y; P.vel.y = 0; P.onGround = true; P.ground = s; }
    } else {
      if (b.max.y - p.y <= STEP_UP && (P.onGround || P.coyote > 0) && !pointInSolid(V(p.x, b.max.y + P.h * 0.5, p.z))) { p.y = b.max.y + 0.001; continue; }
      const c = axis === 'x' ? (b.min.x + b.max.x) / 2 : (b.min.z + b.max.z) / 2;
      const dir = d > 0.0001 ? 1 : d < -0.0001 ? -1 : (p[axis] < c ? 1 : -1);
      if (axis === 'x') p.x = dir > 0 ? b.min.x - r - 0.001 : b.max.x + r + 0.001;
      else p.z = dir > 0 ? b.min.z - r - 0.001 : b.max.z + r + 0.001;
      P.vel[axis] = 0;
    }
  }
}
function updateMovingSolids(time) {
  for (const s of solids) {
    if (!s.move) continue;
    const np = s.base.clone().add(s.move(time));
    s.delta.subVectors(np, s.mesh.position);
    s.mesh.position.copy(np);
    refreshSolid(s);
  }
  for (const c of carries) if (c.solid && c.state === 'idle') refreshSolid(c.solid);
}
// カメラの向きにあわせた移動の向き
export function moveVector() {
  const mv = input.move();
  if (cam.moveFn) { const r = cam.moveFn(mv); return { x: r.x, z: r.z, m: Math.hypot(r.x, r.z) }; }
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  return { x: rx * mv.x - fx * mv.y, z: rz * mv.x - fz * mv.y, m: Math.hypot(mv.x, mv.y) };
}
function playerPhysics(dt) {
  const mv = moveVector();
  const speed = P.held && P.held.heavy ? P.speed * 0.8 : P.speed;
  const ax = P.onGround ? 16 : 7;
  if (P.launch > 0) { P.launch -= dt; if (P.onGround && P.launch < 0.85) P.launch = 0; }   // ふっとび中は スティックで ぶれない
  else {
    P.vel.x += (mv.x * speed - P.vel.x) * Math.min(1, dt * ax);
    P.vel.z += (mv.z * speed - P.vel.z) * Math.min(1, dt * ax);
  }
  if (mv.m > 0.15) {
    const target = Math.atan2(-mv.x, -mv.z);
    let dy = target - P.facing; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    P.facing += dy * Math.min(1, dt * 14);
  }
  P.coyote = P.onGround ? 0.12 : P.coyote - dt;
  P.jumpBuf -= dt;
  if (P.jumpBuf > 0 && P.coyote > 0) { P.vel.y = 10.2; P.coyote = 0; P.jumpBuf = 0; P.onGround = false; P.ground = null; sfx.jump(); }
  if (!input.jump && P.vel.y > 4) P.vel.y -= 40 * dt;
  P.vel.y = Math.max(-28, P.vel.y - 26 * dt);
  const wasGround = P.onGround;
  const dx = P.vel.x * dt, dy = P.vel.y * dt, dz = P.vel.z * dt;
  P.pos.x += dx; collide('x', dx);
  P.pos.z += dz; collide('z', dz);
  P.onGround = false; P.ground = null;
  P.pos.y += dy; collide('y', dy);
  if (P.onGround) P.safeY = P.pos.y;
  if (!wasGround && P.onGround && P.vel.y === 0 && dy < -0.12) { sfx.land(); P.land = 0.15; burst(P.pos.clone().setY(P.pos.y + 0.05), 'dust', 4, 2, 0.12, { up: 0.3 }); }
}

export function hurt(amount, from, knock = 7) {
  if (!canHurt()) return false;
  P.hp -= amount; P.inv = 0.8; addShake(0.25); dmgFlash(); hitFx(P.pos.clone().add(V(0, 1.2, 0)), 0xff5a3a, 1.3);
  dropWeapon(from);
  if (P.state === 'normal') {
    const d = P.pos.clone().sub(from).setY(0); if (d.lengthSq() < 0.001) d.set(0, 0, 1);
    d.normalize(); P.vel.x = d.x * knock; P.vel.z = d.z * knock; P.vel.y = 5;
  }
  sfx.hurt(); updateHud();
  if (P.hp <= 0) die();
  return true;
}
export function heal(n) { P.hp = Math.min(P.maxHp, P.hp + n); updateHud(); }
export function flatten(text = 'ペッチャンコ！', dmg = 25, opts = {}) {
  if (P.state !== 'normal' && P.state !== 'script') return;
  P.state = 'flat'; P.flatT = 0; P.flatFrom.copy(P.pos); P.flatFacing = P.facing; P.flatTilt = opts.tilt || 0; dropWeapon(null);
  P.hp -= dmg; updateHud(); dmgFlash();
  if (P.held) breakCarry(P.held);
  sfx.flat(); addShake(0.3); showMsg(text, 1.4);
  setTimeout(() => sfx.flutter(), 1250);
}
export function fall(dmg = 20) {
  if (P.state !== 'normal' && P.state !== 'script') return;
  if (P.fallKind === 'water') { burst(V(P.pos.x, P.killY + 0.1, P.pos.z), 'splash', 18, 6, 0.2); sfx.splash(); showMsg('ザブーン… あ〜あ', 1.6); }
  else { showMsg('あ〜あ… おちちゃった', 1.6); }
  setTimeout(() => sfx.sad(), 250);
  P.hp -= dmg; updateHud();
  if (P.held) { const c = P.held; P.held = null; resetCarry(c); }
  P.state = 'sink'; P.flatT = 0; P.flatFrom.copy(P.pos);
}
export function resetCarry(c) {
  c.state = 'idle'; c.m.visible = true; c.m.position.copy(c.home); c.m.rotation.set(0, 0, 0);
  if (c.solid) { c.solid.disabled = false; refreshSolid(c.solid); }
}
let onRespawnHook = null;
export function setOnRespawn(fn) { onRespawnHook = fn; }
export function setCheckpoint(pos, facing = null) { P.checkpoint.copy(pos); if (facing !== null) P.checkFacing = facing; }
function respawn() {
  P.pos.copy(P.checkpoint); P.vel.set(0, 0, 0); P.facing = P.checkFacing; P.onGround = false; P.safeY = P.pos.y;
  P.state = P.baseState; P.inv = 1.5; P.pose = 'stand';
  robot.body.scale.set(1, 1, 1); robot.root.rotation.set(0, 0, 0);
  if (onRespawnHook) onRespawnHook();
  if (P.hp <= 0) die();
}
function die() {
  if (P.state === 'dead') return;
  P.state = 'dead'; P.hp = 0; updateHud();
  if (P.held) breakCarry(P.held);
  setTimeout(showContinue, 900);
}

// ============ 主人公の操作 ============
function playerActions() {
  if (P.state !== 'normal') { input.clearPressed(); return; }
  if (input.pressed('jump')) P.jumpBuf = 0.13;
  const dir = V(-Math.sin(P.facing), 0, -Math.cos(P.facing));
  if (input.pressed('grab')) {
    if (P.held) { if (!(P.held.onDrop && P.held.onDrop())) throwCarry(); }
    else if (nearPickup()) takePickup(nearPickup());
    else {
      let best = null, bd = 1.9;
      for (const c of carries) {
        if (c.state !== 'idle') continue;
        const to = c.m.position.clone().sub(P.pos); const dy = to.y; to.y = 0;
        const d = to.length();
        if (d < bd && dy > -0.5 && dy < 1.6 && (d < 0.9 || to.normalize().dot(dir) > 0.2)) { best = c; bd = d; }
      }
      if (best) {
        P.held = best; best.state = 'held'; if (best.solid) best.solid.disabled = true; sfx.grab();
        if (best.onPick) best.onPick(best);
      } else showMsg('つかめるものが ないよ', 0.9);
    }
  }
  if (input.pressed('atk') && P.atkT <= 0) {
    if (P.held) { if (P.held.kind === 'crate') throwCarry(); return; }
    if (P.weapon === 'bazooka') { if (P.ammo > 0) { fireRocket(); P.atkT = 0.35; if (P.ammo <= 0) setTimeout(dropEmpty, 350); } }
    else {
      // けんは 3かい つづけて ふると かいてんぎり
      if (P.weapon === 'sword') { P.combo = P.comboT > 0 ? (P.combo || 0) + 1 : 1; }
      P.spin = P.weapon === 'sword' && P.combo >= 3;
      if (P.spin) { P.combo = 0; P.atkT = 0.42; sfx.whoosh(); showMsg('かいてんぎり！', 0.7); }
      else P.atkT = atkTime();
      P.atkMax = P.atkT; P.comboT = P.atkT + 0.4;
      P.atkHit = false; P.weapon ? sfx.swing() : sfx.punch();
    }
  }
}
const atkTime = () => P.weapon === 'axe' ? 0.48 : P.weapon === 'sword' ? 0.36 : P.weapon === 'bazooka' ? 0.35 : 0.25;
function dropEmpty() {
  if (P.weapon !== 'bazooka' || P.ammo > 0) return;
  equip(null); showMsg('たまぎれ！', 1);
  for (const p of pickups) if (p.kind === 'bazooka' && !p.active) p.cool = 3;
}
function meleeCheck() {
  const info = P.spin ? [2.9, 3] : { null: [1.5, 1], sword: [2.4, 2], axe: [2.4, 4] }[P.weapon];
  const dir = V(-Math.sin(P.facing), 0, -Math.cos(P.facing));
  let any = false;
  for (const t of targets) {
    if (!t.active() || t.melee === false) continue;
    const c = t.center(); const to = c.clone().sub(P.pos); const dy = c.y - (P.pos.y + 1); to.y = 0; const d = to.length();
    if (Math.abs(dy) > (t.tall || 1.3)) continue;
    if (d < info[0] + t.radius * 0.6 && (P.spin || d < 0.8 || to.normalize().dot(dir) > 0.25)) { if (t.hit(info[1], P.pos.clone(), P.spin ? 'spin' : (P.weapon || 'punch'))) { any = true; hitFx(c.clone().lerp(P.pos.clone().setY(c.y), 0.3), 0xffffff, P.weapon === 'axe' ? 1.6 : 1.2); } }
  }
  if (any) { addShake(0.12); FX.stop = 0.06; }
}
// はこが あたると まわりの 敵を まとめて ふきとばす
function crateSplash(pos) {
  sfx.crate(); sfx.slam(); addShake(0.35); hitFx(pos, 0xffd24a, 2.6);
  burst(pos, 'wood', 14, 7, 0.25); burst(pos, 'dust', 12, 5, 0.5, { up: 0.4, grow: 1.5 });
  let n = 0;
  for (const t of targets) {
    if (!t.active()) continue;
    const ctr = t.center(); const d = Math.hypot(ctr.x - pos.x, ctr.z - pos.z);
    if (d < 3.4 && Math.abs(ctr.y - pos.y) < 3) { if (t.hit(3, pos.clone(), 'throw')) n++; }
  }
  if (n >= 2) showMsg(n + 'たい まとめて ドカーン！', 1.2);
}
function throwCarry() {
  const c = P.held; if (!c) return;
  P.held = null; c.state = 'fly'; c.t = 0;
  let dir = V(-Math.sin(P.facing), 0, -Math.cos(P.facing));
  // すぐ前に 敵が いたら その場で たたきつける
  if (c.kind === 'crate') {
    for (const t of targets) {
      if (!t.active()) continue; const ctr = t.center(); const to = ctr.clone().sub(P.pos); const dy = to.y; to.y = 0; const d = to.length();
      if (d < 2.6 && dy < 2.5 && (d < 0.9 || to.normalize().dot(dir) > 0.3)) {
        c.m.position.copy(ctr); t.hit(2, P.pos.clone(), 'throw'); crateSplash(ctr.clone().setY(Math.max(0.5, ctr.y - 0.6))); breakCarry(c); sfx.throw(); P.atkT = 0.2; return;
      }
    }
  }
  let best = null, bs = 0.6;
  for (const t of targets) { if (!t.active() || t.aim === false) continue; const to = t.center().sub(P.pos).setY(0); const d = to.length(); if (d < 2 || d > 12) continue; const al = to.normalize().dot(dir); if (al > bs) { bs = al; best = to; } }
  if (best) dir = best;
  c.vel.copy(dir).multiplyScalar(11).add(V(P.vel.x * 0.3, 4.5, P.vel.z * 0.3));
  c.m.position.copy(P.pos).add(V(0, 2.3, 0)).addScaledVector(dir, 0.6);
  sfx.throw(); P.atkT = 0.2;
}
let grabLabel = '';
function updateCarries(dt) {
  const lab = P.held ? 'はなす' : (P.state === 'normal' && nearPickup()) ? 'ひろう' : 'つかむ';
  if (lab !== grabLabel) { grabLabel = lab; const b = $('btnGrab'); if (b) { b.textContent = lab; b.setAttribute('aria-label', lab); b.classList.toggle('release', !!P.held); } }
  for (const c of carries) {
    if (c.state === 'held') {
      c.m.position.lerp(P.pos.clone().add(V(0, 2.0 + c.size * 0.5, 0)), Math.min(1, dt * 20));
      c.m.rotation.y = P.facing;
    } else if (c.state === 'fly') {
      c.t += dt; c.vel.y -= 22 * dt;
      const prev = c.m.position.clone(); c.m.position.addScaledVector(c.vel, dt);
      c.m.rotation.x -= dt * 6;
      let hit = false;
      // 1フレームで すりぬけないように、うごいた線ぶんで あたりを見る
      const seg = c.m.position.clone().sub(prev), segL2 = Math.max(seg.lengthSq(), 1e-6);
      for (const t of targets) {
        if (!t.active()) continue;
        const ctr = t.center(); const k = clamp(ctr.clone().sub(prev).dot(seg) / segL2, 0, 1);
        const q = prev.clone().addScaledVector(seg, k);
        if (q.distanceTo(ctr) < t.radius + 0.85) { t.hit(2, q.clone().sub(c.vel.clone().multiplyScalar(0.05)), 'throw'); c.direct = t; hit = true; }
      }
      if (hit || c.m.position.y < P.killY || (c.t > 0.05 && pointInSolid(c.m.position, 0.3))) {
        if (c.kind === 'crate' && c.m.position.y > P.killY) crateSplash(c.m.position.clone());
        if (c.m.position.y < P.killY && P.fallKind === 'water') burst(c.m.position, 'splash', 8, 4, 0.15);
        if (c.breakable) breakCarry(c);
        else { // こわれない物は下に落ちて止まる
          const gy = groundY(c.m.position.x, c.m.position.z, c.m.position.y + 1);
          if (gy > P.killY) { c.state = 'idle'; c.m.position.y = gy + c.size / 2; c.m.rotation.set(0, 0, 0); if (c.solid) { c.solid.disabled = false; refreshSolid(c.solid); } }
          else { c.state = 'gone'; c.t = 2; c.m.visible = false; }
        }
      }
    } else if (c.state === 'gone') {
      c.t -= dt;
      if (c.t <= 0 && P.pos.distanceTo(c.home) > 1.8 && (c.respawn || !c.breakable)) {
        resetCarry(c); burst(c.home, 'spark', 6, 2, 0.08, { life: 0.4, g: 0 });
      }
    }
  }
}

// ============ 主人公の見た目 ============
const robotLight = new THREE.PointLight(0xffd9a0, 0, 14, 1.6);
robotLight.position.set(0, 2.4, -0.6); robot.root.add(robotLight);
export function setLantern(intensity) { robotLight.intensity = intensity; }
function animateRobot(dt, time) {
  const R = robot;
  R.root.position.copy(P.pos);
  R.blob.visible = P.state === 'normal' || P.state === 'script';
  let gy = groundY(P.pos.x, P.pos.z, P.pos.y);
  if (gy < P.killY) gy = P.killY;
  R.blob.position.set(P.pos.x, gy + 0.03, P.pos.z);
  R.blob.scale.setScalar(clamp(1 - (P.pos.y - gy) * 0.08, 0.4, 1));
  if (P.state !== 'normal') R.body.visible = true;
  if (P.state === 'flat') {
    // ① ぺちゃっと たおれて 地面に はりつく → ② はがれて おきあがる → ③ ひらひら とんでいく
    const t = P.flatT;
    R.root.rotation.order = 'YXZ';
    const faceCam = Math.atan2(R.root.position.x - camera.position.x, R.root.position.z - camera.position.z);
    let gy0 = groundY(P.flatFrom.x, P.flatFrom.z, P.flatFrom.y + 0.5);
    if (Math.abs(gy0 - P.flatFrom.y) > 0.6) gy0 = P.flatFrom.y;
    const ST = P.flatTilt ? 1.4 : 0.9;
    if (t < ST) {
      const k = Math.min(1, t / 0.12);
      R.body.scale.set(lerp(1, 1.35, k), lerp(1, 1.2, k), lerp(1, 0.05, k));
      R.root.position.set(P.flatFrom.x, gy0 + 0.04, P.flatFrom.z);
      R.root.rotation.set(lerp(0, Math.PI / 2 + P.flatTilt, k), P.flatFacing ?? P.facing, 0);
    } else if (t < ST + 0.35) {
      const k = (t - ST) / 0.35, e = k * k * (3 - 2 * k);
      R.body.scale.set(1.35, 1.2, 0.05);
      R.root.position.set(P.flatFrom.x, gy0 + 0.04 + e * 0.5, P.flatFrom.z);
      let dy = faceCam - (P.flatFacing ?? P.facing); dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      R.root.rotation.set(lerp(Math.PI / 2 + P.flatTilt, 0, e) + Math.sin(k * 9) * 0.15 * (1 - k), (P.flatFacing ?? P.facing) + dy * e, 0);
    } else {
      const k = t - ST - 0.35;
      R.body.scale.set(1.35, 1.2, 0.05);
      R.root.position.set(P.flatFrom.x + Math.sin(k * 3.2) * 1.4, gy0 + 0.55 + Math.min(k * 2.2, 3) + Math.sin(k * 6) * 0.25, P.flatFrom.z + k * 0.8);
      R.root.rotation.set(Math.sin(k * 5) * 0.25, faceCam + Math.sin(k * 3) * 0.6, Math.sin(k * 4) * 0.5);
    }
    return;
  }
  R.root.rotation.order = 'XYZ';
  if (P.state === 'sink') {
    const t = P.flatT;
    if (P.fallKind === 'water') { R.root.position.set(P.flatFrom.x, P.flatFrom.y - Math.min(t * 1.2, 2.2), P.flatFrom.z); R.root.rotation.set(0, P.facing + Math.sin(t * 6) * 0.3, Math.sin(t * 5) * 0.2); if (Math.random() < 0.3) burst(V(P.flatFrom.x, P.flatFrom.y + 0.1, P.flatFrom.z), 'splash', 1, 1.5, 0.1); }
    else { R.root.position.y = P.flatFrom.y - t * t * 4; R.root.rotation.set(Math.sin(t * 7) * 0.3, P.facing, t * 1.5); }
    R.arms[0].rotation.set(Math.PI + Math.sin(t * 14) * 0.5, 0, -0.3); R.arms[1].rotation.set(Math.PI - Math.sin(t * 14) * 0.5, 0, 0.3);
    return;
  }
  if (P.state === 'pop') {
    const k = P.flatT / 0.35; const s = k < 0.6 ? lerp(0.06, 1.25, k / 0.6) : lerp(1.25, 1, (k - 0.6) / 0.4);
    const w = lerp(1.3, 1, Math.min(1, k * 1.5));
    R.body.scale.set(w, lerp(1.15, 1, Math.min(1, k * 1.5)), s);
    R.root.rotation.set(0, Math.atan2(P.pos.x - camera.position.x, P.pos.z - camera.position.z), 0); return;
  }
  if (P.state === 'dead') { R.root.rotation.x = lerp(R.root.rotation.x, -1.4, dt * 5); return; }
  R.root.rotation.set(0, P.facing + (P.spin && P.atkT > 0 ? (1 - P.atkT / P.atkMax) * Math.PI * 2 : 0), 0);
  if (P.launch > 0) { const a = -Math.min(1, (1 - P.launch) / 0.8) * Math.PI * 4; if (P.launchSide) R.root.rotation.z = a * 0.5; else R.root.rotation.x = a; }   // くるくる とんでいく（さいごは まっすぐ）
  R.body.visible = !(P.inv > 0 && Math.floor(time * 16) % 2 === 0);
  const L = R.legs, A = R.arms;
  const setLimbs = (l0, l1, a0, a1, a0z = 0, a1z = 0, k = 14) => {
    const f = Math.min(1, dt * k);
    L[0].rotation.x = lerp(L[0].rotation.x, l0, f); L[1].rotation.x = lerp(L[1].rotation.x, l1, f);
    A[0].rotation.x = lerp(A[0].rotation.x, a0, f); A[1].rotation.x = lerp(A[1].rotation.x, a1, f);
    A[0].rotation.z = lerp(A[0].rotation.z, a0z, f); A[1].rotation.z = lerp(A[1].rotation.z, a1z, f);
  };
  // 台本で動かすときのポーズ
  if (P.state === 'script') {
    P.poseT += dt; const t = P.poseT;
    R.body.scale.set(1, 1, 1); R.body.position.y = 0;
    switch (P.pose) {
      case 'hang': setLimbs(Math.sin(t * 3) * 0.3 + 0.2, -Math.sin(t * 3) * 0.3 + 0.2, -3.05, -3.05, 0.1, -0.1, 20); break;
      case 'jump': setLimbs(-0.7, 0.3, -2.6, -2.6, -0.4, 0.4); break;
      case 'fall': { const s = Math.sin(t * 16); setLimbs(s * 0.5, -s * 0.5, Math.PI + s * 0.5, Math.PI - s * 0.5, -0.3, 0.3, 25); break; }
      case 'climb': { const s = Math.sin(t * 10); setLimbs(s * 0.6 - 0.2, -s * 0.6 - 0.2, 2.4 + s * 0.6, 2.4 - s * 0.6, 0, 0, 20); R.body.rotation.x = -0.45; break; }
      case 'slide': setLimbs(-1.3, -1.3, -1.8 + Math.sin(t * 20) * 0.5, -1.8 - Math.sin(t * 20) * 0.5, -0.6, 0.6, 20); R.body.rotation.x = 0.35; break;
      case 'cheer': setLimbs(0, 0, -2.9 + Math.sin(t * 12) * 0.3, -2.9 - Math.sin(t * 12) * 0.3, -0.5, 0.5); R.body.position.y = Math.abs(Math.sin(t * 6)) * 0.25; break;
      case 'run': { const s = Math.sin(t * 14); setLimbs(s * 0.8, -s * 0.8, -s * 0.7, s * 0.7, 0, 0, 30); R.body.position.y = Math.abs(s) * 0.07; break; }
      default: setLimbs(0, 0, 0, 0);
    }
    if (P.pose !== 'climb' && P.pose !== 'slide') R.body.rotation.x = lerp(R.body.rotation.x, 0, Math.min(1, dt * 10));
    return;
  }
  R.body.rotation.x = 0;
  const sp = Math.hypot(P.vel.x, P.vel.z);
  if (P.onGround) P.walk += sp * dt * 2.1;
  const sw = P.onGround ? Math.sin(P.walk) * Math.min(1, sp / 5) : 0;
  P.land -= dt; const sq = P.land > 0 ? 1 - P.land * 1.2 : 1;
  const stretch = !P.onGround ? clamp(1 + P.vel.y * 0.012, 0.92, 1.1) : 1;
  R.body.scale.set(1 / Math.sqrt(sq * stretch), sq * stretch, 1 / Math.sqrt(sq * stretch));
  R.body.position.y = P.onGround ? Math.abs(Math.sin(P.walk)) * 0.07 * Math.min(1, sp / 5) : 0;
  if (P.onGround) { L[0].rotation.x = sw * 0.8; L[1].rotation.x = -sw * 0.8; }
  else { L[0].rotation.x = lerp(L[0].rotation.x, -0.6, dt * 10); L[1].rotation.x = lerp(L[1].rotation.x, 0.3, dt * 10); }
  let a0 = -sw * 0.7, a1 = sw * 0.7, a1z = 0, a0z = 0, swingSlot = 0;
  if (!P.onGround) { a0 = -2.6; a1 = -2.6; a0z = -0.4; a1z = 0.4; }
  if (P.held) { a0 = -3.0; a1 = -3.0; a0z = 0.25; a1z = -0.25; }
  if (P.weapon === 'bazooka' && !P.held) a1 = -1.4;
  if (P.atkT > 0) {
    const k = 1 - P.atkT / (P.atkMax || atkTime());
    if (P.weapon === 'sword' || P.weapon === 'axe') {
      // ふりかぶって（けんは 上・うしろ）→ 上から まえへ ふりおろす
      let tot;
      if (k < 0.35) { const e = k / 0.35; a1 = lerp(0, 2.9, e); tot = lerp(-1.57, 0.5, e); }
      else if (k < 0.55) { const e = (k - 0.35) / 0.2; a1 = lerp(2.9, 1.1, e * e); tot = lerp(0.5, -1.95, e * e); }
      else { const e = (k - 0.55) / 0.45; a1 = lerp(1.1, 0, e); tot = lerp(-1.95, -1.57, e); }
      a1z = 0; swingSlot = tot - a1 + Math.PI / 2;
    }
    else if (P.weapon === 'bazooka') a1 = -1.4 - Math.sin(k * Math.PI) * 0.4;
    else a1 = k < 0.5 ? lerp(0, -1.6, k / 0.5) : lerp(-1.6, 0, (k - 0.5) / 0.5);
  }
  A[0].rotation.x = lerp(A[0].rotation.x, a0, Math.min(1, dt * 18)); A[0].rotation.z = lerp(A[0].rotation.z, a0z, dt * 12);
  { const slot = R.weapons.sword.parent; slot.rotation.x = P.atkT > 0 ? swingSlot : lerp(slot.rotation.x, 0, Math.min(1, dt * 18)); }
  A[1].rotation.x = P.atkT > 0 ? a1 : lerp(A[1].rotation.x, a1, Math.min(1, dt * 18)); A[1].rotation.z = lerp(A[1].rotation.z, a1z, dt * 12);
  R.hat.rotation.z = Math.sin(P.walk) * 0.04 * Math.min(1, sp / 5);
  R.hat.position.y = 0.47 + (!P.onGround ? clamp(-P.vel.y * 0.01, 0, 0.12) : 0);
  for (const e of R.eyes) e.scale.setScalar(Math.floor(time * 2.3) % 7 === 0 && (time * 2.3) % 1 < 0.2 ? 0.2 : 1);
}

// ============ カメラ ============
const camPos = V(0, 6, 11), camLook = V();
let camSnap = true, fallCam = null;
export function snapCamera() { camSnap = true; }
// ============ カメラと主人公のあいだの壁を すけさせる ============
const occRay = new THREE.Raycaster();
const occFaded = new Map();
function fadeOccluders(focus) {
  const hitSet = new Set();
  const rx = Math.cos(cam.yaw) * 0.45, rz = -Math.sin(cam.yaw) * 0.45;
  for (const [hy, sd] of [[1.4, 0], [0.3, 0], [0.9, 1], [0.9, -1]]) {
    const origin = V(focus.x + rx * sd, focus.y + hy, focus.z + rz * sd);
    const dir = origin.clone().sub(camera.position); const len = dir.length();
    if (len < 0.5) continue;
    dir.divideScalar(len);
    occRay.set(camera.position, dir); occRay.far = len - 0.3;
    const hits = occRay.intersectObjects(occluders, false);
    for (const h of hits) hitSet.add(h.object);
    // カメラが壁の中に入りそうな時も
  }
  for (const m of occluders) {
    let e = occFaded.get(m);
    const want = hitSet.has(m) ? 0.12 : 1;
    if (!e) { if (want === 1) continue; const fm = m.material.clone(); fm.transparent = true; fm.depthWrite = false; e = { orig: m.material, fm, a: 1 }; occFaded.set(m, e); }
    e.a += (want - e.a) * 0.25;
    if (Math.abs(e.a - want) < 0.02) e.a = want;
    if (e.a >= 0.999) { m.material = e.orig; occFaded.delete(m); }
    else { e.fm.opacity = e.a; m.material = e.fm; }
  }
}
function updateCamera(dt) {
  const focus = P.state === 'flat' ? robot.root.position : P.pos;
  let dy = cam.targetYaw - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  cam.yaw += dy * Math.min(1, dt * 2.5);
  let desired, look;
  if (P.win) {
    // クリア：こっちを むいて ばんざい
    desired = P.pos.clone().addScaledVector(P.winDir, 5.2).add(V(0, 2.0, 0)); look = P.pos.clone().add(V(0, 1.3, 0));
    let f = Math.atan2(-P.winDir.x, -P.winDir.z); let d = f - P.facing; d = Math.atan2(Math.sin(d), Math.cos(d)); P.facing += d * Math.min(1, dt * 6);
  } else if (cam.custom) { const c = cam.custom(focus); desired = c.pos; look = c.look; }
  else {
    const wide = camera.aspect < 1 ? 1.4 : camera.aspect < 1.6 ? 1.12 : 1;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    // 進む方向と直角の向きは、主人公にゆるくついていく
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    const side = (focus.x - (cam.center ? cam.center.x : 0)) * rx + (focus.z - (cam.center ? cam.center.z : 0)) * rz;
    const keep = cam.center ? side * (1 - cam.follow) : 0;
    desired = V(focus.x - fx * cam.dist * wide - rx * keep, focus.y + cam.height * wide, focus.z - fz * cam.dist * wide - rz * keep);
    look = V(focus.x + fx * cam.look - rx * keep * 0.7, focus.y + cam.lookUp, focus.z + fz * cam.look - rz * keep * 0.7);
  }
  // おちていく時は カメラを とめて 上から 見おろす（ざんねん…）
  const falling = (P.state === 'normal' && !P.onGround && P.pos.y < P.safeY - 2.6) || (P.state === 'sink' && P.fallKind !== 'water');
  if (falling && !cam.custom) {
    if (!fallCam) fallCam = V(P.pos.x + (camPos.x - P.pos.x) * 0.3, P.safeY + 6, P.pos.z + (camPos.z - P.pos.z) * 0.35);
    desired = fallCam; look = robot.root.position.clone();
  } else if (P.state !== 'sink') fallCam = null;
  if (camSnap) { camPos.copy(desired); camLook.copy(look); camSnap = false; }
  camPos.lerp(desired, Math.min(1, dt * 5));
  camLook.lerp(look, Math.min(1, dt * 8));
  camera.position.copy(camPos);
  fadeOccluders(focus);
  if (FX.shake > 0) { camera.position.add(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(FX.shake * 0.6)); FX.shake = Math.max(0, FX.shake - dt * 1.2); }
  camera.lookAt(camLook);
  sun.position.set(focus.x + sunOffset.x, focus.y + sunOffset.y, focus.z + sunOffset.z);
  sun.target.position.set(focus.x, focus.y, focus.z - 3);
}

// ============ チェックポイント ============
const checkpoints = [];
export function addCheckpoint(x, y, z, opts = {}) {
  let flagMat = null, flag = null;
  if (opts.flag !== false) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), MAT.iron); pole.position.y = 1.3; pole.castShadow = true; g.add(pole);
    flagMat = new THREE.MeshStandardMaterial({ color: 0xd7332b, side: THREE.DoubleSide, emissive: 0x220000 });
    flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), flagMat); flag.position.set(0.45, 2.25, 0); g.add(flag);
    g.position.set(x + (opts.sideX ?? 3), y, z + (opts.sideZ ?? 0)); scene.add(g);
  }
  const c = { pos: V(x, y, z), flagMat, flag, hit: false, radius: opts.radius ?? 2.5, facing: opts.facing ?? null, onHit: opts.onHit, heal: opts.heal ?? 15 };
  checkpoints.push(c); return c;
}
function updateCheckpoints(time) {
  for (const c of checkpoints) {
    if (c.flag) c.flag.rotation.y = Math.sin(time * 3 + c.pos.z) * 0.25;
    if (c.hit || P.state !== 'normal') continue;
    const d = P.pos.clone().sub(c.pos);
    if (Math.abs(d.y) < 1.6 && Math.hypot(d.x, d.z) < c.radius) {
      c.hit = true; if (c.flagMat) { c.flagMat.color.setHex(0x2fb84a); c.flagMat.emissive.setHex(0x002200); }
      setCheckpoint(c.pos, c.facing ?? P.facing);
      if (c.heal) heal(c.heal);
      sfx.check(); showMsg(c.heal ? 'チェックポイント！ たいりょく かいふく' : 'チェックポイント！', 1.5);
      if (c.onHit) c.onHit();
    }
  }
}

// ============ 進み具合（ブラウザに保存） ============
const SAVE_KEY = 'boukenyarou-opus';
export function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { cleared: {}, best: {} }; } catch (e) { return { cleared: {}, best: {} }; } }
function saveClear(id, sec) {
  try {
    const s = loadSave(); s.cleared[id] = true;
    if (!s.best[id] || sec < s.best[id]) s.best[id] = sec;
    s.coins = s.coins || {}; s.coinTotal = s.coinTotal || {};
    s.coins[id] = Math.max(s.coins[id] || 0, coinGot); s.coinTotal[id] = coins.length;
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch (e) {}
}

// ============ 画面の流れ ============
let STAGE = null;
let mode = 'ready';
let playTime = 0, clock = 0, contTimer = 0;
export const state = { get mode() { return mode; }, get time() { return clock; }, get playTime() { return playTime; } };

function showContinue() {
  mode = 'cont'; contTimer = 10;
  $('cont').classList.remove('hidden'); input.setMode('none'); bgm.duck(0.12);
}
function doContinue() {
  $('cont').classList.add('hidden');
  P.hp = P.maxHp; updateHud(); robot.root.rotation.set(0, 0, 0);
  P.state = 'pop'; P.flatT = 0; P.pos.copy(P.checkpoint); sfx.pop();
  input.setMode(STAGE.controls); mode = 'play'; input.clearPressed(); bgm.duck(0.5);
}
export function stageClear(text = 'ステージ クリア！') {
  if (mode !== 'play') return;
  mode = 'clearing'; bgm.stop();
  const sec = Math.round(playTime);
  saveClear(STAGE.id, sec);
  sfx.win(); setTimeout(() => sfx.cheer(), 300);
  burst(P.pos.clone().add(V(0, 3, 0)), 'confetti', 60, 8, 0.35, { life: 2.5, g: 3, lift: 4 });
  P.state = 'script'; P.pose = 'cheer'; P.poseT = 0; P.held = null;
  P.win = true; P.winDir = camera.position.clone().sub(P.pos).setY(0).normalize();
  input.setMode('none');
  setTimeout(() => {
    mode = 'clear';
    $('clearTitle').textContent = text;
    $('clearTime').innerHTML = `タイム ${Math.floor(sec / 60)}ふん ${sec % 60}びょう<br>コイン ${coinGot} / ${coins.length}` + (coinGot === coins.length && coins.length ? ' ぜんぶ あつめた！🎉' : '');
    const nx = $('btnNext');
    if (STAGE.next) { nx.classList.remove('hidden'); nx.onclick = () => { location.href = STAGE.next; }; }
    else nx.classList.add('hidden');
    $('clear').classList.remove('hidden');
  }, 2200);
}

export function start(stage) {
  STAGE = stage;
  document.title = '冒険野郎 ' + stage.name;
  $('readyName').textContent = stage.name;
  $('readyHow').innerHTML = stage.how;
  P.baseState = stage.controls === 'tap' ? 'script' : 'normal';
  P.state = P.baseState;
  $('hud').classList.toggle('noWeapon', !!stage.noWeapon);
  stage.build();
  input.setMode('none');
  updateHud(); snapCamera();
  $('btnStart').onclick = () => {
    initAudio();
    try { const el = document.documentElement; if (el.requestFullscreen && matchMedia('(pointer: coarse)').matches) el.requestFullscreen().catch(() => {}); } catch (e) {}
    $('ready').classList.add('hidden'); $('hud').classList.remove('hidden');
    input.setMode(stage.controls); mode = 'play'; input.clearPressed();
    bgm.play(stage.id);
    if (stage.onStart) stage.onStart();
  };
  $('btnCont').onclick = doContinue;
  for (const id of ['btnQuit', 'btnMenu', 'btnMenu2']) $(id).onclick = () => { location.href = 'index.html'; };
  $('btnAgain').onclick = () => location.reload();
  let last = performance.now();
  const loop = now => {
    const raw = Math.min(0.05, (now - last) / 1000); last = now;
    let dt = raw;
    if (FX.stop > 0) { FX.stop -= raw; dt = raw * 0.15; }   // ヒットストップ
    perfWatch(raw);
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// おもいときは 自動で 画質を下げる
let perfT = 0, perfN = 0, perfLevel = 0;
function perfWatch(dt) {
  if (mode !== 'play' || perfLevel >= 2) return;
  perfT += dt; perfN++;
  if (perfT > 3) {
    const avg = perfT / perfN; perfT = 0; perfN = 0;
    if (avg > 1 / 40) {
      perfLevel++;
      if (perfLevel === 1) { renderer.setPixelRatio(Math.min(renderer.getPixelRatio(), 1)); MAXP = 140; }
      else { renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); MAXP = 90; }
      resize();
    }
  }
}
function update(dt) {
  clock += dt;
  for (const w of waters) { w.userData.tex.offset.x = clock * 0.01; w.userData.tex.offset.y = clock * 0.015; }
  if (P.comboT > 0 && P.atkT <= 0) P.comboT -= dt;
  if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) $('msg').classList.remove('show'); }
  updateMovingSolids(clock);
  const playing = mode === 'play';
  if (playing) {
    playTime += dt;
    playerActions();
    P.inv -= dt;
    if (P.state === 'normal') {
      if (P.onGround && P.ground && P.ground.delta.lengthSq() > 0) P.pos.add(P.ground.delta);
      const n = Math.ceil(dt / (1 / 120));
      for (let i = 0; i < n; i++) playerPhysics(dt / n);
      if (P.atkT > 0) {
        P.atkT -= dt; if (P.atkT <= 0) P.spin = false;
        if (!P.atkHit && P.weapon !== 'bazooka' && P.atkT < (P.atkMax || atkTime()) * 0.6) { P.atkHit = true; meleeCheck(); }
      }
      if (P.pos.y < P.killY + 0.2) fall();
      updateCheckpoints(clock);
    } else if (P.state === 'flat') {
      P.flatT += dt;
      if (P.flatT > (P.flatTilt ? 3.4 : 2.9)) {
        P.state = 'pop'; P.flatT = 0; P.pos.copy(P.checkpoint); P.vel.set(0, 0, 0);
        sfx.pop(); burst(P.pos.clone().add(V(0, 1, 0)), 'spark', 10, 3, 0.1, { life: 0.4, g: 0 });
      }
    } else if (P.state === 'pop') {
      P.flatT += dt;
      if (P.flatT > 0.35) respawn();
    } else if (P.state === 'sink') {
      P.flatT += dt;
      if (P.flatT > 1.7) { P.state = 'pop'; P.flatT = 0; P.pos.copy(P.checkpoint); sfx.pop(); fallCam = null; }
    }
    if (P.atkT > 0 && P.state !== 'normal') P.atkT = 0;
  } else if (mode === 'cont') {
    contTimer -= dt; $('contCount').textContent = Math.max(0, Math.ceil(contTimer));
    if (contTimer <= 0) location.href = 'index.html';
  }
  if (STAGE.update) STAGE.update(dt, clock, playing);
  updatePickups(dt, clock);
  updateCoins(dt, clock);
  updateCarries(dt);
  updateRockets(dt);
  updateParticles(dt);
  animateRobot(dt, clock);
  updateCamera(dt);
}

// テスト用
window.__game = { hitFx, P, input, cam, state, targets, carries, solids, scene, camera, renderer, stageClear, hurt, flatten };
