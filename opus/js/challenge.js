// ステージ1 チャレンジ：タップ・スワイプで アスレチック
import {
  THREE, addCoin, moveVector, sfx, V, rand, clamp, lerp, scene, hemi, sun, sunOffset, input, P, robot, cam, MAT, TEX, fitMat, canvasTex,
  water, burst, showMsg, showHint, addShake, fall, flatten, setCheckpoint, setOnRespawn, stageClear, start, state,
} from './engine.js';

const WATER_Y = -1.2;
let clock = 0;

// ============ 見た目 ============
function buildWorld() {
  scene.background = new THREE.Color(0x8fd3ff);
  scene.fog = new THREE.Fog(0x8fd3ff, 70, 170);
  hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x5a7a8a); hemi.intensity = 1.15;
  sun.intensity = 2.0; sunOffset.set(10, 22, 4);
  water(0x9fe0ff, WATER_Y, 500);
  P.killY = WATER_Y; P.fallKind = 'water';

  // 遠くの山と雲
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x5f9c55, roughness: 1, flatShading: true });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, r = rand(120, 170);
    const h = rand(14, 34);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rand(18, 30), h, 7), hillMat);
    m.position.set(Math.cos(a) * r, WATER_Y + h / 2 - 2, -50 + Math.sin(a) * r); scene.add(m);
  }
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rand(3, 5), 10, 8), cloudMat); s.position.set(k * 4 - 6, rand(-1, 1), rand(-1, 1)); g.add(s); }
    g.position.set(rand(-90, 90), rand(35, 50), rand(-150, 20)); scene.add(g);
  }
}

// 観客席（ゆれる応援）
let crowd = null, crowdBase = [], cheerT = 0;
function buildCrowd() {
  const standMat = new THREE.MeshStandardMaterial({ color: 0x5b6b8a, roughness: 0.8 });
  const geo = new THREE.BoxGeometry(0.6, 0.9, 0.5);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  const N = 360; crowd = new THREE.InstancedMesh(geo, mat, N);
  const colors = [0xff4d4d, 0xffd23f, 0x3fb7ff, 0x5ee06a, 0xff7ae0, 0xffffff, 0xff9a3f];
  let n = 0; const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(3, 1 + row * 1.2, 112), standMat);
      step.position.set(side * (15 + row * 3), WATER_Y + (1 + row * 1.2) / 2, -48); step.receiveShadow = true; scene.add(step);
      for (let k = 0; k < 45 && n < N; k++) {
        const p = V(side * (15 + row * 3) + rand(-0.8, 0.8), WATER_Y + 1 + row * 1.2 + 0.45, -100 + k * 2.4 + rand(-0.5, 0.5));
        crowdBase.push({ p, ph: rand(0, 6) });
        m4.makeTranslation(p.x, p.y, p.z); crowd.setMatrixAt(n, m4);
        col.setHex(colors[n % colors.length]); crowd.setColorAt(n, col); n++;
      }
    }
  }
  crowd.count = n; scene.add(crowd);
}
function updateCrowd(dt) {
  cheerT = Math.max(0, cheerT - dt);
  const m4 = new THREE.Matrix4();
  const amp = cheerT > 0 ? 0.5 : 0.08;
  for (let i = 0; i < crowd.count; i++) {
    const b = crowdBase[i];
    m4.makeTranslation(b.p.x, b.p.y + Math.abs(Math.sin(clock * (cheerT > 0 ? 9 : 2) + b.ph)) * amp, b.p.z);
    crowd.setMatrixAt(i, m4);
  }
  crowd.instanceMatrix.needsUpdate = true;
}
function cheer(t = 2.5) { cheerT = t; sfx.cheer(); }

// かんばん
function banner(text, x, y, z, w = 14, h = 3, rotY = 0) {
  const tex = canvasTex(512, (g, s) => {
    g.fillStyle = '#e0482b'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#ffcf3f'; g.fillRect(0, 10, s, 12); g.fillRect(0, s - 22, s, 12);
    g.fillStyle = '#fff'; g.font = 'bold 150px "BIZ UDPGothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(s / 2, s / 2 + 8); g.scale(h / w * 1.6, 1); g.font = 'bold 230px "BIZ UDPGothic", sans-serif'; g.fillText(text, 0, 0, (s - 30) * w / h / 1.6); g.restore();
  });
  tex.repeat.set(1, 1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, y + 2, 8), MAT.iron); p.position.set(x + s * (w / 2 - 0.3), (y - 2) / 2 - 0.5, z - 0.05); scene.add(p); }
  return m;
}

