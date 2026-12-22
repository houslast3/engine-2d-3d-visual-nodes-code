// file: engine/scripting/VisualGraph.js
// Modelo de grafo visual editável com variáveis globais, conexões tipadas e script base inicial.

import { defaultNodeRegistry } from './NodeRegistry.js';
import { ScriptCompiler } from './ScriptCompiler.js';
import { NodeExecutor } from './NodeExecutor.js';

let NEXT_GNODE_ID = 1;

export class VisualGraph {
  constructor(registry = defaultNodeRegistry) {
    this.registry = registry;
    this.nodes = [];
    this.edges = [];
    this.variables = { pontos: 0, velocidade: 5 };
    this.liveEnabled = true;
    this.compiler = new ScriptCompiler(registry);
    this.executor = new NodeExecutor(registry);
    this._seedDefaultGraph();
  }

  _seedDefaultGraph() {
    // Linha 1: Ao Iniciar -> Variável -> Log -> Som
    const start = this.addNode('event.onStart', { x: 24, y: 24 });
    const varInit = this.addNode('var.set', { x: 304, y: 24 }, { name: 'pontos', value: '0' });
    const log = this.addNode('action.log', { x: 584, y: 24 }, { message: 'Visual Script ativo!' });
    const sfx = this.addNode('audio.playSFX', { x: 864, y: 24 }, { clip: 'coin' });
    this.connect(start.id, 'flow', varInit.id, 'flow');
    this.connect(varInit.id, 'flow', log.id, 'flow');
    this.connect(log.id, 'flow', sfx.id, 'flow');

    // Linha 2: Exemplo de entrada de teclado -> position.x += 12 -> +Score
    const keyR = this.addNode('event.onKeyDown', { x: 24, y: 175 }, { key: 'KeyJ' });
    const setX = this.addNode('action.setProp', { x: 304, y: 175 }, { node: '@selected', prop: 'position.x', op: '+=', value: '2' });
    const incScore = this.addNode('var.inc', { x: 584, y: 175 }, { name: 'pontos', amount: 10 });
    const toast = this.addNode('ui.toast', { x: 864, y: 175 }, { message: 'Moveu X +2!', type: 'success' });
    this.connect(keyR.id, 'flow', setX.id, 'flow');
    this.connect(setX.id, 'flow', incScore.id, 'flow');
    this.connect(incScore.id, 'flow', toast.id, 'flow');

    // Linha 3: Frame Update -> Rotacionar (editável!)
    const upd = this.addNode('event.onUpdate', { x: 24, y: 365 });
    const rot = this.addNode('action.rotate', { x: 304, y: 365 }, { node: 'GoalPortal', axis: 'z', angle: 0.02 });
    const apiCall = this.addNode('api.call', { x: 584, y: 365 }, { namespace: 'Game', method: 'getScore', args: '[]' });
    this.connect(upd.id, 'flow', rot.id, 'flow');
    this.connect(rot.id, 'flow', apiCall.id, 'flow');
  }

  static create() {
    const g = new VisualGraph();
    g.nodes = [];
    g.edges = [];
    return g;
  }

  addNode(type, pos = { x: 80, y: 80 }, params = null) {
    const def = this.registry.get(type) || {
      type, category: 'Transform', color: '#4f8cff', label: type,
      inputs: ['flow'], outputs: ['flow'], params: {}, fields: []
    };
    const node = {
      id: `vg_${NEXT_GNODE_ID++}`,
      type: def.type,
      label: def.label,
      category: def.category,
      color: def.color,
      x: pos.x ?? 80,
      y: pos.y ?? 80,
      inputs: [...def.inputs],
      outputs: [...def.outputs],
      params: { ...def.params, ...(params || {}) },
      fields: def.fields || []
    };
    this.nodes.push(node);
    return node;
  }

  duplicateNode(id) {
    const src = this.nodes.find((n) => n.id === id);
    if (!src) return null;
    return this.addNode(src.type, { x: src.x + 28, y: src.y + 28 }, { ...src.params });
  }

  removeNode(id) {
    this.nodes = this.nodes.filter((n) => n.id !== id);
    this.edges = this.edges.filter((e) => e.fromId !== id && e.toId !== id);
  }

