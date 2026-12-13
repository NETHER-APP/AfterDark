import { ITEMS } from "../inventory/Inventory.js";

const TRADE_VALUES = {
  wood: 2, berries: 3, mushroom: 3, apple: 4, raw_meat: 6, cooked_meat: 8,
  wool: 7, hide: 5, milk: 4, fiber: 2, stone: 2,
  mushroom: 3, cooked_fish: 8
};
const UPGRADES = [
  { name: "Perbaiki atap", cost: 80, description: "Atap lebih rapat dan melindungi barang." },
  { name: "Perluas ruang", cost: 160, description: "Shelter punya ruang simpan tambahan." },
  { name: "Perkuat fondasi", cost: 300, description: "Shelter jadi tempat singgah yang lebih kokoh." }
];
const GREETINGS = [
  "Jalanan hutan lagi ramai. Ada hasil alam yang mau kamu tukar?",
  "Kabar baik: aku punya beberapa koin. Apa yang kamu bawa?",
  "Perjalanan jauh bikin lapar, ya? Tunjukkan hasil jelajahmu.",
  "Aku Mira. Barang bagus selalu punya nilai di kemah ini."
];

export class NPCDialog {
  constructor(root, inventory, onChange, onToast, getShelterLevel, setShelterLevel) {
    this.root = root;
    this.inventory = inventory;
    this.onChange = onChange;
    this.onToast = onToast;
    this.getShelterLevel = getShelterLevel;
    this.setShelterLevel = setShelterLevel;
    this.view = "home";
    this.bind();
  }

  bind() {
    this.root.querySelector("[data-npc-close]").addEventListener("click", () => this.close());
    this.root.addEventListener("click", (event) => {
      const action = event.target.closest("[data-npc-action]");
      if (!action) return;
      const kind = action.dataset.npcAction;
      if (kind === "trade") this.view = "trade";
      else if (kind === "upgrade") this.view = "upgrade";
      else if (kind === "gossip") {
        this.root.querySelector("[data-npc-line]").textContent =
          ["Aku dengar ada padang rumput luas di sebelah timur.", "Hewan biasanya berkumpul sesuai habitatnya. Cari jejak di area terbuka.", "Buah liar tumbuh lagi jauh dari jalur utama.", "Jangan habiskan semua stamina untuk satu perjalanan."][Math.floor(Math.random() * 4)];
        return;
      } else if (kind === "back") this.view = "home";
      else if (kind === "sell") this.sell(action.dataset.item, Number(action.dataset.qty));
      else if (kind === "shelter") this.upgradeShelter();
      this.render();
    });
  }

  open() {
    this.view = "home";
    this.root.hidden = false;
    const lines = GREETINGS;
    this.root.querySelector("[data-npc-line]").textContent = lines[Math.floor(Math.random() * lines.length)];
    this.render();
  }

  close() { this.root.hidden = true; }

  sell(id, qty) {
    const price = TRADE_VALUES[id] || 1;
    const amount = Math.min(this.inventory.count(id), qty);
    if (amount < 1 || !this.inventory.remove(id, amount)) {
      this.onToast("Barang itu tidak ada di tas.");
      return;
    }
    const coins = amount * price;
    this.inventory.currency += coins;
    this.onToast("Barter berhasil · +" + coins + " koin");
    this.onChange();
    this.render();
  }

  upgradeShelter() {
    const level = this.getShelterLevel();
    const next = UPGRADES[level];
    if (!next) { this.onToast("Shelter sudah mencapai level maksimum."); return; }
    if (this.inventory.currency < next.cost) {
      this.onToast("Koin belum cukup. Jual hasil jelajahmu dulu.");
      return;
    }
    this.inventory.currency -= next.cost;
    this.setShelterLevel(level + 1);
    this.onToast("Shelter ditingkatkan: " + next.name);
    this.onChange();
    this.render();
  }

  render() {
    const content = this.root.querySelector("[data-npc-content]");
    content.replaceChildren();
    if (this.view === "home") {
      for (const [action, label, note] of [
        ["trade", "TUKAR BARANG", "Jual hasil alam dan hasil buruan"],
        ["upgrade", "UPGRADE SHELTER", "Gunakan koin untuk memperbaiki shelter"],
        ["gossip", "TANYA KABAR", "Dengar kabar dari sekitar hutan"]
      ]) {
        const button = document.createElement("button");
        button.type = "button"; button.dataset.npcAction = action;
        const strong = document.createElement("strong"); strong.textContent = label;
        const small = document.createElement("small"); small.textContent = note;
        button.append(strong, small); content.append(button);
      }
    } else {
      const back = document.createElement("button");
      back.type = "button"; back.dataset.npcAction = "back"; back.textContent = "← KEMBALI";
      content.append(back);
      if (this.view === "trade") {
        const heading = document.createElement("h3"); heading.textContent = "BARANG YANG BISA DITUKAR";
        content.append(heading);
        for (const [id, price] of Object.entries(TRADE_VALUES)) {
          const qty = this.inventory.count(id);
          if (!qty) continue;
          const row = document.createElement("div"); row.className = "npc-trade-row";
          const label = document.createElement("span");
          label.textContent = (ITEMS[id]?.icon || "📦") + " " + (ITEMS[id]?.name || id) + " ×" + qty;
          const sell = document.createElement("button"); sell.type = "button";
          sell.dataset.npcAction = "sell"; sell.dataset.item = id; sell.dataset.qty = "1";
          sell.textContent = "+ " + price + " ◈";
          row.append(label, sell);
          if (qty > 1) {
            const all = document.createElement("button"); all.type = "button";
            all.dataset.npcAction = "sell"; all.dataset.item = id; all.dataset.qty = String(qty);
            all.textContent = "SEMUA";
            row.append(all);
          }
          content.append(row);
        }
        if (!content.querySelector(".npc-trade-row")) {
          const empty = document.createElement("p"); empty.textContent = "Belum ada barang untuk ditukar. Cari buah, kayu, atau hasil buruan.";
          content.append(empty);
        }
      } else {
        const level = this.getShelterLevel();
        const next = UPGRADES[level];
        const status = document.createElement("p");
        status.textContent = "LEVEL SHELTER " + level + " / " + UPGRADES.length;
        content.append(status);
        if (next) {
          const card = document.createElement("article"); card.className = "npc-upgrade-card";
          const name = document.createElement("strong"); name.textContent = next.name;
          const desc = document.createElement("p"); desc.textContent = next.description;
          const buy = document.createElement("button"); buy.type = "button";
          buy.dataset.npcAction = "shelter"; buy.textContent = "UPGRADE · " + next.cost + " ◈";
          buy.disabled = this.inventory.currency < next.cost;
          card.append(name, desc, buy); content.append(card);
        } else {
          const done = document.createElement("p"); done.textContent = "Shelter sudah kokoh. Terima kasih sudah membangun kemah ini.";
          content.append(done);
        }
      }
    }
    this.root.querySelector("[data-npc-coins]").textContent = String(this.inventory.currency);
  }
}
export default NPCDialog;
