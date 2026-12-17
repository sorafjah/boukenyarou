// ステージ2 たんけん：くらい どうくつで おたからを さがせ
import {
  THREE, addCoin, occluders, camera, sfx, V, rand, clamp, lerp, scene, hemi, sun, sunOffset, P, cam, MAT, TEX, fitMat,
  addPickup, platform, wall, addSolid, removeSolid, refreshSolid, solids, burst, showMsg, showHint, addShake, hurt, flatten,
  addCrate, addCarry, resetCarry, placeCarry, carries, addCheckpoint, setCheckpoint, setOnRespawn, setLantern,
  addTarget, stageClear, start, state,
} from './engine.js';

const rockMat = new THREE.MeshStandardMaterial({ map: TEX.rock(), roughness: 1 });
const floorMat = new THREE.MeshStandardMaterial({ map: TEX.stone('#6b5f52', '#3e352c', ['#5f544a', '#776a5c', '#665a4d']), roughness: 1 });
const wallR = (x0, x1, z0, z1, top = 9, bottom = -12) => wall(x0, x1, z0, z1, top, bottom, rockMat);

// ============ たいまつ（明かりは近くの4本だけに付ける） ============
const torches = [];
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
const flameMat2 = new THREE.MeshBasicMaterial({ color: 0xfff0a0 });
function torch(x, y, z, side) {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.7, 6), MAT.wood); stick.rotation.z = side * 0.5; g.add(stick);
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 8), flameMat); f.position.set(-side * 0.17, 0.5, 0); g.add(f);
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), flameMat2); f2.position.set(-side * 0.17, 0.45, 0); g.add(f2);
  g.position.set(x, y, z); scene.add(g);
  torches.push({ pos: V(x - side * 0.2, y + 0.6, z), f, f2 });
}
const lights = [];
for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xff9a40, 16, 13, 1.5); scene.add(l); lights.push(l); }
function updateTorches(t) {
  const sorted = torches.slice().sort((a, b) => a.pos.distanceToSquared(P.pos) - b.pos.distanceToSquared(P.pos));
  for (let i = 0; i < lights.length; i++) {
    const tc = sorted[i]; if (!tc) { lights[i].intensity = 0; continue; }
    lights[i].position.copy(tc.pos);
    lights[i].intensity = 15 + Math.sin(t * 13 + i * 2) * 2 + Math.sin(t * 7.3 + i) * 1.5;
  }
  for (const tc of torches) { const s = 1 + Math.sin(t * 15 + tc.pos.z) * 0.15; tc.f.scale.set(s, 1 + Math.sin(t * 11 + tc.pos.x) * 0.2, s); }
}

// ============ くずれる足場 ============
const crumbles = [];
function crumble(x, top, z, w, d) {
  const s = platform(x, top, z, w, d, 1.0, floorMat);
  // ひび
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, d * 0.8), new THREE.MeshBasicMaterial({ color: 0x1a120c, transparent: true, opacity: 0.55, map: crackTex }));
  crack.rotation.x = -Math.PI / 2; crack.position.y = 0.51; s.mesh.add(crack);
  crumbles.push({ s, home: s.mesh.position.clone(), t: -1, down: 0 });
}
const crackTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 4;
  for (let i = 0; i < 6; i++) { g.beginPath(); let x = 64, y = 64; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rand(-25, 25); y += rand(-25, 25); g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
})();
function updateCrumbles(dt) {
  for (const c of crumbles) {
    if (c.down > 0) {
      c.down -= dt; c.s.mesh.position.y -= dt * 9;
      if (c.down <= 0) { c.s.mesh.position.copy(c.home); c.s.mesh.visible = true; c.s.disabled = false; refreshSolid(c.s); c.t = -1; burst(c.home.clone().add(V(0, 0.6, 0)), 'dust', 6, 2, 0.2); }
      continue;
    }
    const on = P.state === 'normal' && P.onGround && P.ground === c.s;
    if (on && c.t < 0) { c.t = 0.7; sfx.crumble(); }
    if (c.t >= 0) {
      c.t -= dt;
      c.s.mesh.position.x = c.home.x + Math.sin(c.t * 60) * 0.06;
      if (c.t <= 0) {
        c.s.disabled = true; c.down = 3.5; c.t = -1;
        burst(c.home.clone().add(V(0, 0.4, 0)), 'stone', 10, 4, 0.25); addShake(0.15);
      }
    }
  }
}

