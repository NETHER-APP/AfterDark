export class WildlifeAI {
  constructor() {
    this.states = new Map();
    this.clock = 0;
  }

  stateFor(object) {
    let state = this.states.get(object.id);
    if (!state) {
      const seed = Math.abs(Math.sin((object.tx * 12.9898 + object.ty * 78.233) * 0.017));
      state = {
        x: object.x, y: object.y, homeX: object.x, homeY: object.y,
        direction: seed * Math.PI * 2, timer: 1.2 + seed * 3,
        mode: "graze", alert: 0, seed
      };
      this.states.set(object.id, state);
    }
    return state;
  }

  startle(object, player) {
    const state = this.stateFor(object);
    const dx = object.x - player.x, dy = object.y - player.y;
    state.direction = Math.atan2(dy, dx);
    state.mode = "flee";
    state.alert = 4.5;
    state.timer = 1.2;
  }

  update(generator, player, dt, removedObjects) {
    this.clock += dt;
    const chunkPixels = 64 * 16;
    const cx = Math.floor(player.x / chunkPixels);
    const cy = Math.floor(player.y / chunkPixels);
    const nearby = [];
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const chunk = generator.getChunk(cx + ox, cy + oy);
      for (const object of chunk.objects) {
        if (["pig", "cow", "sheep"].includes(object.type) && !removedObjects.has(object.id)) nearby.push(object);
      }
    }

    for (const object of nearby) {
      const state = this.stateFor(object);
      const dx = state.x - player.x, dy = state.y - player.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 118) {
        state.direction = Math.atan2(dy || 0.001, dx || 0.001);
        state.mode = "flee";
        state.alert = Math.max(state.alert, 3.2);
      } else if (state.alert > 0) {
        state.alert = Math.max(0, state.alert - dt);
      }

      state.timer -= dt;
      if (state.mode === "flee" && state.alert <= 0) {
        state.mode = "return";
        state.timer = 1.8;
      } else if (state.timer <= 0 && state.mode !== "flee") {
        const homeDistance = Math.hypot(state.x - state.homeX, state.y - state.homeY);
        if (homeDistance > 54) {
          state.mode = "return";
          state.direction = Math.atan2(state.homeY - state.y, state.homeX - state.x);
        } else {
          state.mode = "graze";
          state.direction += (state.seed - 0.5) * 2.4 + Math.sin(this.clock + state.seed * 9) * 0.35;
        }
        state.timer = 1.5 + state.seed * 3.5;
      }

      const speed = state.mode === "flee" ? 42 : state.mode === "return" ? 13 : 5;
      if (state.mode !== "graze" || Math.sin(this.clock * 1.7 + state.seed * 8) > 0.25) {
        const nx = state.x + Math.cos(state.direction) * speed * dt;
        const ny = state.y + Math.sin(state.direction) * speed * dt;
        const tx = Math.floor(nx / 16), ty = Math.floor(ny / 16);
        const ground = generator.terrainAt(tx, ty);
        const sameHabitat = generator.biomeAt(tx, ty) === object.biome;
        const inRoamRange = state.mode === "flee" || Math.hypot(nx - state.homeX, ny - state.homeY) < 72;
        if (sameHabitat && inRoamRange && (ground === "grass" || ground === "mud")) {
          state.x = nx;
          state.y = ny;
        } else {
          state.direction += Math.PI * (0.55 + state.seed * 0.4);
          if (state.mode === "return") state.mode = "graze";
        }
      }
      object.x = state.x;
      object.y = state.y;
    }
  }
}

export default WildlifeAI;
