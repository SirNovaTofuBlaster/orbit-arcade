// Keyboard, mouse, touch stick and gamepad all end up as { t: throttle, s: steering, hb: handbrake }.
export class Input {
  constructor(canvas, aim, onUse) {
    this.keys = {}; this.point = null; this.stick = null; this.use = false; this.pad = false; this.aim = aim; this.drift = false;
    const map = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hb' };
    addEventListener('keydown', (e) => { if (!this.on || e.target.closest?.('input, select')) return; const k = map[e.code]; if (k) { e.preventDefault(); this.keys[k] = true; } else if (e.code === 'KeyE' && !e.repeat) { this.use = true; onUse?.(); } });
    addEventListener('keyup', (e) => { const k = map[e.code]; if (k) this.keys[k] = false; }); addEventListener('blur', () => this.clear());
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { document.body.classList.add('touch'); return; } if (e.button === 2) { this.use = true; return; } this.point = [e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch { /* fine */ } });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); canvas.addEventListener('pointermove', (e) => { if (this.point && e.pointerType !== 'touch') this.point = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { this.point = null; });
    const st = document.getElementById('stick'), nub = st.firstElementChild;
    const move = (e) => { const r = st.getBoundingClientRect(); let x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; const d = Math.hypot(x, y), m = r.width / 2; if (d > m) { x *= m / d; y *= m / d; } nub.style.transform = `translate(${x}px,${y}px)`; this.stick = d > 12 ? [x, y] : null; };
    st.addEventListener('pointerdown', (e) => { e.preventDefault(); st.setPointerCapture(e.pointerId); move(e); }); st.addEventListener('pointermove', (e) => { if (st.hasPointerCapture(e.pointerId)) move(e); }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { this.stick = null; nub.style.transform = ''; });
    const dr = document.getElementById('drift'); dr.addEventListener('pointerdown', (e) => { e.preventDefault(); dr.setPointerCapture(e.pointerId); this.drift = true; }); for (const n of ['pointerup', 'pointercancel']) dr.addEventListener(n, () => { this.drift = false; });
    document.getElementById('fire').addEventListener('pointerdown', (e) => { e.preventDefault(); this.use = true; });
  }
  clear() { this.keys = {}; this.point = null; this.stick = null; this.drift = false; }
  read(at) {
    const k = this.keys; let o = { t: (k.up ? 1 : 0) - (k.down ? 1 : 0), s: (k.right ? 1 : 0) - (k.left ? 1 : 0), hb: !!k.hb };
    if (this.stick) o = { ...this.aim(this.stick[0], this.stick[1], 0), hb: this.drift }; else if (this.drift) o.hb = true;
    if (this.point) o = { ...this.aim(this.point[0] - at[0], this.point[1] - at[1], 220), hb: !!k.hb };
    const p = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard');
    if (p) { const s = Math.abs(p.axes[0]) > 0.15 ? p.axes[0] : (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0), t = Math.max(p.buttons[7]?.value || 0, p.buttons[0]?.pressed ? 1 : 0) - (p.buttons[6]?.value || 0), hit = p.buttons[2]?.pressed || p.buttons[5]?.pressed; if (s || t || p.buttons[1]?.pressed) o = { t, s, hb: !!p.buttons[1]?.pressed }; if (hit && !this.pad) this.use = true; this.pad = hit; }
    return o;
  }
  takeUse() { const u = this.use; this.use = false; return u; }
}
