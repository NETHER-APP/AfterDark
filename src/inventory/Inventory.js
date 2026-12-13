export const ITEMS = {
  wood: { name: "Wood", icon: "🪵", category: "material", stack: 99, weight: 0.35, description: "Kayu hasil menebang pohon.", rarity: "common" },
  stone: { name: "Stone", icon: "🪨", category: "material", stack: 99, weight: 0.5, description: "Bahan dasar untuk membuat perlengkapan.", rarity: "common" },
  fiber: { name: "Fiber", icon: "🌿", category: "material", stack: 99, weight: 0.08, description: "Serat tanaman untuk kerajinan.", rarity: "common" },
  iron_ore: { name: "Iron Ore", icon: "⛏️", category: "material", stack: 99, weight: 0.8, description: "Bijih besi yang belum dilebur.", rarity: "uncommon" },
  gold_ore: { name: "Gold Ore", icon: "🟡", category: "material", stack: 99, weight: 0.9, description: "Bijih emas langka.", rarity: "rare" },
  coal: { name: "Coal", icon: "⬛", category: "material", stack: 99, weight: 0.4, description: "Bahan bakar untuk tungku.", rarity: "common" },
  small_potion: { name: "Health Potion", icon: "🧪", category: "consumable", stack: 10, weight: 0.25, description: "Memulihkan 35 HP.", rarity: "uncommon", effect: "health", amount: 35 },
  berries: { name: "Wild Berries", icon: "🫐", category: "consumable", stack: 20, weight: 0.1, description: "Buah liar yang memulihkan 18 stamina.", rarity: "common", effect: "energy", amount: 18 },
  mushroom: { name: "Forest Mushroom", icon: "🍄", category: "consumable", stack: 20, weight: 0.12, description: "Jamur hutan yang memulihkan 12 stamina.", rarity: "common", effect: "energy", amount: 12 },
  apple: { name: "Forest Apple", icon: "🍎", category: "consumable", stack: 20, weight: 0.15, description: "Apel hutan yang memulihkan 24 stamina.", rarity: "common", effect: "energy", amount: 24 },
  raw_meat: { name: "Fresh Meat", icon: "🥩", category: "material", stack: 20, weight: 0.45, description: "Hasil buruan untuk dijual atau diolah.", rarity: "common" },
  cooked_meat: { name: "Grilled Meat", icon: "🍖", category: "consumable", stack: 10, weight: 0.35, description: "Daging matang yang memulihkan 35 stamina.", rarity: "common", effect: "energy", amount: 35 },
  wool: { name: "Sheep Wool", icon: "🧶", category: "material", stack: 20, weight: 0.3, description: "Wol lembut dari domba.", rarity: "common" },
  hide: { name: "Animal Hide", icon: "🟫", category: "material", stack: 20, weight: 0.5, description: "Bahan kerajinan dari hewan buruan.", rarity: "common" },
  milk: { name: "Fresh Milk", icon: "🥛", category: "consumable", stack: 10, weight: 0.35, description: "Susu segar yang memulihkan 16 stamina.", rarity: "common", effect: "energy", amount: 16 },
  cooked_fish: { name: "Cooked Fish", icon: "🍲", category: "consumable", stack: 10, weight: 0.3, description: "Makanan matang yang memulihkan 20 HP dan 25 stamina.", rarity: "uncommon", effect: "both", amount: 20, energy: 25 },
  bandage: { name: "Bandage", icon: "🩹", category: "consumable", stack: 10, weight: 0.12, description: "Perban sederhana untuk memulihkan 20 HP.", rarity: "common", effect: "health", amount: 20 },
  torch: { name: "Torch", icon: "🔥", category: "utility", stack: 10, weight: 0.4, description: "Penerangan untuk area gelap.", rarity: "common" },
  map: { name: "Pinewood Map", icon: "🗺️", category: "key", stack: 1, weight: 0.1, description: "Peta wilayah awal Pinewood.", rarity: "uncommon" },
  axe: { name: "Woodcutter Axe", icon: "🪓", category: "tool", stack: 1, weight: 2.2, description: "Alat utama untuk menebang pohon.", rarity: "common", equipSlot: "tool", power: 1 },
  pickaxe: { name: "Stone Pickaxe", icon: "⛏️", category: "tool", stack: 1, weight: 2.6, description: "Alat untuk menambang batu dan bijih.", rarity: "uncommon", equipSlot: "tool", power: 2 },
  sword: { name: "Survivor Blade", icon: "⚔️", category: "weapon", stack: 1, weight: 1.8, description: "Senjata sederhana untuk pertahanan diri.", rarity: "uncommon", equipSlot: "weapon", power: 4 },
  bow: { name: "Short Bow", icon: "🏹", category: "weapon", stack: 1, weight: 1.4, description: "Senjata jarak jauh sederhana.", rarity: "uncommon", equipSlot: "weapon", power: 3 },
  arrow: { name: "Arrow", icon: "➶", category: "ammo", stack: 50, weight: 0.04, description: "Amunisi untuk short bow.", rarity: "common" },
  cloth_hood: { name: "Trail Hood", icon: "🧢", category: "armor", stack: 1, weight: 0.6, description: "Penutup kepala ringan.", rarity: "common", equipSlot: "head", defense: 1 }
};

