// file: engine/core/Engine.js
// Classe principal da Nexus Engine Studio: coordena loop, sistemas, cenas e eventos.

import { EventBus } from './EventBus.js';
import { Logger } from './Logger.js';
import { Time } from './Time.js';
import { Loop } from './Loop.js';
import { SystemRegistry } from './SystemRegistry.js';
import { SceneManager } from './SceneManager.js';

/**
 * Núcleo da engine de jogos 3D/2D.
 */
export class Engine {
  /**
   * @param {object} [config]
   */
  constructor(config = {}) {
    this.config = {
      fixedStepHz: 60,
      maxDeltaMs: 100,
      mode: '3d',
      logLevel: 'info',
      ...config
    };
    this.version = '1.0.0';
    this.events = new EventBus();
    this.logger = new Logger(this.events);
    this.logger.setLevel(this.config.logLevel);
    this.time = new Time();
    this.time.setFixedStep(this.config.fixedStepHz);
    this.time.setMaxDelta(this.config.maxDeltaMs);
    this.systems = new SystemRegistry();
    this.scenes = new SceneManager(this.events);
    this.mode = this.config.mode; // '3d' | '2d'
    this.playing = false;
    this.paused = false;
    this._snapshots = [];
    this._scripts = new Map();
    this._customFixedHandlers = new Set();
    this._customUpdateHandlers = new Set();
    this._customRenderHandlers = new Set();

    this.loop = new Loop({
      time: this.time,
      onFixedUpdate: (dt) => this.fixedUpdate(dt),
      onUpdate: (dt) => this.update(dt),
      onRender: (alpha) => this.render(alpha)
    });

    this.registerSystem('events', this.events, -100);
    this.registerSystem('logger', this.logger, -99);
    this.registerSystem('time', this.time, -98);
    this.registerSystem('scenes', this.scenes, -90);
  }

  /**
   * Cria uma nova instância da Engine.
   * @param {object} [config]
   * @returns {Engine}
   */
  static create(config = {}) {
    return new Engine(config);
  }

  /**
   * Inicia o loop principal da engine.
   * @returns {Engine}
   */
  start() {
    this.loop.start();
    this.events.emit('engine:start');
    this.logger.info('LLF Game Engine iniciada.');
    return this;
  }

  /**
   * Para o loop principal.
   * @returns {Engine}
   */
  stop() {
    this.loop.stop();
    this.playing = false;
    this.events.emit('engine:stop');
    this.logger.info('LLF Game Engine parada.');
    return this;
  }

  /**
   * Pausa a execução lógica.
   * @returns {Engine}
   */
  pause() {
    this.paused = true;
    this.loop.pause();
    this.events.emit('engine:pause');
    return this;
  }

  /**
   * Retoma a execução lógica.
   * @returns {Engine}
   */
  resume() {
    this.paused = false;
    this.loop.resume();
    this.events.emit('engine:resume');
    return this;
  }

  /**
   * Define o timestep fixo em Hz.
   * @param {number} hz
   * @returns {Engine}
   */
  setFixedStep(hz) {
    this.time.setFixedStep(hz);
    return this;
  }

  /**
   * Define o clamp máximo de delta em ms.
   * @param {number} ms
   * @returns {Engine}
   */
  setMaxDelta(ms) {
    this.time.setMaxDelta(ms);
    return this;
  }

  /**
   * Assina um evento no barramento central.
   * @param {string} event
   * @param {Function} fn
   */
  on(event, fn) {
    return this.events.on(event, fn);
  }

  /**
   * Remove assinatura de evento.
   * @param {string} event
   * @param {Function} fn
   */
  off(event, fn) {
    this.events.off(event, fn);
  }

  /**
   * Dispara um evento no barramento central.
   * @param {string} event
   * @param {*} [data]
   */
  emit(event, data) {
    this.events.emit(event, data);
  }

  /**
   * Registra um sistema nomeado.
   * @param {string} name
   * @param {any} system
   * @param {number} [priority=0]
   */
  registerSystem(name, system, priority = 0) {
    return this.systems.register(name, system, priority);
  }

  /**
   * Obtém um sistema registrado.
   * @param {string} name
   * @returns {any}
   */
  getSystem(name) {
    return this.systems.get(name);
  }

  /**
   * Atualização física e lógica determinística (fixed timestep).
   * @param {number} dt
   */
  fixedUpdate(dt) {
    const scene = this.scenes.activeScene;
    if (this.playing && !this.paused) {
      if (scene && typeof scene.fixedUpdate === 'function') {
        scene.fixedUpdate(dt);
      }
      const physics = this.getSystem('physics');
      if (physics && typeof physics.step === 'function') {
        physics.step(dt);
      }
      const physics2d = this.getSystem('physics2d');
      if (physics2d && typeof physics2d.step === 'function') {
        physics2d.step(dt);
      }
    }
    for (const fn of this._customFixedHandlers) {
      try { fn(dt); } catch (err) { this.logger.error(err); }
    }
    this.events.emit('engine:fixedUpdate', dt);
  }

