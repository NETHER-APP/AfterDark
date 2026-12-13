import { ITEMS, RECIPES } from "../inventory/Inventory.js";

export class InventoryUI {
  constructor(root, inventory, player, onChange = () => {}, onToast = () => {}) {
    this.root = root;
    this.inventory = inventory;
    this.player = player;
    this.onChange = onChange;
    this.onToast = onToast;
    this.selectedIndex = 0;
    this.tab = "items";
    this.bind();
    this.render();
  }

  bind() {
    this.root.querySelector("[data-close-inventory]").addEventListener("click", () => this.close());
    this.root.querySelectorAll("[data-inventory-tab]").forEach((button) => {
      button.addEventListener("click", () => {
        this.tab = button.dataset.inventoryTab;
        this.render();
      });
    });
    this.root.querySelector("[data-upgrade-bag]").addEventListener("click", () => {
      const result = this.inventory.upgradeBag();
      this.onToast(result.message);
      if (result.ok) this.onChange();
      this.render();
    });
    this.root.querySelector("[data-sort-inventory]").addEventListener("click", () => {
      this.inventory.sort();
      this.render();
      this.onChange();
    });
    this.root.querySelector("[data-item-use]").addEventListener("click", () => this.useSelected());
    this.root.querySelector("[data-item-equip]").addEventListener("click", () => this.equipSelected());
    this.root.querySelector("[data-item-drop]").addEventListener("click", () => this.dropSelected());
    this.root.querySelector("[data-item-quick]").addEventListener("click", () => this.assignQuickSlot());
    this.onKeyDown = (event) => { if (event.key === "Escape" && !this.root.hidden) this.close(); };
    window.addEventListener("keydown", this.onKeyDown);
  }

  open() { this.root.hidden = false; this.render(); }
  close() { this.root.hidden = true; }
  destroy() { window.removeEventListener("keydown", this.onKeyDown); }
  toggle() { this.root.hidden ? this.open() : this.close(); }

  useSelected() {
    const slot = this.inventory.items[this.selectedIndex];
    if (!slot) return;
    const result = this.inventory.useItem(slot.id, this.player);
    this.onToast(result.message);
    if (result.ok) this.onChange();
    this.render();
  }

  equipSelected() {
    const result = this.inventory.equip(this.selectedIndex);
    this.onToast(result.message);
    if (result.ok) this.onChange();
    this.render();
  }

  assignQuickSlot() {
    const slot = this.inventory.items[this.selectedIndex];
    if (!slot) return;
    let index = this.inventory.quickbar.findIndex((id) => !id);
    if (index < 0) index = 0;
    this.inventory.assignQuickbar(index, slot.id);
    this.onToast(ITEMS[slot.id].name + " ditambahkan ke quick slot " + (index + 1) + ".");
    this.onChange();
    this.render();
  }

  dropSelected() {
    const dropped = this.inventory.drop(this.selectedIndex, 1);
    if (!dropped) return;
    this.onToast("1× " + ITEMS[dropped.id].name + " dibuang.");
    this.onChange();
    this.render();
  }

