// ロボ・ガイコツ・甲冑。からだ全体が「紙」になってたわむ仕掛けは paper() にある
import { THREE, V, M, T, std, tx, bake, box, rbox, cyl, sph, lerp } from './util.js';

export function paper(mats, rim = 0xffffff, rimK = .35) {
  const u = { uOrg: { value: V() }, uUp: { value: V(0, 1, 0) }, uNrm: { value: V(0, 0, 1) }, uT: { value: 0 }, uAmp: { value: 0 }, uCurl: { value: 0 }, uRim: { value: new THREE.Color(rim).multiplyScalar(rimK) }, uFlash: { value: 0 } };
  for (const m of mats) m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'uniform vec3 uOrg,uUp,uNrm;uniform float uT,uAmp,uCurl;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 wpB=modelMatrix*vec4(transformed,1.0);float hB=dot(wpB.xyz-uOrg,uUp);
      wpB.xyz+=uNrm*(sin(hB*2.7+uT*8.0)*uAmp*(.25+abs(hB)*.5)+uCurl*hB*hB);
      vec4 mvPosition=viewMatrix*wpB;gl_Position=projectionMatrix*mvPosition;`);
    sh.fragmentShader = 'uniform vec3 uRim;uniform float uFlash;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      float rB=pow(1.0-saturate(dot(normalize(normal),normalize(vViewPosition))),3.0);
      outgoingLight+=uRim*rB;outgoingLight=mix(outgoingLight,vec3(1.0,.95,.85),uFlash);
      #include <opaque_fragment>`);
  };
  return u;
}
export function syncPaper(c, t) { const b = c.body, u = c.pap; b.updateWorldMatrix(true, false); const e = b.matrixWorld.elements; u.uOrg.value.set(e[12], e[13], e[14]); u.uUp.value.set(e[4], e[5], e[6]).normalize(); u.uNrm.value.set(e[8], e[9], e[10]).normalize(); u.uT.value = t; }

