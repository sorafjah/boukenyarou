// ステージ3 たたかい：ようかんで ガイコツ・よろい・目が光る石像と たたかう
import {
  THREE, addCoin, camera, sfx, V, rand, clamp, lerp, scene, hemi, sun, sunOffset, P, cam, MAT, TEX, fitMat, canvasTex,
  platform, wall, addSolid, refreshSolid, burst, showMsg, showHint, setBoss, addShake, hurt, flatten,
  pickups, addCrate, addPickup, addCheckpoint, setCheckpoint, setOnRespawn, addTarget, removeTarget, pointInSolid, stageClear, start, state,
} from './engine.js';
import { makeSkeleton } from './robot.js';

// ============ ざいしつ ============
const wallpaper = new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(256, (g, s) => {
  g.fillStyle = '#4b3a5e'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#56446b' : '#463757'; g.fillRect(i * 32, 0, 32, s); }
  g.fillStyle = 'rgba(255,220,150,.12)';
  for (let y = 16; y < s; y += 64) for (let x = 16; x < s; x += 64) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  g.fillStyle = '#2e2238'; g.fillRect(0, s - 70, s, 70); g.fillStyle = '#6b4a2e'; g.fillRect(0, s - 74, s, 6);
}) });
const floorWood = new THREE.MeshStandardMaterial({ map: TEX.wood(), color: 0x9a7a6a, roughness: 0.75 });
const carpetMat = new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(128, (g, s) => {
  g.fillStyle = '#8a1f2a'; g.fillRect(0, 0, s, s); g.fillStyle = '#d8a84a'; g.fillRect(0, 0, 8, s); g.fillRect(s - 8, 0, 8, s);
  g.fillStyle = '#6e1820'; for (let y = 0; y < s; y += 32) { g.beginPath(); g.moveTo(s / 2, y); g.lineTo(s / 2 + 16, y + 16); g.lineTo(s / 2, y + 32); g.lineTo(s / 2 - 16, y + 16); g.fill(); }
}) });
const courtStone = new THREE.MeshStandardMaterial({ map: TEX.stone('#6a6672', '#45414d', ['#5d5966', '#77737f', '#64606c']), roughness: 1 });
const statueStone = new THREE.MeshStandardMaterial({ map: TEX.rock('#a29c8e', ['#938d80', '#b3ad9f', '#9a9487', '#878174']), roughness: 1, flatShading: true, emissive: 0x15121c });
const wallM = (x0, x1, z0, z1, top = 7) => wall(x0, x1, z0, z1, top, -1.2, wallpaper);

// ============ ろうそく（明かりは近くの4本だけ） ============
const candles = [];
const braziers = [];
const lights = [];
for (let i = 0; i < 3; i++) { const l = new THREE.PointLight(0xffb060, 14, 13, 1.5); scene.add(l); lights.push(l); }
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd070 });
function candelabra(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 2.2, 8), MAT.gold); pole.position.y = 1.1; g.add(pole);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.1, 12), MAT.gold); foot.position.y = 0.05; g.add(foot);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), MAT.gold); arm.position.y = 2.1; g.add(arm);
  const flames = [];
  for (const dx of [-0.42, 0, 0.42]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 6), new THREE.MeshStandardMaterial({ color: 0xf4eedb })); c.position.set(dx, 2.25, 0); g.add(c);
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), flameMat); f.position.set(dx, 2.47, 0); g.add(f); flames.push(f);
  }
  g.position.set(x, 0, z); scene.add(g);
  candles.push({ pos: V(x, 2.6, z), flames });
}
function updateCandles(t) {
  for (const b of braziers) b.scale.set(1 + Math.sin(t * 13 + b.position.x) * 0.12, 1 + Math.sin(t * 9 + b.position.x) * 0.2, 1);
  const sorted = candles.slice().sort((a, b) => a.pos.distanceToSquared(P.pos) - b.pos.distanceToSquared(P.pos));
  for (let i = 0; i < lights.length; i++) {
    const c = sorted[i]; if (!c) { lights[i].intensity = 0; continue; }
    lights[i].position.copy(c.pos); lights[i].intensity = 13 + Math.sin(t * 11 + i * 3) * 1.5;
  }
  for (const c of candles) for (const f of c.flames) f.scale.y = 1 + Math.sin(t * 17 + f.position.x * 9 + c.pos.z) * 0.25;
}
// まど・がく
function windowOn(x, y, z, rotY) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: 0x8fb0ff }));
  g.add(glass);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a1d14 });
  for (const [w, h, px, py] of [[1.8, 0.15, 0, 1.3], [1.8, 0.15, 0, -1.3], [0.15, 2.7, 0.85, 0], [0.15, 2.7, -0.85, 0], [0.1, 2.6, 0, 0], [1.7, 0.1, 0, 0.3]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frameMat); b.position.set(px, py, 0.03); g.add(b);
  }
  g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g);
  return g;
}

// ============ うごく 壁画（目が光って 火の玉を うってくる） ============
const paintFoes = [], orbs = [];
const orbGeo = new THREE.SphereGeometry(0.28, 12, 10);
const orbMat = new THREE.MeshBasicMaterial({ color: 0xc060ff });
function livePainting(x, y, z, rotY, hue, delay = 0) {
  const g = painting(x, y, z, rotY, hue);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0 });
  const eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), eyeM); e.position.set(s * 0.1, 0.45, 0.03); g.add(e); eyes.push(e); }
  const f = { g, eyeM, hp: 3, cd: 2.5 + delay, state: 'idle', t: 0, alive: true, fall: null };
  f.pos = () => g.localToWorld(V(0, 0.4, 0.3));
  f.target = addTarget({ active: () => f.alive, center: () => g.localToWorld(V(0, 0, 0.3)), radius: 1.0, tall: 2.6,
    hit: (d) => { f.hp -= d; sfx.hit(); burst(f.pos(), 'spark', 6, 3, 0.08, { life: 0.3, g: 0 }); g.position.x += Math.sin(rotY) * 0.05; if (f.hp <= 0) killPainting(f); return true; } });
  paintFoes.push(f);
}
function killPainting(f) {
  f.alive = false; removeTarget(f.target); sfx.crate(); burst(f.pos(), 'wood', 10, 4, 0.2);
  f.fall = { v: V(0, 2, 0), spin: rand(-4, 4) }; showMsg('かべの えを たおした！', 1);
}
function updatePaintings(dt, t) {
  for (const f of paintFoes) {
    if (f.fall) { f.fall.v.y -= 14 * dt; f.g.position.addScaledVector(f.fall.v, dt); f.g.rotation.z += f.fall.spin * dt; if (f.g.position.y < -2) { scene.remove(f.g); f.fall = null; } continue; }
    if (!f.alive) continue;
    const p = f.pos(), d = p.distanceTo(P.pos);
    if (f.state === 'idle') {
      f.eyeM.opacity = Math.max(0, f.eyeM.opacity - dt * 2);
      f.cd -= dt;
      if (f.cd <= 0 && d < 11 && P.state === 'normal') { f.state = 'charge'; f.t = 0; sfx.beamCharge(); }
    } else {
      f.t += dt; f.eyeM.opacity = Math.min(1, f.t / 0.7) * (0.7 + Math.sin(t * 30) * 0.3);
      f.g.position.y += Math.sin(t * 50) * 0.004;
      if (f.t > 0.9) {
        f.state = 'idle'; f.cd = rand(2.6, 3.6); sfx.shoot();
        const m = new THREE.Mesh(orbGeo, orbMat); m.position.copy(p); scene.add(m);
        orbs.push({ m, v: P.pos.clone().add(V(0, 1.1, 0)).sub(p).normalize().multiplyScalar(6.5), life: 3.5 });
      }
    }
  }
  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i]; o.life -= dt;
    // ちょっとだけ ついてくる
    const want = P.pos.clone().add(V(0, 1.1, 0)).sub(o.m.position).normalize().multiplyScalar(6.5);
    o.v.lerp(want, Math.min(1, dt * 0.8));
    o.m.position.addScaledVector(o.v, dt); o.m.scale.setScalar(1 + Math.sin(t * 20) * 0.15);
    if (Math.random() < 0.4) burst(o.m.position, 'spark', 1, 0.5, 0.08, { life: 0.3, g: 0 });
    let gone = o.life <= 0 || pointInSolid(o.m.position, 0.1);
    if (!gone && P.state === 'normal' && o.m.position.distanceTo(P.pos.clone().add(V(0, 1.1, 0))) < 0.75) { hurt(12, o.m.position); gone = true; }
    if (gone) { burst(o.m.position, 'spark', 8, 3, 0.1, { life: 0.4, g: 0 }); scene.remove(o.m); orbs.splice(i, 1); }
  }
}
function painting(x, y, z, rotY, hue) {
  const tex = canvasTex(128, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, `hsl(${hue},45%,35%)`); gr.addColorStop(1, `hsl(${hue + 40},40%,18%)`);
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(64, 80, 26, 34, 0, 0, 7); g.fill(); g.beginPath(); g.arc(64, 42, 16, 0, 7); g.fill();
    g.fillStyle = '#ff4a2a'; g.fillRect(57, 38, 4, 3); g.fillRect(68, 38, 4, 3);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.8), new THREE.MeshStandardMaterial({ map: tex }));
  const fr = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.1, 0.08), MAT.gold); fr.position.z = -0.05;
  const g = new THREE.Group(); g.add(fr); g.add(m); m.position.z = 0.01;
  g.position.set(x, y, z); g.rotation.y = rotY; scene.add(g);
  return g;
}