  render() {
    const slots = this.root.querySelector("[data-inventory-grid]");
    slots.replaceChildren();
    this.inventory.items.forEach((slot, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "inventory-slot" + (this.selectedIndex === index ? " selected" : "") + (slot ? "" : " empty");
      button.setAttribute("aria-label", slot ? ITEMS[slot.id].name + " × " + slot.qty : "Slot kosong");
      if (slot) {
        const def = ITEMS[slot.id];
        const icon = document.createElement("span");
        icon.className = "slot-icon";
        icon.textContent = def.icon;
        const amount = document.createElement("small");
        amount.textContent = slot.qty > 1 ? String(slot.qty) : "";
        const name = document.createElement("i");
        name.textContent = def.name;
        button.append(icon, amount, name);
      } else {
        const empty = document.createElement("span");
        empty.className = "empty-mark";
        empty.textContent = "·";
        button.append(empty);
      }
      button.addEventListener("click", () => {
        this.selectedIndex = index;
        this.render();
      });
      slots.append(button);
    });

    const selected = this.inventory.items[this.selectedIndex];
    const details = this.root.querySelector("[data-item-details]");
    details.replaceChildren();
    if (selected) {
      const def = ITEMS[selected.id];
      const title = document.createElement("h3"); title.textContent = def.name;
      const summary = document.createElement("p"); summary.textContent = def.description;
      const meta = document.createElement("small");
      meta.textContent = def.rarity.toUpperCase() + " · " + (def.weight * selected.qty).toFixed(1) + " KG · ×" + selected.qty;
      details.append(title, summary, meta);
      this.root.querySelector("[data-item-use]").disabled = !def.effect;
      this.root.querySelector("[data-item-equip]").disabled = !def.equipSlot;
      this.root.querySelector("[data-item-quick]").disabled = !def.effect;
      this.root.querySelector("[data-item-drop]").disabled = false;
    } else {
      const title = document.createElement("h3"); title.textContent = "Pilih item";
      const summary = document.createElement("p"); summary.textContent = "Pilih slot untuk melihat detail dan aksi item.";
      details.append(title, summary);
      this.root.querySelector("[data-item-use]").disabled = true;
      this.root.querySelector("[data-item-equip]").disabled = true;
      this.root.querySelector("[data-item-quick]").disabled = true;
      this.root.querySelector("[data-item-drop]").disabled = true;
    }

    const equipment = this.root.querySelector("[data-equipment]");
    equipment.replaceChildren();
    for (const [slotKey, label] of [["tool","TOOL"],["weapon","WEAPON"],["head","HEAD"]]) {
      const row = document.createElement("div");
      row.className = "equipment-row";
      const slotTitle = document.createElement("span"); slotTitle.textContent = label;
      const item = this.inventory.equipment[slotKey];
      const value = document.createElement("strong");
      value.textContent = item ? ITEMS[item].icon + " " + ITEMS[item].name : "EMPTY";
      row.append(slotTitle, value);
      equipment.append(row);
    }

    this.root.querySelector("[data-inventory-weight]").textContent =
      this.inventory.weight.toFixed(1) + " / " + this.inventory.maxWeight + " KG";
    this.root.querySelector("[data-inventory-slots]").textContent =
      this.inventory.items.filter(Boolean).length + " / " + this.inventory.capacity + " SLOTS";
    const upgrade = this.root.querySelector("[data-upgrade-bag]");
    upgrade.disabled = this.inventory.capacity >= 48 || this.inventory.currency < 100;
    upgrade.textContent = this.inventory.capacity >= 48 ? "MAX BAG" : "UPGRADE BAG · 100 ◈";
    this.root.querySelector("[data-inventory-currency]").textContent = String(this.inventory.currency);
    this.root.querySelector("[data-tab-items-panel]").hidden = this.tab !== "items";
    this.root.querySelector("[data-tab-craft-panel]").hidden = this.tab !== "craft";
    this.root.querySelectorAll("[data-inventory-tab]").forEach((button) => {
      button.classList.toggle("active", button.dataset.inventoryTab === this.tab);
    });
    if (this.tab === "craft") this.renderRecipes();
  }

  renderRecipes() {
    const list = this.root.querySelector("[data-recipe-list]");
    list.replaceChildren();
    for (const [id, recipe] of Object.entries(RECIPES)) {
      const row = document.createElement("article");
      row.className = "recipe-row";
      const icon = document.createElement("span"); icon.textContent = recipe.icon;
      const details = document.createElement("div");
      const name = document.createElement("strong"); name.textContent = recipe.name;
      const description = document.createElement("small"); description.textContent = recipe.description;
      const costs = document.createElement("p");
      costs.textContent = Object.entries(recipe.needs).map(([item, qty]) => qty + "× " + ITEMS[item].name).join(" · ");
      details.append(name, description, costs);
      const craft = document.createElement("button"); craft.type = "button"; craft.textContent = "CRAFT";
      craft.addEventListener("click", () => {
        const result = this.inventory.craft(id);
        this.onToast(result.message);
        if (result.ok) this.onChange();
        this.render();
      });
      row.append(icon, details, craft);
      list.append(row);
    }
  }
}

export default InventoryUI;
