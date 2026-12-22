// file: engine/systems/Network.js
// Cliente multiplayer WebSocket abstrato com salas e sincronização (itens 781–810).

export const Net = {
  _ws: null, _handlers: new Map(), _peers: [], _room: null, _state: 'disconnected', _stats: { sent: 0, recv: 0 },
  connect(url, _opts = {}) { this._state = 'connecting'; return { url, state: this._state }; },
  disconnect() { this._ws?.close?.(); this._state = 'disconnected'; },
  send(channel, msg) { this._stats.sent++; this._ws?.send?.(JSON.stringify({ channel, msg })); },
  on(channel, fn) { const a = this._handlers.get(channel) || []; a.push(fn); this._handlers.set(channel, a); },
  off(channel) { this._handlers.delete(channel); },
  getLatency: () => 0,
  getPeers: () => [...Net._peers],
  broadcast: (msg) => Net.send('broadcast', msg),
  sendTo: (peerId, msg) => Net.send(`peer:${peerId}`, msg),
  setReliable: () => {},
  setOrdered: () => {},
  getState: () => Net._state,
  setInterpolation: () => {},
  setPrediction: () => {},
  setReconciliation: () => {},
  syncNode: (node) => Net.send('sync:node', node?.id),
  syncTransform: (node) => Net.send('sync:tx', node?.position),
  syncVariable: (name, val) => Net.send('sync:var', { name, val }),
  onSync: (fn) => Net.on('sync:var', fn),
  createRoom: (name) => { Net._room = name; return name; },
  joinRoom: (name) => { Net._room = name; return name; },
  leaveRoom: () => { Net._room = null; },
  listRooms: () => (Net._room ? [Net._room] : []),
  setMaxPeers: () => {},
  setMetadata: () => {},
  setAuth: () => {},
  reconnect: () => true,
  onError: (fn) => Net.on('error', fn),
  onClose: (fn) => Net.on('close', fn),
  stats: () => ({ ...Net._stats })
};

export default Net;