// ============ 鉄ごうしの とびら ============
const gates = [];
function makeGate(z, half = 2.4) {
  const g = new THREE.Group();
  for (let i = 0; i <= 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.4, 0.14), MAT.iron); b.position.x = -half + i * (half * 2 / 6); b.castShadow = true; g.add(b); }
  for (const y of [-1.6, 0, 1.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.14, 0.14), MAT.iron); b.position.y = y; g.add(b); }
  g.position.set(0, 2.2, z); scene.add(g);
  const solid = addSolid(g, half * 2, 4.4, 0.4, { kind: 'wall' });
  const gt = { g, solid, open: 0, want: 0 };
  gates.push(gt); return gt;
}
function updateGates(dt) {
  for (const gt of gates) {
    const was = gt.open;
    gt.open = clamp(gt.open + (gt.want ? dt * 0.8 : -dt * 2), 0, 1);
    if (was === 0 && gt.open > 0) sfx.gate();
    const gz = gt.g.position.z;
    gt.g.visible = !(P.pos.z < gz - 0.3 && camera.position.z > gz - 0.3);   // 主人公が門のむこうにいて、カメラが手前なら 門をけす
    gt.g.position.y = 2.2 - gt.open * 4.6;   // ゆかに しずむ（カメラの じゃまに ならない）
    gt.solid.disabled = gt.open > 0.55; refreshSolid(gt.solid);
  }
}

// ============ ガイコツ ============
const enemies = [];
class Skel {
  constructor(x, z, bounds) {
    this.model = makeSkeleton(); this.root = this.model.root;
    this.pos = V(x, -1.9, z); this.root.position.copy(this.pos);
    this.bounds = bounds; this.hp = 3; this.lives = 2;
    this.state = 'rise'; this.t = 0; this.cd = rand(0.8, 1.6); this.walk = 0; this.face = 0; this.kb = V();
    scene.add(this.root); enemies.push(this);
    burst(V(x, 0.1, z), 'dust', 10, 3, 0.3, { up: 0.5 }); sfx.rebuild();
    this.target = addTarget({ active: () => this.alive(), center: () => this.pos.clone().add(V(0, 1.1, 0)), radius: 0.6, hit: (d, f, h) => this.hit(d, f, h) });
  }
  alive() { return ['idle', 'walk', 'wind', 'swing', 'hurt'].includes(this.state); }
  get dead() { return this.state === 'gone'; }
  hit(dmg, from, how) {
    if (!this.alive()) return false;
    this.hp -= dmg;
    if (this.hp <= 0 && (how === 'axe' || how === 'boom')) { this.lives = 0; showMsg('こなごな！ もう もどらない', 1.1); }
    const d = this.pos.clone().sub(from).setY(0); if (d.lengthSq() < 0.001) d.set(0, 0, -1); d.normalize();
    this.kb.copy(d).multiplyScalar(6);
    burst(this.pos.clone().setY(1.2), 'spark', 6, 4, 0.08, { life: 0.3, g: 0 }); sfx.hit();
    if (this.hp <= 0) this.collapse(d); else { this.state = 'hurt'; this.t = 0.35; }
    return true;
  }
  collapse(dir) {
    this.state = 'down'; this.t = this.lives > 1 ? 4.0 : 2.0; this.lives--;
    sfx.bones(); this.root.updateMatrixWorld(true); this.flying = [];
    for (const p of this.model.parts) { scene.attach(p); this.flying.push({ p, v: V(rand(-3, 3), rand(3, 7), rand(-3, 3)).addScaledVector(dir, 3), spin: V(rand(-10, 10), 0, rand(-10, 10)) }); }
  }
  rebuild() {
    this.state = 'rebuild'; this.t = 0; this.root.updateMatrixWorld(true);
    this.rb = this.flying.map(f => {
      const h = f.p.userData.home; const tp = h.pos.clone(); h.parent.updateMatrixWorld(true); h.parent.localToWorld(tp);
      const pq = new THREE.Quaternion(); h.parent.getWorldQuaternion(pq);
      return { p: f.p, sp: f.p.position.clone(), sq: f.p.quaternion.clone(), tp, tq: pq.multiply(new THREE.Quaternion().setFromEuler(h.rot)) };
    });
    sfx.rebuild(); showMsg('カタカタ… また くみあがった！', 1.3);
  }
  update(dt, t) {
    const m = this.model;
    if (this.state === 'gone') return;
    if (this.state === 'rise') {
      this.t += dt; this.pos.y = Math.min(0, -1.9 + this.t * 2.2); this.root.position.copy(this.pos);
      this.root.rotation.y = Math.atan2(-(P.pos.x - this.pos.x), -(P.pos.z - this.pos.z));
      if (this.pos.y >= 0) this.state = 'idle'; return;
    }
    if (this.state === 'down') {
      for (const f of this.flying) {
        f.v.y -= 16 * dt; f.p.position.addScaledVector(f.v, dt);
        if (f.p.position.y < 0.08) { f.p.position.y = 0.08; f.v.set(f.v.x * 0.5, Math.abs(f.v.y) * 0.25, f.v.z * 0.5); f.spin.multiplyScalar(0.5); }
        f.p.rotation.x += f.spin.x * dt; f.p.rotation.z += f.spin.z * dt;
      }
      this.t -= dt;
      if (this.t <= 0) {
        if (this.lives > 0) { this.hp = 3; this.rebuild(); }
        else { for (const f of this.flying) { burst(f.p.position, 'dust', 2, 2, 0.15); scene.remove(f.p); } this.state = 'gone'; scene.remove(this.root); removeTarget(this.target); }
      }
      return;
    }
    if (this.state === 'rebuild') {
      this.t += dt; const k = Math.min(1, this.t / 1.0), e = k * k * (3 - 2 * k);
      for (const r of this.rb) { r.p.position.lerpVectors(r.sp, r.tp, e); r.p.quaternion.slerpQuaternions(r.sq, r.tq, e); }
      if (k >= 1) { for (const r of this.rb) { const h = r.p.userData.home; h.parent.add(r.p); r.p.position.copy(h.pos); r.p.rotation.copy(h.rot); } this.state = 'idle'; this.cd = 1; }
      return;
    }
    const toP = P.pos.clone().sub(this.pos).setY(0); const dist = toP.length();
    const alive = P.state === 'normal';
    this.cd -= dt;
    this.pos.addScaledVector(this.kb, dt); this.kb.multiplyScalar(Math.pow(0.02, dt));
    if (this.state === 'hurt') { this.t -= dt; if (this.t <= 0) this.state = 'idle'; }
    else if (this.state === 'wind') { this.t -= dt; m.arms[1].rotation.x = lerp(m.arms[1].rotation.x, -2.6, dt * 10); if (this.t <= 0) { this.state = 'swing'; this.t = 0.18; sfx.swing(); } }
    else if (this.state === 'swing') {
      this.t -= dt; m.arms[1].rotation.x = lerp(m.arms[1].rotation.x, 0.6, dt * 25);
      if (this.t <= 0) { if (alive && dist < 2.0) hurt(15, this.pos); this.state = 'idle'; this.cd = rand(0.7, 1.3); }
    } else if (alive) {
      this.face = Math.atan2(-toP.x, -toP.z);
      if (dist > 1.5) { this.pos.addScaledVector(toP.normalize(), 1.8 * dt); this.walk += dt * 7; this.state = 'walk'; }
      else if (this.cd <= 0) { this.state = 'wind'; this.t = 0.55; }
      else this.state = 'idle';
    } else this.state = 'idle';
    separate(this, 0.9);
    const b = this.bounds; this.pos.x = clamp(this.pos.x, b[0], b[1]); this.pos.z = clamp(this.pos.z, b[3], b[2]);
    this.root.position.copy(this.pos);
    let dy = this.face - this.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.root.rotation.y += dy * Math.min(1, dt * 8);
    const sw = this.state === 'walk' ? Math.sin(this.walk) * 0.6 : 0;
    m.legs[0].rotation.x = sw; m.legs[1].rotation.x = -sw; m.arms[0].rotation.x = -sw * 0.8;
    if (this.state === 'walk' || this.state === 'idle') m.arms[1].rotation.x = lerp(m.arms[1].rotation.x, sw * 0.8, dt * 8);
    m.jaw.position.y = -0.12 - (Math.sin(t * 11 + this.pos.x) > 0.6 ? 0.04 : 0);
    this.root.position.y = Math.abs(Math.sin(this.walk)) * 0.06;
  }
}
function separate(e, r) {
  const sep = e.pos.clone().sub(P.pos).setY(0); const sl = sep.length();
  if (sl < r && sl > 0.001 && P.state === 'normal') e.pos.addScaledVector(sep.normalize(), r - sl);
  for (const o of enemies) { if (o === e || !o.alive()) continue; const d = e.pos.clone().sub(o.pos).setY(0); const l = d.length(); if (l < 1.0 && l > 0.001) e.pos.addScaledVector(d.normalize(), (1.0 - l) * 0.5); }
}