// 足場（見た目だけ。台本で動かすので当たり判定は使わない）
const padTopMat = new THREE.MeshStandardMaterial({ map: TEX.checker('#ffcf3f', '#e0482b'), roughness: 0.7 });
function pad(w, d, top = 0, h = 1.2) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fitMat(MAT.wood, w, h, 2)); body.position.y = top - h / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const topM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.12, d + 0.1), fitMat(padTopMat, w, d, 2)); topM.position.y = top; topM.receiveShadow = true; g.add(topM);
  scene.add(g); return g;
}
function islandMesh(r) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 24), new THREE.MeshStandardMaterial({ map: TEX.grass(), roughness: 1 }));
  top.position.y = -0.15; top.receiveShadow = true; top.castShadow = true; g.add(top);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 8, 28), new THREE.MeshStandardMaterial({ color: 0xffcf3f })); edge.rotation.x = Math.PI / 2; edge.position.y = -0.05; g.add(edge);
  const rock = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.45, 1.8, 10), MAT.rock); rock.position.y = -1.2; rock.castShadow = true; g.add(rock);
  scene.add(g); return g;
}

// ============ エリア1：うきしま ============
const JUMP_T = 0.62;
// しずむ島：しばらく安全 → ぐらぐら ゆれる(1.4秒) → しずむ → もどる
const SINK_P = 8;
const sinkU = (t, ph) => ((t + ph) % SINK_P + SINK_P) % SINK_P;
const SHAKE0 = 3.4, SINK0 = 4.8;
const sinkY = (t, period, ph) => {
  const u = sinkU(t, ph);
  if (u < SINK0) return 0;
  if (u < SINK0 + 0.8) { const k = (u - SINK0) / 0.8; return -2.4 * k * k; }
  if (u < 6.6) return -2.4;
  const k = (u - 6.6) / (SINK_P - 6.6); return -2.4 * (1 - k) * (1 - k);
};
const sinkShake = (t, period, ph) => { const u = sinkU(t, ph); return u > SHAKE0 && u < SINK0 + 0.1 ? Math.sin(t * 38) * (0.04 + 0.12 * (u - SHAKE0) / (SINK0 - SHAKE0)) : 0; };
const ISL = [
  { z: -6, r: 1.5, off: t => V(0, 0, 0), safe: true },
  { z: -10.6, r: 1.4, off: t => V(0, 0.35 * Math.sin(t * 1.6), 0), safe: true },
  { z: -15.2, r: 1.4, off: t => V(2.2 * Math.sin(t * 1.3), 0, 0), safe: true },
  { z: -19.8, r: 1.4, off: t => V(sinkShake(t, 8, 0), sinkY(t, 8, 0), 0), safe: false, sink: [8, 0] },
  { z: -24.4, r: 1.3, off: t => V(2.6 * Math.sin(t * 1.7 + 1), 0, 0), safe: true },
  { z: -29.0, r: 1.3, off: t => V(sinkShake(t, 8, 3) + Math.sin(t * 1.1) * 0.8, sinkY(t, 8, 3), 0), safe: false, sink: [8, 3] },
  { z: -33.6, r: 1.3, off: t => V(1.8 * Math.sin(t * 2.1), 0.3 * Math.sin(t * 1.2), 0), safe: true },
  { z: -38.2, r: 0, off: t => V(0, 0, 0), safe: true, pad: true },   // ゴールの台
];
const islandTop = (i, t) => V(0, 0, ISL[i].z).add(ISL[i].off(t));
function buildIslands() {
  chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 32), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  chargeRing.rotation.x = -Math.PI / 2; chargeRing.visible = false; scene.add(chargeRing);
  for (const isl of ISL) {
    if (isl.pad) { const g = pad(6, 5); g.position.set(0, 0, isl.z); isl.mesh = g; continue; }
    isl.mesh = islandMesh(isl.r);
  }
  // ねらう島の目印
}
// 島の上での立ち位置（自分でスティックで うごく）
const off = { x: 0, z: 0 };
let REACH = 3.6;   // 島の ふちから これぐらい ちかければ のりうつれる（ながおしで 大ジャンプ）
const islandR = i => (ISL[i].pad ? 2.6 : ISL[i].r);
function pickTarget(dx, dz) {
  let best = -1, bs = -9;
  for (let j = 0; j < ISL.length; j++) {
    if (j === cur) continue;
    const b = islandTop(j, clock + JUMP_T);
    const ex = b.x - P.pos.x, ez = b.z - P.pos.z, d = Math.hypot(ex, ez);
    if (d > islandR(j) + REACH || b.y < -0.3) continue;
    const al = (ex * dx + ez * dz) / (d || 1);
    if (al < 0.45) continue;
    const sc = al - d * 0.05; if (sc > bs) { bs = sc; best = j; }
  }
  return best;
}
function doJump(long = false) {
  REACH = long ? 5.6 : 4.3;
  const mv = moveVector(); const hasDir = mv.m > 0.25;
  const dx = hasDir ? mv.x / mv.m : -Math.sin(P.facing), dz = hasDir ? mv.z / mv.m : -Math.cos(P.facing);
  const j = pickTarget(dx, dz);
  sfx.jump();
  if (j >= 0) {
    const lx = -dx * Math.min(0.6, islandR(j) * 0.4), lz = -dz * Math.min(0.6, islandR(j) * 0.4);
    startFlight(() => islandTop(j, clock).add(V(lx, 0, lz)), long ? 0.75 : JUMP_T, long ? 2.4 : 1.6, () => { off.x = lx; off.z = lz; landIsland(j); });
  } else if (hasDir) {
    // とおすぎて とどかない：みじかく とぶだけ。島の上なら おりる、水の上なら ザブーン
    const far = long ? 4.6 : 3.6; const tgt = P.pos.clone().add(V(dx * far, 0, dz * far));
    startFlight(() => tgt, long ? 0.7 : 0.5, long ? 1.6 : 1.0, () => {
      for (let i = 0; i < ISL.length; i++) {
        const c = islandTop(i, clock);
        if (Math.hypot(c.x - P.pos.x, c.z - P.pos.z) < islandR(i) + 0.15 && c.y > -0.3) { off.x = P.pos.x - c.x; off.z = P.pos.z - c.z; if (i !== cur) landIsland(i); else P.pose = 'stand'; return; }
      }
      fall(15);
    });
  } else {
    startFlight(() => islandTop(cur, clock).add(V(off.x, 0, off.z)), 0.35, 0.7, () => { P.pose = 'stand'; });
  }
}