const joint = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
function makeHat(mat, band, gold) {
  const h = new THREE.Group();
  // つば：左右がくるっと上がり、前後は少し下がる
  const g = new THREE.CylinderGeometry(.6, .6, .035, 40, 5); const pr = new THREE.RingGeometry(.02, .62, 40, 7); pr.rotateX(-Math.PI / 2);
  const bend = q => { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) + Math.pow(Math.abs(x) / .6, 2.4) * .27 - Math.pow(Math.abs(z) / .6, 2) * .07); p.setX(i, x * (1 - Math.pow(Math.abs(x) / .6, 3) * .1)); p.setZ(i, z * 1.08); } q.computeVertexNormals(); return q; };
  const under = bend(pr.clone()); { const ix = under.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = a; } under.computeVertexNormals(); under.translate(0, -.03, 0); }
  h.add(M(bend(pr), mat), M(under, mat));
  // 山：てっぺんのへこみ
  const cr = new THREE.CylinderGeometry(.24, .32, .36, 26, 5, false); const p = cr.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), k = Math.max(0, y / .18); p.setY(i, y - k * Math.max(0, .1 - Math.abs(x) * .55) * 1.1 + k * .03 * Math.sign(-z)); p.setX(i, x * (1 - (z > 0 ? k * .28 * (z / .3) : 0))); }
  cr.computeVertexNormals(); h.add(M(cr, mat, 0, .18, 0));
  h.add(M(cyl(.325, .332, .075, 26), band, 0, .05, 0), M(new THREE.TorusGeometry(.6, .018, 5, 40), band, 0, -9, 0));
  h.add(M(cyl(.05, .05, .02, 5), gold, 0, .055, .33, Math.PI / 2));
  h.children.splice(4, 1);
  return bake(h);
}
export function makeRobot() {
  const steel = std(0xd9cfbd, { map: T.scuff(), metalness: .55, roughness: .42 }), dark = std(0x4d5560, { metalness: .75, roughness: .4 }), teal = std(0x2f9c95, { map: T.scuff(), metalness: .45, roughness: .4 });
  const jean = std(0x3b66b0, { map: T.denim(), roughness: .95 }), jeanD = std(0x2a4d8c, { map: T.denim(), roughness: .95 }), stitch = std(0xe09a3e), leather = std(0x7a4320, { roughness: .6 }), sole = std(0x2c1a10);
  const hatM = std(0xb87c42, { roughness: .8 }), band = std(0x4a2513, { roughness: .6 }), red = std(0xdd3b2c, { roughness: .8, side: THREE.DoubleSide }), gold = std(0xf6c445, { metalness: .85, roughness: .28 }), black = std(0x0e1116, { roughness: .12, metalness: .3 });
  const eyeM = std(0x000000, { emissive: 0x6ff6ff, emissiveIntensity: 1.7 }), core = std(0x000000, { emissive: 0xff9a2e, emissiveIntensity: 1.5 });
  const mats = [steel, dark, teal, jean, jeanD, stitch, leather, sole, hatM, band, red, gold, black, eyeM, core];
  const root = new THREE.Group(), body = joint(root, 0, 0, 0), hips = joint(body, 0, .9, 0);
  // こし（ジーパン）
  hips.add(M(rbox(.58, .28, .36, .1), jean, 0, .02, 0), M(rbox(.61, .09, .39, .03), leather, 0, .16, 0), M(rbox(.17, .12, .04, .02), gold, 0, .16, .205), M(rbox(.17, .15, .02, .01), jeanD, -.16, 0, -.185), M(rbox(.17, .15, .02, .01), jeanD, .16, 0, -.185), M(box(.15, .012, .022), stitch, -.16, .045, -.19), M(box(.15, .012, .022), stitch, .16, .045, -.19));
  const legs = [-1, 1].map(k => {
    const th = joint(hips, .165 * k, -.05, 0);
    th.add(M(sph(.145), jean), M(cyl(.145, .125, .34), jean, 0, -.19, 0), M(box(.012, .32, .012), stitch, .14 * k, -.19, 0));
    const sh = joint(th, 0, -.39, 0);
    sh.add(M(sph(.125), jean), M(rbox(.15, .13, .05, .02), jeanD, 0, 0, .105), M(cyl(.125, .15, .26), jean, 0, -.13, 0), M(cyl(.158, .158, .06), jeanD, 0, -.25, 0));
    const ft = joint(sh, 0, -.33, 0);
    ft.add(M(cyl(.115, .105, .12), leather, 0, .02, 0), M(rbox(.21, .13, .4, .06), leather, 0, -.06, .07), M(rbox(.215, .035, .4, .015), sole, 0, -.125, .075), M(box(.17, .06, .1), sole, 0, -.115, -.09), M(new THREE.TorusGeometry(.04, .014, 5, 8), gold, 0, -.03, -.17, 0, Math.PI / 2, 0));
    return { th, sh, ft };
  });
  // どう
  const chest = joint(hips, 0, .2, 0);
  chest.add(M(cyl(.17, .2, .14), dark, 0, .04, 0), M(rbox(.7, .46, .46, .14, 3), steel, 0, .33, 0), M(rbox(.46, .25, .06, .03), teal, 0, .36, .215), M(cyl(.075, .075, .04, 20), dark, 0, .36, .25, Math.PI / 2), M(cyl(.052, .052, .05, 20), core, 0, .36, .254, Math.PI / 2));
  for (const x of [-1, 1]) { chest.add(M(sph(.024, 8, 6), dark, .28 * x, .48, .215), M(sph(.024, 8, 6), dark, .28 * x, .2, .215), M(cyl(.055, .065, .24), dark, .15 * x, .36, -.26), M(cyl(.035, .035, .06), sole, .15 * x, .5, -.26)); }
  chest.add(M(rbox(.5, .3, .08, .03), teal, 0, .34, -.215));
  // バンダナ
  const nk = joint(chest, 0, .58, 0); nk.add(M(cyl(.11, .13, .14), dark, 0, 0, 0), M(new THREE.TorusGeometry(.18, .075, 8, 20), red, 0, 0, .01, Math.PI / 2));
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-.2, .02, .17, .2, .02, .17, 0, -.24, .27], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2)); tri.computeVertexNormals(); nk.add(M(tri, red));
  const tails = [-1, 1].map(k => { const t = joint(nk, .04 * k, 0, -.2); const g = new THREE.PlaneGeometry(.1, .34, 1, 3); g.translate(0, -.17, 0); t.add(M(g, red)); t.rotation.set(.5, 0, .25 * k); return t; });
  // あたま
  const head = joint(nk, 0, .1, 0);
  head.add(M(rbox(.52, .43, .46, .13, 3), steel, 0, .22, 0), M(rbox(.44, .2, .06, .05), black, 0, .25, .215), M(rbox(.24, .035, .03, .012), dark, 0, .085, .23));
  for (const x of [-1, 1]) head.add(M(cyl(.09, .1, .07, 18), teal, .285 * x, .22, 0, 0, 0, Math.PI / 2), M(sph(.035, 8, 6), gold, .325 * x, .22, 0));
  const eyes = [-1, 1].map(k => { const e = M(new THREE.CapsuleGeometry(.036, .05, 4, 10), eyeM, .1 * k, .25, .245); e.userData.keep = 1; head.add(e); return e; });
  const hatSlot = joint(head, 0, .44, -.01), hat = makeHat(hatM, band, gold); hatSlot.add(hat); hat.rotation.x = -.1;
  // うで
  const arms = [-1, 1].map(k => {
    const up = joint(chest, .42 * k, .47, 0);
    up.add(M(sph(.15), teal), M(cyl(.075, .075, .26), dark, 0, -.17, 0));
    const lo = joint(up, 0, -.3, 0);
    lo.add(M(sph(.085), dark), M(cyl(.095, .125, .24), steel, 0, -.15, 0), M(cyl(.13, .13, .045), teal, 0, -.25, 0));
    const hand = joint(lo, 0, -.33, 0);
    hand.add(M(rbox(.17, .15, .17, .05), dark), M(rbox(.045, .1, .06, .02), dark, -.09 * k, -.01, .05));
    for (const f of [-1, 0, 1]) hand.add(M(rbox(.045, .12, .06, .018), dark, .052 * f, -.09, .04, -.35));
    return { up, lo, hand };
  });
  const slot = joint(arms[1].hand, 0, -.02, .03);
  // けん
  const sword = new THREE.Group(), blade = std(0xe9f2ff, { metalness: .9, roughness: .16, emissive: 0x335577, emissiveIntensity: .35 }); mats.push(blade);
  const bg = new THREE.BoxGeometry(.13, 1.05, .035, 2, 6, 1); { const p = bg.attributes.position; for (let i = 0; i < p.count; i++) { if (Math.abs(p.getX(i)) > .05) p.setZ(i, p.getZ(i) * .2); if (p.getY(i) > .5) { p.setX(i, 0); p.setY(i, .62); } } bg.computeVertexNormals(); }
  sword.add(M(bg, blade, 0, .68, 0), M(rbox(.36, .07, .09, .03), gold, 0, .13, 0), M(cyl(.032, .032, .22), leather, 0, 0, 0), M(sph(.05, 10, 8), gold, 0, -.13, 0));
  bake(sword); sword.rotation.x = Math.PI / 2; sword.visible = false; sword.userData.keep = 1;
  for (const j of [hips]) bake(j);
  slot.add(sword);
  root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { root, body, hips, chest, nk, head, legs, arms, eyes, hat, hatSlot, hatM, tails, sword, core, pap: paper(mats, 0xffd9a8, .6), baseHip: .9 };
}

