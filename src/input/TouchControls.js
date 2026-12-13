const MOVE_KEYS = new Set(["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright"]);
const ACTION_KEYS = new Set([" ","e","f"]);

export class TouchControls {
  constructor({ joystick, knob, chopButton, attackButton, jumpButton }, onAction = () => {}) {
    this.joystick = joystick;
    this.knob = knob;
    this.onAction = onAction;
    this.pointerId = null;
    this.move = { x: 0, y: 0 };
    this.keys = new Set();
    this.bind(chopButton, "chop");
    this.bind(attackButton, "attack");
    this.bind(jumpButton, "jump");
    this.bindJoystick();
    this.bindKeyboard();
  }

  bind(button, action) {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (event.button !== undefined && event.button !== 0) return;
      button.setPointerCapture?.(event.pointerId);
      this.onAction(action === "chop" ? "chopStart" : action);
    });
    if (action === "chop") {
      const release = (event) => {
        if (event.pointerId !== undefined && button.hasPointerCapture?.(event.pointerId)) {
          button.releasePointerCapture?.(event.pointerId);
        }
        this.onAction("chopEnd");
      };
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", () => this.onAction("chopEnd"));
    }
  }

  bindJoystick() {
    const update = (event) => {
      if (event.pointerId !== this.pointerId) return;
      const rect = this.joystick.getBoundingClientRect();
      const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.34);
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = (event.clientX - cx) / radius;
      let dy = (event.clientY - cy) / radius;
      const distance = Math.hypot(dx, dy);
      if (distance > 1) { dx /= distance; dy /= distance; }
      if (Math.hypot(dx, dy) < 0.13) dx = dy = 0;
      this.move.x = dx;
      this.move.y = dy;
      this.knob.style.transform = "translate(" + (dx * radius * 0.78) + "px," + (dy * radius * 0.78) + "px)";
    };
    const release = (event) => {
      if (event.pointerId !== this.pointerId) return;
      this.pointerId = null;
      this.move.x = 0;
      this.move.y = 0;
      this.knob.style.transform = "translate(0,0)";
    };
    this.joystick.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.pointerId = event.pointerId;
      this.joystick.setPointerCapture(event.pointerId);
      update(event);
    });
    this.joystick.addEventListener("pointermove", update);
    this.joystick.addEventListener("pointerup", release);
    this.joystick.addEventListener("pointercancel", release);
    this.joystick.addEventListener("lostpointercapture", release);
  }

  bindKeyboard() {
    this.onKeyDown = (event) => {
      const key = event.key.toLowerCase();
      if (MOVE_KEYS.has(key) || ACTION_KEYS.has(key)) event.preventDefault();
      if (MOVE_KEYS.has(key)) this.keys.add(key);
      if (event.repeat) return;
      if (key === "e") this.onAction("chopStart");
      else if (key === "f") this.onAction("attack");
      else if (key === " ") this.onAction("jump");
    };
    this.onKeyUp = (event) => { const key = event.key.toLowerCase(); this.keys.delete(key); if (key === "e") this.onAction("chopEnd"); };
    this.onBlur = () => { this.keys.clear(); this.move.x = this.move.y = 0; this.knob.style.transform = "translate(0,0)"; this.onAction("chopEnd"); };
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  getMovement() {
    let x = this.move.x + (this.keys.has("d") || this.keys.has("arrowright") ? 1 : 0) -
      (this.keys.has("a") || this.keys.has("arrowleft") ? 1 : 0);
    let y = this.move.y + (this.keys.has("s") || this.keys.has("arrowdown") ? 1 : 0) -
      (this.keys.has("w") || this.keys.has("arrowup") ? 1 : 0);
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    return { x, y };
  }

  destroy() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }
}

export default TouchControls;
