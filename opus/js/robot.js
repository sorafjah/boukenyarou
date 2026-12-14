import * as THREE from 'three';

// 主人公ロボ：テンガロンハット＋ジーパン＋赤いバンダナ
const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.2, ...opts });

export function makeRobot() {
  const root = new THREE.Group();      // 足元が原点。向きはここで回す
  const body = new THREE.Group();      // ぺらぺら・つぶれ用にスケールする
  root.add(body);

  const metal = M(0xb9c3cd, { metalness: 0.6, roughness: 0.35 });
  const metalDark = M(0x6c7682, { metalness: 0.6, roughness: 0.4 });
  const jeans = M(0x2f5fa8, { roughness: 0.9, metalness: 0 });
  const jeansDark = M(0x24497f, { roughness: 0.9, metalness: 0 });
  const leather = M(0x6b3d1c, { roughness: 0.8, metalness: 0 });
  const hatMat = M(0xb07a3e, { roughness: 0.85, metalness: 0 });
  const hatBand = M(0x3a2414, { roughness: 0.8, metalness: 0 });
  const red = M(0xd7332b, { roughness: 0.8, metalness: 0 });
  const gold = M(0xf2c14e, { metalness: 0.8, roughness: 0.3 });
  const eye = new THREE.MeshBasicMaterial({ color: 0x66f4ff });
  const visor = M(0x15181d, { roughness: 0.2, metalness: 0.5 });

  const box = (w, h, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; return m; };
  const cyl = (rt, rb, h, mat, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.castShadow = true; return m; };

  // 脚（ジーパン＋ブーツ）
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.17 * s, 0.86, 0);
    const thigh = box(0.28, 0.46, 0.3, jeans); thigh.position.y = -0.22; hip.add(thigh);
    const shin = box(0.27, 0.36, 0.29, jeansDark); shin.position.y = -0.58; hip.add(shin);
    const boot = box(0.3, 0.16, 0.42, leather); boot.position.set(0, -0.8, -0.05); hip.add(boot);
    body.add(hip); legs.push(hip);
  }
  // ベルト
  const belt = box(0.66, 0.1, 0.38, leather); belt.position.y = 0.92; body.add(belt);
  const buckle = box(0.16, 0.1, 0.04, gold); buckle.position.set(0, 0.92, -0.2); body.add(buckle);
  // ジーパンの腰まわり
  const hips = box(0.62, 0.18, 0.34, jeans); hips.position.y = 0.82; body.add(hips);

  // 胴体
  const torso = box(0.78, 0.62, 0.48, metal); torso.position.y = 1.28; body.add(torso);
  const chest = box(0.4, 0.24, 0.04, M(0xff9f1c, { emissive: 0x552200 })); chest.position.set(0, 1.34, -0.25); body.add(chest);
  const bolt1 = cyl(0.04, 0.04, 0.04, metalDark, 8); bolt1.rotation.x = Math.PI / 2; bolt1.position.set(-0.3, 1.5, -0.25); body.add(bolt1);
  const bolt2 = bolt1.clone(); bolt2.position.x = 0.3; body.add(bolt2);

  // バンダナ
  const scarf = cyl(0.27, 0.32, 0.12, red); scarf.position.y = 1.64; body.add(scarf);
  const knot = box(0.16, 0.14, 0.06, red); knot.position.set(0.0, 1.56, -0.28); knot.rotation.z = 0.8; body.add(knot);

  // 頭
  const headG = new THREE.Group(); headG.position.y = 1.7; body.add(headG);
  const head = box(0.56, 0.44, 0.5, metal); head.position.y = 0.24; headG.add(head);
  const vis = box(0.46, 0.16, 0.04, visor); vis.position.set(0, 0.27, -0.26); headG.add(vis);
  const eyes = [];
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), eye); e.position.set(0.11 * s, 0.27, -0.285); headG.add(e); eyes.push(e); }
  const ear1 = cyl(0.08, 0.08, 0.06, metalDark, 12); ear1.rotation.z = Math.PI / 2; ear1.position.set(-0.31, 0.24, 0); headG.add(ear1);
  const ear2 = ear1.clone(); ear2.position.x = 0.31; headG.add(ear2);

  // テンガロンハット
  const hat = new THREE.Group(); hat.position.set(0, 0.47, 0.02); hat.rotation.x = -0.08; headG.add(hat);
  const brim = cyl(0.62, 0.62, 0.05, hatMat, 28); brim.scale.set(1, 1, 0.82); hat.add(brim);
  // つばのそり上がり（左右）
  for (const s of [-1, 1]) { const curl = cyl(0.16, 0.16, 0.05, hatMat, 14); curl.scale.set(1, 1, 2.6); curl.position.set(0.52 * s, 0.07, 0); curl.rotation.z = 0.7 * s; hat.add(curl); }
  const crown = cyl(0.27, 0.33, 0.34, hatMat, 20); crown.position.y = 0.19; crown.scale.set(1, 1, 0.85); hat.add(crown);
  const dent = box(0.06, 0.08, 0.36, M(0x8f5f2c, { roughness: 0.9, metalness: 0 })); dent.position.y = 0.34; hat.add(dent);
  const band = cyl(0.335, 0.335, 0.07, hatBand, 20); band.position.y = 0.06; band.scale.set(1, 1, 0.85); hat.add(band);

  // 腕
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.5 * s, 1.5, 0);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), metalDark); pad.castShadow = true; sh.add(pad);
    const up = box(0.18, 0.36, 0.18, metal); up.position.y = -0.2; sh.add(up);
    const lo = box(0.17, 0.3, 0.17, metalDark); lo.position.y = -0.5; sh.add(lo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), metal); hand.castShadow = true; hand.position.y = -0.7; sh.add(hand);
    body.add(sh); arms.push(sh);
  }
  // 右手のもちもの置き場
  const handSlot = new THREE.Group(); handSlot.position.y = -0.72; arms[1].add(handSlot);

  // 武器モデル
  const weapons = {
    sword: (() => {
      const g = new THREE.Group();
      const blade = box(0.08, 1.0, 0.03, M(0xe8eef5, { metalness: 0.9, roughness: 0.15 })); blade.position.y = 0.62; g.add(blade);
      const guard = box(0.34, 0.06, 0.1, gold); guard.position.y = 0.1; g.add(guard);
      const grip = box(0.07, 0.22, 0.07, leather); g.add(grip);
      g.rotation.x = -Math.PI / 2; return g;
    })(),
    axe: (() => {
      const g = new THREE.Group();
      const handle = box(0.07, 1.0, 0.07, leather); handle.position.y = 0.4; g.add(handle);
      const head = box(0.5, 0.36, 0.06, M(0xcfd6de, { metalness: 0.85, roughness: 0.25 })); head.position.set(0.18, 0.8, 0); g.add(head);
      g.rotation.x = -Math.PI / 2; return g;
    })(),
    bazooka: (() => {
      const g = new THREE.Group();
      const tube = cyl(0.13, 0.13, 1.2, M(0x4f6b2f, { roughness: 0.7 })); tube.rotation.x = Math.PI / 2; g.add(tube);
      const mouth = cyl(0.17, 0.15, 0.16, metalDark); mouth.rotation.x = Math.PI / 2; mouth.position.z = -0.62; g.add(mouth);
      const grip = box(0.08, 0.2, 0.1, leather); grip.position.set(0, -0.15, 0.05); g.add(grip);
      g.position.set(0, 0.05, -0.05); return g;
    })(),
  };
  for (const k in weapons) { weapons[k].visible = false; handSlot.add(weapons[k]); }

  // 足元の丸い影（どこに着地するか分かりやすく）
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2;

  return { root, body, legs, arms, headG, hat, eyes, weapons, blob, torso };
}