// ============ エリア2：すべる坂 ============
const SL = { z0: -41.2, len: 44, ang: 25 * Math.PI / 180 };
const slopePos = (s, x) => V(x, s * Math.sin(SL.ang), SL.z0 - s * Math.cos(SL.ang));
const TOP_Y = SL.len * Math.sin(SL.ang);
const TOP_Z = SL.z0 - SL.len * Math.cos(SL.ang);
const barrels = [];
const laneX = [-2.2, 0, 2.2];
function buildSlope() {
  // 坂の板（つるつる光る）
  const slick = new THREE.MeshStandardMaterial({ color: 0x9ad0ff, roughness: 0.08, metalness: 0.3 });
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, SL.len), slick);
  const mid = slopePos(SL.len / 2, 0);
  ramp.position.set(0, mid.y - 0.2, mid.z); ramp.rotation.x = SL.ang; ramp.receiveShadow = true; ramp.castShadow = true; scene.add(ramp);
  // レーンの線
  for (const x of [-1.1, 1.1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, SL.len), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    l.position.set(x, mid.y + 0.02, mid.z); l.rotation.x = SL.ang; scene.add(l);
  }
  // ふち
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, SL.len), new THREE.MeshStandardMaterial({ color: 0xe0482b }));
    rail.position.set(s * 3.75, mid.y + 0.1, mid.z); rail.rotation.x = SL.ang; rail.castShadow = true; scene.add(rail);
  }
  // 柱
  for (let k = 1; k < 5; k++) {
    const p = slopePos(SL.len * k / 5, 0);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, p.y - WATER_Y, 8), MAT.iron); c.position.set(s * 3, (p.y + WATER_Y) / 2, p.z); scene.add(c); }
  }
  // 上の台
  const top = pad(7, 4.5, TOP_Y, 1.2); top.position.z = TOP_Z - 2.2;
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, TOP_Y - WATER_Y, 8), MAT.iron); c.position.set(s * 3, (TOP_Y + WATER_Y) / 2, TOP_Z - 2.2); scene.add(c); }
}
const barrelGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.3, 16);
const barrelMat = new THREE.MeshStandardMaterial({ map: TEX.wood(), color: 0xc98a4a, roughness: 0.8 });
function spawnBarrel(lane) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(barrelGeo, barrelMat); m.rotation.z = Math.PI / 2; m.castShadow = true; g.add(m);
  for (const x of [-0.45, 0.45]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.05, 6, 20), MAT.iron); r.rotation.y = Math.PI / 2; r.position.x = x; g.add(r); }
  scene.add(g);
  barrels.push({ g, inner: m, lane, s: SL.len - 0.6, v: 0, out: 0, drop: 0.25, wait: 0.6 });
  sfx.thud();
}

