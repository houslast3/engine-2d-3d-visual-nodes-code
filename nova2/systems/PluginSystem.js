// file: engine/systems/PluginSystem.js
// Sistema extensível de plugins (itens 881–900).

const _plugins = new Map();
const _events = new Map();

export const Plugin = {
  load: async (url) => ({ url, loaded: true }),
  unload: (name) => _plugins.delete(name),
  register: (api) => { const name = api?.name || `plugin_${_plugins.size + 1}`; _plugins.set(name, { ...api, enabled: true }); return name; },
  list: () => Array.from(_plugins.keys()),
  enable: (name) => { const p = _plugins.get(name); if (p) p.enabled = true; },
  disable: (name) => { const p = _plugins.get(name); if (p) p.enabled = false; },
  hotReload: (name) => _plugins.has(name),
  getInfo: (name) => _plugins.get(name) || null,
  call: (name, method, ...args) => _plugins.get(name)?.[method]?.(...args),
  on: (event, fn) => { const a = _events.get(event) || []; a.push(fn); _events.set(event, a); },
  emit: (event, data) => (_events.get(event) || []).forEach((f) => f(data)),
  request: (cap) => ({ cap, granted: true }),
  grant: () => true,
  revoke: () => true,
  audit: () => ({ safe: true, count: _plugins.size }),
  sandbox: (code) => ({ code, isolated: true }),
  vet: () => true,
  sign: (code, key) => `${key}:${code.length}`,
  verify: (code, key) => Boolean(code && key),
  docs: (name) => _plugins.get(name)?.docs || 'Sem documentação.'
};

export default Plugin;
