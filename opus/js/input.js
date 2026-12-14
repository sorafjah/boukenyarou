// 入力：
//  action モード … 左のアナログスティック（浮動式）＋ 右の3ボタン ＋ キーボード
//  tap モード    … 画面どこでもタップ／スワイプ ＋ キーボード（スペース＝タップ、やじるし＝スワイプ）
export class Input {
  constructor() {
    this.mode = 'action';
    this.mx = 0; this.my = 0;
    this.jump = false; this.atk = false; this.grab = false;
    this._pressed = { jump: false, atk: false, grab: false };
    this.keys = new Set();
    this.stickId = null;
    this.onTap = null; this.onSwipe = null;   // tap モード用
    this.base = document.getElementById('stickBase');
    this.knob = document.getElementById('stickKnob');
    this.zone = document.getElementById('stickZone');
    this._initStick();
    this._initButtons();
    this._initGestures();
    this._initKeys();
    document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
    document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
    document.addEventListener('contextmenu', e => e.preventDefault());
  }
  setMode(m) {
    this.mode = m;
    document.getElementById('touch').classList.toggle('hidden', m !== 'action');
    document.getElementById('tapZone').classList.toggle('hidden', m !== 'tap');
    this.mx = this.my = 0;
    document.body.classList.toggle('actionMode', m === 'action');
  }
  _initStick() {
    const R = 55;
    const setKnob = (dx, dy) => { this.knob.style.transform = `translate(${dx}px,${dy}px)`; };
    const start = e => {
      e.preventDefault();
      if (this.stickId !== null) return;
      const t = e.changedTouches ? e.changedTouches[0] : e;
      this.stickId = e.changedTouches ? t.identifier : 'mouse';
      const r = this.zone.getBoundingClientRect();
      this.cx = t.clientX; this.cy = t.clientY;
      this.base.style.left = (t.clientX - r.left) + 'px';
      this.base.style.top = (t.clientY - r.top) + 'px';
    };
    const move = e => {
      if (this.stickId === null) return;
      let t = null;
      if (e.changedTouches) { for (const c of e.changedTouches) if (c.identifier === this.stickId) t = c; }
      else if (this.stickId === 'mouse') t = e;
      if (!t) return;
      e.preventDefault();
      let dx = t.clientX - this.cx, dy = t.clientY - this.cy;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        const over = d - R;
        this.cx += dx / d * over; this.cy += dy / d * over;
        const r = this.zone.getBoundingClientRect();
        this.base.style.left = (this.cx - r.left) + 'px';
        this.base.style.top = (this.cy - r.top) + 'px';
        dx = dx / d * R; dy = dy / d * R;
      }
      setKnob(dx, dy);
      const dead = 8;
      const m = Math.max(0, Math.min(1, (Math.hypot(dx, dy) - dead) / (R - dead)));
      const a = Math.atan2(dy, dx);
      this.mx = Math.cos(a) * m; this.my = Math.sin(a) * m;
    };
    const end = e => {
      if (this.stickId === null) return;
      if (e.changedTouches) {
        let hit = false; for (const c of e.changedTouches) if (c.identifier === this.stickId) hit = true;
        if (!hit) return;
      }
      this.stickId = null; this.mx = 0; this.my = 0; setKnob(0, 0);
      this.base.style.left = ''; this.base.style.top = '';
    };
    this.zone.addEventListener('touchstart', start, { passive: false });
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    this.zone.addEventListener('mousedown', start);
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
  }
  _initButtons() {
    const bind = (id, key) => {
      const el = document.getElementById(id);
      const down = e => { e.preventDefault(); if (!this[key]) this._pressed[key] = true; this[key] = true; el.classList.add('on'); };
      const up = e => { e.preventDefault(); this[key] = false; el.classList.remove('on'); };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up, { passive: false });
      el.addEventListener('touchcancel', up, { passive: false });
      el.addEventListener('mousedown', down);
      el.addEventListener('mouseup', up);
      el.addEventListener('mouseleave', up);
    };
    bind('btnJump', 'jump'); bind('btnAtk', 'atk'); bind('btnGrab', 'grab');
  }
  _initGestures() {
    const z = document.getElementById('tapZone');
    const st = new Map();
    const down = (id, x, y) => st.set(id, { x, y, t: performance.now(), done: false });
    const moveG = (id, x, y) => {
      const s = st.get(id); if (!s || s.done) return;
      const dx = x - s.x, dy = y - s.y;
      if (Math.hypot(dx, dy) > 34) {
        s.done = true;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        this.onSwipe && this.onSwipe(dir);
      }
    };
    const up = (id) => {
      const s = st.get(id); st.delete(id); if (!s || s.done) return;
      if (performance.now() - s.t < 500) this.onTap && this.onTap();
    };
    z.addEventListener('touchstart', e => { e.preventDefault(); for (const c of e.changedTouches) down(c.identifier, c.clientX, c.clientY); }, { passive: false });
    z.addEventListener('touchmove', e => { e.preventDefault(); for (const c of e.changedTouches) moveG(c.identifier, c.clientX, c.clientY); }, { passive: false });
    z.addEventListener('touchend', e => { e.preventDefault(); for (const c of e.changedTouches) up(c.identifier); }, { passive: false });
    z.addEventListener('mousedown', e => down('m', e.clientX, e.clientY));
    z.addEventListener('mousemove', e => moveG('m', e.clientX, e.clientY));
    z.addEventListener('mouseup', () => up('m'));
  }
  _initKeys() {
    const map = { Space: 'jump', KeyJ: 'atk', KeyZ: 'atk', KeyK: 'grab', KeyX: 'grab' };
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      if (this.mode === 'tap') {
        if (e.code === 'Space' || e.code === 'Enter') { this.onTap && this.onTap(); e.preventDefault(); }
        const sw = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }[e.code];
        if (sw) { this.onSwipe && this.onSwipe(sw); e.preventDefault(); }
        return;
      }
      this.keys.add(e.code);
      const k = map[e.code];
      if (k) { if (!this[k]) this._pressed[k] = true; this[k] = true; e.preventDefault(); }
      if (e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', e => {
      this.keys.delete(e.code);
      const k = map[e.code]; if (k) this[k] = false;
    });
  }
  move() {
    let x = this.mx, y = this.my;
    const k = this.keys;
    let kx = 0, ky = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) kx -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) kx += 1;
    if (k.has('ArrowUp') || k.has('KeyW')) ky -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) ky += 1;
    if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; }
    return { x, y };
  }
  pressed(key) { const v = this._pressed[key]; this._pressed[key] = false; return v; }
  clearPressed() { for (const k in this._pressed) this._pressed[k] = false; }
}