export function makeSkeleton() {
  const bone = std(0xf0e6cc, { map: T.scuff(), roughness: .7 }), dk = std(0x140c08), eye = std(0, { emissive: 0xff5a26, emissiveIntensity: 2.4 }), cloth = std(0x7c2436, { side: THREE.DoubleSide }), iron = std(0x8b8f96, { metalness: .8, roughness: .45 });
  const root = new THREE.Group(), body = joint(root, 0, 0, 0), hips = joint(body, 0, .86, 0);
  hips.add(M(rbox(.36, .14, .2, .05), bone), M(rbox(.42, .26, .24, .04), cloth, 0, -.07, 0));
  const legs = [-1, 1].map(k => { const th = joint(hips, .13 * k, -.05, 0); th.add(M(cyl(.04, .04, .36, 8), bone, 0, -.19, 0), M(sph(.065, 8, 6), bone, 0, -.01, 0)); const sh = joint(th, 0, -.38, 0); sh.add(M(sph(.06, 8, 6), bone), M(cyl(.035, .035, .34, 8), bone, 0, -.18, 0)); const ft = joint(sh, 0, -.37, 0); ft.add(M(rbox(.12, .07, .27, .03), bone, 0, -.02, .06)); return { th, sh, ft }; });
  const chest = joint(hips, 0, .1, 0); chest.add(M(cyl(.045, .05, .5, 8), bone, 0, .22, -.04));
  for (let i = 0; i < 4; i++) { const r = new THREE.TorusGeometry(.2 - Math.abs(i - 1.6) * .025, .027, 6, 16, Math.PI * 1.75); chest.add(M(r, bone, 0, .16 + i * .105, 0, Math.PI / 2 + .12, 0, Math.PI / 2 + Math.PI * .125)); }
  chest.add(M(rbox(.46, .07, .1, .03), bone, 0, .52, -.02));
  const nk = joint(chest, 0, .6, 0), head = joint(nk, 0, .04, 0);
  head.add(M(sph(.23, 18, 14), bone, 0, .2, 0), M(rbox(.27, .15, .22, .05), bone, 0, .06, .08), M(sph(.07, 10, 8), dk, -.09, .19, .185), M(sph(.07, 10, 8), dk, .09, .19, .185), M(sph(.03, 8, 6), eye, -.09, .19, .245), M(sph(.03, 8, 6), eye, .09, .19, .245), M(rbox(.05, .06, .03, .01), dk, 0, .11, .2));
  for (let i = -2; i <= 2; i++) head.add(M(box(.012, .06, .02), dk, i * .045, .035, .185));
  const jaw = joint(head, 0, .02, .02); jaw.add(M(rbox(.23, .07, .2, .03), bone, 0, -.04, .06));
  const arms = [-1, 1].map(k => { const up = joint(chest, .27 * k, .5, 0); up.add(M(sph(.06, 8, 6), bone), M(cyl(.033, .033, .3, 8), bone, 0, -.16, 0)); const lo = joint(up, 0, -.32, 0); lo.add(M(sph(.05, 8, 6), bone), M(cyl(.03, .03, .28, 8), bone, 0, -.15, 0)); const hand = joint(lo, 0, -.31, 0); hand.add(M(rbox(.09, .11, .09, .03), bone)); return { up, lo, hand }; });
  const w = new THREE.Group(); w.add(M(cyl(.025, .025, .2, 8), dk), M(rbox(.24, .05, .07, .02), iron, 0, .1, 0)); const sb = new THREE.TorusGeometry(.7, .04, 4, 14, 1.15); sb.scale(1, 1, .35); w.add(M(sb, iron, -.7, .12, 0)); w.rotation.x = Math.PI / 2; arms[1].hand.add(w);
  const mats = [bone, dk, eye, cloth, iron]; bake(root);
  return { root, body, hips, chest, nk, head, jaw, legs, arms, pap: paper(mats, 0xffb27a, .45), baseHip: .86 };
}

