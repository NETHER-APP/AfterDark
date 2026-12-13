export class FullscreenController {
  constructor(button, onMessage = () => {}) {
    this.button = button;
    this.onMessage = onMessage;
    this.autoAttempted = false;
    this.handleClick = () => this.toggle();
    this.handleChange = () => this.updateButton();
    this.handleGesture = (event) => {
      if (this.autoAttempted || !this.isLandscape()) return;
      if (this.button && (event.target === this.button || this.button.contains(event.target))) return;
      this.autoAttempted = true;
      this.enterFromGesture();
    };
    this.button.addEventListener("click", this.handleClick);
    document.addEventListener("fullscreenchange", this.handleChange);
    window.addEventListener("orientationchange", this.handleChange, { passive: true });
    window.addEventListener("resize", this.handleChange, { passive: true });
    window.addEventListener("pointerdown", this.handleGesture, { capture: true, passive: true });
    this.updateButton();
  }

  isLandscape() {
    return window.matchMedia?.("(orientation: landscape)")?.matches ||
      (window.innerWidth > window.innerHeight);
  }

  isInstalledFullscreen() {
    return window.matchMedia?.("(display-mode: fullscreen)")?.matches ||
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      navigator.standalone === true;
  }

  async lockLandscape() {
    try {
      if (screen.orientation?.lock) await screen.orientation.lock("landscape");
    } catch {
      this.onMessage("Layar penuh aktif. Putar perangkat ke landscape bila belum terkunci.");
    }
  }

  async enterFromGesture() {
    if (document.fullscreenElement || this.isInstalledFullscreen()) {
      await this.lockLandscape();
      return true;
    }
    if (!document.documentElement.requestFullscreen) return false;
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      await this.lockLandscape();
      this.onMessage("Mode landscape fullscreen aktif.");
      this.updateButton();
      return true;
    } catch {
      // Browsers may deny fullscreen even during a gesture; the manifest handles installed PWA mode.
      this.updateButton();
      return false;
    }
  }

  async toggle() {
    try {
      if (!document.fullscreenElement && !this.isInstalledFullscreen()) {
        if (!document.documentElement.requestFullscreen) {
          this.onMessage("Fullscreen otomatis tidak didukung browser ini. Instal AFTERDARK sebagai PWA untuk mode fullscreen.");
          return;
        }
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
        await this.lockLandscape();
        this.onMessage("Mode landscape fullscreen aktif.");
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        try { screen.orientation?.unlock?.(); } catch {}
        this.onMessage("Keluar dari layar penuh.");
      } else {
        this.onMessage("Mode fullscreen aplikasi aktif dari launcher.");
      }
    } catch {
      this.onMessage("Browser membatasi fullscreen otomatis. Gunakan menu browser atau instal PWA AFTERDARK.");
    }
    this.updateButton();
  }

  updateButton() {
    const active = Boolean(document.fullscreenElement) || this.isInstalledFullscreen();
    this.button.textContent = active ? "⤢" : "⛶";
    this.button.setAttribute("aria-label", active ? "Mode layar penuh aktif" : "Layar penuh landscape");
    this.button.title = active ? "Mode layar penuh aktif" : "Masuk layar penuh";
  }

  destroy() {
    this.button.removeEventListener("click", this.handleClick);
    document.removeEventListener("fullscreenchange", this.handleChange);
    window.removeEventListener("orientationchange", this.handleChange);
    window.removeEventListener("resize", this.handleChange);
    window.removeEventListener("pointerdown", this.handleGesture, true);
  }
}

export default FullscreenController;
