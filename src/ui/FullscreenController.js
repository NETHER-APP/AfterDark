export class FullscreenController {
  constructor(button, onMessage = () => {}) {
    this.button = button;
    this.onMessage = onMessage;
    this.handleClick = () => this.toggle();
    this.handleChange = () => this.updateButton();
    this.button.addEventListener("click", this.handleClick);
    document.addEventListener("fullscreenchange", this.handleChange);
    screen.orientation?.addEventListener?.("change", this.handleChange);
    this.updateButton();
  }

  async toggle() {
    try {
      if (!document.fullscreenElement) {
        if (!document.documentElement.requestFullscreen) {
          this.onMessage("Fullscreen tidak didukung browser ini. Coba instal sebagai aplikasi web.");
          return;
        }
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
        try {
          await screen.orientation?.lock?.("landscape");
        } catch {
          this.onMessage("Layar penuh aktif. Putar perangkat ke landscape bila belum berubah.");
        }
        this.onMessage("Mode landscape fullscreen aktif.");
      } else {
        await document.exitFullscreen();
        try { screen.orientation?.unlock?.(); } catch {}
        this.onMessage("Keluar dari layar penuh.");
      }
    } catch (error) {
      this.onMessage("Browser menolak fullscreen. Gunakan menu browser atau instal PWA AFTERDARK.");
    }
    this.updateButton();
  }

  updateButton() {
    const active = Boolean(document.fullscreenElement);
    this.button.textContent = active ? "⤢" : "⛶";
    this.button.setAttribute("aria-label", active ? "Keluar dari layar penuh" : "Layar penuh landscape");
    this.button.title = active ? "Keluar dari layar penuh" : "Aktifkan layar penuh";
  }
}

export default FullscreenController;