// ============ エリア3：ターザンロープ ============
const ROPE = { L: 6.4, A: 0.75, w: 1.9, py: TOP_Y + 7.6 };
const ropes = [
  { z: TOP_Z - 6.2, ph: 0, w: 1.9 },
  { z: TOP_Z - 15.2, ph: Math.PI, w: 2.15 },
  { z: TOP_Z - 24.2, ph: 0.4, w: 2.45 },
  { z: TOP_Z - 33.2, ph: 2.6, w: 2.05 },
];
const GOAL_Z = ropes[ropes.length - 1].z - 6.5;
const ropeAng = (r, t) => ROPE.A * Math.sin(r.w * t + r.ph);
const ropeVel = (r, t) => ROPE.A * r.w * Math.cos(r.w * t + r.ph);
const handlePos = (r, t) => { const a = ropeAng(r, t); return V(0, ROPE.py - ROPE.L * Math.cos(a), r.z - ROPE.L * Math.sin(a)); };
function buildRopes() {
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd8b878, roughness: 1 });
  for (const r of ropes) {
    // わく
    // 片側だけの柱（横から見るカメラのじゃまにならないように）
    const beam = new THREE.Mesh(new THREE.BoxGeometry(5, 0.5, 0.5), MAT.iron); beam.position.set(-2.2, ROPE.py + 0.25, r.z); scene.add(beam);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, ROPE.py - WATER_Y + 0.5, 8), MAT.iron); c.position.set(-4.6, (ROPE.py + WATER_Y) / 2, r.z); scene.add(c);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.25), MAT.iron); brace.position.set(-3.6, ROPE.py - 1.1, r.z); brace.rotation.z = -0.8; scene.add(brace);
    r.pivot = new THREE.Group(); r.pivot.position.set(0, ROPE.py, r.z); scene.add(r.pivot);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, ROPE.L, 8), ropeMat); line.position.y = -ROPE.L / 2; r.pivot.add(line);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), ropeMat); knot.position.y = -ROPE.L; r.pivot.add(knot);
  }
  // ゴールの台とブザー
  const gp = pad(7, 7, TOP_Y, 1.2); gp.position.z = GOAL_Z - 3.2;
  for (const s of [-1, 1]) for (const zz of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, TOP_Y - WATER_Y, 8), MAT.iron); c.position.set(s * 3, (TOP_Y + WATER_Y) / 2, GOAL_Z - 3.2 + zz * 3); scene.add(c); }
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 1.1, 16), MAT.iron); ped.position.set(0, TOP_Y + 0.55, GOAL_Z - 5); scene.add(ped);
  buzzer = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 20), new THREE.MeshStandardMaterial({ color: 0xe0242b, emissive: 0x440000 }));
  buzzer.position.set(0, TOP_Y + 1.25, GOAL_Z - 5); scene.add(buzzer);
  banner('ゴール', 0, TOP_Y + 6, GOAL_Z - 7, 7, 2);
}
let buzzer;