  connect(fromId, fromPort, toId, toPort) {
    if (fromId === toId) return null;
    const exists = this.edges.some((e) => e.fromId === fromId && e.fromPort === fromPort && e.toId === toId && e.toPort === toPort);
    if (exists) return null;
    const edge = { id: `edge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, fromId, fromPort, toId, toPort };
    this.edges.push(edge);
    return edge;
  }

  disconnect(edgeOrId) {
    const id = typeof edgeOrId === 'string' ? edgeOrId : edgeOrId?.id;
    this.edges = this.edges.filter((e) => e.id !== id);
  }

  execute(eventType = 'event.onStart', context = {}) {
    return this.executor.execute(this, eventType, context);
  }

  toCode() {
    return this.compiler.compile(this);
  }

  compile() {
    return this.toCode();
  }

  /**
   * Sincroniza código JS -> Visual Script Nodes.
   * Reconhece padrões conhecidos (var.set, action.log, action.toast, audio.playPreset,
   * action.setScore, physics.inputMove2D, physics.jumpInput2D, physics.gravity2D, action.setProp).
   * Qualquer lógica extra que não exista como node nativo vira um node `script.custom`!
   */
  syncFromCode(code = '') {
    const raw = String(code || '').trim();
    if (!raw) return { matched: 0, customNode: false };

    const lines = raw.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//') && !l.startsWith('/*') && !l.startsWith('*'));
    const extra = [];
    let matched = 0;

    let anchor = this.nodes.find((n) => n.type === 'event.onStart') || this.addNode('event.onStart', { x: 24, y: 24 });
    let nextX = Math.max(280, ...this.nodes.map((n) => n.x)) + 40;
    const baseY = 580;
    let col = 0;
    const attach = (type, params) => {
      const node = this.addNode(type, { x: 28 + col * 260, y: baseY }, params);
      col += 1;
      if (anchor) this.connect(anchor.id, 'flow', node.id, 'flow');
      anchor = node;
      matched += 1;
    };

    for (const line of lines) {
      let m;
      if ((m = line.match(/setVar\(\s*['"](\w+)['"]\s*,\s*([^)]+)\)/)) || (m = line.match(/vars\.(\w+)\s*=\s*([^;]+)/))) {
        const existing = this.nodes.find((n) => n.type === 'var.set' && n.params?.name === m[1]);
        const val = m[2].trim().replace(/^['"]|['"]$/g, '');
        if (existing) { existing.params.value = val; matched += 1; }
        else attach('var.set', { name: m[1], value: val });
      } else if ((m = line.match(/(?:addScore|setScore)\(\s*(-?\d+)/))) {
        const existing = this.nodes.find((n) => n.type === 'action.setScore');
        if (existing) { existing.params.amount = Number(m[1]); matched += 1; }
        else attach('action.setScore', { amount: Number(m[1]) });
      } else if ((m = line.match(/play(?:Preset|SFX)\(\s*['"](\w+)['"]\s*\)/))) {
        attach('audio.playPreset', { preset: m[1] });
      } else if ((m = line.match(/(?:showToast|toast|notify)\(\s*['"]([^'"]+)['"]/))) {
        attach('action.toast', { text: m[1], kind: 'info' });
      } else if ((m = line.match(/console\.log\(\s*['"]([^'"]+)['"]/))) {
        attach('action.log', { message: m[1] });
      } else if ((m = line.match(/(?:speed|velocidade)\s*=\s*(\d+)/i))) {
        const mv = this.nodes.find((n) => n.type === 'physics.inputMove2D');
        if (mv) { mv.params.speed = Number(m[1]); matched += 1; }
        else attach('physics.inputMove2D', { node: '@player', speed: Number(m[1]) });
      } else if ((m = line.match(/(?:gravity|gravidade)\s*=\s*(\d+)/i))) {
        const gv = this.nodes.find((n) => n.type === 'physics.gravity2D');
        if (gv) { gv.params.gravity = Number(m[1]); matched += 1; }
        else attach('physics.gravity2D', { node: '@player', gravity: Number(m[1]) });
      } else if ((m = line.match(/(?:jumpForce|jumpPower|pulo)\s*=\s*(-?\d+)/i))) {
        const val = Number(m[1]);
        const jv = this.nodes.find((n) => n.type === 'physics.jumpInput2D');
        if (jv) { jv.params.jumpForce = val > 0 ? -val : val; matched += 1; }
        else attach('physics.jumpInput2D', { key: 'Space', jumpForce: val > 0 ? -val : val, sfx: 'jump' });
      } else if ((m = line.match(/(\w+(?:\.\w+)?)\s*(\+=|-=|\*=|\/=|=)\s*([^\s;]+)/)) && (m[1].includes('position') || m[1].includes('rotation') || m[1].includes('scale'))) {
        attach('action.setProp', { node: '@selected', prop: m[1], op: m[2], value: m[3] });
      } else {
        extra.push(line);
      }
    }

    let customNode = false;
    if (extra.length > 0) {
      const codeStr = extra.join('\n');
      let existingCustom = this.nodes.find((n) => n.type === 'script.custom');
      if (existingCustom) {
        existingCustom.params.code = codeStr;
      } else {
        existingCustom = this.addNode('script.custom', { x: 28 + Math.min(col, 3) * 260, y: baseY + (col ? 140 : 0) }, { code: codeStr });
        if (anchor) this.connect(anchor.id, 'flow', existingCustom.id, 'flow');
      }
      customNode = true;
    }

    return { matched, customNode, extraLines: extra.length };
  }

  fromCode(code) {
    const start = this.addNode('event.onStart', { x: 24, y: 510 });
    let x = 235;
    let prev = start;
    for (const line of String(code || '').split('\n')) {
      const propMatch = line.match(/(\w+(?:\.\w+)?)\s*(\+=|-=|\*=|\/=|=)\s*([^\s;]+)/);
      if (propMatch && (propMatch[1].includes('position') || propMatch[1].includes('rotation') || propMatch[1].includes('scale'))) {
        const cur = this.addNode('action.setProp', { x, y: 510 }, { node: '@selected', prop: propMatch[1], op: propMatch[2], value: propMatch[3] });
        this.connect(prev.id, 'flow', cur.id, 'flow');
        prev = cur; x += 220;
      } else if (line.includes('addScore')) {
        const cur = this.addNode('action.setScore', { x, y: 510 }, { amount: 50 });
        this.connect(prev.id, 'flow', cur.id, 'flow');
        prev = cur; x += 220;
      }
    }
    return this;
  }

  serialize() {
    return JSON.stringify({ nodes: this.nodes, edges: this.edges, variables: this.variables }, null, 2);
  }

  deserialize(json) {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (Array.isArray(data?.nodes)) this.nodes = data.nodes;
    if (Array.isArray(data?.edges)) this.edges = data.edges;
    if (data?.variables) this.variables = data.variables;
    return this;
  }

  pretty() {
    return `VisualGraph(${this.nodes.length} nodes, ${this.edges.length} edges)`;
  }
}

export default VisualGraph;
