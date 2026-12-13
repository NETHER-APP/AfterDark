import { TILE_SIZE, CHUNK_SIZE, CHUNK_PIXELS } from "../world/WorldGenerator.js";

const SOLID_OBJECTS = new Set(["pine","oak","appleTree","birch","willow","deadTree","rock","cabin","abandonedCabin","ruins","cave"]);

export class Player {
  constructor(generator) {
    this.generator = generator;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.acceleration = 720;
    this.friction = 900;
    this.facing = "down";
    this.state = "idle";
    this.animationTime = 0;
    this.action = null;
    this.jumpTime = 0;
    this.jumpDuration = 0.48;
    this.health = 100;
    this.maxHealth = 100;
    this.energy = 100;
    this.maxEnergy = 100;
    this.inventory = null;
  }

  setFacing(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) this.facing = dx < 0 ? "left" : "right";
    else if (Math.abs(dy) > 0.001) this.facing = dy < 0 ? "up" : "down";
  }

  canStandAt(x, y) {
    const touchedChunks = new Map();
    const tileOffsets = [[-5, -3], [5, -3], [-5, 4], [5, 4]];
    for (const [ox, oy] of tileOffsets) {
      const tx = Math.floor((x + ox) / TILE_SIZE);
      const ty = Math.floor((y + oy) / TILE_SIZE);
      const cx = Math.floor(tx / CHUNK_SIZE);
      const cy = Math.floor(ty / CHUNK_SIZE);
      const key = cx + "," + cy;
      let chunk = touchedChunks.get(key);
      if (!chunk) {
        chunk = this.generator.getChunk(cx, cy);
        touchedChunks.set(key, chunk);
      }
      const localX = ((tx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      const localY = ((ty % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
      if (chunk.tiles[localY * CHUNK_SIZE + localX] === 5) return false;
    }

    const cx = Math.floor(x / CHUNK_PIXELS);
    const cy = Math.floor(y / CHUNK_PIXELS);
    const localX = x - cx * CHUNK_PIXELS;
    const localY = y - cy * CHUNK_PIXELS;
    const chunkXs = [cx], chunkYs = [cy];
    if (localX < 42) chunkXs.push(cx - 1);
    if (CHUNK_PIXELS - localX < 42) chunkXs.push(cx + 1);
    if (localY < 42) chunkYs.push(cy - 1);
    if (CHUNK_PIXELS - localY < 42) chunkYs.push(cy + 1);

    for (const chunkY of chunkYs) for (const chunkX of chunkXs) {
      const key = chunkX + "," + chunkY;
      let chunk = touchedChunks.get(key);
      if (!chunk) chunk = this.generator.getChunk(chunkX, chunkY);
      for (const object of chunk.objects) {
        if (!SOLID_OBJECTS.has(object.type) || (this.removedObjects && this.removedObjects.has(object.id))) continue;
        const radius = object.type === "cabin" || object.type === "abandonedCabin" ? 19 :
          object.type === "ruins" || object.type === "cave" ? 15 : 10;
        const dx = x - object.x;
        const dy = y - (object.y + 2);
        if (dx * dx + dy * dy < radius * radius) return false;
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
      if (!this.action.hit && this.action.time >= this.action.impactAt) {
        this.action.hit = true;
        events.push({ type: this.action.type, targetId: this.action.targetId || null });
      }
      if (this.action.time >= this.action.duration) this.action = null;
    }

    const speed = 88;
    const inputX = this.action ? 0 : moveX;
    const inputY = this.action ? 0 : moveY;
    if (Math.abs(inputX) + Math.abs(inputY) > 0.04) this.setFacing(inputX, inputY);
    const targetVX = inputX * speed;
    const targetVY = inputY * speed;
    const blend = Math.min(1, (inputX || inputY) ? this.acceleration * dt / speed : this.friction * dt / speed);
    this.vx += (targetVX - this.vx) * blend;
    this.vy += (targetVY - this.vy) * blend;
    if (Math.abs(this.vx) < 0.35) this.vx = 0;
    if (Math.abs(this.vy) < 0.35) this.vy = 0;
    const dx = this.vx * dt;
    const dy = this.vy * dt;
    // Jump height is visual only; ground movement and collision continue normally.
    if (dx && this.canStandAt(this.x + dx, this.y)) this.x += dx;
    else if (dx) this.vx = 0;
    if (dy && this.canStandAt(this.x, this.y + dy)) this.y += dy;
    else if (dy) this.vy = 0;
    if (this.jumpTime > 0) this.jumpTime = Math.max(0, this.jumpTime - dt);
    const moving = Math.hypot(this.vx, this.vy) > 5;
    if (this.action) this.state = this.action.type;
    else if (this.jumpTime > 0) this.state = "jump";
    else this.state = moving ? "walk" : "idle";

    // Stamina is restored by eating; it no longer regenerates passively.
    return events;
  }

  startAction(type, targetId = null) {
    if (this.action || this.energy < 8) return false;
    if (type === "chop" && this.inventory?.equipment?.tool !== "axe") return false;
    if (type !== "chop" && type !== "attack") return false;
    const duration = type === "chop" ? 0.72 : 0.68;
    const swingSeed = Math.abs(Math.sin((this.x * 0.071 + this.y * 0.113 + this.animationTime * 19.7) * 12.9898));
    this.action = {
      type, targetId, time: 0, hit: false, swingSeed,
      duration, impactAt: type === "chop" ? 0.24 : 0.32
    };
    this.energy = Math.max(0, this.energy - 8);
    return true;
  }

  startChopSwing() {
    if (this.action) return false;
    const swingSeed = Math.abs(Math.sin((this.x * 0.071 + this.y * 0.113 + this.animationTime * 19.7) * 12.9898));
    this.action = {
      type: "chop", targetId: null, time: 0, hit: false, swingSeed,
      duration: 0.72, impactAt: 0.24
    };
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