// ============ 台本の動き ============
let phase = 'islands';
let prevJump = false, chargeT = 0, chargeFull = false, chargeRing;
let cur = 0, lastSafe = 0;
let flight = null;    // { from, target(), T, t, h, onEnd, pose }
let slope = { cp: 0, s: 0, v: 0, lane: 1, x: 0, spawnT: 2.5, warnLane: -1, warnT: 0 };
let hang = -1;
let buzzed = false;

function startFlight(target, T, h, onEnd, pose = 'jump') {
  flight = { from: P.pos.clone(), target, T, t: 0, h, onEnd, pose };
  P.pose = pose; P.poseT = 0;
}
function updateFlight(dt) {
  const f = flight; f.t += dt;
  const k = Math.min(1, f.t / f.T);
  const to = f.target();
  P.pos.lerpVectors(f.from, to, k); P.pos.y += 4 * f.h * k * (1 - k);
  if (k >= 1) { flight = null; f.onEnd && f.onEnd(); }
}

function setPhaseMode() {
  input.setMode(phase === 'islands' ? 'action' : 'tap');
  document.body.classList.toggle('jumpOnly', phase === 'islands');
}
function onTap() {
  if (state.mode !== 'play' || P.state !== 'script' || flight) return;
  if (phase === 'islands') {
    return;
  } else if (phase === 'ropes') {
    if (hang < 0) {
      // 台からロープへ
      const r = ropes[0];
      sfx.jump();
      if (grabGood(0)) startFlight(() => handlePos(r, clock).add(V(0, -2.25, 0)), 0.4, 0.8, () => grab(0));
      else startFlight(() => V(0, WATER_Y - 0.4, P.pos.z - 3.2), 1.0, 1.2, () => fall(15));
    } else {
      // ロープからはなす
      const r = ropes[hang]; const t = clock;
      const good = releaseGood(r, t);
      sfx.whoosh(); hang = -1;
      if (good) {
        const next = ropes.indexOf(r) + 1;
        if (next < ropes.length) startFlight(() => handlePos(ropes[next], clock).add(V(0, -2.25, 0)), 0.55, 1.0, () => grab(next));
        else startFlight(() => V(0, TOP_Y, GOAL_Z - 1.2), 0.7, 1.4, landGoal);
      } else {
        startFlight(() => V(0, WATER_Y - 0.4, P.pos.z - 2.2), 1.0, 0.8, () => fall(15));
      }
    }
  } else if (phase === 'goal' && !buzzed && P.pos.z < GOAL_Z - 3.6) {
    buzzed = true; pressBuzzer();
  }
}
function onSwipe(dir) {
  if (state.mode !== 'play' || P.state !== 'script') return;
  if (phase === 'slope' && !flight) {
    if (dir === 'up') { slope.v = Math.min(7.5, Math.max(slope.v, 0) + 2.7); P.pose = 'climb'; sfx.step(); }
    else if (dir === 'left' && slope.lane > 0) { slope.lane--; sfx.whoosh(); }
    else if (dir === 'right' && slope.lane < 2) { slope.lane++; sfx.whoosh(); }
  } else if (dir === 'up' || dir === 'down') onTap();
}