export const RECIPES = {
  torch: { name: "Torch ×2", icon: "🔥", needs: { wood: 1, fiber: 1 }, makes: { id: "torch", qty: 2 }, description: "Penerangan sederhana." },
  bandage: { name: "Bandage", icon: "🩹", needs: { fiber: 3 }, makes: { id: "bandage", qty: 1 }, description: "Perban untuk memulihkan HP." },
  arrows: { name: "Arrow ×5", icon: "➶", needs: { wood: 1, fiber: 1 }, makes: { id: "arrow", qty: 5 }, description: "Amunisi untuk busur." },
  camp_kit: { name: "Camp Kit", icon: "⛺", needs: { wood: 5, stone: 3, fiber: 2 }, makes: { id: "camp_kit", qty: 1 }, description: "Paket bahan untuk membuat tempat singgah." },
  grilled_meat: { name: "Grilled Meat", icon: "🍖", needs: { raw_meat: 1, wood: 1 }, makes: { id: "cooked_meat", qty: 1 }, description: "Olah hasil buruan menjadi makanan pemulih stamina." }
};

ITEMS.camp_kit = { name: "Camp Kit", icon: "⛺", category: "utility", stack: 5, weight: 2.5, description: "Perlengkapan dasar untuk membangun tempat singgah.", rarity: "uncommon" };

const EQUIPMENT_SLOTS = ["tool", "weapon", "head"];

export class Inventory {
  constructor({ slots = 24, maxWeight = 60 } = {}) {
    this.capacity = slots;
    this.maxWeight = maxWeight;
    this.items = Array.from({ length: slots }, () => null);
    this.equipment = { tool: null, weapon: null, head: null };
    this.quickbar = ["small_potion", "berries", null, null, null];
    this.currency = 120;
    this.selected = 0;
  }

  static starter() {
    const inventory = new Inventory();
    inventory.equipment.tool = "axe";
    inventory.equipment.weapon = "sword";
    inventory.add("pickaxe", 1);
    inventory.add("small_potion", 2);
    inventory.add("berries", 4);
    inventory.add("fiber", 4);
    inventory.add("map", 1);
    return inventory;
  }

  count(id) {
    return this.items.reduce((sum, slot) => sum + (slot?.id === id ? slot.qty : 0), 0);
  }

  get weight() {
    return this.items.reduce((sum, slot) => sum + (slot ? (ITEMS[slot.id]?.weight || 0) * slot.qty : 0), 0) +
      EQUIPMENT_SLOTS.reduce((sum, key) => sum + (this.equipment[key] ? ITEMS[this.equipment[key]]?.weight || 0 : 0), 0);
  }

