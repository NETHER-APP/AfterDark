const ANIMALS = new Set(["pig", "cow", "sheep"]);
const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const angleDelta = (from, to) => ((to - from + Math.PI * 3) % TAU) - Math.PI;
const lerpAngle = (from, to, amount) => from + angleDelta(from, to) * clamp(amount, 0, 1);

export class WildlifeAI {
  constructor() {
    this.states = new Map();
    this.clock = 0;
  }

  stateFor(object) {
    let state = this.states.get(object.id);
    if (state) return state;
    const seed = Math.abs(Math.sin((object.tx * 12.9898 + object.ty * 78.233) * 0.017));
    state = {
      x: object.x, y: object.y, homeX: object.x, homeY: object.y,
      heading: seed * TAU, speed: 0, mode: "graze", timer: 1 + seed * 2.5,
      alert: 0, seed, animTime: seed * 10, gait: 0, cooldown: 0,
      chargeCooldown: 0, chargeTime: 0, blockedTime: 0, hitByPlayer: 0,
      lastPlayerX: 0, lastPlayerY: 0, targetHeading: seed * TAU
    };
    this.states.set(object.id, state);
    object.wildlife = state;
    return state;
  }

  startle(object, player) {
    const state = this.stateFor(object);
    const dx = state.x - player.x, dy = state.y - player.y;
    state.targetHeading = Math.atan2(dy || 0.001, dx || 0.001);
    state.heading = state.targetHeading;
    state.mode = "flee";
    state.alert = 4.2;
    state.timer = 1.4;
    state.speed = Math.max(state.speed, 18);
  }

  provoke(object, player) {
    const state = this.stateFor(object);
    state.hitByPlayer = 5;
    state.alert = 5;
    if (object.type === "sheep") {
      this.startle(object, player);
      return;
    }
    const dx = player.x - state.x, dy = player.y - state.y;
    state.targetHeading = Math.atan2(dy, dx);
    state.mode = "defend";
    state.timer = 0.7;
  }

