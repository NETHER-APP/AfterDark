import { TILE_SIZE } from "../world/WorldGenerator.js";

const SOLID_OBJECTS = new Set(["pine","oak","birch","willow","deadTree","rock","cabin","abandonedCabin","ruins","cave"]);

export class Player {
  constructor(generator) {
    this.generator = generator;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = "down";
    this.state = "idle";
    this.animationTime = 0;
    this.action = null;
    this.jumpTime = 0;
    this.jumpDuration = 0.48;
    this.energy = 100;
    this.maxEnergy = 100;
    this.wood = 0;
  }

  setFacing(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) this.facing = dx < 0 ? "left" : "right";
    else if (Math.abs(dy) > 0.001) this.facing = dy < 0 ? "up" : "down";
  }

  canStandAt(x, y) {
    const offsets = [[-5, -3], [5, -3], [-5, 4], [5, 4]];
    for (const [ox, oy] of offsets) {
      const tx = Math.floor((x + ox) / TILE_SIZE);
      const ty = Math.floor((y + oy) / TILE_SIZE);
      if (this.generator.terrainAt(tx, ty) === "water") return false;
    }

    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    const cx = Math.floor(tx / 64);
    const cy = Math.floor(ty / 64);
    for (let cyi = cy - 1; cyi <= cy + 1; cyi++) {
      for (let cxi = cx - 1; cxi <= cx + 1; cxi++) {
        const chunk = this.generator.getChunk(cxi, cyi);
        for (const object of chunk.objects) {
          if (!SOLID_OBJECTS.has(object.type)) continue;
          const radius = object.type === "cabin" || object.type === "abandonedCabin" ? 19 :
            object.type === "ruins" || object.type === "cave" ? 15 : 10;
          const dx = x - object.x;
          const dy = y - (object.y + 2);
          if (dx * dx + dy * dy < radius * radius) return false;
        }
      }
    }
    return true;
  }

  update(dt, moveX, moveY) {
    const events = [];
    this.animationTime += dt;
    const length = Math.hypot(moveX, moveY);
    if (length > 1) { moveX /= length; moveY /= length; }

    if (this.action) {
      this.action.time += dt;
      const impactAt = this.action.type === "chop" ? 0.34 : 0.20;
      if (!this.action.hit && this.action.time >= impactAt) {
        this.action.hit = true;
        events.push({ type: this.action.type, targetId: this.action.targetId || null });
      }
      const duration = this.action.type === "chop" ? 0.72 : 0.48;
      if (this.action.time >= duration) this.action = null;
    }

    const speed = 88;
    const dx = moveX * speed * dt;
    const dy = moveY * speed * dt;
    if (Math.abs(moveX) + Math.abs(moveY) > 0.04) {
      this.setFacing(moveX, moveY);
      if (this.canStandAt(this.x + dx, this.y)) this.x += dx;
      if (this.canStandAt(this.x, this.y + dy)) this.y += dy;
    }

    if (this.jumpTime > 0) this.jumpTime = Math.max(0, this.jumpTime - dt);
    if (this.action) this.state = this.action.type;
    else if (this.jumpTime > 0) this.state = "jump";
    else this.state = length > 0.04 ? "walk" : "idle";

    this.energy = Math.min(this.maxEnergy, this.energy + dt * 5);
    return events;
  }

  startAction(type, targetId = null) {
    if (this.action || this.energy < 8) return false;
    if (type !== "chop" && type !== "attack") return false;
    this.action = { type, targetId, time: 0, hit: false };
    this.energy = Math.max(0, this.energy - 8);
    return true;
  }

  jump() {
    if (this.jumpTime > 0 || this.energy < 5) return false;
    this.jumpTime = this.jumpDuration;
    this.energy = Math.max(0, this.energy - 5);
    return true;
  }
}

export default Player;
