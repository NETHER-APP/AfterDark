import { ITEMS } from "../inventory/Inventory.js";

const TRADE_VALUES = {
  wood: 2, berries: 3, mushroom: 3, apple: 4, raw_meat: 6, cooked_meat: 8,
  wool: 7, hide: 5, milk: 4, fiber: 2, stone: 2, cooked_fish: 8
};

const SHELTER_ACTIONS = {
  roof: { label: "Perkuat atap", cost: 80, materials: { wood: 8, fiber: 3 }, note: "Lapisan atap lebih rapat dan tahan cuaca.", max: 2 },
  expand: { label: "Perluas ruangan", cost: 130, materials: { wood: 12, stone: 4 }, note: "Tambah ruang di sisi shelter.", max: 2 },
  storage: { label: "Bangun lemari simpan", cost: 90, materials: { wood: 6, fiber: 3 }, note: "Tempat penyimpanan tambahan di shelter.", facility: true },
  workbench: { label: "Bangun meja kerja", cost: 110, materials: { wood: 8, stone: 5 }, note: "Tempat merakit dan memperbaiki perlengkapan.", facility: true },
  rainCollector: { label: "Pasang penampung air", cost: 75, materials: { wood: 5, fiber: 2 }, note: "Mengumpulkan air hujan untuk persediaan.", facility: true }
};

const GREETINGS = [
  "Oh, kamu kembali. Perjalananmu aman? Ada yang bisa kubantu?",
  "Aku sedang merapikan persediaan. Apa yang ingin kamu lakukan?",
  "Pinewood makin ramai belakangan ini. Kamu membawa sesuatu untuk ditukar?",
  "Istirahat sebentar. Shelter itu perlu dirawat kalau sering dipakai."
];