function landIsland(j) {
  cur = j; sfx.land(); P.pose = 'stand'; if (!flight) { /* offは呼び出し側で設定 */ }
  burst(P.pos.clone().add(V(0, 0.1, 0)), 'dust', 4, 2, 0.12, { up: 0.3 });
  if (ISL[j].safe) { lastSafe = j; setCheckpoint(islandTop(j, clock)); }
  if (j === ISL.length - 1) {
    cheer(); showMsg('エリア1 クリア！', 1.6);
    setTimeout(() => {
      startFlight(() => slopePos(0, 0), 0.8, 0, () => enterSlope(), 'run');
    }, 900);
  }
}
function enterSlope() {
  phase = 'slope'; setPhaseMode(); slope.cp = 0; slope.s = 0; slope.v = 0; slope.lane = 1; slope.x = 0; slope.spawnT = 0.6;
  setCheckpoint(slopePos(0, 0));
  showMsg('エリア2 すべる さか！', 1.8);
  showHint('うえに スワイプ！ れんだで のぼれ ／ たるは よこに スワイプで よけろ');
}
function grabGood(i) { return ropeAng(ropes[i], clock + 0.4) < 0.1; }
function releaseGood(r, t) {
  // いまの ロープが まえに ふれていて、つぎの ロープが こっちに きている とき
  if (ropeAng(r, t) < 0.3) return false;
  const i = ropes.indexOf(r) + 1;
  return i >= ropes.length || ropeAng(ropes[i], t + 0.55) < 0.4;
}
function grab(i) {
  hang = i; P.pose = 'hang'; P.poseT = 0; sfx.grabRope();
  if (i > 0) { cheer(1.2); }
  showHint('まえに ふれた ときに タップで はなす！');
}
function landGoal() {
  sfx.land(); cheer(3); P.pose = 'stand';
  phase = 'goal'; showHint('');
  startFlight(() => V(0, TOP_Y, GOAL_Z - 3.9), 0.7, 0, () => { P.pose = 'stand'; showHint('ブザーを タップ！'); }, 'run');
}
function pressBuzzer() {
  showHint('');
  buzzer.position.y -= 0.15; sfx.buzzer(); addShake(0.2);
  burst(buzzer.position.clone().add(V(0, 1, 0)), 'confetti', 40, 7, 0.35, { life: 2.5, g: 3, lift: 4 });
  cheer(4);
  setTimeout(() => stageClear('チャレンジ クリア！'), 600);
}

// 落ちたあとに もどる場所
function onRespawn() {
  flight = null; hang = -1; setPhaseMode();
  if (phase === 'islands') {
    // しずむ島にいたら、ひとつ前の安全な島へ
    cur = lastSafe; off.x = off.z = 0; setPhaseMode();
    P.pos.copy(islandTop(cur, clock)); P.pose = 'stand';
  } else if (phase === 'slope') {
    for (const b of barrels) scene.remove(b.g); barrels.length = 0;
    slope.s = slope.cp; slope.v = 0; slope.lane = 1; slope.x = 0; slope.spawnT = 0.8;
    P.pos.copy(slopePos(slope.cp, 0)); P.pose = 'stand';
  } else if (phase === 'ropes') {
    P.pos.set(0, TOP_Y, TOP_Z - 1.6); P.pose = 'stand';
    showHint('タップで ロープに とびつけ！ まえに ふれたら タップで はなす');
  }
  P.facing = 0;
}