// ============ スイッチと とびら ============
let plate, gate, gateOpen = 0, gateSolid, pressed = false;
function buildGate() {
  // スイッチ
  plate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.6), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, emissive: 0x332200 }));
  plate.position.set(2.8, 0.06, -40.5); scene.add(plate);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 1.9), MAT.iron); rim.position.set(2.8, 0.03, -40.5); scene.add(rim);
  // とびら（鉄ごうし）
  gate = new THREE.Group();
  const barMat = MAT.iron;
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.2, 0.16), barMat); b.position.x = -1.9 + i * 0.76; b.castShadow = true; gate.add(b); }
  for (const y of [-1.5, 0, 1.5]) { const b = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.16), barMat); b.position.y = y; gate.add(b); }
  gate.position.set(0, 2.1, -46.3); scene.add(gate);
  gateSolid = addSolid(gate, 4.4, 4.2, 0.4, { kind: 'wall' });
  wallR(-5, -2.2, -46, -46.6); wallR(2.2, 5, -46, -46.6);
}
function updateGate(dt) {
  pressed = false;
  for (const c of carries) if (c.kind === 'crate' && c.state === 'idle' && Math.abs(c.m.position.x - plate.position.x) < 1.0 && Math.abs(c.m.position.z - plate.position.z) < 1.0 && c.m.position.y < 1) pressed = true;
  if (P.state === 'normal' && P.onGround && Math.abs(P.pos.x - plate.position.x) < 1.0 && Math.abs(P.pos.z - plate.position.z) < 1.0 && P.pos.y < 0.3) pressed = true;
  plate.position.y = pressed ? 0.02 : 0.06;
  plate.material.emissive.setHex(pressed ? 0x55ff55 : 0x332200);
  const was = gateOpen;
  gateOpen = clamp(gateOpen + (pressed ? dt * 0.9 : -dt * 0.35), 0, 1);
  if ((was === 0 && gateOpen > 0) || (was === 1 && gateOpen < 1)) sfx.gate();
  gate.visible = !(P.pos.z < -46.6 && camera.position.z > -46.6);
  gate.position.y = 2.1 - gateOpen * 4.4;
  gateSolid.disabled = gateOpen > 0.6;
  refreshSolid(gateSolid);
  if (gateOpen >= 1 && !state._gateMsg) { state._gateMsg = true; showMsg('とびらが ひらいた！', 1.4); showHint(''); }
}

// ============ トゲのワナ ============
const spikeRows = [];
function buildSpikes() {
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.7, metalness: 0.4 });
  const spikeGeo = new THREE.ConeGeometry(0.16, 0.9, 6);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.8, roughness: 0.3 });
  for (let k = 0; k < 7; k++) {
    const z = -48.8 - k * 2.3;
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, 1.6), baseMat); base.position.set(0, 0.03, z); base.receiveShadow = true; scene.add(base);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 1.5), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.set(0, 0.07, z); scene.add(glow);
    const sp = new THREE.InstancedMesh(spikeGeo, spikeMat, 18);
    const m4 = new THREE.Matrix4(); let n = 0;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { m4.makeTranslation(-1.85 + i * 0.74, 0, z - 0.5 + j * 0.5); sp.setMatrixAt(n++, m4); }
    sp.position.y = -0.5; scene.add(sp);
    spikeRows.push({ z, sp, glow, ph: k * 0.42, wasUp: false });
  }
}
function updateSpikes(dt, t) {
  for (const r of spikeRows) {
    const u = ((t + r.ph) % 3.0 + 3.0) % 3.0;
    // 0〜1.4 しずか、1.4〜2.0 よこく、2.0〜2.9 トゲ
    const warn = u > 1.4 && u < 2.0, up = u >= 2.0 && u < 2.9;
    r.sp.position.y = up ? Math.min(0.42, -0.5 + (u - 2.0) * 12) : warn ? -0.38 + Math.sin(t * 40) * 0.03 : -0.5;
    r.glow.material.opacity = warn ? 0.35 + Math.sin(t * 25) * 0.2 : up ? 0.25 : 0;
    if (up && !r.wasUp && Math.abs(P.pos.z - r.z) < 8) sfx.spike();
    r.wasUp = up;
    if (up && u - 2.0 > 0.05 && P.state === 'normal' && P.pos.y < 0.6 && Math.abs(P.pos.z - r.z) < 0.8 + P.r * 0.5 && Math.abs(P.pos.x) < 2.3) {
      if (hurt(15, V(P.pos.x, 0, r.z - 1), 8)) showMsg('イテッ！', 0.8);
    }
  }
}