  canAdd(id, qty = 1) {
    const def = ITEMS[id];
    if (!def || qty <= 0 || this.weight + def.weight * qty > this.maxWeight + 1e-6) return false;
    let remaining = qty;
    const stackLimit = def.stack || 1;
    for (const slot of this.items) {
      if (slot?.id === id) remaining -= Math.max(0, stackLimit - slot.qty);
    }
    const emptySlots = this.items.filter((slot) => !slot).length;
    return remaining <= emptySlots * stackLimit;
  }

  add(id, qty = 1) {
    const def = ITEMS[id];
    if (!def || !Number.isInteger(qty) || qty <= 0) return { added: 0, remaining: qty };
    const allowedByWeight = Math.max(0, Math.floor((this.maxWeight - this.weight + 1e-6) / def.weight));
    let remaining = Math.min(qty, allowedByWeight);
    const initial = remaining;
    const stackLimit = def.stack || 1;
    for (const slot of this.items) {
      if (remaining <= 0) break;
      if (slot?.id !== id || slot.qty >= stackLimit) continue;
      const amount = Math.min(remaining, stackLimit - slot.qty);
      slot.qty += amount;
      remaining -= amount;
    }
    for (let i = 0; i < this.items.length && remaining > 0; i++) {
      if (this.items[i]) continue;
      const amount = Math.min(remaining, stackLimit);
      this.items[i] = { id, qty: amount };
      remaining -= amount;
    }
    return { added: initial - remaining, remaining: qty - (initial - remaining) };
  }

  remove(id, qty = 1) {
    if (!Number.isInteger(qty) || qty <= 0 || this.count(id) < qty) return false;
    let remaining = qty;
    for (let i = this.items.length - 1; i >= 0 && remaining > 0; i--) {
      const slot = this.items[i];
      if (!slot || slot.id !== id) continue;
      const amount = Math.min(remaining, slot.qty);
      slot.qty -= amount;
      remaining -= amount;
      if (!slot.qty) this.items[i] = null;
    }
    return true;
  }

  equip(index) {
    const slot = this.items[index];
    if (!slot || slot.qty !== 1) return { ok: false, message: "Pilih satu perlengkapan." };
    const def = ITEMS[slot.id];
    const target = def?.equipSlot;
    if (!EQUIPMENT_SLOTS.includes(target)) return { ok: false, message: "Item ini tidak bisa dipakai." };
    const previous = this.equipment[target];
    const projectedWeight = this.weight - def.weight + (previous ? ITEMS[previous].weight : 0);
    if (previous && projectedWeight > this.maxWeight + 1e-6)
      return { ok: false, message: "Batas berat inventory terlampaui." };
    const nextEquipment = slot.id;
    this.items[index] = previous ? { id: previous, qty: 1 } : null;
    this.equipment[target] = nextEquipment;
    return { ok: true, message: def.name + " dipasang." };
  }

  useItem(id, player) {
    const def = ITEMS[id];
    if (!def?.effect || this.count(id) < 1) return { ok: false, message: "Item tidak tersedia." };
    if (def.effect === "health" && player.health >= player.maxHealth) return { ok: false, message: "HP masih penuh." };
    if (def.effect === "energy" && player.energy >= player.maxEnergy) return { ok: false, message: "Stamina masih penuh." };
    if (def.effect === "both" && player.health >= player.maxHealth && player.energy >= player.maxEnergy)
      return { ok: false, message: "Kondisi masih penuh." };
    this.remove(id, 1);
    if (this.count(id) < 1) this.quickbar = this.quickbar.map((quickId) => quickId === id ? null : quickId);
    if (def.effect === "health" || def.effect === "both")
      player.health = Math.min(player.maxHealth, player.health + def.amount);
    if (def.effect === "energy" || def.effect === "both")
      player.energy = Math.min(player.maxEnergy, player.energy + (def.energy || def.amount));
    return { ok: true, message: def.name + " digunakan." };
  }

