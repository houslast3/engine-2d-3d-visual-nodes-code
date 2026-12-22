// file: engine/input/Gamepad.js
// Suporte a Gamepad API (itens 401–405).

export class GamepadInput {
  constructor() {
    this._onConnect = [];
    this._onDisconnect = [];
    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', (e) => { for (const f of this._onConnect) f(e.gamepad); });
      window.addEventListener('gamepaddisconnected', (e) => { for (const f of this._onDisconnect) f(e.gamepad); });
    }
  }

  onConnect(fn) { this._onConnect.push(fn); }
  onDisconnect(fn) { this._onDisconnect.push(fn); }
  _pad(idx = 0) { return typeof navigator !== 'undefined' ? (navigator.getGamepads?.()?.[idx] || null) : null; }
  getAxis(pad = 0, idx = 0) { return this._pad(pad)?.axes?.[idx] ?? 0; }
  isDown(pad = 0, btn = 0) { return Boolean(this._pad(pad)?.buttons?.[btn]?.pressed); }
  rumble(pad = 0, strength = 0.5, dur = 150) {
    const gp = this._pad(pad);
    gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: dur, strongMagnitude: strength, weakMagnitude: strength });
  }
}

export default GamepadInput;