// ============ コウモリ ============
// ============ ブロックの 大広間（ゆか全面が マス目。下・よこ・上から ブロックが とびだす） ============
const GC = 3, GCOLS = 4, GROWS = 11, GX0 = -4.5, GZ0 = 2.5, GH = 3;     // へやの はば12 ＝ 3×4マス
const rowZ = j => GZ0 + j * GC;
const colX = i => GX0 + i * GC;
const WARN = 1.0, STRIKE = 0.12, HOLD = 1.3, BACK = 0.5;
const pool = [];
const events = [];
let spawnT = 0.4;
function buildBlockRoom() {
  const unitMat = fitMat(rockMat, GC, GC), longMat = fitMat(rockMat, GC * 2, GC);
  const shMat = () => new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
  const mk = long => {
    const w = long ? GC * 2 : GC;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, GH, GC), long ? longMat : unitMat); m.visible = false; m.position.set(0, -100, 0); scene.add(m);
    const sol = addSolid(m, w, GH, GC, { kind: 'wall' }); sol.disabled = true;   // すけない
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(GC - 0.2, GC - 0.2), shMat()); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.05; sh.visible = false; scene.add(sh);
    pool.push({ m, sol, sh, long, used: false });
  };
  for (let i = 0; i < 8; i++) mk(false);
  for (let i = 0; i < 4; i++) mk(true);
}
const ease = k => k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k);
const evCells = e => e.cells;
function rowLoad(row) { let n = 0; for (const e of events) for (const c of e.cells) if (c[1] === row) n++; return n; }
function cellBusy(c, r) { return events.some(e => e.cells.some(q => q[0] === c && q[1] === r)); }
function spawnEvent() {
  const pj = Math.round((P.pos.z - GZ0) / GC);
  const lead = WARN + STRIKE;                                   // 出はじめる 1.1びょうご に いる ばしょ
  const fz = P.pos.z + P.vel.z * lead, fx = clamp(P.pos.x + P.vel.x * lead, -5.9, 5.9);
  const fj = Math.round((fz - GZ0) / GC);
  for (let tries = 0; tries < 14; tries++) {
    const row = clamp(Math.random() < 0.7 ? fj : pj + Math.floor(rand(-3, 2)), 0, GROWS - 1);
    const roll = Math.random(); const type = roll < 0.38 ? 'up' : roll < 0.7 ? 'drop' : 'side';
    let cells, side = 0, n = 1;
    if (type === 'side') {
      side = Math.random() < 0.65 ? (fx < 0 ? -1 : 1) : (Math.random() < 0.5 ? -1 : 1); n = Math.random() < 0.55 ? 2 : 1; cells = [];
      for (let k = 0; k < n; k++) cells.push([side < 0 ? k : GCOLS - 1 - k, row]);
    } else {
      let col = Math.floor(Math.random() * GCOLS);
      if (row === fj && Math.random() < 0.7) col = clamp(Math.floor((fx - (GX0 - GC / 2)) / GC), 0, GCOLS - 1);
      cells = [[col, row]];
    }
    if (cells.some(c => cellBusy(c[0], c[1]))) continue;
    if (rowLoad(row) + cells.length > 2) continue;
    const blk = pool.find(p => !p.used && p.long === (n === 2)); if (!blk) continue;
    blk.used = true; blk.m.visible = true;
    events.push({ type, cells, side, n, row, blk, t: 0, creaked: false, struck: false });
    return;
  }
}
function releaseEvent(e) { e.blk.used = false; e.blk.m.visible = false; e.blk.m.position.set(0, -100, 0); e.blk.sol.disabled = true; refreshSolid(e.blk.sol); e.blk.sh.visible = false; events.splice(events.indexOf(e), 1); }
let sideFly = 0;
function updateBlocks(dt, t) {
  // よこに ふっとんで → ペラペラ
  if (sideFly > 0) { sideFly -= dt; if (sideFly <= 0 || Math.abs(P.pos.x) > 5.3) { sideFly = 0; P.launch = 0; P.vel.set(0, 0, 0); flatten('ペッラペラ！', 22); } }
  const inRoom = P.pos.z > -1 && P.pos.z < 36 && P.state === 'normal';
  spawnT -= dt;
  if (spawnT <= 0 && inRoom) { spawnEvent(); spawnT = rand(0.55, 0.9); }
  for (const e of events.slice()) {
    e.t += dt; const u = e.t, b = e.blk, m = b.m, z = rowZ(e.row);
    const L = e.n * GC;
    let s = 0, wp = 0;
    if (u < WARN) wp = u / WARN;
    else if (u < WARN + STRIKE) { s = ease((u - WARN) / STRIKE); wp = 1; }
    else if (u < WARN + STRIKE + HOLD) { s = 1; }
    else if (u < WARN + STRIKE + HOLD + BACK) { s = 1 - ease((u - WARN - STRIKE - HOLD) / BACK); }
    else { releaseEvent(e); continue; }
    const back = u >= WARN + STRIKE + HOLD;
    const off = back ? 0 : wp * (1 - s);
    const jit = u < WARN ? Math.sin(t * 45) * 0.05 * (0.3 + wp) : 0;
    const cx = colX(e.cells[0][0]);
    if (e.type === 'up') m.position.set(cx + jit, -GH / 2 + s * GH + off * 0.15, z);
    else if (e.type === 'drop') m.position.set(cx + jit, 7.5 - s * 6 - off * 1.4, z);
    else m.position.set(e.side * (6 + L / 2 - s * L - off * 0.3), GH / 2, z + jit);
    // 音・ほこり
    if (u < WARN && !e.creaked) { e.creaked = true; sfx.creak(); }
    if (u < WARN && Math.random() < dt * 7) {
      if (e.type === 'up') burst(V(cx + rand(-1.3, 1.3), 0.1, z + rand(-1.3, 1.3)), 'dust', 1, 1, 0.2, { up: 0.6, life: 0.6 });
      else if (e.type === 'drop') burst(V(cx + rand(-1.3, 1.3), 4.3, z + rand(-1.3, 1.3)), 'dust', 1, 1, 0.2, { up: -0.5, life: 0.8 });
      else burst(V(e.side * 5.8, rand(0.3, 2.6), z + rand(-1.3, 1.3)), 'dust', 1, 1, 0.2, { up: 0.3, life: 0.6 });
    }
    if (u >= WARN && !e.struck) {
      e.struck = true;
      if (e.type === 'drop') { sfx.thud(); addShake(0.14); } else { sfx.boing(); addShake(0.08); }
      burst(V(e.type === 'side' ? e.side * (6 - L) : cx, 0.15, z), 'dust', 8, 3, 0.25, { up: 0.5 });
    }
    // うえから くる ときは ゆかに うすい かげ
    if (e.type === 'drop') { b.sh.visible = true; b.sh.position.set(cx, 0.05, z); b.sh.material.opacity = back ? 0.35 * s : u < WARN ? 0.12 + 0.25 * wp : 0.4; }
    // 当たり
    const striking = u >= WARN && u < WARN + STRIKE + 0.12;
    if (striking && P.state === 'normal') {
      const hx = L / 2 + P.r * 0.4, hz = GC / 2 + P.r * 0.4;
      const bx = e.type === 'side' ? e.side * (6 - L / 2) : cx;
      if (Math.abs(P.pos.x - bx) < hx && Math.abs(P.pos.z - z) < hz) {
        const bottom = m.position.y - GH / 2;
        if (e.type === 'drop') { if (P.inv <= 0 && P.pos.y < bottom + 2.0) flatten('ペッチャンコ！', 22); }
        else if (e.type === 'side') { if (P.inv <= 0 && P.pos.y < GH - 0.2 && !(sideFly > 0)) { sideFly = 0.32; P.launch = 0.6; P.launchSide = true; P.vel.set(-e.side * 17, 4, 0); sfx.thud(); addShake(0.2); showMsg('ドーン！', 0.6); } }
        else if (P.pos.y < m.position.y + GH / 2 - 0.2) {
          const from = V(cx + (Math.abs(P.pos.x - cx) < 0.4 ? 0 : -Math.sign(P.pos.x - cx) * 0.01), 0, z - 0.01);
          if (Math.abs(P.pos.x - cx) < 0.4) from.set(cx, 0, z - 2);
          if (hurt(18, from, 13)) { P.vel.x *= 0.12; P.vel.z *= 0.12; P.vel.y = 23; P.launch = 1; P.launchSide = false; showMsg('ふっとべ〜！', 1.1); sfx.boing(); }
        }
      }
    }
    // かたさ（落ちて くる ブロックの 下に いる あいだは かたくしない）
    const under = e.type !== 'up' && Math.abs(P.pos.x - (e.type === 'side' ? e.side * (6 - L / 2) : cx)) < L / 2 + 0.3 && Math.abs(P.pos.z - z) < GC / 2 + 0.3 && P.state !== 'normal';
    b.sol.disabled = s < 0.6 || under; refreshSolid(b.sol);
  }
}

