// Keyboard, mouse-steer and touch input, normalised to one control state.
export class Input {
  constructor(canvas, onAction) {
    this.keys = new Set(); this.mouse = { x: 0, y: 0, active: false };
    this.onAction = onAction;
    addEventListener('keydown', e => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.onAction(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width - .5) * 2;
      this.mouse.y = ((e.clientY - r.top) / r.height - .5) * 2;
      this.mouse.active = true;
    });
    canvas.addEventListener('pointerdown', () => this.onAction('Pointer'));
    document.querySelectorAll('#touch button').forEach(b => {
      const code = { left:'ArrowLeft', right:'ArrowRight', up:'ArrowUp', down:'ArrowDown',
        throttleUp:'KeyW', gear:'KeyG' }[b.dataset.k];
      b.addEventListener('pointerdown', e => { e.preventDefault(); this.onAction(code); this.keys.add(code); });
      b.addEventListener('pointerup', () => this.keys.delete(code));
    });
  }
  read() {
    const k = this.keys;
    let bank = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    let pitch = (k.has('ArrowUp') ? 1 : 0) - (k.has('ArrowDown') ? 1 : 0);
    if (bank === 0 && this.mouse.active) bank = Math.max(-1, Math.min(1, this.mouse.x * 1.25));
    if (pitch === 0 && this.mouse.active) pitch = Math.max(-1, Math.min(1, -this.mouse.y * 1.15));
    return { bank, pitch,
      throttleUp: k.has('KeyW') || k.has('ShiftLeft'),
      throttleDown: k.has('KeyS') || k.has('ControlLeft') };
  }
}
