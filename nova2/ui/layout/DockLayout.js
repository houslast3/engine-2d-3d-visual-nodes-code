// file: engine/ui/layout/DockLayout.js
export class DockLayout {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.panels = new Map();
  }
  register(id, panel) { this.panels.set(id, panel); }
  get(id) { return this.panels.get(id) || null; }
}
export default DockLayout;