const bats = [];
function addBat(x, y, z) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2030, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), bodyMat); g.add(body);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); e.position.set(s * 0.1, 0.08, -0.26); g.add(e);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), bodyMat); ear.position.set(s * 0.14, 0.3, 0); g.add(ear);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.x = s * 0.2; g.add(piv);
    const w = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(s * 0.9, 0.1, 0.1), V(s * 0.5, -0.2, 0.3), V(0, 0, 0), V(s * 0.5, -0.2, 0.3), V(0, -0.05, 0.25)]), new THREE.MeshStandardMaterial({ color: 0x3a2a40, side: THREE.DoubleSide }));
    piv.add(w); wings.push(piv);
  }
  g.position.set(x, y, z); scene.add(g);
  const b = { g, wings, home: V(x, y, z), state: 'hang', t: rand(0, 1), from: V(), to: V(), alive: true, cd: rand(0.5, 1.5) };
  b.target = addTarget({
    active: () => b.alive, center: () => b.g.position.clone(), radius: 0.5, tall: 2.2, aim: true,
    hit: () => { if (!b.alive) return false; b.alive = false; b.state = 'dead'; b.vy = 0; sfx.hit(); burst(b.g.position, 'spark', 8, 3, 0.08, { life: 0.3, g: 0 }); return true; },
  });
  bats.push(b);
}
function updateBats(dt, t) {
  for (const b of bats) {
    if (b.state === 'dead') { b.vy -= 20 * dt; b.g.position.y += b.vy * dt; b.g.rotation.z += dt * 10; if (b.g.position.y < -3) { scene.remove(b.g); b.state = 'gone'; } continue; }
    if (b.state === 'gone') continue;
    const flap = b.state === 'hang' ? 0.2 + Math.sin(t * 3) * 0.1 : Math.sin(t * 22) * 0.9;
    b.wings[0].rotation.z = flap; b.wings[1].rotation.z = -flap;
    const d = b.g.position.distanceTo(P.pos);
    b.cd -= dt;
    if (b.state === 'hang' || b.state === 'hover') {
      // ふわふわ
      b.g.position.lerp(b.home.clone().add(V(Math.sin(t * 1.3 + b.home.x) * 0.8, Math.sin(t * 2 + b.home.z) * 0.3, 0)), Math.min(1, dt * 2));
      if (P.state === 'normal' && d < 9) { b.state = 'hover'; }
      if (b.state === 'hover' && b.cd <= 0 && P.state === 'normal' && d < 9) {
        b.state = 'warn'; b.t = 0.6; sfx.bat();
      }
    } else if (b.state === 'warn') {
      b.t -= dt; b.g.position.y += Math.sin(t * 40) * 0.02;
      if (b.t <= 0) { b.state = 'swoop'; b.t = 0; b.from.copy(b.g.position); b.to.copy(P.pos).add(V(0, 1.3, 0)); }
    } else if (b.state === 'swoop') {
      b.t += dt / 0.7;
      const k = Math.min(1, b.t);
      b.g.position.lerpVectors(b.from, b.to, k);
      b.g.lookAt(b.to);
      if (P.state === 'normal' && b.g.position.distanceTo(P.pos.clone().add(V(0, 1.2, 0))) < 0.9) { hurt(12, b.g.position); b.state = 'back'; b.t = 0; b.from.copy(b.g.position); }
      if (k >= 1) { b.state = 'back'; b.t = 0; b.from.copy(b.g.position); }
    } else if (b.state === 'back') {
      b.t += dt / 1.0; const k = Math.min(1, b.t);
      b.g.position.lerpVectors(b.from, b.home, k); b.g.position.y += Math.sin(k * Math.PI) * 1.2;
      b.g.rotation.set(0, 0, 0);
      if (k >= 1) { b.state = 'hover'; b.cd = rand(1.2, 2.2); }
    }
  }
}

