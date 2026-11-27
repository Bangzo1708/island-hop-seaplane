// Keyboard and mouse input: the stick, the throttle and the camera keys.
// Arrow keys and WASD both fly the plane; the mouse steers a little too.
export class Input {
  constructor() {
    this.keys = new Set();
    this.pitch = 0; // -1 (nose down) .. +1 (nose up)
    this.roll = 0; // -1 (bank left) .. +1 (bank right)
    this.throttleDelta = 0;
    this.brake = false;
    this.mouseX = 0;
    this.mouseActive = false;
    this.pressed = new Set(); // keys pressed since the last poll
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('mousemove', (e) => {
      this.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      this.mouseActive = true;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  wasPressed(key) {
    return this.pressed.has(key.toLowerCase());
  }

  endFrame() {
    this.pressed.clear();
  }

  poll() {
    const k = this.keys;
    let pitch = 0;
    if (k.has('w') || k.has('arrowup')) pitch += 1;
    if (k.has('s') || k.has('arrowdown')) pitch -= 1;
    let roll = 0;
    if (k.has('a') || k.has('arrowleft')) roll -= 1;
    if (k.has('d') || k.has('arrowright')) roll += 1;
    // Mouse steers gently: hold the pointer off-centre to bank.
    if (this.mouseActive && Math.abs(this.mouseX) > 0.25) {
      roll += Math.max(-1, Math.min(1, this.mouseX)) * 0.6;
    }
    let throttleDelta = 0;
    if (k.has('shift')) throttleDelta += 0.9;
    if (k.has('control') || k.has('x')) throttleDelta -= 0.9;
    // PageUp/PageDown also work the throttle.
    if (k.has('pageup')) throttleDelta += 0.9;
    if (k.has('pagedown')) throttleDelta -= 0.9;
    this.pitch = Math.max(-1, Math.min(1, pitch));
    this.roll = Math.max(-1, Math.min(1, roll));
    this.throttleDelta = throttleDelta;
    this.brake = k.has(' ');
  }
}