  /**
   * Atualização por frame variável (câmeras, tweens, UI).
   * @param {number} dt
   */
  update(dt) {
    const scene = this.scenes.activeScene;
    if (scene && typeof scene.update === 'function') {
      scene.update(dt);
    }
    for (const fn of this._customUpdateHandlers) {
      try { fn(dt); } catch (err) { this.logger.error(err); }
    }
    this.events.emit('engine:update', dt);
  }

  /**
   * Renderização do frame com fator de interpolação alpha.
   * @param {number} alpha
   */
  render(alpha) {
    const scene = this.scenes.activeScene;
    if (this.mode === '3d') {
      const r3d = this.getSystem('renderer3d');
      if (r3d && scene && scene.activeCamera) {
        r3d.render(scene, scene.activeCamera, alpha);
      }
    } else {
      const r2d = this.getSystem('renderer2d');
      if (r2d && scene) {
        r2d.render(scene, alpha);
      }
    }
    for (const fn of this._customRenderHandlers) {
      try { fn(alpha); } catch (err) { this.logger.error(err); }
    }
    this.events.emit('engine:render', alpha);
  }

  /**
   * Adiciona callback de fixedUpdate.
   * @param {Function} fn
   */
  onFixedUpdate(fn) {
    this._customFixedHandlers.add(fn);
    return () => this._customFixedHandlers.delete(fn);
  }

  /**
   * Adiciona callback de update.
   * @param {Function} fn
   */
  onUpdate(fn) {
    this._customUpdateHandlers.add(fn);
    return () => this._customUpdateHandlers.delete(fn);
  }

  /**
   * Adiciona callback de render.
   * @param {Function} fn
   */
  onRender(fn) {
    this._customRenderHandlers.add(fn);
    return () => this._customRenderHandlers.delete(fn);
  }

  getTime() { return this.time.elapsed; }
  getDelta() { return this.time.delta; }
  getFPS() { return this.time.fps; }
  getFrame() { return this.time.frame; }

  /**
   * Captura um snapshot serializável do estado atual.
   * @returns {object}
   */
  snapshot() {
    const scene = this.scenes.activeScene;
    const snap = {
      version: this.version,
      mode: this.mode,
      time: this.time.elapsed,
      frame: this.time.frame,
      scene: scene && typeof scene.serialize === 'function' ? scene.serialize() : null,
      scripts: Array.from(this._scripts.entries())
    };
    this._snapshots.push(snap);
    return snap;
  }

  /**
   * Restaura um snapshot previamente salvo.
   * @param {object} snap
   * @returns {Engine}
   */
  restore(snap) {
    if (!snap) return this;
    this.mode = snap.mode || this.mode;
    if (Array.isArray(snap.scripts)) {
      this._scripts = new Map(snap.scripts);
    }
    if (snap.scene && this.scenes.activeScene && typeof this.scenes.activeScene.deserialize === 'function') {
      this.scenes.activeScene.deserialize(snap.scene);
    }
    this.events.emit('engine:restore', snap);
    return this;
  }

  /**
   * Carrega projeto a partir de objeto ou string JSON.
   * @param {object|string} json
   */
  loadProject(json) {
    const data = typeof json === 'string' ? JSON.parse(json) : json;
    this.restore(data);
    this.logger.info('Projeto carregado.');
    this.events.emit('project:loaded', data);
    return data;
  }

  /**
   * Serializa projeto atual para JSON string.
   * @returns {string}
   */
  saveProject() {
    return JSON.stringify(this.snapshot(), null, 2);
  }

  /**
   * Executa um script isolado no SandboxRunner se disponível.
   * @param {string} code
   */
  runScript(code) {
    const sandbox = this.getSystem('sandbox');
    if (sandbox && typeof sandbox.run === 'function') {
      return sandbox.run(code);
    }
    this.logger.warn('Sandbox não registrado; script armazenado sem execução.');
    return null;
  }

  /**
   * Recarrega scripts registrados.
   */
  hotReload() {
    this.events.emit('scripts:hotReload');
    this.logger.info('Hot reload de scripts executado.');
    return true;
  }

  /**
   * Define nível de log.
   * @param {'debug'|'info'|'warn'|'error'|'silent'} level
   */
  setLogLevel(level) {
    this.logger.setLevel(level);
    return this;
  }

  /**
   * Executa um benchmark interno simples por `ms` milissegundos.
   * @param {number} [ms=50]
   * @returns {{iterations:number, elapsedMs:number, opsPerSec:number}}
   */
  benchmark(ms = 50) {
    const start = Time.now();
    let iterations = 0;
    let acc = 0;
    while (Time.now() - start < ms) {
      acc += Math.sin(iterations * 0.01) * Math.cos(iterations * 0.02);
      iterations++;
    }
    const elapsedMs = Math.max(0.001, Time.now() - start);
    return {
      iterations,
      elapsedMs: Number(elapsedMs.toFixed(2)),
      opsPerSec: Math.round((iterations / elapsedMs) * 1000),
      checksum: Number(acc.toFixed(4))
    };
  }

  /**
   * Libera todos os recursos da engine.
   */
  dispose() {
    this.stop();
    this.systems.disposeAll();
    this.events.clear();
  }
}

export default Engine;