// ============ 階段と 転がる大玉 ============
const STEP_START = -73, STEP_H = 0.3, STEPS = 38;
const stairY = z => clamp((STEP_START - z) * STEP_H, 0, STEPS * STEP_H);
const BALL_R = 2.85;
const stoneTex = TEX.stone('#8d8378', '#5e564d'); stoneTex.repeat.set(3, 2);
const ballMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 });
function makeBall(r) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), ballMat); m.castShadow = true; m.visible = false; scene.add(m); return m; }
const ball = { m: null, active: false, z: 0, v: 0, timer: 2.5, warned: false };
function buildStairs() {
  const alcoves = [{ i: 4, side: 1 }, { i: 10, side: -1 }, { i: 16, side: 1 }, { i: 22, side: -1 }, { i: 28, side: 1 }, { i: 34, side: -1 }];
  for (let i = 0; i < STEPS; i++) {
    const top = (i + 1) * STEP_H, z = STEP_START - i - 0.5;
    const al = alcoves.find(a => i === a.i || i === a.i + 1);
    let x0 = -3, x1 = 3;
    if (al) { if (al.side > 0) x1 = 5; else x0 = -5; }
    platform((x0 + x1) / 2, top, z, x1 - x0, 1, top + 12, floorMat, { noFit: true });
  }
  for (const side of [-1, 1]) {
    const mine = alcoves.filter(a => a.side === side).sort((a, b) => a.i - b.i);
    const segs = []; let cur = STEP_START;
    for (const a of mine) { const zA = STEP_START - a.i; segs.push([cur, zA]); cur = zA - 2; }
    segs.push([cur, STEP_START - STEPS]);
    for (const [za, zb] of segs) wallR(side * 3, side * 3.6, za, zb, 12);
    for (const a of mine) {
      const zA = STEP_START - a.i, fy = (a.i + 1) * STEP_H;
      wallR(side * 5, side * 5.6, zA, zA - 2, 12);
      wallR(side * 3.6, side * 5, zA + 0.5, zA, 12); wallR(side * 3.6, side * 5, zA - 2, zA - 2.5, 12);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 1.8), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.4 }));
      glow.position.set(side * 4.2, fy + 0.03, zA - 1); scene.add(glow);
      torch(side * 4.9, fy + 2.2, zA - 1, side);
    }
  }
  ball.m = makeBall(BALL_R);
}
function updateBall(dt) {
  const inStairs = P.pos.z < STEP_START - 0.5 && P.pos.z > STEP_START - STEPS + 0.3 && P.state !== 'dead';
  if (!ball.active) {
    if (!inStairs) { ball.timer = Math.max(ball.timer, 1.8); ball.warned = false; return; }
    ball.timer -= dt;
    if (ball.timer < 2.4 && !ball.warned) { ball.warned = true; sfx.rumble(); addShake(0.25); }
    if (ball.timer <= 0) { ball.active = true; ball.z = Math.max(STEP_START - STEPS + 1, P.pos.z - 15); ball.v = 0; ball.dropY = 14; ball.dropV = 0; ball.bounced = 0; ball.m.visible = true; ball.warned = false; }
    return;
  }
  // まず 上から ドスンと おちてくる → はねて → ころがりだす
  if (ball.dropY > 0 || ball.dropV !== 0) {
    ball.dropV -= 30 * dt; ball.dropY += ball.dropV * dt;
    if (ball.dropY <= 0) {
      ball.dropY = 0;
      if (ball.bounced === 0) { sfx.slam(); addShake(0.5); burst(V(0, stairY(ball.z) + 0.2, ball.z), 'dust', 18, 6, 0.45, { up: 0.4 }); burst(V(0, stairY(ball.z) + 0.3, ball.z), 'stone', 8, 5, 0.25); }
      if (ball.bounced < 1) { ball.dropV = 6; ball.bounced++; } else { ball.dropV = 0; ball.v = 1; }
    }
    ball.m.position.set(0, stairY(ball.z) + BALL_R + ball.dropY, ball.z);
    if (P.state === 'normal' && Math.abs(P.pos.x) < BALL_R && Math.abs(P.pos.z - ball.z) < BALL_R * 0.8 && ball.dropY < 2) flatten('ペッチャンコ！');
    return;
  }
  ball.v = Math.min(9, ball.v + 8 * dt);
  ball.z += ball.v * dt;
  const y = stairY(ball.z) + BALL_R;
  ball.m.position.set(0, y, ball.z);
  ball.m.rotation.x += ball.v * dt / BALL_R;
  if (Math.random() < 0.3) burst(V(rand(-2, 2), y - BALL_R + 0.1, ball.z - 1), 'dust', 1, 2, 0.3, { up: 0.4 });
  if (P.state === 'normal' && Math.abs(P.pos.x) < BALL_R - 0.05 && Math.abs(P.pos.z - ball.z) < BALL_R * 0.8 && P.pos.y < y + BALL_R - 0.5) flatten('ペッチャンコ！');
  if (ball.z > STEP_START + 1.5) {
    burst(V(0, 1.5, ball.z), 'stone', 16, 6, 0.4); burst(V(0, 1.5, ball.z), 'dust', 10, 5, 0.4);
    sfx.crate(); addShake(0.25);
    ball.active = false; ball.m.visible = false; ball.timer = 5.0;
  }
}

