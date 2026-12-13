export class CameraController {
  constructor(canvas, camera, onChange, { allowPan = true } = {}) {
    this.canvas = canvas;
    this.allowPan = allowPan;
    this.camera = camera;
    this.onChange = onChange;
    this.pointers = new Map();
    this.lastPinch = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.dragging = false;
    this.bind();
  }

  bind() {
    this.onPointerDown = (event) => {
      this.canvas.setPointerCapture(event.pointerId);
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.pointers.size === 1) {
        this.lastX = event.clientX;
        this.lastY = event.clientY;
        this.dragging = this.allowPan;
      } else if (this.pointers.size === 2) {
        const points = Array.from(this.pointers.values());
        this.lastPinch = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        this.dragging = false;
      }
    };
    this.onPointerMove = (event) => {
      if (!this.pointers.has(event.pointerId)) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.allowPan && this.pointers.size === 1 && this.dragging) {
        const dx = event.clientX - this.lastX, dy = event.clientY - this.lastY;
        this.camera.x -= dx / this.camera.zoom;
        this.camera.y -= dy / this.camera.zoom;
        this.lastX = event.clientX; this.lastY = event.clientY;
        this.onChange();
      } else if (this.pointers.size === 2) {
        const points = Array.from(this.pointers.values());
        const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
        if (this.lastPinch > 0) this.camera.zoom = this.clampZoom(this.camera.zoom * distance / this.lastPinch);
        this.lastPinch = distance;
        this.onChange();
      }
    };
    this.onPointerEnd = (event) => {
      this.pointers.delete(event.pointerId);
      if (this.pointers.size < 2) this.lastPinch = 0;
      if (this.pointers.size === 1) {
        const point = Array.from(this.pointers.values())[0];
        this.lastX = point.x; this.lastY = point.y; this.dragging = this.allowPan;
      } else this.dragging = false;
    };
    this.onWheel = (event) => {
      event.preventDefault();
      this.camera.zoom = this.clampZoom(this.camera.zoom * (event.deltaY < 0 ? 1.12 : 0.89));
      this.onChange();
    };
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerup", this.onPointerEnd);
    this.canvas.addEventListener("pointercancel", this.onPointerEnd);
    this.canvas.addEventListener("lostpointercapture", this.onPointerEnd);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
  }

  clampZoom(value) { return Math.max(0.65, Math.min(2.9, value)); }
  zoomBy(factor) { this.camera.zoom = this.clampZoom(this.camera.zoom * factor); this.onChange(); }
  goHome() {
    this.camera.x = 0; this.camera.y = 0; this.camera.zoom = 1.45; this.onChange();
  }

  destroy() {
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerup", this.onPointerEnd);
    this.canvas.removeEventListener("pointercancel", this.onPointerEnd);
    this.canvas.removeEventListener("lostpointercapture", this.onPointerEnd);
    this.canvas.removeEventListener("wheel", this.onWheel);
  }
}

export default CameraController;
