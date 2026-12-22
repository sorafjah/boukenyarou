// ステージの形・飾り・明かり
import { THREE, V, M, T, std, tx, tex, bake, box, rbox, cyl, sph, glow, lerp, clamp, smooth, srand, toWorld, place, headingAt, baseY, inPit, PITS, WK, widthAt, S0, S1 } from './util.js';

const MAT = {
  sand: tx(0xe0a06a, T.sand()), slab: tx(0x9a8778, T.slab()), marble: tx(0x94869a, T.marble(), { roughness: .5 }), hallSlab: tx(0x8d8a94, T.slab()),
  canyon: tx(0xd98352, T.rock(), { vertexColors: true, side: THREE.DoubleSide }), cave: tx(0x9a7560, T.rock(), { vertexColors: true, side: THREE.DoubleSide }), hammer: tx(0xa08468, T.brick(), { vertexColors: true, side: THREE.DoubleSide }), valley: tx(0x6f86b8, T.rock(), { vertexColors: true, side: THREE.DoubleSide }), manor: tx(0x8d6a86, T.brick(), { vertexColors: true, side: THREE.DoubleSide }),
  stone: tx(0xa8937e, T.rock()), brick: tx(0xa08a76, T.brick()), wood: tx(0x8a5a34, T.wood()), iron: std(0x4a4d55, { metalness: .75, roughness: .5 }), gold: std(0xf4c04a, { metalness: .85, roughness: .3 }), red: std(0xa8242e, { roughness: .95 }), bone: std(0xe8dcc0), cactus: std(0x4c7a45), green: std(0x5b8f4e),
  carpet: tx(0x9c2030, T.denim(), { roughness: 1 }), flame: new THREE.MeshBasicMaterial({ color: 0xffc36a }),
};
export { MAT };
const areaAt = s => s < 26 ? 'canyon' : s < 96 ? 'cave' : s < 129.9 ? 'hammer' : s < 152.1 ? 'valley' : s < 163 ? 'cave' : 'manor';
const n3 = (x, y, z) => Math.sin(x * .9 + Math.sin(z * .7) * 1.3) * Math.cos(y * .8 + x * .35) * .5 + Math.sin(z * 1.7 + y * 1.3) * .3 + Math.sin(x * 3.1 - y * 2.3 + z * 2.7) * .16;