// ============ おたからの部屋と おいかけっこ ============
const ROOM_Y = STEPS * STEP_H;   // 6
let gapSlab, idol, door, doorSolid, chase = { on: false, done: false, z: 0, v: 0, y: 0, drop: 0 }, bigBall;
const GAP = [-143, -145];
const EXIT_Z = -168;
function buildTreasure() {
  // 部屋
  platform(0, ROOM_Y, -118, 12, 14, ROOM_Y + 12, floorMat);
  wallR(-6.6, -6, -111, -125, 16); wallR(6, 6.6, -111, -125, 16);
  wallR(-6, -3, -111, -111.6, 16); wallR(3, 6, -111, -111.6, 16);
  // 天井の光
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 10, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
  shaft.position.set(0, ROOM_Y + 5, -119); scene.add(shaft);
  const spot = new THREE.PointLight(0xfff0c0, 22, 10, 1.4); spot.position.set(0, ROOM_Y + 4, -119); scene.add(spot);
  // 台
  const ped = platform(0, ROOM_Y + 1.0, -119, 1.3, 1.3, 1.0, MAT.stone, { cast: true });
  // おたから（金の像）
  const g = new THREE.Group();
  const gold = MAT.gold;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.5, 10), gold); body.position.y = 0.25; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), gold); head.position.y = 0.66; g.add(head);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); e.position.set(s * 0.07, 0.7, -0.17); g.add(e); }
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 6), gold); crown.position.y = 0.9; g.add(crown);
  g.position.set(0, ROOM_Y + 1.0 + 0.05, -119); g.traverse(o => { o.castShadow = true; });
  idol = addCarry(g, { kind: 'idol', size: 0.9, onPick: startChase });
  idol.onDrop = () => true;   // おたからは はなさない
  // 奥のとびら
  door = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5, 0.6), fitMat(MAT.stone, 4.2, 5));
  door.position.set(0, ROOM_Y + 2.5, -125.2); door.castShadow = true; scene.add(door);
  doorSolid = addSolid(door, 4.2, 5, 0.6, { kind: 'wall' });
  wallR(-6, -2.1, -125, -125.6, 16); wallR(2.1, 6, -125, -125.6, 16);
  wall(-2.1, 2.1, -125, -125.6, 16, ROOM_Y + 5, rockMat);
  // にげ道（右がわは がけ。カメラは横から）
  platform(0, ROOM_Y, (-125 + GAP[0]) / 2, 4, Math.abs(GAP[0] + 125), 3, floorMat);
  platform(0, ROOM_Y, (GAP[1] + EXIT_Z - 4) / 2, 4, Math.abs(GAP[1] - EXIT_Z + 4), 3, floorMat);
  // あなの上の はし：大玉が とおると くずれて、大玉だけが おちる
  gapSlab = platform(0, ROOM_Y, (GAP[0] + GAP[1]) / 2, 4, Math.abs(GAP[0] - GAP[1]), 3, floorMat);
  wallR(-2.6, -2, -125, EXIT_Z - 4, 18, -12);
  // ころがった岩（とびこえる）
  for (const z of [-133.5, -154]) { const r = platform(0, ROOM_Y + 0.75, z, 4, 0.9, 0.75, rockMat, { cast: true }); }
  // 出口の光
  const exitLight = new THREE.Mesh(new THREE.PlaneGeometry(4, 6), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }));
  exitLight.position.set(0, ROOM_Y + 3, EXIT_Z - 3.9); scene.add(exitLight);
  const ex = new THREE.PointLight(0xfff0c0, 25, 16, 1.2); ex.position.set(1, ROOM_Y + 3, EXIT_Z - 2); scene.add(ex);
  for (let z = -128; z > EXIT_Z; z -= 9) torch(-1.95, ROOM_Y + 2.3, z, -1);
  bigBall = makeBall(1.9);
}
function startChase() {
  if (chase.on || chase.done) return;
  sfx.idol(); showMsg('おたから ゲット！', 1.2);
  setTimeout(() => {
    if (!P.held) return;
    if (gapSlab) { gapSlab.disabled = false; refreshSolid(gapSlab); gapSlab.mesh.visible = true; }
    chase.on = true; chase.z = -112.5; chase.v = 0; chase.y = ROOM_Y + 12; chase.drop = 0;
    bigBall.visible = true; bigBall.position.set(0, chase.y, chase.z);
    sfx.rumble(); sfx.gate(); addShake(0.5); showMsg('ゴゴゴ…！ にげろ！', 2);
  }, 900);
}
function updateChase(dt) {
  // とびら
  const open = chase.on || chase.done;
  door.position.y = lerp(door.position.y, open ? ROOM_Y - 2.6 : ROOM_Y + 2.5, Math.min(1, dt * 2));
  doorSolid.disabled = door.position.y < ROOM_Y + 0.5; refreshSolid(doorSolid);
  if (!chase.on) return;
  if (chase.y > ROOM_Y + 1.9) { chase.y = Math.max(ROOM_Y + 1.9, chase.y - dt * 22); if (chase.y <= ROOM_Y + 1.9) { addShake(0.5); sfx.slam(); burst(V(0, ROOM_Y + 0.2, chase.z), 'dust', 14, 5, 0.4); } }
  else {
    chase.v = Math.min(5.9, chase.v + 3.5 * dt);
    chase.z -= chase.v * dt;
    if (chase.z < GAP[0] + 0.4 && gapSlab && !gapSlab.disabled) { gapSlab.disabled = true; refreshSolid(gapSlab); gapSlab.mesh && (gapSlab.mesh.visible = false); burst(V(0, ROOM_Y, (GAP[0] + GAP[1]) / 2), 'stone', 16, 6, 0.4); sfx.crumble && sfx.crumble(); }
    if (chase.drop > 0 || (chase.z < GAP[0] + 1 && chase.z > GAP[1] - 1)) { chase.drop += dt; }
  }
  const y = chase.y - chase.drop * chase.drop * 20;
  bigBall.position.set(0, y, chase.z);
  bigBall.rotation.x -= chase.v * dt / 1.9;
  if (Math.random() < 0.3 && chase.drop === 0) burst(V(rand(-1.5, 1.5), ROOM_Y + 0.1, chase.z + 1.5), 'dust', 1, 2, 0.3, { up: 0.4 });
  if (P.state === 'normal' && Math.abs(P.pos.x) < 1.9 && Math.abs(P.pos.z - chase.z) < 1.6 && P.pos.y < y + 1.5 && P.pos.y > y - 3) flatten('ペッチャンコ！', 20);
  if (y < -8) { chase.on = false; chase.done = true; bigBall.visible = false; showMsg('たすかった〜！', 1.6); }
}

