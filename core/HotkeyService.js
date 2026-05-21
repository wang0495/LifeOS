class HotkeyService {
  constructor() {
    this.bound = false;
    this.handler = this.onKeyDown.bind(this);
  }

  initialize() {
    if (this.bound) return;
    window.addEventListener('keydown', this.handler);
    this.bound = true;
    console.log('[HotkeyService] initialized');
  }

  onKeyDown(e) {
    try {
      const isCmdOrCtrl = e.ctrlKey || e.metaKey;
      const key = (e.key || '').toLowerCase();
      if (isCmdOrCtrl && key === 'k') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('hotkey:commandPalette.toggle'));
      }
      if (isCmdOrCtrl && key === '/') {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('hotkey:help.toggle'));
      }
    } catch (err) {
      console.error('[HotkeyService] keydown error', err);
    }
  }

  cleanup() {
    if (!this.bound) return;
    window.removeEventListener('keydown', this.handler);
    this.bound = false;
  }
}

export const hotkeyService = new HotkeyService();
export default hotkeyService;