// ============ まいフレーム ============
function update(dt, t, playing) {
  clock = t;
  updateCrowd(dt);
  // 島をうごかす
  for (let i = 0; i < ISL.length; i++) {
    const isl = ISL[i]; if (isl.pad) continue;
    isl.mesh.position.copy(islandTop(i, t));
  }
  // ロープをうごかす
  for (const r of ropes) {
    r.pivot.rotation.x = ropeAng(r, t);
  }
  // 樽のランプ
  // カメラ
  if (phase === 'islands') cam.custom = f => ({ pos: V(f.x * 0.5, f.y + 5.2, f.z + 8), look: V(f.x * 0.6, f.y + 0.8, f.z - 3.5) });
  else if (phase === 'slope') cam.custom = f => ({ pos: V(f.x * 0.4, f.y + 4.5, f.z + 9), look: V(f.x * 0.5, f.y + 2.4, f.z - 4) });
  else if (phase === 'goal') cam.custom = f => ({ pos: V(4.5, f.y + 4.2, f.z + 6.5), look: V(0, f.y + 1.4, f.z - 2.5) });
  else cam.custom = f => ({ pos: V(11, f.y + 2.2, f.z - 4), look: V(0, f.y + 1.2, f.z - 4) });

  if (!playing) return;
  if (P.state !== 'script') return;
  if (flight) { updateFlight(dt); return; }

  if (phase === 'islands') {
    const mv = moveVector();
    off.x += mv.x * 3.4 * dt; off.z += mv.z * 3.4 * dt;
    const ol = Math.hypot(off.x, off.z);
    if (ol > islandR(cur) * (ISL[cur].pad ? 1.15 : 1.0) + 0.1) {
      // はしから ふみはずして ザブーン
      const out = V(off.x / ol, 0, off.z / ol);
      const from = islandTop(cur, t).add(V(off.x, 0, off.z));
      P.pos.copy(from); sfx.whoosh();
      startFlight(() => from.clone().addScaledVector(out, 1.2).setY(WATER_Y - 0.4), 0.7, 0.2, () => fall(15), 'fall');
      return;
    }
    P.pos.copy(islandTop(cur, t)); P.pos.x += off.x; P.pos.z += off.z;
    if (mv.m > 0.2) { let dy = Math.atan2(-mv.x, -mv.z) - P.facing; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); P.facing += dy * Math.min(1, dt * 14); P.pose = 'run'; } else P.pose = 'stand';
    // おして はなすと ジャンプ。おしたままに すると 大ジャンプ
    if (input.jump && !prevJump) { chargeT = 0; chargeFull = false; }
    if (input.jump && !chargeFull) {
      chargeT += dt;
      const ch = Math.min(1, chargeT / 0.3);
      chargeRing.visible = true; chargeRing.position.set(P.pos.x, P.pos.y + 0.06, P.pos.z); chargeRing.scale.setScalar(0.4 + ch * 0.9);
      if (chargeT >= 0.3) { chargeFull = true; chargeRing.visible = false; doJump(true); }
    }
    if (!input.jump && prevJump && !chargeFull) { chargeRing.visible = false; doJump(false); }
    if (!input.jump) chargeRing.visible = false;
    prevJump = !!input.jump;
    if (P.pos.y < -0.7) fall(15);
  } else if (phase === 'slope') {
    slope.v -= 4.6 * dt;
    slope.s += slope.v * dt;
    if (slope.s <= 0) { slope.s = 0; slope.v = Math.max(0, slope.v); }
    if (slope.v < -0.3) P.pose = 'slide'; else if (slope.v < 0.3 && P.pose !== 'climb') P.pose = 'stand';
    if (slope.v <= 0 && slope.s > 0.3 && Math.random() < dt * 3) sfx.slide();
    if (slope.s > slope.cp + 11) { slope.cp = Math.floor(slope.s / 11) * 11; setCheckpoint(slopePos(slope.cp, 0)); sfx.land(); showMsg('チェックポイント！', 1); }
    slope.x = lerp(slope.x, laneX[slope.lane], Math.min(1, dt * 12));
    P.pos.copy(slopePos(slope.s, slope.x));
    // 樽
    if (slope.s > 2) {
      slope.spawnT -= dt;
      if (slope.spawnT < 0.8 && slope.warnLane < 0) { slope.warnLane = Math.random() < 0.8 ? slope.lane : Math.floor(rand(0, 3)); slope.warnT = 0.8; sfx.rattle(); }
      if (slope.spawnT <= 0) { spawnBarrel(slope.warnLane); slope.warnLane = -1; slope.spawnT = rand(0.6, 1.1); }
    }
    slope.warnT -= dt;
    for (let i = barrels.length - 1; i >= 0; i--) {
      const b = barrels[i];
      // うえに ドスンと あらわれて → ちょっと とまって → ころがりだす
      let lift = 0;
      if (b.drop > 0) { b.drop -= dt; lift = Math.max(0, b.drop / 0.25) ** 2 * 4; if (b.drop <= 0) { addShake(0.08); burst(slopePos(b.s, laneX[b.lane]).add(V(0, 0.2, 0)), 'dust', 6, 2, 0.25, { up: 0.4 }); } }
      else if (b.wait > 0) { b.wait -= dt; b.g.rotation.z = Math.sin(clock * 30) * 0.05; if (b.wait <= 0) { b.v = 5.5; sfx.roll(); } }
      else { b.v = Math.min(9, b.v + 3 * dt); b.s -= b.v * dt; }
      const p = slopePos(b.s, laneX[b.lane]); p.y += lift;
      if (b.s < 0) { b.out += dt; p.z += b.out * 4; p.y -= b.out * b.out * 14; }
      b.g.position.set(p.x, p.y + 0.62, p.z);
      b.inner.rotation.x -= b.v * dt / 0.62;
      b.g.rotation.x = SL.ang;
      if (b.drop <= 0 && Math.abs(laneX[b.lane] - slope.x) < 1.2 && Math.abs(b.s - slope.s) < 0.9 && b.s > 0) { flatten('ペッチャンコ！', 15, { tilt: SL.ang }); }
      if (p.y < WATER_Y) { burst(V(p.x, WATER_Y, p.z), 'splash', 10, 5, 0.2); scene.remove(b.g); barrels.splice(i, 1); }
    }
    if (slope.s >= SL.len) {
      for (const b of barrels) scene.remove(b.g); barrels.length = 0;
      cheer(); showMsg('エリア2 クリア！', 1.6); showHint('');
      startFlight(() => V(0, TOP_Y, TOP_Z - 1.6), 0.7, 0.3, () => enterRopes(), 'run');
    }
  } else if (phase === 'ropes') {
    if (hang >= 0) { P.pos.copy(handlePos(ropes[hang], t).add(V(0, -2.25, 0))); P.facing = 0; }
  }
}
function enterRopes() {
  phase = 'ropes'; setPhaseMode(); P.pose = 'stand';
  setCheckpoint(V(0, TOP_Y, TOP_Z - 1.6));
  showMsg('エリア3 ターザンロープ！', 1.8);
  showHint('タップで ロープに とびつけ！ まえに ふれたら タップで はなす');
}