// ガイコツ（バラバラになって、また組み上がる）
export function makeSkeleton() {
  const bone = M(0xf1ead6, { roughness: 0.7, metalness: 0 });
  const dark = new THREE.MeshBasicMaterial({ color: 0x1a0d05 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xff4a2a });
  const root = new THREE.Group();
  const parts = [];
  const add = (mesh, x, y, z, parent = root) => { mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); parts.push(mesh); return mesh; };
  const box = (w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bone);

  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.14 * s, 0.85, 0); root.add(hip);
    add(box(0.1, 0.8, 0.1), 0, -0.42, 0, hip);
    add(box(0.16, 0.08, 0.26), 0, -0.82, -0.05, hip);
    legs.push(hip);
  }
  add(box(0.4, 0.12, 0.2), 0, 0.88, 0);                 // こし
  add(box(0.07, 0.5, 0.07), 0, 1.15, 0);                // せぼね
  for (let i = 0; i < 3; i++) add(box(0.5 - i * 0.06, 0.06, 0.3), 0, 1.15 + i * 0.13, 0); // ろっこつ
  const skull = new THREE.Group(); skull.position.set(0, 1.62, 0); root.add(skull);
  const cran = add(new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), bone), 0, 0.08, 0, skull);
  const jaw = add(box(0.26, 0.08, 0.22), 0, -0.12, -0.03, skull);
  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), dark); socket.position.set(0.09 * s, 0.08, -0.19); skull.add(socket);
    const g = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), glow); g.position.set(0.09 * s, 0.08, -0.235); skull.add(g);
  }
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.3 * s, 1.45, 0); root.add(sh);
    add(box(0.08, 0.7, 0.08), 0, -0.35, 0, sh);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), bone), 0, -0.72, 0, sh);
    arms.push(sh);
  }
  // 右手の骨こんぼう
  const club = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.6, 8), bone);
  club.rotation.x = -Math.PI / 2; club.position.set(0, -0.72, -0.25); arms[1].add(club); parts.push(club); club.castShadow = true;

  // バラバラ用：元の位置を覚えておく
  for (const p of parts) { p.userData.home = { parent: p.parent, pos: p.position.clone(), rot: p.rotation.clone() }; }
  return { root, parts, legs, arms, skull, jaw };
}