export function makeKnight() {
  const arm = std(0x8d97a8, { map: T.scuff(), metalness: .85, roughness: .34 }), dk = std(0x2b3040, { metalness: .7, roughness: .5 }), gold = std(0xd9a441, { metalness: .85, roughness: .3 }), red = std(0xb3202c, { side: THREE.DoubleSide }), eye = std(0, { emissive: 0xff3048, emissiveIntensity: 2.6 });
  const root = new THREE.Group(), body = joint(root, 0, 0, 0), hips = joint(body, 0, 1.12, 0);
  hips.add(M(rbox(.62, .24, .44, .08), dk)); for (let i = -1; i <= 1; i++) hips.add(M(rbox(.24, .32, .06, .02), arm, i * .22, -.13, .22 - Math.abs(i) * .03, -.12), M(rbox(.24, .32, .06, .02), arm, i * .22, -.13, -.22, .12));
  const legs = [-1, 1].map(k => { const th = joint(hips, .2 * k, -.06, 0); th.add(M(cyl(.17, .15, .42), arm, 0, -.22, 0)); const sh = joint(th, 0, -.48, 0); sh.add(M(sph(.16), gold), M(cyl(.14, .17, .4), arm, 0, -.23, 0)); const ft = joint(sh, 0, -.46, 0); ft.add(M(rbox(.27, .15, .48, .05), dk, 0, -.03, .08)); return { th, sh, ft }; });
  const chest = joint(hips, 0, .12, 0); chest.add(M(rbox(.92, .7, .62, .2, 3), arm, 0, .42, 0), M(rbox(.1, .62, .05, .02), gold, 0, .42, .3), M(rbox(.6, .09, .05, .02), gold, 0, .54, .3));
  const cape = joint(chest, 0, .72, -.33); { const g = new THREE.PlaneGeometry(.9, 1.35, 4, 5); g.translate(0, -.67, 0); cape.add(M(g, red)); } cape.rotation.x = .18;
  const nk = joint(chest, 0, .8, 0), head = joint(nk, 0, .02, 0); head.add(M(cyl(.25, .27, .42, 18), arm, 0, .2, 0), M(sph(.25, 18, 10), arm, 0, .4, 0), M(rbox(.4, .07, .1, .02), dk, 0, .27, .2), M(rbox(.045, .4, .06, .02), gold, 0, .22, .255), M(sph(.032, 8, 6), eye, -.1, .27, .25), M(sph(.032, 8, 6), eye, .1, .27, .25));
  for (let i = 0; i < 6; i++) head.add(M(sph(.1 - i * .006, 8, 6), red, 0, .66 - i * .04 - i * i * .012, .12 - i * .1));
  const arms = [-1, 1].map(k => { const up = joint(chest, .56 * k, .66, 0); up.add(M(sph(.24), arm), M(new THREE.TorusGeometry(.2, .03, 6, 18), gold, .02 * k, -.06, 0, Math.PI / 2), M(cyl(.11, .11, .34), dk, 0, -.24, 0)); const lo = joint(up, 0, -.4, 0); lo.add(M(cyl(.13, .15, .36), arm, 0, -.18, 0)); const hand = joint(lo, 0, -.42, 0); hand.add(M(rbox(.21, .19, .21, .05), dk)); return { up, lo, hand }; });
  const sh = joint(arms[0].lo, -.16, -.2, .1); { const s = new THREE.Shape(); s.moveTo(-.42, .55); s.quadraticCurveTo(0, .7, .42, .55); s.quadraticCurveTo(.46, -.25, 0, -.72); s.quadraticCurveTo(-.46, -.25, -.42, .55); const g = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }); const g2 = g.clone(); g2.scale(.78, .78, 1.2); sh.add(M(g, gold), M(g2, red, 0, 0, .03), M(sph(.13), gold, 0, .02, .14)); }
  const w = new THREE.Group(); w.add(M(cyl(.04, .04, .4, 8), dk), M(rbox(.5, .09, .12, .03), gold, 0, .2, 0), M(rbox(.17, 1.5, .05, .02), arm, 0, .98, 0)); w.rotation.x = Math.PI / 2; arms[1].hand.add(w);
  bake(root);
  return { root, body, hips, chest, nk, head, legs, arms, cape, shield: sh, pap: paper([arm, dk, gold, red, eye], 0xa8c8ff, .5), baseHip: 1.12 };
}
export const setA = (a, up, lo, z = 0, k = 1) => { a.up.rotation.x = lerp(a.up.rotation.x, up, k); a.lo.rotation.x = lerp(a.lo.rotation.x, lo, k); a.up.rotation.z = lerp(a.up.rotation.z, z, k); };
export const setL = (l, th, sh, ft = 0, k = 1) => { l.th.rotation.x = lerp(l.th.rotation.x, th, k); l.sh.rotation.x = lerp(l.sh.rotation.x, sh, k); l.ft.rotation.x = lerp(l.ft.rotation.x, ft, k); };
