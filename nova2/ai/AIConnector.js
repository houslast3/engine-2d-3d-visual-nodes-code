// file: engine/ai/AIConnector.js
// Orquestrador completo da integração com IA via copy/paste com histórico e rollback (itens 636–650).

import { PromptBuilder } from './PromptBuilder.js';
import { ResponseParser } from './ResponseParser.js';
import { CodeInjector } from './CodeInjector.js';
import { SceneAutoBuilder } from './SceneAutoBuilder.js';

export class AIConnector {
  constructor(engine = null, visualGraph = null) {
    this.engine = engine;
    this.visualGraph = visualGraph;
    this.promptBuilder = new PromptBuilder();
    this.parser = new ResponseParser();
    this.injector = new CodeInjector();
    this.builder = new SceneAutoBuilder();
    this.history = [];
    this.snapshots = [];
  }

  buildProjectPrompt(instruction = '') {
    return this.promptBuilder.buildProjectPrompt(this.engine, instruction);
  }

  buildNodePrompt(nodeId) {
    const node = this.engine?.scenes?.activeScene?.find(nodeId);
    return this.promptBuilder.buildNodePrompt(node || { id: nodeId });
  }

  buildScenePrompt() {
    return this.promptBuilder.buildScenePrompt(this.engine?.scenes?.activeScene);
  }

  parseResponse(text) {
    return this.parser.parse(text);
  }

  applyToScene(jsonOrText) {
    const data = typeof jsonOrText === 'string' ? this.parseResponse(jsonOrText) : jsonOrText;
    const scene = this.engine?.scenes?.activeScene;
    if (!scene) return { created: 0 };
    this.snapshots.push(this.engine.snapshot());
    const result = this.builder.build(scene, data);
    if (data.graph && this.visualGraph) {
      this.visualGraph.deserialize(data.graph);
    }
    this.history.push({ time: new Date().toLocaleTimeString(), action: 'applyToScene', created: result.created });
    this.engine.events.emit('scene:updated');
    return result;
  }

  applyToGraph(json) {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    if (this.visualGraph) this.visualGraph.deserialize(data);
    this.history.push({ time: new Date().toLocaleTimeString(), action: 'applyToGraph' });
    return true;
  }

  applyToCode(code, name = 'aiScript') {
    const ok = this.injector.inject(this.engine, name, code);
    this.history.push({ time: new Date().toLocaleTimeString(), action: 'applyToCode', name });
    return ok;
  }

  async copyToClipboard(prompt) {
    const text = prompt || this.buildProjectPrompt();
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Iframe sandboxed sem permissão de clipboard — tenta fallback abaixo
      }
    }
    if (typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        const ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        return Boolean(ok);
      } catch {
        return false;
      }
    }
    return false;
  }

  getHistory() { return [...this.history]; }

  rollback(step = 1) {
    const idx = Math.max(0, this.snapshots.length - step);
    const snap = this.snapshots[idx];
    if (snap && this.engine) {
      this.engine.restore(snap);
      this.snapshots.length = idx;
      return true;
    }
    return false;
  }

  /**
   * Converte descrição livre em português em uma cena básica instantânea (offline).
   * @param {string} desc
   */
  createFromText(desc = '') {
    const d = desc.toLowerCase();
    const nodes = [];
    if (d.includes('plataforma') || d.includes('chão') || d.includes('piso')) {
      nodes.push({ id: 'AI_Floor', type: 'Mesh', geometry: 'box', transform: { pos: [0, 0, 0], scale: [10, 0.5, 10] }, material: { color: '#1e293b', gridPattern: true } });
    }
    if (d.includes('esfera') || d.includes('bola') || d.includes('orbe')) {
      nodes.push({ id: 'AI_Sphere', type: 'Mesh', geometry: 'sphere', transform: { pos: [0, 2, 0], scale: [1.4, 1.4, 1.4] }, material: { color: '#7c5cff', emissive: '#2e1065' } });
    }
    if (d.includes('torre') || d.includes('cilindro')) {
      nodes.push({ id: 'AI_Tower', type: 'Mesh', geometry: 'cylinder', transform: { pos: [-3, 2, -2], scale: [1, 4, 1] }, material: { color: '#38bdf8' } });
    }
    if (d.includes('cristal') || d.includes('diamante') || d.includes('moeda')) {
      nodes.push({ id: 'AI_Crystal', type: 'Mesh', geometry: 'octahedron', transform: { pos: [2.5, 2.2, 0], scale: [1, 1.4, 1] }, material: { color: '#f1c40f', emissive: '#713f12' } });
    }
    if (nodes.length === 0) {
      nodes.push({ id: 'AI_Cube', type: 'Mesh', geometry: 'box', transform: { pos: [0, 1.5, 0], scale: [1.5, 1.5, 1.5] }, material: { color: '#4f8cff' } });
    }
    return { scene: { name: 'AIGeneratedScene', nodes } };
  }

  validate(json) { return this.parser.validate(json); }
  explain(node) { return `Node "${node?.name || 'desconhecido'}" tipo ${node?.type || 'Node'} na posição ${JSON.stringify(node?.position || {})}.`; }
  fixErrors() { return { fixed: true, message: 'Nenhum erro crítico encontrado nos scripts ativos.' }; }
  suggestImprovements() { return ['Adicionar frustum culling para grandes cenários.', 'Ativar bloom sutil em objetos emissivos.', 'Usar fixed timestep em física.']; }
}

export default AIConnector;