// ============ はじまり ============
start({
  id: 'challenge', name: 'チャレンジ', controls: 'action', noWeapon: true, next: 'tanken.html',
  how: 'スティックで しまの はしまで いって ジャンプ！<br>ジャンプボタンを おしたままに すると 大ジャンプ。<br>ゆれる しまは すぐ にげて。<br>さかは うえに スワイプを れんだ！ ロープは タップ！',
  build() {
    buildWorld(); buildCrowd(); buildIslands(); buildSlope(); buildRopes();
    // コイン：島の あいだの 空中と、さかの レーン
    for (let i = 0; i < ISL.length - 1; i++) addCoin(0, 0.6, (ISL[i].z + ISL[i + 1].z) / 2);
    [[0, 6], [2, 10], [1, 14], [0, 19], [2, 24], [1, 28], [0, 33], [2, 38], [1, 42]].forEach(([l, s]) => { const p = slopePos(s, laneX[l]); addCoin(p.x, p.y - 0.15, p.z); });
    // スタートの台
    const s = pad(4, 4); s.position.set(0, 0, -1.5);
    banner('冒険野郎チャレンジ', 12.5, 7.5, -22, 16, 3.4, -Math.PI / 2);
    P.pos.copy(islandTop(0, 0)); setCheckpoint(P.pos); P.facing = 0; P.pose = 'stand';
    P.baseState = 'script'; P.state = 'script';
    input.onTap = onTap; input.onSwipe = onSwipe;
    setOnRespawn(onRespawn);
  },
  onStart() { showMsg('エリア1 うきしま！', 1.8); setPhaseMode(); showHint('ジャンプ！ おしたままだと 大ジャンプ！ ゆれる島は すぐ にげて'); },
  update,
});

// テスト用
window.__ch = {
  get phase() { return phase; }, get cur() { return cur; }, get hang() { return hang; }, get flight() { return !!flight; }, get slope() { return slope; }, get barrels() { return barrels; },
  good() {
    if (phase === 'islands') return pickTarget(-Math.sin(P.facing), -Math.cos(P.facing)) >= 0;
    if (phase === 'ropes') return hang < 0 ? grabGood(0) : releaseGood(ropes[hang], clock);
    return false;
  },
  tap: onTap, swipe: onSwipe, toRopes: () => { flight = null; P.pos.set(0, TOP_Y, TOP_Z - 1.6); enterRopes(); }, isl: j => islandTop(j, clock), get off() { return off; }, pick: (dx, dz, long) => { const r = REACH; REACH = long ? 5.6 : 4.3; const j = pickTarget(dx, dz); REACH = r; return j; },
};