// ============ コース ============
function buildCave() {
  scene.background = new THREE.Color(0x0b0806);
  scene.fog = new THREE.Fog(0x0b0806, 10, 42);
  hemi.color.setHex(0x8a7a6a); hemi.groundColor.setHex(0x1a120c); hemi.intensity = 0.45;
  sun.intensity = 0.35; sun.color.setHex(0xa0b0ff); sunOffset.set(6, 20, 8);
  setLantern(14);
  P.killY = -6; P.fallKind = 'pit';
  // 下のやみ
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ color: 0x050302 }));
  abyss.rotation.x = -Math.PI / 2; abyss.position.y = -9; scene.add(abyss);

  // A：入口
  platform(0, 0, 15, 12, 50, 12, rockMat);
  wallR(-6.6, -6, 40, 1); wallR(6, 6.6, 40, 1);           // ひろい へや
  wallR(-6.6, -5, 1, 0.4); wallR(5, 6.6, 1, 0.4);           // へやの でぐち
  wallR(-5.6, -5, 1, -10); wallR(5, 5.6, 1, -10);
  wallR(-6.6, 6.6, 40.6, 40);
  torch(-5.9, 2.6, 34, -1); torch(5.9, 2.6, 28, 1); torch(-5.9, 2.6, 22, -1); torch(5.9, 2.6, 17, 1); torch(-5.9, 2.6, 9.5, -1); torch(5.9, 2.6, 5.5, 1);
  torch(-4.9, 2.3, -2, -1); torch(4.9, 2.3, -8, 1);
  buildBlockRoom();
  addCheckpoint(0, 0, -1.5, { sideX: 3.5, onHit: () => showMsg('ブロックの へやを ぬけた！', 1.4) });
  // B：がけ
  wallR(-5.6, -5, -10, -31); wallR(5, 5.6, -10, -31);
  // ジグザグの つり橋（まっすぐ すすむと おちる）
  const plankM = new THREE.MeshStandardMaterial({ map: TEX.wood(), color: 0xb98a55, roughness: 0.9 });
  const BR = [
    [0, -10.6, 4.4, 1.2],
    [-1.3, -12.6, 1.8, 5.2], [0, -14.3, 4.4, 1.8],
    [1.3, -17.6, 1.8, 6.6], [0, -20.0, 4.4, 1.8],
    [-1.3, -23.2, 1.8, 6.4], [0, -25.6, 4.4, 1.8],
    [1.3, -28.3, 1.8, 5.6],
  ];
  for (const [x, z, w, d] of BR) {
    platform(x, 0, z, w, d, 0.4, floorMat);
    const along = d > w;
    const n = Math.max(1, Math.round((along ? d : w) / 0.6));
    for (let i = 0; i < n; i++) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(along ? w - 0.08 : 0.5, 0.08, along ? 0.5 : d - 0.08), plankM);
      const u = (i + 0.5) / n - 0.5;
      pl.position.set(along ? x : x + u * w, 0.04, along ? z + u * d : z); pl.receiveShadow = true; scene.add(pl);
    }
  }
  torch(-4.9, 3, -14, -1); torch(4.9, 3, -22, 1); torch(-4.9, 3, -28, -1);
  // C：スイッチの部屋
  platform(0, 0, -38.5, 10, 15, 12, floorMat);
  wallR(-5.6, -5, -31, -46); wallR(5, 5.6, -31, -46);
  addCheckpoint(0, 0, -33, { sideX: -3, onHit: () => showHint('はこを スイッチに のせよう（つかむ → もういちど つかむで おく）') });
  for (const [x, z] of [[-3, -36], [-3.2, -39.5]]) { const c = addCrate(x, 0, z, { breakable: false }); c.onDrop = () => placeCarry(c); }
  torch(-4.9, 2.6, -37, -1); torch(4.9, 2.6, -42, 1);
  buildGate();
  // D：トゲのろうか
  platform(0, 0, -55.5, 4.4, 19, 12, floorMat);
  wallR(-2.8, -2.2, -46.6, -65); wallR(2.2, 2.8, -46.6, -65);
  addCheckpoint(0, 0, -47.3, { sideX: 1.6, radius: 1.8, onHit: () => { showHint(''); showMsg('トゲに ちゅうい！ あかく ひかったら にげろ', 2.2); } });
  buildSpikes();
  torch(-2.15, 2.4, -52, -1); torch(2.15, 2.4, -58, 1); torch(-2.15, 2.4, -63, -1);
  // E：コウモリの広間
  platform(0, 0, -69, 10, 8, 12, floorMat);
  wallR(-5.6, -5, -65, -73); wallR(5, 5.6, -65, -73);
  wallR(-5, -2.2, -65, -65.6); wallR(2.2, 5, -65, -65.6);
  wallR(-5, -3, -73, -73.6); wallR(3, 5, -73, -73.6);
  addCheckpoint(0, 0, -66.4, { sideX: 3.2, onHit: () => showMsg('コウモリだ！ けんを ひろって たおせ', 2) });
  addPickup('sword', -2.6, 0, -67.2);
  addBat(-2.5, 4.5, -69); addBat(2.5, 4.8, -70.5); addBat(0, 5.0, -71.5); addBat(-1.5, 4.6, -72.5);
  torch(-4.9, 2.6, -69, -1); torch(4.9, 2.6, -71, 1);
  buildStairs();
  // F：おたからの部屋
  addCheckpoint(0, ROOM_Y, -112.6, { sideX: 3.5, onHit: () => showMsg('おたからだ！ つかんで もちかえれ', 2) });
  torch(-5.9, ROOM_Y + 2.5, -115, -1); torch(5.9, ROOM_Y + 2.5, -115, 1); torch(-5.9, ROOM_Y + 2.5, -122, -1); torch(5.9, ROOM_Y + 2.5, -122, 1);
  buildTreasure();
  addCheckpoint(0, ROOM_Y, -149, { flag: false, heal: 15, radius: 2, facing: 0 });
}