  isWalkable(generator, object, x, y) {
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16);
    const ground = generator.terrainAt(tx, ty);
    if (ground !== "grass" && ground !== "mud") return false;
    const biome = generator.biomeAt(tx, ty);
    if (biome !== object.biome) return false;
    return true;
  }

  chooseDirection(generator, object, state, desired, others, player) {
    const offsets = [0, -0.48, 0.48, -0.92, 0.92, -1.42, 1.42, Math.PI];
    let best = null, bestScore = -Infinity;
    for (const offset of offsets) {
      const angle = desired + offset;
      const probeX = state.x + Math.cos(angle) * 25;
      const probeY = state.y + Math.sin(angle) * 25;
      if (!this.isWalkable(generator, object, probeX, probeY)) continue;
      let score = -Math.abs(offset) * 1.2;
      const homeDistance = Math.hypot(probeX - state.homeX, probeY - state.homeY);
      if (state.mode !== "flee" && state.mode !== "charge" && homeDistance > 78) score -= (homeDistance - 78) * 0.14;
      if (state.mode === "flee") {
        score += Math.hypot(probeX - player.x, probeY - player.y) * 0.045;
      } else if (state.mode === "charge") {
        score -= Math.hypot(probeX - player.x, probeY - player.y) * 0.045;
      }
      for (const other of others) {
        if (other === object) continue;
        const distance = Math.hypot(probeX - other.x, probeY - other.y);
        if (distance < 24) score -= (24 - distance) * 0.12;
        else if (distance < 48 && object.type === "sheep") score += 0.6;
      }
      if (score > bestScore) { bestScore = score; best = angle; }
    }
    return best;
  }

  update(generator, player, dt, removedObjects) {
    this.clock += dt;
    const chunkPixels = 64 * 16;
    const cx = Math.floor(player.x / chunkPixels), cy = Math.floor(player.y / chunkPixels);
    const nearby = [];
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const chunk = generator.getChunk(cx + ox, cy + oy);
      for (const object of chunk.objects) {
        if (ANIMALS.has(object.type) && !removedObjects.has(object.id)) nearby.push(object);
      }
    }
    const events = [];
    for (const object of nearby) {
      const state = this.stateFor(object);
      state.animTime += dt;
      state.cooldown = Math.max(0, state.cooldown - dt);
      state.chargeCooldown = Math.max(0, state.chargeCooldown - dt);
      state.hitByPlayer = Math.max(0, state.hitByPlayer - dt);
      state.alert = Math.max(0, state.alert - dt);
      state.timer -= dt;
      const dx = player.x - state.x, dy = player.y - state.y;
      const distance = Math.hypot(dx, dy);
      const playerMovingToward = Math.hypot(player.vx || 0, player.vy || 0) > 24 &&
        ((player.vx || 0) * (state.x - player.x) + (player.vy || 0) * (state.y - player.y)) > 0;
      const detection = object.type === "sheep" ? 132 : object.type === "cow" ? 112 : 96;
      const veryClose = distance < (object.type === "cow" ? 39 : 31);

      if (distance < detection && (state.mode === "graze" || state.mode === "wander" || state.mode === "return")) {
        if (object.type === "sheep" || distance < 64 || playerMovingToward) {
          state.mode = "flee";
          state.alert = object.type === "sheep" ? 4.5 : 2.8;
          state.timer = 0.8;
        } else {
          state.mode = "alert";
          state.alert = Math.max(state.alert, 1.1);
        }
      }

      if ((object.type === "cow" || object.type === "pig") &&
          (state.hitByPlayer > 0 || (veryClose && state.alert > 0))) {
        if (state.chargeCooldown <= 0 && state.mode !== "charge") {
          state.mode = "charge";
          state.targetHeading = Math.atan2(dy, dx);
          state.chargeTime = object.type === "cow" ? 0.72 : 0.48;
          state.chargeCooldown = object.type === "cow" ? 6.5 : 8;
          state.timer = state.chargeTime;
        }
      }

      if (state.mode === "charge") {
        state.chargeTime -= dt;
        state.targetHeading = lerpAngle(state.targetHeading, Math.atan2(player.y - state.y, player.x - state.x), dt * 1.8);
        if (distance < 25 && state.cooldown <= 0) {
          state.cooldown = 1.4;
          events.push({ type: "wildlifeCharge", animal: object.type, x: state.x, y: state.y });
        }
        if (state.chargeTime <= 0) {
          state.mode = "recover";
          state.timer = 1.2;
        }
      } else if (state.mode === "flee") {
        if (state.alert <= 0) { state.mode = "recover"; state.timer = 1.4; }
      } else if (state.mode === "recover" && state.timer <= 0) {
        state.mode = Math.hypot(state.x - state.homeX, state.y - state.homeY) > 48 ? "return" : "graze";
        state.timer = 2 + state.seed * 3;
      } else if (state.mode === "alert" && state.alert <= 0) {
        state.mode = "graze";
        state.timer = 1.2;
      } else if (state.timer <= 0 && (state.mode === "graze" || state.mode === "wander" || state.mode === "return")) {
        const homeDistance = Math.hypot(state.x - state.homeX, state.y - state.homeY);
        if (homeDistance > 52) {
          state.mode = "return";
          state.targetHeading = Math.atan2(state.homeY - state.y, state.homeX - state.x);
        } else {
          state.mode = "wander";
          state.targetHeading = state.heading + (state.seed - 0.5) * 2.8 + Math.sin(this.clock * 0.7 + state.seed * 8) * 0.6;
        }
        state.timer = 1.6 + state.seed * 2.8;
      }

      let desiredSpeed = 0, desiredHeading = state.targetHeading;
      if (state.mode === "flee") {
        desiredHeading = Math.atan2(state.y - player.y, state.x - player.x);
        desiredSpeed = object.type === "sheep" ? 66 : object.type === "cow" ? 54 : 62;
      } else if (state.mode === "charge") {
        desiredSpeed = object.type === "cow" ? 78 : 70;
      } else if (state.mode === "return") {
        desiredHeading = Math.atan2(state.homeY - state.y, state.homeX - state.x);
        desiredSpeed = 22;
      } else if (state.mode === "wander") {
        desiredSpeed = 12;
      } else if (state.mode === "alert") {
        desiredSpeed = 0;
      } else {
        desiredSpeed = Math.sin(state.animTime * 1.15 + state.seed * 9) > 0.55 ? 2.5 : 0;
      }

      const others = nearby.filter((other) => other !== object &&
        Math.hypot(other.x - state.x, other.y - state.y) < 58);
      if (desiredSpeed > 0) {
        const route = this.chooseDirection(generator, object, state, desiredHeading, others, player);
        if (route === null) {
          state.blockedTime += dt;
          if (state.mode === "flee" && state.blockedTime > 0.25) {
            state.targetHeading = Math.atan2(state.y - player.y, state.x - player.x) + (state.seed > 0.5 ? 0.85 : -0.85);
          } else if (state.mode === "charge") {
            state.mode = "recover";
            state.timer = 1.1;
          } else {
            state.targetHeading += Math.PI * (0.45 + state.seed * 0.1);
          }
          desiredSpeed *= 0.2;
        } else {
          state.blockedTime = 0;
          state.targetHeading = route;
        }
      }

      state.heading = lerpAngle(state.heading, state.targetHeading, Math.min(1, dt * (state.mode === "charge" ? 8 : 5.5)));
      const acceleration = desiredSpeed > state.speed ? 95 : 150;
      state.speed += clamp(desiredSpeed - state.speed, -acceleration * dt, acceleration * dt);
      const nx = state.x + Math.cos(state.heading) * state.speed * dt;
      const ny = state.y + Math.sin(state.heading) * state.speed * dt;
      if (state.speed > 1 && this.isWalkable(generator, object, nx, ny)) {
        state.x = nx;
        state.y = ny;
      } else if (state.speed > 1) {
        state.speed *= 0.25;
        state.targetHeading += object.type === "sheep" ? 0.9 : -0.8;
      }
      state.gait += dt * (state.speed > 40 ? 15 : state.speed > 10 ? 9 : 2.5);
      object.x = state.x;
      object.y = state.y;
      object.wildlife = state;
    }
    return events;
  }
}

export default WildlifeAI;