  craft(recipeId) {
    const recipe = RECIPES[recipeId];
    if (!recipe) return { ok: false, message: "Resep tidak ditemukan." };
    for (const [id, qty] of Object.entries(recipe.needs)) {
      if (this.count(id) < qty) return { ok: false, message: "Material belum cukup." };
    }
    const snapshot = this.toJSON();
    for (const [id, qty] of Object.entries(recipe.needs)) this.remove(id, qty);
    const result = this.add(recipe.makes.id, recipe.makes.qty);
    if (result.remaining > 0) {
      this.restore(snapshot);
      return { ok: false, message: "Slot atau kapasitas berat tidak cukup." };
    }
    return { ok: true, message: recipe.name + " berhasil dibuat." };
  }

  upgradeBag(cost = 100) {
    if (this.capacity >= 48) return { ok: false, message: "Tas sudah mencapai kapasitas maksimum." };
    if (this.currency < cost) return { ok: false, message: "Koin belum cukup untuk upgrade tas." };
    this.currency -= cost;
    const nextCapacity = Math.min(48, this.capacity + 6);
    while (this.items.length < nextCapacity) this.items.push(null);
    this.capacity = nextCapacity;
    return { ok: true, message: "Kapasitas tas bertambah menjadi " + this.capacity + " slot." };
  }

  sort() {
    this.items = this.items.filter(Boolean).sort((a, b) => {
      const ca = ITEMS[a.id]?.category || "", cb = ITEMS[b.id]?.category || "";
      return ca.localeCompare(cb) || a.id.localeCompare(b.id) || b.qty - a.qty;
    });
    while (this.items.length < this.capacity) this.items.push(null);
    return this.items;
  }

  drop(index, qty = 1) {
    const slot = this.items[index];
    if (!slot || qty < 1 || qty > slot.qty) return null;
    const dropped = { id: slot.id, qty };
    slot.qty -= qty;
    if (!slot.qty) this.items[index] = null;
    return dropped;
  }

  useQuickbar(index, player) {
    const id = this.quickbar[index];
    if (!id) return { ok: false, message: "Quick slot kosong." };
    const result = this.useItem(id, player);
    if (result.ok && this.count(id) < 1) this.quickbar[index] = null;
    return result;
  }

  assignQuickbar(index, itemId) {
    if (index < 0 || index >= this.quickbar.length) return false;
    if (itemId && (!ITEMS[itemId]?.effect || this.count(itemId) < 1)) return false;
    this.quickbar[index] = itemId || null;
    return true;
  }

  toJSON() {
    return {
      capacity: this.capacity, maxWeight: this.maxWeight,
      items: this.items.map((slot) => slot ? { id: slot.id, qty: slot.qty } : null),
      equipment: { ...this.equipment }, quickbar: [...this.quickbar],
      currency: this.currency, selected: this.selected
    };
  }

  restore(data) {
    if (!data || !Array.isArray(data.items)) return false;
    this.capacity = Math.max(12, Math.min(48, Number(data.capacity) || 24));
    this.maxWeight = Math.max(10, Number(data.maxWeight) || 60);
    this.items = Array.from({ length: this.capacity }, (_, i) => {
      const slot = data.items[i];
      return slot && ITEMS[slot.id] ? { id: slot.id, qty: Math.max(1, Math.min(ITEMS[slot.id].stack || 1, Number(slot.qty) || 1)) } : null;
    });
    this.equipment = { tool: null, weapon: null, head: null, ...(data.equipment || {}) };
    for (const key of EQUIPMENT_SLOTS) {
      if (this.equipment[key] && ITEMS[this.equipment[key]]?.equipSlot !== key) this.equipment[key] = null;
    }
    this.quickbar = Array.from({ length: 5 }, (_, i) => ITEMS[data.quickbar?.[i]] ? data.quickbar[i] : null);
    this.currency = Math.max(0, Number(data.currency) || 0);
    this.selected = Math.max(0, Math.min(this.capacity - 1, Number(data.selected) || 0));
    return true;
  }

  static fromJSON(data) {
    const inventory = new Inventory({ slots: data?.capacity || 24, maxWeight: data?.maxWeight || 60 });
    inventory.restore(data);
    return inventory;
  }
}

export default Inventory;