export class NPCDialog {
  constructor(root, inventory, onChange, onToast, getShelterState, setShelterState) {
    this.root = root;
    this.inventory = inventory;
    this.onChange = onChange;
    this.onToast = onToast;
    this.getShelterState = getShelterState;
    this.setShelterState = setShelterState;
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
      else if (kind === "shelter") this.view = "shelter";
      else if (kind === "gossip") this.gossip();
      else if (kind === "back") this.view = "home";
      else if (kind === "sell") this.sell(action.dataset.item, Number(action.dataset.qty));
      else if (kind === "repair") this.repair();
      else if (kind === "build") this.build(action.dataset.build);
      else if (kind === "leave") { this.close(); return; }
      this.render();
    });
  }

  shelter() {
    const state = this.getShelterState();
    return {
      level: Math.max(0, Math.min(3, Number(state.level) || 0)),
      condition: Math.max(0, Math.min(100, Number(state.condition) || 0)),
      expansion: Math.max(0, Math.min(2, Number(state.expansion) || 0)),
      facilities: { storage: false, workbench: false, rainCollector: false, ...(state.facilities || {}) }
    };
  }

  contextGreeting() {
    const state = this.shelter();
    if (this.inventory.currency < 35) return "Koinmu tinggal sedikit. Coba tukarkan kayu, buah, atau hasil jelajah.";
    if (state.condition < 45) return "Atap shelter-mu mulai rusak. Sebaiknya diperbaiki sebelum menambah bangunan.";
    if (this.inventory.count("wood") >= 8) return "Kamu membawa banyak kayu. Kita bisa memperluas shelter atau membangun fasilitas.";
    if (this.inventory.count("berries") || this.inventory.count("apple")) return "Wah, ada hasil hutan. Sebagian bisa kamu tukarkan untuk koin.";
    if (this.inventory.count("raw_meat") || this.inventory.count("wool")) return "Hasil buruanmu terlihat bagus. Aku bisa menukarnya dengan koin.";
    if (this.inventory.count("small_potion") && this.inventory.count("wood") < 2) return "Persediaanmu perlu ditambah. Hutan di sekitar sini cukup banyak menyimpan bahan.";
    return GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
  }

  open() {
    this.view = "home";
    this.root.hidden = false;
    this.root.querySelector("[data-npc-line]").textContent = this.contextGreeting();
    this.render();
  }

  close() { this.root.hidden = true; }

  say(line) {
    this.root.querySelector("[data-npc-line]").textContent = line;
  }

  button(action, label, note = "") {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.npcAction = action;
    button.className = "npc-choice";
    const strong = document.createElement("strong");
    strong.textContent = label;
    button.append(strong);
    if (note) {
      const small = document.createElement("small");
      small.textContent = note;
      button.append(small);
    }
    return button;
  }

  hasMaterials(materials = {}) {
    return Object.entries(materials).every(([id, qty]) => this.inventory.count(id) >= qty);
  }

  costNote(action) {
    const materials = Object.entries(action.materials || {})
      .map(([id, qty]) => (ITEMS[id]?.name || id) + " " + qty).join(" · ");
    return action.cost + " ◈" + (materials ? " + " + materials : "");
  }

  sell(id, qty) {
    const amount = Math.min(this.inventory.count(id), qty);
    if (!TRADE_VALUES[id] || amount < 1 || !this.inventory.remove(id, amount)) {
      this.say("Barang itu sudah tidak ada di tasmu.");
      return;
    }
    const coins = amount * TRADE_VALUES[id];
    this.inventory.currency += coins;
    this.say("Terima kasih. " + amount + " " + (ITEMS[id]?.name || id) + " kutukar dengan " + coins + " koin. Mau lihat kebutuhan shelter?");
    this.onChange();
  }

  repair() {
    const state = this.shelter();
    const cost = 45;
    const materials = { wood: 2, fiber: 1 };
    if (state.condition >= 100) { this.say("Shelter masih dalam kondisi bagus. Belum perlu diperbaiki."); return; }
    if (this.inventory.currency < cost || !this.hasMaterials(materials)) {
      this.say("Untuk perbaikan perlu 45 koin, 2 kayu, dan 1 serat. Persediaanmu belum cukup.");
      return;
    }
    this.inventory.currency -= cost;
    for (const [id, qty] of Object.entries(materials)) this.inventory.remove(id, qty);
    state.condition = Math.min(100, state.condition + 35);
    this.setShelterState(state);
    this.say("Bagian yang rusak sudah kutambal. Shelter sekarang lebih layak untuk beristirahat.");
    this.onChange();
  }

  build(id) {
    const action = SHELTER_ACTIONS[id];
    const state = this.shelter();
    if (!action) return;
    if (action.facility && state.facilities[id]) { this.say("Fasilitas itu sudah tersedia di shelter."); return; }
    if (action.max && state[id === "roof" ? "level" : "expansion"] >= action.max) {
      this.say("Bagian shelter itu sudah mencapai ukuran terbaik untuk sekarang."); return;
    }
    if (this.inventory.currency < action.cost || !this.hasMaterials(action.materials)) {
      this.say("Bahan atau koin belum cukup. " + this.costNote(action) + " dibutuhkan.");
      return;
    }
    this.inventory.currency -= action.cost;
    for (const [material, qty] of Object.entries(action.materials)) this.inventory.remove(material, qty);
    if (id === "roof") state.level += 1;
    else if (id === "expand") state.expansion += 1;
    else state.facilities[id] = true;
    this.setShelterState(state);
    this.say(action.label + " selesai! " + action.note);
    this.onChange();
  }

  gossip() {
    const state = this.shelter();
    let line;
    if (this.inventory.currency < 30) line = "Kalau butuh koin, jual hasil hutan. Kayu, buah, wol, dan hasil buruan punya nilai.";
    else if (state.condition < 60) line = "Kulihat ada papan yang mulai lapuk di shelter-mu. Perbaiki dulu sebelum memperluasnya.";
    else if (state.expansion === 0) line = "Kalau punya kayu dan batu, kita bisa menambah ruangan di sisi shelter.";
    else if (!state.facilities.workbench) line = "Meja kerja akan berguna untuk merakit barang. Aku bisa bantu membangunnya.";
    else if (!state.facilities.rainCollector) line = "Penampung air bisa membantu persediaan saat cuaca kering.";
    else line = "Kamu sudah menata shelter dengan baik. Jelajahi hutan, nanti kita bisa tambah fasilitas lain.";
    this.say(line);
  }

  render() {
    const content = this.root.querySelector("[data-npc-content]");
    content.replaceChildren();
    const state = this.shelter();
    if (this.view === "home") {
      const choices = [
        ["trade", "Tukar barang", "Jual hasil alam dan hasil buruan"],
        ["shelter", "Urus shelter", "Perbaiki, tingkatkan, atau perluas"],
        ["gossip", "Tanya kabar", "Info berdasarkan keadaanmu"],
        ["leave", "Sampai nanti", "Akhiri percakapan"]
      ];
      for (const [action, label, note] of choices) content.append(this.button(action, label, note));
    } else {
      content.append(this.button("back", "← Kembali"));
      if (this.view === "trade") {
        const entries = Object.entries(TRADE_VALUES).filter(([id]) => this.inventory.count(id) > 0);
        if (!entries.length) {
          const empty = document.createElement("p");
          empty.className = "npc-empty";
          empty.textContent = "Belum ada barang untuk ditukar. Coba cari buah, kayu, jamur, atau hasil buruan.";
          content.append(empty);
        }
        for (const [id, price] of entries) {
          const qty = this.inventory.count(id);
          const row = document.createElement("div");
          row.className = "npc-trade-row";
          const label = document.createElement("span");
          label.textContent = (ITEMS[id]?.icon || "📦") + " " + (ITEMS[id]?.name || id) + " ×" + qty;
          const sell = this.button("sell", "Jual 1 · +" + price + " ◈");
          sell.dataset.item = id; sell.dataset.qty = "1";
          row.append(label, sell);
          if (qty > 1) {
            const all = this.button("sell", "Jual semua · +" + qty * price + " ◈");
            all.dataset.item = id; all.dataset.qty = String(qty);
            row.append(all);
          }
          content.append(row);
        }
      } else if (this.view === "shelter") {
        const summary = document.createElement("p");
        summary.className = "npc-empty";
        summary.textContent = "Shelter · kondisi " + state.condition + "% · atap Lv." + state.level + " · ruang +" + state.expansion;
        content.append(summary);
        if (state.condition < 100) {
          const repair = this.button("repair", "Perbaiki shelter", "45 ◈ + kayu 2 + serat 1 · pulihkan 35%");
          repair.disabled = this.inventory.currency < 45 || !this.hasMaterials({ wood: 2, fiber: 1 });
          content.append(repair);
        } else {
          content.append(this.button("repair", "Kondisi shelter bagus", "Tidak perlu perbaikan"));
        }
        for (const [id, action] of Object.entries(SHELTER_ACTIONS)) {
          const stateValue = id === "roof" ? state.level : state.expansion;
          const done = action.facility ? state.facilities[id] : stateValue >= action.max;
          if (done) continue;
          const choice = this.button("build", action.label, this.costNote(action) + " · " + action.note);
          choice.dataset.build = id;
          choice.disabled = this.inventory.currency < action.cost || !this.hasMaterials(action.materials);
          content.append(choice);
        }
        const facilities = document.createElement("p");
        facilities.className = "npc-empty";
        facilities.textContent = "Fasilitas: " + [
          state.facilities.storage ? "lemari simpan ✓" : "lemari simpan —",
          state.facilities.workbench ? "meja kerja ✓" : "meja kerja —",
          state.facilities.rainCollector ? "penampung air ✓" : "penampung air —"
        ].join(" · ");
        content.append(facilities);
      }
    }
    this.root.querySelector("[data-npc-coins]").textContent = String(this.inventory.currency);
  }
}

export default NPCDialog;