// ============ よろいの騎士 ============
function makeKnight() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xa8b2bd, metalness: 0.85, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4c5560, metalness: 0.7, roughness: 0.4 });
  const plume = new THREE.MeshStandardMaterial({ color: 0xc0242b, roughness: 0.9 });
  const root = new THREE.Group(); const parts = [];
  const add = (mesh, x, y, z, parent = root) => { mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); parts.push(mesh); return mesh; };
  const B = (w, h, d, m = steel) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  const legs = [], arms = [];
  for (const s of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(0.2 * s, 0.95, 0); root.add(hip); add(B(0.3, 0.95, 0.34), 0, -0.48, 0, hip); add(B(0.34, 0.16, 0.5, dark), 0, -0.9, -0.06, hip); legs.push(hip); }
  add(B(0.7, 0.3, 0.44, dark), 0, 1.05, 0);
  add(B(0.86, 0.8, 0.54), 0, 1.6, 0);
  add(B(0.3, 0.3, 0.06, dark), 0, 1.65, -0.29);
  const head = new THREE.Group(); head.position.set(0, 2.2, 0); root.add(head);
  add(B(0.5, 0.56, 0.52), 0, 0.12, 0, head);
  add(B(0.4, 0.06, 0.04, new THREE.MeshBasicMaterial({ color: 0x111111 })), 0, 0.14, -0.27, head);
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: 0x55aaff })); eyes.position.set(0, 0.14, -0.29); head.add(eyes);
  add(B(0.1, 0.3, 0.5, plume), 0, 0.5, 0.05, head);
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.56 * s, 1.88, 0); root.add(sh);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), dark), 0, 0, 0, sh);
    add(B(0.22, 0.75, 0.22), 0, -0.4, 0, sh);
    arms.push(sh);
  }
  // たて（左手）
  const shield = new THREE.Group(); shield.position.set(0.05, -0.55, -0.32); arms[0].add(shield);
  const sb = add(B(0.75, 1.0, 0.1, new THREE.MeshStandardMaterial({ color: 0x2a4a8a, metalness: 0.4, roughness: 0.5 })), 0, 0, 0, shield);
  const se = add(B(0.12, 0.8, 0.04, MAT.gold), 0, 0, -0.07, shield);
  // 剣（右手）
  const sword = new THREE.Group(); sword.position.set(0, -0.8, -0.1); arms[1].add(sword);
  add(B(0.08, 0.06, 1.3, new THREE.MeshStandardMaterial({ color: 0xe8eef5, metalness: 0.9, roughness: 0.15 })), 0, 0, -0.65, sword);
  add(B(0.36, 0.06, 0.08, MAT.gold), 0, 0, 0, sword);
  for (const p of parts) p.userData.home = { parent: p.parent, pos: p.position.clone() };
  return { root, parts, legs, arms, head, eyes, shield, shieldParts: [sb, se] };
}
class Knight {
  constructor(x, z, bounds, opts = {}) {
    this.model = makeKnight(); this.root = this.model.root;
    this.pos = V(x, 0, z); this.root.position.copy(this.pos);
    this.face = opts.face ?? 0; this.root.rotation.y = this.face;
    this.bounds = bounds; this.hp = 5; this.shield = true;
    this.state = opts.dormant ? 'statue' : 'idle'; this.wakeZ = opts.wakeZ;
    this.t = 0; this.cd = rand(1, 2); this.walk = 0; this.kb = V();
    scene.add(this.root); enemies.push(this);
    this.model.eyes.material = this.model.eyes.material.clone();
    this.model.eyes.material.color.setHex(this.state === 'statue' ? 0x222222 : 0x55aaff);
    this.target = addTarget({ active: () => this.alive(), center: () => this.pos.clone().add(V(0, 1.3, 0)), radius: 0.75, hit: (d, f, h) => this.hit(d, f, h) });
  }
  alive() { return ['idle', 'walk', 'wind', 'swing', 'hurt', 'wake'].includes(this.state); }
  get dead() { return this.state === 'gone'; }
  hit(dmg, from, how) {
    if (!this.alive()) return false;
    const fd = V(-Math.sin(this.root.rotation.y), 0, -Math.cos(this.root.rotation.y));
    const toF = from.clone().sub(this.pos).setY(0).normalize();
    const front = fd.dot(toF) > 0.25;
    if (this.shield && front && how !== 'boom' && how !== 'throw') {
      if (how === 'axe') { this.breakShield(); }
      else {
        sfx.clank(); burst(this.pos.clone().add(V(0, 1.3, 0)).addScaledVector(fd, 0.6), 'spark', 8, 4, 0.07, { life: 0.3, g: 0 });
        this.blocks = (this.blocks || 0) + 1;
        if (this.blocks >= 3) { this.breakShield(); return true; }
        if (!state._shieldTip) { state._shieldTip = true; showMsg('たてが かたい！ なんども うつと こわれる', 2.4); }
        P.vel.addScaledVector(toF, 5);
        if (this.state === 'statue' || this.state === 'idle' || this.state === 'walk') { this.state = 'wind'; this.t = 0.5; }
        return true;
      }
    }
    if (this.shield && how === 'boom' && front) this.breakShield();
    this.hp -= dmg; this.kb.copy(toF).multiplyScalar(-4);
    sfx.hit(); burst(this.pos.clone().setY(1.4), 'spark', 6, 4, 0.08, { life: 0.3, g: 0 });
    if (this.hp <= 0) this.collapse(toF.clone().negate()); else if (this.state !== 'wind' && this.state !== 'swing') { this.state = 'hurt'; this.t = 0.3; }
    return true;
  }
  breakShield() {
    this.shield = false; sfx.clank(); sfx.crate(); addShake(0.15);
    const s = this.model.shield; this.root.updateMatrixWorld(true);
    const wp = new THREE.Vector3(); s.getWorldPosition(wp); scene.attach(s);
    this.flyShield = { s, v: V(rand(-2, 2), 6, rand(-2, 2)) };
    showMsg('たてを こわした！', 1.2);
  }
  collapse(dir) {
    this.state = 'down'; this.t = 2.2; sfx.clank(); sfx.crate(); addShake(0.2);
    this.root.updateMatrixWorld(true); this.flying = [];
    for (const p of this.model.parts) { if (!p.parent || p.parent === scene) continue; scene.attach(p); this.flying.push({ p, v: V(rand(-3, 3), rand(3, 7), rand(-3, 3)).addScaledVector(dir, 3), spin: V(rand(-8, 8), 0, rand(-8, 8)) }); }
  }
  update(dt, t) {
    const m = this.model;
    if (this.flyShield) { const f = this.flyShield; f.v.y -= 16 * dt; f.s.position.addScaledVector(f.v, dt); f.s.rotation.x += dt * 8; if (f.s.position.y < -2) { scene.remove(f.s); this.flyShield = null; } }
    if (this.state === 'gone') return;
    if (this.state === 'down') {
      for (const f of this.flying) {
        f.v.y -= 16 * dt; f.p.position.addScaledVector(f.v, dt);
        if (f.p.position.y < 0.1) { f.p.position.y = 0.1; f.v.set(f.v.x * 0.5, Math.abs(f.v.y) * 0.3, f.v.z * 0.5); }
        f.p.rotation.x += f.spin.x * dt; f.p.rotation.z += f.spin.z * dt;
      }
      this.t -= dt;
      if (this.t <= 0) { for (const f of this.flying) { burst(f.p.position, 'metal', 1, 2, 0.15); scene.remove(f.p); } this.state = 'gone'; scene.remove(this.root); removeTarget(this.target); }
      return;
    }
    if (this.state === 'statue') {
      if (P.pos.z < this.wakeZ && P.state === 'normal') { this.state = 'wake'; this.t = 0.9; sfx.clank(); m.eyes.material.color.setHex(0x55aaff); showMsg('よろいが うごいた！', 1.4); }
      return;
    }
    const toP = P.pos.clone().sub(this.pos).setY(0); const dist = toP.length();
    const alive = P.state === 'normal';
    this.cd -= dt;
    this.pos.addScaledVector(this.kb, dt); this.kb.multiplyScalar(Math.pow(0.02, dt));
    const turn = (rate) => { this.face = Math.atan2(-toP.x, -toP.z); let dy = this.face - this.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); this.root.rotation.y += dy * Math.min(1, dt * rate); };
    if (this.state === 'wake') { this.t -= dt; this.root.position.y = Math.sin(this.t * 30) * 0.03; turn(3); if (this.t <= 0) this.state = 'idle'; }
    else if (this.state === 'hurt') { this.t -= dt; if (this.t <= 0) this.state = 'idle'; }
    else if (this.state === 'wind') {
      this.t -= dt; m.arms[1].rotation.x = lerp(m.arms[1].rotation.x, -2.9, dt * 8);
      m.eyes.material.color.setHex(Math.floor(t * 12) % 2 ? 0xff3a2a : 0x55aaff);
      if (this.t <= 0) { this.state = 'swing'; this.t = 0.2; sfx.swing(); }
    } else if (this.state === 'swing') {
      this.t -= dt; m.arms[1].rotation.x = lerp(m.arms[1].rotation.x, 0.4, dt * 22);
      if (this.t <= 0) {
        const fd = V(-Math.sin(this.root.rotation.y), 0, -Math.cos(this.root.rotation.y));
        if (alive && dist < 2.5 && fd.dot(toP.clone().normalize()) > 0.2) hurt(22, this.pos, 9);
        this.state = 'idle'; this.cd = rand(0.9, 1.5); m.eyes.material.color.setHex(0x55aaff);
      }
    } else if (alive) {
      turn(1.5);   // ゆっくり向く（うしろに まわれる）
      if (dist > 1.9) { this.pos.addScaledVector(toP.clone().normalize(), 1.35 * dt); this.walk += dt * 5; this.state = 'walk'; }
      else if (this.cd <= 0) { this.state = 'wind'; this.t = 0.8; }
      else this.state = 'idle';
    }
    separate(this, 1.0);
    const b = this.bounds; this.pos.x = clamp(this.pos.x, b[0], b[1]); this.pos.z = clamp(this.pos.z, b[3], b[2]);
    this.root.position.x = this.pos.x; this.root.position.z = this.pos.z;
    if (this.state !== 'wake') this.root.position.y = Math.abs(Math.sin(this.walk)) * 0.05;
    const sw = this.state === 'walk' ? Math.sin(this.walk) * 0.45 : 0;
    m.legs[0].rotation.x = sw; m.legs[1].rotation.x = -sw;
    m.arms[0].rotation.x = lerp(m.arms[0].rotation.x, this.shield ? 0.8 : -sw * 0.6, dt * 8);
    if (this.shield) m.shield.rotation.x = -m.arms[0].rotation.x;
    if (this.state === 'walk' || this.state === 'idle') m.arms[1].rotation.x = lerp(m.arms[1].rotation.x, -0.3 + sw * 0.5, dt * 8);
  }
}