export function buildLevel(scene) {
  const areas = []; // {g, a, b} まわりに居るときだけ描く
  const area = (a, b) => { const g = new THREE.Group(); scene.add(g); areas.push({ g, a, b }); return g; };
  const w3 = V();
  // ---- 床 ----
  const strip = (a, b, mat, uv = 4, ext = .7, lift = 0, fixed = 0) => {
    for (let s = a; s < b - .01; s += 14) {
      const e = Math.min(b, s + 14), pos = [], uvs = [], col = [], ix = [], C = 24, R = Math.max(1, Math.round((e - s) / .5));
      for (let r = 0; r <= R; r++) { const q = lerp(s, e, r / R), [, wl, wr] = widthAt(Math.min(q, e - .01)), l = fixed || wl + ext, rr = fixed || wr + ext; for (let c = 0; c <= C; c++) { const u = lerp(-l, rr, c / C); const jag = Math.abs(q - 12.6) < .01 || Math.abs(q - 16) < .01 ? Math.sin(u * 2.3 + q) * .26 + Math.sin(u * 6.1) * .14 : 0; toWorld(u, baseY(q) + lift, q + jag, w3); pos.push(w3.x, w3.y, w3.z); uvs.push(u / uv, q / uv); } }
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const i = r * (C + 1) + c; ix.push(i, i + C + 1, i + 1, i + 1, i + C + 1, i + C + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(ix); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; area(s, e).add(m);
    }
  };
  strip(S0, 12.6, MAT.sand, 5, 3); strip(16, 27, MAT.sand, 5, 3); strip(27, 96, MAT.slab, 4.4); strip(96, 130, MAT.hallSlab, 5); strip(152, 163, MAT.slab, 4.4); strip(163, S1, MAT.marble, 6);
  strip(161, 205, MAT.carpet, 1.2, 0, .015, 1.5);
  // 穴のがけ（下へいくほど まっくら）
  const shade = (g, top, len) => { const p = g.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const c = lerp(1, .02, smooth((top - p.getY(i)) / len)); col.push(c, c, c); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); };
  for (const [a, b] of PITS) { const big = b - a > 5, deep = big ? 46 : 9, W = big ? 64 : 22; for (const [s, k] of [[a, 1], [b, -1]]) { const g = new THREE.PlaneGeometry(W, deep, big ? 18 : 90, big ? 14 : 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), top = p.getY(i) > deep / 2 - .1; const jag = Math.sin(x * 2.3 * k + s) * .26 + Math.sin(x * 6.1 * k) * .14; if (!top) p.setZ(i, n3(x, p.getY(i), s) * (big ? 1.1 : .25)); else if (!big) p.setZ(i, jag * k); g.attributes.uv.setXY(i, x / 6, p.getY(i) / 6); } shade(g, deep / 2 - .1, big ? 6.5 : 2.2); g.computeVertexNormals(); const m = new THREE.Mesh(g, tx(big ? 0x6f86b8 : 0x8a4a2c, T.rock(), { side: THREE.DoubleSide, vertexColors: true })); place(m, 0, baseY(s) - deep / 2 - .02, s, 0); if (k < 0) m.rotation.y += Math.PI; area(s - 26, s + 26).add(m); } }
  { const [a, b] = PITS[0], g = area(0, 34), mid = (a + b) / 2; const dark = new THREE.MeshBasicMaterial({ color: 0x050201, fog: false, side: THREE.DoubleSide });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(16, b - a + 2), dark); fl.rotation.x = -Math.PI / 2; const h = new THREE.Group(); h.add(fl); place(h, 0, -4.5, mid); g.add(h);
    for (const k of [-1, 1]) { const q = new THREE.PlaneGeometry(b - a + .6, 6, 4, 24); shade(q, 2.9, 2.2); const m = new THREE.Mesh(q, tx(0x8a4a2c, T.rock(), { side: THREE.DoubleSide, vertexColors: true })); place(m, k * 5.7, -3.02, mid); m.rotation.y += Math.PI / 2; g.add(m); }
    // 穴のふちの石
    const rk = new THREE.DodecahedronGeometry(.24, 0), r = new THREE.Group(); for (const [s, k] of [[a, -1], [b, 1]]) for (let x = -5; x <= 5; x += .62) { const m = new THREE.Mesh(rk, MAT.stone), o = new THREE.Group(); m.scale.set(srand(.7, 1.3), srand(.45, .8), srand(.7, 1.1)); m.rotation.set(srand(0, 6), srand(0, 6), 0); o.add(m); place(o, x + srand(-.15, .15), .02, s + k * srand(.3, .5)); r.add(o); } g.add(r); }
  // ---- 壁と天井 ----
  const SEG = { canyon: { H: 11, arch: 0, amp: 1.5, lean: .34 }, cave: { H: 11.5, arch: 1, amp: .75, lean: .03 }, hammer: { H: 14, arch: 1, amp: .16, lean: 0 }, valley: { H: 34, arch: 0, amp: 3.2, lean: .12, W: 27, low: -40 }, manor: { H: 13, arch: 1, amp: .06, lean: 0 } };
  const cuts = []; for (let s = S0; s <= S1; s += 1) cuts.push(s); for (const k of WK) cuts.push(k[0] - .02, k[0] + .02); for (const c of [26, 96, 129.9, 152.1, 163]) cuts.push(c - .02, c + .02);
  cuts.sort((a, b) => a - b); const list = cuts.filter((c, i) => c >= S0 && c <= S1 && (!i || c - cuts[i - 1] > .001));
  const ring = s => {
    const k = areaAt(s), A = SEG[k], [, l, r] = widthAt(s), out = [], by = baseY(s), J = 12;
    const L = A.W || l, R = A.W || r, side = (sg, W) => { const o = []; for (let j = 0; j <= J; j++) { const q = j / J, y = lerp(A.low || -1, A.arch ? A.H * .62 : A.H, q); toWorld(sg * W, y, s, w3); const n = (n3(w3.x * .8, y * .8, w3.z * .8) + .75) * A.amp * smooth((y + .6) / 1.6 + (A.low ? 1 : 0)); o.push([sg * (W + .08 + n + Math.max(0, y) * A.lean), by + y, Math.max(0, y)]); } return o; };
    const a = side(-1, L), b = side(1, R).reverse(); out.push(...a);
    const top = a[a.length - 1], tb = b[0]; if (A.arch) for (let j = 1; j < 8; j++) { const q = j / 8, th = Math.PI * q; const u = lerp(top[0], tb[0], .5 - .5 * Math.cos(th)); toWorld(u, 0, s, w3); out.push([u, by + A.H * .62 + Math.sin(th) * A.H * .38 - (n3(w3.x * 1.3, 3, w3.z * 1.3) + .4) * A.amp, A.H]); } else for (let j = 1; j < 8; j++) out.push(j < 4 ? [top[0], top[1], top[2]] : [tb[0], tb[1], tb[2]]);
    out.push(...b); return { k, out, s, A, L, R };
  };
  const quad = (rs, k) => {
    const pos = [], uvs = [], col = [], ix = [], n = rs[0].out.length, A = SEG[k];
    rs.forEach(r => { let len = 0, pu = null; r.out.forEach((p, j) => { toWorld(p[0], p[1], r.s, w3); pos.push(w3.x, w3.y, w3.z); if (pu) len += Math.hypot(p[0] - pu[0], p[1] - pu[1]); pu = p; const sc = k === 'canyon' || k === 'valley' ? 9 : 5.5; uvs.push((r.s + (j < n / 2 ? r.L : r.R)) / sc, j * (k === 'valley' ? 74 / 12 : A.arch ? A.H * .13 : 1) / sc); let c = lerp(.42, 1, smooth(p[2] / 2.4)); if (A.arch) c *= lerp(1, .38, smooth((p[2] - A.H * .35) / (A.H * .6))); if (k === 'valley') c = lerp(.35, 1.15, smooth((p[1] - r.out[0][1]) / 60)); const strat = k === 'canyon' ? .86 + .2 * Math.sin(p[1] * 2.1 + Math.sin(r.s * .3)) : 1; col.push(c * strat, c * strat * (k === 'canyon' ? .97 : 1), c); }); });
    for (let i = 0; i < rs.length - 1; i++) for (let j = 0; j < n - 1; j++) { if (!A.arch && j >= 12 && j < 19) continue; const a = i * n + j; ix.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); if (k === 'canyon' || k === 'valley' || k === 'cave') g = g.toNonIndexed(); g.computeVertexNormals();
    const m = new THREE.Mesh(g, MAT[k]); m.receiveShadow = true; return m;
  };
  const rings = list.map(ring); let run = [rings[0]];
  const flush = () => { if (run.length > 1) area(run[0].s, run[run.length - 1].s).add(quad(run, run[run.length - 1].k === 'valley' || run[0].k === 'valley' ? 'valley' : run[run.length - 1].k)); };
  for (let i = 1; i < rings.length; i++) { run.push(rings[i]); const last = run[run.length - 1]; if (rings[i].s - run[0].s > 13 || (rings[i + 1] && rings[i + 1].k !== last.k)) { flush(); run = [last]; if (rings[i + 1] && rings[i + 1].k !== last.k) { run = [last, rings[i + 1]]; flush(); run = [rings[i + 1]]; i++; } } } flush();
  { const e = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), tx(0x7a5a76, T.brick())); place(e, 0, 14, 211); e.rotation.y += Math.PI; area(190, 216).add(e); }

  // ---- 明かり ----
  const torches = [], flames = [];
  const torch = (u, y, s, side, big = 1, c = 0xff9a45) => { const g = new THREE.Group(); g.add(M(cyl(.09 * big, .05 * big, .6 * big, 8), MAT.wood, 0, 0, 0), M(cyl(.17 * big, .1 * big, .18 * big, 8), MAT.iron, 0, .3 * big, 0), M(box(.07, .07, .4), MAT.iron, side * .2, -.1, 0, 0, Math.PI / 2)); bake(g); const f = new THREE.Mesh(new THREE.ConeGeometry(.13 * big, .5 * big, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).lerp(new THREE.Color(0xffffff), .35) })); f.position.y = .6 * big; const gl = glow(c, 2.6 * big, .75); gl.position.y = .6 * big; g.add(f, gl); place(g, u, baseY(s) + y, s); g.rotation.z = 0; area(s - 1, s + 1).add(g); flames.push({ f, gl, b: big, p: srand(0, 9) }); torches.push({ p: toWorld(u - side * .35, baseY(s) + y + .8, s), s, c }); };
  torch(-2.6, 2.6, 26, -1); torch(2.6, 2.6, 26, 1);
  for (const [s, sd] of [[45.7, -1], [57.7, 1], [69.7, -1]]) torch(sd * 5.55, 2.5, s, sd);
  for (const s of [36, 51, 63.5, 77]) torch(s === 51 || s === 77 ? 3 : -3, 3, s, s === 51 || s === 77 ? 1 : -1);
  for (const [u, s] of [[-4.2, 88], [4.7, 98], [-4.7, 104.5], [4.7, 111], [-4.7, 119], [4.7, 127], [4.2, 157]]) torch(u, 2.8, s, Math.sign(u), 1.15);
  for (const s of [172, 180, 188]) for (const u of [-9.6, 9.6]) torch(u, 3, s, Math.sign(u), 1.3, s === 180 ? 0xffa050 : 0xff8a4a);
  torch(-5.6, 2.8, 203, -1, 1.2); torch(5.6, 2.8, 203, 1, 1.2);

  // ---- 飾り ----
  // 荒野：サボテン・骨・岩
  { const g = area(S0, 28); const cactus = (u, s, k) => { const c = new THREE.Group(); const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 4, 9); c.add(M(cap(.28, 1.9), MAT.cactus, 0, 1.1, 0), M(cap(.16, .5), MAT.cactus, .55, 1.6, 0), M(cap(.15, .3), MAT.cactus, .34, 1.3, 0, 0, 0, 1.57), M(cap(.15, .4), MAT.cactus, -.5, 1.15, 0), M(cap(.14, .25), MAT.cactus, -.3, .92, 0, 0, 0, 1.57), M(sph(.12, 8, 6), MAT.red, 0, 2.4, 0)); bake(c); c.scale.setScalar(k); place(c, u, 0, s, srand(0, 6)); g.add(c); }; cactus(-4.6, 3, 1.2); cactus(4.8, 9, .9); cactus(-4.8, 18.5, .8); cactus(4.6, -1.5, 1.4);
    const sk = new THREE.Group(); sk.add(M(rbox(.34, .3, .62, .1), MAT.bone, 0, .2, 0), M(rbox(.22, .2, .4, .07), MAT.bone, 0, .13, .42)); for (const k of [-1, 1]) sk.add(M(new THREE.TorusGeometry(.36, .055, 6, 12, 2), MAT.bone, .3 * k, .38, -.12, 0, k > 0 ? 0 : Math.PI, -.5)); bake(sk); place(sk, 3.2, 0, 4.2, 2.6); g.add(sk);
    // 看板
    const sg = new THREE.Group(); const t = tex('sign', 256, (c, S) => { c.fillStyle = '#c79a63'; c.fillRect(0, 0, S, S); c.fillStyle = '#4a2410'; c.font = '900 54px "BIZ UDPGothic",sans-serif'; c.textAlign = 'center'; c.fillText('このさき', S / 2, 100); c.fillText('キケン', S / 2, 180); }); sg.add(M(cyl(.09, .11, 2, 7), MAT.wood, 0, 1, 0), M(rbox(1.7, .95, .1, .03), std(0xffffff, { map: t }), 0, 1.75, .1, 0, 0, .05)); place(sg, -3.1, 0, 7.5, Math.PI + .25); g.add(sg); }
  // 石の顔の門
  const face = new THREE.Group(); { const st = MAT.stone; face.add(M(rbox(3.6, 6.4, 2.6, .3), st, -4.6, 3, 0), M(rbox(3.6, 6.4, 2.6, .3), st, 4.6, 3, 0), M(rbox(12.4, 4.6, 3, .5), st, 0, 8, 0), M(rbox(10.5, 1.3, 3.8, .4), st, 0, 9, -.6), M(rbox(1.5, 2.2, 1.6, .5), st, 0, 7.2, -1.7), M(rbox(9, 1.5, 2.8, .4), st, 0, 10.8, 0)); for (let i = -3; i <= 3; i++) face.add(M(new THREE.ConeGeometry(.36, i % 2 ? 1 : 1.35, 6), MAT.bone, i * .82, 5.35, -.9, Math.PI)); for (const k of [-1, 1]) face.add(M(cyl(.95, 1.05, .5, 20), MAT.brick, 2.5 * k, 7.9, -1.6, Math.PI / 2), M(cyl(.72, .72, .55, 20), std(0x18100c), 2.5 * k, 7.9, -1.62, Math.PI / 2)); bake(face); place(face, 0, 0, 25); area(4, 30).add(face); }
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2a1208 }); const eyeGlow = []; for (const k of [-1, 1]) { const e = new THREE.Mesh(sph(.42), eyeMat), gl = glow(0xff5522, 4.5, 0); e.position.set(2.5 * k, 7.9, -1.75); gl.position.set(2.5 * k, 7.9, -2.2); face.add(e, gl); eyeGlow.push(gl); }
  // 大玉をくだく2本の石柱
  { const g = area(30, 40); for (const u of [-1.45, 1.45]) { const p = new THREE.Group(); p.add(M(rbox(.8, 2.6, .8, .12), MAT.brick, 0, 1.2, 0), M(rbox(1.05, .4, 1.05, .1), MAT.stone, 0, 2.6, 0)); bake(p); place(p, u, 0, 33.8); g.add(p); } }
  // 洞窟：つらら石・石ころ・段のふち
  { const ge = new THREE.ConeGeometry(.42, 2.6, 6), im = new THREE.InstancedMesh(ge, tx(0x8a6a58, T.rock()), 70), d = new THREE.Object3D(); for (let i = 0; i < 70; i++) { const s = i < 50 ? srand(30, 94) : srand(153, 161); toWorld(srand(-2.6, 2.6), baseY(s) + srand(9.6, 10.6), s, d.position); d.rotation.set(Math.PI, srand(0, 6), 0); d.scale.set(srand(.5, 1.3), srand(.4, 1.2), srand(.5, 1.3)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); } im.frustumCulled = false; area(28, 162).add(im);
    const rk = new THREE.DodecahedronGeometry(.3, 0), r = new THREE.InstancedMesh(rk, MAT.stone, 130); for (let i = 0; i < 130; i++) { let s; do s = srand(-10, 128); while (inPit(s)); const [, l, rr] = widthAt(s), k = srand() > .5; toWorld(k ? rr + .1 - srand(0, .35) : -l - .1 + srand(0, .35), baseY(s) + .05, s, d.position); d.rotation.set(srand(0, 6), srand(0, 6), 0); d.scale.setScalar(srand(.4, 1.5)); d.updateMatrix(); r.setMatrixAt(i, d.matrix); } r.receiveShadow = true; r.frustumCulled = false; area(-14, 128).add(r);
    const st = new THREE.InstancedMesh(rbox(6.6, .16, .34, .05), MAT.brick, 26); for (let i = 0; i < 26; i++) { const s = 37 + i * 1.78; toWorld(0, baseY(s) - .035, s, d.position); d.rotation.set(-.23, headingAt(s), 0, 'YXZ'); d.scale.setScalar(1); d.updateMatrix(); st.setMatrixAt(i, d.matrix); } st.receiveShadow = true; st.frustumCulled = false; area(34, 84).add(st); }
  // ハンマーの間：太い柱と、かべの絵（ヒント）
  { const g = area(96, 128); for (const s of [97, 109.5, 117]) for (const k of [-1, 1]) { const p = new THREE.Group(); p.add(M(rbox(1, .6, 1, .1), MAT.stone, 0, .3, 0), M(cyl(.36, .42, 8, 12), MAT.brick, 0, 4.4, 0), M(rbox(1.1, .6, 1.1, .1), MAT.stone, 0, 8.6, 0)); bake(p); place(p, k * 4.75, baseY(s), s); g.add(p); } }
  // 風の谷：光る結晶・キノコ・光の帯・こわれた橋
  const shafts = []; { const g = area(118, 164); const cr = [0x5fe3ff, 0x8f8bff, 0x64ffc8].map(c => std(c, { emissive: c, emissiveIntensity: .8, roughness: .2 })); for (let i = 0; i < 30; i++) { const c = new THREE.Group(), n = 3 + (i % 3); for (let j = 0; j < n; j++) c.add(M(new THREE.ConeGeometry(.35, srand(1.6, 3.6), 5), cr[i % 3], srand(-.7, .7), srand(.5, 1), srand(-.7, .7), srand(-.5, .5), 0, srand(-.5, .5))); bake(c); const k = i % 2 ? 1 : -1, y = srand(-16, 14); c.scale.setScalar(srand(.7, 1.6)); place(c, k * (26 + y * .12), 10 + y, srand(131, 151)); c.rotation.z = k * 1.1; g.add(c); if (i < 14) { const gl = glow([0x5fe3ff, 0x8f8bff, 0x64ffc8][i % 3], 9, .35); gl.position.copy(c.position); g.add(gl); } }
    const sm = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: .26, map: T.beam(), blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(srand(5, 9), 60), sm.clone()); place(m, srand(-14, 14), 12, 133 + i * 4); m.rotation.z = srand(-.25, .1); g.add(m); shafts.push(m); }
    for (const [a, k] of [[130, 1], [152, -1]]) { const b = new THREE.Group(); for (const u of [-1.3, 1.3]) b.add(M(cyl(.13, .15, 1.7, 8), MAT.wood, u, .8, -k * .5), M(sph(.17, 8, 6), MAT.iron, u, 1.7, -k * .5)); for (let i = 0; i < 4; i++) b.add(M(rbox(2.3 - srand(0, .5), .1, .42, .03), MAT.wood, srand(-.1, .1), -.1 - i * i * .09, k * (i * .5 + .15), k * i * .16, 0, srand(-.05, .05))); bake(b); place(b, 0, baseY(a), a); g.add(b); }
    // 手前の橋は 谷へ つきだす（ここから とぶ）
    { const br = new THREE.Group(), y = baseY(130); for (let i = 0; i < 9; i++) { const o = new THREE.Group(); o.add(M(rbox(2.7 - (i === 8 ? .7 : srand(0, .15)), .16, .46, .03), MAT.wood, i === 8 ? -.3 : 0, -.09, 0, 0, i === 8 ? .14 : srand(-.03, .03), 0)); place(o, 0, y, 130.2 + i * .5); br.add(o); }
      for (const k of [-1.35, 1.35]) { for (const s of [130.2, 132.2, 134.3]) { const o = new THREE.Group(); o.add(M(cyl(.09, .11, 1.3, 8), MAT.wood, 0, .5, 0)); place(o, k, y, s); br.add(o); } const rope = new THREE.Group(); rope.add(M(cyl(.035, .035, 4.1, 6), MAT.bone, 0, 0, 0, Math.PI / 2)); place(rope, k, y + 1.05, 132.25); br.add(rope); }
      area(100, 164).add(br); }
    // かんばん
    { const t = tex('kaze', 512, (c, S) => { c.fillStyle = '#e8c88c'; c.fillRect(0, 0, S, S); c.strokeStyle = '#4a2410'; c.lineWidth = 16; c.strokeRect(12, 12, S - 24, S - 24); c.fillStyle = '#4a2410'; c.textAlign = 'center'; c.font = '900 82px "BIZ UDPGothic",sans-serif'; c.fillText('ぺらぺらで', S / 2, 165); c.fillText('風にのれ！', S / 2, 290); c.font = '900 56px "BIZ UDPGothic",sans-serif'; c.fillStyle = '#a02818'; c.fillText('そのままは 落ちる', S / 2, 420); }); const sg = new THREE.Group(); sg.add(M(cyl(.1, .12, 1.8, 8), MAT.wood, 0, .9, 0), M(rbox(2.1, 1.7, .12, .04), std(0xffffff, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35 }), 0, 2.2, 0)); place(sg, -2.9, baseY(127.6), 127.6, Math.PI - .2); area(100, 140).add(sg); } }
  // 広間：柱・シャンデリア・旗・石像
  const eyesHall = []; { const g = area(160, 200); for (const s of [170, 176, 184, 190]) for (const k of [-1, 1]) { const p = new THREE.Group(); p.add(M(rbox(1.5, .7, 1.5, .1), MAT.stone, 0, .35, 0), M(cyl(.5, .58, 7.4, 14), MAT.stone, 0, 4.2, 0), M(rbox(1.5, .7, 1.5, .15), MAT.stone, 0, 8, 0), M(new THREE.TorusGeometry(.56, .08, 6, 20), MAT.gold, 0, 1, 0, Math.PI / 2)); bake(p); place(p, k * 8.6, 9, s); g.add(p); }
    for (const s of [173, 187]) { const c = new THREE.Group(); c.add(M(new THREE.TorusGeometry(1.5, .08, 6, 26), MAT.gold, 0, 0, 0, Math.PI / 2), M(cyl(.03, .03, 4, 5), MAT.iron, 0, 2, 0), M(sph(.24), MAT.gold)); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.add(M(cyl(.05, .05, .3, 6), MAT.bone, Math.cos(a) * 1.5, .2, Math.sin(a) * 1.5), M(new THREE.ConeGeometry(.05, .18, 5), MAT.flame, Math.cos(a) * 1.5, .44, Math.sin(a) * 1.5)); c.add(M(cyl(.025, .025, 1.5, 4), MAT.gold, Math.cos(a) * .75, 0, Math.sin(a) * .75, Math.PI / 2, 0, a - Math.PI / 2)); } bake(c); const gl = glow(0xffb060, 6.5, .4); c.add(gl); place(c, 0, 18, s); g.add(c); }
    const bn = tex('banner', 256, (c, S) => { c.fillStyle = '#7e1a28'; c.fillRect(0, 0, S, S); c.strokeStyle = '#e0ae4a'; c.lineWidth = 10; c.strokeRect(14, 14, S - 28, S - 28); c.fillStyle = '#e0ae4a'; c.beginPath(); c.arc(S / 2, 112, 48, 0, 7); c.fill(); c.fillRect(S / 2 - 26, 146, 52, 34); c.fillStyle = '#7e1a28'; for (const k of [-1, 1]) { c.beginPath(); c.arc(S / 2 + 19 * k, 112, 13, 0, 7); c.fill(); } for (let i = -1; i < 2; i++) c.fillRect(S / 2 + i * 15 - 2, 154, 4, 28); }); const bm = std(0xffffff, { map: bn, side: THREE.DoubleSide }); for (const s of [173, 180, 187]) for (const k of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 3.6), bm); place(p, k * 9.88, 15, s + 3.4 * (s === 180 ? 0 : k * 0), k * Math.PI / 2 + Math.PI); g.add(p); } }
  // ---- 空 ----
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, sun: { value: 1 }, dir: { value: V(-.35, .2, .9).normalize() } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,dir;uniform float sun;varying vec3 d;void main(){vec3 n=normalize(d);float h=clamp(n.y*1.6+.12,0.,1.);vec3 c=mix(b,a,pow(h,.7));float s=max(dot(n,dir),0.);c+=sun*(vec3(1.,.75,.4)*pow(s,18.)*.5+vec3(1.,.9,.7)*smoothstep(.9965,.998,s)*1.4);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  return { areas, torches, flames, face, eyeMat, eyeGlow, sky, shafts, area };
}
// 場所ごとの色あい [s, 空上, 空下, 霧, 霧近, 霧遠, 天光, 地光, 環境光, 太陽色, 太陽, 露出]
const MOOD = [
  [-20, 0x3f7fc4, 0xffc27d, 0xf0ab72, 30, 130, 0xffe3c0, 0xb06a40, 1.5, 0xffd9a0, 3.1, 1],
  [22, 0x3f7fc4, 0xffc27d, 0xe09a64, 26, 110, 0xffe3c0, 0xa06038, 1.35, 0xffd29a, 2.8, 1],
  [31, 0x1a1012, 0x2a1814, 0x1c1210, 12, 58, 0x9db0d8, 0x5a3626, .95, 0xffc692, 1.15, 1.1],
  [94, 0x1a1012, 0x2a1814, 0x1d1412, 14, 60, 0x9db0d8, 0x5a3626, .95, 0xffc692, 1.2, 1.1],
  [100, 0x141318, 0x201c22, 0x1c191e, 18, 70, 0xb4bce0, 0x5c463a, 1.05, 0xffd6a8, 1.5, 1.1],
  [122, 0x1c2446, 0x2c3a68, 0x242c4c, 22, 90, 0xb4bce0, 0x4c4a5a, 1.1, 0xe6dcff, 1.6, 1.1],
  [130, 0x7fa8f0, 0x243270, 0x4468b0, 26, 115, 0xd8ecff, 0x5068b0, 2.3, 0xf0f6ff, 3, 1.15],
  [150, 0x7fa8f0, 0x243270, 0x4468b0, 26, 115, 0xd8ecff, 0x5068b0, 2.3, 0xf0f6ff, 3, 1.15],
  [160, 0x1a1012, 0x2a1814, 0x1e1418, 16, 62, 0xa8a4d8, 0x5a3634, 1, 0xffc692, 1.2, 1.1],
  [168, 0x120a14, 0x1c1018, 0x20121e, 22, 80, 0xc4acd8, 0x6a3a3a, 1.2, 0xffd0a0, 1.7, 1.12],
  [230, 0x120a14, 0x1c1018, 0x20121e, 22, 80, 0xd4bcd8, 0x7a4a3a, 1.35, 0xffd890, 2, 1.12]];
const c1 = new THREE.Color(), c2 = new THREE.Color();
export function mood(s, o) {
  let i = 1; while (i < MOOD.length - 1 && s > MOOD[i][0]) i++; const A = MOOD[i - 1], B = MOOD[i], k = clamp((s - A[0]) / (B[0] - A[0]), 0, 1), C = (n, t) => t.copy(c1.set(A[n])).lerp(c2.set(B[n]), k), N = n => lerp(A[n], B[n], k);
  C(1, o.sky.material.uniforms.a.value); C(2, o.sky.material.uniforms.b.value); o.sky.material.uniforms.sun.value = clamp((30 - s) / 6, 0, 1); C(3, o.fog.color); o.fog.near = N(4); o.fog.far = N(5); C(6, o.hemi.color); C(7, o.hemi.groundColor); o.hemi.intensity = N(8); C(9, o.sun.color); o.sun.intensity = N(10); o.renderer.toneMappingExposure = N(11);
}