// ============ まいフレーム ============
let cleared = false;
const CENTER = V(0, 0, 0);
function update(dt, t, playing) {
  updateTorches(t);
  updateCrumbles(dt);
  updateGate(dt);
  updateSpikes(dt, t);
  updateBlocks(dt, t);
  updateBats(dt, t);
  updateBall(playing ? dt : 0);
  updateChase(playing ? dt : 0);
  // おたからは 光る
  if (idol.state === 'idle') idol.m.rotation.y = t * 1.2;
  // にげ道では 横からのカメラ（右へ走る）
  const side = P.pos.z < -125.3 && P.pos.y > ROOM_Y - 3;
  if (side) {
    cam.targetYaw = Math.PI / 2; cam.dist = 9.5; cam.height = 3.0; cam.look = 0; cam.lookUp = 1.4; cam.center = null;
    cam.moveFn = mv => ({ x: 0, z: -clamp(mv.x - mv.y, -1, 1) });
  } else {
    cam.targetYaw = 0; cam.dist = 8.6; cam.height = 5.6; cam.look = 2.2; cam.lookUp = 1.1; cam.center = CENTER; cam.moveFn = null;
  }
  if (!playing || cleared) return;
  if (P.state === 'normal' && P.pos.z < EXIT_Z + 2 && P.pos.y > ROOM_Y - 0.5) {
    if (P.held === idol) { cleared = true; stageClear('たんけん クリア！'); }
    else if (!state._noIdol) { state._noIdol = true; showMsg('おたからを わすれてるよ！', 2); setTimeout(() => { state._noIdol = false; }, 2500); }
  }
}
function onRespawn() {
  // おいかけっこの とちゅうなら やりなおし
  if (chase.on) {
    chase.on = false; bigBall.visible = false;
    if (gapSlab) { gapSlab.disabled = false; refreshSolid(gapSlab); gapSlab.mesh.visible = true; }
    resetCarry(idol); idol.m.position.copy(idol.home);
  }
  if (chase.done) {
    // にげきったあとは おたからを もったまま
    idol.state = 'held'; idol.m.visible = true; P.held = idol;
  }
  if (!chase.done && P.held !== idol && idol.state !== 'idle') { resetCarry(idol); }
}

start({
  id: 'tanken', name: 'たんけん', controls: 'action', next: 'tatakai.html',
  how: 'くらい どうくつの おくの おたからを もちかえれ！<br>くずれる あしば・トゲ・コウモリ・大玉に ちゅうい。<br>はこは「つかむ」で もって、もういちど「つかむ」で おく。',
  build() {
    buildCave();
    // コイン
    for (const [x, z] of [[0, -10.6], [-1.3, -13.5], [1.3, -18.5], [-1.3, -23], [1.3, -28.5]]) addCoin(x, 0, z);
    for (const [x, z] of [[-3.5, -36], [3.5, -42], [0, -44]]) addCoin(x, 0, z);
    for (const [x, z] of [[-1.47, -53.4], [1.47, -58], [0, -62.6]]) addCoin(x, 0, z);
    for (const [x, z] of [[-3, -69], [3, -71]]) addCoin(x, 0, z);
    for (const a of [4, 10, 16, 22, 28, 34]) { const side = [4, 16, 28].includes(a) ? 1 : -1; addCoin(side * 4.2, (a + 1) * 0.3, STEP_START - a - 1); }
    for (const [x, z] of [[-3, -115], [3, -115]]) addCoin(x, ROOM_Y, z);
    P.pos.set(0, 0, 38); setCheckpoint(P.pos, 0); P.facing = 0;
    cam.yaw = cam.targetYaw = 0; cam.center = CENTER; cam.follow = 0.55;
    setOnRespawn(onRespawn);
  },
  onStart() { showMsg('ブロックに 気をつけて おくへ すすめ！', 2.2); },
  update,
});

window.__tk = { events, pool, chase, idol, get gateOpen() { return gateOpen; }, ball, bats };