// ============ へや と なみ ============
const rooms = [];
function addRoom(triggerZ, waves, gate, msg) { rooms.push({ triggerZ, waves, gate, msg, wave: -1, alive: [], done: false, started: false }); }
function updateRooms() {
  for (const r of rooms) {
    if (r.done) continue;
    if (!r.started) { if (P.pos.z < r.triggerZ && P.state === 'normal') { r.started = true; if (r.msg) showMsg(r.msg, 1.8); nextWave(r); } continue; }
    if (r.alive.every(e => e.dead)) {
      if (r.wave + 1 < r.waves.length) nextWave(r);
      else { r.done = true; if (r.gate) { r.gate.want = 1; showMsg('とびらが ひらいた！', 1.4); } }
    }
  }
}
function nextWave(r) { r.wave++; r.alive = r.waves[r.wave](); if (r.wave > 0) showMsg('まだ くるぞ！', 1.2); }

// ============ 目が光る石像（ボス） ============
const BOSS_Z = -76;
const boss = { hp: 32, max: 32, state: 'sleep', t: 0, next: 0, attack: 0, fists: [], eyesOn: 0, dead: false, alive: false };
function dustTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(${200 + rand(-30, 30) | 0},${180 + rand(-30, 20) | 0},${140 + rand(-30, 20) | 0},${rand(0.15, 0.5)})`; x.beginPath(); x.arc(rand(0, 64), rand(0, 64), rand(3, 10), 0, 7); x.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(6, 1); return tx;
}
function buildBoss() {
  const g = new THREE.Group(); g.position.set(0, 0, BOSS_Z); g.rotation.y = Math.PI; scene.add(g); boss.g = g;
  const darkStone = new THREE.MeshStandardMaterial({ map: TEX.rock('#7d776b', ['#6f695e', '#8a8478', '#746e63']), roughness: 1, flatShading: true, emissive: 0x0e0c12 });
  const moss = new THREE.MeshStandardMaterial({ color: 0x4f7a34, roughness: 1, flatShading: true });
  const crack = new THREE.MeshBasicMaterial({ color: 0x2a2620 });
  const rune = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
  boss.runeMat = rune;
  const S = (w, h, d, mat = statueStone, parent = g, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; m.position.set(x, y, z); parent.add(m); return m; };
  // 台座（2だん＋ふちどり）
  S(10, 0.8, 6, darkStone, g, 0, 0.4, 0); S(9.2, 0.3, 5.4, statueStone, g, 0, 0.95, 0); S(8.4, 0.5, 4.8, darkStone, g, 0, 1.35, 0);
  for (const x of [-3.6, -1.2, 1.2, 3.6]) S(0.25, 0.5, 0.1, crack, g, x, 0.45, -3.02);
  // あし（ひざ・すね・足）
  for (const sd of [-1, 1]) {
    S(1.9, 0.6, 2.4, darkStone, g, sd * 1.4, 1.9, -0.3);        // 足
    S(1.5, 1.8, 1.6, statueStone, g, sd * 1.4, 3.0, 0);         // すね
    S(1.7, 0.7, 1.8, darkStone, g, sd * 1.4, 3.95, -0.1);       // ひざ
    S(1.6, 1.0, 1.6, statueStone, g, sd * 1.35, 4.6, 0);        // もも
  }
  // こしみの・ベルト
  S(4.9, 0.6, 2.9, darkStone, g, 0, 5.3, 0);
  S(1.0, 0.8, 0.2, MAT.gold, g, 0, 5.3, -1.5);
  S(1.6, 1.6, 0.25, statueStone, g, 0, 4.5, -1.35).rotation.x = 0.12;
  // むね（下が せまい）
  const body = S(4.4, 2.6, 2.6, statueStone, g, 0, 6.9, 0); boss.body = body;
  S(5.0, 1.4, 2.9, statueStone, g, 0, 8.4, 0);
  S(3.2, 2.2, 0.3, darkStone, g, 0, 7.4, -1.35);                 // むね当て
  // むねの 光る もんしょう（ひしがた＋まんなかの 玉）
  for (const [x, y, r] of [[-0.42, 7.82, 1], [0.42, 7.82, -1], [-0.42, 6.98, -1], [0.42, 6.98, 1]]) S(1.15, 0.2, 0.08, rune, g, x, y, -1.56).rotation.z = r * Math.PI / 4;
  S(0.42, 0.42, 0.1, rune, g, 0, 7.4, -1.58).rotation.z = Math.PI / 4;
  S(0.12, 1.6, 0.06, crack, g, -1.6, 6.8, -1.32).rotation.z = 0.4;
  // かた（2まいの よろい）・うで（ひじまで）
  for (const sd of [-1, 1]) {
    S(2.0, 1.2, 2.2, statueStone, g, sd * 3.1, 8.6, 0);
    S(2.3, 0.5, 2.5, darkStone, g, sd * 3.2, 9.3, 0).rotation.z = -sd * 0.18;
    S(1.2, 2.2, 1.2, statueStone, g, sd * 3.2, 7.1, 0);           // 上うで
    S(1.4, 0.6, 1.4, darkStone, g, sd * 3.2, 5.9, 0);             // ひじ
    S(1.0, 0.25, 1.0, moss, g, sd * 3.2, 9.6, 0.3);
  }
  // くび・あたま
  S(1.4, 0.7, 1.4, darkStone, g, 0, 9.4, 0);
  const head = new THREE.Group(); head.position.y = 9.7; g.add(head); boss.head = head;
  S(2.6, 2.4, 2.4, statueStone, head, 0, 1.2, 0);
  S(2.9, 0.5, 2.7, darkStone, head, 0, 2.55, 0);                     // かぶと
  S(0.45, 1.1, 2.4, darkStone, head, 0, 3.1, 0.1);                    // とさか
  for (const sd of [-1, 1]) { const h = S(0.35, 1.3, 0.35, darkStone, head, sd * 1.55, 2.9, 0.2); h.rotation.z = -sd * 0.5; S(0.3, 0.9, 0.7, statueStone, head, sd * 1.4, 1.3, 0.1); }
  S(2.8, 0.45, 0.6, darkStone, head, 0, 1.75, -1.15).rotation.x = -0.2;   // まゆ
  for (const sd of [-1, 1]) S(0.8, 0.55, 0.2, crack, head, sd * 0.6, 1.35, -1.13);   // 目のくぼみ
  S(0.5, 0.9, 0.55, statueStone, head, 0, 0.95, -1.35);                // はな
  S(1.5, 0.22, 0.12, crack, head, 0, 0.35, -1.21);                     // くち
  // ひげ（だんだん せまく）
  S(2.2, 0.5, 0.6, darkStone, head, 0, 0.0, -1.0); S(1.6, 0.5, 0.55, darkStone, head, 0, -0.45, -0.95); S(0.9, 0.5, 0.5, darkStone, head, 0, -0.9, -0.9);
  S(1.2, 0.2, 1.0, moss, head, -0.4, 2.85, 0.4);
  // こけ
  for (const [x, y, z, w, d] of [[-3.5, 1.62, -1.5, 1.6, 1.2], [2.6, 1.62, 1.2, 1.4, 1.4], [-1.4, 2.2, -1.1, 1.0, 0.8], [1.5, 9.12, -0.6, 1.2, 0.9]]) S(w, 0.15, d, moss, g, x, y, z);
  boss.eyeMat = new THREE.MeshBasicMaterial({ color: 0xff5a1a });
  boss.eyes = [];
  for (const sd of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.12), boss.eyeMat); e.position.set(sd * 0.6, 1.35, -1.25); head.add(e); boss.eyes.push(e); }
  boss.eyeLight = new THREE.PointLight(0xff5a1a, 0, 18, 1.3); boss.eyeLight.position.set(0, 1.4, -2); head.add(boss.eyeLight);
  // こぶし
  for (const s of [-1, 1]) {
    const f = new THREE.Group();
    const fist = S(1.9, 1.6, 1.9, statueStone, f); for (let i = 0; i < 4; i++) S(0.42, 0.4, 0.5, darkStone, f, -0.7 + i * 0.47, -0.2, -1.1);
    S(2.1, 0.4, 2.1, darkStone, f, 0, 0.9, 0);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 2.0), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0, depthWrite: false })); f.add(glow);
    S(1.1, 3.5, 1.1, statueStone, f, 0, 2.6, 0);
    scene.add(f);
    const home = V(s * 4.2, 4.2, BOSS_Z - 0.5);
    f.position.copy(home);
    const marker = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }));
    marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
    const fo = { g: f, glow, home, marker, state: 'rest', t: 0, target: V(), side: s, from: V() };
    fo.tg = addTarget({ active: () => fo.state === 'stuck' && boss.alive, center: () => fo.g.position.clone(), radius: 1.3, tall: 1.8, aim: false, hit: (d, fr, how) => { damageBoss(how === 'throw' ? 1 : d); fo.glow.material.opacity = 0.9; return true; } });
    boss.fists.push(fo);
  }
  boss.eyeTarget = addTarget({ active: () => boss.alive, melee: false, center: () => boss.head.localToWorld(V(0, 1.35, -1.3)), radius: 1.2, aim: true,
    hit: (d, fr, how) => { if (how !== 'boom' && how !== 'throw') return false; damageBoss(how === 'boom' ? 2 : 1); return true; } });
  // からだの当たり判定
  const o = new THREE.Object3D(); o.position.set(0, 4, BOSS_Z); addSolid(o, 9, 8, 5, { kind: 'wall' });
  // ビーム・しょうげきは
  boss.beams = [];
  for (let i = 0; i < 2; i++) {
    const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.85, depthWrite: false }));
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
    bm.add(core); bm.visible = false; scene.add(bm); boss.beams.push(bm);
  }
  boss.beam = { set visible(v) { for (const b of boss.beams) b.visible = v; boss.beamSpot.visible = v; } };
  boss.beamSpot = new THREE.Mesh(new THREE.CircleGeometry(1.0, 24), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.8, depthWrite: false }));
  boss.beamSpot.rotation.x = -Math.PI / 2; boss.beamSpot.visible = false; scene.add(boss.beamSpot);
  boss.beamLine = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.6), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.35, depthWrite: false }));
  boss.beamLine.rotation.x = -Math.PI / 2; boss.beamLine.visible = false; scene.add(boss.beamLine);
  boss.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.55, 6, 40), new THREE.MeshBasicMaterial({ map: dustTex(), color: 0xcdb48a, transparent: true, opacity: 0.6, depthWrite: false }));
  boss.ring.rotation.x = Math.PI / 2; boss.ring.visible = false; scene.add(boss.ring);
}
function damageBoss(d) {
  if (!boss.alive) return;
  boss.hp -= d; sfx.bossHit(); addShake(0.2);
  boss.flash = 0.15;
  setBoss('目が光る石像', boss.hp / boss.max);
  if (boss.hp <= 0) bossDie();
}
function bossDie() {
  boss.alive = false; boss.state = 'dying'; boss.t = 0;
  boss.beam.visible = false; boss.beamLine.visible = false; boss.ring.visible = false;
  for (const f of boss.fists) f.marker.visible = false;
  sfx.boom(); setTimeout(() => sfx.crumble(), 300); setTimeout(() => sfx.boom(), 700);
  showMsg('やったー！ 石像を たおした！', 2.5);
}
let bazHint = 1;
function wakeBoss() {
  boss.state = 'wake'; boss.t = 0; sfx.rumble(); addShake(0.4);
  showMsg('石像の 目が 光った…！', 2);
  showHint('ひかる目は バズーカで ／ おちた こぶしは けんや おので たたけ！');
  setTimeout(() => showHint(''), 6000);
}
function startAttack() {
  const pick = boss.attack % 4;
  boss.attack++;
  const fast = boss.hp < boss.max / 2;
  if (pick === 0 || pick === 2) {
    // こぶし
    const f = boss.fists[(boss.attack >> 1) % 2];
    if (f.state !== 'rest') { boss.next = 0.5; return; }
    f.state = 'lift'; f.t = 0; f.from.copy(f.g.position);
    f.target.set(clamp(P.pos.x, -9, 9), 0, clamp(P.pos.z, -70, -55));
    boss.next = fast ? 2.2 : 3.0;
  } else if (pick === 1) {
    boss.state = 'beamCharge'; boss.t = 0; sfx.beamCharge(); boss.next = 99;
  } else {
    boss.state = 'stompCharge'; boss.t = 0; boss.next = 99;
  }
}
function updateBoss(dt, t) {
  if (!boss.g) return;
  const fast = boss.hp < boss.max / 2;
  boss.flash = Math.max(0, (boss.flash || 0) - dt);
  boss.eyeMat.color.setHex(boss.flash > 0 ? 0xffffff : 0xff5a1a);
  // こぶしは いつも動く
  for (const f of boss.fists) {
    f.glow.material.opacity = Math.max(0, f.glow.material.opacity - dt * 3);
    if (f.state === 'rest') { f.g.position.lerp(f.home.clone().add(V(0, Math.sin(t * 2 + f.side) * 0.3 + (boss.jumpY || 0), 0)), Math.min(1, dt * (boss.jumpY ? 12 : 3))); }
    else if (f.state === 'lift') {
      f.t += dt; const k = Math.min(1, f.t / 1.0);
      const above = f.target.clone().setY(7.5);
      f.g.position.lerpVectors(f.from, above, k * k * (3 - 2 * k));
      // ついてくる
      if (f.t < 0.7) { f.target.x = lerp(f.target.x, clamp(P.pos.x, -9, 9), dt * 3); f.target.z = lerp(f.target.z, clamp(P.pos.z, -70, -55), dt * 3); }
      f.marker.visible = true; f.marker.position.set(f.target.x, 0.05, f.target.z);
      f.marker.material.opacity = 0.08 + 0.22 * Math.min(1, f.t / 1.2); f.marker.scale.setScalar(1.4 - 0.4 * Math.min(1, f.t / 1.2));
      if (f.t > (fast ? 1.15 : 1.35)) { f.state = 'slam'; f.t = 0; f.from.copy(f.g.position); }
    } else if (f.state === 'slam') {
      f.t += dt; const k = Math.min(1, f.t / 0.16);
      f.g.position.lerpVectors(f.from, f.target.clone().setY(0.8), k * k);
      if (k >= 1) {
        f.state = 'stuck'; f.t = 0; f.marker.visible = false;
        sfx.slam(); addShake(0.45); burst(f.target.clone().setY(0.2), 'dust', 16, 6, 0.4, { up: 0.4 }); burst(f.target.clone().setY(0.3), 'stone', 8, 5, 0.25);
        if (P.state === 'normal' && Math.hypot(P.pos.x - f.target.x, P.pos.z - f.target.z) < 1.9 && P.pos.y < 1.6) flatten('ペッチャンコ！', 25);
        else if (P.state === 'normal' && Math.hypot(P.pos.x - f.target.x, P.pos.z - f.target.z) < 3.2 && P.onGround) { P.vel.y = 6; }
      }
    } else if (f.state === 'stuck') {
      f.t += dt;
      f.glow.material.opacity = Math.max(f.glow.material.opacity, 0.25 + Math.sin(t * 10) * 0.15);
      if (f.t > (fast ? 2.0 : 2.6)) { f.state = 'back'; f.t = 0; f.from.copy(f.g.position); }
    } else if (f.state === 'back') {
      f.t += dt; const k = Math.min(1, f.t / 0.9);
      f.g.position.lerpVectors(f.from, f.home, k * k * (3 - 2 * k)); f.g.position.y += Math.sin(k * Math.PI) * 2;
      if (k >= 1) f.state = 'rest';
    }
  }
  if (boss.state === 'sleep') { boss.eyeMat.color.setHex(0x221a10); return; }
  if (boss.state === 'dying') {
    boss.t += dt;
    boss.g.position.y = -boss.t * 1.6; boss.g.rotation.z = Math.sin(boss.t * 20) * 0.02;
    boss.eyeMat.color.setHex(0x221a10); boss.eyeLight.intensity = 0;
    for (const f of boss.fists) { f.g.position.y -= dt * 3; }
    if (Math.random() < dt * 12) burst(V(rand(-4, 4), rand(1, 8), BOSS_Z + rand(-2, 2)), 'stone', 3, 4, 0.35);
    if (Math.random() < dt * 8) burst(V(rand(-4, 4), 0.3, BOSS_Z + 2.5), 'dust', 3, 3, 0.5);
    addShake(0.15);
    if (boss.t > 3.2 && !boss.dead) { boss.dead = true; boss.g.visible = false; for (const f of boss.fists) f.g.visible = false; setBoss(null, null); stageClear('ぜんぶ クリア！'); }
    return;
  }
  // 頭は主人公を見る
  if (boss.state !== 'beam') boss.head.rotation.y = lerp(boss.head.rotation.y, clamp(P.pos.x * 0.05, -0.5, 0.5), dt * 3);
  boss.eyeLight.intensity = 6 + Math.sin(t * 5) * 2;
  if (boss.state === 'wake') {
    boss.t += dt; boss.g.position.x = Math.sin(t * 40) * 0.05 * (1 - boss.t / 2);
    if (boss.t > 2) { boss.state = 'idle'; boss.alive = true; boss.next = 1.5; setBoss('目が光る石像', boss.hp / boss.max); }
    return;
  }
  if (boss.state === 'idle') {
    boss.next -= dt;
    if (boss.next <= 0 && P.state === 'normal') startAttack();
  } else if (boss.state === 'beamCharge') {
    boss.t += dt;
    if (boss.t < dt * 1.5) { boss.beamZ = clamp(P.pos.z, -70, -53); boss.beamDir = Math.random() < 0.5 ? 1 : -1; }
    boss.eyeLight.intensity = 10 + boss.t * 25; boss.eyeMat.color.setHex(Math.floor(t * 16) % 2 ? 0xffffff : 0xff5a1a);
    if (boss.t > 1.2) {
      boss.state = 'beam'; boss.t = 0; sfx.beam();
      showMsg('ビームだ！', 1.0);
    }
  } else if (boss.state === 'beam') {
    // 目から でた ビームが 床を 左右に なぞる
    boss.t += dt; const dur = fast ? 1.5 : 1.9; const k = boss.t / dur;
    const x = boss.beamDir * lerp(-11, 11, k);
    const hit = V(x, 0.05, boss.beamZ);
    boss.head.rotation.y = clamp(-x * 0.04, -0.5, 0.5);
    boss.head.updateMatrixWorld(true);
    boss.eyes.forEach((e, i) => {
      const from = e.getWorldPosition(new THREE.Vector3());
      const to = hit.clone().add(V((i - 0.5) * 0.5, 0, 0));
      const d = to.clone().sub(from), L = d.length();
      const bm = boss.beams[i]; bm.visible = true;
      bm.position.copy(from).addScaledVector(d, 0.5);
      bm.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      bm.scale.set(1 + Math.sin(t * 50 + i) * 0.25, L, 1 + Math.sin(t * 50 + i) * 0.25);
    });
    boss.beamSpot.visible = true; boss.beamSpot.position.copy(hit); boss.beamSpot.scale.setScalar(1 + Math.sin(t * 40) * 0.2);
    if (Math.random() < 0.8) burst(hit.clone().setY(0.2), 'fire', 2, 3, 0.18, { life: 0.4, g: -2 });
    if (P.state === 'normal' && Math.abs(P.pos.x - x) < 0.9 && Math.abs(P.pos.z - boss.beamZ) < 1.3 && P.pos.y < 0.9) hurt(20, V(x, 0, P.pos.z));
    if (k >= 1) { boss.beam.visible = false; boss.beamLine.visible = false; boss.state = 'idle'; boss.next = fast ? 1.2 : 1.8; }
  } else if (boss.state === 'stompCharge') {
    // しゃがんで → その場で 大ジャンプ → ドスン！
    boss.t += dt; const T1 = 0.45, T2 = 1.05, T3 = 1.35;
    let y = 0;
    if (boss.t < T1) { y = -0.5 * Math.sin(boss.t / T1 * Math.PI / 2); boss.g.position.x = Math.sin(t * 30) * 0.06; }
    else if (boss.t < T2) { const k = (boss.t - T1) / (T2 - T1); y = 5 * (1 - (1 - k) * (1 - k)); if (boss.t - dt < T1) { sfx.whoosh(); showMsg('とんだ！ おちたら ジャンプで よけろ！', 1.2); } }
    else if (boss.t < T3) { const k = (boss.t - T2) / (T3 - T2); y = 5 * (1 - k * k); }
    boss.g.position.y = y; boss.jumpY = Math.max(0, y);
    if (boss.t >= T3) { boss.state = 'stomp'; boss.t = 0; boss.g.position.set(0, 0, BOSS_Z); boss.jumpY = 0; sfx.stomp(); addShake(0.6); burst(V(0, 0.5, BOSS_Z + 3), 'dust', 30, 9, 0.8, { up: 0.35, grow: 2.5, life: 1.2, g: -1 }); burst(V(0, 0.5, BOSS_Z + 3), 'stone', 10, 6, 0.3); boss.ringR = 3; boss.ring.visible = true; boss.ringHit = false; }
  } else if (boss.state === 'stomp') {
    boss.t += dt; boss.ringR += dt * (fast ? 11 : 9);
    boss.ring.position.set(0, 0.3, BOSS_Z); boss.ring.scale.set(boss.ringR, boss.ringR, 1 + boss.t);
    boss.ring.material.opacity = clamp(0.75 - boss.ringR / 40, 0.15, 0.6);
    for (let i = 0; i < 2; i++) { const a = Math.PI * rand(0.1, 0.9); burst(V(Math.cos(a) * boss.ringR, 0.4, BOSS_Z + Math.sin(a) * boss.ringR), 'dust', 1, 1.5, rand(0.5, 0.9), { up: 0.5, grow: 2.2, life: 0.9, g: -1 }); }
    const d = Math.hypot(P.pos.x, P.pos.z - BOSS_Z);
    if (!boss.ringHit && P.state === 'normal' && Math.abs(d - boss.ringR) < 0.6 && P.pos.y < 0.7) { boss.ringHit = true; hurt(18, V(0, 0, BOSS_Z)); }
    if (boss.ringR > 30) { boss.ring.visible = false; boss.state = 'idle'; boss.next = fast ? 1.0 : 1.6; }
  }
}

// ============ コース ============
const B1 = [-8.3, 8.3, -1.5, -20.5];   // 広間の中
const B2 = [-7.3, 7.3, -35.5, -50.5];  // 画廊の中
function buildMansion() {
  scene.background = new THREE.Color(0x120d1c);
  scene.fog = new THREE.Fog(0x120d1c, 18, 60);
  hemi.color.setHex(0x9a88c0); hemi.groundColor.setHex(0x20182a); hemi.intensity = 0.7;
  sun.color.setHex(0xa8b8ff); sun.intensity = 1.2; sunOffset.set(-8, 22, 10);
  P.killY = -6; P.fallKind = 'pit';

  // 広間
  platform(0, 0, -10.6, 18, 23.2, 1.2, floorWood);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 20), fitMat(carpetMat, 3.6, 20, 3.6)); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, -10); rug.receiveShadow = true; scene.add(rug);
  wallM(-9.6, -9, 1, -22); wallM(9, 9.6, 1, -22); wallM(-9, 9, 1, 1.6);
  // へやの さかいの かべは ひくく（カメラが 見えるように）
  wallM(-9, -2.6, -22, -22.6, 3.4); wallM(2.6, 9, -22, -22.6, 3.4);
  for (const z of [-5, -12, -18]) { windowOn(-8.95, 3.2, z, Math.PI / 2); windowOn(8.95, 3.2, z, -Math.PI / 2); }
  for (const [x, z] of [[-7.5, -3], [7.5, -3], [-7.5, -20], [7.5, -20]]) candelabra(x, z);
  // シャンデリア
  const ch = new THREE.Group(); ch.position.set(0, 5.5, -10); scene.add(ch);
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.08, 6, 24), MAT.gold); ringC.rotation.x = Math.PI / 2; ch.add(ringC);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 6), flameMat); f.position.set(Math.cos(a) * 1.4, 0.2, Math.sin(a) * 1.4); ch.add(f); }
  candles.push({ pos: V(0, 5.5, -10), flames: [] });
  for (const [x, z] of [[-6.5, -8], [6.5, -14], [-6.8, -15.5]]) addCrate(x, 0, z);
  addPickup('sword', 0, 0, -3.5);
  const gate1 = makeGate(-22.3, 2.5);
  addRoom(-6, [
    () => [new Skel(-4, -14, B1), new Skel(4, -15, B1), new Skel(0, -18, B1)],
    () => [new Skel(-5, -9, B1), new Skel(5, -9, B1), new Skel(0, -16, B1)],
  ], gate1, 'ガイコツだ！ たおせ！');

  // ろうか（よろいが ならぶ）
  platform(0, 0, -29, 5.6, 14, 1.2, floorWood);
  const rug2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 13), fitMat(carpetMat, 2.4, 13, 2.4)); rug2.rotation.x = -Math.PI / 2; rug2.position.set(0, 0.01, -28.5); scene.add(rug2);
  wallM(-3.4, -2.8, -22, -35); wallM(2.8, 3.4, -22, -35);
  addPickup('axe', 1.9, 0, -25.5); addPickup('axe', -3.2, 0, -37.5);
  addCheckpoint(0, 0, -23.5, { sideX: 1.8, radius: 1.8 });
  candelabra(-2.3, -27); candelabra(2.3, -31);
  livePainting(-2.75, 2.9, -29, Math.PI / 2, 200, 0.5); livePainting(2.75, 2.9, -25, -Math.PI / 2, 120, 0);
  // 画廊
  platform(0, 0, -43.5, 16, 17.5, 1.2, floorWood);
  wallM(-8.6, -8, -35, -51); wallM(8, 8.6, -35, -51);
  wallM(-8, -2.8, -35, -35.6, 3.4); wallM(2.8, 8, -35, -35.6, 3.4);
  wallM(-8, -2.6, -51, -51.6, 3.4); wallM(2.6, 8, -51, -51.6, 3.4);
  for (const z of [-39, -46]) { windowOn(-7.95, 3.2, z, Math.PI / 2); windowOn(7.95, 3.2, z, -Math.PI / 2); }
  livePainting(-7.9, 2.9, -42.5, Math.PI / 2, 300, 1.2); livePainting(7.9, 2.9, -42.5, -Math.PI / 2, 40, 2.0);
  for (const [x, z] of [[-6.8, -37], [6.8, -37], [-6.8, -49.5], [6.8, -49.5]]) candelabra(x, z);
  for (const [x, z] of [[-6, -43], [6, -44.5]]) addCrate(x, 0, z);
  // よろいの台座に立つ 騎士（ちかづくと うごく）
  const gate2 = makeGate(-51.3, 2.5);
  // かざってある よろい（へやに 入ると うごきだす）
  const k1 = new Knight(-4.5, -44.5, B2, { face: Math.PI, dormant: true, wakeZ: -37.5 });
  const k2 = new Knight(4.5, -44.5, B2, { face: Math.PI, dormant: true, wakeZ: -37.5 });
  for (const k of [k1, k2]) { const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.15, 16), statueStone); ped.position.set(k.pos.x, 0.07, k.pos.z); scene.add(ped); }
  addRoom(-37.5, [
    () => [k1, k2],
    () => [new Knight(0, -49, B2, { face: Math.PI }), new Skel(-5, -40, B2), new Skel(5, -40, B2), new Skel(0, -38, B2)],
  ], gate2, 'よろいの きしだ！');
  addCheckpoint(0, 0, -36.6, { sideX: 3.6, radius: 1.8 });

  // 中庭（ボス）
  platform(0, 0, -66.25, 26, 28.5, 1.2, courtStone);
  invisibleBorder();
  for (const [x, z, h] of [[-11, -55, 5], [11, -55, 3.5], [-11, -66, 2.4], [11, -66, 5.5], [-11, -78, 4], [11, -78, 3]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, h, 10), statueStone); p.position.set(x, h / 2, z); p.castShadow = true; scene.add(p);
    addSolid(p, 1.4, h, 1.4, { kind: 'wall' });
  }
  // 月と星
  const moon = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf4f1d0, fog: false })); moon.position.set(-30, 40, -120); scene.add(moon);
  const starG = new THREE.BufferGeometry(); const pts = [];
  for (let i = 0; i < 400; i++) { const a = rand(0, Math.PI * 2), e = rand(0.15, 1.2), r = 150; pts.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r - 60); }
  starG.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.Points(starG, new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, fog: false })));
  addPickup('bazooka', -6, 0, -57); addPickup('bazooka', 6, 0, -57);
  // 石像を てらす かがり火
  for (const s of [-1, 1]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.45, 0.6, 12), MAT.iron); bowl.position.set(s * 6.2, 1.6, -71.5); scene.add(bowl);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.3, 8), MAT.iron); leg.position.set(s * 6.2, 0.65, -71.5); scene.add(leg);
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.3, 8), new THREE.MeshBasicMaterial({ color: 0xff9a30 })); fire.position.set(s * 6.2, 2.5, -71.5); scene.add(fire);
    const fire2 = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 8), new THREE.MeshBasicMaterial({ color: 0xffe080 })); fire2.position.set(s * 6.2, 2.3, -71.5); scene.add(fire2);
    braziers.push(fire);
    const l = new THREE.PointLight(0xff9a40, 40, 22, 1.3); l.position.set(s * 6.2, 3.5, -70.5); scene.add(l);
  }
  addCheckpoint(0, 0, -53.5, { sideX: 3.2, radius: 2, onHit: () => { if (boss.state === 'sleep') wakeBoss(); } });
  buildBoss();
}
function invisibleBorder() {
  // 中庭のふち（ひくい石がき）
  const rim = (x0, x1, z0, z1) => wall(x0, x1, z0, z1, 0.9, -1.2, courtStone);
  rim(-13, -12.4, -52, -80); rim(12.4, 13, -52, -80); rim(-13, -2.6, -52, -52.6); rim(2.6, 13, -52, -52.6); rim(-13, 13, -80, -80.6);
}

// ============ まいフレーム ============
function update(dt, t, playing) {
  updateCandles(t);
  updateGates(dt);
  for (const e of enemies) e.update(dt, t);
  updatePaintings(dt, t);
  if (playing) updateRooms();
  updateBoss(playing ? dt : 0, t);
  // ボスの前では カメラを高く
  const inCourt = P.pos.z < -52;
  // ボス戦：バズーカを もっていなければ、いつでも ひろい直せる
  if (inCourt && boss.alive && boss.state !== 'sleep' && P.weapon !== 'bazooka') {
    for (const p of pickups) if (p.kind === 'bazooka' && !p.active) { p.active = true; p.g.visible = true; }
    bazHint -= dt; if (bazHint < 0) { bazHint = 6; showHint('バズーカを ひろって ひかる目を ねらえ！（かがり火の まえ）'); setTimeout(() => showHint(''), 3500); }
  }
  cam.height = inCourt ? 5.2 : 5.6; cam.dist = inCourt ? 11.5 : 8.6; cam.lookUp = inCourt ? 5.6 : 1.1; cam.look = inCourt ? 4 : 2.2;
}
function onRespawn() {
  // ボス戦のとちゅうなら、こぶしを もどす
  for (const f of boss.fists) { if (f.state !== 'rest') { f.state = 'back'; f.t = 0; f.from.copy(f.g.position); f.marker.visible = false; } }
  if (boss.state === 'beam' || boss.state === 'beamCharge') { boss.state = 'idle'; boss.beam.visible = false; boss.beamLine.visible = false; boss.next = 2; }
  if (boss.state === 'stomp' || boss.state === 'stompCharge') { boss.state = 'idle'; boss.ring.visible = false; boss.g.position.set(0, 0, BOSS_Z); boss.jumpY = 0; boss.next = 2; }
}

start({
  id: 'tatakai', name: 'たたかい', controls: 'action', next: null,
  how: 'ようかんの まものを たおして すすめ！<br>ぶきは ちかづいて「ひろう」ボタン。<br>はこを なげると まわりの てきを まとめて ふきとばせる！<br>よろいは たてで まもる。うしろから、なんども たたく、おので、たてを こわせ！',
  build() {
    buildMansion();
    for (const [x, z] of [[-7.5, -2.5], [7.5, -2.5], [-7.5, -19.5], [7.5, -19.5], [0, -11], [0, -26], [0, -32], [-7, -36.5], [7, -36.5], [-7, -50], [7, -50], [-10, -56], [10, -56], [-11, -66], [11, -66]]) addCoin(x, 0, z);
    P.pos.set(0, 0, -0.5); setCheckpoint(P.pos, 0); P.facing = 0;
    cam.yaw = cam.targetYaw = 0; cam.center = V(0, 0, 0); cam.follow = 0.6;
    setOnRespawn(onRespawn);
  },
  onStart() { showMsg('けんを ひろって すすめ！', 2); },
  update,
});

window.__tt = { boss, rooms, enemies, damageBoss, paintFoes, orbs };
