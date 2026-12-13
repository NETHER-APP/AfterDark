const DB_NAME = "afterdark-local-save";
const DB_VERSION = 1;
const STORE = "profiles";
const PROFILE_KEY = "active";

export class SaveManager {
  constructor() { this.database = null; this.available = typeof indexedDB !== "undefined"; }

  open() {
    if (!this.available) return Promise.resolve(null);
    if (this.database) return Promise.resolve(this.database);
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => { this.database = request.result; resolve(this.database); };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Database save sedang digunakan tab lain."));
    });
  }

  async load() {
    try {
      const db = await this.open();
      if (!db) {
        const raw = localStorage.getItem("afterdark-save-v1");
        return raw ? JSON.parse(raw) : null;
      }
      return await new Promise((resolve, reject) => {
        const request = db.transaction(STORE, "readonly").objectStore(STORE).get(PROFILE_KEY);
        request.onsuccess = () => resolve(request.result?.payload || null);
        request.onerror = () => reject(request.error);
      });
    } catch (error) {
      console.warn("AFTERDARK save load failed:", error);
      try { const raw = localStorage.getItem("afterdark-save-v1"); return raw ? JSON.parse(raw) : null; }
      catch { return null; }
    }
  }

  async save(payload) {
    const envelope = { version: 1, savedAt: Date.now(), ...payload };
    try {
      const db = await this.open();
      if (!db) throw new Error("IndexedDB tidak tersedia.");
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put({ id: PROFILE_KEY, payload: envelope });
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("Save dibatalkan."));
      });
      return true;
    } catch (error) {
      console.warn("AFTERDARK IndexedDB save fallback:", error);
      try {
        localStorage.setItem("afterdark-save-v1", JSON.stringify(envelope));
        return true;
      } catch (fallbackError) {
        console.warn("AFTERDARK local save failed:", fallbackError);
        return false;
      }
    }
  }

  close() { this.database?.close(); this.database = null; }
}

export default SaveManager;
