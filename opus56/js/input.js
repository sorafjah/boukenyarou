// 左スティック＋右3ボタン＋キーボード
export class Input {
  constructor() {
    this.x = this.y = 0; this.held = { jump: 0, atk: 0, grab: 0 }; this.hit = { jump: 0, atk: 0, grab: 0 }; this.keys = new Set();
    const z = document.getElementById('stickZone'), b = document.getElementById('stickBase'), k = document.getElementById('stickKnob'); let id = null, cx, cy; const R = 52;
    const put = () => { const r = z.getBoundingClientRect(); b.style.left = cx - r.left + 'px'; b.style.top = cy - r.top + 'px'; };
    z.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { z.setPointerCapture(id); } catch (_) { } cx = e.clientX; cy = e.clientY; put(); b.classList.add('on'); });
    z.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy, d = Math.hypot(dx, dy); if (d > R) { cx += dx / d * (d - R); cy += dy / d * (d - R); put(); dx *= R / d; dy *= R / d; d = R; } k.style.transform = `translate(${dx}px,${dy}px)`; const m = Math.max(0, (d - 7) / (R - 7)); this.sx = d ? dx / d * m : 0; this.sy = d ? -dy / d * m : 0; });
    const end = e => { if (e && e.pointerId !== id) return; id = null; this.sx = this.sy = 0; k.style.transform = ''; b.style.left = b.style.top = ''; b.classList.remove('on'); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(n, end); this.sx = this.sy = 0;
    for (const [i, n] of [['btnJump', 'jump'], ['btnAtk', 'atk'], ['btnGrab', 'grab']]) { const el = document.getElementById(i); el.addEventListener('pointerdown', e => { e.preventDefault(); this.press(n); el.classList.add('on'); }); for (const u of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(u, () => { this.held[n] = 0; el.classList.remove('on'); }); }
    const map = { Space: 'jump', KeyJ: 'atk', KeyZ: 'atk', KeyK: 'grab', KeyX: 'grab' };
    addEventListener('keydown', e => { if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; } this.keys.add(e.code); if (map[e.code]) this.press(map[e.code]); if (/^Arrow|Space/.test(e.code) && e.target.tagName !== 'BUTTON') e.preventDefault(); });
    addEventListener('keyup', e => { this.keys.delete(e.code); if (map[e.code]) this.held[map[e.code]] = 0; });
    addEventListener('blur', () => { this.keys.clear(); this.held = { jump: 0, atk: 0, grab: 0 }; end(); });
    for (const n of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
    document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }
  press(n) { this.held[n] = 1; this.hit[n] = .13; }                       // 少し早めに押しても受けつける
  take(n) { if (this.hit[n] > 0) { this.hit[n] = 0; return true; } return false; }
  tick(dt) { for (const n in this.hit) this.hit[n] -= dt; const K = this.keys, a = (...c) => c.some(k => K.has(k)) ? 1 : 0; let x = a('ArrowRight', 'KeyD') - a('ArrowLeft', 'KeyA'), y = a('ArrowUp', 'KeyW') - a('ArrowDown', 'KeyS'); const l = Math.hypot(x, y); if (l) { x /= l; y /= l; } else { x = this.sx; y = this.sy; } this.x = x; this.y = y; }
  clear() { for (const n in this.hit) { this.hit[n] = 0; this.held[n] = 0; } }
}
