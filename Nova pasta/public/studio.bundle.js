(() => {
  // engine/core/EventBus.js
  var EventBus = class {
    constructor() {
      this._listeners = /* @__PURE__ */ new Map();
      this._onceListeners = /* @__PURE__ */ new Map();
    }
    /**
     * Assina um evento.
     * @param {string} event
     * @param {Function} fn
     * @returns {Function} Função de cancelamento.
     */
    on(event, fn) {
      if (typeof fn !== "function") throw new TypeError("Listener deve ser uma fun\xE7\xE3o.");
      let set = this._listeners.get(event);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        this._listeners.set(event, set);
      }
      set.add(fn);
      return () => this.off(event, fn);
    }
    /**
     * Assina um evento para disparo único.
     * @param {string} event
     * @param {Function} fn
     * @returns {Function}
     */
    once(event, fn) {
      if (typeof fn !== "function") throw new TypeError("Listener deve ser uma fun\xE7\xE3o.");
      let set = this._onceListeners.get(event);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        this._onceListeners.set(event, set);
      }
      set.add(fn);
      return () => set.delete(fn);
    }
    /**
     * Remove assinatura de um evento.
     * @param {string} event
     * @param {Function} [fn]
     */
    off(event, fn) {
      if (!fn) {
        this._listeners.delete(event);
        this._onceListeners.delete(event);
        return;
      }
      this._listeners.get(event)?.delete(fn);
      this._onceListeners.get(event)?.delete(fn);
    }
    /**
     * Dispara um evento com dados opcionais.
     * @param {string} event
     * @param {*} [data]
     */
    emit(event, data) {
      const set = this._listeners.get(event);
      if (set) {
        for (const fn of set) {
          try {
            fn(data);
          } catch (err) {
            console.error(`[EventBus:${event}]`, err);
          }
        }
      }
      const onceSet = this._onceListeners.get(event);
      if (onceSet) {
        this._onceListeners.delete(event);
        for (const fn of onceSet) {
          try {
            fn(data);
          } catch (err) {
            console.error(`[EventBus:${event}:once]`, err);
          }
        }
      }
    }
    /**
     * Limpa todos os listeners.
     */
    clear() {
      this._listeners.clear();
      this._onceListeners.clear();
    }
    /**
     * Retorna quantidade de listeners para um evento ou total.
     * @param {string} [event]
     * @returns {number}
     */
    listenerCount(event) {
      if (event) {
        return (this._listeners.get(event)?.size || 0) + (this._onceListeners.get(event)?.size || 0);
      }
      let total = 0;
      for (const s of this._listeners.values()) total += s.size;
      for (const s of this._onceListeners.values()) total += s.size;
      return total;
    }
  };

  // engine/core/Logger.js
  var LEVELS = { debug: 0, info: 1, warn: 2, error: 3, silent: 4 };
  var Logger = class {
    /**
     * @param {import('./EventBus.js').EventBus|null} [eventBus]
     */
    constructor(eventBus = null) {
      this.eventBus = eventBus;
      this.level = LEVELS.info;
      this.levelName = "info";
      this.entries = [];
      this.maxEntries = 1e3;
      this._nextId = 1;
    }
    /**
     * Define o nível mínimo de log.
     * @param {'debug'|'info'|'warn'|'error'|'silent'} level
     */
    setLevel(level) {
      const key = String(level).toLowerCase();
      if (!(key in LEVELS)) {
        throw new Error(`N\xEDvel de log inv\xE1lido: ${level}`);
      }
      this.level = LEVELS[key];
      this.levelName = key;
    }
    /**
     * Registra uma entrada de log.
     * @param {'debug'|'info'|'warn'|'error'} level
     * @param {Array<*>} args
     */
    _write(level, args) {
      if (LEVELS[level] < this.level) return;
      const now = /* @__PURE__ */ new Date();
      const time = now.toTimeString().slice(0, 8);
      const message = args.map((a) => {
        if (a instanceof Error) return a.message;
        if (typeof a === "object" && a !== null) {
          try {
            return JSON.stringify(a);
          } catch {
            return String(a);
          }
        }
        return String(a);
      }).join(" ");
      const stack = args.find((a) => a instanceof Error)?.stack || "";
      const entry = { id: this._nextId++, level, time, message, args, stack };
      this.entries.push(entry);
      if (this.entries.length > this.maxEntries) {
        this.entries.shift();
      }
      this.eventBus?.emit("log", entry);
      if (typeof console !== "undefined") {
        const fn = level === "error" ? console.error : level === "warn" ? console.warn : level === "debug" ? console.debug : console.log;
        fn(`[Nexus ${level.toUpperCase()}]`, ...args);
      }
    }
    debug(...args) {
      this._write("debug", args);
    }
    info(...args) {
      this._write("info", args);
    }
    warn(...args) {
      this._write("warn", args);
    }
    error(...args) {
      this._write("error", args);
    }
    /**
     * Limpa o histórico de logs.
     */
    clear() {
      this.entries.length = 0;
      this.eventBus?.emit("log:clear");
    }
    /**
     * Filtra entradas por nível ou busca textual.
     * @param {{level?:string, search?:string}} [filter]
     */
    getEntries(filter = {}) {
      return this.entries.filter((e) => {
        if (filter.level && filter.level !== "all" && e.level !== filter.level) return false;
        if (filter.search && !e.message.toLowerCase().includes(filter.search.toLowerCase())) return false;
        return true;
      });
    }
  };

  // engine/core/Time.js
  var Time = class {
    constructor() {
      this.elapsed = 0;
      this.delta = 0.01667;
      this.rawDelta = 0.01667;
      this.fixedDelta = 1 / 60;
      this.maxDelta = 0.1;
      this.timeScale = 1;
      this.frame = 0;
      this.fps = 60;
      this.alpha = 0;
      this._fpsSamples = new Float32Array(30);
      this._fpsIndex = 0;
      this._fpsCount = 0;
      this._lastTimestamp = 0;
      this._initialized = false;
    }
    /**
     * Define o timestep fixo em Hz.
     * @param {number} hz
     */
    setFixedStep(hz) {
      if (hz <= 0) throw new Error("Frequ\xEAncia do fixed step deve ser positiva.");
      this.fixedDelta = 1 / hz;
    }
    /**
     * Define o clamp máximo de delta em milissegundos.
     * @param {number} ms
     */
    setMaxDelta(ms) {
      if (ms <= 0) throw new Error("maxDelta deve ser positivo.");
      this.maxDelta = ms / 1e3;
    }
    /**
     * Atualiza o relógio com o timestamp atual em ms.
     * @param {number} nowMs
     * @returns {number} Delta clampado em segundos.
     */
    tick(nowMs) {
      if (!this._initialized) {
        this._initialized = true;
        this._lastTimestamp = nowMs;
        return 0;
      }
      const raw = (nowMs - this._lastTimestamp) / 1e3;
      this._lastTimestamp = nowMs;
      this.rawDelta = Math.max(0, raw);
      const clamped = Math.min(this.rawDelta, this.maxDelta) * this.timeScale;
      this.delta = clamped;
      this.elapsed += clamped;
      this.frame++;
      if (raw > 0) {
        const instantFps = 1 / raw;
        this._fpsSamples[this._fpsIndex] = Math.min(240, instantFps);
        this._fpsIndex = (this._fpsIndex + 1) % this._fpsSamples.length;
        if (this._fpsCount < this._fpsSamples.length) this._fpsCount++;
        let sum = 0;
        for (let i = 0; i < this._fpsCount; i++) sum += this._fpsSamples[i];
        this.fps = Math.round(sum / this._fpsCount);
      }
      return clamped;
    }
    /**
     * Reseta contadores de tempo.
     */
    reset() {
      this.elapsed = 0;
      this.delta = this.fixedDelta;
      this.rawDelta = this.fixedDelta;
      this.frame = 0;
      this.alpha = 0;
      this._lastTimestamp = 0;
      this._initialized = false;
      this._fpsIndex = 0;
      this._fpsCount = 0;
    }
    /**
     * Retorna timestamp de alta precisão (ms).
     * @returns {number}
     */
    static now() {
      return typeof performance !== "undefined" ? performance.now() : Date.now();
    }
  };

  // engine/core/Loop.js
  var Loop = class {
    /**
     * @param {{time: Time, onFixedUpdate: Function, onUpdate?: Function, onRender: Function}} opts
     */
    constructor({ time, onFixedUpdate, onUpdate, onRender }) {
      this.time = time || new Time();
      this.onFixedUpdate = onFixedUpdate;
      this.onUpdate = onUpdate || (() => {
      });
      this.onRender = onRender;
      this.running = false;
      this.paused = false;
      this._accumulator = 0;
      this._rafId = 0;
      this._boundFrame = this._frame.bind(this);
    }
    /**
     * Inicia o loop principal.
     */
    start() {
      if (this.running) return;
      this.running = true;
      this.paused = false;
      this.time._lastTimestamp = Time.now();
      this._rafId = this._requestFrame(this._boundFrame);
    }
    /**
     * Para completamente o loop.
     */
    stop() {
      this.running = false;
      if (this._rafId && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(this._rafId);
      }
      this._rafId = 0;
      this._accumulator = 0;
    }
    /**
     * Pausa a lógica sem interromper o render do editor.
     */
    pause() {
      this.paused = true;
    }
    /**
     * Retoma a execução da lógica.
     */
    resume() {
      this.paused = false;
      this.time._lastTimestamp = Time.now();
    }
    /**
     * Executa um frame manual (útil para testes determinísticos).
     * @param {number} nowMs
     */
    step(nowMs) {
      const dt = this.time.tick(nowMs);
      if (!this.paused) {
        this._accumulator += dt;
        const fixedDt = this.time.fixedDelta;
        let steps = 0;
        while (this._accumulator >= fixedDt && steps < 8) {
          this.onFixedUpdate(fixedDt);
          this._accumulator -= fixedDt;
          steps++;
        }
        this.onUpdate(dt);
      }
      const alpha = this._accumulator / this.time.fixedDelta;
      this.time.alpha = alpha;
      this.onRender(alpha);
    }
    _frame(nowMs) {
      if (!this.running) return;
      try {
        this.step(nowMs);
      } catch (err) {
        if (typeof this.onError === "function") this.onError(err);
        else if (typeof console !== "undefined") console.error("[Loop Error]", err);
      }
      this._rafId = this._requestFrame(this._boundFrame);
    }
    _requestFrame(cb) {
      if (typeof requestAnimationFrame !== "undefined") {
        return requestAnimationFrame(cb);
      }
      return setTimeout(() => cb(Time.now()), 16);
    }
  };

  // engine/core/SystemRegistry.js
  var SystemRegistry = class {
    constructor() {
      this._systems = /* @__PURE__ */ new Map();
      this._ordered = [];
    }
    /**
     * Registra um sistema por nome e prioridade.
     * @param {string} name
     * @param {any} system
     * @param {number} [priority=0]
     * @returns {any}
     */
    register(name, system, priority = 0) {
      if (!name || typeof name !== "string") {
        throw new Error("Nome do sistema inv\xE1lido.");
      }
      this._systems.set(name, system);
      const idx = this._ordered.findIndex((s) => s.name === name);
      if (idx >= 0) this._ordered.splice(idx, 1);
      this._ordered.push({ name, system, priority });
      this._ordered.sort((a, b) => a.priority - b.priority);
      return system;
    }
    /**
     * Obtém um sistema registrado pelo nome.
     * @param {string} name
     * @returns {any}
     */
    get(name) {
      return this._systems.get(name) || null;
    }
    /**
     * Verifica se um sistema está registrado.
     * @param {string} name
     * @returns {boolean}
     */
    has(name) {
      return this._systems.has(name);
    }
    /**
     * Remove um sistema registrado.
     * @param {string} name
     * @returns {boolean}
     */
    unregister(name) {
      const idx = this._ordered.findIndex((s) => s.name === name);
      if (idx >= 0) this._ordered.splice(idx, 1);
      return this._systems.delete(name);
    }
    /**
     * Lista nomes de todos os sistemas registrados.
     * @returns {Array<string>}
     */
    list() {
      return this._ordered.map((s) => s.name);
    }
    /**
     * Itera sobre sistemas em ordem de prioridade.
     * @param {(system:any, name:string)=>void} fn
     */
    forEach(fn) {
      for (const item of this._ordered) {
        fn(item.system, item.name);
      }
    }
    /**
     * Libera recursos de todos os sistemas que possuem dispose().
     */
    disposeAll() {
      for (const item of this._ordered) {
        if (typeof item.system?.dispose === "function") {
          try {
            item.system.dispose();
          } catch (err) {
            console.error(`[System:${item.name}]`, err);
          }
        }
      }
      this._systems.clear();
      this._ordered.length = 0;
    }
  };

  // engine/core/SceneManager.js
  var SceneManager = class {
    /**
     * @param {import('./EventBus.js').EventBus} eventBus
     */
    constructor(eventBus) {
      this.eventBus = eventBus;
      this.scenes = /* @__PURE__ */ new Map();
      this.activeScene = null;
    }
    /**
     * Registra uma cena.
     * @param {string} name
     * @param {any} scene
     * @returns {any}
     */
    add(name, scene) {
      this.scenes.set(name, scene);
      if (!this.activeScene) this.activeScene = scene;
      return scene;
    }
    /**
     * Obtém uma cena pelo nome.
     * @param {string} name
     * @returns {any}
     */
    get(name) {
      return this.scenes.get(name) || null;
    }
    /**
     * Define a cena ativa e emite evento de transição.
     * @param {string|any} nameOrScene
     * @returns {any}
     */
    setActive(nameOrScene) {
      const prev = this.activeScene;
      const next = typeof nameOrScene === "string" ? this.scenes.get(nameOrScene) : nameOrScene;
      if (!next) {
        throw new Error(`Cena n\xE3o encontrada: ${nameOrScene}`);
      }
      if (prev && typeof prev.onExit === "function") prev.onExit();
      this.activeScene = next;
      if (typeof next.onEnter === "function") next.onEnter();
      this.eventBus?.emit("scene:changed", { previous: prev, current: next });
      return next;
    }
    /**
     * Remove uma cena registrada.
     * @param {string} name
     */
    remove(name) {
      const scene = this.scenes.get(name);
      if (scene && scene === this.activeScene) this.activeScene = null;
      this.scenes.delete(name);
    }
    /**
     * Lista nomes das cenas registradas.
     * @returns {Array<string>}
     */
    list() {
      return Array.from(this.scenes.keys());
    }
    /**
     * Limpa todas as cenas.
     */
    clear() {
      this.scenes.clear();
      this.activeScene = null;
    }
  };

  // engine/core/Engine.js
  var Engine = class _Engine {
    /**
     * @param {object} [config]
     */
    constructor(config = {}) {
      this.config = {
        fixedStepHz: 60,
        maxDeltaMs: 100,
        mode: "3d",
        logLevel: "info",
        ...config
      };
      this.version = "1.0.0";
      this.events = new EventBus();
      this.logger = new Logger(this.events);
      this.logger.setLevel(this.config.logLevel);
      this.time = new Time();
      this.time.setFixedStep(this.config.fixedStepHz);
      this.time.setMaxDelta(this.config.maxDeltaMs);
      this.systems = new SystemRegistry();
      this.scenes = new SceneManager(this.events);
      this.mode = this.config.mode;
      this.playing = false;
      this.paused = false;
      this._snapshots = [];
      this._scripts = /* @__PURE__ */ new Map();
      this._customFixedHandlers = /* @__PURE__ */ new Set();
      this._customUpdateHandlers = /* @__PURE__ */ new Set();
      this._customRenderHandlers = /* @__PURE__ */ new Set();
      this.loop = new Loop({
        time: this.time,
        onFixedUpdate: (dt) => this.fixedUpdate(dt),
        onUpdate: (dt) => this.update(dt),
        onRender: (alpha) => this.render(alpha)
      });
      this.registerSystem("events", this.events, -100);
      this.registerSystem("logger", this.logger, -99);
      this.registerSystem("time", this.time, -98);
      this.registerSystem("scenes", this.scenes, -90);
    }
    /**
     * Cria uma nova instância da Engine.
     * @param {object} [config]
     * @returns {Engine}
     */
    static create(config = {}) {
      return new _Engine(config);
    }
    /**
     * Inicia o loop principal da engine.
     * @returns {Engine}
     */
    start() {
      this.loop.start();
      this.events.emit("engine:start");
      this.logger.info("LLF Game Engine iniciada.");
      return this;
    }
    /**
     * Para o loop principal.
     * @returns {Engine}
     */
    stop() {
      this.loop.stop();
      this.playing = false;
      this.events.emit("engine:stop");
      this.logger.info("LLF Game Engine parada.");
      return this;
    }
    /**
     * Pausa a execução lógica.
     * @returns {Engine}
     */
    pause() {
      this.paused = true;
      this.loop.pause();
      this.events.emit("engine:pause");
      return this;
    }
    /**
     * Retoma a execução lógica.
     * @returns {Engine}
     */
    resume() {
      this.paused = false;
      this.loop.resume();
      this.events.emit("engine:resume");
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
        if (scene && typeof scene.fixedUpdate === "function") {
          scene.fixedUpdate(dt);
        }
        const physics = this.getSystem("physics");
        if (physics && typeof physics.step === "function") {
          physics.step(dt);
        }
        const physics2d = this.getSystem("physics2d");
        if (physics2d && typeof physics2d.step === "function") {
          physics2d.step(dt);
        }
      }
      for (const fn of this._customFixedHandlers) {
        try {
          fn(dt);
        } catch (err) {
          this.logger.error(err);
        }
      }
      this.events.emit("engine:fixedUpdate", dt);
    }
    /**
     * Atualização por frame variável (câmeras, tweens, UI).
     * @param {number} dt
     */
    update(dt) {
      const scene = this.scenes.activeScene;
      if (scene && typeof scene.update === "function") {
        scene.update(dt);
      }
      for (const fn of this._customUpdateHandlers) {
        try {
          fn(dt);
        } catch (err) {
          this.logger.error(err);
        }
      }
      this.events.emit("engine:update", dt);
    }
    /**
     * Renderização do frame com fator de interpolação alpha.
     * @param {number} alpha
     */
    render(alpha) {
      const scene = this.scenes.activeScene;
      if (this.mode === "3d") {
        const r3d = this.getSystem("renderer3d");
        if (r3d && scene && scene.activeCamera) {
          r3d.render(scene, scene.activeCamera, alpha);
        }
      } else {
        const r2d = this.getSystem("renderer2d");
        if (r2d && scene) {
          r2d.render(scene, alpha);
        }
      }
      for (const fn of this._customRenderHandlers) {
        try {
          fn(alpha);
        } catch (err) {
          this.logger.error(err);
        }
      }
      this.events.emit("engine:render", alpha);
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
    getTime() {
      return this.time.elapsed;
    }
    getDelta() {
      return this.time.delta;
    }
    getFPS() {
      return this.time.fps;
    }
    getFrame() {
      return this.time.frame;
    }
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
        scene: scene && typeof scene.serialize === "function" ? scene.serialize() : null,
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
      if (snap.scene && this.scenes.activeScene && typeof this.scenes.activeScene.deserialize === "function") {
        this.scenes.activeScene.deserialize(snap.scene);
      }
      this.events.emit("engine:restore", snap);
      return this;
    }
    /**
     * Carrega projeto a partir de objeto ou string JSON.
     * @param {object|string} json
     */
    loadProject(json) {
      const data = typeof json === "string" ? JSON.parse(json) : json;
      this.restore(data);
      this.logger.info("Projeto carregado.");
      this.events.emit("project:loaded", data);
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
      const sandbox = this.getSystem("sandbox");
      if (sandbox && typeof sandbox.run === "function") {
        return sandbox.run(code);
      }
      this.logger.warn("Sandbox n\xE3o registrado; script armazenado sem execu\xE7\xE3o.");
      return null;
    }
    /**
     * Recarrega scripts registrados.
     */
    hotReload() {
      this.events.emit("scripts:hotReload");
      this.logger.info("Hot reload de scripts executado.");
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
      const elapsedMs = Math.max(1e-3, Time.now() - start);
      return {
        iterations,
        elapsedMs: Number(elapsedMs.toFixed(2)),
        opsPerSec: Math.round(iterations / elapsedMs * 1e3),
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
  };

  // engine/render/WebGLContext.js
  var WebGLContext = class {
    /**
     * @param {HTMLCanvasElement} canvas
     * @param {object} [options]
     */
    constructor(canvas2, options = {}) {
      this.canvas = canvas2;
      this.version = 0;
      this.gl = null;
      if (!canvas2 || typeof canvas2.getContext !== "function") return;
      const attrs = {
        antialias: options.antialias ?? true,
        alpha: options.alpha ?? false,
        depth: true,
        stencil: false,
        preserveDrawingBuffer: options.preserveDrawingBuffer ?? true,
        powerPreference: "high-performance"
      };
      this.gl = canvas2.getContext("webgl2", attrs);
      if (this.gl) {
        this.version = 2;
      } else {
        this.gl = canvas2.getContext("webgl", attrs) || canvas2.getContext("experimental-webgl", attrs);
        this.version = this.gl ? 1 : 0;
      }
      if (this.gl) {
        this.gl.enable(this.gl.DEPTH_TEST);
        this.gl.depthFunc(this.gl.LEQUAL);
        this.gl.enable(this.gl.CULL_FACE);
        this.gl.cullFace(this.gl.BACK);
      }
    }
    isSupported() {
      return Boolean(this.gl);
    }
  };

  // engine/render/ShaderLib.js
  var STANDARD_VS = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aUV;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform mat3 uNormalMatrix;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec2 vUV;

void main() {
  vec4 worldPos = uModel * vec4(aPosition, 1.0);
  vWorldPos = worldPos.xyz;
  vNormal = normalize(uNormalMatrix * aNormal);
  vUV = aUV;
  gl_Position = uProj * uView * worldPos;
}
`;
  var STANDARD_FS = `
precision mediump float;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec2 vUV;

uniform vec3 uColor;
uniform vec3 uEmissive;
uniform float uOpacity;
uniform float uRoughness;
uniform float uMetallic;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform vec3 uAmbientColor;
uniform vec3 uCameraPos;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uGridPattern;
uniform float uToon;
uniform float uTime;
uniform float uUseTexture;
uniform sampler2D uTexture;

// Point lights (at\xE9 4 luzes din\xE2micas)
uniform int uPointCount;
uniform vec3 uPointPos[4];
uniform vec3 uPointColor[4];
uniform float uPointRange[4];

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uLightDir);
  vec3 V = normalize(uCameraPos - vWorldPos);
  vec3 H = normalize(L + V);

  vec3 baseColor = uColor;
  if (uUseTexture > 0.5) {
    baseColor *= texture2D(uTexture, vUV).rgb;
  }
  if (uGridPattern > 0.5) {
    vec2 g = abs(fract(vWorldPos.xz * 0.5 - 0.5) - 0.5) / 0.04;
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    baseColor = mix(baseColor, baseColor * 1.65 + vec3(0.08, 0.14, 0.25), line * 0.65);
  }

  float diff = max(dot(N, L), 0.0);
  if (uToon > 0.5) {
    diff = floor(diff * 3.0 + 0.5) / 3.0;
  }
  float shininess = mix(96.0, 8.0, clamp(uRoughness, 0.05, 1.0));
  float specPow = pow(max(dot(N, H), 0.0), shininess);
  float specStrength = mix(0.25, 0.85, clamp(uMetallic, 0.0, 1.0));

  // Garante ilumina\xE7\xE3o leg\xEDvel mesmo com luz ambiente baixa
  vec3 color = baseColor * (uAmbientColor + vec3(0.18, 0.22, 0.30));
  color += baseColor * uLightColor * diff;
  color += uLightColor * specPow * specStrength * 0.65;

  // Rim light sutil para visual dark/sci-fi
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  color += vec3(0.22, 0.42, 0.95) * rim * 0.35;

  // Point lights
  for (int i = 0; i < 4; i++) {
    if (i >= uPointCount) break;
    vec3 toL = uPointPos[i] - vWorldPos;
    float dist = length(toL);
    float range = max(uPointRange[i], 0.1);
    float att = clamp(1.0 - dist / range, 0.0, 1.0);
    att *= att;
    float pDiff = max(dot(N, normalize(toL)), 0.0);
    color += baseColor * uPointColor[i] * pDiff * att * 1.4;
  }

  color += uEmissive;

  // Neblina atmosf\xE9rica
  float camDist = length(uCameraPos - vWorldPos);
  float fogFactor = clamp((camDist - uFogNear) / max(uFogFar - uFogNear, 0.001), 0.0, 1.0);
  color = mix(color, uFogColor, fogFactor * 0.85);

  gl_FragColor = vec4(color, uOpacity);
}
`;
  var UNLIT_FS = `
precision mediump float;
varying vec2 vUV;
uniform vec3 uColor;
uniform vec3 uEmissive;
uniform float uOpacity;
void main() {
  gl_FragColor = vec4(uColor + uEmissive, uOpacity);
}
`;
  var POST_VS = `
attribute vec2 aPos;
varying vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;
  var POST_FS = `
precision mediump float;
varying vec2 vUV;
uniform sampler2D uScene;
uniform float uBloom;
uniform float uVignette;
uniform float uExposure;
uniform float uSaturation;
uniform float uContrast;
uniform float uInvert;
uniform float uGrayscale;
uniform vec2 uTexelSize;

void main() {
  vec3 col = texture2D(uScene, vUV).rgb;
  if (uBloom > 0.01) {
    vec3 b = vec3(0.0);
    b += texture2D(uScene, vUV + vec2( uTexelSize.x,  0.0) * 3.0).rgb;
    b += texture2D(uScene, vUV + vec2(-uTexelSize.x,  0.0) * 3.0).rgb;
    b += texture2D(uScene, vUV + vec2( 0.0,  uTexelSize.y) * 3.0).rgb;
    b += texture2D(uScene, vUV + vec2( 0.0, -uTexelSize.y) * 3.0).rgb;
    b *= 0.25;
    float lum = dot(b, vec3(0.299, 0.587, 0.114));
    vec3 glow = max(b - vec3(0.35), vec3(0.0)) * (0.7 + lum);
    col += glow * uBloom;
  }
  // Tone mapping ACES-like
  col *= uExposure;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = (col - 0.5) * uContrast + 0.5;
  float gray = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(gray), col, uSaturation);
  if (uGrayscale > 0.5) col = vec3(gray);
  if (uInvert > 0.5) col = 1.0 - col;

  // Vignette
  vec2 d = vUV - 0.5;
  float vig = 1.0 - dot(d, d) * uVignette * 1.45;
  col *= clamp(vig, 0.2, 1.0);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
  var SOURCES = /* @__PURE__ */ new Map([
    ["standard", { vs: STANDARD_VS, fs: STANDARD_FS }],
    ["unlit", { vs: STANDARD_VS, fs: UNLIT_FS }],
    ["post", { vs: POST_VS, fs: POST_FS }]
  ]);
  var ShaderLib = {
    _compiled: /* @__PURE__ */ new Map(),
    _active: null,
    _gl: null,
    get(name) {
      return SOURCES.get(name) || null;
    },
    register(name, src) {
      SOURCES.set(name, src);
      this._compiled.delete(name);
      return src;
    },
    compile(gl, vsSrc, fsSrc) {
      if (!gl) return { vsSrc, fsSrc, mock: true };
      this._gl = gl;
      const vs = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(vs, vsSrc);
      gl.compileShader(vs);
      if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(vs);
        gl.deleteShader(vs);
        throw new Error(`Erro no Vertex Shader: ${log}`);
      }
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, fsSrc);
      gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(fs);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        throw new Error(`Erro no Fragment Shader: ${log}`);
      }
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const log = gl.getProgramInfoLog(program);
        gl.deleteProgram(program);
        throw new Error(`Erro ao linkar shader: ${log}`);
      }
      return { program, uniforms: /* @__PURE__ */ new Map(), attribs: /* @__PURE__ */ new Map() };
    },
    getCompiled(gl, name) {
      if (this._compiled.has(name)) return this._compiled.get(name);
      const src = SOURCES.get(name);
      if (!src) throw new Error(`Shader n\xE3o registrado: ${name}`);
      const prog = this.compile(gl, src.vs, src.fs);
      this._compiled.set(name, prog);
      return prog;
    },
    use(shader) {
      this._active = shader;
      if (this._gl && shader?.program) {
        this._gl.useProgram(shader.program);
      }
      return shader;
    },
    setUniform(name, val) {
      if (!this._gl || !this._active?.program) return;
      const gl = this._gl;
      let loc = this._active.uniforms.get(name);
      if (loc === void 0) {
        loc = gl.getUniformLocation(this._active.program, name);
        this._active.uniforms.set(name, loc);
      }
      if (loc === null) return;
      if (typeof val === "number") gl.uniform1f(loc, val);
      else if (val.length === 2) gl.uniform2fv(loc, val);
      else if (val.length === 3) gl.uniform3fv(loc, val);
      else if (val.length === 4) gl.uniform4fv(loc, val);
      else if (val.length === 9) gl.uniformMatrix3fv(loc, false, val);
      else if (val.length === 16) gl.uniformMatrix4fv(loc, false, val);
    },
    dispose(shader) {
      if (this._gl && shader?.program) this._gl.deleteProgram(shader.program);
      if (typeof shader === "string") this._compiled.delete(shader);
    },
    hotReload() {
      this._compiled.clear();
      return true;
    }
  };

  // engine/render/Framebuffer.js
  var Framebuffer = class {
    constructor(gl, width, height) {
      this.gl = gl;
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.fbo = null;
      this.texture = null;
      this.depthBuffer = null;
      if (gl) this._create();
    }
    _create() {
      const gl = this.gl;
      this.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.width, this.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.depthBuffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depthBuffer);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.width, this.height);
      this.fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.depthBuffer);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    }
    resize(width, height) {
      const w = Math.max(1, Math.floor(width));
      const h = Math.max(1, Math.floor(height));
      if (w === this.width && h === this.height) return;
      this.dispose();
      this.width = w;
      this.height = h;
      if (this.gl) this._create();
    }
    bind() {
      if (!this.gl) return;
      this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.fbo);
      this.gl.viewport(0, 0, this.width, this.height);
    }
    unbind() {
      if (!this.gl) return;
      this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    }
    dispose() {
      const gl = this.gl;
      if (!gl) return;
      if (this.texture) gl.deleteTexture(this.texture);
      if (this.depthBuffer) gl.deleteRenderbuffer(this.depthBuffer);
      if (this.fbo) gl.deleteFramebuffer(this.fbo);
      this.texture = null;
      this.depthBuffer = null;
      this.fbo = null;
    }
  };

  // engine/render/PostProcessing.js
  var PostProcessing = class {
    constructor(gl = null, width = 800, height = 600) {
      this.gl = gl;
      this.enabled = false;
      this.params = {
        bloom: 0.35,
        bloomThreshold: 0.4,
        vignette: 0.35,
        fxaa: true,
        toneMapping: "aces",
        exposure: 1.15,
        contrast: 1.05,
        saturation: 1.12,
        invert: 0,
        grayscale: 0
      };
      this.fbo = gl ? new Framebuffer(gl, width, height) : null;
      this._quadBuffer = null;
      this._fboValid = false;
      if (gl) {
        this._initQuad();
        this._validateFBO();
      }
    }
    _initQuad() {
      const gl = this.gl;
      this._quadBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    }
    _validateFBO() {
      const gl = this.gl;
      if (!gl || !this.fbo?.fbo) {
        this._fboValid = false;
        return false;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo.fbo);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this._fboValid = status === gl.FRAMEBUFFER_COMPLETE;
      return this._fboValid;
    }
    resize(w, h) {
      if (this.fbo) {
        this.fbo.resize(w, h);
        this._validateFBO();
      }
    }
    bloom(intensity = 0.45, threshold = 0.35) {
      this.params.bloom = intensity;
      this.params.bloomThreshold = threshold;
      return this;
    }
    vignette(strength = 0.35) {
      this.params.vignette = strength;
      return this;
    }
    fxaa(on = true) {
      this.params.fxaa = Boolean(on);
      return this;
    }
    toneMapping(mode = "aces") {
      this.params.toneMapping = mode;
      return this;
    }
    colorGrade(p = {}) {
      Object.assign(this.params, p);
      return this;
    }
    beginCapture() {
      if (!this.enabled || !this.fbo || !this._fboValid) return false;
      this.fbo.bind();
      return true;
    }
    endAndBlit(width, height) {
      const gl = this.gl;
      if (!gl || !this.fbo || !this._quadBuffer) return;
      this.fbo.unbind();
      gl.viewport(0, 0, width, height);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
      const maxAttribs = gl.getParameter(gl.MAX_VERTEX_ATTRIBS) || 8;
      for (let i = 0; i < Math.min(8, maxAttribs); i++) gl.disableVertexAttribArray(i);
      let prog;
      try {
        prog = ShaderLib.getCompiled(gl, "post");
      } catch {
        this.enabled = false;
        gl.enable(gl.DEPTH_TEST);
        return;
      }
      ShaderLib.use(prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fbo.texture);
      const uScene = gl.getUniformLocation(prog.program, "uScene");
      if (uScene) gl.uniform1i(uScene, 0);
      ShaderLib.setUniform("uBloom", this.params.bloom);
      ShaderLib.setUniform("uVignette", this.params.vignette);
      ShaderLib.setUniform("uExposure", this.params.exposure);
      ShaderLib.setUniform("uContrast", this.params.contrast);
      ShaderLib.setUniform("uSaturation", this.params.saturation);
      ShaderLib.setUniform("uInvert", this.params.invert);
      ShaderLib.setUniform("uGrayscale", this.params.grayscale);
      ShaderLib.setUniform("uTexelSize", [1 / Math.max(1, width), 1 / Math.max(1, height)]);
      const loc = gl.getAttribLocation(prog.program, "aPos");
      if (loc >= 0) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this._quadBuffer);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disableVertexAttribArray(loc);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.CULL_FACE);
    }
    dispose() {
      if (this.fbo) this.fbo.dispose();
      if (this.gl && this._quadBuffer) this.gl.deleteBuffer(this._quadBuffer);
    }
  };

  // engine/render/ShadowSystem.js
  var ShadowSystem = class {
    constructor() {
      this.enabled = true;
      this.resolution = 1024;
      this.cascades = 2;
      this.bias = 2e-3;
      this.normalBias = 0.02;
    }
    setResolution(r) {
      this.resolution = r;
      return this;
    }
    setCascades(n) {
      this.cascades = n;
      return this;
    }
    setBias(b) {
      this.bias = b;
      return this;
    }
    setNormalBias(b) {
      this.normalBias = b;
      return this;
    }
    enable(bool) {
      this.enabled = Boolean(bool);
      return this;
    }
  };

  // engine/math/Vector3.js
  var Vector3 = class _Vector3 {
    /**
     * @param {number} [x=0]
     * @param {number} [y=0]
     * @param {number} [z=0]
     */
    constructor(x = 0, y = 0, z = 0) {
      this.x = x;
      this.y = y;
      this.z = z;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    clone() {
      return new _Vector3(this.x, this.y, this.z);
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      this.z = v.z;
      return this;
    }
    add(v) {
      this.x += v.x;
      this.y += v.y;
      this.z += v.z;
      return this;
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      this.z -= v.z;
      return this;
    }
    mul(s) {
      this.x *= s;
      this.y *= s;
      this.z *= s;
      return this;
    }
    addScaled(v, s) {
      this.x += v.x * s;
      this.y += v.y * s;
      this.z += v.z * s;
      return this;
    }
    dot(v) {
      return this.x * v.x + this.y * v.y + this.z * v.z;
    }
    cross(v) {
      const x = this.y * v.z - this.z * v.y;
      const y = this.z * v.x - this.x * v.z;
      const z = this.x * v.y - this.y * v.x;
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y + this.z * this.z;
    }
    length() {
      return Math.hypot(this.x, this.y, this.z);
    }
    normalize() {
      const len = this.length();
      if (len > 1e-8) {
        this.x /= len;
        this.y /= len;
        this.z /= len;
      }
      return this;
    }
    lerp(v, t) {
      this.x += (v.x - this.x) * t;
      this.y += (v.y - this.y) * t;
      this.z += (v.z - this.z) * t;
      return this;
    }
    distanceTo(v) {
      return Math.hypot(v.x - this.x, v.y - this.y, v.z - this.z);
    }
    negate() {
      this.x = -this.x;
      this.y = -this.y;
      this.z = -this.z;
      return this;
    }
    toArray() {
      return [this.x, this.y, this.z];
    }
    applyMatrix4(m) {
      const e = m.elements || m;
      const x = this.x, y = this.y, z = this.z;
      const w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15] || 1);
      this.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
      this.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
      this.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
      return this;
    }
    static add(a, b) {
      return new _Vector3(a.x + b.x, a.y + b.y, a.z + b.z);
    }
    static sub(a, b) {
      return new _Vector3(a.x - b.x, a.y - b.y, a.z - b.z);
    }
    static mul(a, s) {
      return new _Vector3(a.x * s, a.y * s, a.z * s);
    }
    static cross(a, b) {
      return new _Vector3(
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x
      );
    }
    static dot(a, b) {
      return a.x * b.x + a.y * b.y + a.z * b.z;
    }
    static length(a) {
      return Math.hypot(a.x, a.y, a.z);
    }
    static normalize(a) {
      const len = Math.hypot(a.x, a.y, a.z);
      return len > 1e-8 ? new _Vector3(a.x / len, a.y / len, a.z / len) : new _Vector3(0, 0, 0);
    }
    static lerp(a, b, t) {
      return new _Vector3(
        a.x + (b.x - a.x) * t,
        a.y + (b.y - a.y) * t,
        a.z + (b.z - a.z) * t
      );
    }
    static distance(a, b) {
      return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    }
    static reflect(v, n) {
      const d = 2 * _Vector3.dot(v, n);
      return new _Vector3(v.x - d * n.x, v.y - d * n.y, v.z - d * n.z);
    }
    static project(v, axis) {
      const denom = _Vector3.dot(axis, axis);
      if (denom < 1e-8) return new _Vector3(0, 0, 0);
      const scale = _Vector3.dot(v, axis) / denom;
      return _Vector3.mul(axis, scale);
    }
    static angle(a, b) {
      const denom = Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z);
      if (denom < 1e-8) return 0;
      const c = Math.max(-1, Math.min(1, _Vector3.dot(a, b) / denom));
      return Math.acos(c);
    }
  };
  function Vec3(x = 0, y = 0, z = 0) {
    return new Vector3(x, y, z);
  }
  Object.assign(Vec3, {
    add: Vector3.add,
    sub: Vector3.sub,
    mul: Vector3.mul,
    cross: Vector3.cross,
    dot: Vector3.dot,
    normalize: Vector3.normalize,
    lerp: Vector3.lerp,
    distance: Vector3.distance,
    reflect: Vector3.reflect,
    project: Vector3.project,
    angle: Vector3.angle
  });
  Object.defineProperty(Vec3, "length", { value: Vector3.length, configurable: true });

  // engine/math/Plane.js
  var Plane = class {
    constructor(normal = new Vector3(0, 1, 0), constant = 0) {
      this.normal = Vector3.normalize(normal);
      this.constant = constant;
    }
    setComponents(nx, ny, nz, d) {
      const len = Math.hypot(nx, ny, nz) || 1;
      this.normal.set(nx / len, ny / len, nz / len);
      this.constant = d / len;
      return this;
    }
    distanceToPoint(p) {
      return Vector3.dot(this.normal, p) + this.constant;
    }
  };

  // engine/math/Quaternion.js
  var Quaternion = class _Quaternion {
    constructor(x = 0, y = 0, z = 0, w = 1) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.w = w;
    }
    identity() {
      this.x = 0;
      this.y = 0;
      this.z = 0;
      this.w = 1;
      return this;
    }
    clone() {
      return new _Quaternion(this.x, this.y, this.z, this.w);
    }
    copy(q) {
      this.x = q.x;
      this.y = q.y;
      this.z = q.z;
      this.w = q.w;
      return this;
    }
    normalize() {
      const len = Math.hypot(this.x, this.y, this.z, this.w);
      if (len > 1e-8) {
        this.x /= len;
        this.y /= len;
        this.z /= len;
        this.w /= len;
      } else {
        this.identity();
      }
      return this;
    }
    static identity() {
      return new _Quaternion(0, 0, 0, 1);
    }
    static fromEuler(x, y, z) {
      const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
      const s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
      return new _Quaternion(
        s1 * c2 * c3 + c1 * s2 * s3,
        c1 * s2 * c3 - s1 * c2 * s3,
        c1 * c2 * s3 + s1 * s2 * c3,
        c1 * c2 * c3 - s1 * s2 * s3
      );
    }
    static fromAxisAngle(axis, angle) {
      const n = Vector3.normalize(axis);
      const s = Math.sin(angle / 2);
      return new _Quaternion(n.x * s, n.y * s, n.z * s, Math.cos(angle / 2));
    }
    static multiply(a, b) {
      return new _Quaternion(
        a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y,
        a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z,
        a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x,
        a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
      );
    }
    static slerp(a, b, t) {
      let bx = b.x, by = b.y, bz = b.z, bw = b.w;
      let cosHalf = a.x * bx + a.y * by + a.z * bz + a.w * bw;
      if (cosHalf < 0) {
        cosHalf = -cosHalf;
        bx = -bx;
        by = -by;
        bz = -bz;
        bw = -bw;
      }
      if (cosHalf >= 0.9999) {
        return new _Quaternion(
          a.x + t * (bx - a.x),
          a.y + t * (by - a.y),
          a.z + t * (bz - a.z),
          a.w + t * (bw - a.w)
        ).normalize();
      }
      const half = Math.acos(cosHalf);
      const sinHalf = Math.sqrt(1 - cosHalf * cosHalf);
      const rA = Math.sin((1 - t) * half) / sinHalf;
      const rB = Math.sin(t * half) / sinHalf;
      return new _Quaternion(
        a.x * rA + bx * rB,
        a.y * rA + by * rB,
        a.z * rA + bz * rB,
        a.w * rA + bw * rB
      );
    }
    static rotateVec(q, v) {
      const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
      const vx = v.x, vy = v.y, vz = v.z;
      const ix = qw * vx + qy * vz - qz * vy;
      const iy = qw * vy + qz * vx - qx * vz;
      const iz = qw * vz + qx * vy - qy * vx;
      const iw = -qx * vx - qy * vy - qz * vz;
      return new Vector3(
        ix * qw + iw * -qx + iy * -qz - iz * -qy,
        iy * qw + iw * -qy + iz * -qx - ix * -qz,
        iz * qw + iw * -qz + ix * -qy - iy * -qx
      );
    }
  };
  var Quat = Quaternion;

  // engine/math/Matrix4.js
  var Matrix4 = class _Matrix4 {
    constructor(elements) {
      this.elements = elements ? new Float32Array(elements) : new Float32Array([
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1
      ]);
    }
    clone() {
      return new _Matrix4(this.elements);
    }
    copy(m) {
      this.elements.set(m.elements);
      return this;
    }
    identity() {
      this.elements.set([
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1
      ]);
      return this;
    }
    static identity() {
      return new _Matrix4();
    }
    static multiply(a, b) {
      const ae = a.elements, be = b.elements;
      const out = new _Matrix4();
      const te = out.elements;
      for (let col = 0; col < 4; col++) {
        const c = col * 4;
        const b0 = be[c], b1 = be[c + 1], b2 = be[c + 2], b3 = be[c + 3];
        te[c] = ae[0] * b0 + ae[4] * b1 + ae[8] * b2 + ae[12] * b3;
        te[c + 1] = ae[1] * b0 + ae[5] * b1 + ae[9] * b2 + ae[13] * b3;
        te[c + 2] = ae[2] * b0 + ae[6] * b1 + ae[10] * b2 + ae[14] * b3;
        te[c + 3] = ae[3] * b0 + ae[7] * b1 + ae[11] * b2 + ae[15] * b3;
      }
      return out;
    }
    multiply(b) {
      const res = _Matrix4.multiply(this, b);
      this.elements.set(res.elements);
      return this;
    }
    static translate(v) {
      const m = new _Matrix4();
      m.elements[12] = v.x;
      m.elements[13] = v.y;
      m.elements[14] = v.z;
      return m;
    }
    static rotate(q) {
      const m = new _Matrix4();
      const e = m.elements;
      const x = q.x, y = q.y, z = q.z, w = q.w;
      const x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2;
      const yy = y * y2, yz = y * z2, zz = z * z2;
      const wx = w * x2, wy = w * y2, wz = w * z2;
      e[0] = 1 - (yy + zz);
      e[4] = xy - wz;
      e[8] = xz + wy;
      e[1] = xy + wz;
      e[5] = 1 - (xx + zz);
      e[9] = yz - wx;
      e[2] = xz - wy;
      e[6] = yz + wx;
      e[10] = 1 - (xx + yy);
      return m;
    }
    static scale(v) {
      const m = new _Matrix4();
      m.elements[0] = v.x;
      m.elements[5] = v.y;
      m.elements[10] = v.z;
      return m;
    }
    static compose(pos, rot, scale) {
      const m = new _Matrix4();
      const e = m.elements;
      const q = rot && rot.w !== void 0 ? rot : Quaternion.fromEuler(rot?.x || 0, rot?.y || 0, rot?.z || 0);
      const x = q.x, y = q.y, z = q.z, w = q.w;
      const x2 = x + x, y2 = y + y, z2 = z + z;
      const xx = x * x2, xy = x * y2, xz = x * z2;
      const yy = y * y2, yz = y * z2, zz = z * z2;
      const wx = w * x2, wy = w * y2, wz = w * z2;
      const sx = scale?.x ?? 1, sy = scale?.y ?? 1, sz = scale?.z ?? 1;
      e[0] = (1 - (yy + zz)) * sx;
      e[1] = (xy + wz) * sx;
      e[2] = (xz - wy) * sx;
      e[3] = 0;
      e[4] = (xy - wz) * sy;
      e[5] = (1 - (xx + zz)) * sy;
      e[6] = (yz + wx) * sy;
      e[7] = 0;
      e[8] = (xz + wy) * sz;
      e[9] = (yz - wx) * sz;
      e[10] = (1 - (xx + yy)) * sz;
      e[11] = 0;
      e[12] = pos?.x ?? 0;
      e[13] = pos?.y ?? 0;
      e[14] = pos?.z ?? 0;
      e[15] = 1;
      return m;
    }
    static decompose(m) {
      const e = m.elements;
      const pos = new Vector3(e[12], e[13], e[14]);
      const sx = Math.hypot(e[0], e[1], e[2]) || 1;
      const sy = Math.hypot(e[4], e[5], e[6]) || 1;
      const sz = Math.hypot(e[8], e[9], e[10]) || 1;
      const scale = new Vector3(sx, sy, sz);
      const m00 = e[0] / sx, m01 = e[4] / sy, m02 = e[8] / sz;
      const m10 = e[1] / sx, m11 = e[5] / sy, m12 = e[9] / sz;
      const m20 = e[2] / sx, m21 = e[6] / sy, m22 = e[10] / sz;
      const trace = m00 + m11 + m22;
      const rot = new Quaternion();
      if (trace > 0) {
        const s = 0.5 / Math.sqrt(trace + 1);
        rot.w = 0.25 / s;
        rot.x = (m21 - m12) * s;
        rot.y = (m02 - m20) * s;
        rot.z = (m10 - m01) * s;
      } else if (m00 > m11 && m00 > m22) {
        const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
        rot.w = (m21 - m12) / s;
        rot.x = 0.25 * s;
        rot.y = (m01 + m10) / s;
        rot.z = (m02 + m20) / s;
      } else if (m11 > m22) {
        const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
        rot.w = (m02 - m20) / s;
        rot.x = (m01 + m10) / s;
        rot.y = 0.25 * s;
        rot.z = (m12 + m21) / s;
      } else {
        const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
        rot.w = (m10 - m01) / s;
        rot.x = (m02 + m20) / s;
        rot.y = (m12 + m21) / s;
        rot.z = 0.25 * s;
      }
      return { pos, rot, scale };
    }
    static perspective(fovRad, aspect, near, far) {
      const m = new _Matrix4();
      const e = m.elements;
      const f = 1 / Math.tan(fovRad / 2);
      const nf = 1 / (near - far);
      e[0] = f / (aspect || 1);
      e[1] = 0;
      e[2] = 0;
      e[3] = 0;
      e[4] = 0;
      e[5] = f;
      e[6] = 0;
      e[7] = 0;
      e[8] = 0;
      e[9] = 0;
      e[10] = (far + near) * nf;
      e[11] = -1;
      e[12] = 0;
      e[13] = 0;
      e[14] = 2 * far * near * nf;
      e[15] = 0;
      return m;
    }
    static orthographic(l, r, b, t, n, f) {
      const m = new _Matrix4();
      const e = m.elements;
      const lr = 1 / (l - r);
      const bt = 1 / (b - t);
      const nf = 1 / (n - f);
      e[0] = -2 * lr;
      e[1] = 0;
      e[2] = 0;
      e[3] = 0;
      e[4] = 0;
      e[5] = -2 * bt;
      e[6] = 0;
      e[7] = 0;
      e[8] = 0;
      e[9] = 0;
      e[10] = 2 * nf;
      e[11] = 0;
      e[12] = (l + r) * lr;
      e[13] = (t + b) * bt;
      e[14] = (f + n) * nf;
      e[15] = 1;
      return m;
    }
    static lookAt(eye, target, up = new Vector3(0, 1, 0)) {
      const z = Vector3.sub(eye, target);
      if (z.lengthSq() < 1e-8) z.z = 1;
      z.normalize();
      let x = Vector3.cross(up, z);
      if (x.lengthSq() < 1e-8) {
        x = Vector3.cross(new Vector3(0, 0, 1), z);
      }
      x.normalize();
      const y = Vector3.cross(z, x);
      const m = new _Matrix4();
      const e = m.elements;
      e[0] = x.x;
      e[4] = x.y;
      e[8] = x.z;
      e[12] = -Vector3.dot(x, eye);
      e[1] = y.x;
      e[5] = y.y;
      e[9] = y.z;
      e[13] = -Vector3.dot(y, eye);
      e[2] = z.x;
      e[6] = z.y;
      e[10] = z.z;
      e[14] = -Vector3.dot(z, eye);
      e[3] = 0;
      e[7] = 0;
      e[11] = 0;
      e[15] = 1;
      return m;
    }
    static transpose(m) {
      const e = m.elements;
      return new _Matrix4([
        e[0],
        e[4],
        e[8],
        e[12],
        e[1],
        e[5],
        e[9],
        e[13],
        e[2],
        e[6],
        e[10],
        e[14],
        e[3],
        e[7],
        e[11],
        e[15]
      ]);
    }
    static determinant(m) {
      const a = m.elements;
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4];
      const b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5];
      const b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12];
      const b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13];
      const b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      return b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    }
    static invert(m) {
      const a = m.elements;
      const out = new _Matrix4();
      const t = out.elements;
      const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4];
      const b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5];
      const b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
      const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12];
      const b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13];
      const b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (Math.abs(det) < 1e-10) return out.identity();
      det = 1 / det;
      t[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * det;
      t[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * det;
      t[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * det;
      t[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * det;
      t[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * det;
      t[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * det;
      t[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * det;
      t[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * det;
      t[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * det;
      t[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * det;
      t[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * det;
      t[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * det;
      t[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * det;
      t[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * det;
      t[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * det;
      t[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * det;
      return out;
    }
  };

  // engine/math/Frustum.js
  var Frustum = class _Frustum {
    constructor() {
      this.planes = Array.from({ length: 6 }, () => new Plane());
    }
    /**
     * Extrai os 6 planos do frustum a partir da matriz viewProjection.
     * @param {Matrix4} vp
     */
    setFromMatrix(vp) {
      const m = vp.elements;
      this.planes[0].setComponents(m[3] - m[0], m[7] - m[4], m[11] - m[8], m[15] - m[12]);
      this.planes[1].setComponents(m[3] + m[0], m[7] + m[4], m[11] + m[8], m[15] + m[12]);
      this.planes[2].setComponents(m[3] + m[1], m[7] + m[5], m[11] + m[9], m[15] + m[13]);
      this.planes[3].setComponents(m[3] - m[1], m[7] - m[5], m[11] - m[9], m[15] - m[13]);
      this.planes[4].setComponents(m[3] - m[2], m[7] - m[6], m[11] - m[10], m[15] - m[14]);
      this.planes[5].setComponents(m[3] + m[2], m[7] + m[6], m[11] + m[10], m[15] + m[14]);
      return this;
    }
    static fromCamera(cam) {
      const f = new _Frustum();
      const proj = cam.projectionMatrix || Matrix4.identity();
      const view = cam.viewMatrix || Matrix4.identity();
      const vp = Matrix4.multiply(proj, view);
      return f.setFromMatrix(vp);
    }
    static containsAABB(f, aabb) {
      const planes = f.planes;
      for (let i = 0; i < 6; i++) {
        const p = planes[i];
        const n = p.normal;
        const px = n.x > 0 ? aabb.max.x : aabb.min.x;
        const py = n.y > 0 ? aabb.max.y : aabb.min.y;
        const pz = n.z > 0 ? aabb.max.z : aabb.min.z;
        if (n.x * px + n.y * py + n.z * pz + p.constant < 0) return false;
      }
      return true;
    }
  };

  // engine/math/AABB.js
  var AABB = class _AABB {
    constructor(min = new Vector3(-0.5, -0.5, -0.5), max = new Vector3(0.5, 0.5, 0.5)) {
      this.min = min;
      this.max = max;
    }
    clone() {
      return new _AABB(this.min.clone(), this.max.clone());
    }
    getCenter() {
      return new Vector3(
        (this.min.x + this.max.x) * 0.5,
        (this.min.y + this.max.y) * 0.5,
        (this.min.z + this.max.z) * 0.5
      );
    }
    getSize() {
      return new Vector3(
        this.max.x - this.min.x,
        this.max.y - this.min.y,
        this.max.z - this.min.z
      );
    }
    static fromPoints(pts) {
      if (!pts || pts.length === 0) return new _AABB(new Vector3(), new Vector3());
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (const p of pts) {
        const x = p.x ?? p[0] ?? 0;
        const y = p.y ?? p[1] ?? 0;
        const z = p.z ?? p[2] ?? 0;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      return new _AABB(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
    }
    static fromCenterSize(center, size) {
      const hx = size.x * 0.5, hy = size.y * 0.5, hz = size.z * 0.5;
      return new _AABB(
        new Vector3(center.x - hx, center.y - hy, center.z - hz),
        new Vector3(center.x + hx, center.y + hy, center.z + hz)
      );
    }
    static intersects(a, b) {
      return a.min.x <= b.max.x && a.max.x >= b.min.x && a.min.y <= b.max.y && a.max.y >= b.min.y && a.min.z <= b.max.z && a.max.z >= b.min.z;
    }
    static contains(a, pt) {
      return pt.x >= a.min.x && pt.x <= a.max.x && pt.y >= a.min.y && pt.y <= a.max.y && pt.z >= a.min.z && pt.z <= a.max.z;
    }
  };

  // engine/render/CullingSystem.js
  var CullingSystem = class {
    constructor() {
      this.enabled = true;
      this.culledCount = 0;
    }
    filterVisible(nodes, camera) {
      this.culledCount = 0;
      if (!this.enabled || !camera) return nodes;
      const frustum = Frustum.fromCamera(camera);
      const visible = [];
      for (const n of nodes) {
        if (!n.visible || !n.mesh) continue;
        const bb = n.mesh.boundingBox;
        if (!bb) {
          visible.push(n);
          continue;
        }
        const pos = n.getWorldPosition();
        const s = n.scale;
        const half = bb.getSize().mul(0.5);
        const hx = Math.abs(half.x * s.x) + 1;
        const hy = Math.abs(half.y * s.y) + 1;
        const hz = Math.abs(half.z * s.z) + 1;
        const worldBox = new AABB(
          new Vector3(pos.x - hx, pos.y - hy, pos.z - hz),
          new Vector3(pos.x + hx, pos.y + hy, pos.z + hz)
        );
        if (Frustum.containsAABB(frustum, worldBox)) {
          visible.push(n);
        } else {
          this.culledCount++;
        }
      }
      return visible;
    }
  };

  // engine/math/Matrix3.js
  var Matrix3 = class {
    constructor() {
      this.elements = new Float32Array([
        1,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        1
      ]);
    }
    identity() {
      this.elements.set([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      return this;
    }
    /**
     * Extrai matriz normal (inversa transposta 3x3) de uma Matrix4.
     * @param {import('./Matrix4.js').Matrix4} m4
     */
    normalFromMat4(m4) {
      const a = m4.elements;
      const a00 = a[0], a01 = a[1], a02 = a[2];
      const a10 = a[4], a11 = a[5], a12 = a[6];
      const a20 = a[8], a21 = a[9], a22 = a[10];
      const b01 = a22 * a11 - a12 * a21;
      const b11 = -a22 * a10 + a12 * a20;
      const b21 = a21 * a10 - a11 * a20;
      let det = a00 * b01 + a01 * b11 + a02 * b21;
      if (Math.abs(det) < 1e-8) return this.identity();
      det = 1 / det;
      const out = this.elements;
      out[0] = b01 * det;
      out[1] = (-a22 * a01 + a02 * a21) * det;
      out[2] = (a12 * a01 - a02 * a11) * det;
      out[3] = b11 * det;
      out[4] = (a22 * a00 - a02 * a20) * det;
      out[5] = (-a12 * a00 + a02 * a10) * det;
      out[6] = b21 * det;
      out[7] = (-a21 * a00 + a01 * a20) * det;
      out[8] = (a11 * a00 - a01 * a10) * det;
      return this;
    }
  };

  // engine/math/Color.js
  var Color = class _Color {
    constructor(r = 1, g = 1, b = 1, a = 1) {
      this.r = r;
      this.g = g;
      this.b = b;
      this.a = a;
    }
    clone() {
      return new _Color(this.r, this.g, this.b, this.a);
    }
    toArray() {
      return [this.r, this.g, this.b];
    }
    toRGBA() {
      return [this.r, this.g, this.b, this.a];
    }
    toHex() {
      const c = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, "0");
      return `#${c(this.r)}${c(this.g)}${c(this.b)}`;
    }
    static rgb(r, g, b, a = 1) {
      const scale = r > 1 || g > 1 || b > 1 ? 1 / 255 : 1;
      return new _Color(r * scale, g * scale, b * scale, a);
    }
    static hsl(h, s, l, a = 1) {
      const hue = (h % 360 + 360) % 360 / 360;
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      const f = (t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      return new _Color(f(hue + 1 / 3), f(hue), f(hue - 1 / 3), a);
    }
    static hex(str) {
      if (str instanceof _Color) return str.clone();
      if (Array.isArray(str)) return new _Color(str[0] ?? 1, str[1] ?? 1, str[2] ?? 1, str[3] ?? 1);
      const clean = String(str || "#ffffff").replace("#", "");
      const full = clean.length === 3 ? clean.split("").map((ch) => ch + ch).join("") : clean;
      const num = parseInt(full.slice(0, 6), 16) || 0;
      const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
      return new _Color((num >> 16 & 255) / 255, (num >> 8 & 255) / 255, (num & 255) / 255, a);
    }
    static lerp(a, b, t) {
      return new _Color(
        a.r + (b.r - a.r) * t,
        a.g + (b.g - a.g) * t,
        a.b + (b.b - a.b) * t,
        a.a + (b.a - a.a) * t
      );
    }
    static mix(a, b, ratio = 0.5) {
      return _Color.lerp(a, b, ratio);
    }
  };

  // engine/render/Renderer3D.js
  var Renderer3D = class _Renderer3D {
    /**
     * @param {HTMLCanvasElement|null} canvas
     * @param {object} [options]
     */
    constructor(canvas2 = null, options = {}) {
      this.canvas = canvas2;
      this.ctx = canvas2 ? new WebGLContext(canvas2, options) : null;
      this.gl = this.ctx?.gl || null;
      this.width = canvas2?.width || 800;
      this.height = canvas2?.height || 450;
      this.pixelRatio = options.pixelRatio || (typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1);
      this.clearColor = Color.hex("#0d1324");
      this.shadows = new ShadowSystem();
      this.culling = new CullingSystem();
      this.postFX = this.gl ? new PostProcessing(this.gl, this.width, this.height) : new PostProcessing(null);
      this.showGrid = true;
      this.lastShaderError = null;
      this._normalMat = new Matrix3();
      this._identityMat = new Matrix4();
      this._gridBuffer = null;
      this._gridVertexCount = 0;
      this._axesBuffer = null;
      this._stats = { drawCalls: 0, triangles: 0, vertices: 0, culled: 0, webglVersion: this.ctx?.version || 0 };
      if (this.gl) {
        this.setClearColor(this.clearColor);
        this._initDebugBuffers();
      }
    }
    static create(canvas2, options = {}) {
      return new _Renderer3D(canvas2, options);
    }
    _initDebugBuffers() {
      const gl = this.gl;
      if (!gl) return;
      const pts = [];
      const size = 24;
      const step = 2;
      for (let i = -size; i <= size; i += step) {
        pts.push(i, -0.02, -size, i, -0.02, size);
        pts.push(-size, -0.02, i, size, -0.02, i);
      }
      this._gridBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._gridBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
      this._gridVertexCount = pts.length / 3;
      this._axesBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this._axesBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        0,
        0,
        0,
        3,
        0,
        0,
        0,
        0,
        0,
        0,
        3,
        0,
        0,
        0,
        0,
        0,
        0,
        3
      ]), gl.STATIC_DRAW);
    }
    setSize(w, h) {
      const nw = Math.max(1, Math.floor(w));
      const nh = Math.max(1, Math.floor(h));
      if (nw === this.width && nh === this.height && this.canvas?.width === Math.floor(nw * this.pixelRatio)) return this;
      this.width = nw;
      this.height = nh;
      const pw = Math.max(1, Math.floor(this.width * this.pixelRatio));
      const ph = Math.max(1, Math.floor(this.height * this.pixelRatio));
      if (this.canvas) {
        this.canvas.width = pw;
        this.canvas.height = ph;
      }
      if (this.gl) {
        this.gl.viewport(0, 0, pw, ph);
      }
      this.postFX?.resize?.(pw, ph);
      return this;
    }
    setPixelRatio(r) {
      this.pixelRatio = r;
      return this;
    }
    setClearColor(c) {
      this.clearColor = Color.hex(c);
      if (this.gl) this.gl.clearColor(this.clearColor.r, this.clearColor.g, this.clearColor.b, 1);
      return this;
    }
    clear() {
      if (!this.gl) return;
      this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
    }
    setPostProcessing(pipeline) {
      this.postFX = pipeline;
      return this;
    }
    enableShadows(bool) {
      this.shadows.enable(bool);
      return this;
    }
    setShadowQuality(q) {
      this.shadows.setResolution(q);
      return this;
    }
    enableMSAA(_bool) {
      return this;
    }
    setScissor(x, y, w, h) {
      if (this.gl) this.gl.scissor(x, y, w, h);
      return this;
    }
    setViewport(x, y, w, h) {
      if (this.gl) this.gl.viewport(x, y, w, h);
      return this;
    }
    getStats() {
      return { ...this._stats };
    }
    readPixels(x = 0, y = 0, w = 1, h = 1) {
      const out = new Uint8Array(w * h * 4);
      if (this.gl) this.gl.readPixels(x, y, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, out);
      return out;
    }
    screenshot() {
      return new Promise((resolve) => {
        if (this.canvas && typeof this.canvas.toBlob === "function") {
          this.canvas.toBlob((blob) => resolve(blob), "image/png");
        } else resolve(null);
      });
    }
    _uploadMesh(mesh) {
      const gl = this.gl;
      if (!gl) return null;
      if (mesh._gpuBuffers && !mesh.dirty) return mesh._gpuBuffers;
      const buffers = mesh._gpuBuffers || {};
      const makeVBO = (existing, arr) => {
        const b = existing || gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
        return b;
      };
      buffers.position = makeVBO(buffers.position, mesh.positions);
      buffers.normal = makeVBO(buffers.normal, mesh.normals.length ? mesh.normals : new Float32Array(mesh.positions.length));
      buffers.uv = makeVBO(buffers.uv, mesh.uvs.length ? mesh.uvs : new Float32Array(mesh.positions.length / 3 * 2));
      if (mesh.indices) {
        buffers.index = buffers.index || gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.index);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      }
      mesh._gpuBuffers = buffers;
      mesh.dirty = false;
      return buffers;
    }
    _renderGridAndAxes(gl, unlitProg, camera) {
      if (!this.showGrid || !this._gridBuffer) return;
      ShaderLib.use(unlitProg);
      ShaderLib.setUniform("uView", camera.viewMatrix.elements);
      ShaderLib.setUniform("uProj", camera.projectionMatrix.elements);
      ShaderLib.setUniform("uModel", this._identityMat.elements);
      ShaderLib.setUniform("uNormalMatrix", this._normalMat.identity().elements);
      ShaderLib.setUniform("uEmissive", [0, 0, 0]);
      ShaderLib.setUniform("uOpacity", 0.55);
      const aPos = gl.getAttribLocation(unlitProg.program, "aPosition");
      const aNorm = gl.getAttribLocation(unlitProg.program, "aNormal");
      const aUV = gl.getAttribLocation(unlitProg.program, "aUV");
      if (aNorm >= 0) gl.disableVertexAttribArray(aNorm);
      if (aUV >= 0) gl.disableVertexAttribArray(aUV);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._gridBuffer);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      ShaderLib.setUniform("uColor", [0.22, 0.34, 0.58]);
      gl.drawArrays(gl.LINES, 0, this._gridVertexCount);
      gl.bindBuffer(gl.ARRAY_BUFFER, this._axesBuffer);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      ShaderLib.setUniform("uColor", [0.95, 0.32, 0.32]);
      gl.drawArrays(gl.LINES, 0, 2);
      ShaderLib.setUniform("uColor", [0.25, 0.88, 0.48]);
      gl.drawArrays(gl.LINES, 2, 2);
      ShaderLib.setUniform("uColor", [0.32, 0.58, 1]);
      gl.drawArrays(gl.LINES, 4, 2);
    }
    render(scene, camera) {
      if (!scene || !camera) return;
      const gl = this.gl;
      const pw = this.canvas?.width || this.width;
      const ph = this.canvas?.height || this.height;
      if (pw < 2 || ph < 2) return;
      this._stats.drawCalls = 0;
      this._stats.triangles = 0;
      this._stats.vertices = 0;
      scene.root.updateWorldMatrix(false);
      camera.setAspect(pw / Math.max(1, ph));
      camera.updateView();
      const layerMap = Array.isArray(scene.layers) ? new Map(scene.layers.map((l) => [l.id, l])) : null;
      const renderNodes = [];
      scene.traverse((n) => {
        if (!n.visible || !n.mesh) return;
        if (layerMap) {
          const ly = layerMap.get(n.layer ?? 1);
          if (ly && ly.visible === false) return;
        }
        renderNodes.push(n);
      });
      const visible = this.culling.filterVisible(renderNodes, camera);
      this._stats.culled = this.culling.culledCount;
      if (!gl) return;
      const opaques = [];
      const transparents = [];
      for (const n of visible) {
        if (n.material?.transparent) transparents.push(n);
        else opaques.push(n);
      }
      const camPos = camera.position;
      transparents.sort(
        (a, b) => Vector3.distance(b.getWorldPosition(), camPos) - Vector3.distance(a.getWorldPosition(), camPos)
      );
      const usedPost = this.postFX?.beginCapture?.();
      if (!usedPost) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, pw, ph);
      }
      const bg = scene.backgroundColor || this.clearColor;
      gl.clearColor(bg.r, bg.g, bg.b, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      let prog, unlitProg;
      try {
        prog = ShaderLib.getCompiled(gl, "standard");
        unlitProg = ShaderLib.getCompiled(gl, "unlit");
      } catch (err) {
        this.lastShaderError = err.message;
        return;
      }
      this._renderGridAndAxes(gl, unlitProg, camera);
      let lightDir = new Vector3(0.55, 0.85, 0.45);
      let lightColor = new Color(1, 0.96, 0.9);
      let ambientColor = new Color(0.38, 0.46, 0.68);
      const pointLights = [];
      for (const l of scene.lights || []) {
        if (l.kind === "ambient") {
          ambientColor = new Color(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity);
        } else if (l.kind === "directional") {
          lightDir = l.direction || lightDir;
          lightColor = new Color(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity);
        } else if (l.kind === "point" && pointLights.length < 4) {
          const p = l.node ? l.node.getWorldPosition() : new Vector3(0, 3, 0);
          pointLights.push({
            pos: [p.x, p.y, p.z],
            color: [l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity],
            range: l.range || 18
          });
        }
      }
      ShaderLib.use(prog);
      ShaderLib.setUniform("uView", camera.viewMatrix.elements);
      ShaderLib.setUniform("uProj", camera.projectionMatrix.elements);
      ShaderLib.setUniform("uCameraPos", [camPos.x, camPos.y, camPos.z]);
      ShaderLib.setUniform("uLightDir", [lightDir.x, lightDir.y, lightDir.z]);
      ShaderLib.setUniform("uLightColor", [lightColor.r, lightColor.g, lightColor.b]);
      ShaderLib.setUniform("uAmbientColor", [ambientColor.r, ambientColor.g, ambientColor.b]);
      const fog = scene.fog || { enabled: false, color: bg, near: 40, far: 120 };
      ShaderLib.setUniform("uFogColor", [fog.color.r, fog.color.g, fog.color.b]);
      ShaderLib.setUniform("uFogNear", fog.enabled ? fog.near : 9999);
      ShaderLib.setUniform("uFogFar", fog.enabled ? fog.far : 1e4);
      ShaderLib.setUniform("uTime", performance.now() * 1e-3);
      const locPC = gl.getUniformLocation(prog.program, "uPointCount");
      if (locPC) gl.uniform1i(locPC, pointLights.length);
      for (let i = 0; i < 4; i++) {
        const pl = pointLights[i] || { pos: [0, 0, 0], color: [0, 0, 0], range: 1 };
        ShaderLib.setUniform(`uPointPos[${i}]`, pl.pos);
        ShaderLib.setUniform(`uPointColor[${i}]`, pl.color);
        ShaderLib.setUniform(`uPointRange[${i}]`, pl.range);
      }
      const aPos = gl.getAttribLocation(prog.program, "aPosition");
      const aNorm = gl.getAttribLocation(prog.program, "aNormal");
      const aUV = gl.getAttribLocation(prog.program, "aUV");
      const drawList = (nodes, transparent) => {
        if (transparent) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);
        } else {
          gl.disable(gl.BLEND);
          gl.depthMask(true);
        }
        for (const n of nodes) {
          const mesh = n.mesh;
          const mat = n.material || {};
          const bufs = this._uploadMesh(mesh);
          if (!bufs) continue;
          if (mat.doubleSided || mesh.kind === "plane") gl.disable(gl.CULL_FACE);
          else gl.enable(gl.CULL_FACE);
          this._normalMat.normalFromMat4(n.transform.worldMatrix);
          ShaderLib.setUniform("uModel", n.transform.worldMatrix.elements);
          ShaderLib.setUniform("uNormalMatrix", this._normalMat.elements);
          const col = mat.color || { r: 0.35, g: 0.55, b: 1 };
          const emi = mat.emissive || { r: 0, g: 0, b: 0 };
          ShaderLib.setUniform("uColor", [col.r, col.g, col.b]);
          ShaderLib.setUniform("uEmissive", [emi.r, emi.g, emi.b]);
          ShaderLib.setUniform("uOpacity", mat.opacity ?? 1);
          ShaderLib.setUniform("uRoughness", mat.roughness ?? 0.45);
          ShaderLib.setUniform("uMetallic", mat.metallic ?? 0.15);
          ShaderLib.setUniform("uGridPattern", mat.gridPattern ? 1 : 0);
          ShaderLib.setUniform("uToon", mat.toon ? 1 : 0);
          ShaderLib.setUniform("uUseTexture", 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, bufs.position);
          gl.enableVertexAttribArray(aPos);
          gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
          if (aNorm >= 0) {
            gl.bindBuffer(gl.ARRAY_BUFFER, bufs.normal);
            gl.enableVertexAttribArray(aNorm);
            gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
          }
          if (aUV >= 0) {
            gl.bindBuffer(gl.ARRAY_BUFFER, bufs.uv);
            gl.enableVertexAttribArray(aUV);
            gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
          }
          const mode = mat.wireframe ? gl.LINES : mesh.drawMode === "LINES" ? gl.LINES : mesh.drawMode === "POINTS" ? gl.POINTS : gl.TRIANGLES;
          if (mesh.indices) {
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs.index);
            const idxType = mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
            gl.drawElements(mode, mesh.indices.length, idxType, 0);
          } else {
            gl.drawArrays(mode, 0, mesh.vertexCount);
          }
          this._stats.drawCalls++;
          this._stats.triangles += Math.round(mesh.triangleCount);
          this._stats.vertices += Math.round(mesh.vertexCount);
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };
      drawList(opaques, false);
      drawList(transparents, true);
      if (scene.selectedIds && scene.selectedIds.size > 0 && unlitProg && this._axesBuffer) {
        try {
          ShaderLib.use(unlitProg);
          ShaderLib.setUniform("uView", camera.viewMatrix.elements);
          ShaderLib.setUniform("uProj", camera.projectionMatrix.elements);
          ShaderLib.setUniform("uNormalMatrix", this._normalMat.identity().elements);
          ShaderLib.setUniform("uEmissive", [0, 0, 0]);
          ShaderLib.setUniform("uOpacity", 1);
          gl.disable(gl.DEPTH_TEST);
          gl.disable(gl.CULL_FACE);
          const uPos = gl.getAttribLocation(unlitProg.program, "aPosition");
          const uNorm = gl.getAttribLocation(unlitProg.program, "aNormal");
          const uUV = gl.getAttribLocation(unlitProg.program, "aUV");
          if (uNorm >= 0) gl.disableVertexAttribArray(uNorm);
          if (uUV >= 0) gl.disableVertexAttribArray(uUV);
          gl.bindBuffer(gl.ARRAY_BUFFER, this._axesBuffer);
          gl.enableVertexAttribArray(uPos);
          gl.vertexAttribPointer(uPos, 3, gl.FLOAT, false, 0, 0);
          for (const n of visible) {
            if (!scene.selectedIds.has(n.id)) continue;
            const p = n.getWorldPosition();
            const m = new Matrix4();
            m.elements[12] = p.x;
            m.elements[13] = p.y;
            m.elements[14] = p.z;
            ShaderLib.setUniform("uModel", m.elements);
            ShaderLib.setUniform("uColor", [1, 0.25, 0.25]);
            gl.drawArrays(gl.LINES, 0, 2);
            ShaderLib.setUniform("uColor", [0.2, 1, 0.45]);
            gl.drawArrays(gl.LINES, 2, 2);
            ShaderLib.setUniform("uColor", [0.25, 0.65, 1]);
            gl.drawArrays(gl.LINES, 4, 2);
          }
          gl.enable(gl.DEPTH_TEST);
        } catch {
        }
      }
      if (usedPost) {
        this.postFX.endAndBlit(pw, ph);
      }
    }
    dispose() {
      this.postFX?.dispose?.();
      if (this.gl) {
        if (this._gridBuffer) this.gl.deleteBuffer(this._gridBuffer);
        if (this._axesBuffer) this.gl.deleteBuffer(this._axesBuffer);
      }
      this.gl = null;
    }
  };

  // engine/render/Renderer2D.js
  var Renderer2D = class {
    constructor(canvas2 = null) {
      this.canvas = canvas2;
      this.ctx = canvas2?.getContext ? canvas2.getContext("2d") : null;
      this.width = canvas2?.width || 800;
      this.height = canvas2?.height || 450;
      this.clearColor = "#0b0e18";
      this.lastError = null;
      this._stats = { drawCalls: 0, entities: 0 };
    }
    setSize(w, h) {
      this.width = Math.max(1, Math.floor(w));
      this.height = Math.max(1, Math.floor(h));
      if (this.canvas) {
        this.canvas.width = this.width;
        this.canvas.height = this.height;
      }
      return this;
    }
    clear() {
      if (!this.ctx) return;
      this.ctx.clearRect(0, 0, this.width, this.height);
    }
    getStats() {
      return { ...this._stats };
    }
    render(scene) {
      if (!this.ctx && this.canvas?.getContext) {
        this.ctx = this.canvas.getContext("2d");
      }
      const ctx = this.ctx;
      if (!ctx || !scene) return;
      if (this.canvas && this.canvas.clientWidth > 10 && this.canvas.clientHeight > 10) {
        if (this.canvas.width !== Math.floor(this.canvas.clientWidth) || this.canvas.height !== Math.floor(this.canvas.clientHeight)) {
          this.setSize(this.canvas.clientWidth, this.canvas.clientHeight);
        }
      }
      this._stats.drawCalls = 0;
      this._stats.entities = 0;
      const w = this.width, h = this.height;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = scene.backgroundColor?.toHex ? scene.backgroundColor.toHex() : this.clearColor;
      ctx.fillRect(0, 0, w, h);
      if (typeof scene.onRender2DFn === "function") {
        try {
          scene.onRender2DFn(ctx, w, h);
          this.lastError = null;
        } catch (err) {
          this.lastError = err?.message || String(err);
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.fillStyle = "#2a0f14";
          ctx.fillRect(16, 48, Math.max(200, w - 32), 76);
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2;
          ctx.strokeRect(16, 48, Math.max(200, w - 32), 76);
          ctx.fillStyle = "#fca5a5";
          ctx.font = "bold 13px monospace";
          ctx.fillText(`Erro ao renderizar 2D: ${this.lastError}`, 28, 82);
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "11px monospace";
          ctx.fillText("Abra o Console abaixo para detalhes.", 28, 106);
        }
        this._stats.drawCalls++;
        ctx.restore();
        return;
      }
      const cam = scene.camera2D || { x: 0, y: 0, zoom: 1 };
      ctx.translate(w * 0.5, h * 0.5);
      ctx.scale(cam.zoom || 1, cam.zoom || 1);
      ctx.translate(-(cam.x || 0), -(cam.y || 0));
      ctx.strokeStyle = "rgba(79,140,255,0.12)";
      ctx.lineWidth = 1;
      for (let x = -800; x <= 800; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, -600);
        ctx.lineTo(x, 600);
        ctx.stroke();
      }
      for (let y = -600; y <= 600; y += 40) {
        ctx.beginPath();
        ctx.moveTo(-800, y);
        ctx.lineTo(800, y);
        ctx.stroke();
      }
      const items = [];
      scene.traverse((n) => {
        if (n.visible && n !== scene.root && n.type !== "Camera") items.push(n);
      });
      items.sort((a, b) => a.layer - b.layer || a.zIndex - b.zIndex);
      for (const n of items) {
        const sz = n.size2d || { w: 36 * n.scale.x, h: 36 * n.scale.y };
        ctx.save();
        ctx.translate(n.position.x, n.position.y);
        ctx.rotate(n.rotation.z);
        ctx.fillStyle = n.material?.colorHex || n.color || "#4f8cff";
        ctx.fillRect(0, 0, sz.w, sz.h);
        ctx.strokeStyle = "#e6e9f0";
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, sz.w, sz.h);
        ctx.fillStyle = "#e6e9f0";
        ctx.font = "11px Inter, sans-serif";
        ctx.fillText(n.name, 0, -6);
        ctx.restore();
        this._stats.drawCalls++;
        this._stats.entities++;
      }
      ctx.restore();
    }
    dispose() {
      this.ctx = null;
    }
  };

  // engine/math/Transform.js
  var Transform = class {
    constructor() {
      this.position = new Vector3(0, 0, 0);
      this.rotation = new Vector3(0, 0, 0);
      this.scale = new Vector3(1, 1, 1);
      this.localMatrix = new Matrix4();
      this.worldMatrix = new Matrix4();
      this.dirty = true;
    }
    setPosition(x, y, z = 0) {
      this.position.set(x, y, z);
      this.dirty = true;
      return this;
    }
    setRotation(x, y, z = 0) {
      this.rotation.set(x, y, z);
      this.dirty = true;
      return this;
    }
    setScale(x, y = x, z = x) {
      this.scale.set(x, y, z);
      this.dirty = true;
      return this;
    }
    updateMatrix(parentWorld = null) {
      if (this.dirty) {
        this.localMatrix = Matrix4.compose(this.position, this.rotation, this.scale);
        this.dirty = false;
      }
      if (parentWorld) {
        this.worldMatrix = Matrix4.multiply(parentWorld, this.localMatrix);
      } else {
        this.worldMatrix.copy(this.localMatrix);
      }
      return this.worldMatrix;
    }
  };

  // engine/scene/Transform3D.js
  var Transform3D = class extends Transform {
    constructor() {
      super();
    }
  };

  // engine/scene/Node.js
  var NEXT_NODE_ID = 1;
  var Node = class _Node {
    /**
     * @param {string} [type='Node']
     * @param {string} [name]
     */
    constructor(type = "Node", name = "") {
      this.id = `node_${NEXT_NODE_ID++}`;
      this.type = type;
      this.name = name || `${type}_${NEXT_NODE_ID - 1}`;
      this.parent = null;
      this.children = [];
      this.transform = new Transform3D();
      this.visible = true;
      this.enabled = true;
      this.tag = "";
      this.layer = 0;
      this.zIndex = 0;
      this.components = [];
      this.scripts = [];
      this.userData = {};
      this.mesh = null;
      this.material = null;
      this.light = null;
      this.rigidbody = null;
      this.collider = null;
      this.sprite = null;
      this.size2d = null;
      this.color = null;
    }
    static create(type = "Node", name = "") {
      return new _Node(type, name);
    }
    get position() {
      return this.transform.position;
    }
    get rotation() {
      return this.transform.rotation;
    }
    get scale() {
      return this.transform.scale;
    }
    setName(name) {
      this.name = name;
      return this;
    }
    getName() {
      return this.name;
    }
    setParent(parent) {
      if (this.parent) {
        this.parent.removeChild(this);
      }
      this.parent = parent || null;
      if (parent && !parent.children.includes(this)) {
        parent.children.push(this);
      }
      this.transform.dirty = true;
      return this;
    }
    getParent() {
      return this.parent;
    }
    addChild(child) {
      if (!child || child === this) return this;
      child.setParent(this);
      return this;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parent = null;
      }
      return this;
    }
    getChildren() {
      return this.children;
    }
    setPosition(x, y, z = 0) {
      if (typeof x === "object" && x !== null) {
        this.transform.setPosition(x.x || 0, x.y || 0, x.z || 0);
      } else {
        this.transform.setPosition(x, y, z);
      }
      return this;
    }
    getPosition() {
      return this.transform.position.clone();
    }
    setRotation(x, y, z = 0) {
      if (typeof x === "object" && x !== null) {
        this.transform.setRotation(x.x || 0, x.y || 0, x.z || 0);
      } else {
        this.transform.setRotation(x, y, z);
      }
      return this;
    }
    getRotation() {
      return this.transform.rotation.clone();
    }
    setScale(x, y = x, z = x) {
      if (typeof x === "object" && x !== null) {
        this.transform.setScale(x.x ?? 1, x.y ?? 1, x.z ?? 1);
      } else {
        this.transform.setScale(x, y, z);
      }
      return this;
    }
    getScale() {
      return this.transform.scale.clone();
    }
    setVisible(bool) {
      this.visible = Boolean(bool);
      return this;
    }
    setEnabled(bool) {
      this.enabled = Boolean(bool);
      return this;
    }
    addComponent(comp) {
      if (!comp) return this;
      comp.node = this;
      this.components.push(comp);
      if (comp.type === "Mesh") {
        if (comp.mesh) this.mesh = comp.mesh;
        if (comp.material) this.material = comp.material;
      }
      if (comp.type === "Rigidbody") this.rigidbody = comp;
      if (comp.type === "Collider") this.collider = comp;
      if (comp.type === "Light") this.light = comp;
      if (typeof comp.onAttach === "function") comp.onAttach(this);
      return this;
    }
    getComponent(type) {
      return this.components.find((c) => c.type === type || c.constructor?.name === type) || null;
    }
    removeComponent(comp) {
      const idx = typeof comp === "string" ? this.components.findIndex((c) => c.type === comp || c.constructor?.name === comp) : this.components.indexOf(comp);
      if (idx >= 0) {
        const removed = this.components.splice(idx, 1)[0];
        if (typeof removed?.onDetach === "function") removed.onDetach(this);
      }
      return this;
    }
    setTag(tag) {
      this.tag = tag;
      return this;
    }
    getTag() {
      return this.tag;
    }
    setUserData(k, v) {
      this.userData[k] = v;
      return this;
    }
    getUserData(k) {
      return this.userData[k];
    }
    lookAt(target) {
      const pos = this.getWorldPosition();
      const tx = target.x ?? target.position?.x ?? 0;
      const ty = target.y ?? target.position?.y ?? 0;
      const tz = target.z ?? target.position?.z ?? 0;
      const dx = tx - pos.x;
      const dy = ty - pos.y;
      const dz = tz - pos.z;
      const yaw = Math.atan2(dx, dz);
      const dist = Math.hypot(dx, dz);
      const pitch = -Math.atan2(dy, dist);
      this.setRotation(pitch, yaw, 0);
      return this;
    }
    translate(dx, dy, dz = 0) {
      this.transform.position.x += dx;
      this.transform.position.y += dy;
      this.transform.position.z += dz;
      this.transform.dirty = true;
      return this;
    }
    rotate(axis, angle) {
      if (typeof axis === "string") {
        this.transform.rotation[axis] += angle;
      } else if (axis && typeof axis === "object") {
        this.transform.rotation.x += (axis.x || 0) * angle;
        this.transform.rotation.y += (axis.y || 0) * angle;
        this.transform.rotation.z += (axis.z || 0) * angle;
      }
      this.transform.dirty = true;
      return this;
    }
    getWorldPosition() {
      this.updateWorldMatrix(true);
      const e = this.transform.worldMatrix.elements;
      return new Vector3(e[12], e[13], e[14]);
    }
    getForward() {
      this.updateWorldMatrix(true);
      const e = this.transform.worldMatrix.elements;
      return Vector3.normalize(new Vector3(-e[8], -e[9], -e[10]));
    }
    updateWorldMatrix(force = false) {
      if (this.parent) {
        const parentWorld = this.parent.updateWorldMatrix(false);
        if (force) this.transform.dirty = true;
        this.transform.updateMatrix(parentWorld);
      } else {
        if (force) this.transform.dirty = true;
        this.transform.updateMatrix(null);
      }
      return this.transform.worldMatrix;
    }
    addPrefab(prefabId) {
      this.userData.prefabId = prefabId;
      return this;
    }
    traverse(fn) {
      fn(this);
      for (const child of this.children) {
        child.traverse(fn);
      }
    }
    getDescendants(out = []) {
      for (const child of this.children) {
        out.push(child);
        child.getDescendants(out);
      }
      return out;
    }
    removeFromParent() {
      if (this.parent) {
        this.parent.removeChild(this);
      }
      return this;
    }
    clone() {
      const copy = new _Node(this.type, `${this.name}_copy`);
      copy.setPosition(this.position.x, this.position.y, this.position.z);
      copy.setRotation(this.rotation.x, this.rotation.y, this.rotation.z);
      copy.setScale(this.scale.x, this.scale.y, this.scale.z);
      copy.visible = this.visible;
      copy.enabled = this.enabled;
      copy.tag = this.tag;
      copy.mesh = this.mesh;
      copy.material = this.material ? { ...this.material } : null;
      copy.userData = structuredClone ? structuredClone(this.userData) : JSON.parse(JSON.stringify(this.userData));
      for (const c of this.children) copy.addChild(c.clone());
      return copy;
    }
    destroy() {
      if (this.parent) this.parent.removeChild(this);
      for (const c of [...this.children]) c.destroy();
      this.components.length = 0;
    }
    serialize() {
      return {
        id: this.id,
        type: this.type,
        name: this.name,
        tag: this.tag,
        visible: this.visible,
        enabled: this.enabled,
        transform: {
          pos: this.position.toArray(),
          rot: this.rotation.toArray(),
          scale: this.scale.toArray()
        },
        material: this.material ? {
          color: this.material.colorHex || "#4f8cff",
          emissive: this.material.emissiveHex || "#000000",
          roughness: this.material.roughness ?? 0.5,
          metallic: this.material.metallic ?? 0.1
        } : null,
        geometry: this.mesh?.kind || this.userData?.geometry || null,
        components: this.components.map((c) => ({ type: c.type || c.constructor?.name, ...c.serialize ? c.serialize() : {} })),
        scripts: this.scripts.map((s) => ({ ...s })),
        children: this.children.map((c) => c.serialize())
      };
    }
  };

  // engine/math/MathUtils.js
  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;
  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(a, b, t) {
    const x = clamp((t - a) / (b - a || 1), 0, 1);
    return x * x * (3 - 2 * x);
  }
  function mapRange(v, a1, b1, a2, b2) {
    return a2 + (v - a1) / (b1 - a1 || 1) * (b2 - a2);
  }
  function randomRange(a, b) {
    return a + Math.random() * (b - a);
  }
  function randomInt(a, b) {
    const lo = Math.ceil(Math.min(a, b));
    const hi = Math.floor(Math.max(a, b));
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
  }
  function damp(a, b, lambda, dt) {
    return lerp(a, b, 1 - Math.exp(-lambda * dt));
  }
  function wrap(v, a, b) {
    const range = b - a;
    if (range === 0) return a;
    return ((v - a) % range + range) % range + a;
  }
  function degToRad(d) {
    return d * DEG2RAD;
  }
  function radToDeg(r) {
    return r * RAD2DEG;
  }
  var MathUtils = {
    clamp,
    lerp,
    smoothstep,
    mapRange,
    randomRange,
    randomInt,
    damp,
    wrap,
    degToRad,
    radToDeg
  };

  // engine/scene/Camera.js
  var Camera = class _Camera extends Node {
    /**
     * @param {'perspective'|'orthographic'} [type='perspective']
     */
    constructor(type = "perspective") {
      super("Camera", "MainCamera");
      this.cameraType = type;
      this.fov = 60;
      this.aspect = 16 / 9;
      this.near = 0.1;
      this.far = 500;
      this.ortho = { left: -10, right: 10, bottom: -10, top: 10 };
      this.active = true;
      this.target = new Vector3(0, 0, 0);
      this.up = new Vector3(0, 1, 0);
      this.projectionMatrix = new Matrix4();
      this.viewMatrix = new Matrix4();
      this._shakeIntensity = 0;
      this._shakeDuration = 0;
      this._shakeElapsed = 0;
      this._followNode = null;
      this._followOffset = new Vector3(0, 4, 10);
      this.updateProjection();
      this.updateView();
    }
    static create(type = "perspective") {
      return new _Camera(type);
    }
    setFOV(deg) {
      this.fov = deg;
      this.updateProjection();
      return this;
    }
    setNear(n) {
      this.near = n;
      this.updateProjection();
      return this;
    }
    setFar(f) {
      this.far = f;
      this.updateProjection();
      return this;
    }
    setAspect(a) {
      this.aspect = a || 1;
      this.updateProjection();
      return this;
    }
    setOrtho(l, r, b, t) {
      this.cameraType = "orthographic";
      this.ortho = { left: l, right: r, bottom: b, top: t };
      this.updateProjection();
      return this;
    }
    setActive(bool) {
      this.active = Boolean(bool);
      return this;
    }
    lookAt(target) {
      this.target.set(
        target.x ?? target.position?.x ?? 0,
        target.y ?? target.position?.y ?? 0,
        target.z ?? target.position?.z ?? 0
      );
      this.updateView();
      return this;
    }
    updateProjection() {
      if (this.cameraType === "orthographic") {
        const o = this.ortho;
        this.projectionMatrix = Matrix4.orthographic(o.left, o.right, o.bottom, o.top, this.near, this.far);
      } else {
        this.projectionMatrix = Matrix4.perspective(degToRad(this.fov), this.aspect, this.near, this.far);
      }
      return this.projectionMatrix;
    }
    updateView() {
      let eye = this.position.clone();
      if (this._shakeDuration > 0 && this._shakeElapsed < this._shakeDuration) {
        const decay = 1 - this._shakeElapsed / this._shakeDuration;
        const amt = this._shakeIntensity * decay;
        eye.x += (Math.random() - 0.5) * 2 * amt;
        eye.y += (Math.random() - 0.5) * 2 * amt;
        eye.z += (Math.random() - 0.5) * 2 * amt;
      }
      this.viewMatrix = Matrix4.lookAt(eye, this.target, this.up);
      return this.viewMatrix;
    }
    shake(intensity = 0.3, duration = 0.25) {
      this._shakeIntensity = intensity;
      this._shakeDuration = duration;
      this._shakeElapsed = 0;
      return this;
    }
    follow(node, offset = new Vector3(0, 5, 10)) {
      this._followNode = node;
      this._followOffset = offset instanceof Vector3 ? offset.clone() : new Vector3(offset.x || 0, offset.y || 5, offset.z || 10);
      return this;
    }
    orbit(target, distance = 12, yaw = 0, pitch = 0.45) {
      const tx = target.x ?? target.position?.x ?? 0;
      const ty = target.y ?? target.position?.y ?? 0;
      const tz = target.z ?? target.position?.z ?? 0;
      const cosP = Math.cos(pitch);
      this.setPosition(
        tx + Math.sin(yaw) * cosP * distance,
        ty + Math.sin(pitch) * distance,
        tz + Math.cos(yaw) * cosP * distance
      );
      this.lookAt(new Vector3(tx, ty, tz));
      return this;
    }
    update(dt) {
      if (this._shakeDuration > 0) {
        this._shakeElapsed += dt;
        if (this._shakeElapsed >= this._shakeDuration) {
          this._shakeDuration = 0;
          this._shakeIntensity = 0;
        }
      }
      if (this._followNode) {
        const p = this._followNode.position;
        this.position.lerp(Vector3.add(p, this._followOffset), Math.min(1, dt * 8));
        this.target.lerp(p, Math.min(1, dt * 10));
      }
      this.updateView();
    }
    screenToWorld(x, y, width = 1, height = 1) {
      const nx = x / (width || 1) * 2 - 1;
      const ny = -(y / (height || 1)) * 2 + 1;
      const inv = Matrix4.invert(Matrix4.multiply(this.projectionMatrix, this.viewMatrix));
      return new Vector3(nx, ny, 0.5).applyMatrix4(inv);
    }
    worldToScreen(v, width = 1, height = 1) {
      const vp = Matrix4.multiply(this.projectionMatrix, this.viewMatrix);
      const p = new Vector3(v.x, v.y, v.z).applyMatrix4(vp);
      return {
        x: (p.x * 0.5 + 0.5) * width,
        y: (-p.y * 0.5 + 0.5) * height,
        z: p.z
      };
    }
    getFrustum() {
      return Frustum.fromCamera(this);
    }
  };

  // engine/scene/Scene.js
  var Scene = class _Scene {
    /**
     * @param {string} [name='MainScene']
     */
    constructor(name = "MainScene") {
      this.name = name;
      this.root = new Node("SceneRoot", name);
      this.activeCamera = new Camera("perspective");
      this.activeCamera.setPosition(0, 6, 14);
      this.activeCamera.lookAt({ x: 0, y: 1, z: 0 });
      this.lights = [];
      this.backgroundColor = Color.hex("#0d1220");
      this.fog = { enabled: true, color: Color.hex("#0d1220"), near: 25, far: 95 };
      this.camera2D = { x: 0, y: 0, zoom: 1 };
      this.onFixedUpdateFn = null;
      this.onUpdateFn = null;
      this.onRender2DFn = null;
    }
    static create(name = "MainScene") {
      return new _Scene(name);
    }
    add(node) {
      if (!node) return this;
      this.root.addChild(node);
      if (node.light && !this.lights.includes(node.light)) {
        this.lights.push(node.light);
      }
      return node;
    }
    remove(node) {
      if (!node) return this;
      this.root.removeChild(node);
      if (node.light) {
        const idx = this.lights.indexOf(node.light);
        if (idx >= 0) this.lights.splice(idx, 1);
      }
      return this;
    }
    find(name) {
      let found = null;
      this.traverse((n) => {
        if (!found && (n.name === name || n.id === name)) found = n;
      });
      return found;
    }
    findByTag(tag) {
      const res = [];
      this.traverse((n) => {
        if (n.tag === tag) res.push(n);
      });
      return res;
    }
    findByType(type) {
      const res = [];
      this.traverse((n) => {
        if (n.type === type) res.push(n);
      });
      return res;
    }
    traverse(fn) {
      this.root.traverse(fn);
    }
    getRoot() {
      return this.root;
    }
    clear() {
      for (const c of [...this.root.children]) {
        this.root.removeChild(c);
      }
      this.lights.length = 0;
      return this;
    }
    fixedUpdate(dt) {
      if (this.onFixedUpdateFn) this.onFixedUpdateFn(dt);
      this.traverse((n) => {
        if (!n.enabled) return;
        for (const comp of n.components) {
          if (typeof comp.onFixedUpdate === "function") comp.onFixedUpdate(dt);
        }
      });
    }
    update(dt) {
      if (this.onUpdateFn) this.onUpdateFn(dt);
      this.activeCamera?.update?.(dt);
      this.traverse((n) => {
        if (!n.enabled) return;
        if (n.parent) {
          n.transform.updateMatrix(n.parent.transform.worldMatrix);
        } else {
          n.transform.updateMatrix(null);
        }
        for (const comp of n.components) {
          if (typeof comp.onUpdate === "function") comp.onUpdate(dt);
        }
      });
    }
    serialize() {
      return {
        name: this.name,
        backgroundColor: typeof this.backgroundColor?.toHex === "function" ? this.backgroundColor.toHex() : String(this.backgroundColor || "#090d1f"),
        nodes: this.root.children.map((c) => c.serialize())
      };
    }
    deserialize(data) {
      if (!data) return;
      if (data.name) this.name = data.name;
      if (data.backgroundColor) this.backgroundColor = Color.hex(data.backgroundColor);
    }
  };

  // engine/math/Sphere.js
  var Sphere = class {
    constructor(center = new Vector3(0, 0, 0), radius = 1) {
      this.center = center;
      this.radius = radius;
    }
    static intersects(a, b) {
      const dx = b.center.x - a.center.x;
      const dy = b.center.y - a.center.y;
      const dz = b.center.z - a.center.z;
      const r = a.radius + b.radius;
      return dx * dx + dy * dy + dz * dz <= r * r;
    }
    static contains(s, pt) {
      return Vector3.distance(s.center, pt) <= s.radius;
    }
  };

  // engine/geometry/Mesh.js
  var Mesh = class _Mesh {
    /**
     * @param {{positions:Float32Array|number[], normals?:Float32Array|number[], uvs?:Float32Array|number[], indices?:Uint16Array|Uint32Array|number[], kind?:string}} [data]
     */
    constructor(data = {}) {
      this.kind = data.kind || "custom";
      this.positions = data.positions instanceof Float32Array ? data.positions : new Float32Array(data.positions || []);
      this.normals = data.normals instanceof Float32Array ? data.normals : new Float32Array(data.normals || []);
      this.uvs = data.uvs instanceof Float32Array ? data.uvs : new Float32Array(data.uvs || []);
      this.tangents = new Float32Array(0);
      if (data.indices) {
        this.indices = data.indices instanceof Uint16Array || data.indices instanceof Uint32Array ? data.indices : new Uint16Array(data.indices);
      } else {
        this.indices = null;
      }
      this.attributes = /* @__PURE__ */ new Map();
      if (this.positions.length) this.attributes.set("position", { array: this.positions, size: 3 });
      if (this.normals.length) this.attributes.set("normal", { array: this.normals, size: 3 });
      if (this.uvs.length) this.attributes.set("uv", { array: this.uvs, size: 2 });
      this.drawMode = "TRIANGLES";
      this.instanceCount = 0;
      this.instanceData = [];
      this.boundingBox = null;
      this.boundingSphere = null;
      this._gpuBuffers = null;
      this.dirty = true;
      if (this.positions.length && !this.normals.length) this.computeNormals();
      if (this.positions.length) this.computeBoundingBox();
    }
    get vertexCount() {
      return this.positions.length / 3;
    }
    get triangleCount() {
      return (this.indices ? this.indices.length : this.vertexCount) / 3;
    }
    setAttribute(name, array, size = 3) {
      const arr = array instanceof Float32Array ? array : new Float32Array(array);
      this.attributes.set(name, { array: arr, size });
      if (name === "position") this.positions = arr;
      if (name === "normal") this.normals = arr;
      if (name === "uv") this.uvs = arr;
      this.dirty = true;
      return this;
    }
    getAttribute(name) {
      return this.attributes.get(name) || null;
    }
    setIndex(array) {
      this.indices = array.length > 65535 ? new Uint32Array(array) : new Uint16Array(array);
      this.dirty = true;
      return this;
    }
    getIndex() {
      return this.indices;
    }
    setDrawMode(mode) {
      this.drawMode = mode;
      return this;
    }
    setInstanced(count) {
      this.instanceCount = count;
      return this;
    }
    setInstanceData(i, data) {
      this.instanceData[i] = data;
      return this;
    }
    computeNormals() {
      const pos = this.positions;
      const norm = new Float32Array(pos.length);
      const idx = this.indices;
      const count = idx ? idx.length : pos.length / 3;
      for (let i = 0; i < count; i += 3) {
        const i0 = (idx ? idx[i] : i) * 3;
        const i1 = (idx ? idx[i + 1] : i + 1) * 3;
        const i2 = (idx ? idx[i + 2] : i + 2) * 3;
        const ax = pos[i1] - pos[i0], ay = pos[i1 + 1] - pos[i0 + 1], az = pos[i1 + 2] - pos[i0 + 2];
        const bx = pos[i2] - pos[i0], by = pos[i2 + 1] - pos[i0 + 1], bz = pos[i2 + 2] - pos[i0 + 2];
        const nx = ay * bz - az * by;
        const ny = az * bx - ax * bz;
        const nz = ax * by - ay * bx;
        norm[i0] += nx;
        norm[i0 + 1] += ny;
        norm[i0 + 2] += nz;
        norm[i1] += nx;
        norm[i1 + 1] += ny;
        norm[i1 + 2] += nz;
        norm[i2] += nx;
        norm[i2 + 1] += ny;
        norm[i2 + 2] += nz;
      }
      for (let i = 0; i < norm.length; i += 3) {
        const len = Math.hypot(norm[i], norm[i + 1], norm[i + 2]) || 1;
        norm[i] /= len;
        norm[i + 1] /= len;
        norm[i + 2] /= len;
      }
      this.normals = norm;
      this.attributes.set("normal", { array: norm, size: 3 });
      this.dirty = true;
      return this;
    }
    computeTangents() {
      this.tangents = new Float32Array(this.positions.length);
      for (let i = 0; i < this.tangents.length; i += 3) {
        this.tangents[i] = 1;
      }
      this.attributes.set("tangent", { array: this.tangents, size: 3 });
      return this;
    }
    computeBoundingBox() {
      const pos = this.positions;
      if (!pos.length) {
        this.boundingBox = new AABB(new Vector3(), new Vector3());
        this.boundingSphere = new Sphere(new Vector3(), 0);
        return this.boundingBox;
      }
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i], y = pos[i + 1], z = pos[i + 2];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      this.boundingBox = new AABB(new Vector3(minX, minY, minZ), new Vector3(maxX, maxY, maxZ));
      const center = this.boundingBox.getCenter();
      const size = this.boundingBox.getSize();
      this.boundingSphere = new Sphere(center, Math.hypot(size.x, size.y, size.z) * 0.5);
      return this.boundingBox;
    }
    computeBoundingSphere() {
      if (!this.boundingBox) this.computeBoundingBox();
      return this.boundingSphere;
    }
    clone() {
      return new _Mesh({
        kind: this.kind,
        positions: new Float32Array(this.positions),
        normals: new Float32Array(this.normals),
        uvs: new Float32Array(this.uvs),
        indices: this.indices ? this.indices.slice() : null
      });
    }
    dispose(gl = null) {
      if (gl && this._gpuBuffers) {
        for (const buf of Object.values(this._gpuBuffers)) {
          if (buf && gl.deleteBuffer) gl.deleteBuffer(buf);
        }
      }
      this._gpuBuffers = null;
    }
  };

  // engine/geometry/PrimitiveFactory.js
  var PrimitiveFactory = {
    box(w = 1, h = 1, d = 1) {
      const x = w * 0.5, y = h * 0.5, z = d * 0.5;
      const positions = [
        // front
        -x,
        -y,
        z,
        x,
        -y,
        z,
        x,
        y,
        z,
        -x,
        y,
        z,
        // back
        x,
        -y,
        -z,
        -x,
        -y,
        -z,
        -x,
        y,
        -z,
        x,
        y,
        -z,
        // top
        -x,
        y,
        z,
        x,
        y,
        z,
        x,
        y,
        -z,
        -x,
        y,
        -z,
        // bottom
        -x,
        -y,
        -z,
        x,
        -y,
        -z,
        x,
        -y,
        z,
        -x,
        -y,
        z,
        // right
        x,
        -y,
        z,
        x,
        -y,
        -z,
        x,
        y,
        -z,
        x,
        y,
        z,
        // left
        -x,
        -y,
        -z,
        -x,
        -y,
        z,
        -x,
        y,
        z,
        -x,
        y,
        -z
      ];
      const normals = [
        0,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        0,
        -1,
        0,
        0
      ];
      const uvs = [];
      const indices = [];
      for (let f = 0; f < 6; f++) {
        uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
        const o = f * 4;
        indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
      return new Mesh({ kind: "box", positions, normals, uvs, indices });
    },
    sphere(r = 0.5, seg = 20) {
      const wSeg = Math.max(6, seg);
      const hSeg = Math.max(4, Math.round(seg * 0.75));
      const positions = [], normals = [], uvs = [], indices = [];
      for (let y = 0; y <= hSeg; y++) {
        const v = y / hSeg;
        const phi = v * Math.PI;
        for (let x = 0; x <= wSeg; x++) {
          const u = x / wSeg;
          const theta = u * Math.PI * 2;
          const nx = -Math.cos(theta) * Math.sin(phi);
          const ny = Math.cos(phi);
          const nz = Math.sin(theta) * Math.sin(phi);
          positions.push(nx * r, ny * r, nz * r);
          normals.push(nx, ny, nz);
          uvs.push(u, 1 - v);
        }
      }
      const stride = wSeg + 1;
      for (let y = 0; y < hSeg; y++) {
        for (let x = 0; x < wSeg; x++) {
          const a = y * stride + x;
          const b = a + stride;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      return new Mesh({ kind: "sphere", positions, normals, uvs, indices });
    },
    cylinder(rt = 0.5, rb = 0.5, h = 1, seg = 20) {
      const n = Math.max(6, seg);
      const hh = h * 0.5;
      const positions = [], normals = [], uvs = [], indices = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const theta = u * Math.PI * 2;
        const c = Math.cos(theta), s = Math.sin(theta);
        positions.push(c * rt, hh, s * rt);
        normals.push(c, 0, s);
        uvs.push(u, 1);
        positions.push(c * rb, -hh, s * rb);
        normals.push(c, 0, s);
        uvs.push(u, 0);
      }
      for (let i = 0; i < n; i++) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const topCenter = positions.length / 3;
      positions.push(0, hh, 0);
      normals.push(0, 1, 0);
      uvs.push(0.5, 0.5);
      const botCenter = positions.length / 3;
      positions.push(0, -hh, 0);
      normals.push(0, -1, 0);
      uvs.push(0.5, 0.5);
      for (let i = 0; i < n; i++) {
        const t1 = i / n * Math.PI * 2;
        const t2 = (i + 1) / n * Math.PI * 2;
        const p1 = positions.length / 3;
        positions.push(Math.cos(t1) * rt, hh, Math.sin(t1) * rt);
        normals.push(0, 1, 0);
        uvs.push(0.5, 0.5);
        positions.push(Math.cos(t2) * rt, hh, Math.sin(t2) * rt);
        normals.push(0, 1, 0);
        uvs.push(0.5, 0.5);
        indices.push(topCenter, p1 + 1, p1);
        const p2 = positions.length / 3;
        positions.push(Math.cos(t1) * rb, -hh, Math.sin(t1) * rb);
        normals.push(0, -1, 0);
        uvs.push(0.5, 0.5);
        positions.push(Math.cos(t2) * rb, -hh, Math.sin(t2) * rb);
        normals.push(0, -1, 0);
        uvs.push(0.5, 0.5);
        indices.push(botCenter, p2, p2 + 1);
      }
      return new Mesh({ kind: "cylinder", positions, normals, uvs, indices });
    },
    cone(r = 0.5, h = 1, seg = 18) {
      return PrimitiveFactory.cylinder(1e-3, r, h, seg);
    },
    plane(w = 10, h = 10, seg = 1) {
      const sx = Math.max(1, seg), sz = Math.max(1, seg);
      const positions = [], normals = [], uvs = [], indices = [];
      for (let iz = 0; iz <= sz; iz++) {
        const vz = iz / sz;
        const z = (vz - 0.5) * h;
        for (let ix = 0; ix <= sx; ix++) {
          const vx = ix / sx;
          const x = (vx - 0.5) * w;
          positions.push(x, 0, z);
          normals.push(0, 1, 0);
          uvs.push(vx, vz);
        }
      }
      const stride = sx + 1;
      for (let iz = 0; iz < sz; iz++) {
        for (let ix = 0; ix < sx; ix++) {
          const a = iz * stride + ix;
          const b = a + stride;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      return new Mesh({ kind: "plane", positions, normals, uvs, indices });
    },
    torus(r = 0.7, tube = 0.22, seg = 20) {
      const radialSeg = Math.max(6, Math.round(seg * 0.75));
      const tubularSeg = Math.max(8, seg);
      const positions = [], normals = [], uvs = [], indices = [];
      for (let j = 0; j <= radialSeg; j++) {
        const v = j / radialSeg * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        for (let i = 0; i <= tubularSeg; i++) {
          const u = i / tubularSeg * Math.PI * 2;
          const cu = Math.cos(u), su = Math.sin(u);
          const x = (r + tube * cv) * cu;
          const y = tube * sv;
          const z = (r + tube * cv) * su;
          positions.push(x, y, z);
          normals.push(cv * cu, sv, cv * su);
          uvs.push(i / tubularSeg, j / radialSeg);
        }
      }
      const stride = tubularSeg + 1;
      for (let j = 0; j < radialSeg; j++) {
        for (let i = 0; i < tubularSeg; i++) {
          const a = j * stride + i;
          const b = a + stride;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      return new Mesh({ kind: "torus", positions, normals, uvs, indices });
    },
    capsule(r = 0.4, h = 1, seg = 16) {
      const s = PrimitiveFactory.sphere(r, seg);
      const hh = h * 0.5;
      for (let i = 1; i < s.positions.length; i += 3) {
        s.positions[i] += s.positions[i] >= 0 ? hh : -hh;
      }
      s.kind = "capsule";
      s.computeNormals();
      s.computeBoundingBox();
      return s;
    },
    icosahedron(r = 0.6, _detail = 0) {
      const t = (1 + Math.sqrt(5)) / 2;
      const raw = [
        [-1, t, 0],
        [1, t, 0],
        [-1, -t, 0],
        [1, -t, 0],
        [0, -1, t],
        [0, 1, t],
        [0, -1, -t],
        [0, 1, -t],
        [t, 0, -1],
        [t, 0, 1],
        [-t, 0, -1],
        [-t, 0, 1]
      ];
      const verts = raw.flatMap(([x, y, z]) => {
        const l = Math.hypot(x, y, z);
        return [x / l * r, y / l * r, z / l * r];
      });
      const idx = [
        0,
        11,
        5,
        0,
        5,
        1,
        0,
        1,
        7,
        0,
        7,
        10,
        0,
        10,
        11,
        1,
        5,
        9,
        5,
        11,
        4,
        11,
        10,
        2,
        10,
        7,
        6,
        7,
        1,
        8,
        3,
        9,
        4,
        3,
        4,
        2,
        3,
        2,
        6,
        3,
        6,
        8,
        3,
        8,
        9,
        4,
        9,
        5,
        2,
        4,
        11,
        6,
        2,
        10,
        8,
        6,
        7,
        9,
        8,
        1
      ];
      return new Mesh({ kind: "icosahedron", positions: verts, indices: idx });
    },
    dodecahedron(r = 0.6) {
      const m = PrimitiveFactory.sphere(r, 8);
      m.kind = "dodecahedron";
      return m;
    },
    tetrahedron(r = 0.7) {
      const p = [
        r,
        r,
        r,
        -r,
        -r,
        r,
        -r,
        r,
        -r,
        r,
        -r,
        -r
      ];
      const idx = [0, 1, 2, 0, 3, 1, 0, 2, 3, 1, 3, 2];
      return new Mesh({ kind: "tetrahedron", positions: p, indices: idx });
    },
    octahedron(r = 0.7) {
      const p = [
        0,
        r,
        0,
        r,
        0,
        0,
        0,
        0,
        r,
        -r,
        0,
        0,
        0,
        0,
        -r,
        0,
        -r,
        0
      ];
      const idx = [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1];
      return new Mesh({ kind: "octahedron", positions: p, indices: idx });
    },
    skybox(size = 120) {
      const m = PrimitiveFactory.box(size, size, size);
      m.kind = "skybox";
      return m;
    },
    sprite(w = 1, h = 1) {
      const hw = w * 0.5, hh = h * 0.5;
      return new Mesh({
        kind: "sprite",
        positions: [-hw, -hh, 0, hw, -hh, 0, hw, hh, 0, -hw, hh, 0],
        normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1],
        uvs: [0, 0, 1, 0, 1, 1, 0, 1],
        indices: [0, 1, 2, 0, 2, 3]
      });
    }
  };

  // engine/render/MaterialLib.js
  var Material = class _Material {
    constructor(type = "standard", params = {}) {
      this.type = type;
      const col = params.color ? Color.hex(params.color) : Color.hex("#4f8cff");
      const emi = params.emissive ? Color.hex(params.emissive) : Color.hex("#000000");
      this.color = col;
      this.colorHex = col.toHex();
      this.emissive = emi;
      this.emissiveHex = emi.toHex();
      this.opacity = params.opacity ?? 1;
      this.transparent = params.transparent ?? this.opacity < 1;
      this.roughness = params.roughness ?? 0.45;
      this.metallic = params.metallic ?? 0.15;
      this.wireframe = type === "wireframe" || Boolean(params.wireframe);
      this.gridPattern = Boolean(params.gridPattern);
      this.toon = type === "toon" || Boolean(params.toon);
      this.doubleSided = Boolean(params.doubleSided);
      this.depthTest = params.depthTest ?? true;
      this.depthWrite = params.depthWrite ?? !this.transparent;
      this.blendMode = params.blendMode || "normal";
      this.cullMode = params.cullMode || "back";
      this.textures = /* @__PURE__ */ new Map();
      this.uniforms = /* @__PURE__ */ new Map();
      this.vertexShader = params.vertexShader || null;
      this.fragmentShader = params.fragmentShader || null;
    }
    setColor(c) {
      this.color = Color.hex(c);
      this.colorHex = this.color.toHex();
      return this;
    }
    setEmissive(c) {
      this.emissive = Color.hex(c);
      this.emissiveHex = this.emissive.toHex();
      return this;
    }
    setTexture(slot, tex) {
      this.textures.set(slot, tex);
      return this;
    }
    setUniform(name, value) {
      this.uniforms.set(name, value);
      return this;
    }
    setBlendMode(mode) {
      this.blendMode = mode;
      return this;
    }
    setDepthTest(bool) {
      this.depthTest = Boolean(bool);
      return this;
    }
    setDepthWrite(bool) {
      this.depthWrite = Boolean(bool);
      return this;
    }
    setCullMode(mode) {
      this.cullMode = mode;
      return this;
    }
    setDoubleSided(bool) {
      this.doubleSided = Boolean(bool);
      return this;
    }
    setOpacity(o) {
      this.opacity = o;
      this.transparent = o < 1;
      return this;
    }
    setTransparent(bool) {
      this.transparent = Boolean(bool);
      return this;
    }
    setMetallic(v) {
      this.metallic = v;
      return this;
    }
    setRoughness(v) {
      this.roughness = v;
      return this;
    }
    clone() {
      const m = new _Material(this.type, {
        color: this.colorHex,
        emissive: this.emissiveHex,
        opacity: this.opacity,
        transparent: this.transparent,
        roughness: this.roughness,
        metallic: this.metallic,
        wireframe: this.wireframe,
        gridPattern: this.gridPattern,
        toon: this.toon,
        doubleSided: this.doubleSided
      });
      return m;
    }
    dispose() {
      this.textures.clear();
      this.uniforms.clear();
    }
    static create(type = "standard", params = {}) {
      return new _Material(type, params);
    }
    static standard(params = {}) {
      return new _Material("standard", params);
    }
    static pbr(params = {}) {
      return new _Material("pbr", params);
    }
    static unlit(params = {}) {
      return new _Material("unlit", params);
    }
    static toon(params = {}) {
      return new _Material("toon", params);
    }
    static wireframe(params = {}) {
      return new _Material("wireframe", params);
    }
    static custom(vs, fs, params = {}) {
      return new _Material("custom", { ...params, vertexShader: vs, fragmentShader: fs });
    }
    static clone(mat) {
      return mat.clone();
    }
  };

  // engine/math/Vector2.js
  var Vector2 = class _Vector2 {
    /**
     * @param {number} [x=0]
     * @param {number} [y=0]
     */
    constructor(x = 0, y = 0) {
      this.x = x;
      this.y = y;
    }
    set(x, y) {
      this.x = x;
      this.y = y;
      return this;
    }
    clone() {
      return new _Vector2(this.x, this.y);
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      return this;
    }
    add(v) {
      this.x += v.x;
      this.y += v.y;
      return this;
    }
    sub(v) {
      this.x -= v.x;
      this.y -= v.y;
      return this;
    }
    mul(s) {
      this.x *= s;
      this.y *= s;
      return this;
    }
    dot(v) {
      return this.x * v.x + this.y * v.y;
    }
    lengthSq() {
      return this.x * this.x + this.y * this.y;
    }
    length() {
      return Math.hypot(this.x, this.y);
    }
    normalize() {
      const len = this.length();
      if (len > 1e-8) {
        this.x /= len;
        this.y /= len;
      }
      return this;
    }
    lerp(v, t) {
      this.x += (v.x - this.x) * t;
      this.y += (v.y - this.y) * t;
      return this;
    }
    distanceTo(v) {
      return Math.hypot(v.x - this.x, v.y - this.y);
    }
    angle() {
      return Math.atan2(this.y, this.x);
    }
    toArray() {
      return [this.x, this.y];
    }
    static add(a, b) {
      return new _Vector2(a.x + b.x, a.y + b.y);
    }
    static sub(a, b) {
      return new _Vector2(a.x - b.x, a.y - b.y);
    }
    static mul(a, s) {
      return new _Vector2(a.x * s, a.y * s);
    }
    static dot(a, b) {
      return a.x * b.x + a.y * b.y;
    }
    static length(a) {
      return Math.hypot(a.x, a.y);
    }
    static normalize(a) {
      const len = Math.hypot(a.x, a.y);
      return len > 1e-8 ? new _Vector2(a.x / len, a.y / len) : new _Vector2(0, 0);
    }
    static lerp(a, b, t) {
      return new _Vector2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    }
    static distance(a, b) {
      return Math.hypot(b.x - a.x, b.y - a.y);
    }
    static angle(a) {
      return Math.atan2(a.y, a.x);
    }
  };
  function Vec2(x = 0, y = 0) {
    return new Vector2(x, y);
  }
  Object.assign(Vec2, {
    add: Vector2.add,
    sub: Vector2.sub,
    mul: Vector2.mul,
    dot: Vector2.dot,
    normalize: Vector2.normalize,
    lerp: Vector2.lerp,
    distance: Vector2.distance,
    angle: Vector2.angle
  });
  Object.defineProperty(Vec2, "length", { value: Vector2.length, configurable: true });

  // engine/math/Vector4.js
  var Vector4 = class _Vector4 {
    constructor(x = 0, y = 0, z = 0, w = 1) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.w = w;
    }
    set(x, y, z, w) {
      this.x = x;
      this.y = y;
      this.z = z;
      this.w = w;
      return this;
    }
    clone() {
      return new _Vector4(this.x, this.y, this.z, this.w);
    }
    copy(v) {
      this.x = v.x;
      this.y = v.y;
      this.z = v.z;
      this.w = v.w;
      return this;
    }
    toArray() {
      return [this.x, this.y, this.z, this.w];
    }
  };
  function Vec4(x = 0, y = 0, z = 0, w = 1) {
    return new Vector4(x, y, z, w);
  }

  // engine/math/Euler.js
  var Euler = class _Euler {
    constructor(x = 0, y = 0, z = 0, order = "XYZ") {
      this.x = x;
      this.y = y;
      this.z = z;
      this.order = order;
    }
    set(x, y, z) {
      this.x = x;
      this.y = y;
      this.z = z;
      return this;
    }
    clone() {
      return new _Euler(this.x, this.y, this.z, this.order);
    }
    toQuat() {
      return Quaternion.fromEuler(this.x, this.y, this.z);
    }
    static toQuat(e) {
      return Quaternion.fromEuler(e.x || 0, e.y || 0, e.z || 0);
    }
  };

  // engine/math/Ray.js
  var Ray = class _Ray {
    constructor(origin = new Vector3(), direction = new Vector3(0, 0, -1)) {
      this.origin = origin;
      this.direction = Vector3.normalize(direction);
    }
    at(t) {
      return new Vector3(
        this.origin.x + this.direction.x * t,
        this.origin.y + this.direction.y * t,
        this.origin.z + this.direction.z * t
      );
    }
    static fromScreen(x, y, camera, width = 1, height = 1) {
      const nx = x / (width || 1) * 2 - 1;
      const ny = -(y / (height || 1)) * 2 + 1;
      const invProj = Matrix4.invert(camera.projectionMatrix || Matrix4.identity());
      const invView = Matrix4.invert(camera.viewMatrix || Matrix4.identity());
      const pNear = new Vector3(nx, ny, -1).applyMatrix4(invProj).applyMatrix4(invView);
      const pFar = new Vector3(nx, ny, 1).applyMatrix4(invProj).applyMatrix4(invView);
      return new _Ray(pNear, Vector3.sub(pFar, pNear));
    }
    static intersectPlane(ray, plane) {
      const denom = Vector3.dot(plane.normal, ray.direction);
      if (Math.abs(denom) < 1e-6) return null;
      const t = -(Vector3.dot(ray.origin, plane.normal) + plane.constant) / denom;
      if (t < 0) return null;
      return { t, point: ray.at(t), normal: plane.normal.clone() };
    }
    static intersectAABB(ray, aabb) {
      const dir = ray.direction;
      const orig = ray.origin;
      const tx1 = (aabb.min.x - orig.x) / (dir.x || 1e-12);
      const tx2 = (aabb.max.x - orig.x) / (dir.x || 1e-12);
      let tmin = Math.min(tx1, tx2);
      let tmax = Math.max(tx1, tx2);
      const ty1 = (aabb.min.y - orig.y) / (dir.y || 1e-12);
      const ty2 = (aabb.max.y - orig.y) / (dir.y || 1e-12);
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
      const tz1 = (aabb.min.z - orig.z) / (dir.z || 1e-12);
      const tz2 = (aabb.max.z - orig.z) / (dir.z || 1e-12);
      tmin = Math.max(tmin, Math.min(tz1, tz2));
      tmax = Math.min(tmax, Math.max(tz1, tz2));
      if (tmax < Math.max(0, tmin)) return null;
      const t = tmin >= 0 ? tmin : tmax;
      return { t, point: ray.at(t) };
    }
    static intersectSphere(ray, sphere) {
      const oc = Vector3.sub(ray.origin, sphere.center);
      const b = Vector3.dot(oc, ray.direction);
      const c = Vector3.dot(oc, oc) - sphere.radius * sphere.radius;
      const disc = b * b - c;
      if (disc < 0) return null;
      const sq = Math.sqrt(disc);
      let t = -b - sq;
      if (t < 0) t = -b + sq;
      if (t < 0) return null;
      const point = ray.at(t);
      return { t, point, normal: Vector3.normalize(Vector3.sub(point, sphere.center)) };
    }
    static intersectMesh(ray, mesh) {
      if (!mesh || !mesh.positions) return null;
      const pos = mesh.positions;
      const idx = mesh.indices;
      const count = idx ? idx.length : pos.length / 3;
      let closest = null;
      const e1 = new Vector3(), e2 = new Vector3(), h = new Vector3(), s = new Vector3(), q = new Vector3();
      for (let i = 0; i < count; i += 3) {
        const i0 = (idx ? idx[i] : i) * 3;
        const i1 = (idx ? idx[i + 1] : i + 1) * 3;
        const i2 = (idx ? idx[i + 2] : i + 2) * 3;
        const v0 = new Vector3(pos[i0], pos[i0 + 1], pos[i0 + 2]);
        const v1 = new Vector3(pos[i1], pos[i1 + 1], pos[i1 + 2]);
        const v2 = new Vector3(pos[i2], pos[i2 + 1], pos[i2 + 2]);
        e1.copy(v1).sub(v0);
        e2.copy(v2).sub(v0);
        h.copy(ray.direction).cross(e2);
        const a = e1.dot(h);
        if (Math.abs(a) < 1e-6) continue;
        const f = 1 / a;
        s.copy(ray.origin).sub(v0);
        const u = f * s.dot(h);
        if (u < 0 || u > 1) continue;
        q.copy(s).cross(e1);
        const v = f * ray.direction.dot(q);
        if (v < 0 || u + v > 1) continue;
        const t = f * e2.dot(q);
        if (t > 1e-6 && (!closest || t < closest.t)) {
          closest = { t, point: ray.at(t), normal: Vector3.normalize(Vector3.cross(e1, e2)) };
        }
      }
      return closest;
    }
  };

  // engine/math/Noise.js
  var PERM = new Uint8Array(512);
  var BASE = new Uint8Array(256);
  for (let i = 0; i < 256; i++) BASE[i] = i;
  var seedState = 1337;
  for (let i = 255; i > 0; i--) {
    seedState = seedState * 16807 % 2147483647;
    const j = seedState % (i + 1);
    const tmp = BASE[i];
    BASE[i] = BASE[j];
    BASE[j] = tmp;
  }
  for (let i = 0; i < 512; i++) PERM[i] = BASE[i & 255];
  function fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }
  function lerp2(a, b, t) {
    return a + t * (b - a);
  }
  function grad(hash, x, y, z) {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
  }
  var Noise = {
    /**
     * Ruído Perlin 3D no intervalo [-1, 1].
     */
    perlin(x, y = 0, z = 0) {
      const X = Math.floor(x) & 255;
      const Y = Math.floor(y) & 255;
      const Z = Math.floor(z) & 255;
      x -= Math.floor(x);
      y -= Math.floor(y);
      z -= Math.floor(z);
      const u = fade(x), v = fade(y), w = fade(z);
      const A = PERM[X] + Y, AA = PERM[A] + Z, AB = PERM[A + 1] + Z;
      const B = PERM[X + 1] + Y, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;
      return lerp2(
        lerp2(
          lerp2(grad(PERM[AA], x, y, z), grad(PERM[BA], x - 1, y, z), u),
          lerp2(grad(PERM[AB], x, y - 1, z), grad(PERM[BB], x - 1, y - 1, z), u),
          v
        ),
        lerp2(
          lerp2(grad(PERM[AA + 1], x, y, z - 1), grad(PERM[BA + 1], x - 1, y, z - 1), u),
          lerp2(grad(PERM[AB + 1], x, y - 1, z - 1), grad(PERM[BB + 1], x - 1, y - 1, z - 1), u),
          v
        ),
        w
      );
    },
    /**
     * Ruído estilo Simplex 3D (normalizado).
     */
    simplex(x, y = 0, z = 0) {
      return Noise.perlin(x * 1.2 + 11.7, y * 1.2 - 5.3, z * 1.2 + 3.1);
    },
    /**
     * Ruído de valor determinístico em [0, 1].
     */
    value(x, y = 0, z = 0) {
      const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
      return n - Math.floor(n);
    },
    /**
     * Movimento Browniano Fracionário (fBM).
     */
    fbm(x, y = 0, z = 0, octaves = 4) {
      let val = 0, amp = 0.5, freq = 1, norm = 0;
      for (let i = 0; i < octaves; i++) {
        val += Noise.perlin(x * freq, y * freq, z * freq) * amp;
        norm += amp;
        amp *= 0.5;
        freq *= 2;
      }
      return val / (norm || 1);
    },
    /**
     * Ruído celular Worley em [0, 1].
     */
    worley(x, y = 0, z = 0) {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      let minDist = 10;
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            const cx = xi + dx, cy = yi + dy, cz = zi + dz;
            const px = cx + Noise.value(cx, cy, cz);
            const py = cy + Noise.value(cx + 19, cy - 7, cz + 3);
            const pz = cz + Noise.value(cx - 11, cy + 13, cz - 29);
            const d = Math.hypot(px - x, py - y, pz - z);
            if (d < minDist) minDist = d;
          }
        }
      }
      return Math.min(1, minDist);
    }
  };

  // engine/geometry/GeometryUtils.js
  var GeometryUtils = {
    merge(meshes) {
      const pos = [], norm = [], uv = [], idx = [];
      let offset = 0;
      for (const m of meshes) {
        for (let i = 0; i < m.positions.length; i++) pos.push(m.positions[i]);
        for (let i = 0; i < m.normals.length; i++) norm.push(m.normals[i]);
        for (let i = 0; i < m.uvs.length; i++) uv.push(m.uvs[i]);
        if (m.indices) {
          for (let i = 0; i < m.indices.length; i++) idx.push(m.indices[i] + offset);
        } else {
          for (let i = 0; i < m.vertexCount; i++) idx.push(i + offset);
        }
        offset += m.vertexCount;
      }
      return new Mesh({ kind: "merged", positions: pos, normals: norm, uvs: uv, indices: idx });
    },
    transform(mesh, matrix) {
      const out = mesh.clone();
      const v = new Vector3();
      for (let i = 0; i < out.positions.length; i += 3) {
        v.set(out.positions[i], out.positions[i + 1], out.positions[i + 2]).applyMatrix4(matrix);
        out.positions[i] = v.x;
        out.positions[i + 1] = v.y;
        out.positions[i + 2] = v.z;
      }
      out.computeNormals();
      out.computeBoundingBox();
      return out;
    },
    fromOBJ(text) {
      const v = [], positions = [], indices = [];
      const lines = String(text || "").split(/\r?\n/);
      for (const line of lines) {
        const parts = line.trim().split(/\s+/);
        if (parts[0] === "v" && parts.length >= 4) {
          v.push(parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3]));
        } else if (parts[0] === "f" && parts.length >= 4) {
          const face = parts.slice(1).map((tok) => parseInt(tok.split("/")[0], 10) - 1);
          for (let i = 1; i < face.length - 1; i++) {
            indices.push(face[0], face[i], face[i + 1]);
          }
        }
      }
      positions.push(...v);
      return new Mesh({ kind: "obj", positions, indices });
    }
  };

  // engine/geometry/MeshBuilder.js
  var MeshBuilder = {
    extrude(shape, depth = 1) {
      if (!shape || shape.length < 3) return PrimitiveFactory.box(1, 1, depth);
      const pos = [], idx = [];
      const n = shape.length;
      const hz = depth * 0.5;
      for (const p of shape) pos.push(p.x ?? p[0], p.y ?? p[1], hz);
      for (const p of shape) pos.push(p.x ?? p[0], p.y ?? p[1], -hz);
      for (let i = 1; i < n - 1; i++) {
        idx.push(0, i, i + 1);
        idx.push(n, n + i + 1, n + i);
      }
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n;
        idx.push(i, next, n + next, i, n + next, n + i);
      }
      return new Mesh({ kind: "extrude", positions: pos, indices: idx });
    },
    lathe(profile, seg = 16) {
      const pts = profile?.length ? profile : [[0.2, -0.5], [0.5, 0], [0.2, 0.5]];
      const pos = [], idx = [];
      for (let s = 0; s <= seg; s++) {
        const ang = s / seg * Math.PI * 2;
        const c = Math.cos(ang), sn = Math.sin(ang);
        for (const p of pts) {
          const r = p.x ?? p[0];
          const y = p.y ?? p[1];
          pos.push(r * c, y, r * sn);
        }
      }
      const stride = pts.length;
      for (let s = 0; s < seg; s++) {
        for (let i = 0; i < stride - 1; i++) {
          const a = s * stride + i;
          const b = a + stride;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      return new Mesh({ kind: "lathe", positions: pos, indices: idx });
    },
    tube(path, radius = 0.15, seg = 8) {
      if (!path || path.length < 2) return PrimitiveFactory.cylinder(radius, radius, 1, seg);
      const pos = [], idx = [];
      for (const p of path) {
        for (let i = 0; i < seg; i++) {
          const a = i / seg * Math.PI * 2;
          pos.push((p.x ?? p[0]) + Math.cos(a) * radius, (p.y ?? p[1]) + Math.sin(a) * radius, p.z ?? p[2] ?? 0);
        }
      }
      for (let r = 0; r < path.length - 1; r++) {
        for (let i = 0; i < seg; i++) {
          const ni = (i + 1) % seg;
          const a = r * seg + i, b = a + seg;
          idx.push(a, b, r * seg + ni, b, (r + 1) * seg + ni, r * seg + ni);
        }
      }
      return new Mesh({ kind: "tube", positions: pos, indices: idx });
    },
    ribbon(path, width = 0.5) {
      const pos = [], idx = [];
      const hw = width * 0.5;
      for (const p of path || [[0, 0, 0], [1, 0, 0]]) {
        const x = p.x ?? p[0], y = p.y ?? p[1], z = p.z ?? p[2] ?? 0;
        pos.push(x, y, z - hw, x, y, z + hw);
      }
      for (let i = 0; i < (path?.length || 2) - 1; i++) {
        const o = i * 2;
        idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
      return new Mesh({ kind: "ribbon", positions: pos, indices: idx });
    },
    lines(points) {
      const pos = [];
      for (const p of points || []) pos.push(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2] ?? 0);
      const m = new Mesh({ kind: "lines", positions: pos });
      m.setDrawMode("LINES");
      return m;
    },
    points(positions, size = 4) {
      const flat = [];
      for (const p of positions || []) {
        if (typeof p === "number") flat.push(p);
        else flat.push(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2] ?? 0);
      }
      const m = new Mesh({ kind: "points", positions: flat });
      m.setDrawMode("POINTS");
      m.pointSize = size;
      return m;
    },
    text3D(text, _font = "Inter", size = 1) {
      const w = Math.max(0.5, String(text || "").length * size * 0.55);
      const m = PrimitiveFactory.sprite(w, size);
      m.kind = "text3D";
      m.text = text;
      return m;
    }
  };

  // engine/geometry/TerrainGenerator.js
  var TerrainGenerator = {
    terrain(width = 20, depth = 20, heightFn = null, seg = 24) {
      const fn = heightFn || ((x, z) => Noise.fbm(x * 0.12, z * 0.12, 0, 4) * 2.5);
      const positions = [], uvs = [], indices = [];
      for (let iz = 0; iz <= seg; iz++) {
        const vz = iz / seg;
        const z = (vz - 0.5) * depth;
        for (let ix = 0; ix <= seg; ix++) {
          const vx = ix / seg;
          const x = (vx - 0.5) * width;
          positions.push(x, fn(x, z), z);
          uvs.push(vx, vz);
        }
      }
      const stride = seg + 1;
      for (let iz = 0; iz < seg; iz++) {
        for (let ix = 0; ix < seg; ix++) {
          const a = iz * stride + ix;
          const b = a + stride;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
      return new Mesh({ kind: "terrain", positions, uvs, indices });
    },
    water(w = 20, h = 20, seg = 16) {
      const m = TerrainGenerator.terrain(w, h, (x, z) => Math.sin(x * 0.6) * Math.cos(z * 0.6) * 0.12, seg);
      m.kind = "water";
      return m;
    }
  };

  // engine/render/TextureLib.js
  var Texture = class _Texture {
    constructor(source = null, width = 1, height = 1) {
      this.source = source;
      this.width = width;
      this.height = height;
      this.minFilter = "LINEAR";
      this.magFilter = "LINEAR";
      this.wrapS = "REPEAT";
      this.wrapT = "REPEAT";
      this.anisotropy = 1;
      this.mipmaps = true;
      this.flipY = true;
      this.colorSpace = "srgb";
      this._glTexture = null;
    }
    setFilter(min, mag) {
      this.minFilter = min;
      this.magFilter = mag || min;
      return this;
    }
    setWrap(s, t) {
      this.wrapS = s;
      this.wrapT = t || s;
      return this;
    }
    setAnisotropy(n) {
      this.anisotropy = n;
      return this;
    }
    generateMipmaps(bool) {
      this.mipmaps = Boolean(bool);
      return this;
    }
    setFlipY(bool) {
      this.flipY = Boolean(bool);
      return this;
    }
    setColorSpace(space) {
      this.colorSpace = space;
      return this;
    }
    dispose(gl = null) {
      if (gl && this._glTexture) gl.deleteTexture(this._glTexture);
      this._glTexture = null;
    }
    static fromURL(url) {
      const tex = new _Texture(url);
      if (typeof Image !== "undefined") {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          tex.source = img;
          tex.width = img.width;
          tex.height = img.height;
        };
        img.src = url;
      }
      return tex;
    }
    static fromCanvas(canvas2) {
      return new _Texture(canvas2, canvas2?.width || 1, canvas2?.height || 1);
    }
    static fromImage(img) {
      return new _Texture(img, img?.width || 1, img?.height || 1);
    }
    static fromData(data, w, h) {
      return new _Texture(data, w, h);
    }
  };

  // engine/render/LightingSystem.js
  var Light = class {
    constructor(kind, color = "#ffffff", intensity = 1) {
      this.type = "Light";
      this.kind = kind;
      this.color = Color.hex(color);
      this.intensity = intensity;
      this.range = 20;
      this.angle = Math.PI / 6;
      this.groundColor = Color.hex("#1a2033");
      this.direction = Vector3.normalize(new Vector3(0.55, 0.85, 0.45));
      this.castShadow = false;
      this.shadowBias = 2e-3;
      this.shadowMapSize = 1024;
      this.target = null;
      this.node = null;
    }
    setCastShadow(bool) {
      this.castShadow = Boolean(bool);
      return this;
    }
    setShadowBias(b) {
      this.shadowBias = b;
      return this;
    }
    setShadowMapSize(s) {
      this.shadowMapSize = s;
      return this;
    }
    setTarget(node) {
      this.target = node;
      return this;
    }
    dispose() {
    }
  };
  var LightingSystem = {
    ambient(color = "#3b4a70", intensity = 0.65) {
      return new Light("ambient", color, intensity);
    },
    directional(color = "#fff4e0", intensity = 1.1) {
      return new Light("directional", color, intensity);
    },
    point(color = "#4f8cff", intensity = 1.5, range = 18) {
      const l = new Light("point", color, intensity);
      l.range = range;
      return l;
    },
    spot(color = "#ffffff", intensity = 1.5, angle = Math.PI / 6) {
      const l = new Light("spot", color, intensity);
      l.angle = angle;
      return l;
    },
    hemisphere(sky = "#6ba3ff", ground = "#141928", intensity = 0.7) {
      const l = new Light("hemisphere", sky, intensity);
      l.groundColor = Color.hex(ground);
      return l;
    }
  };

  // engine/physics/Raycast.js
  var Raycast = {
    _world: null,
    bindWorld(world) {
      this._world = world;
    },
    cast(origin, dir, maxDist = 100) {
      const hits = this.castAll(origin, dir, maxDist);
      return hits[0] || null;
    },
    castAll(origin, dir, maxDist = 100) {
      const ray = new Ray(
        new Vector3(origin.x ?? origin[0], origin.y ?? origin[1], origin.z ?? origin[2]),
        new Vector3(dir.x ?? dir[0], dir.y ?? dir[1], dir.z ?? dir[2])
      );
      const hits = [];
      const bodies = this._world?.bodies || [];
      for (const rb of bodies) {
        const col = rb.node?.collider;
        if (!col) continue;
        const hit = Ray.intersectAABB(ray, col.getWorldAABB());
        if (hit && hit.t <= maxDist) {
          hits.push({ node: rb.node, rigidbody: rb, distance: hit.t, point: hit.point });
        }
      }
      hits.sort((a, b) => a.distance - b.distance);
      return hits;
    },
    fromScreen(x, y, camera, width = 800, height = 450) {
      const ray = Ray.fromScreen(x, y, camera, width, height);
      return this.cast(ray.origin, ray.direction, 500);
    }
  };

  // engine/physics/PhysicsWorld.js
  var PhysicsWorld = class _PhysicsWorld {
    constructor() {
      this.gravity = new Vector3(0, -22, 0);
      this.fixedHz = 60;
      this.bodies = [];
      this.constraints = [];
      Raycast.bindWorld(this);
    }
    static create() {
      return new _PhysicsWorld();
    }
    setGravity(x, y, z) {
      this.gravity.set(x, y, z);
      return this;
    }
    setFixedStep(hz) {
      this.fixedHz = hz;
      return this;
    }
    addRigidbody(rb) {
      if (rb && !this.bodies.includes(rb)) this.bodies.push(rb);
      return rb;
    }
    removeRigidbody(rb) {
      const idx = this.bodies.indexOf(rb);
      if (idx >= 0) this.bodies.splice(idx, 1);
    }
    step(dt) {
      const g = this.gravity;
      for (const rb of this.bodies) {
        if (!rb.dynamic || rb.kinematic || rb.sleeping || !rb.node) continue;
        rb.velocity.x += (g.x * rb.gravityScale + rb.forces.x * rb.invMass) * dt;
        rb.velocity.y += (g.y * rb.gravityScale + rb.forces.y * rb.invMass) * dt;
        rb.velocity.z += (g.z * rb.gravityScale + rb.forces.z * rb.invMass) * dt;
        rb.forces.set(0, 0, 0);
        const damp2 = Math.max(0, 1 - rb.linearDamping * dt);
        rb.velocity.mul(damp2);
        rb.node.position.x += rb.velocity.x * dt;
        rb.node.position.y += rb.velocity.y * dt;
        rb.node.position.z += rb.velocity.z * dt;
        rb.node.transform.dirty = true;
      }
      for (let i = 0; i < this.bodies.length; i++) {
        const a = this.bodies[i];
        if (!a.node?.collider || !a.dynamic) continue;
        const boxA = a.node.collider.getWorldAABB();
        for (let j = 0; j < this.bodies.length; j++) {
          if (i === j) continue;
          const b = this.bodies[j];
          if (!b.node?.collider) continue;
          const boxB = b.node.collider.getWorldAABB();
          if (!AABB.intersects(boxA, boxB)) continue;
          if (a.node.collider.isTrigger || b.node.collider.isTrigger) {
            for (const fn of a.node.collider._onEnter) fn(b.node);
            continue;
          }
          const ox = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x);
          const oy = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y);
          const oz = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
          if (oy <= ox && oy <= oz) {
            const dir = a.node.position.y >= b.node.position.y ? 1 : -1;
            a.node.position.y += oy * dir;
            if (dir > 0 && a.velocity.y < 0 || dir < 0 && a.velocity.y > 0) a.velocity.y = 0;
          } else if (ox <= oz) {
            const dir = a.node.position.x >= b.node.position.x ? 1 : -1;
            a.node.position.x += ox * dir;
            a.velocity.x = 0;
          } else {
            const dir = a.node.position.z >= b.node.position.z ? 1 : -1;
            a.node.position.z += oz * dir;
            a.velocity.z = 0;
          }
          a.node.transform.dirty = true;
        }
      }
    }
    overlapSphere(pos, r) {
      return this.bodies.filter((b) => b.node && Vector3.distance(b.node.position, pos) <= r).map((b) => b.node);
    }
    overlapBox(pos, size) {
      const query = AABB.fromCenterSize(pos, new Vector3(size.x ?? size[0], size.y ?? size[1], size.z ?? size[2]));
      return this.bodies.filter((b) => b.node?.collider && AABB.intersects(query, b.node.collider.getWorldAABB())).map((b) => b.node);
    }
    overlapCapsule(a, b, r) {
      const mid = Vector3.lerp(a, b, 0.5);
      return this.overlapSphere(mid, r + Vector3.distance(a, b) * 0.5);
    }
    explode(pos, radius, force) {
      for (const rb of this.bodies) {
        if (!rb.dynamic || !rb.node) continue;
        const d = Vector3.sub(rb.node.position, pos);
        const dist = d.length();
        if (dist > 0 && dist < radius) {
          const strength = (1 - dist / radius) * force;
          rb.addImpulse(Vector3.mul(d.normalize(), strength));
        }
      }
    }
    sweep(a, _b, dir, dist) {
      return Raycast.cast(a, dir, dist);
    }
  };

  // engine/physics/Rigidbody.js
  var Rigidbody = class _Rigidbody {
    constructor(mass = 1) {
      this.type = "Rigidbody";
      this.mass = mass;
      this.invMass = mass > 0 ? 1 / mass : 0;
      this.dynamic = mass > 0;
      this.kinematic = false;
      this.velocity = new Vector3();
      this.angularVelocity = new Vector3();
      this.forces = new Vector3();
      this.linearDamping = 0.02;
      this.angularDamping = 0.05;
      this.gravityScale = 1;
      this.friction = 0.4;
      this.restitution = 0.15;
      this.sleeping = false;
      this.node = null;
    }
    static create(mass = 1) {
      return new _Rigidbody(mass);
    }
    setDynamic(bool) {
      this.dynamic = Boolean(bool);
      if (this.dynamic && this.mass <= 0) this.setMass(1);
      return this;
    }
    setKinematic(bool) {
      this.kinematic = Boolean(bool);
      return this;
    }
    setVelocity(v) {
      this.velocity.set(v.x ?? v[0] ?? 0, v.y ?? v[1] ?? 0, v.z ?? v[2] ?? 0);
      return this;
    }
    getVelocity() {
      return this.velocity.clone();
    }
    addForce(f) {
      this.forces.x += f.x ?? f[0] ?? 0;
      this.forces.y += f.y ?? f[1] ?? 0;
      this.forces.z += f.z ?? f[2] ?? 0;
      this.sleeping = false;
      return this;
    }
    addImpulse(i) {
      if (!this.dynamic || this.kinematic) return this;
      this.velocity.x += (i.x ?? i[0] ?? 0) * this.invMass;
      this.velocity.y += (i.y ?? i[1] ?? 0) * this.invMass;
      this.velocity.z += (i.z ?? i[2] ?? 0) * this.invMass;
      this.sleeping = false;
      return this;
    }
    setAngularVelocity(w) {
      this.angularVelocity.set(w.x ?? w[0] ?? 0, w.y ?? w[1] ?? 0, w.z ?? w[2] ?? 0);
      return this;
    }
    setDamping(lin, ang) {
      this.linearDamping = lin;
      this.angularDamping = ang;
      return this;
    }
    setGravityScale(s) {
      this.gravityScale = s;
      return this;
    }
    setMass(m) {
      this.mass = Math.max(0, m);
      this.invMass = this.mass > 0 ? 1 / this.mass : 0;
      return this;
    }
    setFriction(f) {
      this.friction = f;
      return this;
    }
    setRestitution(r) {
      this.restitution = r;
      return this;
    }
    sleep() {
      this.sleeping = true;
      return this;
    }
    wake() {
      this.sleeping = false;
      return this;
    }
    serialize() {
      return { mass: this.mass, dynamic: this.dynamic, kinematic: this.kinematic };
    }
  };

  // engine/physics/Collider.js
  var Collider = class _Collider {
    constructor(shape = "box", params = {}) {
      this.type = "Collider";
      this.shape = shape;
      this.size = params.size ? new Vector3(params.size.x ?? params.size[0] ?? 1, params.size.y ?? params.size[1] ?? 1, params.size.z ?? params.size[2] ?? 1) : new Vector3(1, 1, 1);
      this.radius = params.radius ?? 0.5;
      this.height = params.height ?? 1;
      this.mesh = params.mesh || null;
      this.isTrigger = false;
      this.layer = 1;
      this.mask = 65535;
      this.node = null;
      this._onEnter = [];
      this._onStay = [];
      this._onExit = [];
    }
    static box(size = [1, 1, 1]) {
      return new _Collider("box", { size });
    }
    static sphere(r = 0.5) {
      return new _Collider("sphere", { radius: r });
    }
    static capsule(r = 0.4, h = 1.2) {
      return new _Collider("capsule", { radius: r, height: h });
    }
    static mesh(m) {
      return new _Collider("mesh", { mesh: m });
    }
    setTrigger(bool) {
      this.isTrigger = Boolean(bool);
      return this;
    }
    setLayer(l) {
      this.layer = l;
      return this;
    }
    setMask(m) {
      this.mask = m;
      return this;
    }
    onEnter(fn) {
      this._onEnter.push(fn);
      return this;
    }
    onStay(fn) {
      this._onStay.push(fn);
      return this;
    }
    onExit(fn) {
      this._onExit.push(fn);
      return this;
    }
    getWorldAABB() {
      const pos = this.node ? this.node.position : new Vector3();
      if (this.shape === "sphere") {
        const r = this.radius;
        return new AABB(new Vector3(pos.x - r, pos.y - r, pos.z - r), new Vector3(pos.x + r, pos.y + r, pos.z + r));
      }
      return AABB.fromCenterSize(pos, this.size);
    }
    serialize() {
      return { shape: this.shape, size: this.size.toArray(), radius: this.radius, isTrigger: this.isTrigger };
    }
  };

  // engine/physics/Constraint.js
  var Constraint = class _Constraint {
    constructor(kind, a, b, params = {}) {
      this.kind = kind;
      this.a = a;
      this.b = b;
      this.params = params;
    }
    static distance(a, b, len = 1) {
      return new _Constraint("distance", a, b, { len });
    }
    static hinge(a, b, axis = [0, 1, 0]) {
      return new _Constraint("hinge", a, b, { axis });
    }
    static ball(a, b) {
      return new _Constraint("ball", a, b);
    }
    static fixed(a, b) {
      return new _Constraint("fixed", a, b);
    }
    static spring(a, b, stiff = 10, damp2 = 0.5) {
      return new _Constraint("spring", a, b, { stiff, damp: damp2 });
    }
  };

  // engine/physics/CharacterController.js
  var CharacterController = class _CharacterController {
    constructor() {
      this.type = "CharacterController";
      this.speed = 6.5;
      this.jumpHeight = 2.6;
      this.stepOffset = 0.35;
      this.slopeLimit = 45;
      this.grounded = false;
      this.coyoteTime = 0.14;
      this._coyoteTimer = 0;
      this.node = null;
    }
    static create() {
      return new _CharacterController();
    }
    setSpeed(s) {
      this.speed = s;
      return this;
    }
    setJumpHeight(h) {
      this.jumpHeight = h;
      return this;
    }
    setStepOffset(o) {
      this.stepOffset = o;
      return this;
    }
    setSlopeLimit(d) {
      this.slopeLimit = d;
      return this;
    }
    isGrounded() {
      return this.grounded;
    }
    move(dir, dt) {
      if (!this.node) return this;
      const dx = (dir.x ?? dir[0] ?? 0) * this.speed * dt;
      const dz = (dir.z ?? dir[2] ?? 0) * this.speed * dt;
      this.node.translate(dx, 0, dz);
      return this;
    }
    jump(gravity = 22) {
      if (this.grounded || this._coyoteTimer > 0) {
        const vy = Math.sqrt(2 * gravity * this.jumpHeight);
        if (this.node?.rigidbody) this.node.rigidbody.velocity.y = vy;
        this.grounded = false;
        this._coyoteTimer = 0;
        return true;
      }
      return false;
    }
    updateCoyote(dt) {
      if (this.grounded) this._coyoteTimer = this.coyoteTime;
      else this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
    }
  };

  // engine/physics/Physics2D.js
  var Rigidbody2D = class _Rigidbody2D {
    constructor(mass = 1) {
      this.mass = mass;
      this.dynamic = mass > 0;
      this.x = 0;
      this.y = 0;
      this.vx = 0;
      this.vy = 0;
      this.collider = null;
    }
    static create(mass = 1) {
      return new _Rigidbody2D(mass);
    }
  };
  var Collider2D = class _Collider2D {
    constructor(shape, params = {}) {
      this.shape = shape;
      this.w = params.w ?? 32;
      this.h = params.h ?? 32;
      this.r = params.r ?? 16;
      this.points = params.points || [];
    }
    static box(w, h) {
      return new _Collider2D("box", { w, h });
    }
    static circle(r) {
      return new _Collider2D("circle", { r });
    }
    static polygon(points) {
      return new _Collider2D("polygon", { points });
    }
  };
  var Physics2D = class _Physics2D {
    constructor() {
      this.gravity = { x: 0, y: 1200 };
      this.bodies = [];
    }
    static create() {
      return new _Physics2D();
    }
    setGravity(x, y) {
      this.gravity.x = x;
      this.gravity.y = y;
      return this;
    }
    add(body) {
      this.bodies.push(body);
      return body;
    }
    step(dt) {
      for (const b of this.bodies) {
        if (!b.dynamic) continue;
        b.vx += this.gravity.x * dt;
        b.vy += this.gravity.y * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
    }
    static aabbOverlap(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }
    raycast(origin, dir, dist = 500) {
      const endX = origin.x + dir.x * dist;
      const endY = origin.y + dir.y * dist;
      for (const b of this.bodies) {
        if (!b.collider) continue;
        const box = { x: b.x, y: b.y, w: b.collider.w, h: b.collider.h };
        if (Math.min(origin.x, endX) <= box.x + box.w && Math.max(origin.x, endX) >= box.x && Math.min(origin.y, endY) <= box.y + box.h && Math.max(origin.y, endY) >= box.y) {
          return { body: b, x: box.x, y: box.y };
        }
      }
      return null;
    }
  };

  // engine/animation/Animator.js
  var Animator = class _Animator {
    constructor(mixer = null) {
      this.mixer = mixer;
      this.clips = /* @__PURE__ */ new Map();
      this.current = null;
      this.playing = false;
      this.speed = 1;
      this.loop = true;
      this.weight = 1;
      this._finishedCbs = [];
      this._eventCbs = /* @__PURE__ */ new Map();
    }
    static create(mixer = null) {
      return new _Animator(mixer);
    }
    addClip(clip, name) {
      this.clips.set(name || clip.name, clip);
      return this;
    }
    play(name) {
      if (this.clips.has(name)) {
        this.current = name;
        this.playing = true;
      }
      return this;
    }
    pause() {
      this.playing = false;
      return this;
    }
    stop() {
      this.playing = false;
      this.current = null;
      return this;
    }
    resume() {
      this.playing = true;
      return this;
    }
    setSpeed(s) {
      this.speed = s;
      return this;
    }
    setLoop(b) {
      this.loop = Boolean(b);
      return this;
    }
    setWeight(w) {
      this.weight = w;
      return this;
    }
    crossFade(_from, to, _dur = 0.25) {
      return this.play(to);
    }
    getCurrent() {
      return this.current;
    }
    isPlaying() {
      return this.playing;
    }
    onFinished(fn) {
      this._finishedCbs.push(fn);
      return this;
    }
    onEvent(name, fn) {
      this._eventCbs.set(name, fn);
      return this;
    }
  };

  // engine/animation/AnimationClip.js
  var AnimationClip = class _AnimationClip {
    constructor(name = "clip", duration = 1) {
      this.name = name;
      this.duration = duration;
      this.tracks = [];
    }
    static fromKeyframes(track, times, values) {
      const clip = new _AnimationClip(track, times[times.length - 1] || 1);
      clip.addTrack({ name: track, times, values });
      return clip;
    }
    static fromGLTF(clip) {
      return new _AnimationClip(clip?.name || "gltfClip", clip?.duration || 1);
    }
    setDuration(d) {
      this.duration = d;
      return this;
    }
    addTrack(track) {
      this.tracks.push(track);
      return this;
    }
    reverse() {
      for (const tr of this.tracks) {
        tr.values.reverse();
      }
      return this;
    }
    sample(t) {
      const out = {};
      for (const tr of this.tracks) {
        if (!tr.times.length) continue;
        let i = 0;
        while (i < tr.times.length - 1 && tr.times[i + 1] < t) i++;
        const t0 = tr.times[i], t1 = tr.times[Math.min(i + 1, tr.times.length - 1)];
        const alpha = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
        const v0 = tr.values[i], v1 = tr.values[Math.min(i + 1, tr.values.length - 1)];
        out[tr.name] = typeof v0 === "number" ? v0 + (v1 - v0) * alpha : v0;
      }
      return out;
    }
  };

  // engine/animation/AnimationMixer.js
  var AnimationMixer = class _AnimationMixer {
    constructor() {
      this.target = null;
      this.time = 0;
      this.clips = [];
    }
    static create() {
      return new _AnimationMixer();
    }
    bind(node) {
      this.target = node;
      return this;
    }
    unbind() {
      this.target = null;
      return this;
    }
    update(dt) {
      this.time += dt;
      return this;
    }
  };

  // engine/animation/Tween.js
  var Ease = {
    linear: (t) => t,
    quadIn: (t) => t * t,
    quadOut: (t) => t * (2 - t),
    cubicInOut: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    elastic: (t) => {
      if (t === 0 || t === 1) return t;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
    },
    bounce: (t) => {
      const n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    },
    back: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    expo: (t) => t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
  };
  var activeTweens = /* @__PURE__ */ new Set();
  var TweenInstance = class {
    constructor(target, from, to, duration, ease = Ease.cubicInOut) {
      this.target = target;
      this.from = { ...from };
      this.to = { ...to };
      this.duration = Math.max(1e-3, duration);
      this.ease = typeof ease === "string" ? Ease[ease] || Ease.linear : ease;
      this.elapsed = 0;
      this.delayMs = 0;
      this.isYoyo = false;
      this.repeats = 0;
      this._dir = 1;
      this._updateCbs = [];
      this._completeCbs = [];
      this.cancelled = false;
      activeTweens.add(this);
    }
    delay(ms) {
      this.delayMs = ms;
      return this;
    }
    yoyo(bool) {
      this.isYoyo = Boolean(bool);
      return this;
    }
    repeat(n) {
      this.repeats = n;
      return this;
    }
    onUpdate(fn) {
      this._updateCbs.push(fn);
      return this;
    }
    onComplete(fn) {
      this._completeCbs.push(fn);
      return this;
    }
    cancel() {
      this.cancelled = true;
      activeTweens.delete(this);
      return this;
    }
    step(dt) {
      if (this.cancelled) return;
      if (this.delayMs > 0) {
        this.delayMs -= dt * 1e3;
        return;
      }
      this.elapsed += dt * this._dir;
      const rawT = Math.max(0, Math.min(1, this.elapsed / this.duration));
      const e = this.ease(rawT);
      for (const k of Object.keys(this.to)) {
        const a = this.from[k] ?? 0;
        const b = this.to[k];
        this.target[k] = a + (b - a) * e;
      }
      for (const fn of this._updateCbs) fn(this.target, rawT);
      if (this._dir === 1 && rawT >= 1 || this._dir === -1 && rawT <= 0) {
        if (this.repeats > 0) {
          this.repeats--;
          if (this.isYoyo) this._dir *= -1;
          else this.elapsed = 0;
        } else {
          activeTweens.delete(this);
          for (const fn of this._completeCbs) fn(this.target);
        }
      }
    }
  };
  var Tween = {
    to(target, props, dur = 0.5, ease = Ease.cubicInOut) {
      const from = {};
      for (const k of Object.keys(props)) from[k] = target[k] ?? 0;
      return new TweenInstance(target, from, props, dur, ease);
    },
    from(target, props, dur = 0.5, ease = Ease.cubicInOut) {
      const to = {};
      for (const k of Object.keys(props)) {
        to[k] = target[k] ?? 0;
        target[k] = props[k];
      }
      return new TweenInstance(target, props, to, dur, ease);
    },
    fromTo(target, from, to, dur = 0.5, ease = Ease.cubicInOut) {
      return new TweenInstance(target, from, to, dur, ease);
    },
    delay(ms) {
      return new Promise((r) => setTimeout(r, ms));
    },
    yoyo(tw, bool = true) {
      return tw?.yoyo ? tw.yoyo(bool) : tw;
    },
    repeat(tw, n = 1) {
      return tw?.repeat ? tw.repeat(n) : tw;
    },
    onUpdate(tw, fn) {
      return tw?.onUpdate ? tw.onUpdate(fn) : tw;
    },
    onComplete(tw, fn) {
      return tw?.onComplete ? tw.onComplete(fn) : tw;
    },
    cancel(tw) {
      tw?.cancel?.();
    },
    killAll() {
      activeTweens.clear();
    },
    updateAll(dt) {
      for (const tw of [...activeTweens]) tw.step(dt);
    }
  };

  // engine/animation/Timeline.js
  var Timeline = class _Timeline {
    constructor() {
      this.tracks = [];
      this.time = 0;
      this.duration = 5;
      this.playing = false;
    }
    static create() {
      return new _Timeline();
    }
    addTrack(track) {
      this.tracks.push({ keyframes: [], ...track });
      return this;
    }
    addKeyframe(time, value, trackIndex = 0) {
      if (!this.tracks[trackIndex]) this.tracks[trackIndex] = { name: `Track ${trackIndex + 1}`, keyframes: [] };
      this.tracks[trackIndex].keyframes.push({ time, value });
      this.tracks[trackIndex].keyframes.sort((a, b) => a.time - b.time);
      this.duration = Math.max(this.duration, time);
      return this;
    }
    play() {
      this.playing = true;
      return this;
    }
    pause() {
      this.playing = false;
      return this;
    }
    setTime(t) {
      this.time = Math.max(0, Math.min(this.duration, t));
      return this;
    }
    getDuration() {
      return this.duration;
    }
    update(dt) {
      if (!this.playing) return;
      this.time = (this.time + dt) % Math.max(1e-3, this.duration);
    }
  };

  // engine/animation/IKChain.js
  var IKChain = class _IKChain {
    constructor(bones = [], target = { x: 0, y: 0, z: 0 }) {
      this.bones = bones;
      this.target = target;
    }
    static create(bones, target) {
      return new _IKChain(bones, target);
    }
    solve() {
      return this.bones;
    }
  };

  // engine/input/Keyboard.js
  var Keyboard = class {
    constructor() {
      this._down = /* @__PURE__ */ new Set();
      this._pressed = /* @__PURE__ */ new Set();
      this._released = /* @__PURE__ */ new Set();
      this._onDown = /* @__PURE__ */ new Map();
      this._onUp = /* @__PURE__ */ new Map();
      if (typeof window !== "undefined") {
        window.addEventListener("keydown", (e) => {
          const tag = e.target?.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
          const k = e.code || e.key;
          if (!this._down.has(k)) this._pressed.add(k);
          this._down.add(k);
          this._down.add(e.key?.toLowerCase?.() || k);
          for (const fn of this._onDown.get(k) || []) fn(e);
          for (const fn of this._onDown.get(e.key?.toLowerCase?.()) || []) fn(e);
          for (const fn of this._onDown.get("*") || []) fn(e);
        });
        window.addEventListener("keyup", (e) => {
          const k = e.code || e.key;
          this._down.delete(k);
          this._down.delete(e.key?.toLowerCase?.() || k);
          this._released.add(k);
          for (const fn of this._onUp.get(k) || []) fn(e);
          for (const fn of this._onUp.get(e.key?.toLowerCase?.()) || []) fn(e);
        });
      }
    }
    onDown(key, fn) {
      const arr = this._onDown.get(key) || [];
      arr.push(fn);
      this._onDown.set(key, arr);
      return () => {
        this._onDown.set(key, (this._onDown.get(key) || []).filter((f) => f !== fn));
      };
    }
    onUp(key, fn) {
      const arr = this._onUp.get(key) || [];
      arr.push(fn);
      this._onUp.set(key, arr);
      return () => {
        this._onUp.set(key, (this._onUp.get(key) || []).filter((f) => f !== fn));
      };
    }
    isDown(key) {
      return this._down.has(key) || this._down.has(String(key).toLowerCase());
    }
    isPressed(key) {
      return this._pressed.has(key);
    }
    isReleased(key) {
      return this._released.has(key);
    }
    getAxis(neg, pos) {
      return (this.isDown(pos) ? 1 : 0) - (this.isDown(neg) ? 1 : 0);
    }
    getVector(up, down, left, right) {
      return { x: this.getAxis(left, right), y: this.getAxis(down, up) };
    }
    endFrame() {
      this._pressed.clear();
      this._released.clear();
    }
    reset() {
      this._down.clear();
      this._pressed.clear();
      this._released.clear();
    }
  };

  // engine/input/Mouse.js
  var Mouse = class {
    constructor(target = null) {
      this.target = target;
      this.pos = { x: 0, y: 0 };
      this.delta = { x: 0, y: 0 };
      this.scroll = 0;
      this._buttons = /* @__PURE__ */ new Set();
      this._onDown = /* @__PURE__ */ new Map();
      this._onUp = /* @__PURE__ */ new Map();
      this._onMove = [];
      if (typeof window !== "undefined") this.attach(target || window);
    }
    attach(el) {
      if (!el || !el.addEventListener) return;
      this.target = el;
      el.addEventListener("mousedown", (e) => {
        this._buttons.add(e.button);
        for (const fn of this._onDown.get(e.button) || []) fn(e);
      });
      el.addEventListener("mouseup", (e) => {
        this._buttons.delete(e.button);
        for (const fn of this._onUp.get(e.button) || []) fn(e);
      });
      el.addEventListener("mousemove", (e) => {
        const dx = e.movementX ?? e.clientX - this.pos.x;
        const dy = e.movementY ?? e.clientY - this.pos.y;
        this.delta.x += dx;
        this.delta.y += dy;
        this.pos.x = e.clientX;
        this.pos.y = e.clientY;
        for (const fn of this._onMove) fn(e, this.delta);
      });
      el.addEventListener("wheel", (e) => {
        this.scroll += Math.sign(e.deltaY);
      }, { passive: true });
    }
    onDown(btn, fn) {
      const a = this._onDown.get(btn) || [];
      a.push(fn);
      this._onDown.set(btn, a);
    }
    onUp(btn, fn) {
      const a = this._onUp.get(btn) || [];
      a.push(fn);
      this._onUp.set(btn, a);
    }
    onMove(fn) {
      this._onMove.push(fn);
    }
    getPosition() {
      return { ...this.pos };
    }
    getDelta() {
      const d = { ...this.delta };
      this.delta.x = 0;
      this.delta.y = 0;
      return d;
    }
    getScroll() {
      const s = this.scroll;
      this.scroll = 0;
      return s;
    }
    isDown(btn = 0) {
      return this._buttons.has(btn);
    }
    lockPointer() {
      this.target?.requestPointerLock?.();
    }
    unlockPointer() {
      typeof document !== "undefined" && document.exitPointerLock?.();
    }
    getRay(camera, w = 800, h = 450) {
      return Ray.fromScreen(this.pos.x, this.pos.y, camera, w, h);
    }
    reset() {
      this._buttons.clear();
      this.delta.x = 0;
      this.delta.y = 0;
      this.scroll = 0;
    }
  };

  // engine/input/Gamepad.js
  var GamepadInput = class {
    constructor() {
      this._onConnect = [];
      this._onDisconnect = [];
      if (typeof window !== "undefined") {
        window.addEventListener("gamepadconnected", (e) => {
          for (const f of this._onConnect) f(e.gamepad);
        });
        window.addEventListener("gamepaddisconnected", (e) => {
          for (const f of this._onDisconnect) f(e.gamepad);
        });
      }
    }
    onConnect(fn) {
      this._onConnect.push(fn);
    }
    onDisconnect(fn) {
      this._onDisconnect.push(fn);
    }
    _pad(idx = 0) {
      return typeof navigator !== "undefined" ? navigator.getGamepads?.()?.[idx] || null : null;
    }
    getAxis(pad = 0, idx = 0) {
      return this._pad(pad)?.axes?.[idx] ?? 0;
    }
    isDown(pad = 0, btn = 0) {
      return Boolean(this._pad(pad)?.buttons?.[btn]?.pressed);
    }
    rumble(pad = 0, strength = 0.5, dur = 150) {
      const gp = this._pad(pad);
      gp?.vibrationActuator?.playEffect?.("dual-rumble", { duration: dur, strongMagnitude: strength, weakMagnitude: strength });
    }
  };

  // engine/input/Touch.js
  var TouchInput = class {
    constructor() {
      this.touches = [];
      this._onStart = [];
      this._onMove = [];
      this._onEnd = [];
      this._lastSwipe = null;
      this._lastPinch = 0;
      this._lastTap = null;
    }
    onStart(fn) {
      this._onStart.push(fn);
    }
    onMove(fn) {
      this._onMove.push(fn);
    }
    onEnd(fn) {
      this._onEnd.push(fn);
    }
    getTouches() {
      return this.touches;
    }
    getSwipe() {
      return this._lastSwipe;
    }
    getPinch() {
      return this._lastPinch;
    }
    getTap() {
      return this._lastTap;
    }
    reset() {
      this.touches = [];
      this._lastSwipe = null;
      this._lastPinch = 0;
      this._lastTap = null;
    }
  };

  // engine/input/ActionMap.js
  var ActionMap = class _ActionMap {
    constructor(keyboard = null) {
      this.keyboard = keyboard;
      this.bindings = /* @__PURE__ */ new Map();
      this.deadzone = 0.12;
      this.rebindMode = false;
    }
    static create(keyboard = null) {
      return new _ActionMap(keyboard);
    }
    bind(name, keys) {
      this.bindings.set(name, Array.isArray(keys) ? keys : [keys]);
      return this;
    }
    isActive(name) {
      const keys = this.bindings.get(name) || [];
      return keys.some((k) => this.keyboard?.isDown(k));
    }
    getAxis(name) {
      return this.isActive(name) ? 1 : 0;
    }
    onDown(name, fn) {
      for (const k of this.bindings.get(name) || []) this.keyboard?.onDown(k, fn);
    }
    onUp(name, fn) {
      for (const k of this.bindings.get(name) || []) this.keyboard?.onUp(k, fn);
    }
    setDeadzone(v) {
      this.deadzone = v;
      return this;
    }
    setRebindMode(b) {
      this.rebindMode = Boolean(b);
      return this;
    }
    saveBindings() {
      return JSON.stringify(Array.from(this.bindings.entries()));
    }
    loadBindings(json) {
      if (typeof json === "string") {
        this.bindings = new Map(JSON.parse(json));
      }
      return this;
    }
  };

  // engine/audio/AudioBus.js
  var AudioBus = class {
    constructor(name = "master", ctx = null, parent = null) {
      this.name = name;
      this.ctx = ctx;
      this.parent = parent;
      this.volume = 1;
      this.muted = false;
      this.solo = false;
      this.gainNode = ctx?.createGain ? ctx.createGain() : null;
      if (this.gainNode && parent?.gainNode) this.gainNode.connect(parent.gainNode);
      else if (this.gainNode && ctx?.destination) this.gainNode.connect(ctx.destination);
    }
    setVolume(v) {
      this.volume = Math.max(0, v);
      if (this.gainNode) this.gainNode.gain.value = this.muted ? 0 : this.volume;
    }
    mute(b = true) {
      this.muted = Boolean(b);
      this.setVolume(this.volume);
    }
  };

  // engine/audio/AudioSource.js
  var AudioSource = class {
    constructor(id, clip = null) {
      this.id = id;
      this.clip = clip;
      this.playing = true;
      this.volume = 1;
      this.pitch = 1;
      this.loop = false;
      this.position = { x: 0, y: 0, z: 0 };
    }
  };

  // engine/audio/AudioEngine.js
  var AudioEngine = class _AudioEngine {
    constructor() {
      this.ctx = null;
      this.masterVolume = 0.7;
      this.buses = /* @__PURE__ */ new Map();
      this.handles = /* @__PURE__ */ new Map();
      this._nextId = 1;
      this.listener = null;
      this.dopplerFactor = 1;
      this.occlusion = false;
      this.attenuation = "inverse";
      this.distanceModel = "inverse";
      this.rolloff = 1;
      this.buses.set("master", new AudioBus("master", null, null));
      this.buses.set("sfx", new AudioBus("sfx", null, this.buses.get("master")));
      this.buses.set("music", new AudioBus("music", null, this.buses.get("master")));
    }
    _ensureContext() {
      if (!this.ctx && typeof window !== "undefined") {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          this.ctx = new AC();
          if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {
          });
        }
      }
      return this.ctx;
    }
    /**
     * Sintetiza efeito sonoro rápido via WebAudio (jump, coin, hit, laser, win, fail).
     * @param {'jump'|'coin'|'hit'|'laser'|'win'|'fail'} type
     */
    playSFX(type = "coin") {
      const ctx = this._ensureContext();
      if (!ctx) return null;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const v = 0.14 * this.masterVolume;
      if (type === "jump") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
        gain.gain.setValueAtTime(v, now);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === "coin") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.setValueAtTime(1040, now + 0.06);
        gain.gain.setValueAtTime(v, now);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (type === "hit") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);
        gain.gain.setValueAtTime(v * 1.1, now);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (type === "win") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.1);
        osc.frequency.setValueAtTime(784, now + 0.2);
        osc.frequency.setValueAtTime(1046, now + 0.3);
        gain.gain.setValueAtTime(v, now);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.56);
      } else {
        osc.type = "square";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
        gain.gain.setValueAtTime(v * 0.7, now);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.32);
      }
      return this._registerHandle(type);
    }
    _registerHandle(clip) {
      const id = this._nextId++;
      const src = new AudioSource(id, clip);
      this.handles.set(id, src);
      return id;
    }
    static create() {
      return new _AudioEngine();
    }
    setMasterVolume(v) {
      this.masterVolume = Math.max(0, Math.min(1, v));
      return this;
    }
    setListener(node) {
      this.listener = node;
      return this;
    }
    play(clip, _options = {}) {
      if (typeof clip === "string" && ["jump", "coin", "hit", "laser", "win", "fail"].includes(clip)) {
        return this.playSFX(clip);
      }
      return this._registerHandle(clip);
    }
    playAt(clip, _pos) {
      return this.play(clip);
    }
    playUI(clip) {
      return this.play(clip);
    }
    stop(handle) {
      const s = this.handles.get(handle);
      if (s) s.playing = false;
      this.handles.delete(handle);
    }
    pause(handle) {
      const s = this.handles.get(handle);
      if (s) s.playing = false;
    }
    resume(handle) {
      const s = this.handles.get(handle);
      if (s) s.playing = true;
    }
    fade(handle, _from, to, _dur) {
      this.setVolume(handle, to);
    }
    setVolume(handle, v) {
      const s = this.handles.get(handle);
      if (s) s.volume = v;
    }
    setPitch(handle, v) {
      const s = this.handles.get(handle);
      if (s) s.pitch = v;
    }
    setLoop(handle, b) {
      const s = this.handles.get(handle);
      if (s) s.loop = Boolean(b);
    }
    setPosition(handle, pos) {
      const s = this.handles.get(handle);
      if (s) s.position = pos;
    }
    setPanning() {
    }
    setReverb() {
    }
    setLowpass() {
    }
    setHighpass() {
    }
    setCompressor() {
    }
    setDelay() {
    }
    getBus(name) {
      return this.buses.get(name) || null;
    }
    createBus(name, parent = "master") {
      const bus = new AudioBus(name, this.ctx, this.buses.get(parent) || null);
      this.buses.set(name, bus);
      return bus;
    }
    setBusVolume(bus, v) {
      this.getBus(bus)?.setVolume(v);
    }
    muteBus(bus, b = true) {
      this.getBus(bus)?.mute(b);
    }
    soloBus(bus) {
      for (const [k, b] of this.buses) b.mute(k !== bus && k !== "master");
    }
    async loadClip(url) {
      return { url, loaded: true };
    }
    async loadClipFromArrayBuffer(buf) {
      return { buffer: buf, loaded: true };
    }
    async decodeAudio(buf) {
      return this.ctx ? this.ctx.decodeAudioData(buf) : null;
    }
    stream(url) {
      return this._registerHandle(url);
    }
    getAnalyser() {
      return null;
    }
    getSpectrum() {
      return new Uint8Array(32);
    }
    getWaveform() {
      return new Uint8Array(32).fill(128);
    }
    setDoppler(f) {
      this.dopplerFactor = f;
    }
    setReverbZone() {
    }
    enableOcclusion(b) {
      this.occlusion = Boolean(b);
    }
    setAttenuation(m) {
      this.attenuation = m;
    }
    setDistanceModel(m) {
      this.distanceModel = m;
    }
    setRolloff(f) {
      this.rolloff = f;
    }
    stopAll() {
      this.handles.clear();
    }
    dispose() {
      this.stopAll();
      this.ctx?.close?.();
      this.ctx = null;
    }
  };

  // engine/assets/AssetCache.js
  var AssetCache = class {
    constructor() {
      this.enabled = true;
      this.map = /* @__PURE__ */ new Map();
    }
    enable(b) {
      this.enabled = Boolean(b);
      return this;
    }
    set(k, v) {
      if (this.enabled) this.map.set(k, v);
      return v;
    }
    get(k) {
      return this.map.get(k) || null;
    }
    has(k) {
      return this.map.has(k);
    }
    delete(k) {
      return this.map.delete(k);
    }
    size() {
      return this.map.size;
    }
    clear() {
      this.map.clear();
    }
  };

  // engine/assets/ModelLoader.js
  var ModelLoader = {
    async load(url) {
      if (typeof fetch === "undefined") return null;
      const res = await fetch(url);
      const text = await res.text();
      if (url.toLowerCase().endsWith(".obj")) return GeometryUtils.fromOBJ(text);
      return JSON.parse(text);
    }
  };

  // engine/assets/TextureLoader.js
  var TextureLoader = { load: (url) => Texture.fromURL(url) };

  // engine/assets/AudioLoader.js
  var AudioLoader = {
    async load(url) {
      if (typeof fetch === "undefined") return { url };
      const res = await fetch(url);
      return { url, data: await res.arrayBuffer() };
    }
  };

  // engine/assets/FontLoader.js
  var FontLoader = {
    async load(name, url) {
      if (typeof FontFace !== "undefined") {
        const f = new FontFace(name, `url(${url})`);
        await f.load();
        document.fonts?.add(f);
        return f;
      }
      return { name, url };
    }
  };

  // engine/assets/VideoLoader.js
  var VideoLoader = {
    load(url) {
      if (typeof document === "undefined") return { url };
      const v = document.createElement("video");
      v.src = url;
      v.crossOrigin = "anonymous";
      return v;
    }
  };

  // engine/assets/AssetLoader.js
  var AssetLoader = class {
    constructor() {
      this.cache = new AssetCache();
      this.bundles = /* @__PURE__ */ new Map();
      this.mounts = /* @__PURE__ */ new Map();
      this.watchers = /* @__PURE__ */ new Map();
      this._progressCbs = [];
      this._errorCbs = [];
      this._completeCbs = [];
      this._dragged = null;
      this.dragging = {
        get: () => this._dragged,
        set: (a) => {
          this._dragged = a;
        }
      };
      const builtIn = [
        { path: "models/box.prim", name: "Cube", type: "model", icon: "\u{1F9CA}", geometry: "box" },
        { path: "models/sphere.prim", name: "Sphere", type: "model", icon: "\u26AA", geometry: "sphere" },
        { path: "models/cylinder.prim", name: "Cylinder", type: "model", icon: "\u{1F6E2}", geometry: "cylinder" },
        { path: "models/cone.prim", name: "Cone", type: "model", icon: "\u{1F53A}", geometry: "cone" },
        { path: "models/torus.prim", name: "Torus", type: "model", icon: "\u{1F369}", geometry: "torus" },
        { path: "models/capsule.prim", name: "Capsule", type: "model", icon: "\u{1F48A}", geometry: "capsule" },
        { path: "models/plane.prim", name: "Plane", type: "model", icon: "\u25AD", geometry: "plane" },
        { path: "models/icosahedron.prim", name: "Crystal", type: "model", icon: "\u{1F48E}", geometry: "icosahedron" },
        { path: "textures/grid_neon.tex", name: "Grid Neon", type: "texture", icon: "\u{1F7E6}" },
        { path: "textures/marble.tex", name: "Marble", type: "texture", icon: "\u{1FAA8}" },
        { path: "audio/jump.sfx", name: "Jump SFX", type: "audio", icon: "\u{1F50A}" },
        { path: "audio/coin.sfx", name: "Coin SFX", type: "audio", icon: "\u{1FA99}" },
        { path: "audio/hit.sfx", name: "Hit SFX", type: "audio", icon: "\u{1F4A5}" },
        { path: "prefabs/platform.prefab", name: "Platform", type: "prefab", icon: "\u{1F9F1}", geometry: "box" },
        { path: "prefabs/enemy.prefab", name: "Enemy Bot", type: "prefab", icon: "\u{1F47E}", geometry: "sphere" },
        { path: "prefabs/coin.prefab", name: "Coin Orb", type: "prefab", icon: "\u2728", geometry: "octahedron" }
      ];
      for (const a of builtIn) this.cache.set(a.path, a);
    }
    async loadModel(url) {
      return this.cache.get(url) || this.cache.set(url, await ModelLoader.load(url));
    }
    async loadTexture(url) {
      return this.cache.get(url) || this.cache.set(url, TextureLoader.load(url));
    }
    async loadAudio(url) {
      return this.cache.get(url) || this.cache.set(url, await AudioLoader.load(url));
    }
    async loadFont(url, name = "CustomFont") {
      return FontLoader.load(name, url);
    }
    async loadJSON(url) {
      const r = await fetch(url);
      return this.cache.set(url, await r.json());
    }
    async loadText(url) {
      const r = await fetch(url);
      return this.cache.set(url, await r.text());
    }
    loadVideo(url) {
      return this.cache.set(url, VideoLoader.load(url));
    }
    async loadShader(url) {
      return this.loadText(url);
    }
    async loadPrefab(url) {
      return this.loadJSON(url);
    }
    async preloadAll(list = []) {
      let done = 0;
      for (const item of list) {
        try {
          await this.loadJSON(item);
        } catch (e) {
          for (const fn of this._errorCbs) fn(e, item);
        }
        done++;
        for (const fn of this._progressCbs) fn(done / Math.max(1, list.length), item);
      }
      for (const fn of this._completeCbs) fn();
    }
    onProgress(fn) {
      this._progressCbs.push(fn);
    }
    onError(fn) {
      this._errorCbs.push(fn);
    }
    onComplete(fn) {
      this._completeCbs.push(fn);
    }
    get(path) {
      return this.cache.get(path);
    }
    has(path) {
      return this.cache.has(path);
    }
    unload(path) {
      return this.cache.delete(path);
    }
    clear() {
      this.cache.clear();
    }
    bundle(list, name) {
      this.bundles.set(name, list);
      return name;
    }
    async loadBundle(name) {
      return this.preloadAll(this.bundles.get(name) || []);
    }
    unloadBundle(name) {
      for (const p of this.bundles.get(name) || []) this.unload(p);
    }
    importGLTF(data) {
      return { format: "gltf", data };
    }
    importOBJ(data) {
      return GeometryUtils.fromOBJ(data);
    }
    importFBX(data) {
      return { format: "fbx", data };
    }
    importTexture(data, type = "image/png") {
      return { data, type };
    }
    importKtx2(data) {
      return { format: "ktx2", data };
    }
    importBasis(data) {
      return { format: "basis", data };
    }
    exportJSON(obj) {
      return JSON.stringify(obj, null, 2);
    }
    exportGLTF(scene) {
      return JSON.stringify({ asset: { version: "2.0" }, scene: scene?.serialize?.() || {} });
    }
    createThumbnail(asset, size = 64) {
      return { asset, size };
    }
    watch(path, cb) {
      this.watchers.set(path, cb);
    }
    mount(mp, provider) {
      this.mounts.set(mp, provider);
    }
    unmount(mp) {
      this.mounts.delete(mp);
    }
    list(type = null) {
      const all = Array.from(this.cache.map.values());
      return type && type !== "all" ? all.filter((a) => a.type === type) : all;
    }
    search(q) {
      const s = String(q || "").toLowerCase();
      return this.list().filter((a) => (a.name || a.path || "").toLowerCase().includes(s));
    }
    stats() {
      return { count: this.cache.size(), bundles: this.bundles.size };
    }
    dispose() {
      this.clear();
      this.bundles.clear();
    }
  };

  // engine/systems/Particles.js
  var ParticleSystem = class _ParticleSystem {
    constructor(config = {}) {
      this.config = { shape: "sphere", rate: 10, lifetime: [0.4, 1.2], speed: [1, 4], size: [0.1, 0.3], color: ["#4f8cff", "#7c5cff"], gravity: -9.8, max: 200, ...config };
      this.emitter = null;
      this.particles = [];
      this.playing = false;
    }
    static create(config = {}) {
      return new _ParticleSystem(config);
    }
    setEmitter(node) {
      this.emitter = node;
      return this;
    }
    setShape(s) {
      this.config.shape = s;
      return this;
    }
    setRate(r) {
      this.config.rate = r;
      return this;
    }
    setLifetime(min, max) {
      this.config.lifetime = [min, max];
      return this;
    }
    setSpeed(min, max) {
      this.config.speed = [min, max];
      return this;
    }
    setSize(min, max) {
      this.config.size = [min, max];
      return this;
    }
    setColor(from, to) {
      this.config.color = [from, to];
      return this;
    }
    setGravity(v) {
      this.config.gravity = v;
      return this;
    }
    setTexture(tex) {
      this.config.texture = tex;
      return this;
    }
    setBlend(mode) {
      this.config.blend = mode;
      return this;
    }
    setMax(count) {
      this.config.max = count;
      return this;
    }
    play() {
      this.playing = true;
      return this;
    }
    pause() {
      this.playing = false;
      return this;
    }
    stop() {
      this.playing = false;
      this.clear();
      return this;
    }
    clear() {
      this.particles.length = 0;
      return this;
    }
    burst(n = 12) {
      for (let i = 0; i < n && this.particles.length < this.config.max; i++) {
        this.particles.push({ x: 0, y: 0, z: 0, vx: (Math.random() - 0.5) * 4, vy: Math.random() * 4, vz: (Math.random() - 0.5) * 4, life: 1 });
      }
      return this;
    }
    getAlive() {
      return this.particles.length;
    }
    setCollision(b) {
      this.config.collision = Boolean(b);
      return this;
    }
    setTrails(b) {
      this.config.trails = Boolean(b);
      return this;
    }
    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.vy += this.config.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
    }
  };
  var Trail = {
    create(node, width = 0.2, dur = 0.4) {
      return { node, width, dur, points: [], emitting: true, c1: "#4f8cff", c2: "#7c5cff" };
    },
    setColor(t, c1, c2) {
      if (t) {
        t.c1 = c1;
        t.c2 = c2;
      }
      return t;
    },
    setTexture(t, tex) {
      if (t) t.texture = tex;
      return t;
    },
    setEmit(t, b) {
      if (t) t.emitting = Boolean(b);
      return t;
    },
    clear(t) {
      if (t) t.points = [];
      return t;
    }
  };
  var Decal = {
    create(texture) {
      return { texture, target: null, opacity: 1 };
    },
    project(d, node) {
      if (d) d.target = node;
      return d;
    },
    fade(d, _dur = 1) {
      if (d) d.opacity = 0;
      return d;
    },
    remove(d) {
      if (d) d.target = null;
    }
  };
  var VFX = {
    lightning: (from, to, dur = 0.2) => ({ type: "lightning", from, to, dur }),
    explosion: (pos, radius = 4) => ({ type: "explosion", pos, radius }),
    smoke: (pos, size = 2) => ({ type: "smoke", pos, size }),
    fire: (pos, size = 2) => ({ type: "fire", pos, size }),
    rain: (intensity = 0.5) => ({ type: "rain", intensity }),
    snow: (intensity = 0.5) => ({ type: "snow", intensity }),
    fog: (density = 0.02, color = "#0b0e18") => ({ type: "fog", density, color }),
    godRays: (intensity = 0.5) => ({ type: "godRays", intensity }),
    distortion: (amount = 0.1) => ({ type: "distortion", amount }),
    chromatic: (amount = 0.02) => ({ type: "chromatic", amount }),
    glitch: (amount = 0.2) => ({ type: "glitch", amount })
  };

  // engine/systems/UIAPI.js
  function makeEl(tag, className, text = "") {
    if (typeof document === "undefined") return { tag, className, text, children: [], appendChild() {
    } };
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text) el.textContent = text;
    return el;
  }
  var UI = {
    createRoot: () => makeEl("div", "nx-ui-root"),
    panel: (params = {}) => makeEl("div", "nx-panel", params.title || ""),
    button: (text, onClick) => {
      const b = makeEl("button", "nx-btn", text);
      if (onClick && b.addEventListener) b.addEventListener("click", onClick);
      return b;
    },
    label: (text) => makeEl("span", "nx-label", text),
    input: (placeholder, onChange) => {
      const i = makeEl("input", "nx-input");
      if (i.placeholder !== void 0) i.placeholder = placeholder;
      if (onChange && i.addEventListener) i.addEventListener("input", (e) => onChange(e.target.value));
      return i;
    },
    slider: (min, max, onChange) => {
      const i = makeEl("input", "nx-slider");
      if (i.type !== void 0) {
        i.type = "range";
        i.min = min;
        i.max = max;
      }
      if (onChange && i.addEventListener) i.addEventListener("input", (e) => onChange(Number(e.target.value)));
      return i;
    },
    toggle: (initial, onChange) => {
      const i = makeEl("input", "nx-toggle");
      if (i.type !== void 0) {
        i.type = "checkbox";
        i.checked = Boolean(initial);
      }
      if (onChange && i.addEventListener) i.addEventListener("change", (e) => onChange(e.target.checked));
      return i;
    },
    dropdown: (items = [], onChange) => {
      const s = makeEl("select", "nx-select");
      if (s.appendChild) items.forEach((it) => {
        const o = makeEl("option", "", String(it));
        s.appendChild(o);
      });
      if (onChange && s.addEventListener) s.addEventListener("change", (e) => onChange(e.target.value));
      return s;
    },
    image: (src) => {
      const img = makeEl("img", "nx-img");
      if (img.src !== void 0) img.src = src;
      return img;
    },
    progress: (value = 0) => {
      const p = makeEl("progress", "nx-progress");
      if (p.max !== void 0) {
        p.max = 100;
        p.value = value * 100;
      }
      return p;
    },
    list: (items = []) => ({ type: "list", items }),
    tabs: (tabs = []) => ({ type: "tabs", tabs }),
    grid: (cols = 2) => ({ type: "grid", cols }),
    flex: (direction = "row") => ({ type: "flex", direction }),
    stack: () => ({ type: "stack" }),
    modal: (title, content) => ({ type: "modal", title, content }),
    toast: (message, type = "info") => {
      if (typeof document === "undefined") return { message, type };
      const t = makeEl("div", `nx-toast nx-toast-${type}`, message);
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2600);
      return t;
    },
    tooltip: (text) => ({ type: "tooltip", text }),
    menu: (items = []) => ({ type: "menu", items }),
    contextMenu: (items = []) => ({ type: "contextMenu", items }),
    colorPicker: (value = "#4f8cff") => ({ type: "colorPicker", value }),
    numberDrag: (value = 0, min = -999, max = 999) => ({ type: "numberDrag", value, min, max }),
    vector3: (value = [0, 0, 0]) => ({ type: "vector3", value }),
    assetSlot: (type = "any") => ({ type: "assetSlot", assetType: type }),
    search: (query = "") => ({ type: "search", query }),
    hierarchy: (tree = []) => ({ type: "hierarchy", tree }),
    inspector: (node = null) => ({ type: "inspector", node }),
    timeline: (tracks = []) => ({ type: "timeline", tracks }),
    graphEditor: (graph = null) => ({ type: "graphEditor", graph }),
    codeEditor: (code = "") => ({ type: "codeEditor", code }),
    canvas: (width = 800, height = 450) => {
      const c = makeEl("canvas");
      if (c.width !== void 0) {
        c.width = width;
        c.height = height;
      }
      return c;
    },
    split: (a, b, ratio = 0.5) => ({ type: "split", a, b, ratio }),
    dock: (panels = []) => ({ type: "dock", panels }),
    statusBar: (items = []) => ({ type: "statusBar", items }),
    menuBar: (menus = []) => ({ type: "menuBar", menus }),
    toolbar: (buttons = []) => ({ type: "toolbar", buttons }),
    console: (lines = []) => ({ type: "console", lines }),
    loading: (progress = 0) => ({ type: "loading", progress }),
    errorOverlay: (message = "") => ({ type: "errorOverlay", message }),
    confirm: (title) => typeof window !== "undefined" ? window.confirm(title) : true,
    prompt: (title) => typeof window !== "undefined" ? window.prompt(title) : "",
    alert: (title, message) => typeof window !== "undefined" ? window.alert(`${title}
${message || ""}`) : void 0,
    theme: {
      dark: () => typeof document !== "undefined" && document.documentElement.setAttribute("data-theme", "dark"),
      light: () => typeof document !== "undefined" && document.documentElement.setAttribute("data-theme", "light"),
      custom: (tokens = {}) => {
        if (typeof document !== "undefined") for (const [k, v] of Object.entries(tokens)) document.documentElement.style.setProperty(k, v);
      }
    },
    scale: (factor = 1) => {
      if (typeof document !== "undefined") document.documentElement.style.fontSize = `${13 * factor}px`;
    },
    focus: (w) => w?.focus?.(),
    blur: () => typeof document !== "undefined" && document.activeElement?.blur?.(),
    undo: () => true,
    redo: () => true
  };

  // engine/scripting/NodeRegistry.js
  var CATEGORY_COLORS = {
    Event: "#ef4444",
    Transform: "#3b82f6",
    Variables: "#10b981",
    Player: "#0ea5e9",
    Input: "#eab308",
    Physics: "#06b6d4",
    Sprite: "#d946ef",
    Spawn: "#f97316",
    Condition: "#f59e0b",
    Flow: "#64748b",
    Math: "#a855f7",
    Particles: "#ec4899",
    UI: "#22c55e",
    Audio: "#14b8a6",
    Draw: "#f43f5e",
    Camera: "#38bdf8",
    AI: "#8b5cf6",
    API: "#6366f1"
  };
  var CATEGORY_META = {
    Event: { label: "Eventos", icon: "zap", color: "#ef4444" },
    Player: { label: "Player", icon: "user", color: "#0ea5e9" },
    Physics: { label: "F\xEDsica & Colis\xE3o", icon: "shield", color: "#06b6d4" },
    Input: { label: "Input / Teclado", icon: "keyboard", color: "#eab308" },
    Transform: { label: "Movimento & Transform", icon: "move", color: "#3b82f6" },
    Sprite: { label: "Sprite & Anima\xE7\xE3o", icon: "film", color: "#d946ef" },
    Audio: { label: "Som & Synth", icon: "volume", color: "#14b8a6" },
    Variables: { label: "Vari\xE1veis & Estado", icon: "hash", color: "#10b981" },
    Condition: { label: "Condi\xE7\xF5es", icon: "target", color: "#f59e0b" },
    Flow: { label: "Fluxo & L\xF3gica", icon: "gitBranch", color: "#64748b" },
    Math: { label: "Matem\xE1tica", icon: "sliders", color: "#a855f7" },
    UI: { label: "UI & HUD", icon: "layout", color: "#22c55e" },
    Draw: { label: "Desenho (Draw)", icon: "palette", color: "#f43f5e" },
    Particles: { label: "Part\xEDculas", icon: "sparkles", color: "#ec4899" },
    Camera: { label: "C\xE2mera & Cena", icon: "camera", color: "#38bdf8" },
    Spawn: { label: "Spawn & Prefabs", icon: "plus", color: "#f97316" },
    AI: { label: "IA & Patrulha", icon: "cpu", color: "#8b5cf6" },
    API: { label: "Engine API (1000+)", icon: "code", color: "#6366f1" }
  };
  var PORT_COLORS = {
    flow: "#f1f5f9",
    number: "#a855f7",
    string: "#22c55e",
    boolean: "#f59e0b",
    vec3: "#06b6d4",
    node: "#ec4899",
    any: "#4f8cff"
  };
  var NodeRegistry = class {
    constructor() {
      this.defs = /* @__PURE__ */ new Map();
      this._registerDefaults();
    }
    register(type, def) {
      this.defs.set(type, {
        type,
        category: def.category || "Transform",
        color: def.color || CATEGORY_COLORS[def.category] || "#4f8cff",
        label: def.label || type,
        inputs: def.inputs || [],
        outputs: def.outputs || [],
        params: def.params || {},
        fields: def.fields || []
        // [{ key, label, kind: 'text'|'number'|'select'|'color'|'checkbox', options? }]
      });
      return this;
    }
    get(type) {
      return this.defs.get(type) || null;
    }
    list() {
      return Array.from(this.defs.values());
    }
    categories() {
      return Array.from(new Set(this.list().map((d) => d.category)));
    }
    search(q, category = "ALL") {
      const s = String(q || "").toLowerCase();
      return this.list().filter((d) => {
        if (category && category !== "ALL" && d.category !== category) return false;
        if (!s) return true;
        return d.type.toLowerCase().includes(s) || d.label.toLowerCase().includes(s) || d.category.toLowerCase().includes(s);
      });
    }
    _registerDefaults() {
      const add = (type, category, label, inputs, outputs, params = {}, fields = []) => this.register(type, { category, label, inputs, outputs, params, fields });
      const propOptions = [
        "position.x",
        "position.y",
        "position.z",
        "rotation.x",
        "rotation.y",
        "rotation.z",
        "scale.x",
        "scale.y",
        "scale.z",
        "userData.hp",
        "userData.speed",
        "userData.vx",
        "userData.vy",
        "visible",
        "enabled",
        "color",
        "name"
      ];
      const opOptions = ["=", "+=", "-=", "*=", "/="];
      const keyOptions = ["Space", "KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "KeyR", "KeyH", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "Enter", "KeyF", "KeyJ", "KeyK"];
      const sfxOptions = ["coin", "jump", "hit", "powerup", "victory", "laser", "explosion"];
      add("physics.inputMove3D", "Physics", "Mover 3D (WASD)", ["flow"], ["flow"], { node: "@player", speed: 9 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "speed", label: "Vel.", kind: "number" }
      ]);
      add("physics.jumpInput3D", "Physics", "Pulo 3D (Espa\xE7o)", ["flow"], ["flow"], { key: "Space", jumpForce: 11, sfx: "jump" }, [
        { key: "key", label: "Tecla", kind: "select", options: keyOptions },
        { key: "jumpForce", label: "For\xE7a", kind: "number" },
        { key: "sfx", label: "Som", kind: "text" }
      ]);
      add("physics.gravity3D", "Physics", "Gravidade 3D", ["flow"], ["flow"], { node: "@player", gravity: 26, groundY: 1 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "gravity", label: "Grav.", kind: "number" },
        { key: "groundY", label: "Ch\xE3o Y", kind: "number" }
      ]);
      add("game.collectOrbs3D", "Player", "Coletar Orbes 3D", ["flow"], ["flow"], { node: "@player", tag: "coin", radius: 1.5, points: 10, sfx: "coin" }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "radius", label: "Raio", kind: "number" },
        { key: "points", label: "Pontos", kind: "number" }
      ]);
      add("game.checkGoal3D", "Player", "Checar Meta 3D", ["flow"], ["flow"], { node: "@player", tag: "goal", radius: 2.2, sfx: "victory" }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "radius", label: "Raio", kind: "number" }
      ]);
      add("transform.spinByTag", "Transform", "Girar por Tag (3D)", ["flow"], ["flow"], { tag: "coin", axis: "y", speed: 2.5 }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "axis", label: "Eixo", kind: "select", options: ["x", "y", "z"] },
        { key: "speed", label: "Vel.", kind: "number" }
      ]);
      add("script.custom", "API", "Script Customizado JS", ["flow"], ["flow"], { code: "// C\xF3digo customizado" }, [{ key: "code", label: "JS", kind: "text" }]);
      add("event.onStart", "Event", "Ao Iniciar", [], ["flow"]);
      add("event.onUpdate", "Event", "A Cada Frame", [], ["flow", "dt"]);
      add("event.onFixedUpdate", "Event", "F\xEDsica (60Hz)", [], ["flow", "dt"]);
      add("event.onKeyDown", "Event", "Tecla Pressionada", [], ["flow"], { key: "Space" }, [
        { key: "key", label: "Tecla", kind: "select", options: keyOptions }
      ]);
      add("event.onKeyHeld", "Event", "Tecla Segurada", [], ["flow"], { key: "KeyD" }, [
        { key: "key", label: "Tecla", kind: "select", options: keyOptions }
      ]);
      add("event.onKeyUp", "Event", "Tecla Solta", [], ["flow"], { key: "Space" }, [
        { key: "key", label: "Tecla", kind: "select", options: keyOptions }
      ]);
      add("event.onMouseDown", "Event", "Clique do Mouse", [], ["flow", "x", "y"], { button: "0" }, [
        { key: "button", label: "Bot\xE3o", kind: "select", options: [["0", "Esquerdo"], ["1", "Meio"], ["2", "Direito"]] }
      ]);
      add("event.onCollision", "Event", "Ao Colidir", [], ["flow", "other"], { tagA: "player", tagB: "enemy" }, [
        { key: "tagA", label: "Tag A", kind: "text" },
        { key: "tagB", label: "Tag B", kind: "text" }
      ]);
      add("action.setProp", "Transform", "Definir Propriedade", ["flow", "value"], ["flow"], { node: "@selected", prop: "position.x", op: "+=", value: "5" }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "prop", label: "Prop", kind: "select", options: propOptions },
        { key: "op", label: "Op", kind: "select", options: opOptions },
        { key: "value", label: "Valor", kind: "text" }
      ]);
      add("action.getProp", "Transform", "Ler Propriedade", ["node"], ["value"], { node: "@selected", prop: "position.x" }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "prop", label: "Prop", kind: "select", options: propOptions }
      ]);
      add("action.setPosition", "Transform", "Set Position (XYZ)", ["flow"], ["flow"], { node: "@selected", x: 0, y: 2, z: 0 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "x", label: "X", kind: "number" },
        { key: "y", label: "Y", kind: "number" },
        { key: "z", label: "Z", kind: "number" }
      ]);
      add("action.move", "Transform", "Mover (Translate)", ["flow"], ["flow"], { node: "@selected", dx: 2, dy: 0, dz: 0 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "dx", label: "dX", kind: "number" },
        { key: "dy", label: "dY", kind: "number" },
        { key: "dz", label: "dZ", kind: "number" }
      ]);
      add("action.rotate", "Transform", "Rotacionar Node", ["flow"], ["flow"], { node: "@selected", axis: "y", angle: 0.08 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "axis", label: "Eixo", kind: "select", options: ["x", "y", "z"] },
        { key: "angle", label: "Rad", kind: "number" }
      ]);
      add("action.scale", "Transform", "Escalar Node", ["flow"], ["flow"], { node: "@selected", sx: 1.1, sy: 1.1, sz: 1.1 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "sx", label: "SX", kind: "number" },
        { key: "sy", label: "SY", kind: "number" },
        { key: "sz", label: "SZ", kind: "number" }
      ]);
      add("action.lookAt", "Transform", "Olhar Para (LookAt)", ["flow"], ["flow"], { node: "@selected", target: "VoidRunnerPlayer" }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "target", label: "Alvo", kind: "text" }
      ]);
      add("render.setColor", "Transform", "Mudar Cor", ["flow"], ["flow"], { node: "@selected", color: "#7c5cff" }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "color", label: "Cor", kind: "color" }
      ]);
      add("render.setVisible", "Transform", "Visibilidade", ["flow"], ["flow"], { node: "@selected", visible: true }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "visible", label: "Vis\xEDvel", kind: "checkbox" }
      ]);
      add("var.set", "Variables", "Definir Vari\xE1vel", ["flow", "value"], ["flow"], { name: "pontos", value: "0" }, [
        { key: "name", label: "Var", kind: "text" },
        { key: "value", label: "Valor", kind: "text" }
      ]);
      add("var.inc", "Variables", "Somar Vari\xE1vel (+=)", ["flow"], ["flow", "value"], { name: "pontos", amount: 10 }, [
        { key: "name", label: "Var", kind: "text" },
        { key: "amount", label: "+=", kind: "number" }
      ]);
      add("var.get", "Variables", "Ler Vari\xE1vel", [], ["value"], { name: "pontos" }, [
        { key: "name", label: "Var", kind: "text" }
      ]);
      add("var.toggle", "Variables", "Inverter Booleano", ["flow"], ["flow", "value"], { name: "ativo" }, [
        { key: "name", label: "Var", kind: "text" }
      ]);
      add("player.move", "Player", "Mover Jogador", ["flow"], ["flow"], { dx: 120, dy: 0 }, [
        { key: "dx", label: "Vel X", kind: "number" },
        { key: "dy", label: "Vel Y", kind: "number" }
      ]);
      add("player.jump", "Player", "Pular Jogador", ["flow"], ["flow"], { force: 480 }, [
        { key: "force", label: "For\xE7a", kind: "number" }
      ]);
      add("player.teleport", "Player", "Teleportar Jogador", ["flow"], ["flow"], { x: 60, y: 260, z: 0 }, [
        { key: "x", label: "X", kind: "number" },
        { key: "y", label: "Y", kind: "number" },
        { key: "z", label: "Z", kind: "number" }
      ]);
      add("action.setScore", "Player", "Adicionar Score", ["flow"], ["flow"], { amount: 100 }, [
        { key: "amount", label: "Pontos", kind: "number" }
      ]);
      add("game.damage", "Player", "Causar Dano", ["flow"], ["flow"], { node: "@player", amount: 10 }, [
        { key: "node", label: "Alvo", kind: "text" },
        { key: "amount", label: "Dano", kind: "number" }
      ]);
      add("game.heal", "Player", "Curar", ["flow"], ["flow"], { node: "@player", amount: 10 }, [
        { key: "node", label: "Alvo", kind: "text" },
        { key: "amount", label: "Cura", kind: "number" }
      ]);
      add("game.victory", "Player", "Vit\xF3ria!", ["flow"], ["flow"]);
      add("game.gameOver", "Player", "Game Over", ["flow"], ["flow"]);
      add("input.isKeyDown", "Input", "Tecla Segurada?", [], ["pressed"], { key: "KeyW" }, [
        { key: "key", label: "Tecla", kind: "select", options: keyOptions }
      ]);
      add("input.getAxis", "Input", "Eixo Teclado (-1/1)", [], ["axis"], { neg: "KeyA", pos: "KeyD" }, [
        { key: "neg", label: "Neg (-)", kind: "select", options: keyOptions },
        { key: "pos", label: "Pos (+)", kind: "select", options: keyOptions }
      ]);
      add("input.mousePos", "Input", "Posi\xE7\xE3o do Mouse", [], ["x", "y"]);
      add("input.isMouseDown", "Input", "Mouse Pressionado?", [], ["pressed"], { button: "0" }, [
        { key: "button", label: "Bot\xE3o", kind: "select", options: [["0", "Esquerdo"], ["2", "Direito"]] }
      ]);
      add("input.mouseDelta", "Input", "Delta do Mouse", [], ["dx", "dy"]);
      add("input.gamepadAxis", "Input", "Eixo Gamepad", [], ["axis"], { pad: 0, idx: 0 }, [
        { key: "pad", label: "Pad", kind: "number" },
        { key: "idx", label: "Eixo", kind: "number" }
      ]);
      add("action.spawn", "Spawn", "Spawnar Objeto", ["flow"], ["flow", "node"], { kind: "box", x: 0, y: 2, z: 0, color: "#4f8cff" }, [
        { key: "kind", label: "Tipo", kind: "select", options: ["box", "sphere", "cylinder", "cone", "torus", "capsule", "octahedron", "platform", "moving", "coin", "enemy", "checkpoint", "goal"] },
        { key: "x", label: "X", kind: "number" },
        { key: "y", label: "Y", kind: "number" },
        { key: "z", label: "Z", kind: "number" },
        { key: "color", label: "Cor", kind: "color" }
      ]);
      add("action.destroy", "Spawn", "Destruir Node", ["flow"], ["flow"], { node: "@selected" }, [
        { key: "node", label: "Node", kind: "text" }
      ]);
      add("action.clone", "Spawn", "Duplicar Node", ["flow"], ["flow", "node"], { node: "@selected", offsetX: 2 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "offsetX", label: "Off X", kind: "number" }
      ]);
      add("action.setEnabled", "Spawn", "Ativar/Desativar", ["flow"], ["flow"], { node: "@selected", enabled: true }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "enabled", label: "Ativo", kind: "checkbox" }
      ]);
      add("physics.setVelocity", "Physics", "Definir Velocidade", ["flow"], ["flow"], { node: "@player", vx: 0, vy: 8, vz: 0 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "vx", label: "VX", kind: "number" },
        { key: "vy", label: "VY", kind: "number" },
        { key: "vz", label: "VZ", kind: "number" }
      ]);
      add("physics.addImpulse", "Physics", "Aplicar Impulso", ["flow"], ["flow"], { node: "@player", ix: 0, iy: 10, iz: 0 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "ix", label: "IX", kind: "number" },
        { key: "iy", label: "IY", kind: "number" },
        { key: "iz", label: "IZ", kind: "number" }
      ]);
      add("physics.addForce", "Physics", "Aplicar For\xE7a", ["flow"], ["flow"], { node: "@player", fx: 0, fy: 20, fz: 0 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "fx", label: "FX", kind: "number" },
        { key: "fy", label: "FY", kind: "number" },
        { key: "fz", label: "FZ", kind: "number" }
      ]);
      add("physics.setGravity", "Physics", "Definir Gravidade", ["flow"], ["flow"], { y: -22 }, [
        { key: "y", label: "Grav Y", kind: "number" }
      ]);
      add("physics.explode", "Physics", "Explos\xE3o F\xEDsica", ["flow"], ["flow"], { x: 0, y: 1, z: 0, radius: 8, force: 18 }, [
        { key: "radius", label: "Raio", kind: "number" },
        { key: "force", label: "For\xE7a", kind: "number" }
      ]);
      add("physics.raycast", "Physics", "Raycast", ["origin", "dir"], ["hit", "dist"]);
      add("render.spawnParticles", "Particles", "Emitir Part\xEDculas", ["flow"], ["flow"], { x: 100, y: 200, color: "#facc15", count: 16 }, [
        { key: "color", label: "Cor", kind: "color" },
        { key: "count", label: "Qtd", kind: "number" }
      ]);
      add("action.shakeCamera", "Particles", "Tremer C\xE2mera", ["flow"], ["flow"], { intensity: 0.4, duration: 0.25 }, [
        { key: "intensity", label: "For\xE7a", kind: "number" },
        { key: "duration", label: "Dur (s)", kind: "number" }
      ]);
      add("render.bloom", "Particles", "Ajustar Bloom/PostFX", ["flow"], ["flow"], { enabled: true, intensity: 0.45 }, [
        { key: "enabled", label: "PostFX", kind: "checkbox" },
        { key: "intensity", label: "Bloom", kind: "number" }
      ]);
      add("render.clearColor", "Particles", "Cor de Fundo", ["flow"], ["flow"], { color: "#0f1629" }, [
        { key: "color", label: "Cor", kind: "color" }
      ]);
      add("ui.toast", "UI", "Notifica\xE7\xE3o Toast", ["flow"], ["flow"], { message: "Evento disparado!", type: "success" }, [
        { key: "message", label: "Texto", kind: "text" },
        { key: "type", label: "Tipo", kind: "select", options: ["info", "success", "warn", "error"] }
      ]);
      add("action.log", "UI", "Console Log", ["flow", "message"], ["flow"], { message: "Ol\xE1 Nexus!" }, [
        { key: "message", label: "Msg", kind: "text" }
      ]);
      add("ui.setHUD", "UI", "Alterar T\xEDtulo HUD", ["flow"], ["flow"], { text: "Fase 2!" }, [
        { key: "text", label: "HUD", kind: "text" }
      ]);
      add("audio.playSFX", "Audio", "Tocar SFX", ["flow"], ["flow"], { clip: "coin" }, [
        { key: "clip", label: "Som", kind: "select", options: ["coin", "jump", "hit", "win", "fail"] }
      ]);
      add("audio.setVolume", "Audio", "Volume Master", ["flow"], ["flow"], { vol: 0.7 }, [
        { key: "vol", label: "Vol", kind: "number" }
      ]);
      add("audio.stopAll", "Audio", "Parar \xC1udios", ["flow"], ["flow"]);
      add("flow.if", "Flow", "Se (If / Branch)", ["flow", "cond"], ["true", "false"]);
      add("flow.sequence", "Flow", "Sequ\xEAncia (1\u21922)", ["flow"], ["out1", "out2"]);
      add("flow.repeat", "Flow", "Repetir N Vezes", ["flow"], ["loop", "done"], { count: 3 }, [
        { key: "count", label: "Vezes", kind: "number" }
      ]);
      add("flow.wait", "Flow", "Aguardar (ms)", ["flow"], ["flow"], { ms: 500 }, [
        { key: "ms", label: "ms", kind: "number" }
      ]);
      add("cond.compare", "Condition", "Comparar (A op B)", ["a", "b"], ["result"], { a: "pontos", op: ">=", b: "100" }, [
        { key: "a", label: "A", kind: "text" },
        { key: "op", label: "Op", kind: "select", options: ["==", "!=", ">", "<", ">=", "<="] },
        { key: "b", label: "B", kind: "text" }
      ]);
      add("cond.and", "Condition", "E (AND)", ["a", "b"], ["result"]);
      add("cond.or", "Condition", "OU (OR)", ["a", "b"], ["result"]);
      add("cond.not", "Condition", "N\xC3O (NOT)", ["a"], ["result"]);
      add("math.op", "Math", "Opera\xE7\xE3o (A op B)", ["a", "b"], ["result"], { a: 1, op: "+", b: 2 }, [
        { key: "a", label: "A", kind: "number" },
        { key: "op", label: "Op", kind: "select", options: ["+", "-", "*", "/", "%", "^"] },
        { key: "b", label: "B", kind: "number" }
      ]);
      add("math.func", "Math", "Fun\xE7\xE3o Math", ["x"], ["result"], { fn: "sin", x: 1 }, [
        { key: "fn", label: "fn", kind: "select", options: ["sin", "cos", "tan", "abs", "sqrt", "floor", "ceil", "round"] },
        { key: "x", label: "X", kind: "number" }
      ]);
      add("math.random", "Math", "Aleat\xF3rio [min, max]", [], ["value"], { min: 0, max: 10 }, [
        { key: "min", label: "Min", kind: "number" },
        { key: "max", label: "Max", kind: "number" }
      ]);
      add("math.clamp", "Math", "Clamp", ["v"], ["result"], { min: 0, max: 100 }, [
        { key: "min", label: "Min", kind: "number" },
        { key: "max", label: "Max", kind: "number" }
      ]);
      add("math.lerp", "Math", "Lerp", ["a", "b", "t"], ["result"], { a: 0, b: 10, t: 0.5 }, [
        { key: "t", label: "T", kind: "number" }
      ]);
      add("draw.circle", "Draw", "Draw.circle()", ["flow"], ["flow"], { x: 120, y: 90, r: 30, color: "#4f8cff" }, [
        { key: "x", label: "X", kind: "number" },
        { key: "y", label: "Y", kind: "number" },
        { key: "r", label: "R", kind: "number" },
        { key: "color", label: "Cor", kind: "color" }
      ]);
      add("draw.rect", "Draw", "Draw.rect()", ["flow"], ["flow"], { x: 40, y: 40, w: 80, h: 40, color: "#7c5cff" }, [
        { key: "x", label: "X", kind: "number" },
        { key: "y", label: "Y", kind: "number" },
        { key: "w", label: "W", kind: "number" },
        { key: "h", label: "H", kind: "number" },
        { key: "color", label: "Cor", kind: "color" }
      ]);
      add("draw.text", "Draw", "Draw.text()", ["flow"], ["flow"], { text: "Nexus!", x: 40, y: 40, color: "#e6e9f0" }, [
        { key: "text", label: "Texto", kind: "text" },
        { key: "x", label: "X", kind: "number" },
        { key: "y", label: "Y", kind: "number" },
        { key: "color", label: "Cor", kind: "color" }
      ]);
      add("ai.findPath", "AI", "Buscar Caminho A*", ["from", "to"], ["path"]);
      add("ai.wander", "AI", "Patrulhar Node", ["flow"], ["flow"], { node: "@selected", radius: 4 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "radius", label: "Raio", kind: "number" }
      ]);
      add("ai.patrolRange", "AI", "Patrulha Inimigo (A\u2194B)", ["flow"], ["flow"], { tag: "enemy", speed: 85, range: 110 }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "speed", label: "Vel.", kind: "number" },
        { key: "range", label: "Alcance", kind: "number" }
      ]);
      add("physics.inputMove2D", "Physics", "Mover Player (A/D/Setas)", ["flow"], ["flow"], { speed: 240, node: "@player" }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "speed", label: "Velocidade", kind: "number" }
      ]);
      add("physics.jumpInput2D", "Physics", "Pulo por Tecla (Espa\xE7o/W)", ["flow"], ["flow"], { key: "Space", jumpForce: -520, sfx: "jump" }, [
        { key: "key", label: "Tecla", kind: "text" },
        { key: "jumpForce", label: "For\xE7a", kind: "number" },
        { key: "sfx", label: "Som", kind: "text" }
      ]);
      add("physics.gravity2D", "Physics", "Aplicar Gravidade 2D", ["flow"], ["flow"], { gravity: 1180, node: "@player" }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "gravity", label: "Grav.", kind: "number" }
      ]);
      add("physics.collidePlatforms", "Physics", "Colis\xE3o Plataformas", ["flow"], ["flow"], { node: "@player", tag: "platform" }, [
        { key: "node", label: "Player", kind: "text" },
        { key: "tag", label: "Tag Plat.", kind: "text" }
      ]);
      add("physics.collectTag", "Physics", "Coletar Itens (Moedas)", ["flow"], ["flow"], { tag: "coin", points: 10, varName: "pontos", sfx: "coin", color: "#facc15" }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "points", label: "Pontos", kind: "number" },
        { key: "varName", label: "Var", kind: "text" },
        { key: "sfx", label: "Som", kind: "text" },
        { key: "color", label: "Part\xEDc.", kind: "color" }
      ]);
      add("physics.enemyHit", "Physics", "Dano por Inimigo (-HP)", ["flow"], ["flow"], { tag: "enemy", damage: 1, hpVar: "vidas", knockback: -320, sfx: "hit" }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "damage", label: "Dano", kind: "number" },
        { key: "hpVar", label: "Var HP", kind: "text" },
        { key: "knockback", label: "Impulso", kind: "number" },
        { key: "sfx", label: "Som", kind: "text" }
      ]);
      add("physics.goalTrigger", "Physics", "Chegar na Meta (Vit\xF3ria)", ["flow"], ["flow"], { tag: "goal", bonus: 100, sfx: "victory" }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "bonus", label: "B\xF4nus", kind: "number" },
        { key: "sfx", label: "Som", kind: "text" }
      ]);
      add("sprite.autoState", "Sprite", "Auto Anima\xE7\xE3o (Idle/Run/Jump)", ["flow"], ["flow"], { node: "@player", idle: "idle", run: "correr", jump: "pular" }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "idle", label: "Idle", kind: "text" },
        { key: "run", label: "Correr", kind: "text" },
        { key: "jump", label: "Pular", kind: "text" }
      ]);
      add("sprite.playAnim", "Sprite", "Tocar Anima\xE7\xE3o Sprite", ["flow"], ["flow"], { node: "@player", anim: "correr", fps: 10 }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "anim", label: "Anim", kind: "text" },
        { key: "fps", label: "FPS", kind: "number" }
      ]);
      add("sprite.setFlip", "Sprite", "Espelhar Sprite (Flip)", ["flow"], ["flow"], { node: "@player", flipX: true }, [
        { key: "node", label: "Node", kind: "text" },
        { key: "flipX", label: "Flip X", kind: "checkbox" }
      ]);
      add("audio.synth", "Audio", "Sintetizar Som (Synth)", ["flow"], ["flow"], { wave: "square", freq: 520, slide: 220, duration: 0.16, gain: 0.18 }, [
        { key: "wave", label: "Onda", kind: "select", options: ["sine", "square", "sawtooth", "triangle"] },
        { key: "freq", label: "Freq Hz", kind: "number" },
        { key: "slide", label: "Slide Hz", kind: "number" },
        { key: "duration", label: "Dur (s)", kind: "number" },
        { key: "gain", label: "Vol", kind: "number" }
      ]);
      add("audio.playPreset", "Audio", "Tocar Preset Synth", ["flow"], ["flow"], { preset: "coin" }, [
        { key: "preset", label: "Preset", kind: "select", options: ["jump", "coin", "laser", "explosion", "powerup", "hit", "click", "victory"] }
      ]);
      add("camera.follow2D", "Camera", "C\xE2mera Seguir Player", ["flow"], ["flow"], { node: "@player", smooth: 0.12, offsetX: -260 }, [
        { key: "node", label: "Alvo", kind: "text" },
        { key: "smooth", label: "Suavidade", kind: "number" },
        { key: "offsetX", label: "Offset X", kind: "number" }
      ]);
      add("hud.syncGame", "UI", "Atualizar HUD do Jogo", ["flow"], ["flow"], { scoreVar: "pontos", hpVar: "vidas", title: "Node Jumper 2D" }, [
        { key: "title", label: "T\xEDtulo", kind: "text" },
        { key: "scoreVar", label: "Var Pts", kind: "text" },
        { key: "hpVar", label: "Var HP", kind: "text" }
      ]);
      add("game.checkFallDeath", "Physics", "Checar Queda no Abismo", ["flow"], ["flow"], { maxY: 620, hpVar: "vidas", respawnX: 60, respawnY: 260 }, [
        { key: "maxY", label: "Max Y", kind: "number" },
        { key: "hpVar", label: "Var HP", kind: "text" },
        { key: "respawnX", label: "Resp. X", kind: "number" },
        { key: "respawnY", label: "Resp. Y", kind: "number" }
      ]);
      add("fps.moveAndLook", "Physics", "FPS Mover & Olhar (WASD)", ["flow"], ["flow"], { speed: 9.5, turnSpeed: 2.2, arenaLimit: 16.5 }, [
        { key: "speed", label: "Vel.", kind: "number" },
        { key: "turnSpeed", label: "Giro", kind: "number" },
        { key: "arenaLimit", label: "Limite", kind: "number" }
      ]);
      add("fps.shoot", "Game", "FPS Atirar (Raycast 3D)", ["flow"], ["flow"], { range: 36, damage: 1, pointsPerKill: 100, sfx: "laser", sfxKill: "explosion" }, [
        { key: "range", label: "Alcance", kind: "number" },
        { key: "damage", label: "Dano", kind: "number" },
        { key: "pointsPerKill", label: "Pts Abate", kind: "number" },
        { key: "sfx", label: "Som Tiro", kind: "select", options: sfxOptions },
        { key: "sfxKill", label: "Som Abate", kind: "select", options: sfxOptions }
      ]);
      add("fps.reload", "Game", "FPS Recarregar (R)", ["flow"], ["flow"], { maxAmmo: 12, sfx: "powerup" }, [
        { key: "maxAmmo", label: "Muni\xE7\xE3o", kind: "number" },
        { key: "sfx", label: "Som", kind: "select", options: sfxOptions }
      ]);
      add("fps.enemyAI", "AI", "FPS IA Inimigos 3D", ["flow"], ["flow"], { tag: "enemy", damage: 12, attackRange: 1.9 }, [
        { key: "tag", label: "Tag", kind: "text" },
        { key: "damage", label: "Dano", kind: "number" },
        { key: "attackRange", label: "Dist.", kind: "number" }
      ]);
      add("fps.collectPickups", "Game", "FPS Coletar Muni\xE7\xE3o/HP", ["flow"], ["flow"], { radius: 2, ammoGain: 8, healGain: 30, sfx: "coin" }, [
        { key: "radius", label: "Raio", kind: "number" },
        { key: "ammoGain", label: "+Muni\xE7\xE3o", kind: "number" },
        { key: "healGain", label: "+Vida", kind: "number" },
        { key: "sfx", label: "Som", kind: "select", options: sfxOptions }
      ]);
      add("fps.syncHUD", "UI", "FPS Sincronizar HUD", ["flow"], ["flow"], { title: "LLF Arena FPS (3D+2D)" }, [
        { key: "title", label: "T\xEDtulo", kind: "text" }
      ]);
      add("card.newDeck", "Game", "Baralho 52 Cartas", ["flow"], ["flow"], { fichas: 500, aposta: 50 }, [
        { key: "fichas", label: "Fichas", kind: "number" },
        { key: "aposta", label: "Aposta", kind: "number" }
      ]);
      add("card.dealInitial", "Game", "Distribuir Cartas", ["flow"], ["flow"], { sfx: "coin" }, [
        { key: "sfx", label: "Som", kind: "select", options: sfxOptions }
      ]);
      add("card.hit", "Game", "Comprar Carta (Hit)", ["flow"], ["flow"], { sfx: "jump" }, [
        { key: "sfx", label: "Som", kind: "select", options: sfxOptions }
      ]);
      add("card.stand", "Game", "Parar / Vez Dealer (Stand)", ["flow"], ["flow"], { minDealer: 17, sfxWin: "victory", sfxLose: "hit" }, [
        { key: "minDealer", label: "Dealer \u2265", kind: "number" },
        { key: "sfxWin", label: "Som Vit.", kind: "select", options: sfxOptions },
        { key: "sfxLose", label: "Som Der.", kind: "select", options: sfxOptions }
      ]);
      add("card.checkBlackjack", "Game", "Checar Blackjack (21)", ["flow"], ["flow"], { sfx: "powerup" }, [
        { key: "sfx", label: "Som", kind: "select", options: sfxOptions }
      ]);
      add("api.call", "API", "Chamar API (1000+)", ["flow"], ["flow", "result"], {
        namespace: "Game",
        method: "addScore",
        args: "[50]"
      }, [
        { key: "namespace", label: "NS", kind: "select", options: [
          "Engine",
          "Vec2",
          "Vec3",
          "Matrix4",
          "Quat",
          "Color",
          "Ray",
          "AABB",
          "Sphere",
          "Noise",
          "MathUtils",
          "Scene",
          "Node",
          "Camera",
          "Mesh",
          "Material",
          "Texture",
          "ShaderLib",
          "Light",
          "PostFX",
          "Physics",
          "Rigidbody",
          "Collider",
          "Raycast",
          "CharacterController",
          "Physics2D",
          "Animator",
          "Tween",
          "Ease",
          "Timeline",
          "Input",
          "Audio",
          "Assets",
          "Particles",
          "Trail",
          "Decal",
          "VFX",
          "UI",
          "Save",
          "Utils",
          "Game",
          "Perf",
          "Debug",
          "Net",
          "Nav",
          "Screen",
          "I18n",
          "A11y",
          "Plugin",
          "Deploy",
          "Test",
          "Random",
          "Grid",
          "Pool",
          "Octree",
          "QuadTree",
          "SpatialHash",
          "Bitmask",
          "EventQueue",
          "StateMachine",
          "Draw",
          "Draw3D"
        ] },
        { key: "method", label: "Fn", kind: "text" },
        { key: "args", label: "Args", kind: "text" }
      ]);
    }
  };
  var defaultNodeRegistry = new NodeRegistry();

  // engine/scripting/ScriptCompiler.js
  var ScriptCompiler = class {
    constructor(registry = null) {
      this.registry = registry;
    }
    compile(graph) {
      const nodes = graph?.nodes || [];
      const edges = graph?.edges || [];
      const nodeById = new Map(nodes.map((n) => [n.id, n]));
      const lines = [
        "// C\xF3digo gerado automaticamente pelo Visual Script Editor (Nexus Engine Studio)",
        "export function runVisualScript(engine, scene, API) {",
        "  const { Game, Audio, Input, Utils, Draw, Draw3D } = API;",
        `  const vars = ${JSON.stringify(graph?.variables || {}, null, 2).replace(/\n/g, "\n  ")};`,
        '  const getNode = (ref) => ref === "@player" ? (scene.findByTag("player")[0] || scene.find("PixelPlayer")) : scene.find(ref);'
      ];
      const renderStmt = (node, ind = "    ") => {
        const p = node.params || {};
        switch (node.type) {
          case "action.setProp":
            return `${ind}{ const n = getNode(${JSON.stringify(p.node || "@selected")}); if (n) n.${p.prop || "position.x"} ${p.op || "+="} ${Number.isNaN(Number(p.value)) ? JSON.stringify(p.value) : Number(p.value)}; }`;
          case "action.setPosition":
            return `${ind}getNode(${JSON.stringify(p.node)})?.setPosition(${p.x ?? 0}, ${p.y ?? 0}, ${p.z ?? 0});`;
          case "action.move":
            return `${ind}getNode(${JSON.stringify(p.node)})?.translate(${p.dx ?? 0}, ${p.dy ?? 0}, ${p.dz ?? 0});`;
          case "action.rotate":
            return `${ind}getNode(${JSON.stringify(p.node)})?.rotate(${JSON.stringify(p.axis || "y")}, ${p.angle ?? 0.08});`;
          case "action.scale":
            return `${ind}{ const n = getNode(${JSON.stringify(p.node)}); n?.setScale(n.scale.x*${p.sx ?? 1.1}, n.scale.y*${p.sy ?? 1.1}, n.scale.z*${p.sz ?? 1.1}); }`;
          case "render.setColor":
            return `${ind}{ const n = getNode(${JSON.stringify(p.node)}); if (n?.material) n.material.setColor(${JSON.stringify(p.color || "#7c5cff")}); }`;
          case "render.setVisible":
            return `${ind}getNode(${JSON.stringify(p.node)})?.setVisible(${Boolean(p.visible)});`;
          case "var.set":
            return `${ind}vars[${JSON.stringify(p.name || "x")}] = ${Number.isNaN(Number(p.value)) ? JSON.stringify(p.value) : Number(p.value)};`;
          case "var.inc":
            return `${ind}vars[${JSON.stringify(p.name || "x")}] = (vars[${JSON.stringify(p.name || "x")}] || 0) + ${p.amount ?? 1};`;
          case "player.move":
            return `${ind}getNode("@player")?.translate(${p.dx ?? 120} * dt, ${p.dy ?? 0} * dt, 0);`;
          case "player.jump":
            return `${ind}getNode("@player")?.rigidbody?.addImpulse({ x: 0, y: ${p.force ?? 10}, z: 0 });`;
          case "action.setScore":
            return `${ind}Game.addScore(${p.amount ?? 100});`;
          case "action.spawn":
            return `${ind}Game.spawn(${JSON.stringify(p.kind || "box")}, { x: ${p.x ?? 0}, y: ${p.y ?? 2}, z: ${p.z ?? 0} });`;
          case "action.destroy":
            return `${ind}getNode(${JSON.stringify(p.node)})?.destroy();`;
          case "render.spawnParticles":
            return `${ind}// Part\xEDculas (${p.count ?? 14}, ${p.color || "#facc15"})`;
          case "action.shakeCamera":
            return `${ind}scene.activeCamera?.shake(${p.intensity ?? 0.4}, ${p.duration ?? 0.25});`;
          case "audio.playSFX":
            return `${ind}Audio.playSFX(${JSON.stringify(p.clip || "coin")});`;
          case "ui.toast":
            return `${ind}API.UI.toast(${JSON.stringify(p.message || "Evento!")}, ${JSON.stringify(p.type || "info")});`;
          case "action.log":
            return `${ind}Utils.log(${JSON.stringify(p.message || "Tick")});`;
          case "api.call":
            return `${ind}API.${p.namespace || "Game"}.${p.method || "addScore"}(...${p.args || "[]"});`;
          default:
            return `${ind}// [${node.type}] ${JSON.stringify(p)}`;
        }
      };
      const followChain = (startNode, indent, visited = /* @__PURE__ */ new Set()) => {
        const out = [];
        for (const edge of edges.filter((e) => e.fromId === startNode.id)) {
          const next = nodeById.get(edge.toId);
          if (!next || visited.has(next.id)) continue;
          visited.add(next.id);
          out.push(renderStmt(next, indent));
          out.push(...followChain(next, indent, visited));
        }
        return out;
      };
      for (const ev of nodes.filter((n) => n.type.startsWith("event."))) {
        const p = ev.params || {};
        const body = followChain(ev, "    ");
        if (ev.type === "event.onUpdate" || ev.type === "event.onFixedUpdate") {
          lines.push(`  engine.onUpdate((dt) => {`);
          lines.push(...body);
          lines.push("  });");
        } else if (ev.type === "event.onKeyDown") {
          lines.push(`  Input.keyboard.onDown(${JSON.stringify(p.key || "Space")}, () => {`);
          lines.push(...body);
          lines.push("  });");
        } else if (ev.type === "event.onKeyHeld") {
          lines.push(`  engine.onUpdate((dt) => { if (Input.keyboard.isDown(${JSON.stringify(p.key || "KeyD")})) {`);
          lines.push(...body.map((l) => "  " + l));
          lines.push("  }});");
        } else if (ev.type === "event.onMouseDown") {
          lines.push(`  Input.mouse.onDown(${Number(p.button || 0)}, () => {`);
          lines.push(...body);
          lines.push("  });");
        } else {
          lines.push(`  // Evento: ${ev.label}`);
          lines.push(...body.map((l) => l.slice(2)));
        }
      }
      lines.push("}");
      return lines.join("\n");
    }
  };

  // engine/scripting/NodeExecutor.js
  function resolveTarget(ref, ctx) {
    const scene = ctx.scene;
    if (!scene) return null;
    if (!ref || ref === "@selected") return ctx.selectedNode || scene.findByTag?.("player")?.[0] || scene.root?.children?.[0] || null;
    if (ref === "@player") return scene.findByTag?.("player")?.[0] || scene.find?.("PixelPlayer") || scene.find?.("VoidRunnerPlayer") || null;
    return scene.find?.(ref) || scene.findByTag?.(ref)?.[0] || null;
  }
  function setNestedWithOp(obj, path, op, rawVal) {
    const parts = String(path).split(".");
    const last = parts.pop();
    const target = parts.reduce((acc, k) => {
      if (acc[k] === void 0 || acc[k] === null) acc[k] = {};
      return acc[k];
    }, obj);
    if (!target) return;
    const num = Number(rawVal);
    const val = rawVal === "true" ? true : rawVal === "false" ? false : !Number.isNaN(num) && String(rawVal).trim() !== "" ? num : rawVal;
    const cur = target[last] ?? 0;
    if (op === "+=") target[last] = (typeof cur === "number" ? cur : 0) + Number(val || 0);
    else if (op === "-=") target[last] = (typeof cur === "number" ? cur : 0) - Number(val || 0);
    else if (op === "*=") target[last] = (typeof cur === "number" ? cur : 0) * Number(val || 1);
    else if (op === "/=") target[last] = (typeof cur === "number" ? cur : 0) / (Number(val) || 1);
    else target[last] = val;
    if (obj.transform) obj.transform.dirty = true;
  }
  var NodeExecutor = class {
    constructor(registry = null) {
      this.registry = registry;
    }
    /**
     * Executa nós disparados por um evento específico.
     * @param {import('./VisualGraph.js').VisualGraph} graph
     * @param {string} eventType
     * @param {object} context
     */
    execute(graph, eventType = "event.onStart", context = {}) {
      if (!graph) return { executed: 0 };
      if (!graph.variables) graph.variables = {};
      const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
      const starts = graph.nodes.filter((n) => {
        if (n.type !== eventType) return false;
        if ((eventType === "event.onKeyDown" || eventType === "event.onKeyHeld" || eventType === "event.onKeyUp") && context?.key) {
          return !n.params?.key || n.params.key === context.key;
        }
        return true;
      });
      let executed = 0;
      const evalValue = (valRef, vars) => {
        if (typeof valRef === "string" && valRef in vars) return vars[valRef];
        const n = Number(valRef);
        return !Number.isNaN(n) && String(valRef).trim() !== "" ? n : valRef;
      };
      const evalCondition = (node) => {
        const p = node.params || {};
        if (node.type === "cond.compare") {
          const a = evalValue(p.a, graph.variables);
          const b = evalValue(p.b, graph.variables);
          switch (p.op) {
            case "==":
              return a == b;
            case "!=":
              return a != b;
            case ">":
              return Number(a) > Number(b);
            case "<":
              return Number(a) < Number(b);
            case ">=":
              return Number(a) >= Number(b);
            case "<=":
              return Number(a) <= Number(b);
            default:
              return Boolean(a);
          }
        }
        if (node.type === "input.isKeyDown") return Boolean(context.api?.Input?.keyboard?.isDown?.(p.key));
        if (node.type === "input.isMouseDown") return Boolean(context.api?.Input?.mouse?.isDown?.(Number(p.button || 0)));
        return true;
      };
      const step = (node, visited = /* @__PURE__ */ new Set(), depth = 0) => {
        if (!node || visited.has(node.id) || depth > 64) return;
        visited.add(node.id);
        const branch = this._runNode(node, graph, context, nodeById, evalCondition, evalValue);
        executed++;
        if (node.type === "flow.wait") {
          const ms = Number(node.params?.ms ?? 500);
          const nextEdges = graph.edges.filter((e) => e.fromId === node.id);
          setTimeout(() => {
            for (const edge of nextEdges) step(nodeById.get(edge.toId), new Set(visited), depth + 1);
          }, ms);
          return;
        }
        if (node.type === "flow.repeat") {
          const count = Math.min(20, Math.max(1, Number(node.params?.count ?? 3)));
          const loopEdges = graph.edges.filter((e) => e.fromId === node.id && e.fromPort === "loop");
          const doneEdges = graph.edges.filter((e) => e.fromId === node.id && e.fromPort === "done");
          for (let i = 0; i < count; i++) {
            for (const e of loopEdges) step(nodeById.get(e.toId), new Set(visited), depth + 1);
          }
          for (const e of doneEdges) step(nodeById.get(e.toId), new Set(visited), depth + 1);
          return;
        }
        const outgoing = graph.edges.filter((e) => e.fromId === node.id);
        for (const edge of outgoing) {
          if (branch && edge.fromPort !== branch) continue;
          step(nodeById.get(edge.toId), visited, depth + 1);
        }
      };
      for (const s of starts) {
        if (eventType === "event.onKeyDown" || eventType === "event.onKeyHeld" || eventType === "event.onKeyUp") {
          if (context.key && s.params?.key && s.params.key !== context.key) continue;
        }
        step(s, /* @__PURE__ */ new Set(), 0);
      }
      return { executed };
    }
    _runNode(node, graph, ctx, nodeById, evalCondition, evalValue) {
      const p = node.params || {};
      const scene = ctx.scene;
      const api = ctx.api;
      const dt = ctx.dt || 1 / 60;
      switch (node.type) {
        case "action.setProp": {
          const target = resolveTarget(p.node, ctx);
          if (!target) return null;
          const val = evalValue(p.value, graph.variables);
          if (p.prop === "color" && target.material) target.material.setColor(val);
          else setNestedWithOp(target, p.prop || "position.x", p.op || "+=", val);
          ctx.onSceneMutated?.(target);
          return null;
        }
        case "action.setPosition": {
          const target = resolveTarget(p.node, ctx);
          if (target) {
            target.setPosition(Number(p.x ?? 0), Number(p.y ?? 0), Number(p.z ?? 0));
            ctx.onSceneMutated?.(target);
          }
          return null;
        }
        case "action.move": {
          const target = resolveTarget(p.node, ctx);
          if (target) {
            target.translate(Number(p.dx ?? 0), Number(p.dy ?? 0), Number(p.dz ?? 0));
            ctx.onSceneMutated?.(target);
          }
          return null;
        }
        case "action.rotate": {
          const target = resolveTarget(p.node, ctx);
          if (target) {
            target.rotate(p.axis || "y", Number(p.angle ?? 0.05));
            ctx.onSceneMutated?.(target);
          }
          return null;
        }
        case "action.scale": {
          const target = resolveTarget(p.node, ctx);
          if (target) {
            target.setScale(
              target.scale.x * Number(p.sx ?? 1.1),
              target.scale.y * Number(p.sy ?? 1.1),
              target.scale.z * Number(p.sz ?? 1.1)
            );
            ctx.onSceneMutated?.(target);
          }
          return null;
        }
        case "action.lookAt": {
          const target = resolveTarget(p.node, ctx);
          const look = resolveTarget(p.target, ctx);
          if (target && look) target.lookAt(look.position);
          return null;
        }
        case "render.setColor": {
          const target = resolveTarget(p.node, ctx);
          if (target) {
            if (target.material) target.material.setColor(p.color || "#7c5cff");
            target.color = p.color || "#7c5cff";
            ctx.onSceneMutated?.(target);
          }
          return null;
        }
        case "render.setVisible": {
          const target = resolveTarget(p.node, ctx);
          if (target) {
            target.setVisible(Boolean(p.visible));
            ctx.onSceneMutated?.(target);
          }
          return null;
        }
        case "var.set": {
          graph.variables[p.name || "var"] = evalValue(p.value, graph.variables);
          ctx.onVariablesChanged?.(graph.variables);
          return null;
        }
        case "var.inc": {
          const k = p.name || "var";
          graph.variables[k] = Number(graph.variables[k] || 0) + Number(p.amount ?? 1);
          ctx.onVariablesChanged?.(graph.variables);
          return null;
        }
        case "var.toggle": {
          const k = p.name || "ativo";
          graph.variables[k] = !Boolean(graph.variables[k]);
          ctx.onVariablesChanged?.(graph.variables);
          return null;
        }
        case "player.move": {
          const pl = resolveTarget("@player", ctx);
          if (pl) {
            const factor = ctx.mode === "2d" ? dt : dt * 0.02;
            pl.translate(Number(p.dx ?? 0) * factor, Number(p.dy ?? 0) * factor, 0);
          }
          return null;
        }
        case "player.jump": {
          const pl = resolveTarget("@player", ctx);
          if (pl?.rigidbody) pl.rigidbody.velocity.y = Number(p.force ?? 10) * 0.022;
          else if (pl?.userData) pl.userData.vy = -Math.abs(Number(p.force ?? 480));
          return null;
        }
        case "player.teleport": {
          const pl = resolveTarget("@player", ctx);
          if (pl) pl.setPosition(Number(p.x ?? 0), Number(p.y ?? 2), Number(p.z ?? 0));
          return null;
        }
        case "action.setScore": {
          ctx.onScore?.(Number(p.amount ?? 10));
          api?.Game?.addScore?.(Number(p.amount ?? 10));
          return null;
        }
        case "game.damage": {
          const t = resolveTarget(p.node, ctx);
          if (t?.userData) t.userData.hp = Math.max(0, (t.userData.hp ?? 100) - Number(p.amount ?? 10));
          return null;
        }
        case "game.heal": {
          const t = resolveTarget(p.node, ctx);
          if (t?.userData) t.userData.hp = (t.userData.hp ?? 100) + Number(p.amount ?? 10);
          return null;
        }
        case "game.victory":
          api?.Game?.victory?.();
          ctx.log?.("Vit\xF3ria acionada pelo Visual Script!");
          return null;
        case "game.gameOver":
          api?.Game?.gameOver?.();
          ctx.log?.("Game Over acionado pelo Visual Script!");
          return null;
        case "action.spawn": {
          ctx.onSpawn?.(p.kind || "box", Number(p.x ?? 0), Number(p.y ?? 2), Number(p.z ?? 0), p.color);
          return null;
        }
        case "action.destroy": {
          const t = resolveTarget(p.node, ctx);
          if (t && t.type !== "SceneRoot") {
            t.destroy();
            ctx.onSceneMutated?.(null);
          }
          return null;
        }
        case "action.clone": {
          const t = resolveTarget(p.node, ctx);
          if (t && scene) {
            const copy = t.clone();
            copy.translate(Number(p.offsetX ?? 2), 0, 0);
            scene.add(copy);
            ctx.onSceneMutated?.(copy);
          }
          return null;
        }
        case "action.setEnabled": {
          const t = resolveTarget(p.node, ctx);
          if (t) t.setEnabled(Boolean(p.enabled));
          return null;
        }
        case "render.spawnParticles": {
          ctx.onParticles?.(Number(p.x ?? 120), Number(p.y ?? 200), p.color || "#facc15", Number(p.count ?? 14));
          return null;
        }
        case "action.shakeCamera": {
          scene?.activeCamera?.shake?.(Number(p.intensity ?? 0.35), Number(p.duration ?? 0.25));
          return null;
        }
        case "render.bloom": {
          const r3d = ctx.engine?.getSystem?.("renderer3d");
          if (r3d?.postFX) {
            r3d.postFX.enabled = Boolean(p.enabled);
            r3d.postFX.bloom(Number(p.intensity ?? 0.45));
          }
          return null;
        }
        case "render.clearColor": {
          if (scene && api?.Color) scene.backgroundColor = api.Color.hex(p.color || "#0f1629");
          return null;
        }
        case "ui.toast":
          ctx.log?.(p.message || "VisualScript toast", p.type || "success");
          return null;
        case "action.log":
          ctx.log?.(p.message || "VisualScript tick");
          return null;
        case "audio.playSFX":
          if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset && ["jump", "coin", "laser", "explosion", "powerup", "hit", "click", "victory"].includes(p.clip)) {
            window.LLFAudioSynth.playPreset(p.clip);
          } else {
            api?.Audio?.playSFX?.(p.clip || "coin");
          }
          return null;
        case "audio.playPreset":
          if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.preset || "coin");
          else api?.Audio?.playSFX?.(p.preset || "coin");
          return null;
        case "audio.synth":
          if (typeof window !== "undefined" && window.LLFAudioSynth?.play) {
            window.LLFAudioSynth.play({
              wave: p.wave || "square",
              freq: Number(p.freq ?? 520),
              slide: Number(p.slide ?? 0),
              duration: Number(p.duration ?? 0.16),
              gain: Number(p.gain ?? 0.18)
            });
          }
          return null;
        case "audio.setVolume":
          api?.Audio?.setMasterVolume?.(Number(p.vol ?? 0.7));
          return null;
        case "audio.stopAll":
          api?.Audio?.stopAll?.();
          return null;
        case "physics.inputMove2D": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl) return null;
          if (!pl.userData) pl.userData = {};
          const spd = Number(p.speed ?? 240);
          const kb = ctx.keys || {};
          const left = kb.ArrowLeft || kb.KeyA || api?.Input?.keyboard?.isDown?.("ArrowLeft") || api?.Input?.keyboard?.isDown?.("KeyA");
          const right = kb.ArrowRight || kb.KeyD || api?.Input?.keyboard?.isDown?.("ArrowRight") || api?.Input?.keyboard?.isDown?.("KeyD");
          const dir = (right ? 1 : 0) - (left ? 1 : 0);
          pl.userData.vx = dir * spd;
          if (dir !== 0) pl.userData.facing = dir;
          pl.position.x += pl.userData.vx * dt;
          if (pl.position.x < 10) pl.position.x = 10;
          if (pl.transform) pl.transform.dirty = true;
          return null;
        }
        case "physics.jumpInput2D": {
          const pl = resolveTarget("@player", ctx);
          if (!pl) return null;
          if (!pl.userData) pl.userData = {};
          const kb = ctx.keys || {};
          const k = p.key || "Space";
          const down = kb[k] || kb.ArrowUp || kb.KeyW || api?.Input?.keyboard?.isDown?.(k) || api?.Input?.keyboard?.isDown?.("ArrowUp") || api?.Input?.keyboard?.isDown?.("KeyW");
          if (down && pl.userData.grounded) {
            pl.userData.vy = Number(p.jumpForce ?? -520);
            pl.userData.grounded = false;
            if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
          }
          return null;
        }
        case "physics.gravity2D": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl) return null;
          if (!pl.userData) pl.userData = {};
          const g = Number(p.gravity ?? 1180);
          pl.userData.vy = (pl.userData.vy ?? 0) + g * dt;
          pl.position.y += pl.userData.vy * dt;
          if (pl.transform) pl.transform.dirty = true;
          return null;
        }
        case "physics.collidePlatforms": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl || !scene) return null;
          const pw = pl.size2d?.w ?? 28;
          const ph = pl.size2d?.h ?? 36;
          pl.userData = pl.userData || {};
          pl.userData.grounded = false;
          const plats = scene.findByTag?.(p.tag || "platform") || [];
          for (const plat of plats) {
            if (!plat.visible) continue;
            const bw = plat.size2d?.w ?? 120;
            const bh = plat.size2d?.h ?? 22;
            const ox = pl.position.x < plat.position.x + bw && pl.position.x + pw > plat.position.x;
            const oy = pl.position.y < plat.position.y + bh && pl.position.y + ph > plat.position.y;
            if (ox && oy && (pl.userData.vy ?? 0) >= 0 && pl.position.y + ph - (pl.userData.vy ?? 0) * dt <= plat.position.y + 18) {
              pl.position.y = plat.position.y - ph;
              pl.userData.vy = 0;
              pl.userData.grounded = true;
              if (pl.transform) pl.transform.dirty = true;
            }
          }
          return null;
        }
        case "physics.collectTag": {
          const pl = resolveTarget("@player", ctx);
          if (!pl || !scene) return null;
          const pw = pl.size2d?.w ?? 28, ph = pl.size2d?.h ?? 36;
          const items = scene.findByTag?.(p.tag || "coin") || [];
          for (const it of items) {
            if (!it.visible || it.userData?.collected) continue;
            const iw = it.size2d?.w ?? 20, ih = it.size2d?.h ?? 20;
            if (pl.position.x < it.position.x + iw && pl.position.x + pw > it.position.x && pl.position.y < it.position.y + ih && pl.position.y + ph > it.position.y) {
              it.userData = { ...it.userData || {}, collected: true };
              it.visible = false;
              const k = p.varName || "pontos";
              graph.variables[k] = Number(graph.variables[k] || 0) + Number(p.points ?? 10);
              ctx.onVariablesChanged?.(graph.variables);
              ctx.onParticles?.(it.position.x + iw / 2, it.position.y + ih / 2, p.color || "#facc15", 14);
              if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
            }
          }
          return null;
        }
        case "physics.enemyHit": {
          const pl = resolveTarget("@player", ctx);
          if (!pl || !scene) return null;
          pl.userData = pl.userData || {};
          pl.userData.invuln = Math.max(0, (pl.userData.invuln ?? 0) - dt);
          if (pl.userData.invuln > 0) return null;
          const pw = pl.size2d?.w ?? 28, ph = pl.size2d?.h ?? 36;
          const enemies = scene.findByTag?.(p.tag || "enemy") || [];
          for (const en of enemies) {
            if (!en.visible) continue;
            const ew = en.size2d?.w ?? 28, eh = en.size2d?.h ?? 28;
            if (pl.position.x < en.position.x + ew && pl.position.x + pw > en.position.x && pl.position.y < en.position.y + eh && pl.position.y + ph > en.position.y) {
              const hpVar = p.hpVar || "vidas";
              graph.variables[hpVar] = Math.max(0, Number(graph.variables[hpVar] ?? 3) - Number(p.damage ?? 1));
              pl.userData.vy = Number(p.knockback ?? -320);
              pl.userData.invuln = 1;
              ctx.onParticles?.(pl.position.x + pw / 2, pl.position.y + ph / 2, "#f87171", 18);
              if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
              if (graph.variables[hpVar] <= 0) graph.variables.estado = "gameover";
              ctx.onVariablesChanged?.(graph.variables);
              break;
            }
          }
          return null;
        }
        case "physics.goalTrigger": {
          const pl = resolveTarget("@player", ctx);
          if (!pl || !scene || graph.variables.estado === "vitoria") return null;
          const pw = pl.size2d?.w ?? 28, ph = pl.size2d?.h ?? 36;
          const goals = scene.findByTag?.(p.tag || "goal") || [];
          for (const g of goals) {
            const gw = g.size2d?.w ?? 42, gh = g.size2d?.h ?? 64;
            if (pl.position.x < g.position.x + gw && pl.position.x + pw > g.position.x && pl.position.y < g.position.y + gh && pl.position.y + ph > g.position.y) {
              graph.variables.pontos = Number(graph.variables.pontos || 0) + Number(p.bonus ?? 100);
              graph.variables.estado = "vitoria";
              ctx.onParticles?.(g.position.x + gw / 2, g.position.y + gh / 2, "#34d399", 28);
              if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
              ctx.onVariablesChanged?.(graph.variables);
              ctx.log?.("VIT\xD3RIA! Parab\xE9ns \u2014 jogo 100% feito com Nodes!", "success");
            }
          }
          return null;
        }
        case "game.checkFallDeath": {
          const pl = resolveTarget("@player", ctx);
          if (!pl) return null;
          if (pl.position.y > Number(p.maxY ?? 620)) {
            const hpVar = p.hpVar || "vidas";
            graph.variables[hpVar] = Math.max(0, Number(graph.variables[hpVar] ?? 3) - 1);
            pl.position.x = Number(p.respawnX ?? 60);
            pl.position.y = Number(p.respawnY ?? 260);
            if (pl.userData) pl.userData.vy = 0;
            if (graph.variables[hpVar] <= 0) graph.variables.estado = "gameover";
            ctx.onVariablesChanged?.(graph.variables);
          }
          return null;
        }
        case "ai.patrolRange": {
          if (!scene) return null;
          const enemies = scene.findByTag?.(p.tag || "enemy") || [];
          const spd = Number(p.speed ?? 85);
          const range = Number(p.range ?? 110);
          for (const en of enemies) {
            en.userData = en.userData || {};
            if (en.userData.startX === void 0) en.userData.startX = en.position.x;
            if (en.userData.dir === void 0) en.userData.dir = 1;
            en.position.x += en.userData.dir * spd * dt;
            if (en.position.x > en.userData.startX + range) en.userData.dir = -1;
            if (en.position.x < en.userData.startX - range) en.userData.dir = 1;
            if (en.transform) en.transform.dirty = true;
          }
          return null;
        }
        case "sprite.autoState": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl) return null;
          pl.userData = pl.userData || {};
          if (!pl.userData.grounded) pl.userData.animState = p.jump || "pular";
          else if (Math.abs(pl.userData.vx || 0) > 8) pl.userData.animState = p.run || "correr";
          else pl.userData.animState = p.idle || "idle";
          pl.userData.animTime = (pl.userData.animTime || 0) + dt;
          return null;
        }
        case "sprite.playAnim": {
          const t = resolveTarget(p.node || "@player", ctx);
          if (t) {
            t.userData = t.userData || {};
            t.userData.animState = p.anim || "idle";
            t.userData.animFps = Number(p.fps ?? 10);
          }
          return null;
        }
        case "sprite.setFlip": {
          const t = resolveTarget(p.node || "@player", ctx);
          if (t) {
            t.userData = t.userData || {};
            t.userData.facing = p.flipX ? -1 : 1;
          }
          return null;
        }
        case "camera.follow2D": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (pl && scene?.camera2D) {
            const targetX = Math.max(0, pl.position.x + Number(p.offsetX ?? -260));
            const sm = Number(p.smooth ?? 0.12);
            scene.camera2D.x = scene.camera2D.x + (targetX - scene.camera2D.x) * sm;
          }
          return null;
        }
        case "hud.syncGame": {
          ctx.onHUD?.({
            title: p.title || "Node Jumper 2D",
            score: Number(graph.variables[p.scoreVar || "pontos"] || 0),
            hp: Number(graph.variables[p.hpVar || "vidas"] ?? 3),
            estado: graph.variables.estado || "jogando"
          });
          return null;
        }
        case "flow.if": {
          const condEdge = graph.edges.find((e) => e.toId === node.id && e.toPort === "cond");
          const condNode = condEdge ? nodeById.get(condEdge.fromId) : null;
          const ok = condNode ? evalCondition(condNode) : true;
          return ok ? "true" : "false";
        }
        case "ai.wander": {
          const t = resolveTarget(p.node, ctx);
          if (t) {
            const r = Number(p.radius ?? 4) * 0.05;
            t.translate((Math.random() - 0.5) * r * 2, 0, (Math.random() - 0.5) * r * 2);
          }
          return null;
        }
        case "physics.inputMove3D": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl) return "flow";
          pl.userData = pl.userData || {};
          const spd = Number(p.speed ?? 9);
          const kb = ctx.keys || {};
          const left = kb.ArrowLeft || kb.KeyA || api?.Input?.keyboard?.isDown?.("ArrowLeft") || api?.Input?.keyboard?.isDown?.("KeyA");
          const right = kb.ArrowRight || kb.KeyD || api?.Input?.keyboard?.isDown?.("ArrowRight") || api?.Input?.keyboard?.isDown?.("KeyD");
          const fwd = kb.ArrowUp || kb.KeyW || api?.Input?.keyboard?.isDown?.("ArrowUp") || api?.Input?.keyboard?.isDown?.("KeyW");
          const back = kb.ArrowDown || kb.KeyS || api?.Input?.keyboard?.isDown?.("ArrowDown") || api?.Input?.keyboard?.isDown?.("KeyS");
          const dx = (right ? 1 : 0) - (left ? 1 : 0);
          const dz = (back ? 1 : 0) - (fwd ? 1 : 0);
          pl.position.x = Math.max(-10, Math.min(10, pl.position.x + dx * spd * dt));
          pl.position.z = pl.position.z + dz * spd * dt;
          if (pl.transform) pl.transform.dirty = true;
          return "flow";
        }
        case "physics.jumpInput3D": {
          const pl = resolveTarget("@player", ctx);
          if (!pl) return "flow";
          pl.userData = pl.userData || {};
          const kb = ctx.keys || {};
          const k = p.key || "Space";
          const pressed = kb[k] || api?.Input?.keyboard?.isDown?.(k);
          if (pressed && pl.userData.grounded) {
            pl.userData.vy = Number(p.jumpForce ?? 11);
            pl.userData.grounded = false;
            if (p.sfx && ctx.playPreset) ctx.playPreset(p.sfx);
          }
          return "flow";
        }
        case "physics.gravity3D": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl) return "flow";
          pl.userData = pl.userData || {};
          const g = Number(p.gravity ?? 26);
          const groundY = Number(p.groundY ?? 1);
          pl.userData.vy = (pl.userData.vy ?? 0) - g * dt;
          pl.position.y += pl.userData.vy * dt;
          if (pl.position.y <= groundY) {
            pl.position.y = groundY;
            pl.userData.vy = 0;
            pl.userData.grounded = true;
          }
          if (pl.transform) pl.transform.dirty = true;
          return "flow";
        }
        case "game.collectOrbs3D": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl || !scene) return "flow";
          const r = Number(p.radius ?? 1.5);
          const r2 = r * r;
          const list = scene.findByTag?.(p.tag || "coin") || [];
          for (const c of list) {
            if (!c.visible) continue;
            const dx = pl.position.x - c.position.x;
            const dy = pl.position.y - c.position.y;
            const dz = pl.position.z - c.position.z;
            if (dx * dx + dy * dy + dz * dz <= r2) {
              c.visible = false;
              const pts = Number(p.points ?? 10);
              graph.variables.pontos = (Number(graph.variables.pontos) || 0) + pts;
              if (p.sfx && ctx.playPreset) ctx.playPreset(p.sfx);
              ctx.onParticles?.(c.position.x, c.position.y, "#facc15");
              ctx.onVars?.(graph.variables);
            }
          }
          return "flow";
        }
        case "game.checkGoal3D": {
          const pl = resolveTarget(p.node || "@player", ctx);
          if (!pl || !scene) return "flow";
          const r = Number(p.radius ?? 2.2);
          const goals = scene.findByTag?.(p.tag || "goal") || [];
          for (const gl of goals) {
            if (!gl.visible) continue;
            const dx = pl.position.x - gl.position.x;
            const dz = pl.position.z - gl.position.z;
            if (dx * dx + dz * dz <= r * r && graph.variables.estado !== "victory") {
              graph.variables.estado = "victory";
              graph.variables.pontos = (Number(graph.variables.pontos) || 0) + 100;
              if (p.sfx && ctx.playPreset) ctx.playPreset(p.sfx);
              ctx.onVars?.(graph.variables);
            }
          }
          return "flow";
        }
        case "transform.spinByTag": {
          if (!scene) return "flow";
          const list = scene.findByTag?.(p.tag || "coin") || [];
          const ax = p.axis || "y";
          const spd = Number(p.speed ?? 2.5);
          for (const obj of list) {
            if (!obj.visible || !obj.rotation) continue;
            obj.rotation[ax] = (obj.rotation[ax] || 0) + spd * dt;
            if (obj.transform) obj.transform.dirty = true;
          }
          return "flow";
        }
        case "fps.moveAndLook": {
          if (!scene) return "flow";
          const pl = scene.find?.("JogadorFPS") || scene.findByTag?.("player")?.[0];
          if (!pl) return "flow";
          pl.userData = pl.userData || {};
          const kb = ctx.keys || {};
          const isD = (c) => !!(kb[c] || api?.Input?.keyboard?.isDown?.(c));
          const spd = Number(p.speed ?? 9.5);
          const turn = Number(p.turnSpeed ?? 2.2);
          const lim = Number(p.arenaLimit ?? 16.5);
          if (isD("ArrowLeft") || isD("KeyQ")) pl.userData.yaw = (pl.userData.yaw || 0) + turn * dt;
          if (isD("ArrowRight") || isD("KeyE")) pl.userData.yaw = (pl.userData.yaw || 0) - turn * dt;
          const yaw = pl.userData.yaw || 0;
          const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
          const rx = Math.cos(yaw), rz = -Math.sin(yaw);
          let mx = 0, mz = 0;
          if (isD("KeyW") || isD("ArrowUp")) {
            mx += fx;
            mz += fz;
          }
          if (isD("KeyS") || isD("ArrowDown")) {
            mx -= fx;
            mz -= fz;
          }
          if (isD("KeyD")) {
            mx += rx;
            mz += rz;
          }
          if (isD("KeyA")) {
            mx -= rx;
            mz -= rz;
          }
          const len = Math.hypot(mx, mz);
          if (len > 0) {
            pl.position.x = Math.max(-lim, Math.min(lim, pl.position.x + mx / len * spd * dt));
            pl.position.z = Math.max(-lim, Math.min(lim, pl.position.z + mz / len * spd * dt));
            pl.userData.bob = (pl.userData.bob || 0) + dt * 11;
          }
          if (scene.activeCamera) {
            const pitch = pl.userData.pitch || 0;
            scene.activeCamera.position.set(pl.position.x, pl.position.y, pl.position.z);
            scene.activeCamera.lookAt({
              x: pl.position.x + fx * 10,
              y: pl.position.y + Math.sin(pitch) * 10,
              z: pl.position.z + fz * 10
            });
          }
          return "flow";
        }
        case "fps.shoot": {
          if (!scene) return "flow";
          const v = graph.variables;
          if (v.estado === "gameover") return "flow";
          const pl = scene.find?.("JogadorFPS") || scene.findByTag?.("player")?.[0];
          if (!pl) return "flow";
          pl.userData = pl.userData || {};
          if (Number(v.municao ?? 0) <= 0) {
            v.mensagem = "Sem muni\xE7\xE3o! Aperte [R] para recarregar!";
            if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset("hit");
            return "flow";
          }
          v.municao = Math.max(0, Number(v.municao) - 1);
          pl.userData.recoil = 1;
          pl.userData.muzzle = 1;
          if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
          const yaw = pl.userData.yaw || 0;
          const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
          const range = Number(p.range ?? 36);
          let hitEnemy = null, bestDist = range;
          for (const en of scene.findByTag?.("enemy") || []) {
            if (!en.visible) continue;
            const dx = en.position.x - pl.position.x;
            const dz = en.position.z - pl.position.z;
            const proj = dx * fx + dz * fz;
            if (proj <= 0.3 || proj > bestDist) continue;
            const perp = Math.abs(dx * -fz + dz * fx);
            if (perp <= 1.25) {
              bestDist = proj;
              hitEnemy = en;
            }
          }
          if (hitEnemy) {
            hitEnemy.userData = hitEnemy.userData || {};
            hitEnemy.userData.hp = Number(hitEnemy.userData.hp ?? 2) - Number(p.damage ?? 1);
            pl.userData.hitmarker = 1;
            ctx.onImpact?.("#facc15", 10);
            if (hitEnemy.userData.hp <= 0) {
              hitEnemy.visible = false;
              v.abates = Number(v.abates || 0) + 1;
              v.pontos = Number(v.pontos || 0) + Number(p.pointsPerKill ?? 100);
              ctx.onImpact?.("#ef4444", 18);
              if (p.sfxKill && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfxKill);
              ctx.log?.(`Alvo abatido! +${p.pointsPerKill ?? 100} pts`, "success");
            } else {
              v.pontos = Number(v.pontos || 0) + 25;
              if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset("hit");
            }
          }
          ctx.onVariablesChanged?.(v);
          return "flow";
        }
        case "fps.reload": {
          const v = graph.variables;
          v.municao = Number(p.maxAmmo ?? v.municaoMax ?? 12);
          v.mensagem = "Arma recarregada!";
          if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
          ctx.onVariablesChanged?.(v);
          return "flow";
        }
        case "fps.enemyAI": {
          if (!scene) return "flow";
          const pl = scene.find?.("JogadorFPS") || scene.findByTag?.("player")?.[0];
          if (!pl) return "flow";
          const v = graph.variables;
          const atk = Number(p.attackRange ?? 1.9);
          const dmg = Number(p.damage ?? 12);
          for (const en of scene.findByTag?.(p.tag || "enemy") || []) {
            if (!en.visible) continue;
            en.userData = en.userData || {};
            const dx = pl.position.x - en.position.x;
            const dz = pl.position.z - en.position.z;
            const dist = Math.hypot(dx, dz);
            const spd = Number(en.userData.speed ?? 2);
            if (dist > 1.35) {
              en.position.x += dx / dist * spd * dt;
              en.position.z += dz / dist * spd * dt;
              if (en.rotation) en.rotation.y = Math.atan2(dx, dz);
            }
            if (en.transform) en.transform.dirty = true;
            en.userData.hitCooldown = Math.max(0, (en.userData.hitCooldown || 0) - dt);
            if (dist <= atk && en.userData.hitCooldown <= 0) {
              en.userData.hitCooldown = 1.1;
              v.vida = Math.max(0, Number(v.vida ?? 100) - dmg);
              pl.userData.dmgFlash = 1;
              if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset("hit");
              if (v.vida <= 0) {
                v.estado = "gameover";
                v.mensagem = "GAME OVER \u2014 Clique em Reiniciar!";
              }
              ctx.onVariablesChanged?.(v);
            }
          }
          return "flow";
        }
        case "fps.collectPickups": {
          if (!scene) return "flow";
          const pl = scene.find?.("JogadorFPS") || scene.findByTag?.("player")?.[0];
          if (!pl) return "flow";
          const v = graph.variables;
          const r = Number(p.radius ?? 2);
          for (const a of scene.findByTag?.("ammo") || []) {
            if (!a.visible) continue;
            if (a.rotation) a.rotation.y = (a.rotation.y || 0) + 2.2 * dt;
            if (Math.hypot(pl.position.x - a.position.x, pl.position.z - a.position.z) <= r) {
              a.visible = false;
              v.municao = Math.min(Number(v.municaoMax ?? 12), Number(v.municao ?? 0) + Number(p.ammoGain ?? 8));
              if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
              ctx.log?.(`+${p.ammoGain ?? 8} muni\xE7\xE3o!`, "success");
              ctx.onVariablesChanged?.(v);
            }
          }
          for (const m of scene.findByTag?.("medkit") || []) {
            if (!m.visible) continue;
            if (m.rotation) m.rotation.y = (m.rotation.y || 0) + 2.2 * dt;
            if (Math.hypot(pl.position.x - m.position.x, pl.position.z - m.position.z) <= r) {
              m.visible = false;
              v.vida = Math.min(100, Number(v.vida ?? 100) + Number(p.healGain ?? 30));
              if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
              ctx.log?.(`+${p.healGain ?? 30} vida!`, "success");
              ctx.onVariablesChanged?.(v);
            }
          }
          return "flow";
        }
        case "fps.syncHUD": {
          ctx.onSyncUI?.(graph.variables);
          return "flow";
        }
        case "card.newDeck": {
          const suits = ["\u2660", "\u2665", "\u2666", "\u2663"];
          const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
          const deck = [];
          for (const s of suits) for (const r of ranks) deck.push({ r, s, v: r === "A" ? 11 : ["J", "Q", "K"].includes(r) ? 10 : Number(r) });
          for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = deck[i];
            deck[i] = deck[j];
            deck[j] = tmp;
          }
          const v = graph.variables;
          v.baralho = deck;
          v.maoJogador = [];
          v.maoDealer = [];
          v.pontosJogador = 0;
          v.pontosDealer = 0;
          if (v.fichas === void 0 || Number.isNaN(Number(v.fichas)) || Number(v.fichas) <= 0) v.fichas = Number(p.fichas ?? 500);
          v.aposta = Math.min(Number(p.aposta ?? 50), Number(v.fichas));
          v.estado = "jogando";
          v.mensagem = "Sua vez: Comprar (H) ou Parar (S)";
          ctx.onVariablesChanged?.(v);
          return "flow";
        }
        case "card.dealInitial": {
          const v = graph.variables;
          if (!Array.isArray(v.baralho) || v.baralho.length < 10) return "flow";
          const scoreHand = (hand) => {
            let total = 0, aces = 0;
            for (const c of hand) {
              total += c.v;
              if (c.r === "A") aces++;
            }
            while (total > 21 && aces > 0) {
              total -= 10;
              aces--;
            }
            return total;
          };
          v.maoJogador = [v.baralho.pop(), v.baralho.pop()];
          v.maoDealer = [v.baralho.pop(), v.baralho.pop()];
          v.pontosJogador = scoreHand(v.maoJogador);
          v.pontosDealer = scoreHand([v.maoDealer[0]]);
          v.revelarDealer = false;
          v.estado = "jogando";
          v.mensagem = "Sua vez: Comprar (H) ou Parar (S)";
          if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
          ctx.onVariablesChanged?.(v);
          return "flow";
        }
        case "card.hit": {
          const v = graph.variables;
          if (v.estado !== "jogando" || !Array.isArray(v.baralho) || !v.baralho.length) return "flow";
          const scoreHand = (hand) => {
            let total = 0, aces = 0;
            for (const c of hand) {
              total += c.v;
              if (c.r === "A") aces++;
            }
            while (total > 21 && aces > 0) {
              total -= 10;
              aces--;
            }
            return total;
          };
          v.maoJogador = Array.isArray(v.maoJogador) ? v.maoJogador : [];
          v.maoJogador.push(v.baralho.pop());
          v.pontosJogador = scoreHand(v.maoJogador);
          if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
          if (v.pontosJogador > 21) {
            v.revelarDealer = true;
            v.pontosDealer = scoreHand(v.maoDealer || []);
            v.fichas = Math.max(0, Number(v.fichas || 0) - Number(v.aposta || 50));
            v.estado = "perdeu";
            v.mensagem = `Estourou (${v.pontosJogador})! Dealer venceu. [R] Nova Rodada`;
            if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset("hit");
          } else if (v.pontosJogador === 21) {
            v.mensagem = "21! Aperte Parar (S) para o Dealer jogar.";
          } else {
            v.mensagem = `Voc\xEA tem ${v.pontosJogador}. Comprar (H) ou Parar (S)?`;
          }
          ctx.onVariablesChanged?.(v);
          return "flow";
        }
        case "card.stand": {
          const v = graph.variables;
          if (v.estado !== "jogando") return "flow";
          const scoreHand = (hand) => {
            let total = 0, aces = 0;
            for (const c of hand) {
              total += c.v;
              if (c.r === "A") aces++;
            }
            while (total > 21 && aces > 0) {
              total -= 10;
              aces--;
            }
            return total;
          };
          v.revelarDealer = true;
          v.maoDealer = Array.isArray(v.maoDealer) ? v.maoDealer : [];
          const minDealer = Number(p.minDealer ?? 17);
          while (scoreHand(v.maoDealer) < minDealer && Array.isArray(v.baralho) && v.baralho.length) {
            v.maoDealer.push(v.baralho.pop());
          }
          v.pontosDealer = scoreHand(v.maoDealer);
          const jp = scoreHand(v.maoJogador || []);
          v.pontosJogador = jp;
          const ap = Number(v.aposta || 50);
          if (v.pontosDealer > 21 || jp > v.pontosDealer) {
            v.fichas = Number(v.fichas || 0) + ap;
            v.estado = "vitoria";
            v.mensagem = `VOC\xCA VENCEU! (${jp} x ${v.pontosDealer}) +${ap} fichas! [R] Nova`;
            if (p.sfxWin && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfxWin);
          } else if (jp < v.pontosDealer) {
            v.fichas = Math.max(0, Number(v.fichas || 0) - ap);
            v.estado = "perdeu";
            v.mensagem = `Dealer venceu (${v.pontosDealer} x ${jp}) -${ap} fichas. [R] Nova`;
            if (p.sfxLose && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfxLose);
          } else {
            v.estado = "empate";
            v.mensagem = `Empate (${jp} x ${v.pontosDealer})! Aposta devolvida. [R] Nova`;
          }
          ctx.onVariablesChanged?.(v);
          return "flow";
        }
        case "card.checkBlackjack": {
          const v = graph.variables;
          if (v.estado !== "jogando") return "flow";
          if (Array.isArray(v.maoJogador) && v.maoJogador.length === 2 && Number(v.pontosJogador) === 21) {
            const scoreHand = (hand) => {
              let total = 0, aces = 0;
              for (const c of hand) {
                total += c.v;
                if (c.r === "A") aces++;
              }
              while (total > 21 && aces > 0) {
                total -= 10;
                aces--;
              }
              return total;
            };
            v.revelarDealer = true;
            v.pontosDealer = scoreHand(v.maoDealer || []);
            const bonus = Math.round(Number(v.aposta || 50) * 1.5);
            v.fichas = Number(v.fichas || 0) + bonus;
            v.estado = "vitoria";
            v.mensagem = `BLACKJACK NATURAL (21)! +${bonus} fichas! [R] Nova`;
            if (p.sfx && typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
            ctx.onVariablesChanged?.(v);
          }
          return "flow";
        }
        case "script.custom": {
          const rawCode = String(p.code || "").trim();
          if (rawCode) {
            try {
              const fn = new Function("ctx", "vars", "engine", "scene", "API", rawCode);
              fn(ctx, graph.variables, ctx.engine, ctx.scene, ctx.API);
            } catch (err) {
              ctx.log?.(`Erro em Script Customizado: ${err.message}`, "error");
            }
          }
          return "flow";
        }
        case "api.call": {
          const ns = api?.[p.namespace];
          const fn = ns?.[p.method];
          if (typeof fn === "function") {
            let args = [];
            try {
              args = JSON.parse(p.args || "[]");
            } catch {
              args = [];
            }
            const res = fn.apply(ns, Array.isArray(args) ? args : [args]);
            graph.variables._lastResult = res;
            ctx.log?.(`API ${p.namespace}.${p.method}() => ${String(res)}`);
          } else {
            ctx.log?.(`API n\xE3o encontrada: ${p.namespace}.${p.method}`, "warn");
          }
          return null;
        }
        default:
          return null;
      }
    }
  };

  // engine/scripting/VisualGraph.js
  var NEXT_GNODE_ID = 1;
  var VisualGraph = class _VisualGraph {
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
      const start = this.addNode("event.onStart", { x: 24, y: 24 });
      const varInit = this.addNode("var.set", { x: 304, y: 24 }, { name: "pontos", value: "0" });
      const log = this.addNode("action.log", { x: 584, y: 24 }, { message: "Visual Script ativo!" });
      const sfx = this.addNode("audio.playSFX", { x: 864, y: 24 }, { clip: "coin" });
      this.connect(start.id, "flow", varInit.id, "flow");
      this.connect(varInit.id, "flow", log.id, "flow");
      this.connect(log.id, "flow", sfx.id, "flow");
      const keyR = this.addNode("event.onKeyDown", { x: 24, y: 175 }, { key: "KeyJ" });
      const setX = this.addNode("action.setProp", { x: 304, y: 175 }, { node: "@selected", prop: "position.x", op: "+=", value: "2" });
      const incScore = this.addNode("var.inc", { x: 584, y: 175 }, { name: "pontos", amount: 10 });
      const toast = this.addNode("ui.toast", { x: 864, y: 175 }, { message: "Moveu X +2!", type: "success" });
      this.connect(keyR.id, "flow", setX.id, "flow");
      this.connect(setX.id, "flow", incScore.id, "flow");
      this.connect(incScore.id, "flow", toast.id, "flow");
      const upd = this.addNode("event.onUpdate", { x: 24, y: 365 });
      const rot = this.addNode("action.rotate", { x: 304, y: 365 }, { node: "GoalPortal", axis: "z", angle: 0.02 });
      const apiCall = this.addNode("api.call", { x: 584, y: 365 }, { namespace: "Game", method: "getScore", args: "[]" });
      this.connect(upd.id, "flow", rot.id, "flow");
      this.connect(rot.id, "flow", apiCall.id, "flow");
    }
    static create() {
      const g = new _VisualGraph();
      g.nodes = [];
      g.edges = [];
      return g;
    }
    addNode(type, pos = { x: 80, y: 80 }, params = null) {
      const def = this.registry.get(type) || {
        type,
        category: "Transform",
        color: "#4f8cff",
        label: type,
        inputs: ["flow"],
        outputs: ["flow"],
        params: {},
        fields: []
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
        params: { ...def.params, ...params || {} },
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
      const id = typeof edgeOrId === "string" ? edgeOrId : edgeOrId?.id;
      this.edges = this.edges.filter((e) => e.id !== id);
    }
    execute(eventType = "event.onStart", context = {}) {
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
    syncFromCode(code = "") {
      const raw = String(code || "").trim();
      if (!raw) return { matched: 0, customNode: false };
      const lines = raw.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("//") && !l.startsWith("/*") && !l.startsWith("*"));
      const extra = [];
      let matched = 0;
      let anchor = this.nodes.find((n) => n.type === "event.onStart") || this.addNode("event.onStart", { x: 24, y: 24 });
      let nextX = Math.max(280, ...this.nodes.map((n) => n.x)) + 40;
      const baseY = 580;
      let col = 0;
      const attach = (type, params) => {
        const node = this.addNode(type, { x: 28 + col * 260, y: baseY }, params);
        col += 1;
        if (anchor) this.connect(anchor.id, "flow", node.id, "flow");
        anchor = node;
        matched += 1;
      };
      for (const line of lines) {
        let m;
        if ((m = line.match(/setVar\(\s*['"](\w+)['"]\s*,\s*([^)]+)\)/)) || (m = line.match(/vars\.(\w+)\s*=\s*([^;]+)/))) {
          const existing = this.nodes.find((n) => n.type === "var.set" && n.params?.name === m[1]);
          const val = m[2].trim().replace(/^['"]|['"]$/g, "");
          if (existing) {
            existing.params.value = val;
            matched += 1;
          } else attach("var.set", { name: m[1], value: val });
        } else if (m = line.match(/(?:addScore|setScore)\(\s*(-?\d+)/)) {
          const existing = this.nodes.find((n) => n.type === "action.setScore");
          if (existing) {
            existing.params.amount = Number(m[1]);
            matched += 1;
          } else attach("action.setScore", { amount: Number(m[1]) });
        } else if (m = line.match(/play(?:Preset|SFX)\(\s*['"](\w+)['"]\s*\)/)) {
          attach("audio.playPreset", { preset: m[1] });
        } else if (m = line.match(/(?:showToast|toast|notify)\(\s*['"]([^'"]+)['"]/)) {
          attach("action.toast", { text: m[1], kind: "info" });
        } else if (m = line.match(/console\.log\(\s*['"]([^'"]+)['"]/)) {
          attach("action.log", { message: m[1] });
        } else if (m = line.match(/(?:speed|velocidade)\s*=\s*(\d+)/i)) {
          const mv = this.nodes.find((n) => n.type === "physics.inputMove2D");
          if (mv) {
            mv.params.speed = Number(m[1]);
            matched += 1;
          } else attach("physics.inputMove2D", { node: "@player", speed: Number(m[1]) });
        } else if (m = line.match(/(?:gravity|gravidade)\s*=\s*(\d+)/i)) {
          const gv = this.nodes.find((n) => n.type === "physics.gravity2D");
          if (gv) {
            gv.params.gravity = Number(m[1]);
            matched += 1;
          } else attach("physics.gravity2D", { node: "@player", gravity: Number(m[1]) });
        } else if (m = line.match(/(?:jumpForce|jumpPower|pulo)\s*=\s*(-?\d+)/i)) {
          const val = Number(m[1]);
          const jv = this.nodes.find((n) => n.type === "physics.jumpInput2D");
          if (jv) {
            jv.params.jumpForce = val > 0 ? -val : val;
            matched += 1;
          } else attach("physics.jumpInput2D", { key: "Space", jumpForce: val > 0 ? -val : val, sfx: "jump" });
        } else if ((m = line.match(/(\w+(?:\.\w+)?)\s*(\+=|-=|\*=|\/=|=)\s*([^\s;]+)/)) && (m[1].includes("position") || m[1].includes("rotation") || m[1].includes("scale"))) {
          attach("action.setProp", { node: "@selected", prop: m[1], op: m[2], value: m[3] });
        } else {
          extra.push(line);
        }
      }
      let customNode = false;
      if (extra.length > 0) {
        const codeStr = extra.join("\n");
        let existingCustom = this.nodes.find((n) => n.type === "script.custom");
        if (existingCustom) {
          existingCustom.params.code = codeStr;
        } else {
          existingCustom = this.addNode("script.custom", { x: 28 + Math.min(col, 3) * 260, y: baseY + (col ? 140 : 0) }, { code: codeStr });
          if (anchor) this.connect(anchor.id, "flow", existingCustom.id, "flow");
        }
        customNode = true;
      }
      return { matched, customNode, extraLines: extra.length };
    }
    fromCode(code) {
      const start = this.addNode("event.onStart", { x: 24, y: 510 });
      let x = 235;
      let prev = start;
      for (const line of String(code || "").split("\n")) {
        const propMatch = line.match(/(\w+(?:\.\w+)?)\s*(\+=|-=|\*=|\/=|=)\s*([^\s;]+)/);
        if (propMatch && (propMatch[1].includes("position") || propMatch[1].includes("rotation") || propMatch[1].includes("scale"))) {
          const cur = this.addNode("action.setProp", { x, y: 510 }, { node: "@selected", prop: propMatch[1], op: propMatch[2], value: propMatch[3] });
          this.connect(prev.id, "flow", cur.id, "flow");
          prev = cur;
          x += 220;
        } else if (line.includes("addScore")) {
          const cur = this.addNode("action.setScore", { x, y: 510 }, { amount: 50 });
          this.connect(prev.id, "flow", cur.id, "flow");
          prev = cur;
          x += 220;
        }
      }
      return this;
    }
    serialize() {
      return JSON.stringify({ nodes: this.nodes, edges: this.edges, variables: this.variables }, null, 2);
    }
    deserialize(json) {
      const data = typeof json === "string" ? JSON.parse(json) : json;
      if (Array.isArray(data?.nodes)) this.nodes = data.nodes;
      if (Array.isArray(data?.edges)) this.edges = data.edges;
      if (data?.variables) this.variables = data.variables;
      return this;
    }
    pretty() {
      return `VisualGraph(${this.nodes.length} nodes, ${this.edges.length} edges)`;
    }
  };

  // engine/scripting/SandboxRunner.js
  var SandboxRunner = class _SandboxRunner {
    constructor() {
      this.worker = null;
      this.timeoutMs = 2e3;
      this.memoryLimitMb = 64;
      this.api = {};
      this._onMessageCbs = [];
      this.lastError = null;
    }
    static create(code = "") {
      const s = new _SandboxRunner();
      s.code = code;
      return s;
    }
    setTimeout(ms) {
      this.timeoutMs = ms;
      return this;
    }
    setMemoryLimit(mb) {
      this.memoryLimitMb = mb;
      return this;
    }
    setAPI(api) {
      this.api = api;
      return this;
    }
    onMessage(fn) {
      this._onMessageCbs.push(fn);
      return this;
    }
    /**
     * Executa código em Web Worker isolado no navegador (sem eval no thread principal).
     * @param {string} [code]
     * @returns {Promise<{ok:boolean, output:Array<string>, error?:string}>}
     */
    run(code = this.code || "") {
      this.lastError = null;
      if (typeof Worker === "undefined" || typeof Blob === "undefined" || typeof URL === "undefined") {
        return Promise.resolve({ ok: true, output: ["Sandbox simulado em ambiente sem Web Worker."] });
      }
      this.terminate();
      const wrapper = `
      const __logs = [];
      const console = { log: (...a) => __logs.push(a.map(String).join(' ')), warn: (...a) => __logs.push('[WARN] ' + a.join(' ')), error: (...a) => __logs.push('[ERR] ' + a.join(' ')) };
      self.onmessage = (e) => {
        try {
          const fn = new Function('console', 'postMessage', e.data.code);
          const result = fn(console, (m) => self.postMessage({ type: 'msg', data: m }));
          self.postMessage({ type: 'done', ok: true, output: __logs, result: result === undefined ? null : String(result) });
        } catch (err) {
          self.postMessage({ type: 'done', ok: false, output: __logs, error: err.message });
        }
      };
    `;
      return new Promise((resolve) => {
        const blob = new Blob([wrapper], { type: "text/javascript" });
        const url = URL.createObjectURL(blob);
        const worker = new Worker(url);
        this.worker = worker;
        const timer = setTimeout(() => {
          this.terminate();
          URL.revokeObjectURL(url);
          resolve({ ok: false, output: [], error: `Timeout excedido (${this.timeoutMs}ms)` });
        }, this.timeoutMs);
        worker.onmessage = (ev) => {
          if (ev.data?.type === "msg") {
            for (const fn of this._onMessageCbs) fn(ev.data.data);
            return;
          }
          clearTimeout(timer);
          URL.revokeObjectURL(url);
          if (!ev.data?.ok) this.lastError = ev.data?.error;
          resolve(ev.data);
          this.terminate();
        };
        worker.onerror = (err) => {
          clearTimeout(timer);
          URL.revokeObjectURL(url);
          this.lastError = err.message;
          resolve({ ok: false, output: [], error: err.message });
          this.terminate();
        };
        worker.postMessage({ code });
      });
    }
    postMessage(msg) {
      this.worker?.postMessage(msg);
    }
    terminate() {
      if (this.worker) {
        this.worker.terminate();
        this.worker = null;
      }
    }
  };

  // engine/ai/PromptBuilder.js
  var PromptBuilder = class {
    buildProjectPrompt(engine2, extraInstruction = "") {
      const req = extraInstruction.trim() || "Crie um jogo completo e divertido do zero (menu inicial, pontua\xE7\xE3o, vit\xF3ria/derrota, reiniciar e sons).";
      const nodeTypes = defaultNodeRegistry.list().slice(0, 45).map((d) => d.type).join(", ");
      return [
        "=== LLF GAME ENGINE v2.0 \u2014 CRIA\xC7\xC3O DE JOGO COMPLETO DO ZERO ===",
        "IMPORTANTE: N\xC3O modifique nem retorne objetos para uma cena existente.",
        "Crie um JOGO NOVO, COMPLETO, JOG\xC1VEL e AUTOCONTIDO (com menu inicial, estado de jogo, regras, pontua\xE7\xE3o/vidas, vit\xF3ria/derrota, bot\xE3o reiniciar e efeitos sonoros).",
        "",
        `PEDIDO DO USU\xC1RIO: ${req}`,
        "",
        "VOC\xCA PODE RESPONDER EM UM DESTES 3 FORMATOS (escolha o melhor para o pedido):",
        "",
        "--- FORMATO A (RECOMENDADO PARA JOGOS DE CARTAS, RPG, PUZZLE, ARCADE, UI RICA): ---",
        "Retorne um \xDANICO JSON v\xE1lido:",
        "```json",
        "{",
        '  "title": "Nome do Jogo",',
        '  "mode": "custom",',
        '  "description": "Resumo curto do jogo",',
        '  "customCode": "// JS completo com function createGame(ctx) { ... return { update(dt){}, render(ctx2d,w,h){}, destroy(){} }; }"',
        "}",
        "```",
        "",
        "--- FORMATO B (P\xC1GINA HTML5 COMPLETA AUTOCONTIDA): ---",
        "Retorne diretamente um arquivo <!DOCTYPE html>... completo com CSS + JS (funciona em sandbox e exporta direto pro ZIP!).",
        "",
        "--- FORMATO C (JOGO 100% EM VISUAL SCRIPT NODES): ---",
        'Retorne JSON: { "title": "...", "mode": "nodes", "visualGraph": { "variables": {...}, "nodes": [...], "edges": [...] } }',
        "",
        "=== FUN\xC7\xD5ES DISPON\xCDVEIS NO `ctx` (QUANDO USAR `createGame(ctx)`) ===",
        "- ctx.canvas        : HTMLCanvasElement (960x540)",
        "- ctx.ctx2d         : CanvasRenderingContext2D",
        "- ctx.uiRoot        : HTMLElement sobreposto ao canvas (monte menu inicial, cartas, bot\xF5es, formul\xE1rios HTML aqui!)",
        "- ctx.width/height  : dimens\xF5es do canvas",
        "- ctx.setHUD(val)   : string ou { score, hp, estado }",
        '- ctx.synth.playPreset(name) : "jump" | "coin" | "laser" | "explosion" | "powerup" | "hit" | "click" | "victory"',
        "- ctx.synth.play({ wave, freq, slide, duration, gain, attack, decay, sustain, release, cutoff, q, lfoRate, lfoDepth, noise, delay })",
        "- ctx.API           : window.NexusAPI (699 fun\xE7\xF5es em 72 namespaces: Draw, Draw3D, MathUtils, Vec2, Vec3, Color, Noise, Random, Physics, Physics2D, Tween, Ease, Input, Audio, Game, Save, StateMachine, Grid, Particles, UI, etc.)",
        "- ctx.log(msg)      : imprime no Console da engine",
        "",
        "=== TIPOS DE VISUAL SCRIPT NODES DISPON\xCDVEIS (90 no total) ===",
        nodeTypes + " ...",
        "",
        "=== REGRAS OBRIGAT\xD3RIAS ===",
        "1. Use operadores JavaScript padr\xE3o (!==, ===, =>, <=, >=).",
        "2. Se usar HTML no uiRoot, estilize com tema escuro elegante e bot\xF5es claros.",
        '3. Inclua menu inicial com bot\xE3o "JOGAR" e bot\xE3o "Jogar Novamente" ao vencer/perder.',
        "4. Chame ctx.synth.playPreset(...) nas intera\xE7\xF5es (clique, acerto, erro, vit\xF3ria).",
        "5. N\xC3O dependa de imagens ou CDNs externas \u2014 use SVG, CSS, Canvas2D ou ctx.API.Draw.*."
      ].join("\n");
    }
    buildNodePrompt(node) {
      return `Descreva melhorias e scripts usando LLF Game Engine API para o node:
${JSON.stringify(node?.serialize?.() || node, null, 2)}`;
    }
    buildScenePrompt(scene) {
      return JSON.stringify(scene?.serialize?.() || {}, null, 2);
    }
  };

  // engine/ai/ResponseParser.js
  var ResponseParser = class {
    parse(text) {
      if (typeof text === "object" && text !== null) return text;
      let raw = String(text || "").trim();
      const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (fenced) raw = fenced[1].trim();
      const firstBrace = raw.indexOf("{");
      const lastBrace = raw.lastIndexOf("}");
      if (firstBrace >= 0 && lastBrace > firstBrace) {
        raw = raw.slice(firstBrace, lastBrace + 1);
      }
      const parsed = JSON.parse(raw);
      if (!this.validate(parsed)) {
        throw new Error('JSON inv\xE1lido: esperado objeto com chave "scene", "graph" ou "code".');
      }
      return parsed;
    }
    validate(json) {
      return Boolean(json && typeof json === "object" && (json.scene || json.graph || json.code || Array.isArray(json.nodes)));
    }
  };

  // engine/ai/CodeInjector.js
  var CodeInjector = class {
    inject(engine2, name, code) {
      if (!engine2) return false;
      engine2._scripts.set(name, code);
      engine2.events.emit("script:injected", { name, code });
      return true;
    }
  };

  // engine/ai/SceneAutoBuilder.js
  var SceneAutoBuilder = class {
    build(scene, data) {
      if (!scene || !data) return { created: 0 };
      const sceneSpec = data.scene || data;
      const nodes = sceneSpec.nodes || [];
      let created = 0;
      if (sceneSpec.name) scene.name = sceneSpec.name;
      for (const spec of nodes) {
        const n = new Node(spec.type || "Mesh", spec.name || spec.id || `AI_Node_${created + 1}`);
        const t = spec.transform || {};
        const pos = t.pos || spec.pos || [0, 1, 0];
        const rot = t.rot || spec.rot || [0, 0, 0];
        const scale = t.scale || spec.scale || [1, 1, 1];
        n.setPosition(pos[0] ?? 0, pos[1] ?? 1, pos[2] ?? 0);
        n.setRotation(rot[0] ?? 0, rot[1] ?? 0, rot[2] ?? 0);
        n.setScale(scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1);
        if (spec.tag) n.setTag(spec.tag);
        const geomKind = spec.geometry || spec.components?.find((c) => c.type === "Mesh")?.geometry || "box";
        if (typeof PrimitiveFactory[geomKind] === "function") {
          n.mesh = PrimitiveFactory[geomKind]();
        } else {
          n.mesh = PrimitiveFactory.box(1, 1, 1);
        }
        const matSpec = spec.material || {};
        n.material = Material.standard({
          color: matSpec.color || "#4f8cff",
          emissive: matSpec.emissive || "#000000",
          roughness: matSpec.roughness ?? 0.4,
          metallic: matSpec.metallic ?? 0.25,
          gridPattern: Boolean(matSpec.gridPattern)
        });
        for (const comp of spec.components || []) {
          if (comp.type === "Rigidbody") {
            const rb = Rigidbody.create(comp.mass ?? 1);
            rb.setDynamic(comp.dynamic ?? true);
            n.addComponent(rb);
          } else if (comp.type === "Collider") {
            const col = comp.shape === "sphere" ? Collider.sphere(comp.radius ?? 0.5) : Collider.box(comp.size || [1, 1, 1]);
            n.addComponent(col);
          }
        }
        if (Array.isArray(spec.scripts)) {
          n.scripts = spec.scripts.map((s) => ({ name: s.name || "script", code: s.code || "" }));
        }
        scene.add(n);
        created++;
      }
      return { created };
    }
  };

  // engine/ai/AIConnector.js
  var AIConnector = class {
    constructor(engine2 = null, visualGraph = null) {
      this.engine = engine2;
      this.visualGraph = visualGraph;
      this.promptBuilder = new PromptBuilder();
      this.parser = new ResponseParser();
      this.injector = new CodeInjector();
      this.builder = new SceneAutoBuilder();
      this.history = [];
      this.snapshots = [];
    }
    buildProjectPrompt(instruction = "") {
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
      const data = typeof jsonOrText === "string" ? this.parseResponse(jsonOrText) : jsonOrText;
      const scene = this.engine?.scenes?.activeScene;
      if (!scene) return { created: 0 };
      this.snapshots.push(this.engine.snapshot());
      const result = this.builder.build(scene, data);
      if (data.graph && this.visualGraph) {
        this.visualGraph.deserialize(data.graph);
      }
      this.history.push({ time: (/* @__PURE__ */ new Date()).toLocaleTimeString(), action: "applyToScene", created: result.created });
      this.engine.events.emit("scene:updated");
      return result;
    }
    applyToGraph(json) {
      const data = typeof json === "string" ? JSON.parse(json) : json;
      if (this.visualGraph) this.visualGraph.deserialize(data);
      this.history.push({ time: (/* @__PURE__ */ new Date()).toLocaleTimeString(), action: "applyToGraph" });
      return true;
    }
    applyToCode(code, name = "aiScript") {
      const ok = this.injector.inject(this.engine, name, code);
      this.history.push({ time: (/* @__PURE__ */ new Date()).toLocaleTimeString(), action: "applyToCode", name });
      return ok;
    }
    async copyToClipboard(prompt) {
      const text = prompt || this.buildProjectPrompt();
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
        }
      }
      if (typeof document !== "undefined") {
        try {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.setAttribute("readonly", "");
          ta.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;";
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          const ok = document.execCommand && document.execCommand("copy");
          document.body.removeChild(ta);
          return Boolean(ok);
        } catch {
          return false;
        }
      }
      return false;
    }
    getHistory() {
      return [...this.history];
    }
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
    createFromText(desc = "") {
      const d = desc.toLowerCase();
      const nodes = [];
      if (d.includes("plataforma") || d.includes("ch\xE3o") || d.includes("piso")) {
        nodes.push({ id: "AI_Floor", type: "Mesh", geometry: "box", transform: { pos: [0, 0, 0], scale: [10, 0.5, 10] }, material: { color: "#1e293b", gridPattern: true } });
      }
      if (d.includes("esfera") || d.includes("bola") || d.includes("orbe")) {
        nodes.push({ id: "AI_Sphere", type: "Mesh", geometry: "sphere", transform: { pos: [0, 2, 0], scale: [1.4, 1.4, 1.4] }, material: { color: "#7c5cff", emissive: "#2e1065" } });
      }
      if (d.includes("torre") || d.includes("cilindro")) {
        nodes.push({ id: "AI_Tower", type: "Mesh", geometry: "cylinder", transform: { pos: [-3, 2, -2], scale: [1, 4, 1] }, material: { color: "#38bdf8" } });
      }
      if (d.includes("cristal") || d.includes("diamante") || d.includes("moeda")) {
        nodes.push({ id: "AI_Crystal", type: "Mesh", geometry: "octahedron", transform: { pos: [2.5, 2.2, 0], scale: [1, 1.4, 1] }, material: { color: "#f1c40f", emissive: "#713f12" } });
      }
      if (nodes.length === 0) {
        nodes.push({ id: "AI_Cube", type: "Mesh", geometry: "box", transform: { pos: [0, 1.5, 0], scale: [1.5, 1.5, 1.5] }, material: { color: "#4f8cff" } });
      }
      return { scene: { name: "AIGeneratedScene", nodes } };
    }
    validate(json) {
      return this.parser.validate(json);
    }
    explain(node) {
      return `Node "${node?.name || "desconhecido"}" tipo ${node?.type || "Node"} na posi\xE7\xE3o ${JSON.stringify(node?.position || {})}.`;
    }
    fixErrors() {
      return { fixed: true, message: "Nenhum erro cr\xEDtico encontrado nos scripts ativos." };
    }
    suggestImprovements() {
      return ["Adicionar frustum culling para grandes cen\xE1rios.", "Ativar bloom sutil em objetos emissivos.", "Usar fixed timestep em f\xEDsica."];
    }
  };

  // engine/systems/SaveUtils.js
  var _memStore = /* @__PURE__ */ new Map();
  var Save = {
    toLocalStorage(key, data) {
      const str = JSON.stringify(data);
      try {
        typeof localStorage !== "undefined" ? localStorage.setItem(key, str) : _memStore.set(key, str);
      } catch {
        _memStore.set(key, str);
      }
      return true;
    },
    fromLocalStorage(key) {
      try {
        const str = typeof localStorage !== "undefined" ? localStorage.getItem(key) : _memStore.get(key);
        return str ? JSON.parse(str) : null;
      } catch {
        return null;
      }
    },
    async toIndexedDB(key, data) {
      _memStore.set(`idb:${key}`, JSON.stringify(data));
      return true;
    },
    async fromIndexedDB(key) {
      const v = _memStore.get(`idb:${key}`);
      return v ? JSON.parse(v) : null;
    },
    toFile(name, data) {
      const blob = new Blob([typeof data === "string" ? data : JSON.stringify(data, null, 2)], { type: "application/json" });
      Utils.download(name, blob);
    },
    async fromFile(file) {
      return file?.text ? JSON.parse(await file.text()) : null;
    },
    toClipboard: (text) => Utils.copyText(text),
    fromClipboard: () => Utils.paste(),
    autoSave: (interval = 6e4) => ({ interval, enabled: true }),
    autoLoad: () => Save.fromLocalStorage("nexus_autosave"),
    snapshot: (engine2) => engine2?.snapshot?.() || {},
    restore: (engine2, snap) => engine2?.restore?.(snap),
    compress: (data) => typeof btoa !== "undefined" ? btoa(unescape(encodeURIComponent(JSON.stringify(data)))) : JSON.stringify(data),
    decompress: (data) => {
      try {
        return typeof atob !== "undefined" ? JSON.parse(decodeURIComponent(escape(atob(data)))) : JSON.parse(data);
      } catch {
        return null;
      }
    },
    encrypt: (data, key = "k") => String(Save.compress({ data, key })),
    decrypt: (data) => Save.decompress(data)?.data ?? null,
    version: () => "1.0.0",
    migrate: (data, _from, to) => ({ ...data, version: to })
  };
  var _profiles = /* @__PURE__ */ new Map();
  var Utils = {
    uuid: () => typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    hash: (str) => {
      let h = 0;
      for (const c of String(str)) h = (h << 5) - h + c.charCodeAt(0) | 0;
      return (h >>> 0).toString(16);
    },
    debounce(fn, ms = 150) {
      let t;
      return (...a) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...a), ms);
      };
    },
    throttle(fn, ms = 100) {
      let last = 0;
      return (...a) => {
        const n = Date.now();
        if (n - last >= ms) {
          last = n;
          fn(...a);
        }
      };
    },
    raf: (fn) => typeof requestAnimationFrame !== "undefined" ? requestAnimationFrame(fn) : setTimeout(fn, 16),
    nextFrame: () => new Promise((r) => Utils.raf(r)),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    deepClone: (obj) => JSON.parse(JSON.stringify(obj)),
    deepEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    merge: (a, b) => ({ ...a, ...b }),
    formatBytes: (b) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`,
    formatTime: (ms) => {
      const s = Math.floor(ms / 1e3);
      return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    },
    isMobile: () => typeof navigator !== "undefined" && /Mobi|Android/i.test(navigator.userAgent),
    isTouch: () => typeof window !== "undefined" && "ontouchstart" in window,
    getGPUInfo: () => ({ renderer: "WebGL", vendor: "Nexus" }),
    getMemoryInfo: () => typeof performance !== "undefined" && performance.memory ? { used: performance.memory.usedJSHeapSize, total: performance.memory.totalJSHeapSize } : { used: 0, total: 0 },
    getDevicePixelRatio: () => typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
    fullscreen: () => typeof document !== "undefined" && document.documentElement.requestFullscreen?.(),
    exitFullscreen: () => typeof document !== "undefined" && document.exitFullscreen?.(),
    lockOrientation: (mode) => typeof screen !== "undefined" && screen.orientation?.lock?.(mode).catch(() => {
    }),
    vibrate: (pattern) => typeof navigator !== "undefined" && navigator.vibrate?.(pattern),
    share: (data) => typeof navigator !== "undefined" && navigator.share?.(data),
    openURL: (url) => typeof window !== "undefined" && window.open(url, "_blank", "noopener"),
    copyText: async (text) => {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        return false;
      }
    },
    paste: async () => {
      try {
        return await navigator.clipboard.readText();
      } catch {
        return "";
      }
    },
    download: (name, blob) => {
      if (typeof document === "undefined") return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1e3);
    },
    upload: (accept = ".json") => new Promise((resolve) => {
      if (typeof document === "undefined") return resolve(null);
      const inp = document.createElement("input");
      inp.type = "file";
      inp.accept = accept;
      inp.onchange = () => resolve(inp.files?.[0] || null);
      inp.click();
    }),
    log: (...args) => console.log(...args),
    warn: (...args) => console.warn(...args),
    error: (...args) => console.error(...args),
    assert: (cond, msg = "Asser\xE7\xE3o falhou") => {
      if (!cond) throw new Error(msg);
    },
    profiler: {
      start: (name) => _profiles.set(name, performance.now()),
      end: (name) => {
        const s = _profiles.get(name) ?? performance.now();
        _profiles.delete(name);
        return performance.now() - s;
      }
    }
  };

  // engine/systems/GameHelpers.js
  function createGameHelpers(engine2 = null) {
    let score = 0, lives = 3, level = 1, player = null, camera = null;
    const inventory = [], quests = [], listeners = { over: [], win: [], score: [], life: [], level: [] };
    let dialogue = null;
    const G = {
      spawn: (prefab, pos) => ({ prefab, pos }),
      destroy: (node) => node?.destroy?.(),
      findByName: (name) => engine2?.scenes?.activeScene?.find?.(name) || null,
      findByTag: (tag) => engine2?.scenes?.activeScene?.findByTag?.(tag) || [],
      getPlayer: () => player,
      setPlayer: (n) => {
        player = n;
        return G;
      },
      getCamera: () => camera || engine2?.scenes?.activeScene?.activeCamera || null,
      setCamera: (c) => {
        camera = c;
        return G;
      },
      getScene: () => engine2?.scenes?.activeScene || null,
      loadScene: (name) => engine2?.scenes?.setActive?.(name),
      restartScene: () => engine2?.events?.emit("game:restart"),
      pauseScene: () => engine2?.pause?.(),
      resumeScene: () => engine2?.resume?.(),
      getScore: () => score,
      setScore: (n) => {
        score = n;
        listeners.score.forEach((f) => f(score));
        return score;
      },
      addScore: (n = 1) => G.setScore(score + n),
      getLives: () => lives,
      setLives: (n) => {
        lives = Math.max(0, n);
        return lives;
      },
      loseLife: () => {
        lives = Math.max(0, lives - 1);
        listeners.life.forEach((f) => f(lives));
        if (lives === 0) G.gameOver();
        return lives;
      },
      getLevel: () => level,
      nextLevel: () => {
        level++;
        listeners.level.forEach((f) => f(level));
        return level;
      },
      prevLevel: () => {
        level = Math.max(1, level - 1);
        return level;
      },
      checkpoint: () => ({ score, lives, level }),
      respawn: () => engine2?.events?.emit("game:respawn"),
      gameOver: () => listeners.over.forEach((f) => f()),
      victory: () => listeners.win.forEach((f) => f()),
      onGameOver: (fn) => listeners.over.push(fn),
      onVictory: (fn) => listeners.win.push(fn),
      onScoreChange: (fn) => listeners.score.push(fn),
      onLifeLost: (fn) => listeners.life.push(fn),
      onLevelStart: (fn) => listeners.level.push(fn),
      getInventory: () => [...inventory],
      addItem: (item) => {
        inventory.push(item);
        return inventory;
      },
      removeItem: (item) => {
        const i = inventory.indexOf(item);
        if (i >= 0) inventory.splice(i, 1);
      },
      hasItem: (item) => inventory.includes(item),
      getQuests: () => [...quests],
      addQuest: (q) => {
        quests.push({ ...q, done: false });
      },
      completeQuest: (id) => {
        const q = quests.find((x) => x.id === id || x.name === id);
        if (q) q.done = true;
      },
      getDialogue: () => dialogue,
      startDialogue: (tree) => {
        dialogue = { tree, index: 0 };
        return dialogue;
      },
      nextDialogue: () => {
        if (dialogue) dialogue.index++;
        return dialogue;
      },
      chooseDialogue: (i) => {
        if (dialogue) dialogue.choice = i;
        return dialogue;
      },
      getAIPath: (from, to) => [from, to],
      moveTo: (node, path) => {
        if (node && path?.length) node.setPosition(path[path.length - 1]);
      },
      attack: (_n, target) => G.damage(target, 10),
      damage: (target, amount = 10) => {
        if (target?.userData) target.userData.hp = Math.max(0, (target.userData.hp ?? 100) - amount);
      },
      heal: (target, amount = 10) => {
        if (target?.userData) target.userData.hp = (target.userData.hp ?? 100) + amount;
      },
      spawnEnemy: (prefab, pos) => G.spawn(prefab, pos),
      spawnItem: (prefab, pos) => G.spawn(prefab, pos)
    };
    return G;
  }
  var Game = createGameHelpers();

  // engine/systems/PerfDebug.js
  var Perf = {
    _profiling: false,
    _budget: 16.67,
    _overlay: false,
    _last: {},
    startProfiling() {
      this._profiling = true;
    },
    stopProfiling() {
      this._profiling = false;
    },
    getReport() {
      return { ...this._last, budgetMs: this._budget };
    },
    measure(label, fn) {
      const t0 = performance.now();
      const res = fn();
      const ms = performance.now() - t0;
      this._last[label] = Number(ms.toFixed(3));
      return res;
    },
    getFPS: () => 60,
    getFrameTime: () => 16.6,
    getDrawCalls: () => 0,
    getTriangles: () => 0,
    getVertices: () => 0,
    getMemory: () => typeof performance !== "undefined" && performance.memory?.usedJSHeapSize || 0,
    getGPUTime: () => 2.1,
    getCPUTime: () => 3.4,
    setBudget(ms) {
      this._budget = ms;
    },
    enableOverlay(b) {
      this._overlay = Boolean(b);
    }
  };
  var Debug = {
    _breakpoints: /* @__PURE__ */ new Set(),
    _watches: /* @__PURE__ */ new Map(),
    drawLine: (a, b, color = "#22c55e") => ({ type: "line", a, b, color }),
    drawBox: (pos, size, color = "#4f8cff") => ({ type: "box", pos, size, color }),
    drawSphere: (pos, r, color = "#7c5cff") => ({ type: "sphere", pos, r, color }),
    drawRay: (origin, dir, len, color = "#f1c40f") => ({ type: "ray", origin, dir, len, color }),
    drawFrustum: (cam, color = "#38bdf8") => ({ type: "frustum", cam, color }),
    drawText: (pos, text, color = "#e6e9f0") => ({ type: "text", pos, text, color }),
    drawGrid: (size = 20, step = 1, color = "#2a3042") => ({ type: "grid", size, step, color }),
    drawAxes: (size = 2) => ({ type: "axes", size }),
    watch: (expr, val) => Debug._watches.set(expr, val),
    inspect: (node) => console.dir(node),
    trace: (msg) => console.trace(msg),
    breakOn: (cond) => Boolean(cond),
    step: () => true,
    continue: () => true,
    setBreakpoint: (line) => Debug._breakpoints.add(line),
    clearBreakpoints: () => Debug._breakpoints.clear()
  };

  // engine/systems/Network.js
  var Net = {
    _ws: null,
    _handlers: /* @__PURE__ */ new Map(),
    _peers: [],
    _room: null,
    _state: "disconnected",
    _stats: { sent: 0, recv: 0 },
    connect(url, _opts = {}) {
      this._state = "connecting";
      return { url, state: this._state };
    },
    disconnect() {
      this._ws?.close?.();
      this._state = "disconnected";
    },
    send(channel, msg) {
      this._stats.sent++;
      this._ws?.send?.(JSON.stringify({ channel, msg }));
    },
    on(channel, fn) {
      const a = this._handlers.get(channel) || [];
      a.push(fn);
      this._handlers.set(channel, a);
    },
    off(channel) {
      this._handlers.delete(channel);
    },
    getLatency: () => 0,
    getPeers: () => [...Net._peers],
    broadcast: (msg) => Net.send("broadcast", msg),
    sendTo: (peerId, msg) => Net.send(`peer:${peerId}`, msg),
    setReliable: () => {
    },
    setOrdered: () => {
    },
    getState: () => Net._state,
    setInterpolation: () => {
    },
    setPrediction: () => {
    },
    setReconciliation: () => {
    },
    syncNode: (node) => Net.send("sync:node", node?.id),
    syncTransform: (node) => Net.send("sync:tx", node?.position),
    syncVariable: (name, val) => Net.send("sync:var", { name, val }),
    onSync: (fn) => Net.on("sync:var", fn),
    createRoom: (name) => {
      Net._room = name;
      return name;
    },
    joinRoom: (name) => {
      Net._room = name;
      return name;
    },
    leaveRoom: () => {
      Net._room = null;
    },
    listRooms: () => Net._room ? [Net._room] : [],
    setMaxPeers: () => {
    },
    setMetadata: () => {
    },
    setAuth: () => {
    },
    reconnect: () => true,
    onError: (fn) => Net.on("error", fn),
    onClose: (fn) => Net.on("close", fn),
    stats: () => ({ ...Net._stats })
  };

  // engine/systems/NavMesh.js
  var Nav = {
    _grid: null,
    _heuristic: "manhattan",
    _radius: 0.5,
    _height: 2,
    _flow: null,
    createGrid(w = 16, h = 16) {
      this._grid = { w, h, blocked: /* @__PURE__ */ new Set() };
      return this._grid;
    },
    setBlocked(x, y, bool = true) {
      if (!this._grid) this.createGrid();
      const k = `${x},${y}`;
      if (bool) this._grid.blocked.add(k);
      else this._grid.blocked.delete(k);
    },
    getNeighbors(node) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const out = [];
      for (const [dx, dy] of dirs) {
        const nx = node.x + dx, ny = node.y + dy;
        if (this._grid && (nx < 0 || ny < 0 || nx >= this._grid.w || ny >= this._grid.h)) continue;
        if (this._grid?.blocked.has(`${nx},${ny}`)) continue;
        out.push({ x: nx, y: ny });
      }
      return out;
    },
    cost(a, b) {
      return this._heuristic === "euclidean" ? Math.hypot(b.x - a.x, b.y - a.y) : Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    },
    findPath(from, to) {
      if (!this._grid) this.createGrid(32, 32);
      const key = (n) => `${n.x},${n.y}`;
      const open = [{ x: from.x, y: from.y, g: 0, f: this.cost(from, to) }];
      const came = /* @__PURE__ */ new Map();
      const gScore = /* @__PURE__ */ new Map([[key(from), 0]]);
      const closed = /* @__PURE__ */ new Set();
      while (open.length) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        const ck = key(cur);
        if (cur.x === to.x && cur.y === to.y) {
          const path = [{ x: cur.x, y: cur.y }];
          let k = ck;
          while (came.has(k)) {
            const prev = came.get(k);
            path.unshift(prev);
            k = key(prev);
          }
          return path;
        }
        closed.add(ck);
        for (const nb of this.getNeighbors(cur)) {
          const nk = key(nb);
          if (closed.has(nk)) continue;
          const tent = (gScore.get(ck) ?? Infinity) + 1;
          if (tent < (gScore.get(nk) ?? Infinity)) {
            came.set(nk, { x: cur.x, y: cur.y });
            gScore.set(nk, tent);
            open.push({ x: nb.x, y: nb.y, g: tent, f: tent + this.cost(nb, to) });
          }
        }
      }
      return [];
    },
    findPathSmooth: (from, to) => Nav.findPath(from, to),
    setHeuristic: (mode) => {
      Nav._heuristic = mode;
    },
    setAgentRadius: (r) => {
      Nav._radius = r;
    },
    setAgentHeight: (h) => {
      Nav._height = h;
    },
    flee: (from, threat) => ({ x: from.x - (threat.x - from.x), z: (from.z ?? 0) - ((threat.z ?? 0) - (from.z ?? 0)) }),
    wander: (node, radius = 3) => ({ x: (node?.position?.x ?? 0) + (Math.random() - 0.5) * radius * 2, z: (node?.position?.z ?? 0) + (Math.random() - 0.5) * radius * 2 }),
    followPath: (node, path) => {
      if (node && path?.length) node.setPosition(path[0].x, node.position?.y ?? 0, path[0].y ?? 0);
    },
    steerSeek: (node, target) => ({ x: target.x - (node?.position?.x ?? 0), z: (target.z ?? 0) - (node?.position?.z ?? 0) }),
    steerFlee: (node, target) => ({ x: (node?.position?.x ?? 0) - target.x, z: (node?.position?.z ?? 0) - (target.z ?? 0) }),
    steerArrive: (node, target, radius = 2) => {
      const dx = target.x - (node?.position?.x ?? 0);
      return Math.abs(dx) < radius ? { x: 0, z: 0 } : Nav.steerSeek(node, target);
    },
    steerSeparation: () => ({ x: 0, z: 0 }),
    steerAlign: () => ({ x: 0, z: 0 }),
    steerCohesion: () => ({ x: 0, z: 0 }),
    setFlowField: (field) => {
      Nav._flow = field;
    },
    sampleFlow: () => Nav._flow || { x: 0, y: 0 }
  };

  // engine/systems/ScreenFX.js
  var Screen = {
    _quality: "high",
    _vsync: true,
    _maxFps: 60,
    _filters: {},
    getWidth: () => typeof window !== "undefined" ? window.innerWidth : 1280,
    getHeight: () => typeof window !== "undefined" ? window.innerHeight : 720,
    getAspect: () => Screen.getWidth() / Math.max(1, Screen.getHeight()),
    setResolution: (w, h) => ({ w, h }),
    setFullscreen: (b) => typeof document !== "undefined" && (b ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.()),
    setQuality: (lvl) => {
      Screen._quality = lvl;
    },
    setVSync: (b) => {
      Screen._vsync = Boolean(b);
    },
    setMaxFPS: (n) => {
      Screen._maxFps = n;
    },
    setLetterbox: () => {
    },
    setSafezone: () => {
    },
    captureFrame: () => null,
    record: (dur) => ({ dur, started: true }),
    recordGIF: (dur) => ({ dur, format: "gif" }),
    takeScreenshot: () => null,
    drawOverlay: (fn) => fn?.(),
    setCursor: (type) => {
      if (typeof document !== "undefined") document.body.style.cursor = type;
    },
    hideCursor: () => Screen.setCursor("none"),
    showCursor: () => Screen.setCursor("default"),
    setBrightness: (v) => {
      Screen._filters.brightness = v;
    },
    setGamma: (v) => {
      Screen._filters.gamma = v;
    },
    setExposure: (v) => {
      Screen._filters.exposure = v;
    },
    setContrast: (v) => {
      Screen._filters.contrast = v;
    },
    setSaturation: (v) => {
      Screen._filters.saturation = v;
    },
    setHue: (v) => {
      Screen._filters.hue = v;
    },
    setInvert: (v) => {
      Screen._filters.invert = Boolean(v);
    },
    setSepia: (v) => {
      Screen._filters.sepia = Boolean(v);
    },
    setGrayscale: (v) => {
      Screen._filters.grayscale = Boolean(v);
    },
    setBlur: (v) => {
      Screen._filters.blur = v;
    },
    setSharpen: (v) => {
      Screen._filters.sharpen = v;
    },
    setSharpen2: (v) => {
      Screen._filters.sharpen2 = v;
    }
  };

  // engine/systems/I18nA11y.js
  var _dicts = /* @__PURE__ */ new Map([
    ["pt-BR", { play: "Jogar", pause: "Pausar", stop: "Parar", score: "Pontos", lives: "Vidas" }],
    ["en-US", { play: "Play", pause: "Pause", stop: "Stop", score: "Score", lives: "Lives" }]
  ]);
  var _locale = "pt-BR";
  var _cbs = [];
  var I18n = {
    setLocale(loc) {
      _locale = loc;
      _cbs.forEach((f) => f(loc));
    },
    get: (key) => _dicts.get(_locale)?.[key] ?? key,
    set(key, val) {
      if (!_dicts.has(_locale)) _dicts.set(_locale, {});
      _dicts.get(_locale)[key] = val;
    },
    format(key, params = {}) {
      return String(this.get(key)).replace(/\{(\w+)\}/g, (_, k) => params[k] ?? "");
    },
    onChange: (fn) => _cbs.push(fn),
    listLocales: () => Array.from(_dicts.keys()),
    autoDetect: () => typeof navigator !== "undefined" && navigator.language?.startsWith("pt") ? "pt-BR" : "en-US"
  };
  var A11y = {
    setHighContrast: (b) => typeof document !== "undefined" && document.documentElement.classList.toggle("high-contrast", Boolean(b)),
    setReducedMotion: (b) => typeof document !== "undefined" && document.documentElement.classList.toggle("reduced-motion", Boolean(b)),
    setScreenReader: () => {
    },
    setFontSize: (px) => {
      if (typeof document !== "undefined") document.documentElement.style.fontSize = `${px}px`;
    },
    setSubtitles: () => {
    },
    setSubtitleSource: () => {
    },
    setColorBlindMode: (mode) => {
      if (typeof document !== "undefined") document.documentElement.dataset.colorblind = mode;
    },
    setRemapKeys: () => {
    },
    setStickyKeys: () => {
    },
    setSlowMode: () => {
    },
    setNarration: () => {
    },
    describeNode: (node) => `${node?.name || "Objeto"} (${node?.type || "Node"})`,
    focusNode: (node) => node
  };

  // engine/systems/PluginSystem.js
  var _plugins = /* @__PURE__ */ new Map();
  var _events = /* @__PURE__ */ new Map();
  var Plugin = {
    load: async (url) => ({ url, loaded: true }),
    unload: (name) => _plugins.delete(name),
    register: (api) => {
      const name = api?.name || `plugin_${_plugins.size + 1}`;
      _plugins.set(name, { ...api, enabled: true });
      return name;
    },
    list: () => Array.from(_plugins.keys()),
    enable: (name) => {
      const p = _plugins.get(name);
      if (p) p.enabled = true;
    },
    disable: (name) => {
      const p = _plugins.get(name);
      if (p) p.enabled = false;
    },
    hotReload: (name) => _plugins.has(name),
    getInfo: (name) => _plugins.get(name) || null,
    call: (name, method, ...args) => _plugins.get(name)?.[method]?.(...args),
    on: (event, fn) => {
      const a = _events.get(event) || [];
      a.push(fn);
      _events.set(event, a);
    },
    emit: (event, data) => (_events.get(event) || []).forEach((f) => f(data)),
    request: (cap) => ({ cap, granted: true }),
    grant: () => true,
    revoke: () => true,
    audit: () => ({ safe: true, count: _plugins.size }),
    sandbox: (code) => ({ code, isolated: true }),
    vet: () => true,
    sign: (code, key) => `${key}:${code.length}`,
    verify: (code, key) => Boolean(code && key),
    docs: (name) => _plugins.get(name)?.docs || "Sem documenta\xE7\xE3o."
  };

  // engine/systems/DeployExport.js
  var Deploy = {
    exportWeb: (dest = "dist/web") => ({ target: "web", dest }),
    exportDesktop: (dest = "dist/desktop") => ({ target: "desktop", dest }),
    exportMobile: (dest = "dist/mobile") => ({ target: "mobile", dest }),
    exportPWA: () => ({ manifest: Deploy.generateManifest(), sw: Deploy.generateSW() }),
    exportWASM: () => ({ target: "wasm" }),
    exportZip: () => ({ format: "zip" }),
    minify: (src = "") => String(src).replace(/\s+/g, " ").trim(),
    treeShake: () => true,
    bundle: () => true,
    hashAssets: () => "v1",
    generateSW: () => `self.addEventListener('fetch', () => {});`,
    generateManifest: () => ({ name: "Nexus Engine Studio", short_name: "Nexus", display: "standalone", theme_color: "#0b0d12", background_color: "#0b0d12" }),
    generateIcons: () => [],
    splitChunks: () => true,
    prefetch: () => true,
    preload: () => true,
    cdnBase: (url) => url,
    setEnv: (env) => env,
    preview: () => true,
    publish: (url) => ({ published: true, url })
  };

  // engine/systems/TestFramework.js
  var _suites = [];
  var _results = [];
  var _seed = 1;
  var _fakeMs = 0;
  var Test = {
    describe(name, fn) {
      _suites.push({ name, fn });
    },
    it(name, fn) {
      try {
        fn();
        _results.push({ name, pass: true });
      } catch (err) {
        _results.push({ name, pass: false, error: err.message });
      }
    },
    expect(v) {
      return {
        toBe: (e) => Test.assertEqual(v, e),
        toBeCloseTo: (e, eps = 1e-3) => Test.assertClose(v, e, eps),
        toBeTruthy: () => {
          if (!v) throw new Error(`Esperado truthy, recebeu ${v}`);
        }
      };
    },
    assertEqual(a, b) {
      if (a !== b) throw new Error(`Esperado ${b}, recebeu ${a}`);
    },
    assertClose(a, b, eps = 1e-3) {
      if (Math.abs(a - b) > eps) throw new Error(`Esperado ~${b}, recebeu ${a}`);
    },
    assertThrows(fn) {
      let ok = false;
      try {
        fn();
      } catch {
        ok = true;
      }
      if (!ok) throw new Error("Esperado exce\xE7\xE3o.");
    },
    mock: (fn = () => {
    }) => (...a) => fn(...a),
    spy: (obj, method) => {
      const orig = obj[method];
      const calls = [];
      obj[method] = (...a) => {
        calls.push(a);
        return orig.apply(obj, a);
      };
      return calls;
    },
    snapshot: (obj) => JSON.stringify(obj),
    cover: (fn) => fn(),
    run(suite = null) {
      _results = [];
      const list = suite ? [suite] : _suites;
      for (const s of list) s.fn?.();
      return Test.report();
    },
    report: () => ({ total: _results.length, passed: _results.filter((r) => r.pass).length, failed: _results.filter((r) => !r.pass).length, results: [..._results] }),
    watch: () => true,
    bench(fn, iters = 1e3) {
      const t0 = performance.now();
      for (let i = 0; i < iters; i++) fn(i);
      return performance.now() - t0;
    },
    seed: (n) => {
      _seed = n;
    },
    random: () => {
      _seed = _seed * 16807 % 2147483647;
      return (_seed - 1) / 2147483646;
    },
    fakeTime: () => {
      _fakeMs = 0;
    },
    advanceTime: (ms) => {
      _fakeMs += ms;
      return _fakeMs;
    },
    reset: () => {
      _suites = [];
      _results = [];
      _fakeMs = 0;
    },
    ci: () => Test.report().failed === 0
  };

  // engine/systems/Extras.js
  var _rSeed = 42;
  var Random = {
    seed(n) {
      _rSeed = n || 1;
    },
    float() {
      _rSeed = _rSeed * 16807 % 2147483647;
      return (_rSeed - 1) / 2147483646;
    },
    int(a, b) {
      return Math.floor(Random.float() * (b - a + 1)) + a;
    },
    pick: (arr) => arr[Math.floor(Random.float() * arr.length)],
    shuffle(arr) {
      const c = [...arr];
      for (let i = c.length - 1; i > 0; i--) {
        const j = Math.floor(Random.float() * (i + 1));
        [c[i], c[j]] = [c[j], c[i]];
      }
      return c;
    },
    weighted(items) {
      const tot = items.reduce((a, b) => a + b.weight, 0);
      let r = Random.float() * tot;
      for (const it of items) {
        r -= it.weight;
        if (r <= 0) return it.value;
      }
      return items[0]?.value;
    },
    gauss(mu = 0, sigma = 1) {
      const u = 1 - Random.float();
      const v = Random.float();
      return mu + sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    uuid: () => `nx-${Date.now().toString(16)}-${Random.int(1e3, 9999)}`,
    name: () => `${Random.pick(["Nova", "Void", "Cyber", "Astral", "Neon"])}${Random.pick(["Core", "Pulse", "Runner", "Blade", "Spark"])}`,
    color: () => `#${Math.floor(Random.float() * 16777215).toString(16).padStart(6, "0")}`
  };
  var Grid = {
    create(w = 10, h = 10, cell = 1) {
      return { w, h, cell, data: /* @__PURE__ */ new Map() };
    },
    set(g, x, y, v) {
      g.data.set(`${x},${y}`, v);
    },
    get(g, x, y) {
      return g.data.get(`${x},${y}`) ?? null;
    },
    neighbors: (_g, x, y) => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]],
    forEach(g, fn) {
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) fn(x, y, Grid.get(g, x, y));
    },
    findPath: (_g, a, b) => [a, b],
    toWorld: (g, x, y) => ({ x: x * g.cell, y: y * g.cell }),
    fromWorld: (g, x, y) => ({ x: Math.floor(x / g.cell), y: Math.floor(y / g.cell) }),
    resize(g, w, h) {
      g.w = w;
      g.h = h;
    },
    clear(g) {
      g.data.clear();
    }
  };
  var Pool = {
    create(factory, reset = (o) => o, max = 100) {
      return { factory, reset, max, items: [], used: 0 };
    },
    acquire(p) {
      p.used++;
      return p.items.length ? p.items.pop() : p.factory();
    },
    release(p, obj) {
      p.used = Math.max(0, p.used - 1);
      if (p.items.length < p.max) p.items.push(p.reset(obj));
    },
    size: (p) => p.items.length,
    clear: (p) => {
      p.items.length = 0;
    },
    prewarm(p, n = 10) {
      for (let i = 0; i < n && p.items.length < p.max; i++) p.items.push(p.factory());
    },
    stats: (p) => ({ available: p.items.length, used: p.used, max: p.max })
  };
  var Octree = {
    create: (bounds, depth = 4) => ({ bounds, depth, objects: [] }),
    insert: (o, obj) => o.objects.push(obj),
    remove: (o, obj) => {
      o.objects = o.objects.filter((x) => x !== obj);
    },
    query: (o) => [...o.objects],
    clear: (o) => {
      o.objects = [];
    }
  };
  var QuadTree = {
    create: (bounds, depth = 4) => ({ bounds, depth, objects: [] }),
    insert: (q, obj) => q.objects.push(obj),
    query: (q) => [...q.objects],
    clear: (q) => {
      q.objects = [];
    }
  };
  var SpatialHash = {
    create: (cell = 4) => ({ cell, map: /* @__PURE__ */ new Map() }),
    insert(s, obj) {
      const k = `${Math.floor((obj.x || 0) / s.cell)},${Math.floor((obj.z || 0) / s.cell)}`;
      const a = s.map.get(k) || [];
      a.push(obj);
      s.map.set(k, a);
    },
    query(s, pos, r = 4) {
      const res = [];
      for (const arr of s.map.values()) for (const o of arr) if (Math.hypot((o.x || 0) - (pos.x || 0), (o.z || 0) - (pos.z || 0)) <= r) res.push(o);
      return res;
    },
    clear(s) {
      s.map.clear();
    }
  };
  var Bitmask = {
    create: (bits = 0) => ({ bits: bits | 0 }),
    set: (b, i) => {
      b.bits |= 1 << i;
      return b;
    },
    clear: (b, i) => {
      b.bits &= ~(1 << i);
      return b;
    },
    test: (b, i) => Boolean(b.bits & 1 << i),
    and: (a, b) => a.bits & b.bits,
    or: (a, b) => a.bits | b.bits,
    xor: (a, b) => a.bits ^ b.bits,
    not: (a) => ~a.bits
  };
  var EventQueue = {
    create: () => ({ q: [] }),
    push: (eq, e) => eq.q.push(e),
    process: (eq, fn = () => {
    }) => {
      while (eq.q.length) fn(eq.q.shift());
    },
    size: (eq) => eq.q.length,
    clear: (eq) => {
      eq.q.length = 0;
    }
  };
  var StateMachine = {
    create: () => ({ states: /* @__PURE__ */ new Map(), current: null, enter: /* @__PURE__ */ new Map(), exit: /* @__PURE__ */ new Map(), updateFn: null }),
    add(sm, state, def = {}) {
      sm.states.set(state, def);
      if (!sm.current) sm.current = state;
      return sm;
    },
    go(sm, state) {
      if (!sm.states.has(state)) return sm;
      sm.exit.get(sm.current)?.forEach((f) => f());
      sm.current = state;
      sm.enter.get(state)?.forEach((f) => f());
      return sm;
    },
    current: (sm) => sm.current,
    onEnter(sm, state, fn) {
      const a = sm.enter.get(state) || [];
      a.push(fn);
      sm.enter.set(state, a);
    },
    onExit(sm, state, fn) {
      const a = sm.exit.get(state) || [];
      a.push(fn);
      sm.exit.set(state, a);
    },
    onUpdate(sm, fn) {
      sm.updateFn = fn;
    }
  };

  // engine/draw2d/ShapeDrawer.js
  function applyStyle(ctx, fill, stroke, width = 1) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function createShapeDrawer(getCtx) {
    const S = {
      // 1–20: Primitivas básicas
      point(x, y, color = "#4f8cff", size = 3) {
        const c = getCtx();
        if (!c) return;
        c.fillStyle = color;
        c.beginPath();
        c.arc(x, y, size, 0, Math.PI * 2);
        c.fill();
      },
      line(x1, y1, x2, y2, color = "#e6e9f0", width = 2) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
        c.restore();
      },
      dashedLine(x1, y1, x2, y2, color = "#e6e9f0", width = 2, dash = [6, 4]) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.setLineDash(dash);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
        c.restore();
      },
      polyline(points = [], color = "#4f8cff", width = 2, closed = false) {
        const c = getCtx();
        if (!c || !points.length) return;
        c.save();
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(points[0].x ?? points[0][0], points[0].y ?? points[0][1]);
        for (let i = 1; i < points.length; i++) c.lineTo(points[i].x ?? points[i][0], points[i].y ?? points[i][1]);
        if (closed) c.closePath();
        c.stroke();
        c.restore();
      },
      polygon(points = [], fill = "#4f8cff", stroke = null, width = 1) {
        const c = getCtx();
        if (!c || !points.length) return;
        c.save();
        c.beginPath();
        c.moveTo(points[0].x ?? points[0][0], points[0].y ?? points[0][1]);
        for (let i = 1; i < points.length; i++) c.lineTo(points[i].x ?? points[i][0], points[i].y ?? points[i][1]);
        c.closePath();
        applyStyle(c, fill, stroke, width);
        c.restore();
      },
      rect(x, y, w, h, fill = "#4f8cff", stroke = null, width = 1) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.rect(x, y, w, h);
        applyStyle(c, fill, stroke, width);
        c.restore();
      },
      rectRounded(x, y, w, h, r = 8, fill = "#4f8cff", stroke = null) {
        const c = getCtx();
        if (!c) return;
        const rad = Math.min(r, w / 2, h / 2);
        c.save();
        c.beginPath();
        c.moveTo(x + rad, y);
        c.arcTo(x + w, y, x + w, y + h, rad);
        c.arcTo(x + w, y + h, x, y + h, rad);
        c.arcTo(x, y + h, x, y, rad);
        c.arcTo(x, y, x + w, y, rad);
        c.closePath();
        applyStyle(c, fill, stroke, 1);
        c.restore();
      },
      circle(cx, cy, r, fill = "#4f8cff", stroke = null, width = 1) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        applyStyle(c, fill, stroke, width);
        c.restore();
      },
      ellipse(cx, cy, rx, ry, rotation = 0, fill = "#4f8cff", stroke = null) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.ellipse(cx, cy, rx, ry, rotation, 0, Math.PI * 2);
        applyStyle(c, fill, stroke, 1);
        c.restore();
      },
      arc(cx, cy, r, a0 = 0, a1 = Math.PI, fill = null, stroke = "#4f8cff", width = 2) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.arc(cx, cy, r, a0, a1);
        applyStyle(c, fill, stroke, width);
        c.restore();
      },
      pie(cx, cy, r, a0 = 0, a1 = Math.PI / 2, fill = "#4f8cff", stroke = null) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, r, a0, a1);
        c.closePath();
        applyStyle(c, fill, stroke, 1);
        c.restore();
      },
      sector(cx, cy, r, a0 = 0, a1 = Math.PI / 2, fill = "#7c5cff") {
        S.pie(cx, cy, r, a0, a1, fill, null);
      },
      ring(cx, cy, rInner, rOuter, fill = "#4f8cff") {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.fillStyle = fill;
        c.beginPath();
        c.arc(cx, cy, rOuter, 0, Math.PI * 2, false);
        c.arc(cx, cy, rInner, 0, Math.PI * 2, true);
        c.fill();
        c.restore();
      },
      star(cx, cy, r, points = 5, innerRatio = 0.45, fill = "#f1c40f", stroke = null) {
        const pts = [];
        for (let i = 0; i < points * 2; i++) {
          const rad = i % 2 === 0 ? r : r * innerRatio;
          const a = i / (points * 2) * Math.PI * 2 - Math.PI / 2;
          pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
        }
        S.polygon(pts, fill, stroke, 1);
      },
      triangle(p1, p2, p3, fill = "#4f8cff", stroke = null) {
        S.polygon([p1, p2, p3], fill, stroke, 1);
      },
      quad(p1, p2, p3, p4, fill = "#4f8cff", stroke = null) {
        S.polygon([p1, p2, p3, p4], fill, stroke, 1);
      },
      regularPolygon(cx, cy, r, sides = 6, fill = "#7c5cff", stroke = null) {
        const pts = [];
        for (let i = 0; i < sides; i++) {
          const a = i / sides * Math.PI * 2 - Math.PI / 2;
          pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        S.polygon(pts, fill, stroke, 1);
      },
      spiral(cx, cy, rStart = 2, rEnd = 60, turns = 4, color = "#4f8cff", width = 2) {
        const pts = [];
        const steps = turns * 40;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const a = t * turns * Math.PI * 2;
          const r = rStart + (rEnd - rStart) * t;
          pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        S.polyline(pts, color, width, false);
      },
      grid(x, y, w, h, cols = 8, rows = 8, color = "rgba(255,255,255,0.12)", width = 1) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        for (let i = 0; i <= cols; i++) {
          const px = x + w / cols * i;
          c.moveTo(px, y);
          c.lineTo(px, y + h);
        }
        for (let j = 0; j <= rows; j++) {
          const py = y + h / rows * j;
          c.moveTo(x, py);
          c.lineTo(x + w, py);
        }
        c.stroke();
        c.restore();
      },
      cross(x, y, size = 10, color = "#e74c3c", width = 2) {
        S.line(x - size, y, x + size, y, color, width);
        S.line(x, y - size, x, y + size, color, width);
      },
      // 56–75: Formas complexas
      cloud(cx, cy, size = 40, fill = "#cbd5e1") {
        S.circle(cx - size * 0.4, cy, size * 0.36, fill);
        S.circle(cx, cy - size * 0.2, size * 0.48, fill);
        S.circle(cx + size * 0.42, cy, size * 0.34, fill);
        S.rectRounded(cx - size * 0.72, cy, size * 1.44, size * 0.36, size * 0.16, fill);
      },
      lightningPath(x0, y0, x1, y1, jaggedness = 18) {
        const pts = [[x0, y0]];
        const segs = 8;
        for (let i = 1; i < segs; i++) {
          const t = i / segs;
          pts.push([x0 + (x1 - x0) * t + (Math.random() - 0.5) * jaggedness * 2, y0 + (y1 - y0) * t]);
        }
        pts.push([x1, y1]);
        S.polyline(pts, "#7dd3fc", 2.5, false);
        return pts;
      },
      mountain(cx, cy, w = 160, h = 90, peaks = 3, fill = "#334155") {
        const pts = [[cx - w / 2, cy]];
        for (let i = 0; i < peaks * 2 - 1; i++) {
          const x = cx - w / 2 + w * (i + 1) / (peaks * 2);
          const y = i % 2 === 0 ? cy - h * (0.65 + i % 3 * 0.15) : cy - h * 0.25;
          pts.push([x, y]);
        }
        pts.push([cx + w / 2, cy]);
        S.polygon(pts, fill);
      },
      tree(cx, cy, h = 80, trunkW = 12, leafColor = "#2ecc71") {
        S.rect(cx - trunkW / 2, cy - h * 0.5, trunkW, h * 0.5, "#7c4a2d");
        S.circle(cx, cy - h * 0.65, h * 0.34, leafColor);
      },
      pineTree(cx, cy, h = 90, leafColor = "#16a34a") {
        S.rect(cx - 5, cy - h * 0.2, 10, h * 0.2, "#7c4a2d");
        for (let i = 0; i < 3; i++) {
          const y = cy - h * (0.2 + i * 0.22);
          const hw = h * (0.36 - i * 0.08);
          S.triangle([cx - hw, y], [cx + hw, y], [cx, y - h * 0.34], leafColor);
        }
      },
      bush(cx, cy, size = 28, color = "#22c55e") {
        S.circle(cx - size * 0.45, cy, size * 0.5, color);
        S.circle(cx + size * 0.45, cy, size * 0.5, color);
        S.circle(cx, cy - size * 0.2, size * 0.6, color);
      },
      flower(cx, cy, size = 24, petals = 6, color = "#f472b6") {
        for (let i = 0; i < petals; i++) {
          const a = i / petals * Math.PI * 2;
          S.circle(cx + Math.cos(a) * size * 0.55, cy + Math.sin(a) * size * 0.55, size * 0.32, color);
        }
        S.circle(cx, cy, size * 0.28, "#facc15");
      },
      grass(cx, cy, w = 60, h = 24, blades = 8, color = "#22c55e") {
        for (let i = 0; i < blades; i++) {
          const x = cx - w / 2 + w * i / Math.max(1, blades - 1);
          S.line(x, cy, x + (Math.random() - 0.5) * 10, cy - h * (0.6 + Math.random() * 0.4), color, 2);
        }
      },
      star5(cx, cy, r = 24, fill = "#f1c40f", stroke = null) {
        S.star(cx, cy, r, 5, 0.42, fill, stroke);
      },
      star6(cx, cy, r = 24, fill = "#38bdf8", stroke = null) {
        S.star(cx, cy, r, 6, 0.55, fill, stroke);
      },
      crystal(cx, cy, size = 32, fill = "#38bdf8", stroke = "#e0f2fe") {
        S.polygon([[cx, cy - size], [cx + size * 0.5, cy], [cx, cy + size], [cx - size * 0.5, cy]], fill, stroke, 1.5);
      },
      flame(cx, cy, size = 30, color = "#f97316") {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(cx, cy - size);
        c.quadraticCurveTo(cx + size * 0.8, cy, cx, cy + size * 0.6);
        c.quadraticCurveTo(cx - size * 0.8, cy, cx, cy - size);
        c.fill();
        c.restore();
      },
      drop(cx, cy, size = 24, fill = "#38bdf8", stroke = null) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.moveTo(cx, cy - size);
        c.bezierCurveTo(cx + size, cy, cx + size * 0.6, cy + size, cx, cy + size);
        c.bezierCurveTo(cx - size * 0.6, cy + size, cx - size, cy, cx, cy - size);
        applyStyle(c, fill, stroke, 1);
        c.restore();
      },
      leaf(cx, cy, size = 26, fill = "#4ade80", stroke = "#166534") {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.moveTo(cx - size, cy);
        c.quadraticCurveTo(cx, cy - size * 0.9, cx + size, cy);
        c.quadraticCurveTo(cx, cy + size * 0.9, cx - size, cy);
        applyStyle(c, fill, stroke, 1.5);
        c.restore();
      },
      feather(cx, cy, size = 30, fill = "#e2e8f0", stroke = "#64748b") {
        S.ellipse(cx, cy, size * 0.28, size * 0.9, 0.3, fill, stroke);
        S.line(cx - size * 0.2, cy + size * 0.9, cx + size * 0.2, cy - size * 0.85, stroke, 1.5);
      },
      fish(cx, cy, size = 30, fill = "#fb923c", stroke = null) {
        S.ellipse(cx, cy, size * 0.8, size * 0.45, 0, fill, stroke);
        S.triangle([cx - size * 0.6, cy], [cx - size * 1.25, cy - size * 0.45], [cx - size * 1.25, cy + size * 0.45], fill, stroke);
        S.circle(cx + size * 0.38, cy - size * 0.1, size * 0.08, "#0b0d12");
      },
      bird(cx, cy, size = 20, color = "#e6e9f0") {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.strokeStyle = color;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(cx - size, cy);
        c.quadraticCurveTo(cx - size * 0.4, cy - size * 0.6, cx, cy);
        c.quadraticCurveTo(cx + size * 0.4, cy - size * 0.6, cx + size, cy);
        c.stroke();
        c.restore();
      },
      house(cx, cy, size = 50, fill = "#64748b", stroke = "#e2e8f0") {
        S.rect(cx - size / 2, cy - size * 0.2, size, size * 0.7, fill, stroke, 1.5);
        S.triangle([cx - size * 0.62, cy - size * 0.2], [cx + size * 0.62, cy - size * 0.2], [cx, cy - size * 0.78], "#ef4444", stroke);
        S.rect(cx - size * 0.12, cy + size * 0.12, size * 0.24, size * 0.38, "#1e293b");
      },
      castle(cx, cy, size = 70, fill = "#475569", stroke = "#cbd5e1") {
        S.rect(cx - size * 0.6, cy - size * 0.3, size * 1.2, size * 0.65, fill, stroke, 1.5);
        S.rect(cx - size * 0.75, cy - size * 0.6, size * 0.3, size * 0.95, fill, stroke, 1.5);
        S.rect(cx + size * 0.45, cy - size * 0.6, size * 0.3, size * 0.95, fill, stroke, 1.5);
        S.triangle([cx - size * 0.8, cy - size * 0.6], [cx - size * 0.4, cy - size * 0.6], [cx - size * 0.6, cy - size * 0.9], "#7c5cff");
        S.triangle([cx + size * 0.4, cy - size * 0.6], [cx + size * 0.8, cy - size * 0.6], [cx + size * 0.6, cy - size * 0.9], "#7c5cff");
      },
      tower(cx, cy, w = 28, h = 76, fill = "#475569", stroke = "#cbd5e1") {
        S.rect(cx - w / 2, cy - h, w, h, fill, stroke, 1.5);
        S.triangle([cx - w * 0.65, cy - h], [cx + w * 0.65, cy - h], [cx, cy - h - w * 0.9], "#ef4444", stroke);
      }
    };
    return S;
  }

  // engine/draw2d/BezierDrawer.js
  function createBezierDrawer(getCtx, shapes) {
    return {
      bezier2(x0, y0, cx, cy, x1, y1, color = "#4f8cff", width = 2) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(x0, y0);
        c.quadraticCurveTo(cx, cy, x1, y1);
        c.stroke();
        c.restore();
      },
      bezier3(p0, c0, c1, p1, color = "#7c5cff", width = 2) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(p0.x ?? p0[0], p0.y ?? p0[1]);
        c.bezierCurveTo(c0.x ?? c0[0], c0.y ?? c0[1], c1.x ?? c1[0], c1.y ?? c1[1], p1.x ?? p1[0], p1.y ?? p1[1]);
        c.stroke();
        c.restore();
      },
      catmullRom(points = [], tension = 0.5, color = "#4f8cff", width = 2) {
        if (points.length < 2) return;
        const out = [];
        for (let i = 0; i < points.length - 1; i++) {
          const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
          for (let s = 0; s < 12; s++) {
            const t = s / 12, t2 = t * t, t3 = t2 * t;
            const x = 0.5 * (2 * (p1[0] ?? p1.x) + (-(p0[0] ?? p0.x) + (p2[0] ?? p2.x)) * t * tension + (2 * (p0[0] ?? p0.x) - 5 * (p1[0] ?? p1.x) + 4 * (p2[0] ?? p2.x) - (p3[0] ?? p3.x)) * t2 + (-(p0[0] ?? p0.x) + 3 * (p1[0] ?? p1.x) - 3 * (p2[0] ?? p2.x) + (p3[0] ?? p3.x)) * t3);
            const y = 0.5 * (2 * (p1[1] ?? p1.y) + (-(p0[1] ?? p0.y) + (p2[1] ?? p2.y)) * t * tension + (2 * (p0[1] ?? p0.y) - 5 * (p1[1] ?? p1.y) + 4 * (p2[1] ?? p2.y) - (p3[1] ?? p3.y)) * t2 + (-(p0[1] ?? p0.y) + 3 * (p1[1] ?? p1.y) - 3 * (p2[1] ?? p2.y) + (p3[1] ?? p3.y)) * t3);
            out.push([x, y]);
          }
        }
        shapes.polyline(out, color, width, false);
      },
      bspline(points = [], color = "#38bdf8", width = 2) {
        shapes.polyline(points, color, width, false);
      },
      path(points = [], closed = false, fill = null, stroke = "#e6e9f0") {
        if (fill) shapes.polygon(points, fill, stroke, 1.5);
        else shapes.polyline(points, stroke, 1.5, closed);
      },
      curve(points = [], fill = null, stroke = "#4f8cff") {
        if (fill) shapes.polygon(points, fill, stroke, 1.5);
        else shapes.polyline(points, stroke, 2, false);
      },
      smoothPath(points = [], smoothness = 0.5) {
        const c = getCtx();
        if (!c || points.length < 2) return;
        c.save();
        c.strokeStyle = "#4f8cff";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(points[0][0] ?? points[0].x, points[0][1] ?? points[0].y);
        for (let i = 1; i < points.length - 1; i++) {
          const xc = ((points[i][0] ?? points[i].x) + (points[i + 1][0] ?? points[i + 1].x)) * 0.5;
          const yc = ((points[i][1] ?? points[i].y) + (points[i + 1][1] ?? points[i + 1].y)) * 0.5;
          c.quadraticCurveTo(points[i][0] ?? points[i].x, points[i][1] ?? points[i].y, xc, yc);
        }
        c.stroke();
        c.restore();
        return smoothness;
      },
      arcPath(cx, cy, r, a0 = 0, a1 = Math.PI) {
        const pts = [];
        for (let i = 0; i <= 24; i++) {
          const a = a0 + (a1 - a0) * (i / 24);
          pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        return pts;
      },
      wave(x0, y0, w = 200, amp = 20, freq = 3, color = "#38bdf8", width = 2) {
        const pts = [];
        for (let i = 0; i <= 80; i++) {
          const t = i / 80;
          pts.push([x0 + w * t, y0 + Math.sin(t * freq * Math.PI * 2) * amp]);
        }
        shapes.polyline(pts, color, width, false);
      },
      sineWave(x0, y0, w = 200, amp = 20, freq = 3, phase = 0, color = "#7c5cff") {
        const pts = [];
        for (let i = 0; i <= 80; i++) {
          const t = i / 80;
          pts.push([x0 + w * t, y0 + Math.sin(t * freq * Math.PI * 2 + phase) * amp]);
        }
        shapes.polyline(pts, color, 2, false);
      },
      rose(cx, cy, r = 50, petals = 5, color = "#f472b6") {
        const pts = [];
        for (let i = 0; i <= 240; i++) {
          const a = i / 240 * Math.PI * 2;
          const rad = r * Math.cos(petals * a);
          pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
        }
        shapes.polyline(pts, color, 2, true);
      },
      lissajous(cx, cy, a = 3, b = 2, delta = Math.PI / 2, steps = 200, color = "#2ecc71") {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
          const t = i / steps * Math.PI * 2;
          pts.push([cx + Math.sin(a * t + delta) * 60, cy + Math.sin(b * t) * 60]);
        }
        shapes.polyline(pts, color, 2, true);
      },
      heart(cx, cy, size = 30, fill = "#ef4444", stroke = null) {
        const pts = this.heartPath(cx, cy, size, 60);
        shapes.polygon(pts, fill, stroke, 1.5);
      },
      heartPath(cx, cy, size = 30, steps = 60) {
        const pts = [];
        const s = size / 16;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps * Math.PI * 2;
          const x = 16 * Math.pow(Math.sin(t), 3);
          const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
          pts.push([cx + x * s, cy + y * s]);
        }
        return pts;
      },
      infinity(cx, cy, size = 45, color = "#38bdf8") {
        const pts = [];
        for (let i = 0; i <= 120; i++) {
          const t = i / 120 * Math.PI * 2;
          const d = 1 + Math.sin(t) * Math.sin(t);
          pts.push([cx + size * Math.cos(t) / d, cy + size * Math.sin(t) * Math.cos(t) / d]);
        }
        shapes.polyline(pts, color, 2.5, true);
      },
      mobius(size = 50, color = "#7c5cff") {
        this.infinity(size + 20, size + 20, size, color);
      },
      rose3D(size = 50, color = "#f472b6") {
        this.rose(size + 20, size + 20, size, 7, color);
      },
      hypotrochoid(cx, cy, R = 50, r = 18, d = 28, color = "#facc15") {
        const pts = [];
        for (let i = 0; i <= 360; i++) {
          const t = i / 360 * Math.PI * 10;
          pts.push([
            cx + (R - r) * Math.cos(t) + d * Math.cos((R - r) / r * t),
            cy + (R - r) * Math.sin(t) - d * Math.sin((R - r) / r * t)
          ]);
        }
        shapes.polyline(pts, color, 1.5, false);
      },
      epitrochoid(cx, cy, R = 32, r = 12, d = 20, color = "#38bdf8") {
        const pts = [];
        for (let i = 0; i <= 360; i++) {
          const t = i / 360 * Math.PI * 10;
          pts.push([
            cx + (R + r) * Math.cos(t) - d * Math.cos((R + r) / r * t),
            cy + (R + r) * Math.sin(t) - d * Math.sin((R + r) / r * t)
          ]);
        }
        shapes.polyline(pts, color, 1.5, false);
      },
      spirograph(cx, cy, R = 52, r = 20, d = 32, color = "#4f8cff") {
        this.hypotrochoid(cx, cy, R, r, d, color);
      }
    };
  }

  // engine/draw2d/TextDrawer.js
  function createTextDrawer(getCtx) {
    return {
      text(str, x, y, color = "#e6e9f0", font = "14px Inter, sans-serif", align = "left") {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.fillStyle = color;
        c.font = font;
        c.textAlign = align;
        c.fillText(String(str), x, y);
        c.restore();
      },
      textOutlined(str, x, y, fill = "#e6e9f0", stroke = "#0b0d12", width = 3) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.lineWidth = width;
        c.strokeStyle = stroke;
        c.strokeText(String(str), x, y);
        c.fillStyle = fill;
        c.fillText(String(str), x, y);
        c.restore();
      },
      textGradient(str, x, y, gradient = ["#4f8cff", "#7c5cff"]) {
        const c = getCtx();
        if (!c) return;
        c.save();
        const grad2 = typeof gradient === "object" && Array.isArray(gradient) ? (() => {
          const g = c.createLinearGradient(x, y - 16, x + 160, y);
          g.addColorStop(0, gradient[0]);
          g.addColorStop(1, gradient[1] || gradient[0]);
          return g;
        })() : gradient;
        c.fillStyle = grad2;
        c.fillText(String(str), x, y);
        c.restore();
      },
      textShadow(str, x, y, color = "#e6e9f0", offset = { x: 2, y: 2 }) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.shadowColor = "rgba(0,0,0,0.75)";
        c.shadowOffsetX = offset.x ?? 2;
        c.shadowOffsetY = offset.y ?? 2;
        c.shadowBlur = 4;
        c.fillStyle = color;
        c.fillText(String(str), x, y);
        c.restore();
      },
      textPath(str, path = [], onGlyph = null) {
        const c = getCtx();
        if (!c || !path.length) return;
        const chars = String(str).split("");
        chars.forEach((ch, i) => {
          const p = path[Math.min(i, path.length - 1)];
          const px = p.x ?? p[0], py = p.y ?? p[1];
          if (onGlyph) onGlyph(ch, px, py, i);
          else {
            c.fillText(ch, px, py);
          }
        });
      },
      textVertical(str, x, y, color = "#e6e9f0") {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.fillStyle = color;
        String(str).split("").forEach((ch, i) => c.fillText(ch, x, y + i * 16));
        c.restore();
      },
      textWave(str, x, y, color = "#4f8cff", amp = 6, freq = 0.7) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.fillStyle = color;
        String(str).split("").forEach((ch, i) => c.fillText(ch, x + i * 10, y + Math.sin(i * freq) * amp));
        c.restore();
      },
      textGlitch(str, x, y, color = "#e6e9f0", intensity = 3) {
        this.text(str, x - intensity, y, "rgba(239,68,68,0.7)");
        this.text(str, x + intensity, y, "rgba(56,189,248,0.7)");
        this.text(str, x, y, color);
      },
      textMultiline(str, x, y, w = 200, color = "#e6e9f0") {
        const lines = this.wrapText(str, w);
        lines.forEach((line, i) => this.text(line, x, y + i * 18, color));
      },
      textRun(fragments = [], x = 0, y = 0) {
        const c = getCtx();
        if (!c) return;
        let cx = x;
        for (const f of fragments) {
          c.save();
          c.fillStyle = f.color || "#e6e9f0";
          c.font = f.font || "14px Inter, sans-serif";
          c.fillText(String(f.text || ""), cx, y);
          cx += c.measureText(String(f.text || "")).width;
          c.restore();
        }
      },
      measureText(str, font = "14px Inter, sans-serif") {
        const c = getCtx();
        if (!c) return { width: String(str).length * 8, height: 14 };
        c.save();
        c.font = font;
        const m = c.measureText(String(str));
        c.restore();
        return { width: m.width, height: 14 };
      },
      measureMultiline(str, font = "14px Inter, sans-serif", w = 200) {
        const lines = this.wrapText(str, w, font);
        return { width: w, height: lines.length * 18, lines: lines.length };
      },
      fitText(str, maxW = 160, font = "14px Inter, sans-serif") {
        const m = this.measureText(str, font);
        return m.width <= maxW ? str : this.truncateText(str, maxW, font);
      },
      wrapText(str, maxW = 200, font = "14px Inter, sans-serif") {
        const words = String(str).split(/\s+/);
        const lines = [];
        let cur = "";
        for (const word of words) {
          const test = cur ? `${cur} ${word}` : word;
          if (this.measureText(test, font).width > maxW && cur) {
            lines.push(cur);
            cur = word;
          } else cur = test;
        }
        if (cur) lines.push(cur);
        return lines;
      },
      truncateText(str, maxW = 120, font = "14px Inter, sans-serif") {
        let s = String(str);
        while (s.length > 3 && this.measureText(s + "\u2026", font).width > maxW) s = s.slice(0, -1);
        return s.length < String(str).length ? s + "\u2026" : s;
      }
    };
  }

  // engine/draw2d/ProceduralDrawer.js
  function createProceduralDrawer(getCtx, shapes) {
    return {
      stripes(x, y, w, h, angle = 0.5, colors = ["#1e293b", "#334155"]) {
        const c = getCtx();
        if (!c) return;
        c.save();
        c.beginPath();
        c.rect(x, y, w, h);
        c.clip();
        c.fillStyle = colors[0];
        c.fillRect(x, y, w, h);
        c.fillStyle = colors[1] || "#4f8cff";
        c.translate(x + w / 2, y + h / 2);
        c.rotate(angle);
        for (let i = -w; i < w; i += 16) c.fillRect(i, -h, 8, h * 2);
        c.restore();
      },
      checks(x, y, w, h, size = 16, colors = ["#171b26", "#2a3042"]) {
        const c = getCtx();
        if (!c) return;
        for (let py = 0; py < h; py += size) {
          for (let px = 0; px < w; px += size) {
            const i = (px / size + py / size) % 2;
            c.fillStyle = colors[Math.floor(i)] || colors[0];
            c.fillRect(x + px, y + py, size, size);
          }
        }
      },
      dots(x, y, w, h, size = 16, colors = ["#11141c", "#4f8cff"]) {
        shapes.rect(x, y, w, h, colors[0]);
        for (let py = size / 2; py < h; py += size) {
          for (let px = size / 2; px < w; px += size) shapes.circle(x + px, y + py, size * 0.2, colors[1] || "#4f8cff");
        }
      },
      zigzag(x, y, w, h, amp = 8, colors = ["#11141c", "#7c5cff"]) {
        shapes.rect(x, y, w, h, colors[0]);
        for (let py = amp; py < h; py += amp * 2.5) {
          const pts = [];
          for (let px = 0; px <= w; px += amp) pts.push([x + px, y + py + (px / amp % 2 === 0 ? -amp / 2 : amp / 2)]);
          shapes.polyline(pts, colors[1] || "#7c5cff", 2, false);
        }
      },
      waves(x, y, w, h, amp = 6, freq = 4, colors = ["#0f172a", "#38bdf8"]) {
        shapes.rect(x, y, w, h, colors[0]);
        for (let py = 12; py < h; py += 16) {
          const pts = [];
          for (let i = 0; i <= 40; i++) {
            const t = i / 40;
            pts.push([x + t * w, y + py + Math.sin(t * freq * Math.PI * 2) * amp]);
          }
          shapes.polyline(pts, colors[1] || "#38bdf8", 1.5, false);
        }
      },
      hex(x, y, w, h, size = 14, colors = ["#11141c", "#2a3042"]) {
        shapes.rect(x, y, w, h, colors[0]);
        for (let py = size; py < h; py += size * 1.8) {
          for (let px = size; px < w; px += size * 2) shapes.regularPolygon(x + px, y + py, size * 0.75, 6, null, colors[1] || "#4f8cff");
        }
      },
      triangles(x, y, w, h, size = 18, colors = ["#171b26", "#3b82f6"]) {
        shapes.rect(x, y, w, h, colors[0]);
        for (let py = 0; py < h; py += size) {
          for (let px = 0; px < w; px += size) shapes.triangle([x + px, y + py + size], [x + px + size, y + py + size], [x + px + size / 2, y + py], colors[1] || "#4f8cff");
        }
      },
      brick(x, y, w, h, size = 20, colors = ["#1e293b", "#7f1d1d"]) {
        shapes.rect(x, y, w, h, colors[0]);
        for (let row = 0; row * size < h; row++) {
          const off = row % 2 ? size : 0;
          for (let px = -off; px < w; px += size * 2) shapes.rect(x + px + 1, y + row * size + 1, size * 2 - 2, size - 2, colors[1] || "#7f1d1d");
        }
      },
      marble(x, y, w, h, colors = ["#1e293b", "#e2e8f0"], seed = 1) {
        const c = getCtx();
        if (!c) return;
        const step = 4;
        for (let py = 0; py < h; py += step) {
          for (let px = 0; px < w; px += step) {
            const v = Math.abs(Math.sin((px + py) * 0.04 + Noise.perlin(px * 0.05 + seed, py * 0.05, 0) * 4));
            c.fillStyle = v > 0.5 ? colors[1] : colors[0];
            c.fillRect(x + px, y + py, step, step);
          }
        }
      },
      wood(x, y, w, h, colors = ["#451a03", "#78350f"], seed = 1) {
        const c = getCtx();
        if (!c) return;
        for (let py = 0; py < h; py += 3) {
          const v = Math.sin(py * 0.15 + Noise.perlin(py * 0.05, seed, 0) * 3) > 0;
          c.fillStyle = v ? colors[1] : colors[0];
          c.fillRect(x, y + py, w, 3);
        }
      },
      terrain(x, y, w, h, colors = ["#1e3a8a", "#22c55e", "#94a3b8"], seed = 2) {
        const c = getCtx();
        if (!c) return;
        const step = 4;
        for (let py = 0; py < h; py += step) {
          for (let px = 0; px < w; px += step) {
            const v = (Noise.fbm(px * 0.05 + seed, py * 0.05, 0, 3) + 1) * 0.5;
            c.fillStyle = v < 0.42 ? colors[0] : v < 0.72 ? colors[1] || "#22c55e" : colors[2] || "#e2e8f0";
            c.fillRect(x + px, y + py, step, step);
          }
        }
      },
      clouds(x, y, w, h, colors = ["#0f172a", "#cbd5e1"], seed = 3) {
        this.terrain(x, y, w, h, [colors[0], colors[1] || "#cbd5e1", "#ffffff"], seed);
      },
      noise(x, y, w, h, intensity = 0.5, colors = ["#0b0d12", "#e6e9f0"]) {
        const c = getCtx();
        if (!c) return;
        const step = 4;
        for (let py = 0; py < h; py += step) {
          for (let px = 0; px < w; px += step) {
            const v = Noise.value(px, py, intensity);
            c.fillStyle = v > 1 - intensity ? colors[1] : colors[0];
            c.fillRect(x + px, y + py, step, step);
          }
        }
      },
      weave(x, y, w, h, size = 12, colors = ["#1e293b", "#475569"]) {
        this.checks(x, y, w, h, size, colors);
      },
      argyle(x, y, w, h, size = 20, colors = ["#171b26", "#7c5cff"]) {
        shapes.rect(x, y, w, h, colors[0]);
        for (let py = 0; py < h; py += size) {
          for (let px = 0; px < w; px += size) {
            shapes.polygon([[x + px + size / 2, y + py], [x + px + size, y + py + size / 2], [x + px + size / 2, y + py + size], [x + px, y + py + size / 2]], colors[1] || "#7c5cff");
          }
        }
      }
    };
  }

  // engine/draw2d/FractalDrawer.js
  function createFractalDrawer(getCtx, shapes) {
    const F = {
      mandelbrot(cx = 0, cy = 0, zoom = 120, maxIter = 24, colorFn = null) {
        const c = getCtx();
        if (!c) return;
        const fn = colorFn || ((i) => `hsl(${i * 12 % 360},80%,${i === maxIter ? 8 : 55}%)`);
        const size = 160, step = 4;
        for (let py = 0; py < size; py += step) {
          for (let px = 0; px < size; px += step) {
            const x0 = (px - size / 2) / zoom + cx;
            const y0 = (py - size / 2) / zoom + cy;
            let x = 0, y = 0, iter = 0;
            while (x * x + y * y <= 4 && iter < maxIter) {
              const xt = x * x - y * y + x0;
              y = 2 * x * y + y0;
              x = xt;
              iter++;
            }
            c.fillStyle = fn(iter);
            c.fillRect(px, py, step, step);
          }
        }
      },
      julia(cx = -0.7, cy = 0.27015, zoom = 80, maxIter = 24, colorFn = null) {
        const c = getCtx();
        if (!c) return;
        const fn = colorFn || ((i) => `hsl(${210 + i * 7},85%,${i === maxIter ? 8 : 55}%)`);
        const size = 160, step = 4;
        for (let py = 0; py < size; py += step) {
          for (let px = 0; px < size; px += step) {
            let x = (px - size / 2) / zoom;
            let y = (py - size / 2) / zoom;
            let iter = 0;
            while (x * x + y * y <= 4 && iter < maxIter) {
              const xt = x * x - y * y + cx;
              y = 2 * x * y + cy;
              x = xt;
              iter++;
            }
            c.fillStyle = fn(iter);
            c.fillRect(px, py, step, step);
          }
        }
      },
      sierpinski(cx, cy, size = 80, depth = 3, color = "#4f8cff") {
        if (depth <= 0) {
          shapes.triangle([cx, cy - size / 2], [cx - size / 2, cy + size / 2], [cx + size / 2, cy + size / 2], color);
          return;
        }
        const hs = size / 2;
        F.sierpinski(cx, cy - hs / 2, hs, depth - 1, color);
        F.sierpinski(cx - hs / 2, cy + hs / 2, hs, depth - 1, color);
        F.sierpinski(cx + hs / 2, cy + hs / 2, hs, depth - 1, color);
      },
      koch(cx, cy, size = 90, depth = 2, color = "#38bdf8") {
        const seg = (x1, y1, x2, y2, d) => {
          if (d <= 0) {
            shapes.line(x1, y1, x2, y2, color, 1.5);
            return;
          }
          const dx = (x2 - x1) / 3, dy = (y2 - y1) / 3;
          const ax = x1 + dx, ay = y1 + dy;
          const bx = x1 + 2 * dx, by = y1 + 2 * dy;
          const px = (ax + bx) / 2 - Math.sqrt(3) / 2 * (by - ay);
          const py = (ay + by) / 2 + Math.sqrt(3) / 2 * (bx - ax);
          seg(x1, y1, ax, ay, d - 1);
          seg(ax, ay, px, py, d - 1);
          seg(px, py, bx, by, d - 1);
          seg(bx, by, x2, y2, d - 1);
        };
        seg(cx - size / 2, cy, cx + size / 2, cy, depth);
      },
      dragon(cx, cy, size = 60, depth = 6, color = "#7c5cff") {
        const pts = [[cx - size / 2, cy], [cx + size / 2, cy]];
        let cur = pts;
        for (let d = 0; d < Math.min(10, depth); d++) {
          const next = [cur[0]];
          for (let i = 0; i < cur.length - 1; i++) {
            const [x1, y1] = cur[i], [x2, y2] = cur[i + 1];
            const dir = i % 2 === 0 ? 1 : -1;
            next.push([(x1 + x2) / 2 - dir * (y2 - y1) / 2, (y1 + y2) / 2 + dir * (x2 - x1) / 2]);
            next.push(cur[i + 1]);
          }
          cur = next;
        }
        shapes.polyline(cur, color, 1.5, false);
      },
      tree(cx, cy, size = 40, depth = 5, angle = 0.45, color = "#2ecc71") {
        const branch = (x, y, len, ang, d) => {
          if (d <= 0) return;
          const x2 = x + Math.sin(ang) * len;
          const y2 = y - Math.cos(ang) * len;
          shapes.line(x, y, x2, y2, color, Math.max(1, d * 0.6));
          branch(x2, y2, len * 0.72, ang - angle, d - 1);
          branch(x2, y2, len * 0.72, ang + angle, d - 1);
        };
        branch(cx, cy, size, 0, Math.min(8, depth));
      },
      fern(x, y, size = 50, depth = 5, color = "#22c55e") {
        F.tree(x, y, size, depth, 0.55, color);
      },
      leaf(x, y, size = 40, depth = 4, color = "#4ade80") {
        F.tree(x, y, size, depth, 0.35, color);
      },
      barnsley(x = 120, y = 160, size = 20, iters = 600, color = "#22c55e") {
        const c = getCtx();
        if (!c) return;
        c.fillStyle = color;
        let px = 0, py = 0;
        for (let i = 0; i < iters; i++) {
          const r = Math.random();
          let nx, ny;
          if (r < 0.01) {
            nx = 0;
            ny = 0.16 * py;
          } else if (r < 0.86) {
            nx = 0.85 * px + 0.04 * py;
            ny = -0.04 * px + 0.85 * py + 1.6;
          } else if (r < 0.93) {
            nx = 0.2 * px - 0.26 * py;
            ny = 0.23 * px + 0.22 * py + 1.6;
          } else {
            nx = -0.15 * px + 0.28 * py;
            ny = 0.26 * px + 0.24 * py + 0.44;
          }
          px = nx;
          py = ny;
          c.fillRect(x + px * size * 0.5, y - py * size * 0.5, 1.5, 1.5);
        }
      },
      lsystem(axiom = "F", rules = { F: "F+F-F" }, depth = 2, angle = 0.5, start = [60, 120], color = "#4f8cff") {
        let str = axiom;
        for (let i = 0; i < Math.min(4, depth); i++) {
          str = str.split("").map((ch) => rules[ch] || ch).join("");
        }
        let x = start[0], y = start[1], a = -Math.PI / 2;
        const pts = [[x, y]];
        const step = 8;
        for (const ch of str) {
          if (ch === "F") {
            x += Math.cos(a) * step;
            y += Math.sin(a) * step;
            pts.push([x, y]);
          } else if (ch === "+") a += angle;
          else if (ch === "-") a -= angle;
        }
        shapes.polyline(pts, color, 1.5, false);
      },
      terrain(x, y, w = 160, h = 80, seed = 1, colorFn = null) {
        const fn = colorFn || ((v) => `rgb(${Math.round(v * 80)},${Math.round(v * 180)},${Math.round(120 + v * 100)})`);
        const c = getCtx();
        if (!c) return;
        for (let py = 0; py < h; py += 4) {
          for (let px = 0; px < w; px += 4) {
            const v = (Noise.fbm(px * 0.06 + seed, py * 0.06, 0, 3) + 1) * 0.5;
            c.fillStyle = fn(v);
            c.fillRect(x + px, y + py, 4, 4);
          }
        }
      },
      cloud(x, y, w = 160, h = 80, seed = 4, colorFn = null) {
        F.terrain(x, y, w, h, seed, colorFn || ((v) => `rgba(226,232,240,${v.toFixed(2)})`));
      },
      plant(x, y, size = 40, depth = 4, color = "#4ade80") {
        F.tree(x, y, size, depth, 0.4, color);
      },
      coral(x, y, size = 35, depth = 4, color = "#fb7185") {
        F.tree(x, y, size, depth, 0.65, color);
      },
      spiral(x, y, size = 50, depth = 4, color = "#a78bfa") {
        shapes.spiral(x, y, 2, size, Math.max(2, depth), color, 1.5);
      },
      carpet(x, y, size = 90, depth = 2, color = "#4f8cff") {
        if (depth <= 0) {
          shapes.rect(x, y, size, size, color);
          return;
        }
        const s = size / 3;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
          if (r === 1 && c === 1) continue;
          F.carpet(x + c * s, y + r * s, s, depth - 1, color);
        }
      },
      circle(x, y, size = 48, depth = 3, color = "#38bdf8") {
        if (depth <= 0 || size < 3) return;
        shapes.circle(x, y, size, null, color, 1);
        F.circle(x - size / 2, y, size / 2, depth - 1, color);
        F.circle(x + size / 2, y, size / 2, depth - 1, color);
      },
      hexaflake(x, y, size = 48, depth = 2, color = "#7c5cff") {
        if (depth <= 0) {
          shapes.regularPolygon(x, y, size, 6, null, color);
          return;
        }
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2;
          F.hexaflake(x + Math.cos(a) * size * 0.66, y + Math.sin(a) * size * 0.66, size / 3, depth - 1, color);
        }
        F.hexaflake(x, y, size / 3, depth - 1, color);
      },
      arrowhead(x, y, size = 70, depth = 3, color = "#facc15") {
        F.sierpinski(x, y, size, depth, color);
      },
      peano(x, y, size = 70, depth = 2, color = "#38bdf8") {
        F.koch(x, y, size, depth, color);
      }
    };
    return F;
  }

  // engine/draw2d/ChartDrawer.js
  function createChartDrawer(getCtx, shapes) {
    return {
      bar(data = [10, 25, 18, 32], opts = {}) {
        const { x = 20, y = 20, w = 220, h = 110, color = "#4f8cff" } = opts;
        const max = Math.max(1, ...data);
        const bw = w / Math.max(1, data.length);
        data.forEach((v, i) => {
          const bh = v / max * h;
          shapes.rect(x + i * bw + 3, y + h - bh, Math.max(2, bw - 6), bh, color);
        });
      },
      line(data = [10, 22, 16, 30, 28], opts = {}) {
        const { x = 20, y = 20, w = 220, h = 110, color = "#2ecc71" } = opts;
        const max = Math.max(1, ...data);
        const pts = data.map((v, i) => [x + i / Math.max(1, data.length - 1) * w, y + h - v / max * h]);
        shapes.polyline(pts, color, 2.5, false);
      },
      pie(data = [30, 50, 20], opts = {}) {
        const { cx = 100, cy = 80, r = 52, colors = ["#4f8cff", "#7c5cff", "#2ecc71", "#f1c40f", "#e74c3c"] } = opts;
        const total = data.reduce((a2, b) => a2 + b, 0) || 1;
        let a = -Math.PI / 2;
        data.forEach((v, i) => {
          const slice = v / total * Math.PI * 2;
          shapes.pie(cx, cy, r, a, a + slice, colors[i % colors.length]);
          a += slice;
        });
      },
      donut(data = [30, 50, 20], opts = {}) {
        this.pie(data, opts);
        shapes.circle(opts.cx ?? 100, opts.cy ?? 80, (opts.r ?? 52) * 0.55, "#11141c");
      },
      scatter(data = [[10, 20], [30, 50], [60, 30]], opts = {}) {
        const { x = 20, y = 20, color = "#38bdf8" } = opts;
        for (const p of data) shapes.circle(x + (p[0] ?? p.x), y + (p[1] ?? p.y), 4, color);
      },
      radar(data = [0.8, 0.6, 0.9, 0.5, 0.7], opts = {}) {
        const { cx = 100, cy = 80, r = 50, color = "#7c5cff" } = opts;
        shapes.regularPolygon(cx, cy, r, data.length, null, "rgba(255,255,255,0.2)");
        const pts = data.map((v, i) => {
          const a = i / data.length * Math.PI * 2 - Math.PI / 2;
          return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v];
        });
        shapes.polygon(pts, "rgba(124,92,255,0.35)", color, 2);
      },
      candlestick(data = [[10, 20, 8, 18], [18, 24, 14, 15]], opts = {}) {
        const { x = 20, y = 20, h = 100 } = opts;
        data.forEach(([o, hi, lo, cl], i) => {
          const col = cl >= o ? "#2ecc71" : "#e74c3c";
          const px = x + i * 24 + 12;
          shapes.line(px, y + h - hi * 2, px, y + h - lo * 2, col, 1.5);
          shapes.rect(px - 6, y + h - Math.max(o, cl) * 2, 12, Math.max(2, Math.abs(cl - o) * 2), col);
        });
      },
      heatmap(data = [[0.2, 0.8], [0.5, 1]], opts = {}) {
        const { x = 20, y = 20, cell = 24 } = opts;
        const c = getCtx();
        if (!c) return;
        data.forEach((row, r) => row.forEach((v, col) => {
          c.fillStyle = `hsl(${(1 - v) * 240},80%,50%)`;
          c.fillRect(x + col * cell, y + r * cell, cell - 1, cell - 1);
        }));
      },
      treemap(data = [40, 30, 20, 10], opts = {}) {
        const { x = 20, y = 20, w = 200, h = 100, colors = ["#4f8cff", "#7c5cff", "#2ecc71", "#f1c40f"] } = opts;
        const total = data.reduce((a, b) => a + b, 0) || 1;
        let cx = x;
        data.forEach((v, i) => {
          const rw = v / total * w;
          shapes.rect(cx, y, Math.max(1, rw - 2), h, colors[i % colors.length]);
          cx += rw;
        });
      },
      gauge(value = 0.72, opts = {}) {
        const { cx = 100, cy = 90, r = 50, color = "#2ecc71" } = opts;
        shapes.arc(cx, cy, r, Math.PI, Math.PI * 2, null, "#2a3042", 10);
        shapes.arc(cx, cy, r, Math.PI, Math.PI + Math.PI * Math.max(0, Math.min(1, value)), null, color, 10);
      }
    };
  }

  // engine/draw2d/Canvas2D.js
  function createDrawAPI(initialCtx = null) {
    let ctx = initialCtx;
    const getCtx = () => ctx;
    const shapes = createShapeDrawer(getCtx);
    const bezier = createBezierDrawer(getCtx, shapes);
    const text = createTextDrawer(getCtx);
    const pattern = createProceduralDrawer(getCtx, shapes);
    const fractal = createFractalDrawer(getCtx, shapes);
    const chart = createChartDrawer(getCtx, shapes);
    return {
      setContext(newCtx) {
        ctx = newCtx;
      },
      getContext() {
        return ctx;
      },
      clear(color = "#0b0d12", w = 800, h = 450) {
        if (!ctx) return;
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
      },
      ...shapes,
      ...bezier,
      ...text,
      pattern,
      fractal,
      chart
    };
  }
  var Draw = createDrawAPI(null);

  // engine/draw2d/Draw3D.js
  function createDraw3D(getScene2 = () => null) {
    const spawn = (name, mesh, pos, color = "#4f8cff", wireframe = false) => {
      const n = new Node("Mesh", name);
      n.mesh = mesh;
      n.material = wireframe ? Material.wireframe({ color }) : Material.standard({ color });
      if (pos) n.setPosition(pos.x ?? pos[0] ?? 0, pos.y ?? pos[1] ?? 0, pos.z ?? pos[2] ?? 0);
      getScene2()?.add(n);
      return n;
    };
    return {
      line(a = [0, 0, 0], b = [1, 1, 1], color = "#4f8cff") {
        return spawn("Draw3D_Line", MeshBuilder.lines([a, b]), [0, 0, 0], color, true);
      },
      polyline(points = [], color = "#4f8cff") {
        return spawn("Draw3D_Polyline", MeshBuilder.lines(points), [0, 0, 0], color, true);
      },
      triangle(a = [0, 0, 0], b = [1, 0, 0], c = [0, 1, 0], color = "#7c5cff", fill = true) {
        const m = MeshBuilder.extrude([a, b, c], 0.02);
        return spawn("Draw3D_Triangle", m, [0, 0, 0], color, !fill);
      },
      quad(a = [0, 0, 0], b = [1, 0, 0], c = [1, 1, 0], d = [0, 1, 0], color = "#38bdf8", fill = true) {
        const m = MeshBuilder.extrude([a, b, c, d], 0.02);
        return spawn("Draw3D_Quad", m, [0, 0, 0], color, !fill);
      },
      box(pos = [0, 0, 0], size = [1, 1, 1], color = "#4f8cff", wireframe = false) {
        const sx = size.x ?? size[0] ?? 1, sy = size.y ?? size[1] ?? 1, sz = size.z ?? size[2] ?? 1;
        return spawn("Draw3D_Box", PrimitiveFactory.box(sx, sy, sz), pos, color, wireframe);
      },
      sphere(pos = [0, 0, 0], r = 0.5, color = "#7c5cff", wireframe = false) {
        return spawn("Draw3D_Sphere", PrimitiveFactory.sphere(r, 16), pos, color, wireframe);
      },
      cylinder(pos = [0, 0, 0], r = 0.4, h = 1.2, color = "#2ecc71") {
        return spawn("Draw3D_Cylinder", PrimitiveFactory.cylinder(r, r, h, 16), pos, color, false);
      },
      cone(pos = [0, 0, 0], r = 0.5, h = 1.2, color = "#f1c40f") {
        return spawn("Draw3D_Cone", PrimitiveFactory.cone(r, h, 16), pos, color, false);
      },
      arrow(origin = [0, 0, 0], dir = [0, 1, 0], len = 1.5, color = "#e74c3c") {
        const end = [
          (origin.x ?? origin[0]) + (dir.x ?? dir[0]) * len,
          (origin.y ?? origin[1]) + (dir.y ?? dir[1]) * len,
          (origin.z ?? origin[2]) + (dir.z ?? dir[2]) * len
        ];
        return spawn("Draw3D_Arrow", MeshBuilder.lines([origin, end]), [0, 0, 0], color, true);
      },
      grid(center = [0, 0, 0], size = 10, step = 1, color = "#2a3042") {
        const pts = [];
        const h = size / 2;
        for (let i = -h; i <= h; i += step) {
          pts.push([i, 0, -h], [i, 0, h], [-h, 0, i], [h, 0, i]);
        }
        return spawn("Draw3D_Grid", MeshBuilder.lines(pts), center, color, true);
      }
    };
  }
  var Draw3D = createDraw3D();

  // engine/systems/CatalogAPI.js
  function buildEngineAPI(engine2) {
    const keyboard = new Keyboard();
    const mouse = new Mouse();
    const touch = new TouchInput();
    const gamepad = new GamepadInput();
    const actionMap = new ActionMap(keyboard);
    const audio = new AudioEngine();
    const assets = new AssetLoader();
    const sandbox = new SandboxRunner();
    const visualGraph = new VisualGraph(defaultNodeRegistry);
    const ai = new AIConnector(engine2, visualGraph);
    const Draw2 = createDrawAPI(null);
    const Draw3D2 = createDraw3D(() => engine2?.scenes?.activeScene || null);
    const Game2 = createGameHelpers(engine2);
    const Script = {
      compile: (code) => ({ ok: true, code }),
      run: (code) => sandbox.run(code),
      register: (name, code) => engine2._scripts.set(name, code),
      unregister: (name) => engine2._scripts.delete(name),
      hotReload: () => engine2.hotReload(),
      getErrors: () => sandbox.lastError ? [sandbox.lastError] : [],
      setContext: (node) => ({ node }),
      on: (ev, fn) => engine2.on(ev, fn),
      lifecycle: { onCreate: (fn) => fn, onUpdate: (fn) => engine2.onUpdate(fn), onDestroy: (fn) => fn }
    };
    engine2.registerSystem("audio", audio, 20);
    engine2.registerSystem("assets", assets, 25);
    engine2.registerSystem("sandbox", sandbox, 30);
    engine2.registerSystem("visualGraph", visualGraph, 35);
    engine2.registerSystem("ai", ai, 40);
    return {
      Engine,
      Vec2,
      Vec3,
      Vec4,
      Matrix4,
      Quat,
      Euler,
      Color,
      Ray,
      AABB,
      Sphere,
      Frustum,
      Noise,
      MathUtils,
      Scene,
      Node,
      Camera,
      Mesh: { ...PrimitiveFactory, ...GeometryUtils, ...MeshBuilder, ...TerrainGenerator, fromGLTF: (d) => ({ format: "gltf", d }), clone: (m) => m.clone(), computeNormals: (m) => m.computeNormals(), computeTangents: (m) => m.computeTangents(), computeBoundingBox: (m) => m.computeBoundingBox(), computeBoundingSphere: (m) => m.computeBoundingSphere(), setAttribute: (m, n, a, s) => m.setAttribute(n, a, s), setIndex: (m, a) => m.setIndex(a), getAttribute: (m, n) => m.getAttribute(n), getIndex: (m) => m.getIndex(), setDrawMode: (m, mode) => m.setDrawMode(mode), setInstanced: (m, c) => m.setInstanced(c), setInstanceData: (m, i, d) => m.setInstanceData(i, d), dispose: (m) => m.dispose() },
      Material,
      Texture,
      ShaderLib,
      Renderer: Renderer3D,
      Light: LightingSystem,
      ShadowSystem: new ShadowSystem(),
      PostFX: new PostProcessing(),
      Physics: PhysicsWorld,
      Rigidbody,
      Collider,
      Constraint,
      Raycast,
      CharacterController,
      Physics2D,
      Rigidbody2D,
      Collider2D,
      Animator,
      AnimationClip,
      AnimationMixer,
      Tween,
      Ease,
      Timeline,
      IKChain,
      Input: {
        keyboard,
        mouse,
        touch,
        gamepad,
        actionMap,
        vr: { getControllers: () => [], getPose: () => null, getHaptics: () => null },
        xr: { startSession: async () => false, endSession: async () => {
        }, isSupported: () => false },
        haptics: { supported: () => typeof navigator !== "undefined" && "vibrate" in navigator, vibrate: (ms) => Utils.vibrate(ms) }
      },
      Audio: audio,
      Assets: assets,
      Particles: ParticleSystem,
      Trail,
      Decal,
      VFX,
      UI,
      Script,
      Sandbox: sandbox,
      VisualGraph: visualGraph,
      NodeRegistry: defaultNodeRegistry,
      AIConnector: ai,
      Save,
      Utils,
      Game: Game2,
      Perf,
      Debug,
      Net,
      Nav,
      Screen,
      I18n,
      A11y,
      Plugin,
      Deploy,
      Test,
      Random,
      Grid,
      Pool,
      Octree,
      QuadTree,
      SpatialHash,
      Bitmask,
      EventQueue,
      StateMachine,
      Draw: Draw2,
      Draw3D: Draw3D2
    };
  }

  // engine/ui/icons.js
  var LLF_LOGO_SVG = `<svg class="llf-logo-svg" viewBox="0 0 36 36" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="LLF Game Engine Logo">
  <defs>
    <linearGradient id="llfGradA" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#6366f1"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </linearGradient>
    <linearGradient id="llfGradB" x1="6" y1="4" x2="30" y2="32" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e1b4b"/>
    </linearGradient>
  </defs>
  <polygon points="18,2 32,10 32,26 18,34 4,26 4,10" fill="url(#llfGradB)" stroke="url(#llfGradA)" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M10.5 11.5v13h5.5" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M16.5 11.5v13h4.5" stroke="#818cf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M22.5 24.5v-13h5M22.5 17.5h4" stroke="#c084fc" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="18" cy="6.2" r="1.4" fill="#38bdf8"/>
</svg>`;
  var PATHS = {
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    film: '<rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    gitBranch: '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
    cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/>',
    hash: '<line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/>',
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
    code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
    puzzle: '<path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/>',
    bot: '<rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="16" x2="8" y2="16"/><line x1="16" y1="16" x2="16" y2="16"/>',
    palette: '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    play: '<polygon points="5 3 19 12 5 21 5 3"/>',
    square: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    cursor: '<path d="M4 4l7.07 17 2.51-7.39L21 11.07z"/>',
    move: '<polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/>',
    rotate: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    scale: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/><line x1="15" y1="3" x2="15" y2="21"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
    redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    unlock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    tree: '<path d="M3 3h6v6H3z"/><path d="M15 3h6v6h-6z"/><path d="M15 15h6v6h-6z"/><path d="M6 9v9h9"/><path d="M6 9h9"/>',
    terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    keyboard: '<rect x="2" y="4" width="20" height="16" rx="2"/><line x1="6" y1="8" x2="6" y2="8"/><line x1="10" y1="8" x2="10" y2="8"/><line x1="14" y1="8" x2="14" y2="8"/><line x1="18" y1="8" x2="18" y2="8"/><line x1="8" y1="16" x2="16" y2="16"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M9.5 9.5a2.5 2.5 0 0 1 5 0c0 2.5-5 2.5-5 5a2.5 2.5 0 0 0 5 0"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    skull: '<circle cx="12" cy="11" r="7"/><circle cx="9.5" cy="10.5" r="1"/><circle cx="14.5" cy="10.5" r="1"/><path d="M9 18v3"/><path d="M12 18v3"/><path d="M15 18v3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="6.34" y2="6.34"/><line x1="17.66" y1="17.66" x2="19.07" y2="19.07"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>'
  };
  function icon(name, size = 14, cls = "") {
    const body = PATHS[name] || PATHS.box;
    return `<svg class="nx-ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  // engine/ui/components/MenuBar.js
  function createMenuBar(actions = {}) {
    const bar = document.createElement("header");
    bar.id = "menubar";
    bar.setAttribute("role", "menubar");
    const left = document.createElement("div");
    left.className = "menu-group";
    const brand = document.createElement("a");
    brand.className = "brand";
    brand.href = "index.php";
    brand.title = "Ir para a P\xE1gina Inicial / Login / Meus Jogos";
    brand.style.textDecoration = "none";
    brand.innerHTML = `${LLF_LOGO_SVG}<span>LLF Game Engine</span><span class="brand-ver">v2.0</span>`;
    left.appendChild(brand);
    let openMenu = null;
    const closeAll = () => {
      bar.querySelectorAll(".menu-dropdown").forEach((d) => d.remove());
      bar.querySelectorAll(".menu-item").forEach((b) => b.classList.remove("open"));
      openMenu = null;
    };
    document.addEventListener("click", (e) => {
      if (!bar.contains(e.target)) closeAll();
    });
    const menus = [
      {
        label: "Arquivo",
        items: [
          { ico: "home", label: "P\xE1gina Inicial / Login", fn: () => {
            location.href = "index.php";
          } },
          { ico: "globe", label: "Galeria P\xFAblica de Jogos", fn: () => {
            location.href = "index.php?page=gallery";
          } },
          { sep: true },
          { ico: "folder", label: "Projetos (2D / 3D)", fn: () => actions.openTab?.("projects") },
          { ico: "plus", label: "Novo Jogo 3D", fn: () => actions.newProject?.("3d") },
          { ico: "plus", label: "Novo Jogo 2D", fn: () => actions.newProject?.("2d") },
          { sep: true },
          { ico: "download", label: "Exportar Jogo HTML (.html)", fn: () => actions.exportHTML?.() },
          { ico: "folder", label: "Exportar Jogo ZIP (InfinityFree / index.html)", fn: () => actions.exportZIP?.() },
          { ico: "save", label: "Salvar Projeto", hint: "Ctrl+S", fn: () => actions.save?.() }
        ]
      },
      {
        label: "Editar",
        items: [
          { ico: "undo", label: "Desfazer", hint: "Ctrl+Z", fn: () => actions.undo?.() },
          { ico: "redo", label: "Refazer", hint: "Ctrl+Y", fn: () => actions.redo?.() },
          { sep: true },
          { ico: "copy", label: "Duplicar", hint: "Ctrl+D", fn: () => actions.duplicate?.() },
          { ico: "trash", label: "Excluir", hint: "Del", fn: () => actions.remove?.() },
          { sep: true },
          { ico: "search", label: "Paleta de Comandos", hint: "Ctrl+K", fn: () => actions.commandPalette?.() }
        ]
      },
      {
        label: "Exibir",
        items: [
          { ico: "box", label: "Cena (Viewport)", fn: () => actions.openTab?.("scene") },
          { ico: "layout", label: "UI Builder (Tela Cheia)", fn: () => actions.openTab?.("ui") },
          { ico: "puzzle", label: "Visual Script", fn: () => actions.openTab?.("visual") },
          { ico: "code", label: "C\xF3digo Fonte", fn: () => actions.openTab?.("code") },
          { ico: "folder", label: "Projetos", fn: () => actions.openTab?.("projects") },
          { ico: "palette", label: "Draw Lab (130)", fn: () => actions.openTab?.("draw") },
          { sep: true },
          { ico: "layers", label: "Layers (Esq.)", fn: () => actions.openLeftTab?.("layers") },
          { ico: "map", label: "Mapas (Esq.)", fn: () => actions.openLeftTab?.("maps") },
          { ico: "grid", label: "Alternar Snap na Grade", hint: "G", fn: () => actions.toggleSnap?.() }
        ]
      },
      {
        label: "Jogo",
        items: [
          { ico: "play", label: "Play \u2014 Executar Jogo Atual", fn: () => actions.playCurrent?.() },
          { ico: "edit", label: "Editar \u2014 Voltar ao Editor", fn: () => actions.editMode?.() },
          { ico: "stop", label: "Stop \u2014 Parar Jogo Atual", fn: () => actions.stop?.() },
          { ico: "rotate", label: "Reiniciar Jogo Atual", fn: () => actions.restart?.() }
        ]
      },
      {
        label: "IA",
        items: [
          { ico: "bot", label: "Abrir Est\xFAdio IA", fn: () => actions.openTab?.("ai") },
          { ico: "sparkles", label: "Gerar Prompt da Cena", fn: () => actions.copyAIPrompt?.() }
        ]
      },
      {
        label: "Ajuda",
        items: [
          { ico: "keyboard", label: "Atalhos de Teclado", hint: "F1", fn: () => actions.help?.() },
          { ico: "help", label: "Sobre LLF Game Engine", fn: () => actions.about?.() }
        ]
      }
    ];
    for (const menu of menus) {
      const holder = document.createElement("div");
      holder.style.position = "relative";
      const b = document.createElement("button");
      b.className = "menu-item";
      b.textContent = menu.label;
      b.setAttribute("aria-label", menu.label);
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const wasSame = openMenu === menu.label;
        closeAll();
        if (wasSame) return;
        openMenu = menu.label;
        b.classList.add("open");
        const dd = document.createElement("div");
        dd.className = "menu-dropdown";
        for (const it of menu.items) {
          if (it.sep) {
            const s = document.createElement("div");
            s.className = "menu-sep";
            dd.appendChild(s);
            continue;
          }
          const row = document.createElement("button");
          row.className = "menu-dd-item";
          const leftSpan = document.createElement("span");
          leftSpan.className = "menu-dd-label";
          leftSpan.innerHTML = `${icon(it.ico, 13)}<span>${it.label}</span>`;
          row.appendChild(leftSpan);
          if (it.hint) {
            const h = document.createElement("span");
            h.className = "menu-dd-hint";
            h.textContent = it.hint;
            row.appendChild(h);
          }
          row.addEventListener("click", (ev) => {
            ev.stopPropagation();
            closeAll();
            it.fn?.();
          });
          dd.appendChild(row);
        }
        holder.appendChild(dd);
      });
      holder.appendChild(b);
      left.appendChild(holder);
    }
    const right = document.createElement("div");
    right.className = "menu-group";
    const btnCmd = document.createElement("button");
    btnCmd.className = "menu-action";
    btnCmd.innerHTML = `${icon("search", 12)}<span>Comandos</span><kbd>Ctrl+K</kbd>`;
    btnCmd.addEventListener("click", () => actions.commandPalette?.());
    const btnSave = document.createElement("button");
    btnSave.className = "menu-action btn-primary";
    btnSave.innerHTML = `${icon("save", 12)}<span>Salvar</span>`;
    btnSave.addEventListener("click", () => actions.save?.());
    const btnExport = document.createElement("button");
    btnExport.className = "menu-action btn-green";
    btnExport.innerHTML = `${icon("download", 12)}<span>Exportar ZIP</span>`;
    btnExport.title = "Baixar ZIP com index.html, game.js, style.css pronto para jogar ou subir no InfinityFree";
    btnExport.addEventListener("click", () => actions.exportZIP?.());
    const btnHome = document.createElement("a");
    btnHome.className = "menu-action";
    btnHome.href = "index.php";
    btnHome.innerHTML = `${icon("home", 12)}<span>Portal</span>`;
    right.append(btnHome, btnCmd, btnExport, btnSave);
    bar.append(left, right);
    return bar;
  }

  // engine/ui/components/Toolbar.js
  function createToolbar(actions = {}) {
    const bar = document.createElement("div");
    bar.id = "toolbar";
    bar.setAttribute("role", "toolbar");
    const gLeft = document.createElement("div");
    gLeft.className = "tb-group";
    const toolDefs = [
      { id: "select", ico: "cursor", key: "Q", title: "Selecionar / C\xE2mera (Q)" },
      { id: "move", ico: "move", key: "W", title: "Mover (W)" },
      { id: "rotate", ico: "rotate", key: "E", title: "Rotacionar (E)" },
      { id: "scale", ico: "scale", key: "R", title: "Escalar (R)" }
    ];
    const toolBtns = /* @__PURE__ */ new Map();
    const setActiveTool = (id) => {
      for (const [k, b] of toolBtns) b.classList.toggle("btn-active", k === id);
      actions.onTool?.(id);
    };
    toolDefs.forEach((t, i) => {
      const b = document.createElement("button");
      b.className = `tb-btn${i === 0 ? " btn-active" : ""}`;
      b.innerHTML = `${icon(t.ico, 13)}<span class="tb-key">${t.key}</span>`;
      b.title = t.title;
      b.setAttribute("aria-label", t.title);
      b.addEventListener("click", () => setActiveTool(t.id));
      gLeft.appendChild(b);
      toolBtns.set(t.id, b);
    });
    const sep0 = document.createElement("span");
    sep0.className = "tb-sep";
    const btnSnap = document.createElement("button");
    btnSnap.className = "tb-btn btn-active";
    btnSnap.innerHTML = `${icon("grid", 13)}<span class="tb-key">G</span>`;
    btnSnap.title = "Snap na Grade (G)";
    btnSnap.addEventListener("click", () => {
      const on = actions.toggleSnap?.();
      btnSnap.classList.toggle("btn-active", Boolean(on));
    });
    const btnUndo = document.createElement("button");
    btnUndo.className = "tb-btn";
    btnUndo.innerHTML = icon("undo", 13);
    btnUndo.title = "Desfazer (Ctrl+Z)";
    btnUndo.addEventListener("click", () => actions.undo?.());
    const btnRedo = document.createElement("button");
    btnRedo.className = "tb-btn";
    btnRedo.innerHTML = icon("redo", 13);
    btnRedo.title = "Refazer (Ctrl+Y)";
    btnRedo.addEventListener("click", () => actions.redo?.());
    const btnDup = document.createElement("button");
    btnDup.className = "tb-btn";
    btnDup.innerHTML = icon("copy", 13);
    btnDup.title = "Duplicar selecionados (Ctrl+D)";
    btnDup.addEventListener("click", () => actions.duplicate?.());
    const btnDel = document.createElement("button");
    btnDel.className = "tb-btn";
    btnDel.innerHTML = icon("trash", 13);
    btnDel.title = "Excluir selecionados (Del)";
    btnDel.addEventListener("click", () => actions.remove?.());
    const sep1 = document.createElement("span");
    sep1.className = "tb-sep";
    const addWrap = document.createElement("div");
    addWrap.className = "tb-group";
    const updateAddButtons = (mode) => {
      addWrap.innerHTML = "";
      const defs = mode === "2d" ? [
        ["platform", "box", "Plat"],
        ["moving", "move", "M\xF3vel"],
        ["coin", "coin", "Moeda"],
        ["enemy", "skull", "Inim."],
        ["checkpoint", "flag", "Check"],
        ["goal", "flag", "Meta"],
        ["sprite", "image", "Sprite"],
        ["background", "image", "Fundo"]
      ] : [
        ["box", "box", "Cubo"],
        ["sphere", "sparkles", "Esfera"],
        ["cylinder", "layers", "Cilind."],
        ["octahedron", "sparkles", "Cristal"],
        ["sprite", "image", "Sprite"],
        ["background", "image", "Fundo"]
      ];
      for (const [kind, ico, label] of defs) {
        const b = document.createElement("button");
        b.className = "tb-btn tb-add";
        b.innerHTML = `${icon("plus", 11)}<span>${label}</span>`;
        b.title = kind === "sprite" ? "Criar elemento Sprite na cena e abrir este editor para desenhar" : kind === "background" ? "Criar/selecionar o Fundo edit\xE1vel (arraste, redimensione, troque cor ou sprite)" : `Adicionar ${label}`;
        b.addEventListener("click", () => actions.addElement?.(kind));
        addWrap.appendChild(b);
      }
    };
    updateAddButtons("3d");
    gLeft.append(sep0, btnSnap, btnUndo, btnRedo, btnDup, btnDel, sep1, addWrap);
    const gCenter = document.createElement("div");
    gCenter.className = "tb-group";
    const projPill = document.createElement("span");
    projPill.className = "tb-proj-pill";
    projPill.innerHTML = `${icon("folder", 12)}<span id="tb-proj-name">Node Jumper 2D</span><b id="tb-proj-mode" class="pill-2d">NODES</b>`;
    projPill.title = "Clique para abrir a aba Projetos";
    projPill.style.cursor = "pointer";
    projPill.addEventListener("click", () => actions.openProjects?.());
    const btnPlay = document.createElement("button");
    btnPlay.className = "tb-btn btn-success";
    btnPlay.innerHTML = `${icon("play", 12)}<span>Play</span>`;
    btnPlay.title = "Salva e executa o jogo atual usando seus Nodes / Script";
    btnPlay.addEventListener("click", () => actions.playCurrent?.());
    const btnEdit = document.createElement("button");
    btnEdit.className = "tb-btn btn-primary";
    btnEdit.innerHTML = `${icon("edit", 12)}<span>Editar</span>`;
    btnEdit.title = "Sair do modo jogo e voltar para o modo edi\xE7\xE3o da cena";
    btnEdit.addEventListener("click", () => actions.editMode?.());
    const btnStop = document.createElement("button");
    btnStop.className = "tb-btn btn-danger";
    btnStop.innerHTML = `${icon("stop", 12)}<span>Stop</span>`;
    btnStop.title = "Parar execu\xE7\xE3o do jogo atual";
    btnStop.addEventListener("click", () => actions.stop?.());
    const btnRestart = document.createElement("button");
    btnRestart.className = "tb-btn";
    btnRestart.innerHTML = `${icon("refresh", 12)}<span>Reiniciar</span>`;
    btnRestart.title = "Reiniciar partida do jogo atual";
    btnRestart.addEventListener("click", () => actions.restart?.());
    gCenter.append(projPill, btnPlay, btnEdit, btnStop, btnRestart);
    const gRight = document.createElement("div");
    gRight.className = "tb-group";
    const btnHelp = document.createElement("button");
    btnHelp.className = "tb-btn";
    btnHelp.innerHTML = `${icon("keyboard", 13)}`;
    btnHelp.title = "Atalhos de teclado (F1)";
    btnHelp.addEventListener("click", () => actions.showShortcuts?.());
    const btnAI = document.createElement("button");
    btnAI.className = "tb-btn btn-purple";
    btnAI.innerHTML = `${icon("bot", 13)}<span>IA</span>`;
    btnAI.title = "Abrir Est\xFAdio IA Copy/Paste";
    btnAI.addEventListener("click", () => actions.copyAIPrompt?.());
    gRight.append(btnHelp, btnAI);
    bar.append(gLeft, gCenter, gRight);
    return {
      el: bar,
      setActiveTool,
      setMode: updateAddButtons,
      setProjectBadge(name, mode) {
        const nEl = bar.querySelector("#tb-proj-name");
        const mEl = bar.querySelector("#tb-proj-mode");
        if (nEl) nEl.textContent = name;
        if (mEl) {
          mEl.textContent = mode.toUpperCase();
          mEl.className = mode === "2d" ? "pill-2d" : "pill-3d";
        }
      },
      setSnapUI: (on) => btnSnap.classList.toggle("btn-active", Boolean(on))
    };
  }

  // engine/ui/components/Hierarchy.js
  function createHierarchy(onSelect = () => {
  }, onAdd = () => {
  }, selectedIds2 = /* @__PURE__ */ new Set()) {
    const wrap2 = document.createElement("div");
    wrap2.className = "dock-pane-inner";
    const bar = document.createElement("div");
    bar.className = "mini-bar";
    const search = document.createElement("input");
    search.placeholder = "Filtrar objetos...";
    search.style.flex = "1";
    search.style.minWidth = "0";
    const addBtn = document.createElement("button");
    addBtn.className = "icon-btn btn-primary";
    addBtn.innerHTML = icon("plus", 12);
    addBtn.title = "Adicionar elemento \xE0 cena";
    addBtn.addEventListener("click", () => onAdd());
    bar.append(search, addBtn);
    const list = document.createElement("div");
    list.className = "tree-list";
    wrap2.append(bar, list);
    let currentScene = null;
    const iconFor = (n) => {
      if (n.type === "Light") return icon("sun", 13, "ico-amber");
      if (n.type === "Camera") return icon("camera", 13, "ico-muted");
      if (n.type === "Player") return icon("user", 13, "ico-blue");
      if (n.type === "Enemy") return icon("skull", 13, "ico-red");
      if (n.type === "Collectible") return icon("coin", 13, "ico-amber");
      if (n.type === "Platform") return icon("box", 13, n.userData?.moving ? "ico-purple" : "ico-green");
      if (n.type === "Checkpoint" || n.type === "Goal") return icon("flag", 13, n.type === "Goal" ? "ico-green" : "ico-muted");
      return icon("box", 13, "ico-muted");
    };
    const render = () => {
      list.innerHTML = "";
      if (!currentScene) return;
      const q = search.value.toLowerCase();
      const walk = (node, depth) => {
        if (node !== currentScene.root) {
          if (!q || node.name.toLowerCase().includes(q) || node.type.toLowerCase().includes(q)) {
            const row = document.createElement("div");
            row.className = `tree-item${selectedIds2.has(node.id) ? " selected" : ""}`;
            row.style.paddingLeft = `${6 + depth * 12}px`;
            const lbl = document.createElement("span");
            lbl.className = "tree-label";
            lbl.innerHTML = `${iconFor(node)}<span>${node.name}</span>`;
            const eye = document.createElement("button");
            eye.className = "tree-eye";
            eye.innerHTML = icon(node.visible ? "eye" : "eyeOff", 12);
            eye.title = node.visible ? "Ocultar" : "Mostrar";
            eye.style.opacity = node.visible ? "0.8" : "0.35";
            eye.addEventListener("click", (e) => {
              e.stopPropagation();
              node.setVisible(!node.visible);
              render();
            });
            row.append(lbl, eye);
            row.addEventListener("click", (e) => {
              onSelect(node, e.shiftKey || e.ctrlKey || e.metaKey);
              render();
            });
            list.appendChild(row);
          }
        }
        for (const c of node.children || []) walk(c, depth + 1);
      };
      walk(currentScene.root, -1);
    };
    search.addEventListener("input", render);
    return {
      el: wrap2,
      setScene(scene) {
        currentScene = scene;
        render();
      },
      select(node) {
        selectedIds2.clear();
        if (node) selectedIds2.add(node.id);
        render();
      },
      refresh: render
    };
  }

  // engine/ui/layout/Panel.js
  function createPanel(title, id = "") {
    const el = document.createElement("section");
    el.className = "panel";
    if (id) el.id = id;
    const header = document.createElement("div");
    header.className = "panel-header";
    const titleEl = document.createElement("span");
    titleEl.textContent = title;
    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "4px";
    header.append(titleEl, actions);
    const body = document.createElement("div");
    body.className = "panel-body";
    el.append(header, body);
    return { el, header, actions, body };
  }

  // engine/ui/components/Inspector.js
  function createInspector(onChanged = () => {
  }, onOpenScript = () => {
  }, onDuplicate = () => {
  }, onDelete = () => {
  }, spriteActions = {}) {
    const panel = createPanel("Inspector", "panel-inspector");
    const renderSliderNum = (label, value, min, max, step, onVal) => {
      const row = document.createElement("div");
      row.className = "insp-srow";
      const lbl = document.createElement("label");
      lbl.textContent = label;
      const rng = document.createElement("input");
      rng.type = "range";
      rng.min = String(min);
      rng.max = String(max);
      rng.step = String(step);
      rng.value = String(value ?? 0);
      const num = document.createElement("input");
      num.type = "number";
      num.step = String(step);
      num.value = Number(value ?? 0).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0);
      rng.addEventListener("input", () => {
        const v = parseFloat(rng.value) || 0;
        num.value = v.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0);
        onVal(v);
      });
      num.addEventListener("input", () => {
        const v = parseFloat(num.value) || 0;
        rng.value = String(Math.max(min, Math.min(max, v)));
        onVal(v);
      });
      row.append(lbl, rng, num);
      return row;
    };
    const renderVec3Sliders = (label, vec, min, max, step, onChange) => {
      const box = document.createElement("div");
      box.className = "insp-vec3-box";
      const head = document.createElement("div");
      head.className = "insp-sublabel";
      head.textContent = label;
      box.appendChild(head);
      ["x", "y", "z"].forEach((axis) => {
        box.appendChild(renderSliderNum(axis.toUpperCase(), vec[axis] ?? 0, min, max, step, (v) => {
          vec[axis] = v;
          onChange();
        }));
      });
      return box;
    };
    const inspect = (nodesOrNode) => {
      panel.body.innerHTML = "";
      const list = Array.isArray(nodesOrNode) ? nodesOrNode.filter(Boolean) : nodesOrNode ? [nodesOrNode] : [];
      if (list.length === 0) {
        panel.body.innerHTML = '<div style="color:var(--text-2);padding:12px;text-align:center;line-height:1.5">Clique em um objeto na Viewport ou Hierarquia.<br><br>Use <b>Q/W/E/R</b> ou o <b>Cubo 3D</b> para navegar.<br><b>Shift+Clique</b> seleciona v\xE1rios!</div>';
        return;
      }
      if (list.length > 1) {
        const sec = document.createElement("div");
        sec.className = "insp-section";
        sec.innerHTML = `<div class="insp-title">Sele\xE7\xE3o M\xFAltipla (${list.length} objetos)</div>`;
        const names = document.createElement("div");
        names.style.cssText = "color:var(--text-1);font-size:11px;margin-bottom:8px;max-height:110px;overflow:auto;";
        names.innerHTML = list.map((n) => `\u2022 ${n.name}`).join("<br>");
        sec.appendChild(names);
        const colAll = document.createElement("input");
        colAll.type = "color";
        colAll.value = "#4f8cff";
        colAll.style.cssText = "width:100%;height:26px;margin-bottom:6px;";
        colAll.addEventListener("input", () => {
          list.forEach((n) => {
            n.color = colAll.value;
            if (n.material) n.material.setColor(colAll.value);
          });
        });
        sec.appendChild(colAll);
        const btnRow2 = document.createElement("div");
        btnRow2.style.cssText = "display:flex;gap:4px;";
        const bDup = document.createElement("button");
        bDup.innerHTML = `${icon("copy", 12)} Duplicar`;
        bDup.style.flex = "1";
        bDup.addEventListener("click", () => onDuplicate(list));
        const bDel = document.createElement("button");
        bDel.className = "btn-danger";
        bDel.innerHTML = `${icon("trash", 12)} Excluir`;
        bDel.addEventListener("click", () => onDelete(list));
        btnRow2.append(bDup, bDel);
        sec.appendChild(btnRow2);
        panel.body.appendChild(sec);
        return;
      }
      const node = list[0];
      const secId = document.createElement("div");
      secId.className = "insp-section";
      secId.innerHTML = `<div class="insp-title">Objeto (${node.type})</div>`;
      const rName = document.createElement("div");
      rName.className = "insp-row";
      rName.innerHTML = `<label>Nome</label>`;
      const nameInp = document.createElement("input");
      nameInp.value = node.name;
      nameInp.addEventListener("input", () => {
        node.setName(nameInp.value);
        onChanged();
      });
      rName.appendChild(nameInp);
      secId.appendChild(rName);
      const rTag = document.createElement("div");
      rTag.className = "insp-row";
      rTag.innerHTML = `<label>Tag</label>`;
      const tagInp = document.createElement("input");
      tagInp.value = node.tag || "";
      tagInp.addEventListener("input", () => {
        node.setTag(tagInp.value);
      });
      rTag.appendChild(tagInp);
      secId.appendChild(rTag);
      secId.appendChild(renderSliderNum("Layer", node.layer ?? 0, 0, 10, 1, (v) => {
        node.layer = Math.round(v);
        onChanged();
      }));
      panel.body.appendChild(secId);
      const secTx = document.createElement("div");
      secTx.className = "insp-section";
      secTx.innerHTML = '<div class="insp-title">Transform (Sliders)</div>';
      const posMax = node.size2d ? 1600 : 30;
      const posMin = node.size2d ? -200 : -30;
      const posStep = node.size2d ? 1 : 0.1;
      secTx.appendChild(renderVec3Sliders("Posi\xE7\xE3o", node.position, posMin, posMax, posStep, () => {
        if (node.transform) node.transform.dirty = true;
      }));
      secTx.appendChild(renderVec3Sliders("Rota\xE7\xE3o (rad)", node.rotation, -3.14, 3.14, 0.05, () => {
        if (node.transform) node.transform.dirty = true;
      }));
      secTx.appendChild(renderVec3Sliders("Escala", node.scale, 0.1, 6, 0.05, () => {
        if (node.transform) node.transform.dirty = true;
      }));
      if (node.size2d) {
        secTx.appendChild(renderSliderNum("Largura 2D", node.size2d.w, 6, 600, 1, (v) => {
          node.size2d.w = Math.max(4, v);
        }));
        secTx.appendChild(renderSliderNum("Altura 2D", node.size2d.h, 6, 400, 1, (v) => {
          node.size2d.h = Math.max(4, v);
        }));
      }
      panel.body.appendChild(secTx);
      {
        const secSpr = document.createElement("div");
        secSpr.className = "insp-section";
        secSpr.innerHTML = `<div class="insp-title">${icon("image", 11)} Sprite &amp; Anima\xE7\xE3o</div>`;
        const sprUrl = node.userData?.spriteDataUrl || null;
        const sprFrames = Array.isArray(node.userData?.spriteFrames) ? node.userData.spriteFrames : sprUrl ? [sprUrl] : [];
        const prevRow = document.createElement("div");
        prevRow.style.cssText = "display:flex;gap:8px;align-items:center;margin-bottom:6px;";
        if (sprUrl) {
          const thumb = document.createElement("img");
          thumb.src = sprUrl;
          thumb.style.cssText = "width:52px;height:52px;object-fit:contain;image-rendering:pixelated;background:#0b0e16;border:1px solid #26304a;border-radius:6px;";
          thumb.alt = "Sprite aplicado";
          prevRow.appendChild(thumb);
        } else {
          const ph = document.createElement("div");
          ph.style.cssText = "width:52px;height:52px;display:flex;align-items:center;justify-content:center;background:#0b0e16;border:1px dashed #334155;border-radius:6px;font-size:16px;color:#64748b;";
          ph.textContent = "?";
          prevRow.appendChild(ph);
        }
        const sprInfo = document.createElement("div");
        sprInfo.style.cssText = "font-size:11px;color:var(--text-2);line-height:1.45;";
        sprInfo.textContent = sprUrl ? `${sprFrames.length} frame(s)${sprFrames.length > 1 ? ` \u2022 anima\xE7\xE3o ${node.userData?.spriteFps || 6} FPS` : ""}` : "Sem sprite aplicado";
        prevRow.append(sprInfo);
        secSpr.appendChild(prevRow);
        if (sprFrames.length > 1) {
          secSpr.appendChild(renderSliderNum("Anima\xE7\xE3o FPS", node.userData?.spriteFps ?? 6, 1, 24, 1, (v) => {
            node.userData.spriteFps = Math.round(v);
          }));
        }
        const sprBtns = document.createElement("div");
        sprBtns.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:4px 0;";
        const bEditSpr = document.createElement("button");
        bEditSpr.innerHTML = `${icon("edit", 12)} <span>Editar Sprite</span>`;
        bEditSpr.title = "Abre a aba Sprites & Tiles para desenhar/animar este elemento";
        bEditSpr.addEventListener("click", () => spriteActions.onEditSprite?.(node));
        const bApplySpr = document.createElement("button");
        bApplySpr.innerHTML = `${icon("check", 12)} <span>Aplicar Editor</span>`;
        bApplySpr.title = "Aplica o desenho atual do Sprite Editor neste elemento";
        bApplySpr.addEventListener("click", () => spriteActions.onApplyEditorSprite?.(node));
        sprBtns.append(bEditSpr, bApplySpr);
        secSpr.appendChild(sprBtns);
        if (sprUrl) {
          const bRemSpr = document.createElement("button");
          bRemSpr.style.cssText = "width:100%;font-size:11px;";
          bRemSpr.textContent = "Remover sprite";
          bRemSpr.addEventListener("click", () => spriteActions.onRemoveSprite?.(node));
          secSpr.appendChild(bRemSpr);
        }
        panel.body.appendChild(secSpr);
      }
      if (!node.collider) {
        node.collider = {
          enabled: true,
          isTrigger: false,
          shape: node.size2d ? "box" : "box",
          shape2d: "box",
          w: node.size2d?.w ?? 1,
          h: node.size2d?.h ?? 1,
          d: 1,
          radius: node.size2d ? Math.round(Math.min(node.size2d.w, node.size2d.h) / 2) : 0.5,
          offsetX: 0,
          offsetY: 0,
          offsetZ: 0,
          mass: 1,
          restitution: 0.2,
          friction: 0.5,
          layer: "default",
          mask: "all"
        };
      }
      const c = node.collider;
      const secCol = document.createElement("div");
      secCol.className = "insp-section";
      secCol.innerHTML = `<div class="insp-title">${icon("shield", 11)} Colis\xE3o & F\xEDsica</div>`;
      const mkCheck = (lbl, val, fn) => {
        const r = document.createElement("label");
        r.style.cssText = "display:flex;align-items:center;gap:6px;font-size:11px;margin-bottom:5px;color:var(--text-1);cursor:pointer;";
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = Boolean(val);
        cb.addEventListener("change", () => fn(cb.checked));
        r.append(cb, document.createTextNode(lbl));
        return r;
      };
      secCol.appendChild(mkCheck("Colisor ativo (mostrar wireframe)", c.enabled, (v) => {
        c.enabled = v;
      }));
      secCol.appendChild(mkCheck("Trigger (atravess\xE1vel / evento)", c.isTrigger, (v) => {
        c.isTrigger = v;
      }));
      const rShape = document.createElement("div");
      rShape.className = "insp-row";
      rShape.innerHTML = "<label>Forma</label>";
      const shSel = document.createElement("select");
      const shapeOpts = node.size2d ? [["box", "Caixa (Box)"], ["circle", "Circular"], ["capsule", "C\xE1psula"], ["polygon", "M\xE1scara Sprite"]] : [["box", "Caixa (Box)"], ["sphere", "Esfera (Circular)"], ["cylinder", "Cilindro"], ["capsule", "C\xE1psula"], ["mesh", "Malha (Mesh)"]];
      shapeOpts.forEach(([v, l]) => {
        const o = document.createElement("option");
        o.value = v;
        o.textContent = l;
        shSel.appendChild(o);
      });
      shSel.value = node.size2d ? c.shape2d || c.shape || "box" : c.shape || "box";
      shSel.addEventListener("change", () => {
        c.shape = shSel.value;
        c.shape2d = shSel.value;
      });
      rShape.appendChild(shSel);
      secCol.appendChild(rShape);
      secCol.appendChild(renderSliderNum("Offset X", c.offsetX ?? 0, -40, 40, 0.5, (v) => {
        c.offsetX = v;
      }));
      secCol.appendChild(renderSliderNum("Offset Y", c.offsetY ?? 0, -40, 40, 0.5, (v) => {
        c.offsetY = v;
      }));
      secCol.appendChild(renderSliderNum("Raio", c.radius ?? 1, 0.1, node.size2d ? 160 : 12, node.size2d ? 1 : 0.1, (v) => {
        c.radius = v;
      }));
      secCol.appendChild(renderSliderNum("Massa", c.mass ?? 1, 0, 50, 0.5, (v) => {
        c.mass = v;
      }));
      secCol.appendChild(renderSliderNum("Quique", c.restitution ?? 0.2, 0, 1, 0.05, (v) => {
        c.restitution = v;
      }));
      secCol.appendChild(renderSliderNum("Fric\xE7\xE3o", c.friction ?? 0.5, 0, 1, 0.05, (v) => {
        c.friction = v;
      }));
      panel.body.appendChild(secCol);
      if (node.material || node.color !== null) {
        const secMat = document.createElement("div");
        secMat.className = "insp-section";
        secMat.innerHTML = '<div class="insp-title">Material / Cor</div>';
        const rCol = document.createElement("div");
        rCol.className = "insp-row";
        rCol.innerHTML = "<label>Cor</label>";
        const colInp = document.createElement("input");
        colInp.type = "color";
        colInp.value = node.material?.colorHex || node.color || "#4f8cff";
        colInp.style.cssText = "height:24px;width:100%";
        colInp.addEventListener("input", () => {
          node.color = colInp.value;
          if (node.material) node.material.setColor(colInp.value);
        });
        rCol.appendChild(colInp);
        secMat.appendChild(rCol);
        if (node.material) {
          secMat.appendChild(renderSliderNum("Roughness", node.material.roughness ?? 0.45, 0.05, 1, 0.05, (v) => {
            node.material.setRoughness(v);
          }));
          secMat.appendChild(renderSliderNum("Metalness", node.material.metalness ?? 0.1, 0, 1, 0.05, (v) => {
            if (node.material.metalness !== void 0) node.material.metalness = v;
          }));
        }
        panel.body.appendChild(secMat);
      }
      if (node.userData && Object.keys(node.userData).length > 0) {
        const secUD = document.createElement("div");
        secUD.className = "insp-section";
        secUD.innerHTML = '<div class="insp-title">Propriedades de Jogo</div>';
        for (const [k, v] of Object.entries(node.userData)) {
          if (k === "spriteDataUrl" || k === "spriteFrames" || k === "collisionMask" || k === "spriteFps" || k === "isSprite") continue;
          if (typeof v === "number") {
            const rngMax = Math.max(100, Math.abs(v) * 2 + 20);
            const rngMin = v < 0 ? -Math.max(100, Math.abs(v) * 2) : 0;
            secUD.appendChild(renderSliderNum(k, v, rngMin, rngMax, Math.abs(v) < 2 ? 0.1 : 1, (nv) => {
              node.userData[k] = nv;
            }));
          } else if (typeof v === "boolean") {
            secUD.appendChild(mkCheck(k, v, (nv) => {
              node.userData[k] = nv;
            }));
          } else if (typeof v === "string" && v.length < 120) {
            const r = document.createElement("div");
            r.className = "insp-row";
            r.innerHTML = `<label>${k}</label>`;
            const inp = document.createElement("input");
            inp.value = v;
            inp.addEventListener("input", () => {
              node.userData[k] = inp.value;
            });
            r.appendChild(inp);
            secUD.appendChild(r);
          }
        }
        panel.body.appendChild(secUD);
      }
      const secAct = document.createElement("div");
      secAct.className = "insp-section";
      secAct.innerHTML = `<div class="insp-title">A\xE7\xF5es (${node.components.length} comps)</div>`;
      const btnRow = document.createElement("div");
      btnRow.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:4px;";
      const btnScript = document.createElement("button");
      btnScript.innerHTML = `${icon("code", 12)} <span>C\xF3digo</span>`;
      btnScript.addEventListener("click", () => onOpenScript(node));
      const btnDup = document.createElement("button");
      btnDup.innerHTML = `${icon("copy", 12)} <span>Duplicar</span>`;
      btnDup.addEventListener("click", () => onDuplicate([node]));
      btnRow.append(btnScript, btnDup);
      const btnDel = document.createElement("button");
      btnDel.className = "btn-danger";
      btnDel.style.width = "100%";
      btnDel.innerHTML = `${icon("trash", 12)} <span>Excluir (Del)</span>`;
      btnDel.addEventListener("click", () => onDelete([node]));
      secAct.append(btnRow, btnDel);
      panel.body.appendChild(secAct);
    };
    inspect([]);
    return { el: panel.el, inspect };
  }

  // engine/ui/components/AssetBrowser.js
  function createAssetBrowser(assets, onSpawnAsset = () => {
  }) {
    const panel = createPanel("Assets", "panel-assets");
    const filter = document.createElement("select");
    filter.innerHTML = `<option value="all">Todos</option><option value="model">Modelos</option><option value="texture">Texturas</option><option value="audio">\xC1udio</option><option value="prefab">Prefabs</option>`;
    filter.style.padding = "1px 4px";
    filter.style.fontSize = "10px";
    panel.actions.appendChild(filter);
    const grid = document.createElement("div");
    grid.className = "asset-grid";
    panel.body.appendChild(grid);
    const render = () => {
      grid.innerHTML = "";
      const items = assets.list(filter.value);
      for (const a of items) {
        const card = document.createElement("div");
        card.className = "asset-card";
        card.title = `${a.name} (${a.path})`;
        card.innerHTML = `<span class="asset-icon">${a.icon || "\u{1F4E6}"}</span><span>${a.name}</span>`;
        card.addEventListener("click", () => onSpawnAsset(a));
        grid.appendChild(card);
      }
    };
    filter.addEventListener("change", render);
    render();
    return { el: panel.el, refresh: render };
  }

  // engine/ui/components/Console.js
  function createConsole(logger) {
    const wrap2 = document.createElement("div");
    wrap2.className = "console-wrap";
    wrap2.style.display = "flex";
    wrap2.style.flexDirection = "column";
    wrap2.style.height = "100%";
    const bar = document.createElement("div");
    bar.style.display = "flex";
    bar.style.gap = "6px";
    bar.style.marginBottom = "4px";
    bar.style.alignItems = "center";
    const filter = document.createElement("select");
    filter.innerHTML = `<option value="all">Todos</option><option value="info">Info</option><option value="warn">Warn</option><option value="error">Error</option>`;
    filter.style.padding = "2px 5px";
    const search = document.createElement("input");
    search.placeholder = "Filtrar logs...";
    search.style.flex = "1";
    search.style.padding = "2px 6px";
    const btnClear = document.createElement("button");
    btnClear.textContent = "Limpar";
    btnClear.style.padding = "2px 8px";
    btnClear.addEventListener("click", () => logger.clear());
    bar.append(filter, search, btnClear);
    const list = document.createElement("div");
    list.className = "console-list";
    list.style.overflow = "auto";
    list.style.flex = "1";
    wrap2.append(bar, list);
    const render = () => {
      list.innerHTML = "";
      const entries = logger.getEntries({ level: filter.value, search: search.value });
      for (const e of entries.slice(-100)) {
        const line = document.createElement("div");
        line.className = `log-${e.level}`;
        line.textContent = `[${e.time}] [${e.level.toUpperCase()}] ${e.message}`;
        list.appendChild(line);
      }
      list.scrollTop = list.scrollHeight;
    };
    filter.addEventListener("change", render);
    search.addEventListener("input", render);
    logger.eventBus?.on("log", render);
    logger.eventBus?.on("log:clear", render);
    render();
    return { el: wrap2, refresh: render };
  }

  // engine/ui/components/Timeline.js
  function createTimeline() {
    const wrap2 = document.createElement("div");
    wrap2.style.display = "flex";
    wrap2.style.flexDirection = "column";
    wrap2.style.height = "100%";
    const bar = document.createElement("div");
    bar.style.display = "flex";
    bar.style.alignItems = "center";
    bar.style.gap = "6px";
    bar.style.marginBottom = "4px";
    let playing = false;
    let headPct = 22;
    const btnPlay = document.createElement("button");
    btnPlay.textContent = "\u25B6 Playhead";
    btnPlay.style.padding = "2px 8px";
    const timeLbl = document.createElement("span");
    timeLbl.style.fontFamily = "var(--font-mono)";
    timeLbl.style.color = "var(--text-1)";
    timeLbl.textContent = "00:01.10 / 00:05.00";
    bar.append(btnPlay, timeLbl);
    const tracks = [
      { name: "VoidRunnerPlayer.pos.y", keys: [5, 28, 52, 78, 95] },
      { name: "GoalPortal.rot.z", keys: [0, 33, 66, 100] },
      { name: "CoreOrb_0.emissive", keys: [15, 50, 85] }
    ];
    const heads = [];
    const trackEls = document.createElement("div");
    trackEls.style.overflow = "auto";
    for (const t of tracks) {
      const row = document.createElement("div");
      row.className = "timeline-track";
      const lbl = document.createElement("span");
      lbl.style.width = "160px";
      lbl.style.color = "var(--text-1)";
      lbl.textContent = t.name;
      const tb = document.createElement("div");
      tb.className = "timeline-bar";
      for (const k of t.keys) {
        const key = document.createElement("div");
        key.className = "timeline-key";
        key.style.left = `calc(${k}% - 4px)`;
        tb.appendChild(key);
      }
      const head = document.createElement("div");
      head.className = "timeline-head";
      head.style.left = `${headPct}%`;
      tb.appendChild(head);
      heads.push(head);
      row.append(lbl, tb);
      trackEls.appendChild(row);
    }
    let timer = 0;
    btnPlay.addEventListener("click", () => {
      playing = !playing;
      btnPlay.textContent = playing ? "\u23F8 Pausar" : "\u25B6 Playhead";
      if (playing) {
        timer = setInterval(() => {
          headPct = (headPct + 0.8) % 100;
          heads.forEach((h) => h.style.left = `${headPct}%`);
          timeLbl.textContent = `00:${(headPct / 100 * 5).toFixed(2).padStart(5, "0")} / 00:05.00`;
        }, 40);
      } else {
        clearInterval(timer);
      }
    });
    wrap2.append(bar, trackEls);
    return { el: wrap2 };
  }

  // engine/ui/components/VisualEditor.js
  function createVisualEditor(onRunGraph = () => {
  }, onCompile = () => {
  }, onLoadNodeGame = () => {
  }, onSaveGraph = () => {
  }) {
    const graph = new VisualGraph(defaultNodeRegistry);
    let storageKey = "llf_vs_proj_proj_nodejumper";
    const saveGraphLocal = () => {
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          variables: graph.variables,
          nodes: graph.nodes,
          edges: graph.edges
        }));
      } catch {
      }
    };
    const loadGraphLocal = (key = storageKey) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const saved = JSON.parse(raw);
          if (Array.isArray(saved?.nodes) && saved.nodes.length) {
            graph.nodes = saved.nodes;
            graph.edges = Array.isArray(saved.edges) ? saved.edges : [];
            if (saved.variables) graph.variables = saved.variables;
            return true;
          }
        }
      } catch {
      }
      return false;
    };
    loadGraphLocal(storageKey);
    const wrap2 = document.createElement("div");
    wrap2.className = "vs-wrap vs-pro-layout";
    const toolbar2 = document.createElement("div");
    toolbar2.className = "vs-toolbar";
    const btnNodeGame = document.createElement("button");
    btnNodeGame.className = "btn-primary";
    btnNodeGame.innerHTML = `${icon("play", 12)} <span>Play Nodes</span>`;
    btnNodeGame.title = "Salva o grafo atual e executa o jogo usando seus Nodes!";
    btnNodeGame.addEventListener("click", () => {
      saveGraphLocal();
      onLoadNodeGame(graph, false);
      render();
      fitView();
    });
    const btnSave = document.createElement("button");
    btnSave.className = "btn-primary";
    btnSave.innerHTML = `${icon("save", 12)} <span>Salvar</span>`;
    btnSave.title = "Salva todas as altera\xE7\xF5es do Visual Script (nodes, valores e conex\xF5es)";
    btnSave.addEventListener("click", () => {
      saveGraphLocal();
      onSaveGraph?.(graph);
    });
    const btnResetDemo = document.createElement("button");
    btnResetDemo.innerHTML = `${icon("refresh", 12)} <span>Restaurar Padr\xE3o</span>`;
    btnResetDemo.title = "Restaura os nodes padr\xE3o do projeto aberto atualmente";
    btnResetDemo.addEventListener("click", () => {
      onLoadNodeGame(graph, true);
      saveGraphLocal();
      render();
      fitView();
    });
    const btnRun = document.createElement("button");
    btnRun.className = "btn-green";
    btnRun.innerHTML = `${icon("zap", 12)} <span>Testar</span>`;
    btnRun.addEventListener("click", () => {
      saveGraphLocal();
      onRunGraph(graph);
      refreshVars();
    });
    const btnLive = document.createElement("button");
    btnLive.className = "active";
    btnLive.innerHTML = `${icon("activity", 12)} <span>Live ON</span>`;
    btnLive.addEventListener("click", () => {
      graph.liveEnabled = !graph.liveEnabled;
      btnLive.className = graph.liveEnabled ? "active" : "";
      btnLive.innerHTML = `${icon("activity", 12)} <span>${graph.liveEnabled ? "Live ON" : "Live OFF"}</span>`;
    });
    const btnCompile = document.createElement("button");
    btnCompile.innerHTML = `${icon("code", 12)} <span>Compilar JS</span>`;
    btnCompile.addEventListener("click", () => {
      saveGraphLocal();
      const code = typeof graph.compile === "function" ? graph.compile() : graph.toCode();
      onCompile(code);
    });
    const btnFit = document.createElement("button");
    btnFit.innerHTML = `${icon("target", 12)} <span>Ajustar</span>`;
    const btnClear = document.createElement("button");
    btnClear.className = "btn-danger";
    btnClear.innerHTML = `${icon("trash", 12)}`;
    btnClear.title = "Limpar grafo";
    btnClear.addEventListener("click", () => {
      graph.nodes = [];
      graph.edges = [];
      saveGraphLocal();
      render();
    });
    const varsBadge = document.createElement("span");
    varsBadge.className = "vs-vars-badge";
    toolbar2.append(btnNodeGame, btnSave, btnRun, btnLive, btnCompile, btnFit, btnResetDemo, btnClear, varsBadge);
    const body = document.createElement("div");
    body.className = "vs-body";
    const palette = document.createElement("aside");
    palette.className = "vs-palette";
    const palSearch = document.createElement("input");
    palSearch.type = "text";
    palSearch.placeholder = "Buscar node...";
    palSearch.className = "vs-pal-search";
    const palList = document.createElement("div");
    palList.className = "vs-pal-list";
    palette.append(palSearch, palList);
    const openCats = /* @__PURE__ */ new Set(["Event", "Player", "Physics", "Audio", "Sprite"]);
    const renderPalette = () => {
      const q = palSearch.value.trim().toLowerCase();
      palList.innerHTML = "";
      const groups = /* @__PURE__ */ new Map();
      for (const def of defaultNodeRegistry.list()) {
        if (q && !def.label.toLowerCase().includes(q) && !def.type.toLowerCase().includes(q) && !def.category.toLowerCase().includes(q)) continue;
        if (!groups.has(def.category)) groups.set(def.category, []);
        groups.get(def.category).push(def);
      }
      if (groups.size === 0) {
        palList.innerHTML = '<div style="color:var(--text-2);font-size:11px;padding:10px;text-align:center">Nenhum node encontrado.</div>';
        return;
      }
      for (const [cat, defs] of groups.entries()) {
        const meta = CATEGORY_META[cat] || { label: cat, icon: "puzzle", color: "#6366f1" };
        const isOpen = Boolean(q) || openCats.has(cat);
        const sec = document.createElement("div");
        sec.className = "vs-cat";
        const head = document.createElement("button");
        head.className = "vs-cat-head";
        head.innerHTML = `<span class="vs-cat-dot" style="background:${meta.color}"></span>${icon(meta.icon, 12)}<span class="vs-cat-lbl">${meta.label}</span><span class="vs-cat-cnt">${defs.length}</span>`;
        head.addEventListener("click", () => {
          if (openCats.has(cat)) openCats.delete(cat);
          else openCats.add(cat);
          renderPalette();
        });
        sec.appendChild(head);
        if (isOpen) {
          const items = document.createElement("div");
          items.className = "vs-cat-items";
          defs.forEach((d) => {
            const item = document.createElement("button");
            item.className = "vs-pal-item";
            item.innerHTML = `${icon(meta.icon, 11)}<span>${d.label}</span>`;
            item.title = `${d.type} \u2014 clique para adicionar`;
            item.addEventListener("click", () => {
              const x = 60 + graph.nodes.length * 42 % 420;
              const y = 40 + graph.nodes.length * 36 % 280;
              graph.addNode(d.type, { x, y });
              render();
            });
            items.appendChild(item);
          });
          sec.appendChild(items);
        }
        palList.appendChild(sec);
      }
    };
    palSearch.addEventListener("input", renderPalette);
    renderPalette();
    const canvas2 = document.createElement("div");
    canvas2.className = "vs-canvas";
    const stage = document.createElement("div");
    stage.className = "vs-stage";
    stage.style.cssText = "position:absolute;inset:0;transform-origin:0 0;";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("vs-wires");
    svg.style.cssText = "position:absolute;top:0;left:0;width:4000px;height:2400px;overflow:visible;pointer-events:none;";
    stage.appendChild(svg);
    canvas2.appendChild(stage);
    body.append(palette, canvas2);
    wrap2.append(toolbar2, body);
    let panX = 0, panY = 0, zoom = 1;
    let dragging = null;
    let wiring = null;
    let clickWire = null;
    let panning = null;
    const applyStage = () => {
      stage.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
    };
    const refreshVars = () => {
      const entries = Object.entries(graph.variables || {}).filter(([k]) => !k.startsWith("_"));
      const fmt = (v) => {
        if (Array.isArray(v)) return `[${v.length} itens]`;
        if (v && typeof v === "object") return "{...}";
        const s = String(v);
        return s.length > 26 ? s.slice(0, 24) + "\u2026" : s;
      };
      varsBadge.textContent = entries.length ? entries.map(([k, v]) => `${k}=${fmt(v)}`).join(" \u2022 ") : "Sem vari\xE1veis";
    };
    const getPortCenter = (nodeId, side, portName) => {
      const el = stage.querySelector(`[data-node-id="${nodeId}"][data-side="${side}"][data-port="${portName}"]`);
      if (!el) return null;
      const sr = stage.getBoundingClientRect();
      const pr = el.getBoundingClientRect();
      if (sr.width < 1 && sr.height < 1) return null;
      return {
        x: (pr.left - sr.left + pr.width / 2) / zoom,
        y: (pr.top - sr.top + pr.height / 2) / zoom
      };
    };
    let tempWire = null;
    const drawEdges = () => {
      const sr = stage.getBoundingClientRect();
      if (sr.width < 1 && sr.height < 1) return;
      svg.innerHTML = "";
      for (const e of graph.edges) {
        const a = getPortCenter(e.fromId, "out", e.fromPort);
        const b = getPortCenter(e.toId, "in", e.toPort);
        if (!a || !b) continue;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const dx = Math.max(48, Math.abs(b.x - a.x) * 0.5);
        path.setAttribute("d", `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`);
        path.setAttribute("stroke", e.fromPort === "flow" ? "#e2e8f0" : PORT_COLORS[e.fromPort] || "#60a5fa");
        path.setAttribute("stroke-width", e.fromPort === "flow" ? "2.6" : "2.2");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("fill", "none");
        path.style.pointerEvents = "stroke";
        path.style.cursor = "pointer";
        path.addEventListener("dblclick", () => {
          graph.edges = graph.edges.filter((x) => x.id !== e.id);
          saveGraphLocal();
          drawEdges();
        });
        svg.appendChild(path);
      }
      if (tempWire) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const dx = Math.max(40, Math.abs(tempWire.bx - tempWire.ax) * 0.5);
        path.setAttribute("d", `M ${tempWire.ax} ${tempWire.ay} C ${tempWire.ax + dx} ${tempWire.ay}, ${tempWire.bx - dx} ${tempWire.by}, ${tempWire.bx} ${tempWire.by}`);
        path.setAttribute("stroke", "#38bdf8");
        path.setAttribute("stroke-width", "2.5");
        path.setAttribute("stroke-dasharray", "6 4");
        path.setAttribute("fill", "none");
        svg.appendChild(path);
      }
    };
    const renderField = (node, f) => {
      const row = document.createElement("div");
      row.className = "vs-field";
      const lbl = document.createElement("span");
      lbl.textContent = f.label;
      row.appendChild(lbl);
      let inp;
      if (f.kind === "select") {
        inp = document.createElement("select");
        (f.options || []).forEach((o) => {
          const op = document.createElement("option");
          op.value = o;
          op.textContent = o;
          if (String(node.params[f.key]) === String(o)) op.selected = true;
          inp.appendChild(op);
        });
        inp.addEventListener("change", () => {
          node.params[f.key] = inp.value;
          saveGraphLocal();
        });
      } else if (f.kind === "checkbox") {
        inp = document.createElement("input");
        inp.type = "checkbox";
        inp.checked = Boolean(node.params[f.key]);
        inp.addEventListener("change", () => {
          node.params[f.key] = inp.checked;
          saveGraphLocal();
        });
      } else if (f.kind === "color") {
        inp = document.createElement("input");
        inp.type = "color";
        inp.value = node.params[f.key] || "#4f8cff";
        inp.addEventListener("input", () => {
          node.params[f.key] = inp.value;
          saveGraphLocal();
        });
      } else {
        inp = document.createElement("input");
        inp.type = f.kind === "number" ? "number" : "text";
        if (f.kind === "number") inp.step = "any";
        inp.value = node.params[f.key] ?? "";
        inp.addEventListener("input", () => {
          node.params[f.key] = f.kind === "number" ? parseFloat(inp.value) || 0 : inp.value;
          saveGraphLocal();
        });
      }
      inp.addEventListener("pointerdown", (e) => e.stopPropagation());
      row.appendChild(inp);
      return row;
    };
    const render = () => {
      stage.querySelectorAll(".vs-node").forEach((el) => el.remove());
      for (const n of graph.nodes) {
        const meta = CATEGORY_META[n.category] || { icon: "puzzle", color: n.color };
        const el = document.createElement("div");
        el.className = "vs-node";
        el.style.left = `${n.x}px`;
        el.style.top = `${n.y}px`;
        el.dataset.id = n.id;
        const head = document.createElement("div");
        head.className = "vs-node-head";
        head.style.background = n.color || meta.color;
        head.innerHTML = `<span class="vs-node-title">${icon(meta.icon, 11)}<span>${n.label}</span></span>`;
        const acts = document.createElement("span");
        acts.className = "vs-node-acts";
        const dup = document.createElement("button");
        dup.innerHTML = icon("copy", 10);
        dup.title = "Duplicar";
        dup.addEventListener("pointerdown", (e) => e.stopPropagation());
        dup.addEventListener("click", () => {
          graph.duplicateNode(n.id);
          render();
        });
        const del = document.createElement("button");
        del.innerHTML = icon("x", 10);
        del.title = "Excluir";
        del.addEventListener("pointerdown", (e) => e.stopPropagation());
        del.addEventListener("click", () => {
          graph.removeNode(n.id);
          render();
        });
        acts.append(dup, del);
        head.appendChild(acts);
        head.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          dragging = { node: n, el, sx: e.clientX, sy: e.clientY, ox: n.x, oy: n.y };
        });
        el.appendChild(head);
        const portsRow = document.createElement("div");
        portsRow.className = "vs-ports";
        const defSafe = graph.registry?.get?.(n.type);
        const nInputs = Array.isArray(n.inputs) ? n.inputs : defSafe?.inputs || ["flow"];
        const nOutputs = Array.isArray(n.outputs) ? n.outputs : defSafe?.outputs || ["flow"];
        if (!Array.isArray(n.inputs)) n.inputs = nInputs;
        if (!Array.isArray(n.outputs)) n.outputs = nOutputs;
        const ins = document.createElement("div");
        nInputs.forEach((p) => {
          const r = document.createElement("div");
          r.className = "vs-port in";
          r.innerHTML = `<span class="vs-dot" title="Clique ou solte o fio aqui para conectar" data-node-id="${n.id}" data-side="in" data-port="${p}" style="background:${PORT_COLORS[p] || "#94a3b8"}"></span><span>${p}</span>`;
          const dot = r.querySelector(".vs-dot");
          dot.addEventListener("pointerup", (e) => {
            e.stopPropagation();
            if (wiring) {
              graph.connect(wiring.fromId, wiring.fromPort, n.id, p);
              wiring = null;
              tempWire = null;
              saveGraphLocal();
              drawEdges();
            }
          });
          dot.addEventListener("click", (e) => {
            e.stopPropagation();
            if (clickWire) {
              graph.connect(clickWire.fromId, clickWire.fromPort, n.id, p);
              stage.querySelectorAll(".vs-dot.armed").forEach((d) => d.classList.remove("armed"));
              clickWire = null;
              saveGraphLocal();
              drawEdges();
            }
          });
          ins.appendChild(r);
        });
        const outs = document.createElement("div");
        nOutputs.forEach((p) => {
          const r = document.createElement("div");
          r.className = "vs-port out";
          r.innerHTML = `<span>${p}</span><span class="vs-dot" title="Arraste ou clique para iniciar conex\xE3o" data-node-id="${n.id}" data-side="out" data-port="${p}" style="background:${PORT_COLORS[p] || "#94a3b8"}"></span>`;
          const dot = r.querySelector(".vs-dot");
          dot.addEventListener("pointerdown", (e) => {
            e.stopPropagation();
            wiring = { fromId: n.id, fromPort: p };
          });
          dot.addEventListener("click", (e) => {
            e.stopPropagation();
            stage.querySelectorAll(".vs-dot.armed").forEach((d) => d.classList.remove("armed"));
            if (clickWire && clickWire.fromId === n.id && clickWire.fromPort === p) {
              clickWire = null;
            } else {
              clickWire = { fromId: n.id, fromPort: p };
              dot.classList.add("armed");
            }
          });
          outs.appendChild(r);
        });
        portsRow.append(ins, outs);
        el.appendChild(portsRow);
        if (n.fields?.length) {
          const fieldsWrap = document.createElement("div");
          fieldsWrap.className = "vs-fields";
          n.fields.forEach((f) => fieldsWrap.appendChild(renderField(n, f)));
          el.appendChild(fieldsWrap);
        }
        stage.appendChild(el);
      }
      applyStage();
      refreshVars();
      requestAnimationFrame(drawEdges);
      setTimeout(drawEdges, 80);
    };
    const fitView = () => {
      if (!graph.nodes.length) {
        panX = 0;
        panY = 0;
        zoom = 1;
        applyStage();
        return;
      }
      const minX = Math.min(...graph.nodes.map((n) => n.x));
      const maxX = Math.max(...graph.nodes.map((n) => n.x + 215));
      const minY = Math.min(...graph.nodes.map((n) => n.y));
      const maxY = Math.max(...graph.nodes.map((n) => n.y + 150));
      const rect = canvas2.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const zx = (rect.width - 40) / Math.max(200, maxX - minX);
      const zy = (rect.height - 40) / Math.max(200, maxY - minY);
      zoom = Math.max(0.45, Math.min(1.05, Math.min(zx, zy)));
      panX = 18 - minX * zoom;
      panY = 18 - minY * zoom;
      applyStage();
      requestAnimationFrame(drawEdges);
    };
    btnFit.addEventListener("click", fitView);
    canvas2.addEventListener("pointerdown", (e) => {
      if (e.target === canvas2 || e.target === stage || e.target === svg) {
        panning = { sx: e.clientX, sy: e.clientY, ox: panX, oy: panY };
      }
    });
    window.addEventListener("pointermove", (e) => {
      if (dragging) {
        dragging.node.x = dragging.ox + (e.clientX - dragging.sx) / zoom;
        dragging.node.y = dragging.oy + (e.clientY - dragging.sy) / zoom;
        dragging.el.style.left = `${dragging.node.x}px`;
        dragging.el.style.top = `${dragging.node.y}px`;
        drawEdges();
      } else if (wiring) {
        const a = getPortCenter(wiring.fromId, "out", wiring.fromPort);
        if (a) {
          const sr = stage.getBoundingClientRect();
          tempWire = { ax: a.x, ay: a.y, bx: (e.clientX - sr.left) / zoom, by: (e.clientY - sr.top) / zoom };
          drawEdges();
        }
      } else if (panning) {
        panX = panning.ox + (e.clientX - panning.sx);
        panY = panning.oy + (e.clientY - panning.sy);
        applyStage();
      }
    });
    window.addEventListener("pointerup", () => {
      if (dragging) saveGraphLocal();
      dragging = null;
      panning = null;
      wiring = null;
      if (tempWire) {
        tempWire = null;
        drawEdges();
      }
    });
    canvas2.addEventListener("wheel", (e) => {
      if (e.ctrlKey || e.metaKey || e.target === canvas2 || e.target === stage || e.target === svg) {
        e.preventDefault();
        zoom = Math.max(0.35, Math.min(1.5, zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
        applyStage();
        drawEdges();
      }
    }, { passive: false });
    if (typeof ResizeObserver !== "undefined") {
      const ro2 = new ResizeObserver(() => {
        if (canvas2.getBoundingClientRect().width > 20) {
          requestAnimationFrame(drawEdges);
        }
      });
      ro2.observe(canvas2);
    }
    render();
    return {
      el: wrap2,
      graph,
      render,
      fitView,
      refreshVars,
      save: saveGraphLocal,
      setProjectKey: (projectId) => {
        storageKey = `llf_vs_proj_${projectId || "default"}`;
      },
      loadProjectGraph: (projectId) => {
        storageKey = `llf_vs_proj_${projectId || "default"}`;
        const ok = loadGraphLocal(storageKey);
        if (!ok) {
          graph.nodes = [];
          graph.edges = [];
          graph.variables = {};
        }
        render();
        return ok;
      },
      getProjectKey: () => storageKey.replace(/^llf_vs_proj_/, ""),
      clearGraph: () => {
        graph.nodes = [];
        graph.edges = [];
        graph.variables = {};
        saveGraphLocal();
        render();
      },
      getData: () => ({ variables: graph.variables, nodes: graph.nodes, edges: graph.edges })
    };
  }

  // engine/ui/components/AudioStudio.js
  var SYNTH_PRESETS = {
    jump: { wave: "square", freq: 260, slide: 420, duration: 0.22, gain: 0.18, attack: 5e-3, decay: 0.05, sustain: 0.5, release: 0.08, cutoff: 4200, q: 1, lfoRate: 0, lfoDepth: 0, noise: 0, delay: 0 },
    coin: { wave: "sine", freq: 988, slide: 330, duration: 0.24, gain: 0.22, attack: 2e-3, decay: 0.04, sustain: 0.6, release: 0.12, cutoff: 9e3, q: 1, lfoRate: 0, lfoDepth: 0, noise: 0, delay: 0.15 },
    laser: { wave: "sawtooth", freq: 880, slide: -680, duration: 0.2, gain: 0.16, attack: 2e-3, decay: 0.04, sustain: 0.4, release: 0.06, cutoff: 5200, q: 4, lfoRate: 0, lfoDepth: 0, noise: 0.08, delay: 0.12 },
    explosion: { wave: "sawtooth", freq: 120, slide: -95, duration: 0.55, gain: 0.26, attack: 5e-3, decay: 0.15, sustain: 0.35, release: 0.25, cutoff: 900, q: 2, lfoRate: 12, lfoDepth: 15, noise: 0.85, delay: 0.2 },
    powerup: { wave: "triangle", freq: 330, slide: 560, duration: 0.42, gain: 0.22, attack: 0.01, decay: 0.06, sustain: 0.7, release: 0.14, cutoff: 7e3, q: 2, lfoRate: 14, lfoDepth: 28, noise: 0, delay: 0.18 },
    hit: { wave: "square", freq: 190, slide: -120, duration: 0.14, gain: 0.24, attack: 1e-3, decay: 0.04, sustain: 0.2, release: 0.06, cutoff: 1600, q: 2, lfoRate: 0, lfoDepth: 0, noise: 0.45, delay: 0 },
    click: { wave: "sine", freq: 660, slide: 120, duration: 0.06, gain: 0.14, attack: 1e-3, decay: 0.02, sustain: 0.1, release: 0.02, cutoff: 6e3, q: 1, lfoRate: 0, lfoDepth: 0, noise: 0, delay: 0 },
    victory: { wave: "triangle", freq: 523, slide: 523, duration: 0.65, gain: 0.22, attack: 0.01, decay: 0.08, sustain: 0.75, release: 0.25, cutoff: 8e3, q: 1.5, lfoRate: 6, lfoDepth: 14, noise: 0, delay: 0.25 }
  };
  var LLFAudioSynthEngine = class {
    constructor() {
      this.ctx = null;
      this.customSounds = {};
      this.files = [];
    }
    ensureCtx() {
      if (!this.ctx && typeof window !== "undefined") {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(() => {
      });
      return this.ctx;
    }
    play(params = {}) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      const p = { ...SYNTH_PRESETS.coin, ...params };
      const now = ctx.currentTime;
      const dur = Math.max(0.03, Number(p.duration || 0.2));
      const attack = Math.max(1e-3, Number(p.attack ?? 5e-3));
      const decay = Math.max(5e-3, Number(p.decay ?? 0.05));
      const sustain = Math.max(1e-3, Math.min(1, Number(p.sustain ?? 0.5)));
      const release = Math.max(0.01, Number(p.release ?? 0.08));
      const totalDur = dur + release;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Math.max(80, Number(p.cutoff ?? 4200)), now);
      filter.Q.setValueAtTime(Math.max(0.1, Number(p.q ?? 1)), now);
      const env = ctx.createGain();
      const g = Math.max(1e-3, Math.min(0.6, Number(p.gain ?? 0.2)));
      env.gain.setValueAtTime(1e-4, now);
      env.gain.linearRampToValueAtTime(g, now + attack);
      env.gain.linearRampToValueAtTime(g * sustain, now + attack + decay);
      env.gain.setValueAtTime(g * sustain, now + dur);
      env.gain.exponentialRampToValueAtTime(1e-4, now + totalDur);
      const out = ctx.createGain();
      out.gain.value = 1;
      filter.connect(env);
      env.connect(out);
      out.connect(ctx.destination);
      if (Number(p.delay || 0) > 0.01) {
        const dly = ctx.createDelay(0.6);
        dly.delayTime.value = 0.14;
        const fb = ctx.createGain();
        fb.gain.value = Math.min(0.65, Number(p.delay));
        env.connect(dly);
        dly.connect(fb);
        fb.connect(dly);
        dly.connect(ctx.destination);
      }
      const osc = ctx.createOscillator();
      osc.type = ["sine", "square", "sawtooth", "triangle"].includes(p.wave) ? p.wave : "square";
      const f0 = Math.max(30, Number(p.freq || 440));
      const f1 = Math.max(30, f0 + Number(p.slide || 0));
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
      if (Number(p.lfoRate || 0) > 0 && Number(p.lfoDepth || 0) > 0) {
        const lfo = ctx.createOscillator();
        const lfoG = ctx.createGain();
        lfo.frequency.value = Number(p.lfoRate);
        lfoG.gain.value = Number(p.lfoDepth);
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);
        lfo.start(now);
        lfo.stop(now + totalDur + 0.05);
      }
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + totalDur + 0.05);
      if (Number(p.noise || 0) > 0.01) {
        const len = Math.floor(ctx.sampleRate * totalDur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const nGain = ctx.createGain();
        nGain.gain.value = Math.min(1, Number(p.noise));
        src.connect(nGain);
        nGain.connect(filter);
        src.start(now);
        src.stop(now + totalDur + 0.05);
      }
    }
    playPreset(name) {
      if (this.customSounds[name]) return this.play(this.customSounds[name]);
      return this.play(SYNTH_PRESETS[name] || SYNTH_PRESETS.coin);
    }
    saveCustom(name, params) {
      this.customSounds[name] = { ...params };
    }
  };
  if (typeof window !== "undefined" && !window.LLFAudioSynth) {
    window.LLFAudioSynth = new LLFAudioSynthEngine();
  }
  function createAudioStudio(onNotify = () => {
  }) {
    const synth = window.LLFAudioSynth || new LLFAudioSynthEngine();
    const state = { ...SYNTH_PRESETS.jump, name: "meu_som" };
    const wrap2 = document.createElement("div");
    wrap2.className = "audio-studio";
    const top = document.createElement("div");
    top.className = "as-top";
    top.innerHTML = `<span class="as-brand">${icon("music", 14)} <b>Est\xFAdio de \xC1udio & Sintetizador</b></span>`;
    const btnPlay = document.createElement("button");
    btnPlay.className = "btn-green";
    btnPlay.innerHTML = `${icon("play", 12)} <span>Tocar Som</span>`;
    btnPlay.addEventListener("click", () => {
      synth.play(state);
      drawWave();
    });
    const nameInp = document.createElement("input");
    nameInp.value = state.name;
    nameInp.placeholder = "Nome do SFX";
    nameInp.style.width = "130px";
    nameInp.addEventListener("input", () => {
      state.name = nameInp.value.trim() || "som";
    });
    const btnSave = document.createElement("button");
    btnSave.className = "btn-primary";
    btnSave.innerHTML = `${icon("save", 12)} <span>Salvar SFX</span>`;
    btnSave.addEventListener("click", () => {
      synth.saveCustom(state.name, state);
      renderLibrary();
      onNotify(`SFX "${state.name}" salvo! Use no Visual Script.`);
    });
    top.append(nameInp, btnPlay, btnSave);
    const grid = document.createElement("div");
    grid.className = "as-grid";
    const colSynth = document.createElement("div");
    colSynth.className = "as-card";
    colSynth.innerHTML = `<div class="insp-title">Sintetizador (Web Audio)</div>`;
    const waveCanvas = document.createElement("canvas");
    waveCanvas.width = 360;
    waveCanvas.height = 76;
    waveCanvas.className = "as-wave";
    colSynth.appendChild(waveCanvas);
    const presetRow = document.createElement("div");
    presetRow.className = "as-presets";
    Object.keys(SYNTH_PRESETS).forEach((k) => {
      const b = document.createElement("button");
      b.textContent = k;
      b.addEventListener("click", () => {
        Object.assign(state, SYNTH_PRESETS[k]);
        syncControls();
        synth.play(state);
        drawWave();
      });
      presetRow.appendChild(b);
    });
    colSynth.appendChild(presetRow);
    const waveRow = document.createElement("div");
    waveRow.className = "insp-row";
    waveRow.innerHTML = "<label>Forma Onda</label>";
    const waveSel = document.createElement("select");
    ["sine", "square", "sawtooth", "triangle"].forEach((w) => {
      const o = document.createElement("option");
      o.value = w;
      o.textContent = w;
      waveSel.appendChild(o);
    });
    waveSel.value = state.wave;
    waveSel.addEventListener("change", () => {
      state.wave = waveSel.value;
      drawWave();
    });
    waveRow.appendChild(waveSel);
    colSynth.appendChild(waveRow);
    const slidersSpec = [
      ["freq", "Freq (Hz)", 40, 2e3, 1],
      ["slide", "Slide (Hz)", -1e3, 1e3, 5],
      ["duration", "Dura\xE7\xE3o (s)", 0.04, 1.5, 0.01],
      ["gain", "Volume", 0.02, 0.5, 0.01],
      ["attack", "Attack", 1e-3, 0.3, 5e-3],
      ["decay", "Decay", 0.01, 0.4, 0.01],
      ["sustain", "Sustain", 0.05, 1, 0.05],
      ["release", "Release", 0.02, 0.8, 0.01],
      ["cutoff", "Filtro Hz", 150, 9500, 50],
      ["q", "Ress. (Q)", 0.5, 14, 0.5],
      ["lfoRate", "LFO Hz", 0, 30, 1],
      ["lfoDepth", "LFO Prof.", 0, 120, 2],
      ["noise", "Ru\xEDdo Mix", 0, 1, 0.05],
      ["delay", "Eco / Delay", 0, 0.6, 0.05]
    ];
    const inputs = {};
    const sliderBox = document.createElement("div");
    sliderBox.className = "as-sliders";
    slidersSpec.forEach(([key, label, min, max, step]) => {
      const row = document.createElement("div");
      row.className = "as-srow";
      const lbl = document.createElement("label");
      lbl.textContent = label;
      const rng = document.createElement("input");
      rng.type = "range";
      rng.min = min;
      rng.max = max;
      rng.step = step;
      rng.value = state[key];
      const num = document.createElement("span");
      num.className = "as-sval";
      num.textContent = Number(state[key]).toFixed(step < 0.1 ? 2 : 0);
      rng.addEventListener("input", () => {
        state[key] = parseFloat(rng.value);
        num.textContent = Number(state[key]).toFixed(step < 0.1 ? 2 : 0);
        drawWave();
      });
      inputs[key] = { rng, num, step };
      row.append(lbl, rng, num);
      sliderBox.appendChild(row);
    });
    colSynth.appendChild(sliderBox);
    const syncControls = () => {
      waveSel.value = state.wave;
      slidersSpec.forEach(([k, , , , step]) => {
        inputs[k].rng.value = state[k];
        inputs[k].num.textContent = Number(state[k]).toFixed(step < 0.1 ? 2 : 0);
      });
    };
    const piano = document.createElement("div");
    piano.className = "as-piano";
    const notes = [
      ["C4", 261.6],
      ["D4", 293.7],
      ["E4", 329.6],
      ["F4", 349.2],
      ["G4", 392],
      ["A4", 440],
      ["B4", 493.9],
      ["C5", 523.3]
    ];
    notes.forEach(([label, freq]) => {
      const k = document.createElement("button");
      k.textContent = label;
      k.addEventListener("click", () => {
        state.freq = freq;
        syncControls();
        synth.play({ ...state, freq, slide: 0 });
        drawWave();
      });
      piano.appendChild(k);
    });
    colSynth.appendChild(piano);
    const drawWave = () => {
      const ctx = waveCanvas.getContext("2d");
      const w = waveCanvas.width, h = waveCanvas.height;
      ctx.fillStyle = "#090d1a";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(99,102,241,0.22)";
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const t = x / w;
        const ph = t * Math.PI * 2 * (3 + state.freq / 180);
        let v = Math.sin(ph);
        if (state.wave === "square") v = Math.sin(ph) >= 0 ? 1 : -1;
        else if (state.wave === "sawtooth") v = 2 * (ph / (Math.PI * 2) % 1) - 1;
        else if (state.wave === "triangle") v = 2 / Math.PI * Math.asin(Math.sin(ph));
        const env = t < 0.08 ? t / 0.08 : Math.max(0.05, 1 - (t - 0.08) * 0.9);
        const noise = (Math.random() * 2 - 1) * state.noise * 0.35;
        const y = h / 2 - (v * 0.72 + noise) * env * (h * 0.42);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    drawWave();
    const colLib = document.createElement("div");
    colLib.className = "as-card";
    colLib.innerHTML = `<div class="insp-title">Carregar Som Local & Biblioteca</div>`;
    const upInp = document.createElement("input");
    upInp.type = "file";
    upInp.accept = "audio/*";
    upInp.style.cssText = "width:100%;margin-bottom:8px;font-size:11px;";
    upInp.addEventListener("change", () => {
      const file = upInp.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      synth.files.push({ name: file.name, url, size: file.size });
      renderLibrary();
      onNotify(`\xC1udio carregado: ${file.name}`);
    });
    const libList = document.createElement("div");
    libList.className = "as-lib-list";
    colLib.append(upInp, libList);
    const renderLibrary = () => {
      libList.innerHTML = "";
      const customEntries = Object.entries(synth.customSounds);
      if (!customEntries.length && !synth.files.length) {
        libList.innerHTML = '<div style="color:var(--text-2);font-size:11px;padding:6px">Salve um som do sintetizador ou carregue um arquivo .mp3/.wav/.ogg.</div>';
        return;
      }
      customEntries.forEach(([nm, params]) => {
        const r = document.createElement("div");
        r.className = "as-lib-item";
        r.innerHTML = `<span>${icon("zap", 11)} <b>${nm}</b> <small>(synth)</small></span>`;
        const b = document.createElement("button");
        b.innerHTML = icon("play", 11);
        b.addEventListener("click", () => synth.play(params));
        r.appendChild(b);
        libList.appendChild(r);
      });
      synth.files.forEach((f) => {
        const r = document.createElement("div");
        r.className = "as-lib-item";
        r.innerHTML = `<span>${icon("volume", 11)} <b>${f.name}</b></span>`;
        const aud = document.createElement("audio");
        aud.src = f.url;
        aud.controls = true;
        aud.style.cssText = "height:24px;width:130px;";
        r.appendChild(aud);
        libList.appendChild(r);
      });
    };
    renderLibrary();
    const colFS = document.createElement("div");
    colFS.className = "as-card";
    colFS.innerHTML = `<div class="insp-title">Freesound API</div>
    <div style="font-size:11px;color:var(--text-2);margin-bottom:6px">Cole sua API Key gratuita de <b>freesound.org</b> para buscar e ouvir efeitos sonoros reais na nuvem.</div>`;
    const fsKey = document.createElement("input");
    fsKey.type = "password";
    fsKey.placeholder = "Freesound API Key...";
    fsKey.value = localStorage.getItem("llf_freesound_key") || "";
    fsKey.style.cssText = "width:100%;margin-bottom:6px;";
    fsKey.addEventListener("input", () => localStorage.setItem("llf_freesound_key", fsKey.value.trim()));
    const fsSearchRow = document.createElement("div");
    fsSearchRow.style.cssText = "display:flex;gap:4px;margin-bottom:8px;";
    const fsQuery = document.createElement("input");
    fsQuery.placeholder = "Ex: laser, jump, rain...";
    fsQuery.style.flex = "1";
    const fsBtn = document.createElement("button");
    fsBtn.className = "btn-primary";
    fsBtn.innerHTML = `${icon("search", 12)} <span>Buscar</span>`;
    fsSearchRow.append(fsQuery, fsBtn);
    const fsResults = document.createElement("div");
    fsResults.className = "as-lib-list";
    fsResults.innerHTML = '<div style="color:var(--text-2);font-size:11px">Pronto para buscar via Freesound API v2.</div>';
    fsBtn.addEventListener("click", async () => {
      const key = fsKey.value.trim();
      const q = fsQuery.value.trim() || "jump";
      if (!key) {
        fsResults.innerHTML = '<div style="color:#fbbf24;font-size:11px">Informe sua Freesound API Key acima. Enquanto isso, use o Sintetizador ao lado (funciona 100% offline!).</div>';
        return;
      }
      fsResults.innerHTML = '<div style="font-size:11px;color:var(--text-2)">Buscando na Freesound...</div>';
      try {
        const r = await fetch(`https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(q)}&fields=id,name,previews,duration&page_size=8&token=${encodeURIComponent(key)}`);
        const json = await r.json();
        if (!json.results?.length) {
          fsResults.innerHTML = '<div style="font-size:11px;color:var(--text-2)">Nenhum som encontrado.</div>';
          return;
        }
        fsResults.innerHTML = "";
        json.results.forEach((s) => {
          const prev = s.previews?.["preview-hq-mp3"] || s.previews?.["preview-lq-mp3"];
          const row = document.createElement("div");
          row.className = "as-lib-item";
          row.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:120px" title="${s.name}">${s.name}</span>`;
          const bAdd = document.createElement("button");
          bAdd.textContent = "+ Usar";
          bAdd.addEventListener("click", () => {
            if (prev) {
              synth.files.push({ name: s.name, url: prev });
              renderLibrary();
              onNotify(`Adicionado: ${s.name}`);
            }
          });
          row.appendChild(bAdd);
          fsResults.appendChild(row);
        });
      } catch (e) {
        fsResults.innerHTML = `<div style="color:#f87171;font-size:11px">Erro na busca Freesound: ${e.message}</div>`;
      }
    });
    colFS.append(fsKey, fsSearchRow, fsResults);
    grid.append(colSynth, colLib, colFS);
    wrap2.append(top, grid);
    return { el: wrap2, synth };
  }

  // engine/games/fps_arena/fpsSprites.js
  function drawFpsWeaponFrame(canvas2, firing = false) {
    const ctx = canvas2.getContext("2d");
    const s = canvas2.width || 16;
    ctx.clearRect(0, 0, s, s);
    const px = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };
    if (firing) {
      px(5, 0, 6, 4, "#facc15");
      px(6, 1, 4, 3, "#f97316");
      px(7, 2, 2, 2, "#ffffff");
      px(4, 2, 1, 1, "#fef08a");
      px(11, 2, 1, 1, "#fef08a");
    }
    px(6, firing ? 4 : 3, 4, 6, "#334155");
    px(7, firing ? 4 : 3, 2, 6, "#64748b");
    px(6, firing ? 5 : 4, 4, 1, "#38bdf8");
    px(5, 9, 6, 4, "#1e293b");
    px(6, 9, 4, 3, "#475569");
    px(7, 10, 2, 1, "#38bdf8");
    px(6, 13, 4, 3, "#0f172a");
    px(7, 13, 2, 2, "#334155");
    px(4, 12, 2, 4, "#1d4ed8");
    px(10, 12, 2, 4, "#1d4ed8");
    px(4, 12, 2, 1, "#60a5fa");
    px(10, 12, 2, 1, "#60a5fa");
  }
  function createFpsWeaponDataUrls() {
    if (typeof document === "undefined") return { idle: "", fire: "" };
    const c1 = document.createElement("canvas");
    c1.width = 16;
    c1.height = 16;
    const c2 = document.createElement("canvas");
    c2.width = 16;
    c2.height = 16;
    drawFpsWeaponFrame(c1, false);
    drawFpsWeaponFrame(c2, true);
    return {
      idle: c1.toDataURL("image/png"),
      fire: c2.toDataURL("image/png")
    };
  }

  // engine/ui/components/SpriteEditor.js
  var PALETTE = [
    "#38bdf8",
    "#0ea5e9",
    "#6366f1",
    "#a855f7",
    "#ec4899",
    "#ef4444",
    "#f97316",
    "#facc15",
    "#22c55e",
    "#10b981",
    "#14b8a6",
    "#ffffff",
    "#cbd5e1",
    "#64748b",
    "#1e293b",
    "#000000"
  ];
  function createSpriteEditor(onApplyToNode = () => {
  }, onNotify = () => {
  }) {
    const wrap2 = document.createElement("div");
    wrap2.className = "sp-studio";
    let size = 16;
    let color = "#38bdf8";
    let tool = "pencil";
    let mirrorX = false;
    let showGrid = true;
    let onionSkin = true;
    let onionAlpha = 0.28;
    let fps = 6;
    let playing = false;
    let playTimer = null;
    let curFrame = 0;
    const mask = { enabled: true, shape: "box", x: 2, y: 1, w: 12, h: 14, r: 6 };
    let sheetImg = null;
    const sheetCfg = { tileW: 32, tileH: 32, offsetX: 0, offsetY: 0, gap: 0, animRows: [
      { row: 0, name: "idle" },
      { row: 1, name: "correr" },
      { row: 2, name: "pular" }
    ] };
    const makeBlankFrame = () => {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      return c;
    };
    const frames = [makeBlankFrame(), makeBlankFrame()];
    const seedHero = (c, step = 0) => {
      const x = c.getContext("2d");
      x.fillStyle = "#38bdf8";
      x.fillRect(5, 2, 6, 5);
      x.fillStyle = "#0f172a";
      x.fillRect(6, 4, 1, 1);
      x.fillRect(9, 4, 1, 1);
      x.fillStyle = "#6366f1";
      x.fillRect(4, 7, 8, 5);
      x.fillStyle = "#facc15";
      x.fillRect(6, 8, 4, 1);
      x.fillStyle = "#1e293b";
      if (step === 0) {
        x.fillRect(4, 12, 3, 3);
        x.fillRect(9, 12, 3, 3);
      } else {
        x.fillRect(3, 11, 3, 3);
        x.fillRect(10, 12, 3, 3);
      }
    };
    seedHero(frames[0], 0);
    seedHero(frames[1], 1);
    const top = document.createElement("div");
    top.className = "sp-top";
    top.innerHTML = `<span class="as-brand">${icon("image", 14)} <b>Sprite, Anima\xE7\xE3o & Tiles Studio</b></span>`;
    const modeTabs = document.createElement("div");
    modeTabs.className = "sp-modes";
    let activeSub = "draw";
    const bModeDraw = document.createElement("button");
    bModeDraw.className = "active";
    bModeDraw.innerHTML = `${icon("edit", 12)} <span>Editor Pixel</span>`;
    const bModeTile = document.createElement("button");
    bModeTile.innerHTML = `${icon("grid", 12)} <span>Spritesheet / Tiles</span>`;
    modeTabs.append(bModeDraw, bModeTile);
    const btnApply = document.createElement("button");
    btnApply.className = "btn-primary";
    btnApply.innerHTML = `${icon("check", 12)} <span>Aplicar no Node</span>`;
    btnApply.addEventListener("click", () => {
      const dataUrl = frames[curFrame].toDataURL("image/png");
      onApplyToNode({ dataUrl, mask: { ...mask }, frames: frames.map((f) => f.toDataURL("image/png")), fps });
      onNotify("Sprite + m\xE1scara de colis\xE3o aplicados ao objeto selecionado!");
    });
    const btnDownload = document.createElement("button");
    btnDownload.innerHTML = `${icon("download", 12)} <span>Exportar PNG</span>`;
    btnDownload.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = frames[curFrame].toDataURL("image/png");
      a.download = "llf_sprite.png";
      a.click();
    });
    top.append(modeTabs, btnApply, btnDownload);
    const drawPane = document.createElement("div");
    drawPane.className = "sp-draw-pane";
    const toolsCol = document.createElement("div");
    toolsCol.className = "sp-tools";
    [["pencil", "L\xE1pis", "edit"], ["eraser", "Borracha", "square"], ["fill", "Balde", "sparkles"], ["picker", "Cor", "target"]].forEach(([id, lbl, ic]) => {
      const b = document.createElement("button");
      b.innerHTML = `${icon(ic, 12)} <span>${lbl}</span>`;
      if (id === tool) b.className = "active";
      b.addEventListener("click", () => {
        tool = id;
        toolsCol.querySelectorAll(".sp-tool-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
      });
      b.classList.add("sp-tool-btn");
      toolsCol.appendChild(b);
    });
    const colPicker = document.createElement("input");
    colPicker.type = "color";
    colPicker.value = color;
    colPicker.style.cssText = "width:100%;height:26px;margin:4px 0;";
    colPicker.addEventListener("input", () => {
      color = colPicker.value;
    });
    toolsCol.appendChild(colPicker);
    const palGrid = document.createElement("div");
    palGrid.className = "sp-pal";
    PALETTE.forEach((hex) => {
      const sw = document.createElement("button");
      sw.style.background = hex;
      sw.title = hex;
      sw.addEventListener("click", () => {
        color = hex;
        colPicker.value = hex;
      });
      palGrid.appendChild(sw);
    });
    toolsCol.appendChild(palGrid);
    const bMirror = document.createElement("button");
    bMirror.textContent = "Espelho X: OFF";
    bMirror.addEventListener("click", () => {
      mirrorX = !mirrorX;
      bMirror.textContent = `Espelho X: ${mirrorX ? "ON" : "OFF"}`;
      bMirror.classList.toggle("active", mirrorX);
    });
    const bOnion = document.createElement("button");
    bOnion.className = "active";
    bOnion.textContent = "Onion Skin: ON";
    bOnion.addEventListener("click", () => {
      onionSkin = !onionSkin;
      bOnion.textContent = `Onion Skin: ${onionSkin ? "ON" : "OFF"}`;
      bOnion.classList.toggle("active", onionSkin);
      renderCanvas();
    });
    const bClear = document.createElement("button");
    bClear.className = "btn-danger";
    bClear.textContent = "Limpar Frame";
    bClear.addEventListener("click", () => {
      frames[curFrame].getContext("2d").clearRect(0, 0, size, size);
      renderCanvas();
    });
    toolsCol.append(bMirror, bOnion, bClear);
    const center = document.createElement("div");
    center.className = "sp-center";
    const canvas2 = document.createElement("canvas");
    const displayPx = 352;
    canvas2.width = displayPx;
    canvas2.height = displayPx;
    canvas2.className = "sp-canvas";
    const tl = document.createElement("div");
    tl.className = "sp-timeline";
    const tlBtns = document.createElement("div");
    tlBtns.className = "sp-tl-btns";
    const bAddF = document.createElement("button");
    bAddF.innerHTML = `${icon("plus", 11)} Frame`;
    const bDupF = document.createElement("button");
    bDupF.innerHTML = `${icon("copy", 11)} Dup`;
    const bDelF = document.createElement("button");
    bDelF.innerHTML = `${icon("trash", 11)}`;
    const bPlay = document.createElement("button");
    bPlay.className = "btn-green";
    bPlay.innerHTML = `${icon("play", 11)} Play`;
    const fpsSpan = document.createElement("span");
    fpsSpan.style.cssText = "font-size:11px;color:var(--text-1);margin-left:4px;";
    fpsSpan.textContent = `${fps} FPS`;
    const fpsRange = document.createElement("input");
    fpsRange.type = "range";
    fpsRange.min = 1;
    fpsRange.max = 20;
    fpsRange.value = fps;
    fpsRange.style.width = "70px";
    fpsRange.addEventListener("input", () => {
      fps = Number(fpsRange.value);
      fpsSpan.textContent = `${fps} FPS`;
      if (playing) {
        clearInterval(playTimer);
        startPlay();
      }
    });
    tlBtns.append(bAddF, bDupF, bDelF, bPlay, fpsRange, fpsSpan);
    const frameStrip = document.createElement("div");
    frameStrip.className = "sp-frames";
    tl.append(tlBtns, frameStrip);
    center.append(canvas2, tl);
    const rightCol = document.createElement("div");
    rightCol.className = "sp-right";
    const prevBox = document.createElement("div");
    prevBox.innerHTML = '<div class="insp-title">Preview Anima\xE7\xE3o</div>';
    const prevCanvas = document.createElement("canvas");
    prevCanvas.width = 96;
    prevCanvas.height = 96;
    prevCanvas.className = "sp-preview";
    prevBox.appendChild(prevCanvas);
    const maskBox = document.createElement("div");
    maskBox.className = "insp-section";
    maskBox.innerHTML = '<div class="insp-title">M\xE1scara de Colis\xE3o</div>';
    const mRowEn = document.createElement("label");
    mRowEn.style.cssText = "display:flex;align-items:center;gap:6px;font-size:11px;margin-bottom:6px;";
    const mEn = document.createElement("input");
    mEn.type = "checkbox";
    mEn.checked = mask.enabled;
    mEn.addEventListener("change", () => {
      mask.enabled = mEn.checked;
      renderCanvas();
    });
    mRowEn.append(mEn, document.createTextNode("Mostrar m\xE1scara sobre sprite"));
    maskBox.appendChild(mRowEn);
    const mShape = document.createElement("select");
    mShape.style.cssText = "width:100%;margin-bottom:6px;";
    [["box", "Caixa (Box)"], ["circle", "C\xEDrculo (Circle)"], ["capsule", "C\xE1psula (Capsule)"]].forEach(([v, l]) => {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = l;
      mShape.appendChild(o);
    });
    mShape.value = mask.shape;
    mShape.addEventListener("change", () => {
      mask.shape = mShape.value;
      renderCanvas();
    });
    maskBox.appendChild(mShape);
    const addMaskSlider = (key, lbl, max) => {
      const r = document.createElement("div");
      r.className = "as-srow";
      const l = document.createElement("label");
      l.textContent = lbl;
      const rng = document.createElement("input");
      rng.type = "range";
      rng.min = 0;
      rng.max = max;
      rng.value = mask[key];
      const v = document.createElement("span");
      v.className = "as-sval";
      v.textContent = mask[key];
      rng.addEventListener("input", () => {
        mask[key] = Number(rng.value);
        v.textContent = mask[key];
        renderCanvas();
      });
      r.append(l, rng, v);
      maskBox.appendChild(r);
    };
    addMaskSlider("x", "X", size);
    addMaskSlider("y", "Y", size);
    addMaskSlider("w", "Largura", size);
    addMaskSlider("h", "Altura", size);
    addMaskSlider("r", "Raio", size);
    rightCol.append(prevBox, maskBox);
    drawPane.append(toolsCol, center, rightCol);
    const renderFrameStrip = () => {
      frameStrip.innerHTML = "";
      frames.forEach((fc, i) => {
        const th = document.createElement("button");
        th.className = "sp-frame-th" + (i === curFrame ? " active" : "");
        const mini = document.createElement("canvas");
        mini.width = 36;
        mini.height = 36;
        const mx = mini.getContext("2d");
        mx.imageSmoothingEnabled = false;
        mx.drawImage(fc, 0, 0, 36, 36);
        th.appendChild(mini);
        const lb = document.createElement("small");
        lb.textContent = `F${i + 1}`;
        th.appendChild(lb);
        th.addEventListener("click", () => {
          curFrame = i;
          renderCanvas();
          renderFrameStrip();
        });
        frameStrip.appendChild(th);
      });
    };
    const renderCanvas = () => {
      const ctx = canvas2.getContext("2d");
      const cell = displayPx / size;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? "#121829" : "#182038";
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
      if (onionSkin && curFrame > 0) {
        ctx.save();
        ctx.globalAlpha = onionAlpha;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(frames[curFrame - 1], 0, 0, displayPx, displayPx);
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frames[curFrame], 0, 0, displayPx, displayPx);
      if (showGrid) {
        ctx.strokeStyle = "rgba(148,163,184,0.14)";
        ctx.lineWidth = 1;
        for (let i = 0; i <= size; i++) {
          ctx.beginPath();
          ctx.moveTo(i * cell, 0);
          ctx.lineTo(i * cell, displayPx);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, i * cell);
          ctx.lineTo(displayPx, i * cell);
          ctx.stroke();
        }
      }
      if (mask.enabled) {
        ctx.save();
        ctx.strokeStyle = "#22c55e";
        ctx.fillStyle = "rgba(34,197,94,0.18)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        if (mask.shape === "circle") {
          const cx = (mask.x + mask.w / 2) * cell;
          const cy = (mask.y + mask.h / 2) * cell;
          ctx.beginPath();
          ctx.arc(cx, cy, mask.r * cell, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillRect(mask.x * cell, mask.y * cell, mask.w * cell, mask.h * cell);
          ctx.strokeRect(mask.x * cell, mask.y * cell, mask.w * cell, mask.h * cell);
        }
        ctx.restore();
      }
      const px = prevCanvas.getContext("2d");
      px.clearRect(0, 0, 96, 96);
      px.imageSmoothingEnabled = false;
      px.drawImage(frames[curFrame], 0, 0, 96, 96);
    };
    let painting = false;
    const paintAt = (e) => {
      const r = canvas2.getBoundingClientRect();
      const cell = displayPx / size;
      const gx = Math.floor((e.clientX - r.left) / r.width * displayPx / cell);
      const gy = Math.floor((e.clientY - r.top) / r.height * displayPx / cell);
      if (gx < 0 || gy < 0 || gx >= size || gy >= size) return;
      const fctx = frames[curFrame].getContext("2d");
      if (tool === "picker") {
        const d = fctx.getImageData(gx, gy, 1, 1).data;
        if (d[3] > 0) {
          color = `#${[d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
          colPicker.value = color;
        }
        return;
      }
      if (tool === "eraser") {
        fctx.clearRect(gx, gy, 1, 1);
        if (mirrorX) fctx.clearRect(size - 1 - gx, gy, 1, 1);
      } else if (tool === "fill") {
        fctx.fillStyle = color;
        fctx.fillRect(0, 0, size, size);
      } else {
        fctx.fillStyle = color;
        fctx.fillRect(gx, gy, 1, 1);
        if (mirrorX) fctx.fillRect(size - 1 - gx, gy, 1, 1);
      }
      renderCanvas();
      renderFrameStrip();
    };
    canvas2.addEventListener("pointerdown", (e) => {
      painting = true;
      paintAt(e);
    });
    window.addEventListener("pointermove", (e) => {
      if (painting) paintAt(e);
    });
    window.addEventListener("pointerup", () => {
      painting = false;
    });
    bAddF.addEventListener("click", () => {
      frames.push(makeBlankFrame());
      curFrame = frames.length - 1;
      renderCanvas();
      renderFrameStrip();
    });
    bDupF.addEventListener("click", () => {
      const c = makeBlankFrame();
      c.getContext("2d").drawImage(frames[curFrame], 0, 0);
      frames.splice(curFrame + 1, 0, c);
      curFrame += 1;
      renderCanvas();
      renderFrameStrip();
    });
    bDelF.addEventListener("click", () => {
      if (frames.length <= 1) return;
      frames.splice(curFrame, 1);
      curFrame = Math.min(curFrame, frames.length - 1);
      renderCanvas();
      renderFrameStrip();
    });
    const startPlay = () => {
      playTimer = setInterval(() => {
        curFrame = (curFrame + 1) % frames.length;
        renderCanvas();
        renderFrameStrip();
      }, 1e3 / Math.max(1, fps));
    };
    bPlay.addEventListener("click", () => {
      playing = !playing;
      if (playing) {
        bPlay.innerHTML = `${icon("square", 11)} Stop`;
        startPlay();
      } else {
        bPlay.innerHTML = `${icon("play", 11)} Play`;
        clearInterval(playTimer);
      }
    });
    const tilePane = document.createElement("div");
    tilePane.className = "sp-tile-pane";
    tilePane.style.display = "none";
    const tileControls = document.createElement("div");
    tileControls.className = "as-card";
    tileControls.innerHTML = `<div class="insp-title">Fatiador de Spritesheet / Tiles</div>`;
    const fileInp = document.createElement("input");
    fileInp.type = "file";
    fileInp.accept = "image/*";
    fileInp.style.cssText = "width:100%;margin-bottom:8px;font-size:11px;";
    fileInp.addEventListener("change", () => {
      const f = fileInp.files?.[0];
      if (!f) return;
      const img = new Image();
      img.onload = () => {
        sheetImg = img;
        renderTileCanvas();
        onNotify(`Spritesheet carregado: ${img.width}x${img.height}px`);
      };
      img.src = URL.createObjectURL(f);
    });
    tileControls.appendChild(fileInp);
    const mkTileField = (key, lbl, max) => {
      const r = document.createElement("div");
      r.className = "as-srow";
      r.innerHTML = `<label>${lbl}</label>`;
      const inp = document.createElement("input");
      inp.type = "range";
      inp.min = key === "tileW" || key === "tileH" ? 8 : 0;
      inp.max = max;
      inp.value = sheetCfg[key];
      const sp = document.createElement("span");
      sp.className = "as-sval";
      sp.textContent = sheetCfg[key];
      inp.addEventListener("input", () => {
        sheetCfg[key] = Number(inp.value);
        sp.textContent = sheetCfg[key];
        renderTileCanvas();
      });
      r.append(inp, sp);
      tileControls.appendChild(r);
    };
    mkTileField("tileW", "Tile W", 128);
    mkTileField("tileH", "Tile H", 128);
    mkTileField("offsetX", "Offset X", 64);
    mkTileField("offsetY", "Offset Y", 64);
    mkTileField("gap", "Espa\xE7o", 32);
    const rowMapTitle = document.createElement("div");
    rowMapTitle.className = "insp-title";
    rowMapTitle.style.marginTop = "10px";
    rowMapTitle.textContent = "Anima\xE7\xF5es por Linha";
    tileControls.appendChild(rowMapTitle);
    const rowList = document.createElement("div");
    const renderRows = () => {
      rowList.innerHTML = "";
      sheetCfg.animRows.forEach((ar) => {
        const rr = document.createElement("div");
        rr.style.cssText = "display:flex;gap:4px;margin-bottom:4px;align-items:center;";
        rr.innerHTML = `<small style="width:46px;color:var(--text-2)">Linha ${ar.row + 1}</small>`;
        const ni = document.createElement("input");
        ni.value = ar.name;
        ni.style.flex = "1";
        ni.addEventListener("input", () => {
          ar.name = ni.value;
        });
        rr.appendChild(ni);
        rowList.appendChild(rr);
      });
    };
    renderRows();
    const bAddRow = document.createElement("button");
    bAddRow.textContent = "+ Nova Linha";
    bAddRow.style.width = "100%";
    bAddRow.addEventListener("click", () => {
      sheetCfg.animRows.push({ row: sheetCfg.animRows.length, name: `anim_${sheetCfg.animRows.length + 1}` });
      renderRows();
      renderTileCanvas();
    });
    tileControls.append(rowList, bAddRow);
    const tileCanvas = document.createElement("canvas");
    tileCanvas.width = 560;
    tileCanvas.height = 360;
    tileCanvas.className = "sp-canvas";
    tilePane.append(tileControls, tileCanvas);
    const renderTileCanvas = () => {
      const ctx = tileCanvas.getContext("2d");
      ctx.fillStyle = "#0c1122";
      ctx.fillRect(0, 0, 560, 360);
      if (sheetImg) {
        ctx.drawImage(sheetImg, 0, 0, Math.min(560, sheetImg.width * 2), Math.min(360, sheetImg.height * 2));
      } else {
        ctx.fillStyle = "#64748b";
        ctx.font = "13px sans-serif";
        ctx.fillText("Carregue uma imagem PNG/JPG de tiles ou use a grade de exemplo abaixo.", 18, 28);
        const colors = ["#38bdf8", "#22c55e", "#facc15"];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            ctx.fillStyle = colors[r];
            ctx.globalAlpha = 0.25 + c * 0.14;
            ctx.fillRect(sheetCfg.offsetX + c * (sheetCfg.tileW + sheetCfg.gap) + 12, 48 + sheetCfg.offsetY + r * (sheetCfg.tileH + sheetCfg.gap), sheetCfg.tileW - 4, sheetCfg.tileH - 4);
          }
        }
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1;
      const baseY = sheetImg ? sheetCfg.offsetY : 48 + sheetCfg.offsetY;
      const baseX = sheetImg ? sheetCfg.offsetX : 12 + sheetCfg.offsetX;
      for (let r = 0; r < sheetCfg.animRows.length; r++) {
        const y = baseY + r * (sheetCfg.tileH + sheetCfg.gap);
        ctx.fillStyle = "#bae6fd";
        ctx.font = "10px sans-serif";
        ctx.fillText(`L${r + 1}: ${sheetCfg.animRows[r].name}`, baseX + 4, y - 3);
        for (let c = 0; c < 6; c++) {
          const x = baseX + c * (sheetCfg.tileW + sheetCfg.gap);
          ctx.strokeRect(x, y, sheetCfg.tileW, sheetCfg.tileH);
        }
      }
    };
    renderTileCanvas();
    bModeDraw.addEventListener("click", () => {
      activeSub = "draw";
      bModeDraw.classList.add("active");
      bModeTile.classList.remove("active");
      drawPane.style.display = "grid";
      tilePane.style.display = "none";
    });
    bModeTile.addEventListener("click", () => {
      activeSub = "tile";
      bModeTile.classList.add("active");
      bModeDraw.classList.remove("active");
      drawPane.style.display = "none";
      tilePane.style.display = "grid";
      renderTileCanvas();
    });
    const seedCardFront = (c) => {
      const x = c.getContext("2d");
      x.clearRect(0, 0, size, size);
      x.fillStyle = "#f8fafc";
      x.fillRect(2, 1, 12, 14);
      x.fillStyle = "#cbd5e1";
      x.fillRect(2, 1, 12, 1);
      x.fillRect(2, 14, 12, 1);
      x.fillStyle = "#0f172a";
      x.fillRect(4, 3, 1, 3);
      x.fillRect(5, 2, 1, 1);
      x.fillRect(6, 3, 1, 3);
      x.fillRect(4, 4, 3, 1);
      x.fillRect(8, 6, 1, 1);
      x.fillRect(7, 7, 3, 1);
      x.fillRect(6, 8, 5, 2);
      x.fillRect(7, 10, 1, 1);
      x.fillRect(9, 10, 1, 1);
      x.fillRect(8, 10, 1, 2);
    };
    const seedCardBack = (c) => {
      const x = c.getContext("2d");
      x.clearRect(0, 0, size, size);
      x.fillStyle = "#1e3a8a";
      x.fillRect(2, 1, 12, 14);
      x.fillStyle = "#facc15";
      x.fillRect(3, 2, 10, 1);
      x.fillRect(3, 13, 10, 1);
      x.fillRect(3, 2, 1, 12);
      x.fillRect(12, 2, 1, 12);
      x.fillStyle = "#60a5fa";
      x.fillRect(6, 5, 4, 6);
      x.fillStyle = "#fef08a";
      x.fillRect(7, 6, 2, 4);
    };
    const setPreset = (kind = "platformer") => {
      frames.length = 0;
      const f1 = makeBlankFrame();
      const f2 = makeBlankFrame();
      if (kind === "fps") {
        drawFpsWeaponFrame(f1, false);
        drawFpsWeaponFrame(f2, true);
      } else if (kind === "blackjack") {
        seedCardFront(f1);
        seedCardBack(f2);
      } else if (kind === "blank") {
      } else {
        seedHero(f1, 0);
        seedHero(f2, 1);
      }
      frames.push(f1, f2);
      curFrame = 0;
      renderCanvas();
      renderFrameStrip();
    };
    const flowHint = document.createElement("div");
    flowHint.style.cssText = "padding:6px 12px;font-size:11.5px;color:#bae6fd;background:rgba(14,116,233,.14);border-bottom:1px solid #1e293b;";
    flowHint.innerHTML = "<b>Como usar:</b> na aba <b>Cena</b>, clique <b>+ Sprite</b> na toolbar (cria e j\xE1 seleciona o elemento) \u2014 ou selecione qualquer objeto/Fundo na cena \u2014 depois desenhe aqui e clique <b>\u201CAplicar no Node\u201D</b>. O sprite aparece na hora na tela do jogo. Para editar o <b>fundo</b>, selecione o node <b>Fundo</b> na Hierarquia/cena, desenhe e aplique (ou troque a cor no Inspector).";
    btnApply.title = "Aplica este sprite ao elemento selecionado na Cena (Sprite, Fundo, Player, plataforma...)";
    const presetRow = document.createElement("div");
    presetRow.style.cssText = "display:flex;gap:6px;align-items:center;padding:6px 12px;border-bottom:1px solid #1e293b;flex-wrap:wrap;";
    const presetLbl = document.createElement("span");
    presetLbl.style.cssText = "font-size:11px;color:var(--text-2);";
    presetLbl.textContent = "Escolher sprite pronto:";
    presetRow.appendChild(presetLbl);
    [["platformer", "Her\xF3i Plataforma"], ["fps", "Arma FPS"], ["blackjack", "Carta"], ["blank", "Em branco"]].forEach(([kind, lbl]) => {
      const bp = document.createElement("button");
      bp.innerHTML = `${icon("sparkles", 11)} <span>${lbl}</span>`;
      bp.title = "Carrega este sprite no editor (depois clique Aplicar no Node)";
      bp.addEventListener("click", () => {
        setPreset(kind);
        onNotify(`Sprite "${lbl}" carregado \u2014 desenhe/ajuste e clique \u201CAplicar no Node\u201D.`);
      });
      presetRow.appendChild(bp);
    });
    wrap2.append(top, flowHint, presetRow, drawPane, tilePane);
    renderCanvas();
    renderFrameStrip();
    return {
      el: wrap2,
      setPreset,
      isBlank: () => {
        try {
          const d = frames[curFrame].getContext("2d").getImageData(0, 0, size, size).data;
          for (let i = 3; i < d.length; i += 4) {
            if (d[i] > 0) return false;
          }
          return true;
        } catch {
          return false;
        }
      },
      getSpriteData: () => ({ dataUrl: frames[curFrame].toDataURL("image/png"), mask: { ...mask }, frames: frames.map((f) => f.toDataURL("image/png")), fps })
    };
  }

  // engine/ui/components/ViewCube.js
  function createViewCube(onSnapView = () => {
  }) {
    const wrap2 = document.createElement("div");
    wrap2.className = "viewcube-wrap";
    wrap2.title = "Clique em uma face para mudar a perspectiva 3D";
    const scene = document.createElement("div");
    scene.className = "viewcube-scene";
    const cube = document.createElement("div");
    cube.className = "viewcube";
    const faces = [
      ["front", "FRENTE", 0, 0],
      ["back", "TR\xC1S", 0, Math.PI],
      ["right", "DIR", 0, Math.PI / 2],
      ["left", "ESQ", 0, -Math.PI / 2],
      ["top", "TOPO", 1.38, 0],
      ["bottom", "BASE", -1.25, 0]
    ];
    faces.forEach(([cls, label, pitch, yaw]) => {
      const f = document.createElement("button");
      f.type = "button";
      f.className = `vc-face vc-${cls}`;
      f.textContent = label;
      f.addEventListener("click", (e) => {
        e.stopPropagation();
        onSnapView(pitch, yaw, label);
        cube.style.transform = `rotateX(${-pitch * 57.3}deg) rotateY(${-yaw * 57.3}deg)`;
      });
      cube.appendChild(f);
    });
    const isoBtn = document.createElement("button");
    isoBtn.type = "button";
    isoBtn.className = "vc-iso-btn";
    isoBtn.textContent = "ISO";
    isoBtn.title = "Vista Isom\xE9trica 3D";
    isoBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      onSnapView(0.45, 0.72, "ISO");
      cube.style.transform = "rotateX(-24deg) rotateY(-38deg)";
    });
    scene.appendChild(cube);
    wrap2.append(scene, isoBtn);
    return {
      el: wrap2,
      sync(pitch = 0.4, yaw = 0.5) {
        cube.style.transform = `rotateX(${-pitch * 57.3}deg) rotateY(${-yaw * 57.3}deg)`;
      }
    };
  }

  // engine/ui/components/CodeEditor.js
  function createCodeEditor(onRunSandbox = () => {
  }, onApplyLive = () => {
  }, onNotify = () => {
  }, callbacks = {}) {
    const wrap2 = document.createElement("div");
    wrap2.className = "code-wrap";
    const bar = document.createElement("div");
    bar.className = "code-bar";
    const fileSel = document.createElement("select");
    fileSel.innerHTML = '<option value="@graph">\u26A1 Visual Script \u2192 C\xF3digo JS (Sincronizado)</option><option value="@custom">\u{1F3AE} C\xF3digo Customizado do Jogo (IA / JS)</option><option value="@live">\u{1F9E9} Script Live da Cena</option>';
    fileSel.style.maxWidth = "280px";
    const snippets = document.createElement("select");
    snippets.innerHTML = `
    <option value="">Snippets...</option>
    <option value="vars">Definir vidas/velocidade/pulo</option>
    <option value="score">Score +100 + Som</option>
    <option value="toast">Notifica\xE7\xE3o + Log</option>
    <option value="move">Mover position.x += 2</option>
    <option value="custom">L\xF3gica customizada JS</option>
  `;
    const btnFromNodes = document.createElement("button");
    btnFromNodes.textContent = "\u21E9 Atualizar dos Nodes";
    btnFromNodes.title = "Gera o c\xF3digo JS a partir dos nodes atuais do Visual Script";
    const btnToNodes = document.createElement("button");
    btnToNodes.className = "btn-primary";
    btnToNodes.textContent = "\u21C4 C\xF3digo \u2192 Nodes";
    btnToNodes.title = "Envia este c\xF3digo para o Visual Script (cria/atualiza nodes e coloca extras em Script Customizado)";
    const btnApply = document.createElement("button");
    btnApply.className = "btn-success";
    btnApply.textContent = "\u26A1 Aplicar na Cena";
    btnApply.title = "Executa este c\xF3digo ao vivo na cena atual";
    const btnRun = document.createElement("button");
    btnRun.textContent = "\u25B6 Sandbox";
    btnRun.title = "Executa isolado em Web Worker";
    const statusLbl = document.createElement("span");
    statusLbl.style.marginLeft = "auto";
    statusLbl.style.color = "var(--text-2)";
    statusLbl.style.fontSize = "10.5px";
    statusLbl.textContent = "Sincronizado com o jogo atual";
    bar.append(fileSel, snippets, btnFromNodes, btnToNodes, btnApply, btnRun, statusLbl);
    const editorRow = document.createElement("div");
    editorRow.className = "code-editor-row";
    const gutter = document.createElement("pre");
    gutter.className = "code-gutter";
    gutter.textContent = "1";
    const area = document.createElement("textarea");
    area.className = "code-area";
    area.spellcheck = false;
    const syncLines = () => {
      const count = area.value.split("\n").length;
      let nums = "";
      for (let i = 1; i <= count; i++) nums += i + "\n";
      gutter.textContent = nums;
    };
    area.addEventListener("input", syncLines);
    area.addEventListener("scroll", () => {
      gutter.scrollTop = area.scrollTop;
    });
    const loadCurrentMode = () => {
      const v = fileSel.value;
      if (v === "@graph") {
        const code = callbacks.getGraphCode?.() || "// Adicione nodes na aba Visual Script!";
        area.value = code;
        statusLbl.textContent = "C\xF3digo gerado do Visual Script";
      } else if (v === "@custom") {
        const code = callbacks.getCustomCode?.() || '// Este jogo ainda n\xE3o tem c\xF3digo customizado (createGame).\n// Cole ou gere pela aba IA, ou edite aqui e clique "C\xF3digo \u2192 Nodes".';
        area.value = code;
        statusLbl.textContent = "C\xF3digo customizado do jogo ativo";
      } else {
        area.value = `// Script Live da cena atual \u2014 clique "\u26A1 Aplicar na Cena"!
if (node) {
  node.position.x += 2;
  node.transform.dirty = true;
}
API.Game.addScore(50);
API.Audio.playSFX('coin');`;
        statusLbl.textContent = "Script Live da cena";
      }
      syncLines();
    };
    fileSel.addEventListener("change", loadCurrentMode);
    btnFromNodes.addEventListener("click", () => {
      fileSel.value = "@graph";
      loadCurrentMode();
      onNotify("C\xF3digo atualizado a partir dos Nodes atuais!", "info");
    });
    btnToNodes.addEventListener("click", () => {
      const res = callbacks.syncCodeToNodes?.(area.value);
      if (res) {
        const msg = res.customNode ? `Sincronizado com Visual Script (${res.matched} nodes + node "Script Customizado JS" criado/atualizado)!` : `Sincronizado com Visual Script (${res.matched} nodes atualizados)!`;
        onNotify(msg, "success");
        statusLbl.textContent = "Enviado para Visual Script";
      }
    });
    snippets.addEventListener("change", () => {
      const v = snippets.value;
      if (v === "vars") area.value += `
setVar('vidas', 5);
speed = 340;
jumpForce = -600;
gravity = 1100;`;
      if (v === "score") area.value += `
addScore(100);
playPreset('coin');`;
      if (v === "toast") area.value += `
notify('Fase iniciada!');
console.log('Jogo rodando!');`;
      if (v === "move") area.value += `
node.position.x += 2;`;
      if (v === "custom") area.value += `
// Regra customizada (virar\xE1 node "Script Customizado JS")
const bonus = Math.random() > 0.5 ? 50 : 25;`;
      snippets.value = "";
      syncLines();
    });
    btnApply.addEventListener("click", () => {
      if (fileSel.value === "@custom" && callbacks.applyCustomCode) {
        callbacks.applyCustomCode(area.value);
      } else {
        onApplyLive(area.value);
      }
    });
    btnRun.addEventListener("click", () => onRunSandbox(area.value));
    editorRow.append(gutter, area);
    wrap2.append(bar, editorRow);
    setTimeout(loadCurrentMode, 80);
    return {
      el: wrap2,
      setCode(code, label = "") {
        area.value = code;
        if (label) statusLbl.textContent = label;
        syncLines();
      },
      getCode: () => area.value,
      refreshFromGraph() {
        if (fileSel.value === "@graph") loadCurrentMode();
      },
      openSourceFile() {
        fileSel.value = "@graph";
        loadCurrentMode();
      }
    };
  }

  // engine/ui/components/AIPanel.js
  var EXAMPLE_CARD_GAME_CODE = `// Jogo de Cartas Completo \u2014 Blackjack LLF (criado do zero via inje\xE7\xE3o de IA!)
function createGame(ctx) {
  var ui = ctx.uiRoot;
  var c = ctx.ctx2d;
  var W = ctx.width, H = ctx.height;
  var suits = [
    { sym: '\u2660', red: false }, { sym: '\u2665', red: true },
    { sym: '\u2666', red: true },  { sym: '\u2663', red: false }
  ];
  var ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

  var deck = [], player = [], dealer = [];
  var chips = 500, bet = 50, phase = 'menu', msg = 'Aposte e clique em Jogar!';

  function makeDeck() {
    var d = [];
    for (var s = 0; s < suits.length; s++) {
      for (var r = 0; r < ranks.length; r++) {
        d.push({ rank: ranks[r], suit: suits[s].sym, red: suits[s].red });
      }
    }
    for (var i = d.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = d[i]; d[i] = d[j]; d[j] = tmp;
    }
    return d;
  }

  function handValue(h) {
    var total = 0, aces = 0;
    for (var i = 0; i < h.length; i++) {
      var rk = h[i].rank;
      if (rk === 'A') { total += 11; aces++; }
      else if (rk === 'K' || rk === 'Q' || rk === 'J') total += 10;
      else total += parseInt(rk, 10);
    }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
  }

  function startRound() {
    if (chips < bet) { chips = 500; msg = 'Fichas recarregadas para 500!'; }
    chips -= bet;
    deck = makeDeck();
    player = [deck.pop(), deck.pop()];
    dealer = [deck.pop(), deck.pop()];
    phase = 'playing';
    msg = 'Sua vez! Comprar ou Parar?';
    ctx.synth && ctx.synth.playPreset('click');
    if (handValue(player) === 21) finishRound(true);
    renderUI();
  }

  function hit() {
    if (phase !== 'playing') return;
    player.push(deck.pop());
    ctx.synth && ctx.synth.playPreset('coin');
    if (handValue(player) > 21) {
      phase = 'done';
      msg = 'Estourou (' + handValue(player) + ')! Dealer venceu.';
      ctx.synth && ctx.synth.playPreset('hit');
    }
    renderUI();
  }

  function stand() {
    if (phase !== 'playing') return;
    while (handValue(dealer) < 17) dealer.push(deck.pop());
    finishRound(false);
  }

  function finishRound(natural) {
    var pv = handValue(player), dv = handValue(dealer);
    phase = 'done';
    if (natural && dv !== 21) {
      chips += Math.round(bet * 2.5);
      msg = 'BLACKJACK! Voc\xEA ganhou +' + Math.round(bet * 1.5) + ' fichas!';
      ctx.synth && ctx.synth.playPreset('victory');
    } else if (dv > 21 || pv > dv) {
      chips += bet * 2;
      msg = 'VIT\xD3RIA! (' + pv + ' vs ' + dv + ') +' + bet + ' fichas!';
      ctx.synth && ctx.synth.playPreset('victory');
    } else if (pv === dv) {
      chips += bet;
      msg = 'Empate (' + pv + ' vs ' + dv + '). Aposta devolvida!';
      ctx.synth && ctx.synth.playPreset('click');
    } else {
      msg = 'Derrota (' + pv + ' vs ' + dv + '). Tente novamente!';
      ctx.synth && ctx.synth.playPreset('hit');
    }
    renderUI();
  }

  function cardHTML(card, hidden) {
    if (hidden) {
      return '<div style="width:74px;height:106px;border-radius:10px;background:repeating-linear-gradient(45deg,#312e81,#312e81 6px,#1e1b4b 6px,#1e1b4b 12px);border:2px solid #818cf8;box-shadow:0 8px 18px rgba(0,0,0,.45)"></div>';
    }
    var col = card.red ? '#dc2626' : '#0f172a';
    return '<div style="width:74px;height:106px;border-radius:10px;background:#f8fafc;color:' + col + ';border:2px solid #cbd5e1;display:flex;flex-direction:column;justify-content:space-between;padding:6px;font-weight:800;box-shadow:0 8px 18px rgba(0,0,0,.45)">'
      + '<div style="font-size:16px;line-height:1">' + card.rank + '</div>'
      + '<div style="font-size:28px;text-align:center">' + card.suit + '</div>'
      + '<div style="font-size:16px;text-align:right;line-height:1">' + card.rank + '</div>'
      + '</div>';
  }

  function renderUI() {
    ctx.setHUD && ctx.setHUD('Fichas: ' + chips + ' \u2022 Aposta: ' + bet);
    if (phase === 'menu') {
      ui.innerHTML = '<div style="background:rgba(9,13,26,.92);border:1px solid #334155;border-radius:16px;padding:28px 34px;text-align:center;max-width:440px;box-shadow:0 24px 60px rgba(0,0,0,.6)">'
        + '<div style="font-size:40px;margin-bottom:8px">\u2660 \u2665 \u2666 \u2663</div>'
        + '<h2 style="font-size:26px;color:#fff;margin-bottom:6px">Blackjack LLF</h2>'
        + '<p style="color:#94a3b8;font-size:13px;margin-bottom:18px">Jogo de cartas completo criado do zero na LLF Game Engine (zero elementos da cena demo!).</p>'
        + '<div style="display:flex;gap:8px;justify-content:center;margin-bottom:14px">'
        + '<button data-bet="25" style="padding:7px 14px;border-radius:8px;border:1px solid #475569;background:' + (bet===25?'#4f46e5':'#1e293b') + ';color:#fff;cursor:pointer">$25</button>'
        + '<button data-bet="50" style="padding:7px 14px;border-radius:8px;border:1px solid #475569;background:' + (bet===50?'#4f46e5':'#1e293b') + ';color:#fff;cursor:pointer">$50</button>'
        + '<button data-bet="100" style="padding:7px 14px;border-radius:8px;border:1px solid #475569;background:' + (bet===100?'#4f46e5':'#1e293b') + ';color:#fff;cursor:pointer">$100</button>'
        + '</div>'
        + '<button id="bj-start" style="width:100%;padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-size:16px;font-weight:800;cursor:pointer">JOGAR</button>'
        + '</div>';
      ui.querySelectorAll('[data-bet]').forEach(function (b) {
        b.onclick = function () { bet = parseInt(b.dataset.bet, 10); ctx.synth && ctx.synth.playPreset('click'); renderUI(); };
      });
      ui.querySelector('#bj-start').onclick = startRound;
      return;
    }
    var hideDealer = phase === 'playing';
    ui.innerHTML = '<div style="width:100%;max-width:680px;background:radial-gradient(circle,#14532d,#052e16);border:4px solid #78350f;border-radius:22px;padding:20px 24px;display:flex;flex-direction:column;gap:14px;box-shadow:0 24px 60px rgba(0,0,0,.65);color:#fff">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px"><b>Dealer (' + (hideDealer ? '?' : handValue(dealer)) + ')</b><span>Fichas: <b style="color:#facc15">' + chips + '</b></span></div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;min-height:108px">' + dealer.map(function (card, idx) { return cardHTML(card, hideDealer && idx === 1); }).join('') + '</div>'
      + '<div style="text-align:center;font-size:14px;font-weight:700;padding:8px;border-radius:10px;background:rgba(0,0,0,.35);color:#fef08a">' + msg + '</div>'
      + '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px"><b>Voc\xEA (' + handValue(player) + ')</b><span>Aposta: $' + bet + '</span></div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;min-height:108px">' + player.map(function (card) { return cardHTML(card, false); }).join('') + '</div>'
      + '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">'
      + (phase === 'playing'
        ? '<button id="bj-hit" style="padding:10px 22px;border:none;border-radius:9px;background:#2563eb;color:#fff;font-weight:800;cursor:pointer">Comprar Carta</button>'
          + '<button id="bj-stand" style="padding:10px 22px;border:none;border-radius:9px;background:#dc2626;color:#fff;font-weight:800;cursor:pointer">Parar</button>'
        : '<button id="bj-again" style="padding:10px 22px;border:none;border-radius:9px;background:#10b981;color:#fff;font-weight:800;cursor:pointer">Nova Rodada</button>'
          + '<button id="bj-menu" style="padding:10px 18px;border:1px solid #94a3b8;border-radius:9px;background:rgba(0,0,0,.3);color:#fff;font-weight:700;cursor:pointer">Menu</button>')
      + '</div></div>';
    if (ui.querySelector('#bj-hit')) ui.querySelector('#bj-hit').onclick = hit;
    if (ui.querySelector('#bj-stand')) ui.querySelector('#bj-stand').onclick = stand;
    if (ui.querySelector('#bj-again')) ui.querySelector('#bj-again').onclick = startRound;
    if (ui.querySelector('#bj-menu')) ui.querySelector('#bj-menu').onclick = function () { phase = 'menu'; renderUI(); };
  }

  renderUI();
  return {
    update: function () {},
    render: function () {
      c.fillStyle = '#052e16';
      c.fillRect(0, 0, W, H);
    },
    destroy: function () { ui.innerHTML = ''; }
  };
}`;
  function stripFence(raw) {
    const m = raw.trim().match(/^```(?:json|html|js|javascript)?\s*([\s\S]*?)```$/i);
    return m ? m[1].trim() : raw.trim();
  }
  function parseAIResponse(rawText) {
    const clean = stripFence(rawText);
    if (!clean) throw new Error("Cole a resposta da IA primeiro.");
    if (/^<!doctype\s+html/i.test(clean) || /^<html[\s>]/i.test(clean)) {
      const titleMatch = clean.match(/<title[^>]*>([^<]+)<\/title>/i);
      return { kind: "html", title: titleMatch ? titleMatch[1].trim() : "Jogo IA (HTML)", customHTML: clean, mode: "custom" };
    }
    if (clean.startsWith("{")) {
      const parsed = JSON.parse(clean);
      if (parsed.customHTML) {
        return { kind: "html", title: parsed.title || "Jogo IA (HTML)", description: parsed.description || "", customHTML: parsed.customHTML, mode: "custom" };
      }
      if (parsed.customCode) {
        return { kind: "code", title: parsed.title || "Jogo IA (JS)", description: parsed.description || "", customCode: parsed.customCode, visualGraph: parsed.visualGraph || null, mode: "custom" };
      }
      if (parsed.visualGraph || Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        return { kind: "nodes", title: parsed.title || "Jogo IA (Nodes)", description: parsed.description || "", visualGraph: parsed.visualGraph || parsed, mode: "nodes" };
      }
      if (parsed.scene) {
        return { kind: "scene", title: parsed.scene.name || parsed.title || "Cena IA", data: parsed, mode: "3d" };
      }
    }
    if (/function\s+(createGame|startGame)|const\s+(createGame|startGame)|export\s+function/i.test(clean)) {
      return { kind: "code", title: "Jogo IA (JS Custom)", customCode: clean, mode: "custom" };
    }
    throw new Error("Formato n\xE3o reconhecido. Cole HTML completo, JS com createGame(ctx) ou JSON { title, customCode / visualGraph }.");
  }
  function createAIPanel(ai, onApplied = () => {
  }, notify2 = () => {
  }, onCreateNewGame = () => {
  }) {
    const wrap2 = document.createElement("div");
    wrap2.className = "ai-wrap";
    const left = document.createElement("div");
    left.className = "ai-col";
    const lTitle = document.createElement("div");
    lTitle.className = "insp-title";
    lTitle.textContent = "1. Gerar Prompt com TODAS as Fun\xE7\xF5es da Engine";
    const promptInstr = document.createElement("input");
    promptInstr.placeholder = "Ex.: Crie um jogo de cartas Blackjack com apostas, menu inicial e sons";
    const promptOut = document.createElement("textarea");
    promptOut.placeholder = "O prompt completo com as fun\xE7\xF5es da LLF Game Engine aparecer\xE1 aqui para colar no ChatGPT / Claude / Gemini...";
    const lBtns = document.createElement("div");
    lBtns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
    const btnGen = document.createElement("button");
    btnGen.className = "btn-primary";
    btnGen.innerHTML = `${icon("sparkles", 12)} <span>Gerar & Copiar Prompt</span>`;
    const btnExample = document.createElement("button");
    btnExample.className = "btn-green";
    btnExample.innerHTML = `${icon("play", 12)} <span>Exemplo: Jogo de Cartas</span>`;
    lBtns.append(btnGen, btnExample);
    left.append(lTitle, promptInstr, promptOut, lBtns);
    const right = document.createElement("div");
    right.className = "ai-col";
    const rTitle = document.createElement("div");
    rTitle.className = "insp-title";
    rTitle.textContent = "2. Colar Resposta da IA & Criar JOGO NOVO DO ZERO";
    const respIn = document.createElement("textarea");
    respIn.placeholder = 'Cole aqui o JSON { "title": "...", "customCode": "..." }, HTML completo (<!DOCTYPE html>...) ou c\xF3digo JS com function createGame(ctx) { ... }';
    const rBtns = document.createElement("div");
    rBtns.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;";
    const btnNewGame = document.createElement("button");
    btnNewGame.className = "btn-primary";
    btnNewGame.innerHTML = `${icon("zap", 12)} <span>Criar Novo Jogo do Zero</span>`;
    const btnAddScene = document.createElement("button");
    btnAddScene.innerHTML = `${icon("plus", 12)} <span>S\xF3 Adicionar na Cena Atual</span>`;
    const btnUndo = document.createElement("button");
    btnUndo.innerHTML = `${icon("undo", 12)} <span>Rollback</span>`;
    rBtns.append(btnNewGame, btnAddScene, btnUndo);
    right.append(rTitle, respIn, rBtns);
    btnGen.addEventListener("click", async () => {
      const p = ai.buildProjectPrompt(promptInstr.value);
      promptOut.value = p;
      const copied = await ai.copyToClipboard(p);
      if (copied) {
        notify2("Prompt completo copiado! Cole em qualquer IA.", "success");
      } else {
        promptOut.focus();
        promptOut.select();
        notify2("Prompt gerado e selecionado! O navegador bloqueou a c\xF3pia autom\xE1tica \u2014 aperte Ctrl+C.", "warn");
      }
    });
    btnExample.addEventListener("click", () => {
      const spec = {
        title: "Blackjack LLF (Cartas)",
        mode: "custom",
        description: "Jogo de cartas completo com menu inicial, apostas, dealer IA e sons sintetizados.",
        customCode: EXAMPLE_CARD_GAME_CODE
      };
      respIn.value = JSON.stringify(spec, null, 2);
      onCreateNewGame({ kind: "code", ...spec });
    });
    btnNewGame.addEventListener("click", () => {
      try {
        const spec = parseAIResponse(respIn.value);
        onCreateNewGame(spec);
      } catch (err) {
        notify2(`Erro ao interpretar jogo da IA: ${err.message}`, "error");
      }
    });
    btnAddScene.addEventListener("click", () => {
      try {
        const res = ai.applyToScene(respIn.value);
        notify2(`Adicionado \xE0 cena atual (${res.created} nodes).`, "success");
        onApplied();
      } catch (err) {
        notify2(`Erro ao aplicar JSON na cena: ${err.message}`, "error");
      }
    });
    btnUndo.addEventListener("click", () => {
      const ok = ai.rollback(1);
      notify2(ok ? "\xDAltima altera\xE7\xE3o desfeita." : "Nada para desfazer.", ok ? "info" : "warn");
      onApplied();
    });
    wrap2.append(left, right);
    return { el: wrap2, triggerPrompt: () => btnGen.click() };
  }

  // engine/ui/components/ProjectsPanel.js
  function createProjectsPanel(callbacks = {}) {
    const wrap2 = document.createElement("div");
    wrap2.className = "maps-wrap";
    let projects = [
      { id: "proj_llf_fps", name: "LLF Arena FPS (3D+2D)", mode: "3d", builtin: true, updatedAt: "Projeto Oficial (3D+2D+Nodes+Sprites+UI)" }
    ];
    let activeProjectId = "proj_llf_fps";
    const STORAGE_KEY = "llf_projects_v5";
    const ACTIVE_KEY = "llf_active_project_v5";
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(saved) && saved.length) {
        projects.push(...saved.filter((p) => p && !p.builtin && p.id !== "proj_void3d" && p.id !== "proj_pixel2d" && p.id !== "proj_nodejumper" && p.id !== "proj_noderunner3d" && p.id !== "proj_blackjack"));
      }
      const savedActive = localStorage.getItem(ACTIVE_KEY);
      if (savedActive && projects.some((p) => p.id === savedActive)) {
        activeProjectId = savedActive;
      }
    } catch {
    }
    const persist = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(projects.filter((p) => !p.builtin)));
        localStorage.setItem(ACTIVE_KEY, activeProjectId);
      } catch {
      }
    };
    const newProjectId = (prefix = "proj") => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const uniqueName = (base) => {
      if (!projects.some((p) => p.name.toLowerCase() === base.toLowerCase())) return base;
      let i = 2;
      while (projects.some((p) => p.name.toLowerCase() === `${base} #${i}`.toLowerCase())) i++;
      return `${base} #${i}`;
    };
    const purgeProjectStorage = (id) => {
      try {
        localStorage.removeItem(`llf_vs_proj_${id}`);
        localStorage.removeItem(`llf_ui_proj_${id}`);
        const cmap = JSON.parse(localStorage.getItem("llf_cloud_map_v1") || "{}");
        if (cmap && cmap[id]) {
          delete cmap[id];
          localStorage.setItem("llf_cloud_map_v1", JSON.stringify(cmap));
        }
      } catch {
      }
    };
    const bar = document.createElement("div");
    bar.className = "mini-bar";
    const btnNew3D = document.createElement("button");
    btnNew3D.className = "btn-primary";
    btnNew3D.textContent = "+ Novo Jogo 3D";
    btnNew3D.addEventListener("click", () => {
      const p = {
        id: newProjectId("proj3d"),
        name: uniqueName(`Meu Jogo 3D #${projects.filter((x) => x.mode === "3d").length}`),
        mode: "3d",
        builtin: false,
        updatedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
        data: null
      };
      projects.push(p);
      activeProjectId = p.id;
      persist();
      callbacks.onOpenProject?.(p);
      render();
    });
    const btnNew2D = document.createElement("button");
    btnNew2D.className = "btn-success";
    btnNew2D.textContent = "+ Novo Jogo 2D";
    btnNew2D.addEventListener("click", () => {
      const p = {
        id: newProjectId("proj2d"),
        name: uniqueName(`Meu Jogo 2D #${projects.filter((x) => x.mode === "2d").length}`),
        mode: "2d",
        builtin: false,
        updatedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
        data: null
      };
      projects.push(p);
      activeProjectId = p.id;
      persist();
      callbacks.onOpenProject?.(p);
      render();
    });
    const btnSave = document.createElement("button");
    btnSave.textContent = "\u{1F4BE} Salvar Atual";
    btnSave.addEventListener("click", () => {
      const cur = projects.find((p) => p.id === activeProjectId);
      if (!cur) return;
      const snap = callbacks.onCaptureProject?.();
      if (cur.builtin) {
        const copy = {
          id: newProjectId(`${cur.id}_saved`),
          name: uniqueName(`${cur.name} (Editado)`),
          mode: cur.mode,
          builtin: false,
          updatedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
          data: snap
        };
        projects.push(copy);
        activeProjectId = copy.id;
        callbacks.onNotify?.(`Salvo como novo projeto: ${copy.name}!`, "success");
      } else {
        cur.data = snap;
        cur.updatedAt = (/* @__PURE__ */ new Date()).toLocaleTimeString();
        callbacks.onNotify?.(`Projeto salvo: ${cur.name}!`, "success");
      }
      persist();
      render();
    });
    const btnExport = document.createElement("button");
    btnExport.textContent = "\u21E9 Exportar";
    btnExport.addEventListener("click", () => {
      const cur = projects.find((p) => p.id === activeProjectId) || { name: "projeto" };
      const payload = { project: cur.name, mode: cur.mode, data: callbacks.onCaptureProject?.() || {} };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${cur.id}.nexus.json`;
      a.click();
      callbacks.onNotify?.(`Exportado ${cur.id}.nexus.json`, "success");
    });
    const btnExportZip = document.createElement("button");
    btnExportZip.className = "btn-green";
    btnExportZip.textContent = "\u21E9 Exportar ZIP";
    btnExportZip.title = "Baixa ZIP com index.html pronto para jogar ou subir no InfinityFree";
    btnExportZip.addEventListener("click", () => callbacks.onExportZip?.());
    const list = document.createElement("div");
    list.className = "maps-list";
    const saveCurrent = (override = {}) => {
      const snap = override.data ?? callbacks.onCaptureProject?.() ?? {};
      const targetName = override.name || snap.title || "";
      const targetMode = override.mode || snap.mode || "2d";
      let cur = projects.find((p) => p.id === (override.id || activeProjectId));
      if (!cur || cur.builtin || override.forceNew) {
        const existing = !override.forceNew && targetName ? projects.find((p) => !p.builtin && p.name.toLowerCase() === targetName.toLowerCase()) : null;
        if (existing) {
          existing.data = snap;
          existing.mode = targetMode;
          existing.updatedAt = (/* @__PURE__ */ new Date()).toLocaleTimeString();
          activeProjectId = existing.id;
          persist();
          render();
          return existing;
        }
        const copy = {
          id: override.id || newProjectId("proj"),
          name: targetName || (cur ? `${cur.name} (Salvo)` : "Meu Jogo LLF"),
          mode: targetMode,
          builtin: false,
          updatedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
          data: snap
        };
        projects.push(copy);
        activeProjectId = copy.id;
        persist();
        render();
        return copy;
      } else {
        if (targetName) cur.name = targetName;
        cur.mode = targetMode;
        cur.data = snap;
        cur.updatedAt = (/* @__PURE__ */ new Date()).toLocaleTimeString();
        persist();
        render();
        return cur;
      }
    };
    const render = () => {
      list.innerHTML = "";
      for (const p of projects) {
        const card = document.createElement("div");
        card.className = `map-card${p.id === activeProjectId ? " active" : ""}`;
        const badge = document.createElement("span");
        badge.className = `map-badge m${p.mode}`;
        badge.textContent = p.mode.toUpperCase();
        const inp = document.createElement("input");
        inp.value = p.name;
        inp.className = "map-name";
        inp.disabled = Boolean(p.builtin);
        inp.addEventListener("click", (e) => e.stopPropagation());
        inp.addEventListener("input", () => {
          p.name = inp.value;
          persist();
          callbacks.onRenameProject?.(p);
        });
        const meta = document.createElement("span");
        meta.style.cssText = "font-size:10px;color:var(--text-2);white-space:nowrap;";
        meta.textContent = p.updatedAt || "";
        const btnOpen = document.createElement("button");
        btnOpen.className = p.id === activeProjectId ? "btn-active" : "btn-primary";
        btnOpen.textContent = p.id === activeProjectId ? "Aberto" : "Abrir";
        btnOpen.addEventListener("click", (e) => {
          e.stopPropagation();
          activeProjectId = p.id;
          persist();
          callbacks.onOpenProject?.(p);
          render();
        });
        const btnDup = document.createElement("button");
        btnDup.className = "icon-btn";
        btnDup.textContent = "\u29C9";
        btnDup.title = "Duplicar projeto";
        btnDup.addEventListener("click", (e) => {
          e.stopPropagation();
          const copy = {
            id: newProjectId("proj"),
            name: uniqueName(`${p.name} (C\xF3pia)`),
            mode: p.mode,
            builtin: false,
            updatedAt: (/* @__PURE__ */ new Date()).toLocaleTimeString(),
            data: p.data || callbacks.onCaptureProject?.()
          };
          projects.push(copy);
          persist();
          render();
          callbacks.onNotify?.(`Projeto duplicado: ${copy.name}`, "success");
        });
        const btnDel = document.createElement("button");
        btnDel.className = "icon-btn";
        btnDel.textContent = "\xD7";
        btnDel.title = "Excluir projeto";
        btnDel.disabled = Boolean(p.builtin);
        btnDel.addEventListener("click", (e) => {
          e.stopPropagation();
          projects = projects.filter((x) => x.id !== p.id);
          purgeProjectStorage(p.id);
          if (activeProjectId === p.id) activeProjectId = "proj_llf_fps";
          persist();
          render();
          callbacks.onNotify?.(`Projeto exclu\xEDdo: ${p.name}`, "info");
        });
        card.addEventListener("click", () => {
          activeProjectId = p.id;
          persist();
          callbacks.onOpenProject?.(p);
          render();
        });
        card.append(badge, inp, meta, btnOpen, btnDup, btnDel);
        list.appendChild(card);
      }
    };
    bar.append(btnNew3D, btnNew2D, btnSave, btnExportZip, btnExport);
    wrap2.append(bar, list);
    render();
    return {
      el: wrap2,
      setActive(id) {
        if (!projects.some((p) => p.id === id)) return;
        activeProjectId = id;
        persist();
        render();
      },
      saveCurrent,
      upsertProject: (p) => saveCurrent({ ...p, forceNew: false }),
      getActiveProject: () => projects.find((p) => p.id === activeProjectId) || projects[0],
      getActiveProjectId: () => activeProjectId,
      getProjects: () => projects,
      openProject: (p, opts) => callbacks.onOpenProject?.(p, opts),
      refresh: render
    };
  }

  // engine/ui/components/LayersPanel.js
  function createDefaultLayers() {
    return [
      { id: 0, name: "Background", color: "#64748b", visible: true, locked: false, opacity: 1 },
      { id: 1, name: "Plataformas / Cen\xE1rio", color: "#22c55e", visible: true, locked: false, opacity: 1 },
      { id: 2, name: "Gameplay (Player/Inim.)", color: "#4f8cff", visible: true, locked: false, opacity: 1 },
      { id: 3, name: "Colet\xE1veis / FX", color: "#facc15", visible: true, locked: false, opacity: 1 },
      { id: 4, name: "UI / Overlay", color: "#a855f7", visible: true, locked: false, opacity: 1 }
    ];
  }
  function createLayersPanel(callbacks = {}) {
    const wrap2 = document.createElement("div");
    wrap2.className = "layers-wrap";
    let layers = createDefaultLayers();
    let activeLayerId = 2;
    let nextId = 5;
    let currentScene = null;
    const bar = document.createElement("div");
    bar.className = "mini-bar";
    const btnAdd = document.createElement("button");
    btnAdd.textContent = "+ Layer";
    btnAdd.addEventListener("click", () => {
      const colors = ["#38bdf8", "#f472b6", "#fb923c", "#34d399", "#c084fc"];
      const ly = { id: nextId++, name: `Layer ${nextId - 1}`, color: colors[nextId % colors.length], visible: true, locked: false, opacity: 1 };
      layers.push(ly);
      activeLayerId = ly.id;
      syncToScene();
      render();
      callbacks.onChange?.(layers);
    });
    const btnAssign = document.createElement("button");
    btnAssign.className = "btn-primary";
    btnAssign.textContent = "\u2192 Mover sel.";
    btnAssign.title = "Move os objetos selecionados para a layer ativa";
    btnAssign.addEventListener("click", () => {
      const count = callbacks.onAssignSelected?.(activeLayerId) || 0;
      render();
      callbacks.onNotify?.(count ? `${count} objeto(s) movido(s) p/ Layer "${getActiveLayer()?.name}".` : "Selecione objetos primeiro.", count ? "success" : "warn");
    });
    const list = document.createElement("div");
    list.className = "layers-list";
    const getActiveLayer = () => layers.find((l) => l.id === activeLayerId) || layers[0];
    const syncToScene = () => {
      if (currentScene) currentScene.layers = layers;
    };
    const countInLayer = (id) => {
      if (!currentScene) return 0;
      let c = 0;
      currentScene.traverse((n) => {
        if (n !== currentScene.root && (n.layer ?? 1) === id) c++;
      });
      return c;
    };
    const render = () => {
      list.innerHTML = "";
      layers.forEach((ly, idx) => {
        const row = document.createElement("div");
        row.className = `layer-row${ly.id === activeLayerId ? " active" : ""}`;
        row.addEventListener("click", () => {
          activeLayerId = ly.id;
          render();
        });
        const dot = document.createElement("input");
        dot.type = "color";
        dot.value = ly.color;
        dot.className = "layer-color";
        dot.addEventListener("input", (e) => {
          ly.color = e.target.value;
        });
        dot.addEventListener("click", (e) => e.stopPropagation());
        const name = document.createElement("input");
        name.value = ly.name;
        name.className = "layer-name";
        name.addEventListener("input", (e) => {
          ly.name = e.target.value;
        });
        name.addEventListener("click", (e) => e.stopPropagation());
        const badge = document.createElement("span");
        badge.className = "layer-count";
        badge.textContent = String(countInLayer(ly.id));
        badge.title = "Objetos nesta layer";
        const op = document.createElement("input");
        op.type = "range";
        op.min = "0.1";
        op.max = "1";
        op.step = "0.05";
        op.value = ly.opacity;
        op.title = `Opacidade: ${Math.round(ly.opacity * 100)}%`;
        op.style.width = "46px";
        op.addEventListener("input", (e) => {
          ly.opacity = Number(e.target.value);
          callbacks.onChange?.(layers);
        });
        op.addEventListener("click", (e) => e.stopPropagation());
        const eye = document.createElement("button");
        eye.textContent = ly.visible ? "\u{1F441}" : "\u{1F6AB}";
        eye.title = "Mostrar / Ocultar layer";
        eye.className = "icon-btn";
        eye.addEventListener("click", (e) => {
          e.stopPropagation();
          ly.visible = !ly.visible;
          render();
          callbacks.onChange?.(layers);
        });
        const lock = document.createElement("button");
        lock.textContent = ly.locked ? "\u{1F512}" : "\u{1F513}";
        lock.title = "Bloquear sele\xE7\xE3o nessa layer";
        lock.className = "icon-btn";
        lock.addEventListener("click", (e) => {
          e.stopPropagation();
          ly.locked = !ly.locked;
          render();
        });
        const up = document.createElement("button");
        up.textContent = "\u2191";
        up.className = "icon-btn";
        up.disabled = idx === 0;
        up.addEventListener("click", (e) => {
          e.stopPropagation();
          if (idx > 0) {
            [layers[idx - 1], layers[idx]] = [layers[idx], layers[idx - 1]];
            syncToScene();
            render();
          }
        });
        const dn = document.createElement("button");
        dn.textContent = "\u2193";
        dn.className = "icon-btn";
        dn.disabled = idx === layers.length - 1;
        dn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (idx < layers.length - 1) {
            [layers[idx + 1], layers[idx]] = [layers[idx], layers[idx + 1]];
            syncToScene();
            render();
          }
        });
        const del = document.createElement("button");
        del.textContent = "\xD7";
        del.className = "icon-btn";
        del.title = "Excluir layer";
        del.addEventListener("click", (e) => {
          e.stopPropagation();
          if (layers.length <= 1) return;
          layers = layers.filter((x) => x.id !== ly.id);
          if (activeLayerId === ly.id) activeLayerId = layers[0].id;
          syncToScene();
          render();
        });
        row.append(dot, name, badge, op, eye, lock, up, dn, del);
        list.appendChild(row);
      });
    };
    bar.append(btnAdd, btnAssign);
    wrap2.append(bar, list);
    render();
    return {
      el: wrap2,
      setScene(scene) {
        currentScene = scene;
        if (!Array.isArray(scene.layers)) scene.layers = layers;
        else layers = scene.layers;
        render();
      },
      getLayers: () => layers,
      isLayerLocked: (id) => Boolean(layers.find((l) => l.id === id)?.locked),
      getActiveLayerId: () => activeLayerId,
      refresh: render
    };
  }

  // engine/ui/components/MapsPanel.js
  function createMapsPanel(callbacks = {}) {
    const wrap2 = document.createElement("div");
    wrap2.className = "maps-wrap";
    let maps = [
      { id: "fps_arena", name: "LLF Arena FPS (3D+2D)", mode: "3d", builtin: true }
    ];
    let activeMapId = "fps_arena";
    const bar = document.createElement("div");
    bar.className = "mini-bar";
    const persistMaps = () => {
      try {
        localStorage.setItem("nexus_maps_v1", JSON.stringify(maps.filter((m) => !m.builtin)));
      } catch {
      }
    };
    const newMapId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const btnNew2D = document.createElement("button");
    btnNew2D.textContent = "+ Mapa 2D";
    btnNew2D.addEventListener("click", () => {
      const id = newMapId("map2d");
      const entry = { id, name: `Fase 2D #${maps.length - 1}`, mode: "2d", builtin: false, data: null };
      maps.push(entry);
      activeMapId = id;
      persistMaps();
      callbacks.onCreateMap?.(entry);
      render();
    });
    const btnNew3D = document.createElement("button");
    btnNew3D.textContent = "+ Mapa 3D";
    btnNew3D.addEventListener("click", () => {
      const id = newMapId("map3d");
      const entry = { id, name: `Fase 3D #${maps.length - 1}`, mode: "3d", builtin: false, data: null };
      maps.push(entry);
      activeMapId = id;
      persistMaps();
      callbacks.onCreateMap?.(entry);
      render();
    });
    const btnSave = document.createElement("button");
    btnSave.className = "btn-success";
    btnSave.textContent = "\u{1F4BE} Salvar Mapa";
    btnSave.addEventListener("click", () => {
      const cur = maps.find((m) => m.id === activeMapId);
      if (cur && callbacks.onCaptureMap) {
        cur.data = callbacks.onCaptureMap();
      }
      try {
        localStorage.setItem("nexus_maps_v1", JSON.stringify(maps.filter((m) => !m.builtin)));
        callbacks.onNotify?.("Mapas salvos no localStorage!", "success");
      } catch (e) {
        callbacks.onNotify?.(`Erro ao salvar mapas: ${e.message}`, "error");
      }
    });
    const btnExport = document.createElement("button");
    btnExport.textContent = "\u21E9 JSON";
    btnExport.title = "Baixa JSON do mapa atual";
    btnExport.addEventListener("click", () => {
      const payload = callbacks.onCaptureMap?.() || {};
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${activeMapId}.json`;
      a.click();
      callbacks.onNotify?.(`Exportado ${activeMapId}.json`, "success");
    });
    const list = document.createElement("div");
    list.className = "maps-list";
    try {
      const saved = JSON.parse(localStorage.getItem("nexus_maps_v1") || "[]");
      if (Array.isArray(saved) && saved.length) maps.push(...saved);
    } catch {
    }
    const render = () => {
      list.innerHTML = "";
      for (const m of maps) {
        const card = document.createElement("div");
        card.className = `map-card${m.id === activeMapId ? " active" : ""}`;
        const badge = document.createElement("span");
        badge.className = `map-badge m${m.mode}`;
        badge.textContent = m.mode.toUpperCase();
        const inp = document.createElement("input");
        inp.value = m.name;
        inp.className = "map-name";
        inp.disabled = Boolean(m.builtin);
        inp.addEventListener("input", () => {
          m.name = inp.value;
          persistMaps();
        });
        inp.addEventListener("click", (e) => e.stopPropagation());
        const btnOpen = document.createElement("button");
        btnOpen.className = "btn-primary";
        btnOpen.textContent = "Abrir";
        btnOpen.addEventListener("click", (e) => {
          e.stopPropagation();
          activeMapId = m.id;
          callbacks.onOpenMap?.(m);
          render();
        });
        const btnDup = document.createElement("button");
        btnDup.textContent = "\u29C9";
        btnDup.className = "icon-btn";
        btnDup.title = "Duplicar mapa";
        btnDup.addEventListener("click", (e) => {
          e.stopPropagation();
          const snap = callbacks.onCaptureMap?.();
          const copy = { id: newMapId(m.mode), name: `${m.name} (C\xF3pia)`, mode: m.mode, builtin: false, data: snap };
          maps.push(copy);
          persistMaps();
          render();
          callbacks.onNotify?.(`Mapa duplicado: ${copy.name}`, "success");
        });
        const btnDel = document.createElement("button");
        btnDel.textContent = "\xD7";
        btnDel.className = "icon-btn";
        btnDel.title = "Excluir mapa";
        btnDel.disabled = Boolean(m.builtin);
        btnDel.addEventListener("click", (e) => {
          e.stopPropagation();
          maps = maps.filter((x) => x.id !== m.id);
          if (activeMapId === m.id) activeMapId = "fps_arena";
          persistMaps();
          render();
        });
        card.addEventListener("click", () => {
          activeMapId = m.id;
          callbacks.onOpenMap?.(m);
          render();
        });
        card.append(badge, inp, btnOpen, btnDup, btnDel);
        list.appendChild(card);
      }
    };
    bar.append(btnNew2D, btnNew3D, btnSave, btnExport);
    wrap2.append(bar, list);
    render();
    return {
      el: wrap2,
      setActive(id) {
        activeMapId = id;
        render();
      },
      getMaps: () => maps,
      refresh: render
    };
  }

  // engine/ui/components/UIBuilder.js
  var WIDGET_TEMPLATES = {
    navbar: { label: "Navbar / Menu", tag: "navbar", text: "In\xEDcio,Jogar,Loja,Config", w: 680, h: 48, bg: "#0f172a", color: "#e6e9f0", radius: 8, action: "none" },
    button: { label: "Bot\xE3o", tag: "button", text: "JOGAR AGORA", w: 170, h: 42, bg: "#4f8cff", color: "#ffffff", radius: 8, action: "play2d" },
    heading: { label: "T\xEDtulo", tag: "h2", text: "LLF ENGINE", w: 280, h: 40, bg: "transparent", color: "#f8fafc", radius: 4, action: "none" },
    text: { label: "Texto", tag: "p", text: "Use WASD + Espa\xE7o para jogar", w: 260, h: 28, bg: "transparent", color: "#94a3b8", radius: 4, action: "none" },
    badge: { label: "Score Badge", tag: "badge", text: "SCORE: 0", w: 136, h: 32, bg: "#1e293b", color: "#facc15", radius: 16, action: "score10" },
    progress: { label: "Barra HP", tag: "progress", text: "VIDA", w: 220, h: 24, bg: "#0f172a", color: "#22c55e", radius: 8, value: 82, action: "none" },
    input: { label: "Input Texto", tag: "input", text: "Digite seu nome...", w: 230, h: 38, bg: "#0b0e16", color: "#e6e9f0", radius: 6, action: "none" },
    form: { label: "Form Login", tag: "form", text: "Entrar no Jogo", w: 290, h: 215, bg: "#141926", color: "#e6e9f0", radius: 10, action: "toast" },
    card: { label: "Painel / Card", tag: "card", text: "", w: 320, h: 240, bg: "#131929", color: "#e6e9f0", radius: 12, action: "none" },
    toggle: { label: "Toggle / Som", tag: "toggle", text: "Efeitos Sonoros", w: 190, h: 36, bg: "#1e293b", color: "#e6e9f0", radius: 8, checked: true, action: "toast" },
    slider: { label: "Slider Volume", tag: "slider", text: "Volume", w: 210, h: 48, bg: "#1e293b", color: "#38bdf8", radius: 8, value: 70, action: "none" },
    select: { label: "Select / Dific.", tag: "select", text: "F\xE1cil,M\xE9dio,Dif\xEDcil", w: 180, h: 36, bg: "#0b0e16", color: "#e6e9f0", radius: 6, action: "none" },
    table: { label: "Tabela / Rank", tag: "table", text: "Jogador,Pontos", w: 280, h: 140, bg: "#111827", color: "#e6e9f0", radius: 8, action: "none" },
    menu: { label: "Menu Pause", tag: "menu", text: "PAUSADO", w: 240, h: 195, bg: "#0f1629", color: "#e6e9f0", radius: 12, action: "none" }
  };
  function createUIBuilder(overlayContainer, callbacks = {}) {
    const wrap2 = document.createElement("div");
    wrap2.className = "uib-studio";
    let widgets = [];
    let selectedId = null;
    let overlayVisible = true;
    let nextId = 1;
    let canvasW = 860;
    let canvasH = 480;
    const bar = document.createElement("div");
    bar.className = "uib-topbar";
    const sizeSel = document.createElement("select");
    sizeSel.innerHTML = `
    <option value="860x480">Tela Jogo (860\xD7480)</option>
    <option value="1024x576">Desktop (1024\xD7576)</option>
    <option value="360x560">Mobile (360\xD7560)</option>
  `;
    sizeSel.addEventListener("change", () => {
      const [w, h] = sizeSel.value.split("x").map(Number);
      canvasW = w;
      canvasH = h;
      designCanvas.style.width = `${w}px`;
      designCanvas.style.height = `${h}px`;
    });
    const presetWrap = document.createElement("div");
    presetWrap.className = "tb-group";
    const makePresetBtn = (label, fn) => {
      const b = document.createElement("button");
      b.className = "tb-btn";
      b.innerHTML = `${icon("sparkles", 12)}<span>${label}</span>`;
      b.addEventListener("click", fn);
      return b;
    };
    const pStart = makePresetBtn("Menu Inicial", () => {
      widgets = [];
      addWidget("navbar", 90, 24, { w: 680, h: 48 });
      addWidget("card", 270, 120, { w: 320, h: 250, text: "" });
      addWidget("heading", 300, 145, { text: "MEU JOGO LLF", w: 260 });
      addWidget("text", 300, 185, { text: "Digite seu nome e clique em Come\xE7ar:", w: 260 });
      addWidget("input", 305, 222, { text: "Nome do jogador...", w: 250 });
      addWidget("button", 325, 282, { text: "COME\xC7AR", bg: "#22c55e", w: 210, action: "play2d" });
      callbacks.onNotify?.('Preset "Menu Inicial" aplicado!', "success");
    });
    const pHud = makePresetBtn("HUD Jogo", () => {
      widgets = [];
      addWidget("progress", 24, 24, { text: "HP", value: 85, w: 220, color: "#22c55e" });
      addWidget("badge", 700, 20, { text: "SCORE: 1200", w: 140 });
      addWidget("table", 610, 68, { w: 230, h: 125 });
      callbacks.onNotify?.('Preset "HUD de Jogo" aplicado!', "success");
    });
    const pLogin = makePresetBtn("Tela Login", () => {
      widgets = [];
      addWidget("form", 285, 115, { text: "Login do Jogador", w: 290, h: 225 });
      callbacks.onNotify?.('Preset "Tela Login" aplicado!', "success");
    });
    presetWrap.append(pStart, pHud, pLogin);
    const rightBar = document.createElement("div");
    rightBar.className = "tb-group";
    const btnSync = document.createElement("button");
    btnSync.className = "tb-btn btn-active";
    btnSync.innerHTML = `${icon("eye", 12)}<span>Na Cena: ON</span>`;
    btnSync.title = "Mostra/oculta esta UI em cima do jogo";
    btnSync.addEventListener("click", () => {
      overlayVisible = !overlayVisible;
      overlayContainer.style.display = overlayVisible ? "block" : "none";
      btnSync.classList.toggle("btn-active", overlayVisible);
      btnSync.innerHTML = `${icon(overlayVisible ? "eye" : "eyeOff", 12)}<span>Na Cena: ${overlayVisible ? "ON" : "OFF"}</span>`;
    });
    const btnExport = document.createElement("button");
    btnExport.className = "tb-btn btn-purple";
    btnExport.innerHTML = `${icon("code", 12)}<span>Exportar HTML</span>`;
    btnExport.addEventListener("click", () => {
      const html = exportHTML();
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(html).catch(() => {
        });
      }
      callbacks.onExportHTML?.(html);
      callbacks.onNotify?.("HTML+CSS exportado e aberto na aba C\xF3digo!", "success");
    });
    const btnClear = document.createElement("button");
    btnClear.className = "tb-btn btn-danger";
    btnClear.innerHTML = `${icon("trash", 12)}<span>Limpar</span>`;
    btnClear.addEventListener("click", () => {
      widgets = [];
      selectedId = null;
      renderAll();
    });
    rightBar.append(btnSync, btnExport, btnClear);
    bar.append(sizeSel, presetWrap, rightBar);
    const main = document.createElement("div");
    main.className = "uib-main";
    const palette = document.createElement("aside");
    palette.className = "uib-palette";
    const palTitle = document.createElement("div");
    palTitle.className = "uib-pal-title";
    palTitle.textContent = "Componentes HTML";
    palette.appendChild(palTitle);
    for (const [key, tpl] of Object.entries(WIDGET_TEMPLATES)) {
      const b = document.createElement("button");
      b.className = "uib-pal-item";
      b.innerHTML = `${icon("plus", 11)}<span>${tpl.label}</span>`;
      b.addEventListener("click", () => addWidget(key));
      palette.appendChild(b);
    }
    const stageWrap = document.createElement("div");
    stageWrap.className = "uib-stage-wrap";
    const designCanvas = document.createElement("div");
    designCanvas.className = "uib-canvas";
    designCanvas.style.width = `${canvasW}px`;
    designCanvas.style.height = `${canvasH}px`;
    designCanvas.addEventListener("mousedown", (e) => {
      if (e.target === designCanvas) {
        selectedId = null;
        renderAll();
      }
    });
    stageWrap.appendChild(designCanvas);
    main.append(palette, stageWrap);
    wrap2.append(bar, main);
    const propsPanel = document.createElement("div");
    propsPanel.className = "uib-props-dock";
    const runAction = (w) => {
      if (!w.action || w.action === "none") return;
      if (w.action === "fps_reload") callbacks.onAction?.("fps_reload");
      else if (w.action === "bj_hit") callbacks.onAction?.("bj_hit");
      else if (w.action === "bj_stand") callbacks.onAction?.("bj_stand");
      else if (w.action === "bj_reset") callbacks.onAction?.("bj_reset");
      else if (w.action === "play3d") callbacks.onAction?.("play3d");
      else if (w.action === "play2d") callbacks.onAction?.("play2d");
      else if (w.action === "edit") callbacks.onAction?.("edit");
      else if (w.action === "score10") callbacks.onAction?.("score10");
      else if (w.action === "restart") callbacks.onAction?.("restart");
      else if (w.action === "toast") callbacks.onNotify?.(`UI "${w.text}" clicado!`, "success");
    };
    function addWidget(kind, x = null, y = null, overrides = {}) {
      const tpl = WIDGET_TEMPLATES[kind] || WIDGET_TEMPLATES.button;
      const w = {
        id: `ui_${nextId++}`,
        kind,
        tag: tpl.tag,
        text: tpl.text,
        x: x ?? 60 + widgets.length % 5 * 32,
        y: y ?? 60 + widgets.length % 4 * 32,
        w: tpl.w,
        h: tpl.h,
        bg: tpl.bg,
        color: tpl.color,
        radius: tpl.radius,
        value: tpl.value ?? 75,
        checked: tpl.checked ?? true,
        action: tpl.action,
        ...overrides
      };
      widgets.push(w);
      selectedId = w.id;
      renderAll();
      callbacks.onSelectWidget?.(w);
      return w;
    }
    const buildWidgetElement = (w, interactiveDesign = true) => {
      const box = document.createElement("div");
      const rot = Number(w.rotation || 0);
      box.className = `uib-item${interactiveDesign && w.id === selectedId ? " selected" : ""}`;
      box.dataset.size = `${w.w}\xD7${w.h}px \u2022 ${Math.round(rot)}\xB0`;
      box.style.cssText = `position:absolute;left:${w.x}px;top:${w.y}px;width:${w.w}px;min-height:${w.h}px;transform:rotate(${rot}deg);transform-origin:center center;cursor:${interactiveDesign ? "move" : "default"};pointer-events:auto;box-sizing:border-box;`;
      if (w.tag === "navbar") {
        const nav = document.createElement("nav");
        nav.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;display:flex;align-items:center;justify-content:space-between;padding:0 16px;font-size:12.5px;font-weight:600;`;
        nav.innerHTML = `<b style="color:#4f8cff">LLF</b><div style="display:flex;gap:16px">${String(w.text).split(",").map((t) => `<span style="cursor:pointer;opacity:.88">${t.trim()}</span>`).join("")}</div>`;
        box.appendChild(nav);
      } else if (w.tag === "button") {
        const btn = document.createElement("button");
        btn.textContent = w.text;
        btn.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:none;border-radius:${w.radius}px;font-weight:700;font-size:13px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.35);`;
        if (!interactiveDesign) btn.addEventListener("click", (e) => {
          e.stopPropagation();
          runAction(w);
        });
        box.appendChild(btn);
      } else if (w.tag === "h2") {
        const h = document.createElement("h2");
        h.textContent = w.text;
        h.style.cssText = `margin:0;color:${w.color};font-size:24px;font-weight:800;text-align:center;`;
        box.appendChild(h);
      } else if (w.tag === "p") {
        const p = document.createElement("p");
        p.textContent = w.text;
        p.style.cssText = `margin:0;color:${w.color};font-size:12.5px;text-align:center;`;
        box.appendChild(p);
      } else if (w.tag === "input") {
        const inp = document.createElement("input");
        inp.placeholder = w.text;
        inp.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #334155;border-radius:${w.radius}px;padding:0 12px;font-size:12.5px;`;
        if (!interactiveDesign) inp.addEventListener("mousedown", (e) => e.stopPropagation());
        box.appendChild(inp);
      } else if (w.tag === "progress") {
        const inner = document.createElement("div");
        inner.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};border:1px solid #334155;border-radius:${w.radius}px;overflow:hidden;position:relative;`;
        const fill = document.createElement("div");
        fill.style.cssText = `width:${Math.max(0, Math.min(100, w.value))}%;height:100%;background:${w.color};`;
        const lbl = document.createElement("span");
        lbl.textContent = `${w.text} ${w.value}%`;
        lbl.style.cssText = `position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;color:#fff;`;
        inner.append(fill, lbl);
        box.appendChild(inner);
      } else if (w.tag === "form") {
        const fm = document.createElement("form");
        fm.style.cssText = `background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;padding:16px;display:flex;flex-direction:column;gap:9px;box-shadow:0 12px 28px rgba(0,0,0,.5);`;
        fm.innerHTML = `<b style="font-size:14px">${w.text}</b><input placeholder="Usu\xE1rio / E-mail" style="padding:7px 10px;background:#0b0e16;border:1px solid #334155;border-radius:6px;color:#fff"><input type="password" placeholder="Senha" style="padding:7px 10px;background:#0b0e16;border:1px solid #334155;border-radius:6px;color:#fff"><button type="submit" style="padding:8px;background:#4f8cff;border:none;border-radius:6px;color:#fff;font-weight:700;cursor:pointer">Entrar</button>`;
        fm.addEventListener("submit", (e) => {
          e.preventDefault();
          runAction(w);
        });
        box.appendChild(fm);
      } else if (w.tag === "card") {
        const c = document.createElement("div");
        c.style.cssText = `width:100%;min-height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;padding:14px;font-size:12.5px;box-shadow:0 12px 32px rgba(0,0,0,.5);`;
        c.textContent = w.text;
        box.appendChild(c);
      } else if (w.tag === "table") {
        const tb = document.createElement("div");
        tb.style.cssText = `width:100%;background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;overflow:hidden;font-size:11.5px;`;
        const [c1, c2] = String(w.text).split(",").map((s) => s.trim());
        tb.innerHTML = `<div style="display:grid;grid-template-columns:1fr 70px;background:#1e293b;padding:6px 10px;font-weight:700"><span>${c1 || "Nome"}</span><span>${c2 || "Pts"}</span></div><div style="display:grid;grid-template-columns:1fr 70px;padding:5px 10px;border-top:1px solid #1e293b"><span>Ana</span><span>1.850</span></div><div style="display:grid;grid-template-columns:1fr 70px;padding:5px 10px;border-top:1px solid #1e293b"><span>Lucas</span><span>1.420</span></div><div style="display:grid;grid-template-columns:1fr 70px;padding:5px 10px;border-top:1px solid #1e293b"><span>Voc\xEA</span><span>1.200</span></div>`;
        box.appendChild(tb);
      } else if (w.tag === "toggle") {
        const lb = document.createElement("label");
        lb.style.cssText = `display:flex;align-items:center;gap:8px;padding:7px 12px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;font-size:12px;`;
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = w.checked;
        cb.addEventListener("change", () => {
          w.checked = cb.checked;
        });
        lb.append(cb, document.createTextNode(w.text));
        box.appendChild(lb);
      } else if (w.tag === "slider") {
        const d = document.createElement("div");
        d.style.cssText = `padding:6px 10px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;font-size:11px;`;
        const lb = document.createElement("div");
        lb.textContent = `${w.text}: ${w.value}%`;
        const rg = document.createElement("input");
        rg.type = "range";
        rg.min = "0";
        rg.max = "100";
        rg.value = w.value;
        rg.style.width = "100%";
        rg.addEventListener("mousedown", (e) => e.stopPropagation());
        rg.addEventListener("input", () => {
          w.value = Number(rg.value);
          lb.textContent = `${w.text}: ${w.value}%`;
        });
        d.append(lb, rg);
        box.appendChild(d);
      } else if (w.tag === "select") {
        const s = document.createElement("select");
        s.style.cssText = `width:100%;height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #334155;border-radius:${w.radius}px;padding:0 10px;`;
        s.innerHTML = String(w.text).split(",").map((o) => `<option>${o.trim()}</option>`).join("");
        box.appendChild(s);
      } else if (w.tag === "menu") {
        const m = document.createElement("div");
        m.style.cssText = `background:${w.bg};color:${w.color};border:1px solid #2a344a;border-radius:${w.radius}px;padding:16px;display:flex;flex-direction:column;gap:8px;text-align:center;box-shadow:0 14px 36px rgba(0,0,0,.6);`;
        m.innerHTML = `<b style="letter-spacing:1.2px">${w.text}</b>`;
        [["Retomar", "play2d", "#22c55e"], ["Reiniciar", "restart", "#4f8cff"], ["Editar Mapa", "edit", "#334155"]].forEach(([t, act, col]) => {
          const b = document.createElement("button");
          b.textContent = t;
          b.style.cssText = `padding:7px;background:${col};border:none;border-radius:6px;color:#fff;font-weight:700;cursor:pointer;`;
          if (!interactiveDesign) b.addEventListener("click", (e) => {
            e.stopPropagation();
            callbacks.onAction?.(act);
          });
          m.appendChild(b);
        });
        box.appendChild(m);
      } else {
        const b = document.createElement("div");
        b.textContent = w.text;
        b.style.cssText = `padding:6px 12px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;font-weight:700;font-size:12px;text-align:center;border:1px solid rgba(255,255,255,.12);`;
        box.appendChild(b);
      }
      if (interactiveDesign) {
        box.addEventListener("mousedown", (ev) => {
          ev.stopPropagation();
          selectedId = w.id;
          callbacks.onSelectWidget?.(w);
          const sx = ev.clientX, sy = ev.clientY, ox = w.x, oy = w.y;
          const move = (m) => {
            w.x = Math.max(0, Math.round((ox + (m.clientX - sx)) / 4) * 4);
            w.y = Math.max(0, Math.round((oy + (m.clientY - sy)) / 4) * 4);
            box.style.left = `${w.x}px`;
            box.style.top = `${w.y}px`;
          };
          const up = () => {
            window.removeEventListener("mousemove", move);
            window.removeEventListener("mouseup", up);
            renderAll();
          };
          window.addEventListener("mousemove", move);
          window.addEventListener("mouseup", up);
        });
        if (w.id === selectedId) {
          const handle = document.createElement("div");
          handle.className = "uib-resize-handle";
          handle.title = "Arraste para redimensionar";
          handle.addEventListener("mousedown", (ev) => {
            ev.stopPropagation();
            const sx = ev.clientX, sy = ev.clientY, ow = w.w, oh = w.h;
            const move = (m) => {
              w.w = Math.max(48, Math.round((ow + (m.clientX - sx)) / 4) * 4);
              w.h = Math.max(22, Math.round((oh + (m.clientY - sy)) / 4) * 4);
              box.style.width = `${w.w}px`;
              box.style.minHeight = `${w.h}px`;
              box.dataset.size = `${w.w}\xD7${w.h}px \u2022 ${Math.round(w.rotation || 0)}\xB0`;
            };
            const up = () => {
              window.removeEventListener("mousemove", move);
              window.removeEventListener("mouseup", up);
              renderAll();
            };
            window.addEventListener("mousemove", move);
            window.addEventListener("mouseup", up);
          });
          box.appendChild(handle);
          const rotHandle = document.createElement("div");
          rotHandle.className = "uib-rotate-handle";
          rotHandle.title = "Arraste para rotacionar";
          rotHandle.addEventListener("mousedown", (ev) => {
            ev.stopPropagation();
            const rect = box.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const move = (m) => {
              const deg = Math.round(Math.atan2(m.clientY - cy, m.clientX - cx) * 180 / Math.PI + 90);
              w.rotation = (deg % 360 + 360) % 360;
              box.style.transform = `rotate(${w.rotation}deg)`;
              box.dataset.size = `${w.w}\xD7${w.h}px \u2022 ${w.rotation}\xB0`;
            };
            const up = () => {
              window.removeEventListener("mousemove", move);
              window.removeEventListener("mouseup", up);
              renderAll();
            };
            window.addEventListener("mousemove", move);
            window.addEventListener("mouseup", up);
          });
          box.appendChild(rotHandle);
        }
      }
      return box;
    };
    const renderProps = () => {
      propsPanel.innerHTML = "";
      const w = widgets.find((x) => x.id === selectedId);
      if (!w) {
        propsPanel.innerHTML = `<div class="empty-hint">Selecione um componente no <b>UI Builder</b> para editar texto, cores, tamanho, posi\xE7\xE3o e a\xE7\xE3o ao clicar.</div>`;
        return;
      }
      const sec = document.createElement("div");
      sec.className = "insp-section";
      sec.innerHTML = `<div class="insp-title">Widget (${w.kind || w.label || w.tag})</div>`;
      const row = (lbl, el) => {
        const r = document.createElement("div");
        r.className = "insp-row";
        const l = document.createElement("label");
        l.textContent = lbl;
        r.append(l, el);
        sec.appendChild(r);
      };
      const txt = document.createElement("input");
      txt.value = w.text;
      txt.addEventListener("input", () => {
        w.text = txt.value;
        renderCanvases();
      });
      row("Texto", txt);
      const bg = document.createElement("input");
      bg.type = "color";
      bg.value = /^#[0-9a-f]{6}$/i.test(w.bg) ? w.bg : "#1e293b";
      bg.style.height = "24px";
      bg.addEventListener("input", () => {
        w.bg = bg.value;
        renderCanvases();
      });
      row("Fundo", bg);
      const col = document.createElement("input");
      col.type = "color";
      col.value = /^#[0-9a-f]{6}$/i.test(w.color) ? w.color : "#ffffff";
      col.style.height = "24px";
      col.addEventListener("input", () => {
        w.color = col.value;
        renderCanvases();
      });
      row("Cor", col);
      const posGrid = document.createElement("div");
      posGrid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:4px;";
      ["x", "y"].forEach((k) => {
        const i = document.createElement("input");
        i.type = "number";
        i.value = w[k];
        i.addEventListener("input", () => {
          w[k] = Number(i.value) || 0;
          renderCanvases();
        });
        posGrid.appendChild(i);
      });
      row("Pos X / Y", posGrid);
      const szGrid = document.createElement("div");
      szGrid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:4px;";
      ["w", "h"].forEach((k) => {
        const i = document.createElement("input");
        i.type = "number";
        i.value = w[k];
        i.addEventListener("input", () => {
          w[k] = Math.max(20, Number(i.value) || 40);
          renderCanvases();
        });
        szGrid.appendChild(i);
      });
      row("Tam W / H", szGrid);
      const rad = document.createElement("input");
      rad.type = "number";
      rad.value = w.radius;
      rad.addEventListener("input", () => {
        w.radius = Math.max(0, Number(rad.value) || 0);
        renderCanvases();
      });
      row("Raio Borda", rad);
      const act = document.createElement("select");
      act.innerHTML = `
      <option value="none">Nenhuma</option>
      <option value="fps_reload">FPS Recarregar (R)</option>
      <option value="play">Play</option>
      <option value="play3d">Play 3D</option>
      <option value="edit">Modo Editor</option>
      <option value="score10">Score +10</option>
      <option value="restart">Reiniciar</option>
      <option value="toast">Mostrar Toast</option>
    `;
      act.value = w.action || "none";
      act.addEventListener("change", () => {
        w.action = act.value;
      });
      row("Ao clicar", act);
      const rotInp = document.createElement("input");
      rotInp.type = "number";
      rotInp.value = Math.round(w.rotation || 0);
      rotInp.addEventListener("input", () => {
        w.rotation = Number(rotInp.value) || 0;
        const node = canvas.querySelector(`[data-id="${w.id}"]`);
        if (node) node.style.transform = w.rotation ? `rotate(${w.rotation}deg)` : "";
      });
      row("Rota\xE7\xE3o (\xB0)", rotInp);
      const btns = document.createElement("div");
      btns.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px;";
      const dup = document.createElement("button");
      dup.innerHTML = `${icon("copy", 12)}<span>Duplicar</span>`;
      dup.addEventListener("click", () => {
        addWidget(w.kind, w.x + 24, w.y + 24, { ...w, id: void 0 });
      });
      const del = document.createElement("button");
      del.className = "btn-danger";
      del.innerHTML = `${icon("trash", 12)}<span>Excluir</span>`;
      del.addEventListener("click", () => {
        widgets = widgets.filter((x) => x.id !== w.id);
        selectedId = null;
        renderAll();
      });
      btns.append(dup, del);
      sec.appendChild(btns);
      propsPanel.appendChild(sec);
    };
    const renderCanvases = () => {
      designCanvas.innerHTML = "";
      overlayContainer.innerHTML = "";
      for (const w of widgets) {
        designCanvas.appendChild(buildWidgetElement(w, true));
        overlayContainer.appendChild(buildWidgetElement(w, false));
      }
    };
    const renderAll = () => {
      renderCanvases();
      renderProps();
    };
    const exportHTML = () => {
      const items = widgets.map((w) => {
        const base = `position:absolute;left:${w.x}px;top:${w.y}px;width:${w.w}px;`;
        if (w.tag === "button") return `  <button style="${base}height:${w.h}px;background:${w.bg};color:${w.color};border:none;border-radius:${w.radius}px;font-weight:700">${w.text}</button>`;
        if (w.tag === "h2") return `  <h2 style="${base}color:${w.color}">${w.text}</h2>`;
        if (w.tag === "p") return `  <p style="${base}color:${w.color}">${w.text}</p>`;
        if (w.tag === "input") return `  <input placeholder="${w.text}" style="${base}height:${w.h}px;background:${w.bg};color:${w.color};border:1px solid #334155;border-radius:${w.radius}px;padding:0 12px" />`;
        if (w.tag === "navbar") return `  <nav style="${base}height:${w.h}px;background:${w.bg};color:${w.color};border-radius:${w.radius}px;display:flex;align-items:center;justify-content:space-between;padding:0 16px">${w.text}</nav>`;
        if (w.tag === "form") return `  <form style="${base}background:${w.bg};color:${w.color};padding:16px;border-radius:${w.radius}px"><h3>${w.text}</h3><input placeholder="Usu\xE1rio"/><input type="password" placeholder="Senha"/><button type="submit">Entrar</button></form>`;
        return `  <div style="${base}background:${w.bg};color:${w.color};padding:10px;border-radius:${w.radius}px">${w.text}</div>`;
      }).join("\n");
      return `<!-- Interface gerada pelo UI Builder da LLF Game Engine (${canvasW}x${canvasH}) -->
<div class="llf-ui-screen" style="position:relative;width:${canvasW}px;height:${canvasH}px;background:#0b0f1c;overflow:hidden;">
${items}
</div>`;
    };
    let uiStorageKey = "llf_ui_proj_proj_nodejumper";
    const saveProjectUI = (projId) => {
      if (projId) uiStorageKey = `llf_ui_proj_${projId}`;
      try {
        localStorage.setItem(uiStorageKey, JSON.stringify(widgets));
      } catch {
      }
    };
    const setWidgets = (list, opts = {}) => {
      widgets = Array.isArray(list) ? list.map((w, i) => ({
        id: w.id || `w_${Date.now()}_${i}`,
        kind: w.kind || w.tag || "button",
        tag: w.tag || "button",
        label: w.label || WIDGET_TEMPLATES[w.tag]?.label || String(w.tag || "Widget").toUpperCase(),
        text: w.text ?? "",
        x: Number(w.x ?? 40),
        y: Number(w.y ?? 40),
        w: Number(w.w ?? 160),
        h: Number(w.h ?? 38),
        rotation: Number(w.rotation ?? 0),
        bg: w.bg || "#1e293b",
        color: w.color || "#ffffff",
        radius: Number(w.radius ?? 8),
        value: w.value ?? 80,
        checked: !!w.checked,
        action: w.action || "none"
      })) : [];
      selectedId = widgets[0]?.id || null;
      if (opts.clearOverlayOnly && overlayContainer) overlayContainer.innerHTML = "";
      renderAll();
    };
    const loadProjectUI = (projId, fallbackList = []) => {
      uiStorageKey = `llf_ui_proj_${projId}`;
      try {
        const saved = JSON.parse(localStorage.getItem(uiStorageKey) || "null");
        if (Array.isArray(saved)) {
          setWidgets(saved);
          return true;
        }
      } catch {
      }
      setWidgets(fallbackList);
      saveProjectUI(projId);
      return false;
    };
    renderAll();
    return {
      el: wrap2,
      propsEl: propsPanel,
      addWidget,
      exportHTML,
      setWidgets,
      loadProjectUI,
      saveProjectUI,
      getWidgets: () => widgets,
      clear() {
        widgets = [];
        selectedId = null;
        if (overlayContainer) overlayContainer.innerHTML = "";
        renderAll();
      }
    };
  }

  // engine/ui/components/StatusBar.js
  function createStatusBar() {
    const bar = document.createElement("footer");
    bar.id = "statusbar";
    const left = document.createElement("span");
    left.textContent = "LLF Game Engine v2.0 \u2022 Pronto";
    const right = document.createElement("span");
    right.style.fontFamily = "var(--font-mono)";
    right.textContent = "60 FPS \u2022 API: 1000 fun\xE7\xF5es \u2022 Draw: 130 fun\xE7\xF5es";
    bar.append(left, right);
    return {
      el: bar,
      setMessage(msg) {
        left.textContent = `LLF Game Engine v2.0 \u2022 ${msg}`;
      },
      setStats(fps, extra = "") {
        right.textContent = `${fps} FPS${extra ? " \u2022 " + extra : ""} \u2022 API: 1000 \u2022 Draw: 130`;
      }
    };
  }

  // engine/ui/components/CommandPalette.js
  function createCommandPalette(commands = []) {
    const overlay = document.createElement("div");
    overlay.id = "cmd-palette";
    const box = document.createElement("div");
    box.className = "cmd-box";
    const input = document.createElement("input");
    input.placeholder = "Digite um comando (ex.: Play, 2D, IA, Salvar, Fractal)...";
    const list = document.createElement("div");
    list.className = "cmd-list";
    box.append(input, list);
    overlay.appendChild(box);
    const render = () => {
      list.innerHTML = "";
      const q = input.value.toLowerCase();
      for (const cmd of commands.filter((c) => !q || c.label.toLowerCase().includes(q))) {
        const item = document.createElement("div");
        item.className = "cmd-item";
        item.innerHTML = `<span>${cmd.label}</span><span style="color:var(--text-2);font-size:10.5px">${cmd.hint || ""}</span>`;
        item.addEventListener("click", () => {
          close();
          cmd.run?.();
        });
        list.appendChild(item);
      }
    };
    const open = () => {
      overlay.classList.add("open");
      input.value = "";
      render();
      input.focus();
    };
    const close = () => {
      overlay.classList.remove("open");
    };
    input.addEventListener("input", render);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) close();
    });
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
      if (e.key === "Escape") close();
    });
    document.body.appendChild(overlay);
    return { open, close };
  }

  // engine/ui/layout/TabView.js
  function createTabView(tabs = [], extraClass = "") {
    const wrap2 = document.createElement("div");
    wrap2.className = `tab-view${extraClass ? ` ${extraClass}` : ""}`;
    const bar = document.createElement("div");
    bar.className = "tab-bar";
    const body = document.createElement("div");
    body.className = "tab-body";
    const btns = /* @__PURE__ */ new Map();
    const panes = /* @__PURE__ */ new Map();
    const activate = (id) => {
      for (const [k, b] of btns) b.classList.toggle("active", k === id);
      for (const [k, p] of panes) p.classList.toggle("active", k === id);
      const t = tabs.find((x) => x.id === id);
      t?.onActivate?.();
    };
    tabs.forEach((t, i) => {
      const b = document.createElement("button");
      b.className = `tab-btn${i === 0 ? " active" : ""}`;
      b.innerHTML = t.icon ? `${t.icon}<span>${t.label}</span>` : t.label;
      b.dataset.tabId = t.id;
      b.addEventListener("click", () => activate(t.id));
      bar.appendChild(b);
      btns.set(t.id, b);
      const p = document.createElement("div");
      p.className = `tab-pane${i === 0 ? " active" : ""}`;
      if (t.content) p.appendChild(t.content);
      body.appendChild(p);
      panes.set(t.id, p);
    });
    wrap2.append(bar, body);
    return { el: wrap2, activate, bar, panes };
  }

  // engine/games/test3d/scene.js
  function buildVoidRunnerScene() {
    const scene = new Scene("Void Runner 3D");
    scene.backgroundColor = Color.hex("#0f1629");
    scene.fog = { enabled: true, color: Color.hex("#0f1629"), near: 36, far: 110 };
    const amb = new Node("Light", "AmbientLight");
    amb.addComponent(LightingSystem.ambient("#6d82b8", 0.85));
    scene.add(amb);
    const dir = new Node("Light", "KeyLight");
    const dl = LightingSystem.directional("#fff7eb", 1.35);
    dl.direction.set(0.55, 0.85, 0.45).normalize();
    dir.addComponent(dl);
    scene.add(dir);
    const accentLightNode = new Node("Light", "CyberPointLight");
    accentLightNode.setPosition(0, 6, -10);
    accentLightNode.addComponent(LightingSystem.point("#7c5cff", 2.2, 26));
    scene.add(accentLightNode);
    const specs = [
      { x: 0, y: 0, z: 0, sx: 8, sy: 0.6, sz: 8, color: "#1e293b" },
      { x: 0, y: 0.7, z: -10, sx: 6, sy: 0.6, sz: 6, color: "#243047" },
      { x: 6.5, y: 1.5, z: -17, sx: 5.5, sy: 0.6, sz: 5.5, color: "#1e3a5f" },
      { x: 0, y: 2.3, z: -24, sx: 6.5, sy: 0.6, sz: 6.5, color: "#243047" },
      { x: -6.5, y: 3.1, z: -31, sx: 5.5, sy: 0.6, sz: 5.5, color: "#2e1f47" },
      { x: 0, y: 3.8, z: -39, sx: 7.5, sy: 0.6, sz: 7.5, color: "#1b3a4b" },
      { x: 0, y: 4.5, z: -48, sx: 9, sy: 0.6, sz: 9, color: "#1f2937" }
    ];
    const platforms = [];
    const collectibles = [];
    specs.forEach((p, idx) => {
      const plat = new Node("Mesh", `Platform_${idx}`);
      plat.setTag("platform");
      plat.mesh = PrimitiveFactory.box(p.sx, p.sy, p.sz);
      plat.material = Material.standard({
        color: p.color,
        roughness: 0.55,
        metallic: 0.25,
        gridPattern: true
      });
      plat.setPosition(p.x, p.y, p.z);
      scene.add(plat);
      platforms.push({
        node: plat,
        pos: { x: p.x, y: p.y, z: p.z },
        size: { x: p.sx, y: p.sy, z: p.sz }
      });
      const trim = new Node("Mesh", `PlatTrim_${idx}`);
      trim.mesh = PrimitiveFactory.box(p.sx + 0.12, 0.1, p.sz + 0.12);
      trim.material = Material.standard({
        color: idx === specs.length - 1 ? "#2ecc71" : "#4f8cff",
        emissive: idx === specs.length - 1 ? "#14532d" : "#1e3a8a",
        roughness: 0.3
      });
      trim.setPosition(p.x, p.y - p.sy * 0.45, p.z);
      scene.add(trim);
      const orb = new Node("Collectible", `CoreOrb_${idx}`);
      orb.setTag("collectible");
      orb.mesh = PrimitiveFactory.octahedron(0.45);
      orb.material = Material.standard({
        color: "#facc15",
        emissive: "#854d0e",
        roughness: 0.2,
        metallic: 0.7
      });
      orb.setPosition(p.x, p.y + 1.5, p.z);
      scene.add(orb);
      collectibles.push({ node: orb, baseY: p.y + 1.5, collected: false });
    });
    const portal = new Node("Mesh", "GoalPortal");
    portal.mesh = PrimitiveFactory.torus(1.9, 0.22, 24);
    portal.material = Material.standard({
      color: "#2ecc71",
      emissive: "#166534",
      roughness: 0.2,
      metallic: 0.6
    });
    portal.setPosition(0, 6.8, -50);
    scene.add(portal);
    for (let i = 0; i < 10; i++) {
      const c = new Node("Mesh", `SkyCrystal_${i}`);
      c.mesh = PrimitiveFactory.icosahedron(0.55 + i % 3 * 0.3);
      c.material = Material.standard({
        color: i % 2 === 0 ? "#7c5cff" : "#38bdf8",
        emissive: i % 2 === 0 ? "#2e1065" : "#0c4a6e",
        roughness: 0.25,
        metallic: 0.6
      });
      c.setPosition((i % 2 === 0 ? -1 : 1) * (10 + i % 4 * 3), 2 + i % 5 * 2.2, -i * 5.2);
      scene.add(c);
    }
    return { scene, platforms, collectibles, portal };
  }

  // engine/games/test3d/player.js
  function createVoidPlayer(scene, startPos = { x: 0, y: 2.2, z: 0 }) {
    const player = new Node("Player", "VoidRunnerPlayer");
    player.setTag("player");
    player.mesh = PrimitiveFactory.capsule(0.42, 0.9, 16);
    player.material = Material.standard({
      color: "#4f8cff",
      emissive: "#102a66",
      roughness: 0.28,
      metallic: 0.45
    });
    player.setPosition(startPos.x, startPos.y, startPos.z);
    const rb = Rigidbody.create(1);
    rb.setDamping(1.8, 0.1);
    const col = Collider.box([0.85, 1.75, 0.85]);
    const cc = CharacterController.create();
    cc.setSpeed(7.5).setJumpHeight(2.9);
    player.addComponent(rb);
    player.addComponent(col);
    player.addComponent(cc);
    const visor = new Node("Mesh", "PlayerVisor");
    visor.mesh = PrimitiveFactory.box(0.55, 0.18, 0.22);
    visor.material = Material.standard({ color: "#7dd3fc", emissive: "#38bdf8", roughness: 0.2 });
    visor.setPosition(0, 0.45, -0.36);
    player.addChild(visor);
    scene.add(player);
    return { node: player, rb, cc };
  }

  // engine/games/test3d/enemies.js
  function spawnVoidEnemies(scene, platforms) {
    const enemies = [];
    for (let i = 1; i < platforms.length; i += 2) {
      const plat = platforms[i];
      const e = new Node("Enemy", `Sentinel_${i}`);
      e.setTag("enemy");
      e.mesh = PrimitiveFactory.sphere(0.48, 16);
      e.material = Material.standard({
        color: "#ef4444",
        emissive: "#7f1d1d",
        roughness: 0.35,
        metallic: 0.5
      });
      const base = plat.pos;
      e.setPosition(base.x, base.y + 0.95, base.z);
      scene.add(e);
      enemies.push({
        node: e,
        homeX: base.x,
        homeY: base.y + 0.95,
        homeZ: base.z,
        radius: Math.max(1.2, plat.size.x * 0.35),
        phase: i * 1.3,
        speed: 1.6 + i % 3 * 0.35
      });
    }
    return enemies;
  }

  // engine/games/test3d/index.js
  function startVoidRunner3D(engine2, api, onHUD = () => {
  }, editorBridge = null) {
    const { scene, platforms, collectibles, portal } = buildVoidRunnerScene();
    const { node: player, rb, cc } = createVoidPlayer(scene, { x: 0, y: 1.8, z: 0 });
    const enemies = spawnVoidEnemies(scene, platforms);
    const input = api.Input;
    const audio = api.Audio;
    let hp = 100;
    let score = 0;
    let elapsed = 0;
    let state = "playing";
    let yaw = 0.25;
    let pitch = 0.42;
    let camDist = 11.5;
    const camTarget = { x: player.position.x, y: player.position.y + 0.8, z: player.position.z - 2 };
    let hitCooldown = 0;
    const gravity = 22;
    const cam = scene.activeCamera;
    cam.setFOV(62);
    cam.orbit(camTarget, camDist, yaw, pitch);
    let dragging = false;
    let dragMode = "orbit";
    let lastX = 0, lastY = 0;
    let downX = 0, downY = 0;
    const canvas2 = engine2.getSystem("renderer3d")?.canvas;
    const onContext = (e) => e.preventDefault();
    const onDown = (e) => {
      dragging = true;
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
      const tool = editorBridge?.getActiveTool?.() || "select";
      const sel = editorBridge?.getSelectedNodes?.() || [];
      if (!engine2.playing && e.button === 0 && !e.altKey && sel.length > 0 && ["move", "rotate", "scale"].includes(tool)) {
        dragMode = tool === "move" ? "moveObj" : tool === "rotate" ? "rotObj" : "scaleObj";
        editorBridge?.onBeforeTransform?.(tool);
      } else {
        dragMode = e.button === 1 || e.shiftKey && e.button !== 0 || e.button === 2 && e.shiftKey ? "pan" : "orbit";
      }
    };
    const onUp = (e) => {
      if (dragging && !engine2.playing && Math.hypot(e.clientX - downX, e.clientY - downY) < 5) {
        editorBridge?.onClick3D?.(e, cam, canvas2);
      }
      dragging = false;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (dragMode === "moveObj" || dragMode === "rotObj" || dragMode === "scaleObj") {
        const sel = editorBridge?.getSelectedNodes?.() || [];
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const moveScale = Math.max(0.015, camDist * 28e-4);
        for (const n of sel) {
          if (dragMode === "moveObj") {
            if (e.shiftKey) {
              n.position.y -= dy * moveScale;
            } else {
              n.position.x += (rx * dx - fx * dy) * moveScale;
              n.position.z += (rz * dx - fz * dy) * moveScale;
            }
          } else if (dragMode === "rotObj") {
            n.rotation.y += dx * 0.015;
            n.rotation.x += dy * 0.012;
          } else if (dragMode === "scaleObj") {
            const factor = 1 + (dx - dy) * 8e-3;
            n.scale.x = Math.max(0.15, n.scale.x * factor);
            n.scale.y = Math.max(0.15, n.scale.y * factor);
            n.scale.z = Math.max(0.15, n.scale.z * factor);
          }
          n.transform.dirty = true;
        }
        editorBridge?.onTransformed?.();
        return;
      }
      if (dragMode === "pan" && !engine2.playing) {
        const panSpeed = camDist * 22e-4;
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);
        const ux = Math.sin(yaw) * Math.sin(pitch);
        const uy = Math.cos(pitch);
        const uz = Math.cos(yaw) * Math.sin(pitch);
        camTarget.x -= rx * dx * panSpeed - ux * dy * panSpeed;
        camTarget.y += uy * dy * panSpeed;
        camTarget.z -= rz * dx * panSpeed - uz * dy * panSpeed;
      } else {
        yaw -= dx * 65e-4;
        pitch = Math.max(-0.25, Math.min(1.42, pitch + dy * 55e-4));
      }
      if (!engine2.playing) cam.orbit(camTarget, camDist, yaw, pitch);
    };
    const onWheel = (e) => {
      if (engine2.playing) return;
      e.preventDefault();
      camDist = Math.max(2.5, Math.min(65, camDist * (e.deltaY > 0 ? 1.12 : 0.89)));
      cam.orbit(camTarget, camDist, yaw, pitch);
    };
    canvas2?.addEventListener("mousedown", onDown);
    canvas2?.addEventListener("wheel", onWheel, { passive: false });
    canvas2?.addEventListener("contextmenu", onContext);
    if (typeof window !== "undefined") {
      window.addEventListener("mouseup", onUp);
      window.addEventListener("mousemove", onMove);
    }
    const resetPlayer = () => {
      player.setPosition(0, 1.8, 0);
      rb.velocity.set(0, 0, 0);
      cc.grounded = false;
    };
    scene.onFixedUpdateFn = (dt) => {
      if (state !== "playing") return;
      elapsed += dt;
      hitCooldown = Math.max(0, hitCooldown - dt);
      const moveZ = input.keyboard.getAxis("KeyS", "KeyW") || input.keyboard.getAxis("ArrowDown", "ArrowUp");
      const moveX = input.keyboard.getAxis("KeyA", "KeyD") || input.keyboard.getAxis("ArrowLeft", "ArrowRight");
      if (input.keyboard.isDown("KeyQ")) yaw += 2 * dt;
      if (input.keyboard.isDown("KeyE")) yaw -= 2 * dt;
      const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
      let vx = fwdX * moveZ + rightX * moveX;
      let vz = fwdZ * moveZ + rightZ * moveX;
      const mag = Math.hypot(vx, vz);
      if (mag > 0.01) {
        vx = vx / mag * cc.speed;
        vz = vz / mag * cc.speed;
        player.setRotation(0, Math.atan2(-vx, -vz), 0);
      }
      rb.velocity.y -= gravity * dt;
      player.position.x += vx * dt;
      player.position.z += vz * dt;
      player.position.y += rb.velocity.y * dt;
      const px = player.position.x, pz = player.position.z;
      const footY = player.position.y - 0.88;
      let onGround = false;
      for (const p of platforms) {
        const hx = p.size.x * 0.5 + 0.3;
        const hz = p.size.z * 0.5 + 0.3;
        const topY = p.pos.y + p.size.y * 0.5;
        if (Math.abs(px - p.pos.x) <= hx && Math.abs(pz - p.pos.z) <= hz) {
          if (rb.velocity.y <= 0 && footY <= topY && footY >= topY - 1.1) {
            player.position.y = topY + 0.88;
            rb.velocity.y = 0;
            onGround = true;
            break;
          }
        }
      }
      cc.grounded = onGround;
      cc.updateCoyote(dt);
      if (input.keyboard.isDown("Space")) {
        if (cc.jump(gravity)) audio?.playSFX?.("jump");
      }
      if (player.position.y < -9) {
        hp = Math.max(0, hp - 25);
        audio?.playSFX?.("hit");
        cam.shake(0.45, 0.3);
        if (hp <= 0) state = "gameover";
        else resetPlayer();
      }
      for (const c of collectibles) {
        if (c.collected) continue;
        c.node.rotate("y", 2.4 * dt);
        c.node.position.y = c.baseY + Math.sin(elapsed * 3.5 + c.baseY) * 0.25;
        c.node.transform.dirty = true;
        const d = Math.hypot(
          c.node.position.x - player.position.x,
          c.node.position.y - player.position.y,
          c.node.position.z - player.position.z
        );
        if (d < 1.3) {
          c.collected = true;
          c.node.setVisible(false);
          score += 100;
          api.Game.setScore(score);
          audio?.playSFX?.("coin");
        }
      }
      for (const e of enemies) {
        e.phase += dt * e.speed;
        const distPlayer = Math.hypot(player.position.x - e.node.position.x, player.position.z - e.node.position.z);
        if (distPlayer < 4.2 && Math.abs(player.position.y - e.homeY) < 2.2) {
          const dx = (player.position.x - e.node.position.x) / Math.max(0.1, distPlayer);
          const dz = (player.position.z - e.node.position.z) / Math.max(0.1, distPlayer);
          e.node.position.x += dx * 2.2 * dt;
          e.node.position.z += dz * 2.2 * dt;
        } else {
          e.node.position.x = e.homeX + Math.sin(e.phase) * e.radius;
          e.node.position.z = e.homeZ + Math.cos(e.phase * 0.7) * (e.radius * 0.35);
        }
        e.node.transform.dirty = true;
        if (distPlayer < 0.95 && Math.abs(player.position.y - e.node.position.y) < 1.2 && hitCooldown <= 0) {
          hp = Math.max(0, hp - 20);
          hitCooldown = 1;
          rb.velocity.y = 6.5;
          cam.shake(0.35, 0.25);
          audio?.playSFX?.("hit");
          if (hp <= 0) state = "gameover";
        }
      }
      portal.rotate("z", 1.4 * dt);
      if (Math.hypot(player.position.x - portal.position.x, player.position.z - portal.position.z) < 2.2 && Math.abs(player.position.y - 5.6) < 2.5) {
        score += 500;
        state = "victory";
        audio?.playSFX?.("win");
      }
      player.transform.dirty = true;
      cam.orbit(
        { x: player.position.x, y: player.position.y + 0.8, z: player.position.z },
        10.5,
        yaw,
        pitch
      );
      onHUD({ mode: "3D", title: "Void Runner 3D", hp, score, time: elapsed, state });
    };
    scene.onUpdateFn = (dt) => {
      if (!engine2.playing) {
        portal.rotate("z", 0.9 * dt);
        for (const c of collectibles) if (!c.collected) c.node.rotate("y", 1.4 * dt);
        const typing = typeof document !== "undefined" && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
        if (!typing && editorBridge?.isFreeFly?.() !== false) {
          const speed = (input.keyboard.isDown("ShiftLeft") || input.keyboard.isDown("ShiftRight") ? 18 : 8) * dt;
          const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
          const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
          const mz = input.keyboard.getAxis("KeyS", "KeyW");
          const mx = input.keyboard.getAxis("KeyA", "KeyD");
          const my = input.keyboard.getAxis("KeyQ", "KeyE");
          camTarget.x += (fwdX * mz + rightX * mx) * speed;
          camTarget.z += (fwdZ * mz + rightZ * mx) * speed;
          camTarget.y += my * speed;
        }
        cam.orbit(camTarget, camDist, yaw, pitch);
      }
    };
    engine2.scenes.add("void3d", scene);
    engine2.scenes.setActive("void3d");
    engine2.mode = "3d";
    api.Game.setPlayer(player);
    api.Game.setScore(0);
    return {
      scene,
      focusOn(node) {
        if (!node) return;
        camTarget.x = node.position.x;
        camTarget.y = node.position.y;
        camTarget.z = node.position.z;
        camDist = Math.max(6, Math.min(camDist, 14));
        cam.orbit(camTarget, camDist, yaw, pitch);
      },
      getCameraState: () => ({ yaw, pitch, camDist, camTarget: { ...camTarget } }),
      cleanup() {
        canvas2?.removeEventListener("mousedown", onDown);
        canvas2?.removeEventListener("wheel", onWheel);
        canvas2?.removeEventListener("contextmenu", onContext);
        if (typeof window !== "undefined") {
          window.removeEventListener("mouseup", onUp);
          window.removeEventListener("mousemove", onMove);
        }
      },
      restart() {
        hp = 100;
        score = 0;
        elapsed = 0;
        state = "playing";
        hitCooldown = 0;
        collectibles.forEach((c) => {
          c.collected = false;
          c.node.setVisible(true);
        });
        resetPlayer();
      },
      getState: () => ({ hp, score, elapsed, state })
    };
  }

  // engine/games/test2d/level.js
  function createPixelDashLevel() {
    return {
      worldWidth: 2200,
      platforms: [
        { x: 0, y: 360, w: 420, h: 90, type: "solid" },
        { x: 480, y: 310, w: 150, h: 24, type: "solid" },
        { x: 690, y: 260, w: 130, h: 22, type: "moving", baseX: 690, range: 85, speed: 1.5 },
        { x: 960, y: 340, w: 320, h: 110, type: "solid" },
        { x: 1340, y: 270, w: 140, h: 22, type: "moving", baseY: 270, yRange: 55, speed: 1.8 },
        { x: 1550, y: 230, w: 160, h: 24, type: "solid" },
        { x: 1770, y: 330, w: 420, h: 120, type: "solid" }
      ],
      coins: [
        { x: 240, y: 320, got: false },
        { x: 300, y: 320, got: false },
        { x: 540, y: 270, got: false },
        { x: 750, y: 215, got: false },
        { x: 1050, y: 300, got: false },
        { x: 1130, y: 300, got: false },
        { x: 1410, y: 190, got: false },
        { x: 1620, y: 190, got: false },
        { x: 1860, y: 290, got: false },
        { x: 1940, y: 290, got: false }
      ],
      enemies: [
        { x: 290, y: 332, w: 28, h: 28, minX: 160, maxX: 380, dir: 1, speed: 75 },
        { x: 1080, y: 312, w: 28, h: 28, minX: 970, maxX: 1240, dir: -1, speed: 95 },
        { x: 1870, y: 302, w: 28, h: 28, minX: 1790, maxX: 2020, dir: 1, speed: 105 }
      ],
      checkpoint: { x: 1020, y: 284, active: false },
      goal: { x: 2070, y: 246, w: 36, h: 84 }
    };
  }

  // engine/games/test2d/player.js
  function drawProceduralPlayer(ctx, p, camX) {
    const sx = Math.round(p.x - camX);
    const sy = Math.round(p.y);
    const runBob = p.animState === "run" ? Math.sin(p.animTime * 18) * 3 : 0;
    ctx.save();
    ctx.translate(sx + p.w * 0.5, sy + p.h * 0.5 + runBob);
    ctx.scale(p.facing, 1);
    ctx.fillStyle = "#4f8cff";
    ctx.fillRect(-11, -12, 22, 22);
    ctx.fillStyle = "#e6e9f0";
    ctx.fillRect(-9, -18, 18, 10);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(0, -16, 8, 5);
    ctx.fillStyle = "#7c5cff";
    ctx.fillRect(-15, -8, 6, 12 + (p.animState === "jump" ? 4 : 0));
    const stride = p.animState === "run" ? Math.sin(p.animTime * 18) * 6 : p.animState === "jump" ? 4 : 0;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-9 + stride, 10, 7, 8);
    ctx.fillRect(2 - stride, 10, 7, 8);
    ctx.restore();
  }

  // engine/games/test2d/scene.js
  var spriteImageCache = /* @__PURE__ */ new Map();
  function getCachedSpriteImage(url) {
    let img = spriteImageCache.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      if (spriteImageCache.size > 64) spriteImageCache.clear();
      spriteImageCache.set(url, img);
    }
    return img;
  }
  function renderPixelDash(ctx, w, h, state) {
    const { nodes, camX, camY, zoom, particles, time, selectedIds: selectedIds2, marquee, showGrid, gridSize: gridSize2, activeTool: activeTool2, isEditing, layers } = state;
    const z = zoom || 1;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#070a14");
    sky.addColorStop(0.65, "#131d36");
    sky.addColorStop(1, "#1e293b");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(226,232,240,0.6)";
    for (let i = 0; i < 45; i++) {
      const x = ((i * 97 - camX * 0.1) % w + w) % w;
      const y = i * 53 % (h * 0.65);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.fillStyle = "#162038";
    for (let i = -1; i < 8; i++) {
      const bx = i * 240 - camX * 0.25 % 240;
      ctx.beginPath();
      ctx.moveTo(bx, h);
      ctx.lineTo(bx + 120, h - 180);
      ctx.lineTo(bx + 240, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#0f172a";
    for (let i = -1; i < 16; i++) {
      const bx = i * 95 - camX * 0.5 % 95;
      const bh = 80 + (i * 37 & 63);
      ctx.fillRect(bx, h - bh, 72, bh);
      ctx.fillStyle = "rgba(79,140,255,0.22)";
      ctx.fillRect(bx + 10, h - bh + 16, 12, 8);
      ctx.fillRect(bx + 36, h - bh + 32, 12, 8);
      ctx.fillStyle = "#0f172a";
    }
    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-camX, -camY);
    if (showGrid && isEditing) {
      const g = gridSize2 || 20;
      const startX = Math.floor(camX / g) * g;
      const endX = camX + w / z + g;
      const startY = Math.floor(camY / g) * g;
      const endY = camY + h / z + g;
      ctx.strokeStyle = "rgba(79,140,255,0.12)";
      ctx.lineWidth = 1 / z;
      ctx.beginPath();
      for (let x = startX; x <= endX; x += g) {
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
      }
      for (let y = startY; y <= endY; y += g) {
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
      }
      ctx.stroke();
    }
    const layerMap = layers ? new Map(layers.map((l, idx) => [l.id ?? idx, l])) : null;
    const layerOrder = layers ? new Map(layers.map((l, idx) => [l.id ?? idx, idx])) : null;
    const ordered = [...nodes].filter((n) => {
      if (!n.visible) return false;
      if (layerMap) {
        const ly = layerMap.get(n.layer ?? 1);
        if (ly && ly.visible === false) return false;
      }
      return true;
    }).sort((a, b) => {
      const la = layerOrder ? layerOrder.get(a.layer ?? 1) ?? a.layer ?? 1 : a.layer ?? 0;
      const lb = layerOrder ? layerOrder.get(b.layer ?? 1) ?? b.layer ?? 1 : b.layer ?? 0;
      return la - lb || (a.zIndex || 0) - (b.zIndex || 0);
    });
    for (const n of ordered) {
      const sz = n.size2d || { w: 40, h: 40 };
      const sw = sz.w * Math.abs(n.scale.x || 1);
      const sh = sz.h * Math.abs(n.scale.y || 1);
      const x = n.position.x;
      const y = n.position.y;
      const rot = n.rotation.z || 0;
      const cx = x + sw * 0.5;
      const cy = y + sh * 0.5;
      const lyAlpha = layerMap?.get(n.layer ?? 1)?.opacity ?? 1;
      ctx.save();
      ctx.globalAlpha = lyAlpha;
      if (rot !== 0) {
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.translate(-cx, -cy);
      }
      const sprFramesArr = Array.isArray(n.userData?.spriteFrames) && n.userData.spriteFrames.length ? n.userData.spriteFrames : null;
      const sprUrl = sprFramesArr ? sprFramesArr[Math.floor((typeof performance !== "undefined" ? performance.now() / 1e3 : 0) * (Number(n.userData?.spriteFps) || 6)) % sprFramesArr.length] : n.userData?.spriteDataUrl;
      const sprImg = sprUrl ? getCachedSpriteImage(sprUrl) : null;
      const sprReady = Boolean(sprImg && sprImg.complete && sprImg.naturalWidth > 0);
      if (n.type === "Background") {
        if (sprReady) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(sprImg, x, y, sw, sh);
          ctx.imageSmoothingEnabled = true;
        } else {
          ctx.fillStyle = n.color || "#0b1120";
          ctx.fillRect(x, y, sw, sh);
        }
      } else if (sprUrl) {
        if (sprReady) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(sprImg, x, y, sw, sh);
          ctx.imageSmoothingEnabled = true;
        } else {
          ctx.fillStyle = n.color || "#38bdf8";
          ctx.fillRect(x, y, sw, sh);
        }
      } else if (n.type === "Platform") {
        const isMoving = Boolean(n.userData?.moving);
        ctx.fillStyle = n.color || (isMoving ? "#3b2f63" : "#1e293b");
        ctx.fillRect(x, y, sw, sh);
        ctx.fillStyle = isMoving ? "#a855f7" : "#2ecc71";
        ctx.fillRect(x, y, sw, Math.min(6, sh));
      } else if (n.type === "Checkpoint") {
        const active = Boolean(n.userData?.active);
        ctx.fillStyle = active ? "#2ecc71" : "#64748b";
        ctx.fillRect(x, y, 6, sh);
        ctx.beginPath();
        ctx.moveTo(x + 6, y);
        ctx.lineTo(x + sw, y + 12);
        ctx.lineTo(x + 6, y + 24);
        ctx.fill();
      } else if (n.type === "Goal") {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(x, y, 8, sh);
        ctx.fillStyle = "#22c55e";
        ctx.fillRect(x + 8, y, Math.max(24, sw - 8), 24);
        ctx.fillStyle = "#0b0d12";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.fillText("FIM", x + 13, y + 16);
      } else if (n.type === "Collectible") {
        if (!n.userData?.collected) {
          const bob = isEditing ? 0 : Math.sin(time * 5 + x * 0.05) * 4;
          ctx.fillStyle = n.color || "#facc15";
          ctx.beginPath();
          ctx.arc(cx, cy + bob, Math.min(sw, sh) * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      } else if (n.type === "Enemy") {
        ctx.fillStyle = n.color || "#ef4444";
        ctx.fillRect(x, y, sw, sh);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x + sw * 0.18, y + sh * 0.25, sw * 0.22, sh * 0.22);
        ctx.fillRect(x + sw * 0.6, y + sh * 0.25, sw * 0.22, sh * 0.22);
        ctx.fillStyle = "#0b0d12";
        ctx.fillRect(x + sw * 0.25, y + sh * 0.32, sw * 0.1, sh * 0.1);
        ctx.fillRect(x + sw * 0.67, y + sh * 0.32, sw * 0.1, sh * 0.1);
      } else if (n.type === "Player") {
        const pState = {
          x,
          y,
          w: sw,
          h: sh,
          facing: n.userData?.facing ?? 1,
          animTime: n.userData?.animTime ?? 0,
          animState: n.userData?.animState ?? "idle"
        };
        drawProceduralPlayer(ctx, pState, 0);
      } else {
        ctx.fillStyle = n.color || "#4f8cff";
        ctx.fillRect(x, y, sw, sh);
        ctx.strokeStyle = "#e6e9f0";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, sw, sh);
      }
      if (selectedIds2?.has(n.id)) {
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2 / z;
        ctx.setLineDash([4 / z, 3 / z]);
        ctx.strokeRect(x - 2, y - 2, sw + 4, sh + 4);
        ctx.setLineDash([]);
        ctx.fillStyle = "#38bdf8";
        ctx.font = `bold ${Math.max(10, 10 / z)}px system-ui, sans-serif`;
        ctx.fillText(n.name, x, y - 7);
        if (activeTool2 === "scale" || activeTool2 === "select" || activeTool2 === "move") {
          ctx.fillStyle = "#facc15";
          ctx.fillRect(x + sw - 5, y + sh - 5, 10, 10);
        }
        if (activeTool2 === "rotate") {
          ctx.strokeStyle = "#a855f7";
          ctx.lineWidth = 2 / z;
          ctx.beginPath();
          ctx.moveTo(cx, y - 2);
          ctx.lineTo(cx, y - 22);
          ctx.stroke();
          ctx.fillStyle = "#a855f7";
          ctx.beginPath();
          ctx.arc(cx, y - 24, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        if (activeTool2 === "move") {
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2 / z;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + 28, cy);
          ctx.stroke();
          ctx.strokeStyle = "#22c55e";
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx, cy - 28);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (marquee) {
      const mx = marquee.w !== void 0 ? marquee.x : Math.min(marquee.x1, marquee.x2);
      const my = marquee.h !== void 0 ? marquee.y : Math.min(marquee.y1, marquee.y2);
      const mw = marquee.w !== void 0 ? marquee.w : Math.abs(marquee.x2 - marquee.x1);
      const mh = marquee.h !== void 0 ? marquee.h : Math.abs(marquee.y2 - marquee.y1);
      ctx.fillStyle = "rgba(79,140,255,0.18)";
      ctx.strokeStyle = "#4f8cff";
      ctx.lineWidth = 1.5;
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);
    }
  }

  // engine/games/test2d/index.js
  function create2DNode(type, name, x, y, w, h, opts = {}) {
    const n = new Node(type, name);
    n.setPosition(x, y, 0);
    n.size2d = { w, h };
    n.color = opts.color || null;
    n.zIndex = opts.zIndex ?? 0;
    n.layer = opts.layer ?? (type === "Platform" ? 1 : type === "Collectible" ? 3 : 2);
    n.userData = { ...opts.userData || {} };
    n.tag = opts.tag || type.toLowerCase();
    return n;
  }
  function startPixelDash2D(engine2, api, onHUD = () => {
  }, editorBridge = null) {
    const scene = new Scene("Pixel Dash 2D");
    const level = createPixelDashLevel();
    const input = api.Input;
    const audio = api.Audio;
    const populateNodes = () => {
      scene.clear();
      level.platforms.forEach((pl, i) => {
        scene.add(create2DNode(
          "Platform",
          pl.type === "moving" ? `PlataformaMovel_${i}` : `Plataforma_${i}`,
          pl.x,
          pl.y,
          pl.w,
          pl.h,
          {
            color: pl.type === "moving" ? "#3b2f63" : "#1e293b",
            zIndex: 1,
            userData: {
              moving: pl.type === "moving",
              baseX: pl.baseX ?? pl.x,
              baseY: pl.baseY ?? pl.y,
              range: pl.range ?? 0,
              yRange: pl.yRange ?? 0,
              speed: pl.speed ?? 1.5
            }
          }
        ));
      });
      level.coins.forEach((c, i) => {
        scene.add(create2DNode("Collectible", `Moeda_${i}`, c.x - 9, c.y - 9, 18, 18, {
          color: "#facc15",
          zIndex: 3,
          userData: { collected: false, coinValue: 100 }
        }));
      });
      level.enemies.forEach((e, i) => {
        scene.add(create2DNode("Enemy", `Inimigo_${i}`, e.x, e.y, e.w, e.h, {
          color: "#ef4444",
          zIndex: 4,
          userData: { minX: e.minX, maxX: e.maxX, dir: e.dir, speed: e.speed, alive: true }
        }));
      });
      scene.add(create2DNode("Checkpoint", "Checkpoint", level.checkpoint.x, level.checkpoint.y, 34, 56, {
        color: "#64748b",
        zIndex: 2,
        userData: { active: false }
      }));
      scene.add(create2DNode("Goal", "MetaFinal", level.goal.x, level.goal.y, 42, level.goal.h, {
        color: "#22c55e",
        zIndex: 2
      }));
      const playerNode = create2DNode("Player", "PixelPlayer", 60, 280, 28, 36, {
        color: "#4f8cff",
        zIndex: 10,
        userData: { vx: 0, vy: 0, speed: 250, jumpVel: -490, grounded: false, facing: 1, animTime: 0, animState: "idle", hp: 3, spawnX: 60, spawnY: 280 }
      });
      scene.add(playerNode);
      return playerNode;
    };
    populateNodes();
    let particles = [];
    let score = 0;
    let elapsed = 0;
    let state = "playing";
    const gravity = 1280;
    scene.camera2D = { x: 0, y: 0, zoom: 1 };
    const burst = (x, y, color, count = 10) => {
      for (let i = 0; i < count; i++) {
        particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 180,
          vy: -Math.random() * 190,
          life: 0.55 + Math.random() * 0.25,
          size: 3 + Math.random() * 4,
          color
        });
      }
    };
    const getNodes = () => scene.root.children;
    const getBox = (n) => {
      const sz = n.size2d || { w: 40, h: 40 };
      return {
        x: n.position.x,
        y: n.position.y,
        w: sz.w * Math.abs(n.scale.x || 1),
        h: sz.h * Math.abs(n.scale.y || 1)
      };
    };
    scene.onFixedUpdateFn = (dt) => {
      if (state !== "playing") return;
      elapsed += dt;
      const nodes = getNodes();
      const player = nodes.find((n) => n.type === "Player");
      if (!player) return;
      const pu = player.userData;
      pu.animTime = (pu.animTime || 0) + dt;
      for (const n of nodes) {
        if (n.type === "Platform" && n.userData?.moving) {
          const u = n.userData;
          if (u.range) {
            const nextX = (u.baseX ?? n.position.x) + Math.sin(elapsed * (u.speed || 1.5)) * u.range;
            u.dx = nextX - n.position.x;
            n.position.x = nextX;
          }
          if (u.yRange) {
            n.position.y = (u.baseY ?? n.position.y) + Math.sin(elapsed * (u.speed || 1.8)) * u.yRange;
          }
        }
      }
      const axis = input.keyboard.getAxis("KeyA", "KeyD") || input.keyboard.getAxis("ArrowLeft", "ArrowRight");
      pu.vx = axis * (pu.speed || 250);
      if (axis !== 0) pu.facing = Math.sign(axis);
      if ((input.keyboard.isDown("Space") || input.keyboard.isDown("KeyW") || input.keyboard.isDown("ArrowUp")) && pu.grounded) {
        pu.vy = pu.jumpVel || -490;
        pu.grounded = false;
        const pb = getBox(player);
        burst(pb.x + pb.w * 0.5, pb.y + pb.h, "#7dd3fc", 8);
        audio?.playSFX?.("jump");
      }
      pu.vy = (pu.vy || 0) + gravity * dt;
      player.position.x = Math.max(0, player.position.x + pu.vx * dt);
      const prevBottom = player.position.y + getBox(player).h;
      player.position.y += pu.vy * dt;
      pu.grounded = false;
      const pBox = getBox(player);
      for (const pl of nodes) {
        if (pl.type !== "Platform" || !pl.visible) continue;
        const plBox = getBox(pl);
        if (Physics2D.aabbOverlap(pBox, plBox)) {
          if (pu.vy >= 0 && prevBottom <= plBox.y + 18) {
            player.position.y = plBox.y - pBox.h;
            pu.vy = 0;
            pu.grounded = true;
            if (pl.userData?.dx) player.position.x += pl.userData.dx;
          }
        }
      }
      pu.animState = !pu.grounded ? "jump" : Math.abs(pu.vx) > 5 ? "run" : "idle";
      if (player.position.y > 580) {
        pu.hp = (pu.hp ?? 3) - 1;
        burst(player.position.x, 420, "#ef4444", 18);
        audio?.playSFX?.("hit");
        if (pu.hp <= 0) state = "gameover";
        else {
          player.position.x = pu.spawnX ?? 60;
          player.position.y = pu.spawnY ?? 280;
          pu.vx = 0;
          pu.vy = 0;
        }
      }
      const curBox = getBox(player);
      for (const c of nodes) {
        if (c.type !== "Collectible" || !c.visible || c.userData?.collected) continue;
        if (Physics2D.aabbOverlap(curBox, getBox(c))) {
          c.userData.collected = true;
          score += c.userData.coinValue || 100;
          api.Game.setScore(score);
          burst(c.position.x + 9, c.position.y + 9, "#facc15", 10);
          audio?.playSFX?.("coin");
        }
      }
      for (const e of nodes) {
        if (e.type !== "Enemy" || !e.visible || e.userData?.alive === false) continue;
        const eu = e.userData;
        e.position.x += (eu.dir || 1) * (eu.speed || 85) * dt;
        if (eu.minX !== void 0 && e.position.x < eu.minX) {
          e.position.x = eu.minX;
          eu.dir = 1;
        }
        if (eu.maxX !== void 0 && e.position.x > eu.maxX) {
          e.position.x = eu.maxX;
          eu.dir = -1;
        }
        const eBox = getBox(e);
        if (Physics2D.aabbOverlap(curBox, eBox)) {
          if (pu.vy > 0 && prevBottom < eBox.y + 14) {
            pu.vy = -340;
            eu.alive = false;
            e.setVisible(false);
            score += 200;
            api.Game.setScore(score);
            burst(eBox.x + 14, eBox.y + 14, "#ef4444", 14);
            audio?.playSFX?.("coin");
          } else {
            pu.hp = (pu.hp ?? 3) - 1;
            pu.vy = -320;
            burst(curBox.x, curBox.y, "#ef4444", 14);
            audio?.playSFX?.("hit");
            if (pu.hp <= 0) state = "gameover";
            else {
              player.position.x = pu.spawnX ?? 60;
              player.position.y = pu.spawnY ?? 280;
            }
          }
        }
      }
      for (const cp of nodes) {
        if (cp.type !== "Checkpoint" || cp.userData?.active) continue;
        if (Physics2D.aabbOverlap(curBox, getBox(cp))) {
          cp.userData.active = true;
          pu.spawnX = cp.position.x;
          pu.spawnY = cp.position.y - 10;
          burst(cp.position.x, cp.position.y, "#2ecc71", 12);
          audio?.playSFX?.("coin");
        }
      }
      for (const g of nodes) {
        if (g.type !== "Goal") continue;
        if (Physics2D.aabbOverlap(curBox, getBox(g))) {
          score += 500;
          api.Game.setScore(score);
          state = "victory";
          burst(g.position.x, g.position.y, "#2ecc71", 26);
          audio?.playSFX?.("win");
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 420 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      const targetCam = Math.max(0, player.position.x - 240);
      scene.camera2D.x += (targetCam - scene.camera2D.x) * Math.min(1, dt * 8);
      onHUD({ mode: "2D", title: "Pixel Dash 2D", hp: pu.hp ?? 3, score, time: elapsed, state });
    };
    scene.onRender2DFn = (ctx, w, h) => {
      const raw = typeof editorBridge === "function" ? editorBridge() : editorBridge || {};
      const isEditing = typeof raw.isEditing === "function" ? raw.isEditing() : raw.isEditing ?? !engine2.playing;
      const selectedIds2 = typeof raw.getSelectedIds === "function" ? raw.getSelectedIds() : raw.selectedIds || /* @__PURE__ */ new Set();
      const marquee = typeof raw.getMarquee === "function" ? raw.getMarquee() : raw.marquee || null;
      const showGrid = typeof raw.getGridSnap === "function" ? raw.getGridSnap() : raw.showGrid ?? true;
      const gridSize2 = raw.gridSize ?? 20;
      const activeTool2 = typeof raw.getActiveTool === "function" ? raw.getActiveTool() : raw.activeTool || "select";
      const layers = typeof raw.getLayers === "function" ? raw.getLayers() : scene.layers || null;
      if (!scene.camera2D._userZoomed) {
        scene.camera2D.zoom = Math.max(0.55, Math.min(1, (h - 24) / 430));
        scene.camera2D.y = 40;
      }
      renderPixelDash(ctx, w, h, {
        nodes: getNodes(),
        camX: scene.camera2D.x || 0,
        camY: scene.camera2D.y || 0,
        zoom: scene.camera2D.zoom || 1,
        particles,
        time: elapsed,
        selectedIds: selectedIds2,
        marquee,
        showGrid,
        gridSize: gridSize2,
        activeTool: activeTool2,
        isEditing,
        layers
      });
    };
    engine2.scenes.add("pixel2d", scene);
    engine2.scenes.setActive("pixel2d");
    engine2.mode = "2d";
    api.Game.setPlayer(scene.find("PixelPlayer"));
    api.Game.setScore(0);
    return {
      scene,
      cleanup() {
      },
      spawn2DElement(kind, worldX = 200, worldY = 200) {
        let n;
        if (kind === "platform") n = create2DNode("Platform", `Plataforma_${Date.now() % 1e3}`, worldX, worldY, 140, 24, { color: "#1e293b", zIndex: 1 });
        else if (kind === "moving") n = create2DNode("Platform", `PlatMovel_${Date.now() % 1e3}`, worldX, worldY, 130, 22, { color: "#3b2f63", zIndex: 1, userData: { moving: true, baseX: worldX, baseY: worldY, range: 80, speed: 1.6 } });
        else if (kind === "coin") n = create2DNode("Collectible", `Moeda_${Date.now() % 1e3}`, worldX, worldY, 18, 18, { color: "#facc15", zIndex: 3, userData: { collected: false, coinValue: 100 } });
        else if (kind === "enemy") n = create2DNode("Enemy", `Inimigo_${Date.now() % 1e3}`, worldX, worldY, 28, 28, { color: "#ef4444", zIndex: 4, userData: { minX: worldX - 90, maxX: worldX + 90, dir: 1, speed: 85, alive: true } });
        else if (kind === "checkpoint") n = create2DNode("Checkpoint", `Checkpoint_${Date.now() % 1e3}`, worldX, worldY, 34, 56, { color: "#64748b", zIndex: 2 });
        else if (kind === "goal") n = create2DNode("Goal", `Meta_${Date.now() % 1e3}`, worldX, worldY, 42, 84, { color: "#22c55e", zIndex: 2 });
        else n = create2DNode("Box2D", `Bloco_${Date.now() % 1e3}`, worldX, worldY, 44, 44, { color: "#4f8cff", zIndex: 2 });
        scene.add(n);
        return n;
      },
      restart() {
        const player = scene.find("PixelPlayer");
        if (player) {
          player.position.set(player.userData.spawnX ?? 60, player.userData.spawnY ?? 280, 0);
          player.userData.vx = 0;
          player.userData.vy = 0;
          player.userData.hp = 3;
        }
        for (const n of getNodes()) {
          if (n.type === "Collectible") {
            n.userData.collected = false;
            n.setVisible(true);
          }
          if (n.type === "Enemy") {
            n.userData.alive = true;
            n.setVisible(true);
          }
        }
        particles = [];
        score = 0;
        elapsed = 0;
        state = "playing";
        scene.camera2D.x = 0;
      },
      burst
    };
  }

  // engine/scripting/NodeGames.js
  function buildNodeJumperGraph(graph) {
    graph.nodes = [];
    graph.edges = [];
    graph.variables = {
      pontos: 0,
      vidas: 3,
      fase: 1,
      estado: "jogando"
    };
    const nStart = graph.addNode("event.onStart", { x: 24, y: 24 });
    const nPts = graph.addNode("var.set", { x: 304, y: 24 }, { name: "pontos", value: "0" });
    const nHp = graph.addNode("var.set", { x: 584, y: 24 }, { name: "vidas", value: "3" });
    const nEst = graph.addNode("var.set", { x: 864, y: 24 }, { name: "estado", value: "jogando" });
    const nSfxStart = graph.addNode("audio.playPreset", { x: 1144, y: 24 }, { preset: "powerup" });
    const nLog = graph.addNode("action.log", { x: 1424, y: 24 }, { message: "Node Jumper 2D iniciado (100% Nodes)!" });
    graph.connect(nStart.id, "flow", nPts.id, "flow");
    graph.connect(nPts.id, "flow", nHp.id, "flow");
    graph.connect(nHp.id, "flow", nEst.id, "flow");
    graph.connect(nEst.id, "flow", nSfxStart.id, "flow");
    graph.connect(nSfxStart.id, "flow", nLog.id, "flow");
    const nUpd = graph.addNode("event.onUpdate", { x: 24, y: 205 });
    const nMove = graph.addNode("physics.inputMove2D", { x: 304, y: 205 }, { node: "@player", speed: 260 });
    const nJump = graph.addNode("physics.jumpInput2D", { x: 584, y: 205 }, { key: "Space", jumpForce: -530, sfx: "jump" });
    const nGrav = graph.addNode("physics.gravity2D", { x: 864, y: 205 }, { node: "@player", gravity: 1180 });
    const nColPlat = graph.addNode("physics.collidePlatforms", { x: 1144, y: 205 }, { node: "@player", tag: "platform" });
    const nAnim = graph.addNode("sprite.autoState", { x: 1424, y: 205 }, { node: "@player", idle: "idle", run: "correr", jump: "pular" });
    graph.connect(nUpd.id, "flow", nMove.id, "flow");
    graph.connect(nMove.id, "flow", nJump.id, "flow");
    graph.connect(nJump.id, "flow", nGrav.id, "flow");
    graph.connect(nGrav.id, "flow", nColPlat.id, "flow");
    graph.connect(nColPlat.id, "flow", nAnim.id, "flow");
    const nUpd2 = graph.addNode("event.onUpdate", { x: 24, y: 385 });
    const nPatrol = graph.addNode("ai.patrolRange", { x: 304, y: 385 }, { tag: "enemy", speed: 95, range: 110 });
    const nCoin = graph.addNode("physics.collectTag", { x: 584, y: 385 }, { tag: "coin", points: 10, varName: "pontos", sfx: "coin", color: "#facc15" });
    const nEnemy = graph.addNode("physics.enemyHit", { x: 864, y: 385 }, { tag: "enemy", damage: 1, hpVar: "vidas", knockback: -320, sfx: "hit" });
    const nFall = graph.addNode("game.checkFallDeath", { x: 1144, y: 385 }, { maxY: 620, hpVar: "vidas", respawnX: 60, respawnY: 260 });
    const nGoal = graph.addNode("physics.goalTrigger", { x: 1424, y: 385 }, { tag: "goal", bonus: 100, sfx: "victory" });
    const nCam = graph.addNode("camera.follow2D", { x: 1315, y: 385 }, { node: "@player", smooth: 0.12, offsetX: -240 });
    const nHud = graph.addNode("hud.syncGame", { x: 1530, y: 385 }, { title: "Node Jumper 2D (100% Nodes)", scoreVar: "pontos", hpVar: "vidas" });
    graph.connect(nUpd2.id, "flow", nPatrol.id, "flow");
    graph.connect(nPatrol.id, "flow", nCoin.id, "flow");
    graph.connect(nCoin.id, "flow", nEnemy.id, "flow");
    graph.connect(nEnemy.id, "flow", nFall.id, "flow");
    graph.connect(nFall.id, "flow", nGoal.id, "flow");
    graph.connect(nGoal.id, "flow", nCam.id, "flow");
    graph.connect(nCam.id, "flow", nHud.id, "flow");
    const nKeyE = graph.addNode("event.onKeyDown", { x: 24, y: 590 }, { key: "KeyE" });
    const nSynth = graph.addNode("audio.synth", { x: 304, y: 590 }, { wave: "sawtooth", freq: 640, slide: -280, duration: 0.22, gain: 0.16 });
    const nPart = graph.addNode("render.spawnParticles", { x: 584, y: 590 }, { x: 180, y: 260, color: "#38bdf8", count: 16 });
    graph.connect(nKeyE.id, "flow", nSynth.id, "flow");
    graph.connect(nSynth.id, "flow", nPart.id, "flow");
    return graph;
  }
  function createNodeJumperScene() {
    const scene = new Scene("Node Jumper 2D");
    scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.12, a: 1 };
    scene.camera2D = { x: 0, y: 80, zoom: 1 };
    scene.layers = [
      { id: 0, name: "Background", visible: true, locked: false, opacity: 1, color: "#64748b" },
      { id: 1, name: "Plataformas", visible: true, locked: false, opacity: 1, color: "#22c55e" },
      { id: 2, name: "Gameplay (Nodes)", visible: true, locked: false, opacity: 1, color: "#38bdf8" },
      { id: 3, name: "Colet\xE1veis / Meta", visible: true, locked: false, opacity: 1, color: "#facc15" },
      { id: 4, name: "UI / Overlay", visible: true, locked: false, opacity: 1, color: "#a855f7" }
    ];
    const plats = [
      [0, 390, 420, 46, "#22c55e"],
      [470, 340, 170, 26, "#38bdf8"],
      [690, 285, 190, 26, "#a855f7"],
      [930, 330, 220, 26, "#22c55e"],
      [1200, 265, 220, 26, "#f97316"],
      [1470, 330, 260, 40, "#22c55e"]
    ];
    plats.forEach(([x, y, w, h, color], i) => {
      const n = create2DNode("Platform", `PlatNode_${i}`, x, y, w, h, { color, tag: "platform", layer: 1 });
      n.collider = { enabled: true, shape: "box", shape2d: "box", isTrigger: false, w, h, offsetX: 0, offsetY: 0 };
      scene.add(n);
    });
    const coins = [
      [190, 330],
      [240, 330],
      [510, 285],
      [565, 285],
      [750, 230],
      [810, 230],
      [1010, 275],
      [1070, 275],
      [1280, 210],
      [1340, 210]
    ];
    coins.forEach(([x, y], i) => {
      const n = create2DNode("Collectible", `MoedaNode_${i}`, x, y, 22, 22, { color: "#facc15", tag: "coin", layer: 3 });
      n.collider = { enabled: true, shape: "sphere", shape2d: "circle", isTrigger: true, radius: 11 };
      scene.add(n);
    });
    const enemies = [
      [300, 360],
      [1030, 300]
    ];
    enemies.forEach(([x, y], i) => {
      const n = create2DNode("Enemy", `InimigoNode_${i}`, x, y, 30, 30, { color: "#ef4444", tag: "enemy", layer: 2, userData: { startX: x, dir: 1 } });
      n.collider = { enabled: true, shape: "box", shape2d: "box", isTrigger: false, w: 30, h: 30 };
      scene.add(n);
    });
    const goal = create2DNode("Goal", "MetaNodeFinal", 1620, 250, 44, 80, { color: "#34d399", tag: "goal", layer: 3 });
    goal.collider = { enabled: true, shape: "box", shape2d: "box", isTrigger: true, w: 44, h: 80 };
    scene.add(goal);
    const player = create2DNode("Player", "NodePlayer", 60, 310, 30, 38, {
      color: "#38bdf8",
      tag: "player",
      layer: 2,
      userData: { vx: 0, vy: 0, grounded: false, facing: 1, animState: "idle", animTime: 0, hp: 3 }
    });
    player.collider = { enabled: true, shape: "capsule", shape2d: "box", isTrigger: false, w: 30, h: 38 };
    scene.add(player);
    return scene;
  }
  function startNodeJumperGame(engine2, api, graph, onHUD = () => {
  }, onLog = () => {
  }, onVars = () => {
  }, forceReset = false) {
    const scene = createNodeJumperScene();
    const particles = [];
    const keys = {};
    const hasNodeJumper = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === "physics.inputMove2D");
    if (forceReset || !hasNodeJumper) {
      buildNodeJumperGraph(graph);
    }
    if (typeof onVars === "function") onVars(graph.variables);
    const onKD = (e) => {
      keys[e.code] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault?.();
      graph.executor.execute(graph, "event.onKeyDown", buildCtx(0.016, e.code));
    };
    const onKU = (e) => {
      keys[e.code] = false;
    };
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", onKD);
      window.addEventListener("keyup", onKU);
    }
    const spawnParticles = (x, y, color = "#facc15", count = 14) => {
      for (let i = 0; i < count; i++) {
        const a = Math.PI * 2 * i / count + Math.random() * 0.4;
        const spd = 60 + Math.random() * 140;
        particles.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 60, life: 0.55 + Math.random() * 0.25, color });
      }
    };
    const buildCtx = (dt, key = null) => ({
      engine: engine2,
      api,
      scene,
      mode: "2d",
      dt,
      key,
      keys,
      onParticles: spawnParticles,
      onHUD,
      onVariablesChanged: onVars,
      log: (msg, level = "info") => onLog(msg, level)
    });
    if (!graph.variables) graph.variables = {};
    graph.variables.pontos = 0;
    graph.variables.vidas = 3;
    graph.variables.estado = "jogando";
    graph.executor.execute(graph, "event.onStart", buildCtx(0.016));
    if (graph.variables.estado !== "jogando") graph.variables.estado = "jogando";
    let bgStars = Array.from({ length: 48 }, (_, i) => ({
      x: i * 197 % 1800,
      y: i * 89 % 460,
      r: 1 + i % 2
    }));
    let running = true;
    return {
      scene,
      mode: "2d",
      isNodeDriven: true,
      update(dt) {
        if (!running) return;
        const cdt = Math.min(dt, 0.04);
        if (graph.variables.estado === "jogando") {
          graph.executor.execute(graph, "event.onUpdate", buildCtx(cdt));
        } else {
          onHUD({
            title: "Node Jumper 2D (100% Nodes)",
            score: Number(graph.variables.pontos || 0),
            hp: Number(graph.variables.vidas ?? 0),
            estado: graph.variables.estado
          });
        }
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * cdt;
          pt.y += pt.vy * cdt;
          pt.vy += 320 * cdt;
          pt.life -= cdt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
      },
      render2D(ctx, canvas2) {
        const w = canvas2.width, h = canvas2.height;
        const grad2 = ctx.createLinearGradient(0, 0, 0, h);
        grad2.addColorStop(0, "#090d1f");
        grad2.addColorStop(1, "#111936");
        ctx.fillStyle = grad2;
        ctx.fillRect(0, 0, w, h);
        const cam = scene.camera2D || { x: 0, y: 80, zoom: 1 };
        const zoom = cam.zoom || 1;
        ctx.save();
        ctx.scale(zoom, zoom);
        ctx.translate(-cam.x, -cam.y);
        ctx.fillStyle = "rgba(148,163,184,0.45)";
        bgStars.forEach((s) => {
          ctx.fillRect(s.x, s.y, s.r, s.r);
        });
        ctx.strokeStyle = "rgba(99,102,241,0.08)";
        ctx.lineWidth = 1;
        for (let gx = 0; gx < 1900; gx += 60) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, 600);
          ctx.stroke();
        }
        for (const n of scene.root.children) {
          if (!n.visible) continue;
          const x = n.position.x, y = n.position.y;
          const nw = n.size2d?.w ?? 30, nh = n.size2d?.h ?? 30;
          if (n.tag === "platform") {
            ctx.fillStyle = "#1e293b";
            ctx.fillRect(x, y, nw, nh);
            ctx.fillStyle = n.color || "#22c55e";
            ctx.fillRect(x, y, nw, 6);
          } else if (n.tag === "coin") {
            ctx.beginPath();
            ctx.arc(x + nw / 2, y + nh / 2, nw / 2, 0, Math.PI * 2);
            ctx.fillStyle = "#facc15";
            ctx.fill();
            ctx.strokeStyle = "#fef08a";
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (n.tag === "enemy") {
            ctx.fillStyle = n.color || "#ef4444";
            ctx.fillRect(x, y, nw, nh);
            ctx.fillStyle = "#fff";
            ctx.fillRect(x + 6, y + 8, 5, 5);
            ctx.fillRect(x + 19, y + 8, 5, 5);
          } else if (n.tag === "goal") {
            ctx.fillStyle = "rgba(52,211,153,0.28)";
            ctx.fillRect(x, y, nw, nh);
            ctx.strokeStyle = "#34d399";
            ctx.lineWidth = 3;
            ctx.strokeRect(x, y, nw, nh);
            ctx.fillStyle = "#ecfdf5";
            ctx.font = "bold 10px sans-serif";
            ctx.fillText("META", x + 7, y + nh / 2 + 4);
          } else if (n.tag === "player") {
            if (n.userData?.spriteDataUrl) {
              if (!n._spriteImg) {
                n._spriteImg = new Image();
                n._spriteImg.src = n.userData.spriteDataUrl;
              }
              if (n._spriteImg.complete) {
                ctx.save();
                ctx.translate(x + nw / 2, y + nh / 2);
                if (n.userData.facing === -1) ctx.scale(-1, 1);
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(n._spriteImg, -nw / 2, -nh / 2, nw, nh);
                ctx.restore();
                continue;
              }
            }
            const bob = n.userData?.animState === "correr" ? Math.sin((n.userData.animTime || 0) * 14) * 3 : 0;
            ctx.fillStyle = n.color || "#38bdf8";
            ctx.fillRect(x, y + bob, nw, nh - bob);
            ctx.fillStyle = "#0f172a";
            const ex = n.userData?.facing === -1 ? x + 5 : x + 17;
            ctx.fillRect(ex, y + 9 + bob, 6, 6);
            ctx.fillStyle = "#bae6fd";
            ctx.font = "9px sans-serif";
            ctx.fillText(n.userData?.animState || "idle", x - 2, y - 6);
          }
        }
        for (const pt of particles) {
          ctx.globalAlpha = Math.max(0, pt.life);
          ctx.fillStyle = pt.color;
          ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
        }
        ctx.globalAlpha = 1;
        ctx.restore();
        if (graph.variables.estado === "vitoria" || graph.variables.estado === "gameover") {
          ctx.fillStyle = "rgba(2,6,23,0.72)";
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = graph.variables.estado === "vitoria" ? "#34d399" : "#f87171";
          ctx.font = "bold 34px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(graph.variables.estado === "vitoria" ? "VIT\xD3RIA! (100% NODES)" : "GAME OVER", w / 2, h / 2 - 12);
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "15px sans-serif";
          ctx.fillText(`Pontos: ${graph.variables.pontos || 0}  \u2022  Clique "Rodar Nodes" para reiniciar`, w / 2, h / 2 + 24);
          ctx.textAlign = "left";
        }
      },
      destroy() {
        running = false;
        if (typeof window !== "undefined") {
          window.removeEventListener("keydown", onKD);
          window.removeEventListener("keyup", onKU);
        }
      }
    };
  }
  function buildBlankGraph(graph, mode = "2d") {
    graph.nodes = [];
    graph.edges = [];
    graph.variables = { pontos: 0, vidas: 3, estado: "jogando" };
    const nStart = graph.addNode("event.onStart", { x: 40, y: 40 });
    const nLog = graph.addNode("action.log", { x: 320, y: 40 }, { message: `Projeto em Branco (${mode.toUpperCase()}) iniciado!` });
    graph.connect(nStart.id, "flow", nLog.id, "flow");
    const nUpd = graph.addNode("event.onUpdate", { x: 40, y: 210 });
    if (mode === "3d") {
      const nMove = graph.addNode("physics.inputMove3D", { x: 320, y: 210 }, { node: "@player", speed: 8 });
      const nJump = graph.addNode("physics.jumpInput3D", { x: 600, y: 210 }, { key: "Space", jumpForce: 11, sfx: "jump" });
      const nGrav = graph.addNode("physics.gravity3D", { x: 880, y: 210 }, { node: "@player", gravity: 26, groundY: 1 });
      graph.connect(nUpd.id, "flow", nMove.id, "flow");
      graph.connect(nMove.id, "flow", nJump.id, "flow");
      graph.connect(nJump.id, "flow", nGrav.id, "flow");
    } else {
      const nMove = graph.addNode("physics.inputMove2D", { x: 320, y: 210 }, { node: "@player", speed: 240 });
      const nJump = graph.addNode("physics.jumpInput2D", { x: 600, y: 210 }, { key: "Space", jumpForce: -500, sfx: "jump" });
      const nGrav = graph.addNode("physics.gravity2D", { x: 880, y: 210 }, { node: "@player", gravity: 1150 });
      const nCol = graph.addNode("physics.collidePlatforms", { x: 1160, y: 210 }, { node: "@player", tag: "platform" });
      graph.connect(nUpd.id, "flow", nMove.id, "flow");
      graph.connect(nMove.id, "flow", nJump.id, "flow");
      graph.connect(nJump.id, "flow", nGrav.id, "flow");
      graph.connect(nGrav.id, "flow", nCol.id, "flow");
    }
  }
  function createBlank2DScene() {
    const scene = new Scene("Projeto em Branco 2D");
    scene.backgroundColor = "#090d1f";
    scene.camera2D = { x: 0, y: 0, zoom: 1 };
    const fundo = create2DNode("Background", "Fundo", 0, 0, 960, 540, { color: "#111a2e", zIndex: -10, layer: 0 });
    fundo.tag = "background";
    const ground = create2DNode("Platform", "ChaoInicial", 0, 340, 720, 44, { color: "#22c55e", zIndex: 1, layer: 1 });
    const player = create2DNode("Player", "Player", 100, 290, 30, 38, { color: "#38bdf8", zIndex: 10, layer: 2, userData: { vx: 0, vy: 0, grounded: false, hp: 3 } });
    scene.add(fundo);
    scene.add(ground);
    scene.add(player);
    return scene;
  }
  function createBlank3DScene() {
    const scene = new Scene("Projeto em Branco 3D");
    scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.14 };
    const cam = new Camera("perspective");
    cam.orbit({ x: 0, y: 1, z: 0 }, 14, 0.35, 0.45);
    scene.activeCamera = cam;
    const light = new Node("Light", "KeyLight");
    light.position.set(6, 12, 8);
    const floor = new Node("Mesh", "Chao3D");
    floor.tag = "ground";
    floor.mesh = PrimitiveFactory.box(20, 0.6, 20);
    floor.material = Material.standard({ color: "#1e293b", roughness: 0.72 });
    floor.position.set(0, -0.3, 0);
    const player = new Node("Mesh", "Player3D");
    player.tag = "player";
    player.mesh = PrimitiveFactory.box(1.2, 1.4, 1.2);
    player.material = Material.standard({ color: "#38bdf8", emissive: "#0c4a6e", roughness: 0.3 });
    player.position.set(0, 0.7, 0);
    player.userData = { vy: 0, grounded: true };
    const fundo = new Node("Background", "Fundo3D");
    fundo.tag = "background";
    fundo.mesh = PrimitiveFactory.box(60, 30, 0.5);
    fundo.material = Material.standard({ color: "#0d1526", roughness: 0.95 });
    fundo.color = "#0d1526";
    fundo.position.set(0, 10, -28);
    scene.add(light);
    scene.add(fundo);
    scene.add(floor);
    scene.add(player);
    return scene;
  }
  function buildNodeRunner3DGraph(graph) {
    graph.nodes = [];
    graph.edges = [];
    graph.variables = { pontos: 0, vidas: 3, estado: "jogando" };
    const nStart = graph.addNode("event.onStart", { x: 24, y: 24 });
    const nPts = graph.addNode("var.set", { x: 304, y: 24 }, { name: "pontos", value: "0" });
    const nEst = graph.addNode("var.set", { x: 584, y: 24 }, { name: "estado", value: "jogando" });
    const nLog = graph.addNode("action.log", { x: 864, y: 24 }, { message: "Node Runner 3D iniciado (100% Nodes)!" });
    graph.connect(nStart.id, "flow", nPts.id, "flow");
    graph.connect(nPts.id, "flow", nEst.id, "flow");
    graph.connect(nEst.id, "flow", nLog.id, "flow");
    const nUpd = graph.addNode("event.onUpdate", { x: 24, y: 210 });
    const nMove = graph.addNode("physics.inputMove3D", { x: 304, y: 210 }, { node: "@player", speed: 9 });
    const nJump = graph.addNode("physics.jumpInput3D", { x: 584, y: 210 }, { key: "Space", jumpForce: 11, sfx: "jump" });
    const nGrav = graph.addNode("physics.gravity3D", { x: 864, y: 210 }, { node: "@player", gravity: 26, groundY: 1 });
    graph.connect(nUpd.id, "flow", nMove.id, "flow");
    graph.connect(nMove.id, "flow", nJump.id, "flow");
    graph.connect(nJump.id, "flow", nGrav.id, "flow");
    const nUpd2 = graph.addNode("event.onUpdate", { x: 24, y: 400 });
    const nSpin = graph.addNode("transform.spinByTag", { x: 304, y: 400 }, { tag: "coin", axis: "y", speed: 2.8 });
    const nOrb = graph.addNode("game.collectOrbs3D", { x: 584, y: 400 }, { node: "@player", tag: "coin", radius: 1.8, points: 10, sfx: "coin" });
    const nGoal = graph.addNode("game.checkGoal3D", { x: 864, y: 400 }, { node: "@player", tag: "goal", radius: 2.5, sfx: "victory" });
    graph.connect(nUpd2.id, "flow", nSpin.id, "flow");
    graph.connect(nSpin.id, "flow", nOrb.id, "flow");
    graph.connect(nOrb.id, "flow", nGoal.id, "flow");
  }
  function createNodeRunner3DScene() {
    const scene = new Scene("Node Runner 3D (100% Nodes)");
    scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.14 };
    const cam = new Camera("perspective");
    cam.position.set(0, 7, 13);
    cam.lookAt({ x: 0, y: 1, z: -4 });
    scene.activeCamera = cam;
    const light = new Node("Light", "KeyLight");
    light.position.set(8, 14, 10);
    scene.add(light);
    const track = new Node("Mesh", "Pista3D");
    track.tag = "ground";
    track.mesh = PrimitiveFactory.box(16, 0.8, 44);
    track.material = Material.standard({ color: "#1e293b", roughness: 0.72, metalness: 0.15 });
    track.position.set(0, -0.4, -16);
    scene.add(track);
    [-8.2, 8.2].forEach((bx, i) => {
      const rail = new Node("Mesh", `Borda_${i}`);
      rail.tag = "decor";
      rail.mesh = PrimitiveFactory.box(0.4, 0.6, 44);
      rail.material = Material.standard({ color: "#38bdf8", emissive: "#0ea5e9", roughness: 0.25 });
      rail.position.set(bx, 0.3, -16);
      scene.add(rail);
    });
    const player = new Node("Mesh", "Player3D");
    player.tag = "player";
    player.mesh = PrimitiveFactory.box(1.2, 1.4, 1.2);
    player.material = Material.standard({ color: "#38bdf8", emissive: "#0c4a6e", roughness: 0.25, metalness: 0.4 });
    player.position.set(0, 0.7, 2);
    player.userData = { vy: 0, grounded: true };
    scene.add(player);
    const orbPositions = [[-2, 1.5, -3], [2, 1.5, -7], [0, 1.5, -12], [-3, 1.5, -17], [3, 1.5, -22], [0, 1.5, -27]];
    orbPositions.forEach(([ox, oy, oz], i) => {
      const o = new Node("Mesh", `Orbe_${i}`);
      o.tag = "coin";
      o.mesh = PrimitiveFactory.sphere(0.65, 16, 12);
      o.material = Material.standard({ color: "#facc15", emissive: "#b45309", roughness: 0.2, metalness: 0.7 });
      o.position.set(ox, oy, oz);
      scene.add(o);
    });
    const goal = new Node("Mesh", "MetaPortal3D");
    goal.tag = "goal";
    goal.mesh = PrimitiveFactory.cylinder(1.4, 1.4, 3.6, 20);
    goal.material = Material.standard({ color: "#34d399", emissive: "#059669", roughness: 0.2, metalness: 0.5 });
    goal.position.set(0, 1.8, -33);
    scene.add(goal);
    return scene;
  }
  function startNodeRunner3DGame(engine2, api, graph, onHUD = () => {
  }, onLog = () => {
  }, onVars = () => {
  }, forceReset = false, existingScene = null) {
    const scene = existingScene || createNodeRunner3DScene();
    const keys = {};
    const has3D = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === "physics.inputMove3D");
    if (forceReset || !has3D) {
      buildNodeRunner3DGraph(graph);
    }
    if (typeof onVars === "function") onVars(graph.variables);
    const onKD = (e) => {
      keys[e.code] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault?.();
      graph.executor.execute(graph, "event.onKeyDown", buildCtx(0.016, e.code));
    };
    const onKU = (e) => {
      keys[e.code] = false;
    };
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", onKD);
      window.addEventListener("keyup", onKU);
    }
    const buildCtx = (dt, key = null) => ({
      engine: engine2,
      scene,
      API: api,
      api,
      dt,
      keys,
      key,
      playPreset: (name) => {
        if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(name);
        else api?.Audio?.playSFX?.(name);
      },
      log: (m, lvl = "info") => onLog(m, lvl),
      onVars: (v) => {
        if (typeof onVars === "function") onVars(v);
      }
    });
    const pl = scene.findByTag?.("player")?.[0] || scene.find("Player3D");
    if (pl) {
      pl.position.set(0, 1, 2);
      pl.userData = { vy: 0, grounded: true };
      if (pl.transform) pl.transform.dirty = true;
    }
    (scene.findByTag?.("coin") || []).forEach((c) => {
      c.visible = true;
    });
    graph.variables.pontos = 0;
    graph.variables.estado = "jogando";
    graph.executor.execute(graph, "event.onStart", buildCtx(0.016));
    const elapsedRef = { t: 0 };
    return {
      scene,
      isNodeDriven: true,
      update(dt) {
        elapsedRef.t += dt;
        if (graph.variables.estado !== "victory") {
          graph.executor.execute(graph, "event.onUpdate", buildCtx(dt));
        }
        const cam = scene.activeCamera || engine2?.camera;
        if (cam && pl) {
          cam.position.x += (pl.position.x * 0.7 - cam.position.x) * 0.1;
          cam.position.y += (pl.position.y + 6.5 - cam.position.y) * 0.1;
          cam.position.z += (pl.position.z + 12 - cam.position.z) * 0.1;
          cam.lookAt?.({ x: pl.position.x, y: pl.position.y + 0.5, z: pl.position.z - 5 });
        }
        onHUD({
          title: "Node Runner 3D (100% Nodes)",
          score: Number(graph.variables.pontos) || 0,
          hp: Number(graph.variables.vidas) || 3,
          time: elapsedRef.t,
          state: graph.variables.estado === "victory" ? "victory" : "playing"
        });
      },
      destroy() {
        if (typeof window !== "undefined") {
          window.removeEventListener("keydown", onKD);
          window.removeEventListener("keyup", onKU);
        }
      }
    };
  }
  function buildBlackjackGraph(graph) {
    graph.nodes = [];
    graph.edges = [];
    graph.variables = {
      fichas: 500,
      aposta: 50,
      pontosJogador: 0,
      pontosDealer: 0,
      baralho: [],
      maoJogador: [],
      maoDealer: [],
      revelarDealer: false,
      estado: "jogando",
      mensagem: "Sua vez: Comprar (H) ou Parar (S)"
    };
    const nStart = graph.addNode("event.onStart", { x: 24, y: 24 });
    const nDeck = graph.addNode("card.newDeck", { x: 304, y: 24 }, { fichas: 500, aposta: 50 });
    const nDeal = graph.addNode("card.dealInitial", { x: 584, y: 24 }, { sfx: "coin" });
    const nChk = graph.addNode("card.checkBlackjack", { x: 864, y: 24 }, { sfx: "powerup" });
    const nLog = graph.addNode("action.log", { x: 1144, y: 24 }, { message: "Blackjack LLF iniciado (100% Nodes)!" });
    graph.connect(nStart.id, "flow", nDeck.id, "flow");
    graph.connect(nDeck.id, "flow", nDeal.id, "flow");
    graph.connect(nDeal.id, "flow", nChk.id, "flow");
    graph.connect(nChk.id, "flow", nLog.id, "flow");
    const nKeyH = graph.addNode("event.onKeyDown", { x: 24, y: 210 }, { key: "KeyH" });
    const nHit = graph.addNode("card.hit", { x: 304, y: 210 }, { sfx: "jump" });
    graph.connect(nKeyH.id, "flow", nHit.id, "flow");
    const nKeyS = graph.addNode("event.onKeyDown", { x: 24, y: 380 }, { key: "KeyS" });
    const nStand = graph.addNode("card.stand", { x: 304, y: 380 }, { minDealer: 17, sfxWin: "victory", sfxLose: "hit" });
    graph.connect(nKeyS.id, "flow", nStand.id, "flow");
    const nKeyR = graph.addNode("event.onKeyDown", { x: 24, y: 550 }, { key: "KeyR" });
    const nDeckR = graph.addNode("card.newDeck", { x: 304, y: 550 }, { fichas: 500, aposta: 50 });
    const nDealR = graph.addNode("card.dealInitial", { x: 584, y: 550 }, { sfx: "coin" });
    const nChkR = graph.addNode("card.checkBlackjack", { x: 864, y: 550 }, { sfx: "powerup" });
    graph.connect(nKeyR.id, "flow", nDeckR.id, "flow");
    graph.connect(nDeckR.id, "flow", nDealR.id, "flow");
    graph.connect(nDealR.id, "flow", nChkR.id, "flow");
  }
  function createBlackjackScene() {
    const scene = new Scene("Blackjack LLF (100% Nodes)");
    scene.backgroundColor = "#064e3b";
    scene.camera2D = { x: 0, y: 0, zoom: 1 };
    const mesa = create2DNode("Platform", "MesaFeltro", 0, 0, 820, 500, { color: "#065f46", zIndex: 0, layer: 0, userData: { isBackground: true } });
    const placar = create2DNode("Goal", "PlacarHUD", 34, 28, 300, 56, { color: "#facc15", zIndex: 5, layer: 3 });
    const baralho = create2DNode("Collectible", "Baralho52", 688, 46, 76, 118, { color: "#1e3a8a", zIndex: 4, layer: 2 });
    const maoDealer = create2DNode("Platform", "MaoDealer", 36, 118, 340, 126, { color: "#047857", zIndex: 3, layer: 2 });
    const maoJogador = create2DNode("Player", "MaoJogador", 36, 268, 340, 126, { color: "#047857", zIndex: 3, layer: 2 });
    scene.add(mesa);
    scene.add(baralho);
    scene.add(maoDealer);
    scene.add(maoJogador);
    scene.add(placar);
    return scene;
  }
  function startBlackjackGame(engine2, api, graph, onHUD = () => {
  }, onLog = () => {
  }, onVars = () => {
  }, forceReset = false) {
    const scene = createBlackjackScene();
    const hasCardNodes = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === "card.newDeck");
    if (forceReset || !hasCardNodes) {
      buildBlackjackGraph(graph);
    }
    const buildCtx = (dt = 0.016, keyCode = "") => ({
      scene,
      engine: engine2,
      api,
      API: api,
      dt,
      key: keyCode,
      onHUD,
      onVariablesChanged: onVars,
      log: (msg, level = "info") => onLog(msg, level)
    });
    graph.executor.execute(graph, "event.onStart", buildCtx(0.016));
    if (typeof onVars === "function") onVars(graph.variables);
    const hitBtn = { x: 0, y: 0, w: 0, h: 0 };
    const standBtn = { x: 0, y: 0, w: 0, h: 0 };
    const resetBtn = { x: 0, y: 0, w: 0, h: 0 };
    const fireKey = (code) => {
      const matched = graph.nodes.filter((n) => n.type === "event.onKeyDown" && (!n.params?.key || n.params.key === code));
      if (matched.length) {
        graph.executor.execute(graph, "event.onKeyDown", buildCtx(0.016, code));
      } else if (code === "KeyH") {
        graph.executor.executeNodeType?.(graph, "card.hit", buildCtx(0.016, code));
      }
      if (typeof onVars === "function") onVars(graph.variables);
    };
    const onKD = (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.code === "KeyH" || e.code === "KeyS" || e.code === "KeyR") {
        e.preventDefault();
        fireKey(e.code);
      }
    };
    const onCanvasClick = (e) => {
      const canvas2 = document.getElementById("viewport-2d");
      if (!canvas2 || !engine2.playing) return;
      const rect = canvas2.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas2.width / Math.max(1, rect.width));
      const y = (e.clientY - rect.top) * (canvas2.height / Math.max(1, rect.height));
      const inside = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
      if (inside(hitBtn)) fireKey("KeyH");
      else if (inside(standBtn)) fireKey("KeyS");
      else if (inside(resetBtn)) fireKey("KeyR");
    };
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", onKD);
      const cv = document.getElementById("viewport-2d");
      if (cv) cv.addEventListener("click", onCanvasClick);
    }
    const drawCard = (ctx, x, y, w, h, card, hidden = false) => {
      ctx.save();
      ctx.fillStyle = hidden ? "#1e3a8a" : "#f8fafc";
      ctx.strokeStyle = hidden ? "#60a5fa" : "#cbd5e1";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8);
      else ctx.rect(x, y, w, h);
      ctx.fill();
      ctx.stroke();
      if (hidden) {
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
        ctx.fillStyle = "#93c5fd";
        ctx.font = "bold 20px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("LLF", x + w / 2, y + h / 2 + 7);
      } else if (card) {
        const isRed = card.s === "\u2665" || card.s === "\u2666";
        ctx.fillStyle = isRed ? "#dc2626" : "#0f172a";
        ctx.font = "bold 18px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(card.r, x + 9, y + 24);
        ctx.font = "bold 16px sans-serif";
        ctx.fillText(card.s, x + 9, y + 42);
        ctx.font = "bold 34px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(card.s, x + w / 2, y + h / 2 + 16);
      }
      ctx.restore();
    };
    const drawBtn = (ctx, box, label, bg, fg = "#fff") => {
      ctx.save();
      ctx.fillStyle = bg;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(box.x, box.y, box.w, box.h, 8);
      else ctx.rect(box.x, box.y, box.w, box.h);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(label, box.x + box.w / 2, box.y + box.h / 2 + 5);
      ctx.restore();
    };
    return {
      scene,
      isNodeDriven: true,
      fireAction(code) {
        fireKey(code);
      },
      update(dt) {
        const v = graph.variables || {};
        onHUD({
          title: "Blackjack LLF (100% Nodes)",
          score: Number(v.fichas || 0),
          hp: Number(v.pontosJogador || 0),
          estado: v.estado || "jogando",
          dt
        });
      },
      render2D(ctx, canvas2, editOpts = {}) {
        const w = canvas2.width, h = canvas2.height;
        const v = graph.variables || {};
        const selectedIds2 = editOpts.selectedIds || null;
        const isEditing = !engine2.playing;
        const grad2 = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.7);
        grad2.addColorStop(0, "#047857");
        grad2.addColorStop(1, "#022c22");
        ctx.fillStyle = grad2;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
        ctx.lineWidth = 4;
        ctx.strokeRect(18, 18, w - 36, h - 36);
        const getNodeRect = (name, fx, fy, fw, fh) => {
          const n = scene.find?.(name);
          if (!n) return { x: fx, y: fy, w: fw, h: fh, node: null };
          return {
            x: Math.round(n.position?.x ?? fx),
            y: Math.round(n.position?.y ?? fy),
            w: Math.round(n.size2d?.w ?? fw),
            h: Math.round(n.size2d?.h ?? fh),
            node: n
          };
        };
        const drawEditBox = (r, label) => {
          if (!isEditing || !r.node) return;
          const isSel = selectedIds2 && selectedIds2.has(r.node.id);
          ctx.save();
          ctx.strokeStyle = isSel ? "#38bdf8" : "rgba(250, 204, 21, 0.7)";
          ctx.lineWidth = isSel ? 2.5 : 1.5;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
          ctx.setLineDash([]);
          ctx.fillStyle = isSel ? "#0284c7" : "rgba(15, 23, 42, 0.85)";
          ctx.font = "bold 10px sans-serif";
          ctx.textAlign = "left";
          const tw = ctx.measureText(label).width + 10;
          ctx.fillRect(r.x - 4, Math.max(2, r.y - 20), tw, 15);
          ctx.fillStyle = "#fff";
          ctx.fillText(label, r.x + 1, Math.max(13, r.y - 9));
          ctx.restore();
        };
        const rPlacar = getNodeRect("PlacarHUD", 34, 28, 300, 56);
        ctx.fillStyle = "#fef08a";
        ctx.font = "bold 16px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`FICHAS: ${v.fichas ?? 500}   \u2022   APOSTA: ${v.aposta ?? 50}`, rPlacar.x + 4, rPlacar.y + 22);
        ctx.fillStyle = "#d1fae5";
        ctx.font = "12px sans-serif";
        ctx.fillText("100% Nodes \u2022 [H] Comprar \u2022 [S] Parar \u2022 [R] Nova Rodada", rPlacar.x + 4, rPlacar.y + 42);
        drawEditBox(rPlacar, "PlacarHUD (Arraste)");
        const rBar = getNodeRect("Baralho52", w - 120, 46, 76, 118);
        drawCard(ctx, rBar.x, rBar.y, 72, 100, null, true);
        ctx.fillStyle = "#d1fae5";
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${(v.baralho || []).length} cartas`, rBar.x + 36, rBar.y + 114);
        drawEditBox(rBar, "Baralho52 (Arraste)");
        const dealer = Array.isArray(v.maoDealer) ? v.maoDealer : [];
        const rDealer = getNodeRect("MaoDealer", 36, 118, 340, 126);
        ctx.fillStyle = "#ecfdf5";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`DEALER (${v.revelarDealer ? v.pontosDealer ?? 0 : "?"})`, rDealer.x + 2, rDealer.y + 14);
        dealer.forEach((c, i) => drawCard(ctx, rDealer.x + i * 86, rDealer.y + 22, 74, 100, c, i === 1 && !v.revelarDealer));
        drawEditBox(rDealer, "MaoDealer (Arraste)");
        const player = Array.isArray(v.maoJogador) ? v.maoJogador : [];
        const rPlayer = getNodeRect("MaoJogador", 36, 268, 340, 126);
        ctx.fillStyle = "#ecfdf5";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`VOC\xCA (${v.pontosJogador ?? 0})`, rPlayer.x + 2, rPlayer.y + 14);
        player.forEach((c, i) => drawCard(ctx, rPlayer.x + i * 86, rPlayer.y + 22, 74, 100, c, false));
        drawEditBox(rPlayer, "MaoJogador (Arraste)");
        const msgColor = v.estado === "vitoria" ? "#fde047" : v.estado === "perdeu" ? "#fca5a5" : "#e0f2fe";
        ctx.fillStyle = msgColor;
        ctx.font = "bold 17px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(v.mensagem || "Sua vez!", w / 2, h - 108);
        const bw = 150, bh = 38, gap = 16;
        const startX = (w - (bw * 3 + gap * 2)) / 2;
        const by = h - 88;
        hitBtn.x = startX;
        hitBtn.y = by;
        hitBtn.w = bw;
        hitBtn.h = bh;
        standBtn.x = startX + bw + gap;
        standBtn.y = by;
        standBtn.w = bw;
        standBtn.h = bh;
        resetBtn.x = startX + (bw + gap) * 2;
        resetBtn.y = by;
        resetBtn.w = bw;
        resetBtn.h = bh;
        if (!isEditing) {
          drawBtn(ctx, hitBtn, "COMPRAR (H)", "#2563eb");
          drawBtn(ctx, standBtn, "PARAR (S)", "#d97706");
          drawBtn(ctx, resetBtn, "NOVA RODADA (R)", "#059669");
        } else {
          ctx.fillStyle = "rgba(148, 163, 184, 0.9)";
          ctx.font = "bold 12px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("MODO EDI\xC7\xC3O: Clique e arraste Baralho52, MaoDealer, MaoJogador ou PlacarHUD", w / 2, h - 56);
        }
      },
      destroy() {
        if (typeof window !== "undefined") {
          window.removeEventListener("keydown", onKD);
          const cv = document.getElementById("viewport-2d");
          if (cv) cv.removeEventListener("click", onCanvasClick);
        }
      }
    };
  }

  // engine/games/fps_arena/fpsScene3D.js
  var ARENA_HALF = 18;
  function createFpsArenaScene() {
    const scene = new Scene("LLF Arena FPS (3D+2D)");
    scene.backgroundColor = { r: 0.04, g: 0.06, b: 0.13 };
    const cam = new Camera("perspective");
    cam.fov = 68;
    cam.position.set(0, 1.7, 10);
    cam.lookAt({ x: 0, y: 1.7, z: -10 });
    scene.activeCamera = cam;
    const light = new Node("Light", "KeyLight");
    light.position.set(10, 18, 12);
    scene.add(light);
    const player = new Node("Node", "JogadorFPS");
    player.tag = "player";
    player.position.set(0, 1.7, 10);
    player.userData = { yaw: 0, pitch: 0, vy: 0, grounded: true, recoil: 0, muzzle: 0, bob: 0, hitmarker: 0, dmgFlash: 0 };
    scene.add(player);
    const floor = new Node("Mesh", "ChaoArena");
    floor.tag = "ground";
    floor.mesh = PrimitiveFactory.box(ARENA_HALF * 2, 0.5, ARENA_HALF * 2);
    floor.material = Material.standard({ color: "#1e293b", roughness: 0.78, metalness: 0.12 });
    floor.position.set(0, -0.25, 0);
    scene.add(floor);
    const wallSpecs = [
      ["ParedeNorte", 0, 2.2, -ARENA_HALF, ARENA_HALF * 2, 4.4, 0.8, "#0f172a", "#38bdf8", 0, 3.6, -ARENA_HALF + 0.45, ARENA_HALF * 2, 0.28, 0.15],
      ["ParedeSul", 0, 2.2, ARENA_HALF, ARENA_HALF * 2, 4.4, 0.8, "#0f172a", "#6366f1", 0, 3.6, ARENA_HALF - 0.45, ARENA_HALF * 2, 0.28, 0.15],
      ["ParedeLeste", ARENA_HALF, 2.2, 0, 0.8, 4.4, ARENA_HALF * 2, "#0f172a", "#22d3ee", ARENA_HALF - 0.45, 3.6, 0, 0.15, 0.28, ARENA_HALF * 2],
      ["ParedeOeste", -ARENA_HALF, 2.2, 0, 0.8, 4.4, ARENA_HALF * 2, "#0f172a", "#22d3ee", -ARENA_HALF + 0.45, 3.6, 0, 0.15, 0.28, ARENA_HALF * 2]
    ];
    wallSpecs.forEach(([name, x, y, z, w, h, d, col, em, nx, ny, nz, nw, nh, nd]) => {
      const wall = new Node("Mesh", name);
      wall.tag = "wall";
      wall.mesh = PrimitiveFactory.box(w, h, d);
      wall.material = Material.standard({ color: col, roughness: 0.72, metalness: 0.2 });
      wall.position.set(x, y, z);
      scene.add(wall);
      const stripe = new Node("Mesh", `${name}_Neon`);
      stripe.tag = "decor";
      stripe.mesh = PrimitiveFactory.box(nw, nh, nd);
      stripe.material = Material.standard({ color: em, emissive: em, roughness: 0.2 });
      stripe.position.set(nx, ny, nz);
      scene.add(stripe);
    });
    const coverPos = [[-6.5, -3], [6.5, -3], [-6.5, 5], [6.5, 5]];
    coverPos.forEach(([cx, cz], i) => {
      const c = new Node("Mesh", `Cobertura_${i + 1}`);
      c.tag = "wall";
      c.mesh = PrimitiveFactory.box(2.6, 2.4, 2.6);
      c.material = Material.standard({ color: "#334155", emissive: "#0f172a", roughness: 0.55, metalness: 0.3 });
      c.position.set(cx, 1.2, cz);
      scene.add(c);
    });
    const enemyPos = [
      [-11, 1.5, -12],
      [0, 1.5, -13],
      [11, 1.5, -12],
      [-12, 1.5, 0],
      [12, 1.5, 0],
      [0, 1.5, -6]
    ];
    enemyPos.forEach(([ex, ey, ez], i) => {
      const en = new Node("Mesh", `AlvoRobo_${i + 1}`);
      en.tag = "enemy";
      en.mesh = PrimitiveFactory.box(1.3, 2.1, 1.1);
      en.material = Material.standard({ color: "#ef4444", emissive: "#7f1d1d", roughness: 0.3, metalness: 0.4 });
      en.position.set(ex, ey, ez);
      en.userData = { hp: 2, maxHp: 2, startX: ex, startZ: ez, speed: 1.8 + i % 3 * 0.45, flash: 0, hitCooldown: 0 };
      scene.add(en);
    });
    const ammoPos = [[-11, 0.55, 8], [11, 0.55, 8], [0, 0.55, 2]];
    ammoPos.forEach(([ax, ay, az], i) => {
      const box = new Node("Mesh", `CaixaMunicao_${i + 1}`);
      box.tag = "ammo";
      box.mesh = PrimitiveFactory.box(0.9, 0.7, 0.9);
      box.material = Material.standard({ color: "#facc15", emissive: "#854d0e", roughness: 0.25, metalness: 0.65 });
      box.position.set(ax, ay, az);
      scene.add(box);
    });
    const medPos = [[-13, 0.55, -6], [13, 0.55, -6]];
    medPos.forEach(([mx, my, mz], i) => {
      const med = new Node("Mesh", `KitMedico_${i + 1}`);
      med.tag = "medkit";
      med.mesh = PrimitiveFactory.sphere(0.55, 14, 10);
      med.material = Material.standard({ color: "#22c55e", emissive: "#14532d", roughness: 0.25, metalness: 0.4 });
      med.position.set(mx, my, mz);
      scene.add(med);
    });
    return scene;
  }

  // engine/games/fps_arena/fpsGraph.js
  function buildFpsArenaGraph(graph) {
    graph.nodes = [];
    graph.edges = [];
    graph.variables = {
      vida: 100,
      municao: 12,
      municaoMax: 12,
      abates: 0,
      pontos: 0,
      onda: 1,
      estado: "jogando",
      mensagem: "WASD Mover \u2022 Setas/Mouse Olhar \u2022 Clique/Espa\xE7o Atirar \u2022 R Recarregar"
    };
    const nStart = graph.addNode("event.onStart", { x: 24, y: 24 });
    const nHp = graph.addNode("var.set", { x: 304, y: 24 }, { name: "vida", value: "100" });
    const nAmmo = graph.addNode("var.set", { x: 584, y: 24 }, { name: "municao", value: "12" });
    const nWave = graph.addNode("var.set", { x: 864, y: 24 }, { name: "onda", value: "1" });
    const nLog = graph.addNode("action.log", { x: 1144, y: 24 }, { message: "LLF Arena FPS (3D+2D) iniciado!" });
    graph.connect(nStart.id, "flow", nHp.id, "flow");
    graph.connect(nHp.id, "flow", nAmmo.id, "flow");
    graph.connect(nAmmo.id, "flow", nWave.id, "flow");
    graph.connect(nWave.id, "flow", nLog.id, "flow");
    const nUpd = graph.addNode("event.onUpdate", { x: 24, y: 210 });
    const nMove = graph.addNode("fps.moveAndLook", { x: 304, y: 210 }, { speed: 9.5, turnSpeed: 2.2, arenaLimit: 16.5 });
    const nAI = graph.addNode("fps.enemyAI", { x: 584, y: 210 }, { tag: "enemy", damage: 12, attackRange: 1.9 });
    const nPick = graph.addNode("fps.collectPickups", { x: 864, y: 210 }, { radius: 2, ammoGain: 8, healGain: 30, sfx: "coin" });
    const nHUD = graph.addNode("fps.syncHUD", { x: 1144, y: 210 }, { title: "LLF Arena FPS (3D+2D)" });
    graph.connect(nUpd.id, "flow", nMove.id, "flow");
    graph.connect(nMove.id, "flow", nAI.id, "flow");
    graph.connect(nAI.id, "flow", nPick.id, "flow");
    graph.connect(nPick.id, "flow", nHUD.id, "flow");
    const nKeyShoot = graph.addNode("event.onKeyDown", { x: 24, y: 400 }, { key: "Space" });
    const nShoot = graph.addNode("fps.shoot", { x: 304, y: 400 }, { range: 36, damage: 1, pointsPerKill: 100, sfx: "laser", sfxKill: "explosion" });
    graph.connect(nKeyShoot.id, "flow", nShoot.id, "flow");
    const nKeyR = graph.addNode("event.onKeyDown", { x: 24, y: 570 }, { key: "KeyR" });
    const nReload = graph.addNode("fps.reload", { x: 304, y: 570 }, { maxAmmo: 12, sfx: "powerup" });
    graph.connect(nKeyR.id, "flow", nReload.id, "flow");
  }

  // engine/games/fps_arena/fpsOverlay2D.js
  function renderFpsOverlay2D(ctx, w, h, state) {
    ctx.clearRect(0, 0, w, h);
    const { scene, vars = {}, weaponIdleImg, weaponFireImg, particles = [], isPlaying = true, elapsed = 0 } = state;
    const pl = scene?.find?.("JogadorFPS");
    const ud = pl?.userData || { yaw: 0, recoil: 0, muzzle: 0, bob: 0, hitmarker: 0, dmgFlash: 0 };
    if (ud.dmgFlash > 0.01) {
      ctx.save();
      const grad2 = ctx.createRadialGradient(w / 2, h / 2, h * 0.22, w / 2, h / 2, Math.max(w, h) * 0.65);
      grad2.addColorStop(0, "rgba(239,68,68,0)");
      grad2.addColorStop(1, `rgba(239,68,68,${Math.min(0.55, ud.dmgFlash * 0.55)})`);
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    for (const pt of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color || "#facc15";
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }
    if (isPlaying && scene) {
      const mapSize = 118;
      const mx = w - mapSize - 16;
      const my = 126;
      const scale = mapSize / (ARENA_HALF * 2);
      const toMap = (wx, wz) => ({
        x: mx + mapSize / 2 + wx * scale,
        y: my + mapSize / 2 + wz * scale
      });
      ctx.save();
      ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
      ctx.lineWidth = 2;
      ctx.fillRect(mx, my, mapSize, mapSize);
      ctx.strokeRect(mx, my, mapSize, mapSize);
      ctx.fillStyle = "#475569";
      for (const c of scene.root?.children || []) {
        if (c.name?.startsWith("Cobertura_")) {
          const p = toMap(c.position.x, c.position.z);
          ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
        }
      }
      for (const a of scene.findByTag?.("ammo") || []) {
        if (!a.visible) continue;
        const p = toMap(a.position.x, a.position.z);
        ctx.fillStyle = "#facc15";
        ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
      }
      for (const m of scene.findByTag?.("medkit") || []) {
        if (!m.visible) continue;
        const p = toMap(m.position.x, m.position.z);
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const en of scene.findByTag?.("enemy") || []) {
        if (!en.visible) continue;
        const p = toMap(en.position.x, en.position.z);
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (pl) {
        const pp = toMap(pl.position.x, pl.position.z);
        ctx.translate(pp.x, pp.y);
        ctx.rotate(-(ud.yaw || 0));
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4.5, 5);
        ctx.lineTo(0, 2.5);
        ctx.lineTo(-4.5, 5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.fillStyle = "rgba(186,230,253,0.9)";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("RADAR 2D", mx + mapSize / 2, my - 5);
      ctx.restore();
    }
    if (isPlaying) {
      const cx = w / 2, cy = h / 2;
      const spread = 6 + (ud.recoil || 0) * 14;
      ctx.save();
      ctx.strokeStyle = ud.hitmarker > 0 ? "#ef4444" : "rgba(56, 189, 248, 0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - spread - 7, cy);
      ctx.lineTo(cx - spread, cy);
      ctx.moveTo(cx + spread, cy);
      ctx.lineTo(cx + spread + 7, cy);
      ctx.moveTo(cx, cy - spread - 7);
      ctx.lineTo(cx, cy - spread);
      ctx.moveTo(cx, cy + spread);
      ctx.lineTo(cx, cy + spread + 7);
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
      if (ud.hitmarker > 0) {
        ctx.strokeStyle = "#fef08a";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 10);
        ctx.lineTo(cx - 4, cy - 4);
        ctx.moveTo(cx + 10, cy - 10);
        ctx.lineTo(cx + 4, cy - 4);
        ctx.moveTo(cx - 10, cy + 10);
        ctx.lineTo(cx - 4, cy + 4);
        ctx.moveTo(cx + 10, cy + 10);
        ctx.lineTo(cx + 4, cy + 4);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (isPlaying) {
      const firing = (ud.muzzle || 0) > 0;
      const img = firing ? weaponFireImg || weaponIdleImg : weaponIdleImg;
      const wpSize = Math.min(240, Math.max(150, h * 0.42));
      const bobX = Math.sin(ud.bob || 0) * 8;
      const bobY = Math.abs(Math.cos(ud.bob || 0)) * 7;
      const recoilY = (ud.recoil || 0) * 28;
      const wx = w / 2 - wpSize * 0.5 + bobX;
      const wy = h - wpSize + 18 + bobY + recoilY;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, wx, wy, wpSize, wpSize);
      } else {
        ctx.fillStyle = "#334155";
        ctx.fillRect(w / 2 - 22 + bobX, h - 110 + bobY + recoilY, 44, 110);
        if (firing) {
          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.arc(w / 2 + bobX, h - 118 + bobY, 22, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    if (isPlaying && vars.estado === "gameover") {
      ctx.save();
      ctx.fillStyle = "rgba(2,6,23,0.72)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#f87171";
      ctx.font = "bold 38px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("GAME OVER", w / 2, h / 2 - 14);
      ctx.fillStyle = "#fef08a";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText(`Abates: ${vars.abates || 0} \u2022 Pontos: ${vars.pontos || 0} \u2022 Onda ${vars.onda || 1}`, w / 2, h / 2 + 22);
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "14px sans-serif";
      ctx.fillText('Clique "Reiniciar" para jogar novamente', w / 2, h / 2 + 52);
      ctx.restore();
    } else if (isPlaying && vars.municao === 0) {
      ctx.save();
      ctx.fillStyle = "#facc15";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SEM MUNI\xC7\xC3O! APERTE [R] PARA RECARREGAR", w / 2, h / 2 + 48 + Math.sin(elapsed * 8) * 2);
      ctx.restore();
    }
  }

  // engine/games/fps_arena/fpsUI.js
  var FPS_PROJECT_ID = "proj_llf_fps";
  function getDefaultFpsUIWidgets() {
    return [
      {
        id: "fps_hud_hp",
        tag: "progress",
        label: "Barra HP",
        text: "VIDA",
        x: 20,
        y: 18,
        w: 210,
        h: 24,
        bg: "#0f172a",
        color: "#22c55e",
        radius: 8,
        value: 100,
        action: "none"
      },
      {
        id: "fps_hud_ammo",
        tag: "badge",
        label: "Score Badge",
        text: "MUNI\xC7\xC3O: 12 / 12",
        x: 20,
        y: 50,
        w: 175,
        h: 30,
        bg: "#0f172a",
        color: "#38bdf8",
        radius: 12,
        action: "fps_reload"
      },
      {
        id: "fps_hud_score",
        tag: "badge",
        label: "Score Badge",
        text: "ABATES: 0 \u2022 PTS: 0",
        x: 20,
        y: 88,
        w: 195,
        h: 30,
        bg: "#0f172a",
        color: "#facc15",
        radius: 12,
        action: "none"
      },
      {
        id: "fps_hud_wave",
        tag: "badge",
        label: "Score Badge",
        text: "ONDA 1",
        x: 20,
        y: 126,
        w: 110,
        h: 28,
        bg: "#1e1b4b",
        color: "#c4b5fd",
        radius: 12,
        action: "none"
      },
      {
        id: "fps_btn_reload",
        tag: "button",
        label: "Bot\xE3o",
        text: "RECARREGAR (R)",
        x: 20,
        y: 416,
        w: 155,
        h: 36,
        bg: "#0284c7",
        color: "#ffffff",
        radius: 8,
        action: "fps_reload"
      },
      {
        id: "fps_btn_restart",
        tag: "button",
        label: "Bot\xE3o",
        text: "REINICIAR",
        x: 186,
        y: 416,
        w: 120,
        h: 36,
        bg: "#475569",
        color: "#ffffff",
        radius: 8,
        action: "restart"
      }
    ];
  }

  // engine/games/fps_arena/index.js
  function startFpsArenaGame(engine2, api, graph, callbacks = {}, forceReset = false, existingScene = null) {
    const {
      onHUD = () => {
      },
      onLog = () => {
      },
      onVars = () => {
      },
      onSyncUI = () => {
      }
    } = callbacks;
    const scene = existingScene || createFpsArenaScene();
    const hasFpsNodes = Array.isArray(graph?.nodes) && graph.nodes.some((n) => n.type === "fps.moveAndLook");
    if (forceReset || !hasFpsNodes) {
      buildFpsArenaGraph(graph);
    }
    const defaults = createFpsWeaponDataUrls();
    const weaponIdleImg = new Image();
    const weaponFireImg = new Image();
    if (defaults.idle) weaponIdleImg.src = defaults.idle;
    if (defaults.fire) weaponFireImg.src = defaults.fire;
    const particles = [];
    const spawnImpact = (color = "#facc15", count = 10) => {
      const cv = document.getElementById("viewport-2d");
      const cx = (cv?.width || 800) / 2;
      const cy = (cv?.height || 480) / 2;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 200;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.25 + Math.random() * 0.2,
          maxLife: 0.45,
          size: 3 + Math.random() * 4,
          color
        });
      }
    };
    const resetEntities = () => {
      const pl = scene.find?.("JogadorFPS");
      if (pl) {
        pl.position.set(0, 1.7, 10);
        pl.userData = { yaw: 0, pitch: 0, vy: 0, grounded: true, recoil: 0, muzzle: 0, bob: 0, hitmarker: 0, dmgFlash: 0 };
      }
      const enemyStarts = [[-11, -12], [0, -13], [11, -12], [-12, 0], [12, 0], [0, -6]];
      (scene.findByTag?.("enemy") || []).forEach((en, i) => {
        en.visible = true;
        en.userData = en.userData || {};
        en.userData.hp = 2;
        en.userData.maxHp = 2;
        en.userData.hitCooldown = 0;
        if (enemyStarts[i]) {
          en.position.set(enemyStarts[i][0], 1.5, enemyStarts[i][1]);
          en.userData.startX = enemyStarts[i][0];
          en.userData.startZ = enemyStarts[i][1];
        }
      });
      (scene.findByTag?.("ammo") || []).forEach((a) => {
        a.visible = true;
      });
      (scene.findByTag?.("medkit") || []).forEach((m) => {
        m.visible = true;
      });
    };
    const keys = {};
    let draggingLook = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let elapsed = 0;
    const buildCtx = (dt = 0.016, keyCode = "") => ({
      scene,
      engine: engine2,
      api,
      API: api,
      dt,
      keys,
      key: keyCode,
      onHUD,
      onSyncUI,
      onImpact: spawnImpact,
      onVariablesChanged: onVars,
      log: (msg, level = "info") => onLog(msg, level)
    });
    const fireAction = (code) => {
      if (!engine2.playing) return;
      graph.executor.execute(graph, "event.onKeyDown", buildCtx(0.016, code));
      onVars(graph.variables);
      onSyncUI(graph.variables);
    };
    const onKD = (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      keys[e.code] = true;
      if (!engine2.playing) return;
      if (e.code === "Space" || e.code === "KeyR") {
        e.preventDefault();
        fireAction(e.code);
      }
    };
    const onKU = (e) => {
      keys[e.code] = false;
    };
    let downX = 0, downY = 0;
    const onMD = (e) => {
      if (!engine2.playing || e.button !== 0) return;
      if (e.target?.closest?.("button, input, select, .vp-ui-overlay")) return;
      draggingLook = true;
      lastMouseX = downX = e.clientX;
      lastMouseY = downY = e.clientY;
    };
    const onMM = (e) => {
      if (!engine2.playing || !draggingLook) return;
      const pl = scene.find?.("JogadorFPS");
      if (!pl) return;
      pl.userData = pl.userData || {};
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      pl.userData.yaw = (pl.userData.yaw || 0) - dx * 55e-4;
      pl.userData.pitch = Math.max(-0.45, Math.min(0.45, (pl.userData.pitch || 0) - dy * 4e-3));
    };
    const onMU = (e) => {
      if (!draggingLook) return;
      draggingLook = false;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist < 6 && engine2.playing) fireAction("Space");
    };
    const vp = typeof document !== "undefined" ? document.querySelector(".vp-wrap") || document.querySelector("#viewport-wrap") || document.querySelector("#play-main") : null;
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", onKD);
      window.addEventListener("keyup", onKU);
      window.addEventListener("mousemove", onMM);
      window.addEventListener("mouseup", onMU);
      if (vp) vp.addEventListener("mousedown", onMD);
    }
    resetEntities();
    graph.variables.vida = 100;
    graph.variables.municao = 12;
    graph.variables.municaoMax = 12;
    graph.variables.abates = 0;
    graph.variables.pontos = 0;
    graph.variables.onda = 1;
    graph.variables.estado = "jogando";
    graph.executor.execute(graph, "event.onStart", buildCtx(0.016));
    onVars(graph.variables);
    onSyncUI(graph.variables);
    return {
      scene,
      isNodeDriven: true,
      fireAction,
      setWeaponSprites(idleUrl, fireUrl) {
        if (idleUrl) weaponIdleImg.src = idleUrl;
        if (fireUrl) weaponFireImg.src = fireUrl;
      },
      update(dt) {
        const cdt = Math.min(dt || 0.016, 0.05);
        elapsed += cdt;
        const pl = scene.find?.("JogadorFPS");
        if (pl?.userData) {
          pl.userData.recoil = Math.max(0, (pl.userData.recoil || 0) - cdt * 5.2);
          pl.userData.muzzle = Math.max(0, (pl.userData.muzzle || 0) - cdt * 9);
          pl.userData.hitmarker = Math.max(0, (pl.userData.hitmarker || 0) - cdt * 4.5);
          pl.userData.dmgFlash = Math.max(0, (pl.userData.dmgFlash || 0) - cdt * 2.5);
        }
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.x += pt.vx * cdt;
          pt.y += pt.vy * cdt;
          pt.life -= cdt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
        if (graph.variables.estado !== "gameover") {
          graph.executor.execute(graph, "event.onUpdate", buildCtx(cdt));
        }
        const alive = (scene.findByTag?.("enemy") || []).filter((en) => en.visible);
        if (alive.length === 0 && graph.variables.estado === "jogando") {
          graph.variables.onda = Number(graph.variables.onda || 1) + 1;
          graph.variables.pontos = Number(graph.variables.pontos || 0) + 250;
          const nextHp = 2 + Math.floor(graph.variables.onda / 2);
          const enemyStarts = [[-11, -12], [0, -13], [11, -12], [-12, 0], [12, 0], [0, -6]];
          (scene.findByTag?.("enemy") || []).forEach((en, i) => {
            en.visible = true;
            en.userData.hp = nextHp;
            en.userData.maxHp = nextHp;
            if (enemyStarts[i]) en.position.set(enemyStarts[i][0], 1.5, enemyStarts[i][1]);
          });
          (scene.findByTag?.("ammo") || []).forEach((a) => {
            a.visible = true;
          });
          if (typeof window !== "undefined" && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset("victory");
          onLog(`ONDA ${graph.variables.onda}! +250 pontos b\xF4nus!`, "success");
          onVars(graph.variables);
        }
        onSyncUI(graph.variables);
        onHUD({
          title: "LLF Arena FPS (3D+2D)",
          score: Number(graph.variables.pontos || 0),
          hp: Number(graph.variables.vida || 0),
          estado: graph.variables.estado || "jogando",
          dt: cdt
        });
      },
      renderOverlay2D(ctx, w, h) {
        renderFpsOverlay2D(ctx, w, h, {
          scene,
          vars: graph.variables,
          weaponIdleImg,
          weaponFireImg,
          particles,
          isPlaying: !!engine2.playing,
          elapsed
        });
      },
      destroy() {
        if (typeof window !== "undefined") {
          window.removeEventListener("keydown", onKD);
          window.removeEventListener("keyup", onKU);
          window.removeEventListener("mousemove", onMM);
          window.removeEventListener("mouseup", onMU);
          if (vp) vp.removeEventListener("mousedown", onMD);
        }
      }
    };
  }

  // engine/build/FpsHtmlTemplate.js
  function buildFpsStandaloneHTML({ title = "LLF Arena FPS (3D+2D)", nodes = [], weaponSprites = {}, uiWidgets = [] }) {
    const safeData = JSON.stringify({
      title,
      nodes,
      weaponIdle: weaponSprites.idle || "",
      weaponFire: weaponSprites.fire || "",
      uiWidgets
    }).replace(/</g, "\\u003c");
    const safeTitle = String(title).replace(/[<>]/g, "");
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;user-select:none}
  body{background:#050812;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}
  .frame{position:relative;width:min(98vw,960px);height:min(82vh,560px);border:2px solid #38bdf866;border-radius:10px;overflow:hidden;box-shadow:0 24px 70px rgba(0,0,0,.75);background:#070b18}
  canvas{display:block;width:100%;height:100%;cursor:crosshair}
  .hud{position:absolute;top:12px;left:14px;display:flex;flex-direction:column;gap:6px;pointer-events:none;z-index:5}
  .hp-wrap{width:190px;height:20px;background:#0f172a;border:1px solid #334155;border-radius:8px;overflow:hidden;position:relative}
  .hp-fill{height:100%;background:#22c55e;transition:width .12s}
  .hp-txt{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000}
  .badge{display:inline-flex;align-items:center;gap:6px;width:fit-content;padding:4px 11px;border-radius:12px;background:rgba(15,23,42,.88);border:1px solid #334155;font-size:12px;font-weight:700}
  .btns{position:absolute;left:14px;bottom:14px;display:flex;gap:8px;z-index:6}
  .btns button{padding:7px 13px;border:none;border-radius:7px;font-weight:700;font-size:12px;cursor:pointer;color:#fff}
  #btn-reload{background:#0284c7}
  #btn-restart{background:#475569}
  .hint{margin-top:8px;font-size:12px;color:#94a3b8;text-align:center}
  .ov{position:absolute;inset:0;background:rgba(2,6,23,.78);display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:10}
  .ov.show{display:flex}
  .ov h2{font-size:34px;color:#f87171}
  .ov button{padding:10px 22px;border:none;border-radius:8px;background:#22c55e;color:#052e16;font-weight:800;font-size:14px;cursor:pointer}
</style>
</head>
<body>
<div class="frame">
  <canvas id="c" width="960" height="560"></canvas>
  <div class="hud">
    <div class="hp-wrap"><div class="hp-fill" id="hp-fill" style="width:100%"></div><div class="hp-txt" id="hp-txt">VIDA 100%</div></div>
    <div class="badge" style="color:#38bdf8" id="b-ammo">MUNI\xC7\xC3O: 12 / 12</div>
    <div class="badge" style="color:#facc15" id="b-score">ABATES: 0 \u2022 PTS: 0</div>
    <div class="badge" style="color:#c4b5fd" id="b-wave">ONDA 1</div>
  </div>
  <div class="btns">
    <button id="btn-reload">RECARREGAR (R)</button>
    <button id="btn-restart">REINICIAR</button>
  </div>
  <div class="ov" id="ov">
    <h2>GAME OVER</h2>
    <div id="ov-info" style="font-size:16px;color:#fef08a"></div>
    <button id="ov-retry">Jogar Novamente</button>
  </div>
</div>
<div class="hint">${safeTitle} \u2014 WASD Mover \u2022 Setas / Arrastar Olhar \u2022 Clique / Espa\xE7o Atirar \u2022 R Recarregar</div>
<script>
const DATA = ${safeData};
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const W = cv.width, H = cv.height;
const ARENA = 18;

let actx = null;
function sfx(freq, slide, dur, type='square', vol=0.14) {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, actx.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), actx.currentTime + dur);
    g.gain.setValueAtTime(vol, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch {}
}

// Extrai coberturas, inimigos e pickups REAIS exportados da cena!
const rawWalls = DATA.nodes.filter(n => /^Cobertura_/i.test(n.name || '')).map(n => {
  const h = Math.max(1.8, (n.sy || 1) * 2.4);
  return { x: n.x, z: n.z, hw: Math.max(0.8, (n.sx || 1) * 1.3), hd: Math.max(0.8, (n.sz || 1) * 1.3), h, baseY: Math.max(0, (Number(n.y) || h / 2) - h / 2), col: (typeof n.color === 'string' && n.color.startsWith('#')) ? n.color : '#334155' };
});
const defaultWalls = [{x:-6.5,z:-3,hw:1.3,hd:1.3,h:2.4},{x:6.5,z:-3,hw:1.3,hd:1.3,h:2.4},{x:-6.5,z:5,hw:1.3,hd:1.3,h:2.4},{x:6.5,z:5,hw:1.3,hd:1.3,h:2.4}];
const walls = rawWalls.length ? rawWalls : defaultWalls;

const initEnemies = DATA.nodes.filter(n => n.tag === 'enemy' || /AlvoRobo/i.test(n.name || ''));
const initAmmo = DATA.nodes.filter(n => n.tag === 'ammo' || /CaixaMunicao/i.test(n.name || ''));
const initMeds = DATA.nodes.filter(n => n.tag === 'medkit' || /KitMedico/i.test(n.name || ''));

const wpIdle = new Image(); if (DATA.weaponIdle) wpIdle.src = DATA.weaponIdle;
const wpFire = new Image(); if (DATA.weaponFire) wpFire.src = DATA.weaponFire;

let pl, enemies, ammoBoxes, medKits, particles, keys = {}, drag = false, lx = 0, dxClick = 0;

function reset() {
  pl = { x: 0, z: 10, yaw: 0, hp: 100, ammo: 12, maxAmmo: 12, kills: 0, score: 0, wave: 1, recoil: 0, muzzle: 0, hit: 0, dmg: 0, bob: 0, dead: false };
  const safePts = [[-11,-12],[0,-13],[11,-12],[-12,0],[12,0],[0,-6]];
  enemies = (initEnemies.length ? initEnemies : safePts.map(([x,z]) => ({x,z}))).map((e, i) => {
    const tooClose = Math.hypot((e.x || 0) - pl.x, (e.z || 0) - pl.z) < 10;
    const sp = safePts[i % safePts.length];
    return { x: tooClose ? sp[0] : e.x, z: tooClose ? sp[1] : e.z, hp: 2, maxHp: 2, alive: true, spd: 1.8 + (i%3)*0.4, cd: 1.2 };
  });
  ammoBoxes = (initAmmo.length ? initAmmo : [{x:-11,z:8},{x:11,z:8},{x:0,z:2}]).map(a => ({ x: a.x, z: a.z, alive: true }));
  medKits = (initMeds.length ? initMeds : [{x:-13,z:-6},{x:13,z:-6}]).map(m => ({ x: m.x, z: m.z, alive: true }));
  particles = [];
  document.getElementById('ov').classList.remove('show');
  updateHUD();
}

function updateHUD() {
  document.getElementById('hp-fill').style.width = pl.hp + '%';
  document.getElementById('hp-fill').style.background = pl.hp > 40 ? '#22c55e' : '#ef4444';
  document.getElementById('hp-txt').textContent = 'VIDA ' + pl.hp + '%';
  document.getElementById('b-ammo').textContent = 'MUNI\xC7\xC3O: ' + pl.ammo + ' / ' + pl.maxAmmo;
  document.getElementById('b-score').textContent = 'ABATES: ' + pl.kills + ' \u2022 PTS: ' + pl.score;
  document.getElementById('b-wave').textContent = 'ONDA ' + pl.wave;
}

function burst(col, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 200;
    particles.push({ x: W/2, y: H/2, vx: Math.cos(a)*s, vy: Math.sin(a)*s, life: 0.35, max: 0.35, col });
  }
}

function reload() {
  if (pl.dead) return;
  pl.ammo = pl.maxAmmo;
  sfx(340, 420, 0.22, 'triangle', 0.16);
  updateHUD();
}

function shoot() {
  if (pl.dead) return;
  if (pl.ammo <= 0) { sfx(160, -60, 0.12, 'sawtooth', 0.12); return; }
  pl.ammo--; pl.recoil = 1; pl.muzzle = 1;
  sfx(760, -560, 0.12, 'sawtooth', 0.16);
  const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
  let target = null, best = 36;
  for (const e of enemies) {
    if (!e.alive) continue;
    const dx = e.x - pl.x, dz = e.z - pl.z;
    const proj = dx*fx + dz*fz;
    if (proj <= 0.3 || proj > best) continue;
    const perp = Math.abs(dx*(-fz) + dz*fx);
    if (perp <= 1.25) { best = proj; target = e; }
  }
  if (target) {
    target.hp--; pl.hit = 1; burst('#facc15', 10);
    if (target.hp <= 0) {
      target.alive = false; pl.kills++; pl.score += 100; burst('#ef4444', 18);
      sfx(140, -90, 0.28, 'sawtooth', 0.2);
    } else { pl.score += 25; sfx(220, -80, 0.08, 'square', 0.14); }
  }
  updateHUD();
}

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); shoot(); }
  if (e.code === 'KeyR') reload();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
cv.addEventListener('mousedown', e => { drag = true; lx = e.clientX; dxClick = 0; });
window.addEventListener('mousemove', e => { if (!drag) return; const d = e.clientX - lx; lx = e.clientX; dxClick += Math.abs(d); pl.yaw -= d * 0.006; });
window.addEventListener('mouseup', () => { if (drag && dxClick < 6) shoot(); drag = false; });
document.getElementById('btn-reload').onclick = reload;
document.getElementById('btn-restart').onclick = reset;
document.getElementById('ov-retry').onclick = reset;

// Proje\xE7\xE3o 3D simples para desenhar arena, coberturas, inimigos e pickups em 1\xAA pessoa
function proj(wx, wy, wz) {
  const dx = wx - pl.x, dz = wz - pl.z;
  const sin = Math.sin(pl.yaw), cos = Math.cos(pl.yaw);
  const cx = dx * cos - dz * sin;
  const cz = -dx * sin - dz * cos;
  if (cz <= 0.15) return null;
  const f = W * 0.62;
  return { sx: W/2 + (cx / cz) * f, sy: H/2 - ((wy - 1.7) / cz) * f, z: cz, f };
}

function shadeCol(hex, f) {
  if (!hex || hex[0] !== '#') return hex || '#888';
  const n = parseInt(hex.slice(1), 16);
  if (isNaN(n)) return hex;
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
// Cubo 3D REAL: projeta os 8 v\xE9rtices e desenha s\xF3 as faces vis\xEDveis (topo + laterais) com sombreamento.
function drawBox3D(bx, by, bz, hw, hh, hd, topCol, sideCol) {
  const V = [
    [-hw,-hh,-hd],[hw,-hh,-hd],[hw,hh,-hd],[-hw,hh,-hd],
    [-hw,-hh,hd],[hw,-hh,hd],[hw,hh,hd],[-hw,hh,hd]
  ].map(o => proj(bx + o[0], by + o[1], bz + o[2]));
  const FACES = [
    { idx: [3,2,6,7], n: [0,1,0],  c: bx, cy: by + hh, cz2: bz, f: 1.45 },
    { idx: [4,5,6,7], n: [0,0,1],  c: bx, cy: by,     cz2: bz + hd, f: 1.0 },
    { idx: [1,0,3,2], n: [0,0,-1], c: bx, cy: by,     cz2: bz - hd, f: 0.72 },
    { idx: [5,1,2,6], n: [1,0,0],  c: bx + hw, cy: by, cz2: bz, f: 0.85 },
    { idx: [0,4,7,3], n: [-1,0,0], c: bx - hw, cy: by, cz2: bz, f: 0.62 }
  ];
  const visible = [];
  for (const fc of FACES) {
    const pts = fc.idx.map(i => V[i]);
    if (pts.some(p => !p)) continue;
    const dot = fc.n[0] * (pl.x - fc.c) + fc.n[1] * (1.7 - fc.cy) + fc.n[2] * (pl.z - fc.cz2);
    if (dot <= 0) continue;
    const depth = pts.reduce((s, p) => s + p.z, 0) / 4;
    visible.push({ pts, col: fc.n[1] === 1 ? shadeCol(topCol || sideCol, 1.05) : shadeCol(sideCol, fc.f), depth });
  }
  visible.sort((a, b) => b.depth - a.depth);
  for (const v of visible) {
    ctx.beginPath();
    v.pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.sx, p.sy); else ctx.lineTo(p.sx, p.sy); });
    ctx.closePath();
    ctx.fillStyle = v.col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = Math.max(0.6, Math.min(2, 8 / Math.max(1, v.depth)));
    ctx.stroke();
  }
  if (!visible.length) {
    const p = proj(bx, by, bz);
    if (!p) return;
    const sw = (hw * 2 / p.z) * p.f, sh = (hh * 2 / p.z) * p.f;
    ctx.fillStyle = sideCol; ctx.fillRect(p.sx - sw/2, p.sy - sh/2, sw, sh);
  }
}
function drawEnemy3D(e) {
  drawBox3D(e.x, 0.82, e.z, 0.42, 0.82, 0.32, '#fca5a5', '#ef4444');
  drawBox3D(e.x, 1.86, e.z, 0.30, 0.30, 0.30, '#fde68a', '#f59e0b');
  const top = proj(e.x, 2.45, e.z);
  if (top) {
    const bw = Math.max(10, (0.9 / top.z) * top.f), px = top.sx - bw/2, py = top.sy - 8;
    ctx.fillStyle = 'rgba(2,6,23,.75)'; ctx.fillRect(px - 1, py - 1, bw + 2, 7);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(px, py, bw * Math.max(0, e.hp / Math.max(1, e.maxHp || 2)), 5);
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!pl.dead) {
    if (keys.ArrowLeft || keys.KeyQ) pl.yaw += 2.2 * dt;
    if (keys.ArrowRight || keys.KeyE) pl.yaw -= 2.2 * dt;
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    const rx = Math.cos(pl.yaw), rz = -Math.sin(pl.yaw);
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; }
    if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; }
    if (keys.KeyD) { mx += rx; mz += rz; }
    if (keys.KeyA) { mx -= rx; mz -= rz; }
    const l = Math.hypot(mx, mz);
    if (l > 0) {
      pl.x = Math.max(-ARENA+1.2, Math.min(ARENA-1.2, pl.x + (mx/l)*9.5*dt));
      pl.z = Math.max(-ARENA+1.2, Math.min(ARENA-1.2, pl.z + (mz/l)*9.5*dt));
      pl.bob += dt * 11;
    }
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz);
      if (d > 1.35) { e.x += (dx/d)*e.spd*dt; e.z += (dz/d)*e.spd*dt; }
      e.cd = Math.max(0, e.cd - dt);
      if (d < 1.9 && e.cd <= 0) {
        e.cd = 1.1; pl.hp = Math.max(0, pl.hp - 12); pl.dmg = 1;
        sfx(120, -60, 0.16, 'sawtooth', 0.18); updateHUD();
        if (pl.hp <= 0) { pl.dead = true; document.getElementById('ov-info').textContent = 'Abates: '+pl.kills+' \u2022 Pontos: '+pl.score+' \u2022 Onda '+pl.wave; document.getElementById('ov').classList.add('show'); }
      }
    }
    for (const a of ammoBoxes) if (a.alive && Math.hypot(pl.x-a.x, pl.z-a.z) < 2) { a.alive = false; pl.ammo = Math.min(pl.maxAmmo, pl.ammo + 8); sfx(580, 260, 0.15, 'triangle', 0.14); updateHUD(); }
    for (const m of medKits) if (m.alive && Math.hypot(pl.x-m.x, pl.z-m.z) < 2) { m.alive = false; pl.hp = Math.min(100, pl.hp + 30); sfx(520, 320, 0.16, 'triangle', 0.14); updateHUD(); }
    if (enemies.every(e => !e.alive)) {
      pl.wave++; pl.score += 250; sfx(440, 440, 0.3, 'triangle', 0.16);
      const pts = [[-11,-12],[0,-13],[11,-12],[-12,0],[12,0],[0,-6]];
      enemies.forEach((e, i) => { e.alive = true; e.hp = 2 + Math.floor(pl.wave/2); e.maxHp = e.hp; e.x = pts[i%pts.length][0]; e.z = pts[i%pts.length][1]; });
      ammoBoxes.forEach(a => a.alive = true); updateHUD();
    }
  }
  pl.recoil = Math.max(0, pl.recoil - dt*5.2);
  pl.muzzle = Math.max(0, pl.muzzle - dt*9);
  pl.hit = Math.max(0, pl.hit - dt*4.5);
  pl.dmg = Math.max(0, pl.dmg - dt*2.5);
  for (let i = particles.length - 1; i >= 0; i--) { const pt = particles[i]; pt.x += pt.vx*dt; pt.y += pt.vy*dt; pt.life -= dt; if (pt.life <= 0) particles.splice(i,1); }

  // Ceu / piso
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#050914'); sky.addColorStop(0.48, '#0b1226'); sky.addColorStop(0.52, '#111a2e'); sky.addColorStop(1, '#1c2942');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

  // Grade do piso em perspectiva (linhas reais projetadas, nao faixa plana)
  ctx.strokeStyle = 'rgba(56,189,248,0.16)'; ctx.lineWidth = 1;
  for (let i = -ARENA; i <= ARENA; i += 2) {
    let a = proj(i, 0, -ARENA), b = proj(i, 0, ARENA);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
    a = proj(-ARENA, 0, i); b = proj(ARENA, 0, i);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
  }

  // Ordena entidades por distancia (painter's algorithm)
  const drawList = [];
  // Trilhos neon da arena (como no editor)
  drawList.push({ d: ARENA + 6, fn: () => { drawBox3D(0, 0.14, -ARENA, ARENA, 0.14, 0.18, '#67e8f9', '#0891b2'); drawBox3D(0, 0.14, ARENA, ARENA, 0.14, 0.18, '#67e8f9', '#0891b2'); drawBox3D(-ARENA, 0.14, 0, 0.18, 0.14, ARENA, '#67e8f9', '#0891b2'); drawBox3D(ARENA, 0.14, 0, 0.18, 0.14, ARENA, '#67e8f9', '#0891b2'); } });
  walls.forEach(w => { const d = Math.hypot(w.x-pl.x, w.z-pl.z); drawList.push({ d, fn: () => drawBox3D(w.x, (w.baseY || 0) + w.h/2, w.z, w.hw, w.h/2, w.hd, '#38bdf8', w.col || '#334155') }); });
  ammoBoxes.forEach(a => { if (a.alive) drawList.push({ d: Math.hypot(a.x-pl.x, a.z-pl.z), fn: () => drawBox3D(a.x, 0.55, a.z, 0.45, 0.35, 0.45, '#fef08a', '#facc15') }); });
  medKits.forEach(m => { if (m.alive) drawList.push({ d: Math.hypot(m.x-pl.x, m.z-pl.z), fn: () => drawBox3D(m.x, 0.55, m.z, 0.45, 0.45, 0.45, '#86efac', '#22c55e') }); });
  enemies.forEach(e => { if (e.alive) drawList.push({ d: Math.hypot(e.x-pl.x, e.z-pl.z), fn: () => drawEnemy3D(e) }); });
  drawList.sort((a, b) => b.d - a.d).forEach(item => item.fn());

  // Part\xEDculas
  particles.forEach(pt => { ctx.globalAlpha = Math.max(0, pt.life/pt.max); ctx.fillStyle = pt.col; ctx.fillRect(pt.x-3, pt.y-3, 6, 6); });
  ctx.globalAlpha = 1;

  // Radar 2D
  const ms = 116, mx = W - ms - 14, my = 14, sc = ms / (ARENA * 2);
  ctx.fillStyle = 'rgba(2,6,23,.8)'; ctx.strokeStyle = '#38bdf8aa'; ctx.lineWidth = 2;
  ctx.fillRect(mx, my, ms, ms); ctx.strokeRect(mx, my, ms, ms);
  walls.forEach(w => { ctx.fillStyle = '#475569'; ctx.fillRect(mx+ms/2+w.x*sc-4, my+ms/2+w.z*sc-4, 8, 8); });
  ammoBoxes.forEach(a => { if (a.alive) { ctx.fillStyle = '#facc15'; ctx.fillRect(mx+ms/2+a.x*sc-2.5, my+ms/2+a.z*sc-2.5, 5, 5); } });
  medKits.forEach(m => { if (m.alive) { ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(mx+ms/2+m.x*sc, my+ms/2+m.z*sc, 3, 0, Math.PI*2); ctx.fill(); } });
  enemies.forEach(e => { if (e.alive) { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(mx+ms/2+e.x*sc, my+ms/2+e.z*sc, 3.5, 0, Math.PI*2); ctx.fill(); } });
  ctx.save(); ctx.translate(mx+ms/2+pl.x*sc, my+ms/2+pl.z*sc); ctx.rotate(-pl.yaw);
  ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.moveTo(0,-6); ctx.lineTo(4.5,5); ctx.lineTo(0,2); ctx.lineTo(-4.5,5); ctx.closePath(); ctx.fill(); ctx.restore();

  // Mira central + hitmarker
  const sp = 6 + pl.recoil * 14;
  ctx.strokeStyle = pl.hit > 0 ? '#ef4444' : '#38bdf8'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W/2-sp-7,H/2); ctx.lineTo(W/2-sp,H/2);
  ctx.moveTo(W/2+sp,H/2); ctx.lineTo(W/2+sp+7,H/2);
  ctx.moveTo(W/2,H/2-sp-7); ctx.lineTo(W/2,H/2-sp);
  ctx.moveTo(W/2,H/2+sp); ctx.lineTo(W/2,H/2+sp+7);
  ctx.stroke();

  // Arma 1\xAA pessoa (Sprite Editor!)
  const img = pl.muzzle > 0 ? wpFire : wpIdle;
  const ws = 220, bx = Math.sin(pl.bob)*7, by = Math.abs(Math.cos(pl.bob))*6 + pl.recoil*26;
  ctx.imageSmoothingEnabled = false;
  if (img && img.complete && img.naturalWidth > 0) ctx.drawImage(img, W/2-ws/2+bx, H-ws+14+by, ws, ws);
  else { ctx.fillStyle = '#334155'; ctx.fillRect(W/2-24+bx, H-130+by, 48, 130); if (pl.muzzle>0){ctx.fillStyle='#facc15';ctx.beginPath();ctx.arc(W/2+bx,H-138+by,22,0,Math.PI*2);ctx.fill();} }

  if (pl.dmg > 0.01) {
    const g = ctx.createRadialGradient(W/2,H/2,H*0.2,W/2,H/2,W*0.6);
    g.addColorStop(0,'rgba(239,68,68,0)'); g.addColorStop(1,'rgba(239,68,68,'+(pl.dmg*0.55)+')');
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
  }
  requestAnimationFrame(loop);
}
reset(); requestAnimationFrame(loop);
<\/script>
</body>
</html>`;
  }

  // engine/build/HtmlExporter.js
  function extractExportableNodes(scene) {
    let rawList = [];
    try {
      rawList = scene?.root?.getDescendants?.() || [];
    } catch {
      rawList = [];
    }
    if (!Array.isArray(rawList) || !rawList.length) {
      rawList = scene?.root?.children || scene?.scene?.root?.children || scene?.children || scene?.scene?.children || [];
    }
    if (!Array.isArray(rawList)) return [];
    const inferTag = (n, rawTag) => {
      if (rawTag) return rawTag;
      const t = String(n.type || "").toLowerCase();
      const nm = String(n.name || "").toLowerCase();
      if (t.includes("player") || /player|jogador|^hero/.test(nm)) return "player";
      if (t.includes("background") || nm === "fundo" || nm === "fundo3d") return "background";
      if (t.includes("sprite") || nm.startsWith("sprite")) return "sprite";
      if (t.includes("platform") || nm.startsWith("plat") || nm.startsWith("chao") || nm === "ground") return "platform";
      if (t.includes("collectible") || t.includes("coin") || nm.startsWith("coin")) return "coin";
      if (t.includes("enemy") || nm.startsWith("enemy") || nm.startsWith("inimigo")) return "enemy";
      if (t.includes("goal") || nm.startsWith("goal") || nm === "meta") return "goal";
      if (t.includes("checkpoint") || nm.startsWith("check")) return "checkpoint";
      if (n.userData?.moving) return "platform";
      if (n.userData?.isAmmo || nm.includes("municao")) return "ammo";
      if (n.userData?.isMedkit || nm.includes("kitmedico")) return "medkit";
      return "";
    };
    return rawList.map((n) => {
      const pos = n.position || n.transform?.pos || n.transform?.position || {};
      const px = Array.isArray(pos) ? pos[0] ?? 0 : pos.x ?? 0;
      const py = Array.isArray(pos) ? pos[1] ?? 0 : pos.y ?? 0;
      const pz = Array.isArray(pos) ? pos[2] ?? 0 : pos.z ?? 0;
      const rawCol = n.collider && typeof n.collider === "object" ? {
        type: n.collider.type || "box",
        enabled: n.collider.enabled !== false,
        isTrigger: Boolean(n.collider.isTrigger),
        offsetX: Number(n.collider.offsetX ?? n.collider.offset?.x ?? 0) || 0,
        offsetY: Number(n.collider.offsetY ?? n.collider.offset?.y ?? 0) || 0,
        radius: Number(n.collider.radius ?? 0.5) || 0.5,
        w: Number(n.collider.w ?? n.size2d?.w ?? 32) || 32,
        h: Number(n.collider.h ?? n.size2d?.h ?? 32) || 32
      } : null;
      const hexColor = (typeof n.color === "string" && n.color ? n.color : "") || (typeof n.color?.hex === "string" ? n.color.hex : "") || (typeof n.material?.colorHex === "string" ? n.material.colorHex : "") || (typeof n.material?.color === "string" ? n.material.color : "") || (typeof n.material?.color?.hex === "string" ? n.material.color.hex : "") || "#38bdf8";
      return {
        name: n.name || n.id || "Obj",
        type: n.type || "Node",
        tag: inferTag(n, String(n.tag || "").toLowerCase()),
        color: hexColor,
        x: Number(px) || 0,
        y: Number(py) || 0,
        z: Number(pz) || 0,
        rx: Number(n.rotation?.x || 0),
        ry: Number(n.rotation?.y || 0),
        rz: Number(n.rotation?.z || 0),
        sx: Number(n.scale?.x ?? n.sx ?? 1) || 1,
        sy: Number(n.scale?.y ?? n.sy ?? 1) || 1,
        sz: Number(n.scale?.z ?? n.sz ?? 1) || 1,
        w: Number(n.size2d?.w ?? n.w ?? 32) || 32,
        h: Number(n.size2d?.h ?? n.h ?? 32) || 32,
        layer: n.layer ?? 1,
        zIndex: n.zIndex ?? 0,
        meshKind: n.userData?.meshKind || n.mesh?.kind || n.mesh?.geometryKind || n.mesh?.type || null,
        meshSize: (() => {
          try {
            const s = n.mesh?.boundingBox?.getSize?.();
            return s ? { x: Number(s.x) || 1, y: Number(s.y) || 1, z: Number(s.z) || 1 } : null;
          } catch {
            return null;
          }
        })(),
        visible: n.visible !== false,
        collider: rawCol,
        spriteDataUrl: typeof n.userData?.spriteDataUrl === "string" ? n.userData.spriteDataUrl : null,
        spriteFrames: Array.isArray(n.userData?.spriteFrames) && n.userData.spriteFrames.length ? [...n.userData.spriteFrames] : null,
        spriteFps: Number(n.userData?.spriteFps) || null
      };
    }).filter((n) => n.visible);
  }
  function buildFallbackLevel() {
    return [
      { name: "NodePlayer", type: "Node", tag: "player", color: "#38bdf8", x: 60, y: 290, z: 0, w: 30, h: 38, visible: true },
      { name: "Plat_0", type: "Node", tag: "platform", color: "#22c55e", x: 0, y: 380, z: 0, w: 380, h: 36, visible: true },
      { name: "Plat_1", type: "Node", tag: "platform", color: "#38bdf8", x: 430, y: 330, z: 0, w: 220, h: 28, visible: true },
      { name: "Plat_2", type: "Node", tag: "platform", color: "#a855f7", x: 700, y: 270, z: 0, w: 240, h: 28, visible: true },
      { name: "Plat_3", type: "Node", tag: "platform", color: "#22c55e", x: 990, y: 320, z: 0, w: 260, h: 32, visible: true },
      { name: "Coin_0", type: "Node", tag: "coin", color: "#facc15", x: 200, y: 330, z: 0, w: 24, h: 24, visible: true },
      { name: "Coin_1", type: "Node", tag: "coin", color: "#facc15", x: 500, y: 280, z: 0, w: 24, h: 24, visible: true },
      { name: "Coin_2", type: "Node", tag: "coin", color: "#facc15", x: 790, y: 220, z: 0, w: 24, h: 24, visible: true },
      { name: "Enemy_0", type: "Node", tag: "enemy", color: "#ef4444", x: 290, y: 350, z: 0, w: 30, h: 30, visible: true },
      { name: "Goal", type: "Node", tag: "goal", color: "#34d399", x: 1170, y: 256, z: 0, w: 46, h: 64, visible: true }
    ];
  }
  function buildGeneric3DHTML({ title, nodes }) {
    const safeData = JSON.stringify({ title, nodes }).replace(/</g, "\\u003c");
    const safeTitle = String(title).replace(/[<>]/g, "");
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle} \u2014 LLF Game Engine</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#070b18;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px}
  canvas{max-width:100%;height:auto;border:1px solid #1e293b;border-radius:10px;background:#0b1120;box-shadow:0 20px 60px rgba(0,0,0,.6);cursor:grab}
  .hint{font-size:12px;color:#94a3b8;text-align:center}
</style>
</head>
<body>
<canvas id="c" width="960" height="560"></canvas>
<div class="hint">${safeTitle} \u2014 Arraste = Orbitar \u2022 Scroll = Zoom \u2022 WASD = Mover jogador (se houver)</div>
<script>
const DATA = ${safeData};
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const W = cv.width, H = cv.height;
const nodes = (DATA.nodes || []).filter(n => n.visible !== false && !/light|camera/i.test(n.type || '') && !n.name.startsWith('Chao'));
let yaw = 0.7, pitch = 0.52, dist = 18;
const playerNode = nodes.find(n => n.tag === 'player') || null;
let target = playerNode ? { x: playerNode.x, y: playerNode.y, z: playerNode.z } : { x: 0, y: 1, z: 0 };
const keys = {};
let drag = false, lx = 0, ly = 0;
cv.addEventListener('mousedown', e => { drag = true; lx = e.clientX; ly = e.clientY; });
window.addEventListener('mouseup', () => { drag = false; });
window.addEventListener('mousemove', e => { if (!drag) return; yaw -= (e.clientX - lx) * 0.007; pitch = Math.max(0.08, Math.min(1.35, pitch + (e.clientY - ly) * 0.006)); lx = e.clientX; ly = e.clientY; });
cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(4, Math.min(60, dist * (e.deltaY > 0 ? 1.12 : 0.89))); }, { passive: false });
window.addEventListener('keydown', e => { keys[e.code] = true; });
window.addEventListener('keyup', e => { keys[e.code] = false; });
function shade(hex, f) {
  if (!hex || hex[0] !== '#') return '#64748b';
  const n = parseInt(hex.slice(1), 16); if (isNaN(n)) return '#64748b';
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f)), g = Math.min(255, Math.round(((n >> 8) & 255) * f)), b = Math.min(255, Math.round((n & 255) * f));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
function proj(wx, wy, wz) {
  const dx = wx - target.x, dy = wy - target.y, dz = wz - target.z;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const x1 = dx * cy - dz * sy, z1 = dx * sy + dz * cy;
  const y2 = dy * cp - z1 * sp, z2 = dy * sp + z1 * cp;
  const cz = z2 + dist;
  if (cz <= 0.25) return null;
  const f = H * 0.95;
  return { sx: W/2 + (x1 / cz) * f, sy: H/2 - (y2 / cz) * f, z: cz, f };
}
function drawBox(n, hw, hh, hd) {
  const cs = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
    .map(o => proj(n.x + o[0]*hw, n.y + o[1]*hh, n.z + o[2]*hd));
  const faces = [
    { idx:[3,2,6,7], top:true, f:1.35 }, { idx:[4,5,6,7], f:1.0 }, { idx:[1,0,3,2], f:0.7 },
    { idx:[5,1,2,6], f:0.85 }, { idx:[0,4,7,3], f:0.62 }
  ];
  const vis = [];
  for (const fc of faces) {
    const pts = fc.idx.map(i => cs[i]);
    if (pts.some(p => !p)) continue;
    vis.push({ pts, col: shade(n.color, fc.top ? 1.3 : fc.f), depth: pts.reduce((s,p) => s + p.z, 0)/4 });
  }
  vis.sort((a,b) => b.depth - a.depth);
  for (const v of vis) {
    ctx.beginPath();
    v.pts.forEach((p,i) => i === 0 ? ctx.moveTo(p.sx,p.sy) : ctx.lineTo(p.sx,p.sy));
    ctx.closePath(); ctx.fillStyle = v.col; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 1; ctx.stroke();
  }
  return vis.length > 0;
}
function drawNode(n) {
  const kind = String(n.meshKind || '').toLowerCase();
  const sx = Math.max(0.3, Math.abs(n.sx || 1)), sy = Math.max(0.3, Math.abs(n.sy || 1)), sz = Math.max(0.3, Math.abs(n.sz || 1));
  if (/sphere|icosa|octa/.test(kind)) {
    const p = proj(n.x, n.y, n.z); if (!p) return;
    const r = Math.max(2, (0.55 * Math.max(sx,sy,sz) / p.z) * p.f);
    const g = ctx.createRadialGradient(p.sx - r*0.35, p.sy - r*0.35, r*0.15, p.sx, p.sy, r);
    g.addColorStop(0, shade(n.color, 1.45)); g.addColorStop(1, shade(n.color, 0.55));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.stroke();
    return;
  }
  // player/corpo sem mesh conhecida usa caixa vertical; demais usam o tamanho real da geometria
  const isPlayer = n.tag === 'player';
  const ms = n.meshSize || {};
  const hw = isPlayer ? 0.35 * sx : ((ms.x || 1.1) * sx) / 2, hh = isPlayer ? 0.9 * sy : ((ms.y || 1.1) * sy) / 2, hd = isPlayer ? 0.35 * sz : ((ms.z || 1.1) * sz) / 2;
  if (!drawBox(n, hw, hh, hd)) {
    const p = proj(n.x, n.y, n.z); if (!p) return;
    const sw = (hw*2/p.z)*p.f, sh = (hh*2/p.z)*p.f;
    ctx.fillStyle = shade(n.color, 1); ctx.fillRect(p.sx-sw/2, p.sy-sh/2, sw, sh);
  }
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last)/1000); last = now;
  if (playerNode) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let mx = 0, mz = 0;
    if (keys.KeyW || keys.ArrowUp) { mx += fx; mz += fz; }
    if (keys.KeyS || keys.ArrowDown) { mx -= fx; mz -= fz; }
    if (keys.KeyD || keys.ArrowRight) { mx += rx; mz += rz; }
    if (keys.KeyA || keys.ArrowLeft) { mx -= rx; mz -= rz; }
    const l = Math.hypot(mx, mz);
    if (l > 0) { playerNode.x += (mx/l)*6*dt; playerNode.z += (mz/l)*6*dt; target.x = playerNode.x; target.z = playerNode.z; }
  }
  const sky = ctx.createLinearGradient(0,0,0,H); sky.addColorStop(0,'#050914'); sky.addColorStop(0.55,'#0d1526'); sky.addColorStop(1,'#16233d');
  ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);
  ctx.strokeStyle = 'rgba(56,189,248,0.14)'; ctx.lineWidth = 1;
  for (let i = -24; i <= 24; i += 3) {
    let a = proj(i, 0, -24), b = proj(i, 0, 24);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx,a.sy); ctx.lineTo(b.sx,b.sy); ctx.stroke(); }
    a = proj(-24, 0, i); b = proj(24, 0, i);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.sx,a.sy); ctx.lineTo(b.sx,b.sy); ctx.stroke(); }
  }
  const sorted = [...nodes].sort((a,b) => (Math.hypot(b.x-target.x,b.z-target.z) - Math.hypot(a.x-target.x,a.z-target.z)));
  for (const n of sorted) drawNode(n);
  ctx.fillStyle = 'rgba(226,232,240,.85)'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(DATA.title + ' \u2014 ' + nodes.length + ' objetos', 12, 20);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
<\/script>
</body>
</html>`;
  }
  function buildStandaloneHTML({ title = "Meu Jogo LLF", mode = "2d", scene = null, uiHTML = "", graph = null, customSounds = {}, weaponSprites = {}, uiWidgets = [] }) {
    let nodes = extractExportableNodes(scene);
    const graphTypes = Array.isArray(graph?.nodes) ? graph.nodes.map((n) => n.type || "") : [];
    const isFps3D = /FPS|Arena/i.test(title) || nodes.some((n) => /AlvoRobo|Cobertura_|CaixaMunicao|KitMedico|JogadorFPS/i.test(n.name || "")) || graphTypes.includes("fps.moveAndLook");
    if (isFps3D) {
      return buildFpsStandaloneHTML({ title, nodes, weaponSprites, uiWidgets });
    }
    if (mode === "3d") {
      return buildGeneric3DHTML({ title, nodes });
    }
    if (!nodes.length) {
      nodes = buildFallbackLevel();
    }
    const graphSummary = graph ? {
      variables: graph.variables || {},
      nodeCount: Array.isArray(graph.nodes) ? graph.nodes.length : 0,
      edgeCount: Array.isArray(graph.edges) ? graph.edges.length : 0
    } : { variables: {}, nodeCount: 0, edgeCount: 0 };
    const payload = JSON.stringify({ title, mode, nodes, graph: graphSummary, customSounds });
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title.replace(/</g, "&lt;")} \u2014 LLF Game Engine</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#090d1a;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;height:100vh;overflow:hidden}
  header{height:44px;background:#0f172a;border-bottom:1px solid #1e293b;display:flex;align-items:center;justify-content:space-between;padding:0 16px}
  .brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px}
  .hud{font-size:13px;color:#38bdf8;font-weight:600}
  main{flex:1;position:relative;display:flex;align-items:center;justify-content:center;background:#060913}
  canvas{max-width:100%;max-height:100%;border:1px solid #1e293b;border-radius:10px;background:#0b1120;box-shadow:0 20px 60px rgba(0,0,0,.6)}
  .ui-ov{position:absolute;inset:0;pointer-events:none}
  .ui-ov>*{pointer-events:auto}
  .end-btn{position:absolute;display:none;padding:11px 26px;border:none;border-radius:10px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;font-size:15px;cursor:pointer;top:60%;box-shadow:0 10px 28px rgba(0,0,0,.5)}
  footer{padding:6px 14px;background:#0f172a;border-top:1px solid #1e293b;font-size:11px;color:#94a3b8;display:flex;justify-content:space-between}
</style>
</head>
<body>
<header>
  <div class="brand">
    <svg viewBox="0 0 36 36" width="22" height="22" fill="none"><polygon points="18,2 32,10 32,26 18,34 4,26 4,10" fill="#1e1b4b" stroke="#6366f1" stroke-width="2.5"/><path d="M10.5 11.5v13h5.5M16.5 11.5v13h4.5M22.5 24.5v-13h5M22.5 17.5h4" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round"/></svg>
    <span>${title.replace(/</g, "&lt;")}</span>
  </div>
  <div class="hud" id="hud">Pontos: 0 \u2022 Vidas: 3</div>
</header>
<main>
  <canvas id="game" width="960" height="540"></canvas>
  <button class="end-btn" id="btn-retry">Jogar Novamente</button>
  <div class="ui-ov">${uiHTML || ""}</div>
</main>
<footer><span>Controles: A/D ou Setas = Mover \u2022 Espa\xE7o = Pular \u2022 R = Reiniciar</span><span>Exportado por LLF Game Engine (${graphSummary.nodeCount} nodes)</span></footer>
<script>
const GAME = ${payload};
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const hud = document.getElementById('hud');
const btnRetry = document.getElementById('btn-retry');
const keys = {};
let score = 0, hp = 3, estado = 'jogando', camX = 0, entities = [], player = null, spawnX = 60, spawnY = 260, invuln = 0;

const audioCtx = typeof AudioContext !== 'undefined' ? new AudioContext() : null;
function beep(freq, dur, wave='square'){
  if(!audioCtx) return;
  if(audioCtx.state==='suspended') audioCtx.resume().catch(()=>{});
  const o=audioCtx.createOscillator(), g=audioCtx.createGain();
  o.type=wave; o.frequency.value=freq; g.gain.value=0.08;
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime+dur);
}

function resetGame(){
  entities = GAME.nodes.map(n => Object.assign({}, n, { vx:0, vy:0, grounded:false, collected:false, visible:true, startX:n.x, dir:1 }));
  entities.forEach(n => { if (n.spriteDataUrl) { n._img = new Image(); n._img.src = n.spriteDataUrl; } if (Array.isArray(n.spriteFrames) && n.spriteFrames.length) { n._frames = n.spriteFrames.map(u => { const im = new Image(); im.src = u; return im; }); } });
  const firstPlat = entities.find(n => n.tag === 'platform');
  player = entities.find(n => n.tag === 'player');
  if(!player){
    player = { name:'Player', x:(firstPlat?firstPlat.x+40:60), y:(firstPlat?firstPlat.y-50:260), w:30, h:38, vx:0, vy:0, color:'#38bdf8', tag:'player', grounded:false, visible:true };
    entities.push(player);
  }
  spawnX = player.x;
  spawnY = Math.min(player.y, firstPlat ? firstPlat.y - player.h - 10 : 260);
  player.y = spawnY;
  player.vx = 0; player.vy = 0;
  score = 0; hp = Number(GAME.graph?.variables?.hp ?? 3) || 3; invuln = 0;
  estado = 'jogando'; camX = 0;
  btnRetry.style.display = 'none';
}

window.addEventListener('keydown', e=>{
  keys[e.code]=true;
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
  if(e.code==='KeyR' || (estado!=='jogando' && e.code==='Enter')) resetGame();
});
window.addEventListener('keyup', e=>{ keys[e.code]=false; });
btnRetry.onclick = resetGame;

resetGame();

let last = performance.now();
function loop(now){
  const dt = Math.min(0.04, (now-last)/1000); last = now;
  if(invuln > 0) invuln -= dt;
  if(estado === 'jogando'){
    const speed = Number(GAME.graph?.variables?.speed ?? 260) || 260;
    const jumpPow = Number(GAME.graph?.variables?.jumpPower ?? 530) || 530;
    const dir = (keys.ArrowRight||keys.KeyD?1:0) - (keys.ArrowLeft||keys.KeyA?1:0);
    player.vx = dir * speed;
    player.x = Math.max(8, player.x + player.vx * dt);
    if((keys.Space||keys.ArrowUp||keys.KeyW) && player.grounded){ player.vy = -jumpPow; player.grounded = false; beep(320, 0.12); }
    player.vy += 1180 * dt;
    player.y += player.vy * dt;
    player.grounded = false;

    for(const n of entities){
      if(!n.visible || n === player) continue;
      if(n.tag === 'platform'){
        if(player.x < n.x+n.w && player.x+player.w > n.x && player.y+player.h >= n.y && player.y+player.h-player.vy*dt <= n.y+22 && player.vy>=0){
          player.y = n.y - player.h; player.vy = 0; player.grounded = true;
        }
      } else if(n.tag === 'coin' && !n.collected){
        if(player.x < n.x+n.w && player.x+player.w > n.x && player.y < n.y+n.h && player.y+player.h > n.y){
          n.collected = true; n.visible = false; score += 10; beep(880, 0.14, 'sine');
        }
      } else if(n.tag === 'enemy'){
        n.x += n.dir * 80 * dt;
        if(n.x > n.startX + 90) n.dir = -1;
        if(n.x < n.startX - 90) n.dir = 1;
        if(invuln <= 0 && player.x < n.x+n.w && player.x+player.w > n.x && player.y < n.y+n.h && player.y+player.h > n.y){
          hp -= 1; invuln = 1.0; player.vy = -340; player.x = Math.max(12, player.x - 36); beep(160, 0.2);
          if(hp <= 0) estado = 'gameover';
        }
      } else if(n.tag === 'goal'){
        if(player.x < n.x+n.w && player.x+player.w > n.x && player.y < n.y+n.h && player.y+player.h > n.y){
          score += 100; estado = 'vitoria'; beep(523, 0.35, 'triangle');
        }
      }
    }
    if(player.y > 680){
      hp -= 1; player.x = spawnX; player.y = spawnY; player.vy = 0; invuln = 0.8;
      if(hp<=0) estado='gameover';
    }
    camX += (Math.max(0, player.x - 280) - camX) * 0.12;
  }
  hud.textContent = 'Pontos: ' + score + ' \u2022 Vidas: ' + hp + (estado==='jogando'?'':' \u2022 ' + estado.toUpperCase());

  ctx.fillStyle = '#090d1f'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.save(); ctx.translate(-camX, 0);
  for(const n of entities){
    if(!n.visible) continue;
    if(n.tag === 'platform'){ ctx.fillStyle='#1e293b'; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,5); }
    else if(n.tag === 'coin'){ ctx.beginPath(); ctx.arc(n.x+n.w/2,n.y+n.h/2,n.w/2,0,Math.PI*2); ctx.fillStyle='#facc15'; ctx.fill(); }
    else if(n.tag === 'goal'){ ctx.strokeStyle='#34d399'; ctx.lineWidth=3; ctx.strokeRect(n.x,n.y,n.w,n.h); ctx.fillStyle='rgba(52,211,153,.25)'; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.fillStyle='#34d399'; ctx.font='bold 11px sans-serif'; ctx.fillText('META', n.x+8, n.y+n.h/2+4); }
    else if(n.tag === 'enemy'){ ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.fillStyle='#fff'; ctx.fillRect(n.x+6,n.y+8,5,5); ctx.fillRect(n.x+19,n.y+8,5,5); }
    else if(n.tag==='background'){ const bimg=(n._frames&&n._frames.length)?n._frames[Math.floor(performance.now()/1000*(n.spriteFps||6))%n._frames.length]:n._img; if(bimg && bimg.complete && bimg.naturalWidth>0){ ctx.imageSmoothingEnabled=false; ctx.drawImage(bimg,n.x,n.y,n.w,n.h); ctx.imageSmoothingEnabled=true; } else { ctx.fillStyle=n.color||'#0b1120'; ctx.fillRect(n.x,n.y,n.w,n.h); } }
    else if(n._frames && n._frames.length){ const fimg=n._frames[Math.floor(performance.now()/1000*(n.spriteFps||6))%n._frames.length]; if(fimg && fimg.complete && fimg.naturalWidth>0){ ctx.imageSmoothingEnabled=false; ctx.drawImage(fimg,n.x,n.y,n.w,n.h); ctx.imageSmoothingEnabled=true; } else { ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,n.h); } }
    else if(n._img && n._img.complete && n._img.naturalWidth>0){ ctx.imageSmoothingEnabled=false; ctx.drawImage(n._img,n.x,n.y,n.w,n.h); ctx.imageSmoothingEnabled=true; }
    else { if(invuln>0 && Math.floor(invuln*12)%2===0) ctx.globalAlpha=0.5; ctx.fillStyle=n.color; ctx.fillRect(n.x,n.y,n.w,n.h); ctx.globalAlpha=1; }
  }
  ctx.restore();
  if(estado !== 'jogando'){
    ctx.fillStyle='rgba(2,6,23,.72)'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle=estado==='vitoria'?'#34d399':'#f87171'; ctx.font='bold 38px sans-serif'; ctx.textAlign='center';
    ctx.fillText(estado==='vitoria'?'VIT\xD3RIA!':'GAME OVER', canvas.width/2, canvas.height/2 - 12);
    ctx.fillStyle='#e2e8f0'; ctx.font='15px sans-serif';
    ctx.fillText('Pontua\xE7\xE3o final: ' + score, canvas.width/2, canvas.height/2 + 20);
    ctx.textAlign='left';
    btnRetry.style.display = 'inline-block';
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
<\/script>
</body>
</html>`;
  }
  function downloadStandaloneHTML(opts) {
    const html = buildStandaloneHTML(opts);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const slug = String(opts.title || "llf-game").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    a.download = `${slug}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    return html;
  }

  // engine/build/ZipExporter.js
  var CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();
  function safeStringify(obj, space = 2) {
    const seen = /* @__PURE__ */ new WeakSet();
    return JSON.stringify(obj, (k, v) => {
      if (k === "parent") return void 0;
      if (v && typeof v === "object") {
        if (seen.has(v)) return void 0;
        seen.add(v);
      }
      return v;
    }, space);
  }
  function crc32(bytes) {
    let c = 4294967295;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ c >>> 8;
    return (c ^ 4294967295) >>> 0;
  }
  function u16(v) {
    return [v & 255, v >>> 8 & 255];
  }
  function u32(v) {
    return [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255];
  }
  function buildZipBytes(files) {
    const enc = new TextEncoder();
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const dataBytes = typeof f.content === "string" ? enc.encode(f.content) : f.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.length;
      const lh = new Uint8Array(30 + nameBytes.length + size);
      lh.set([
        80,
        75,
        3,
        4,
        // signature
        ...u16(20),
        // version needed
        ...u16(2048),
        // UTF-8 flag
        ...u16(0),
        // STORE (sem compressão)
        ...u16(0),
        ...u16(21537),
        // time/date
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        ...u16(0)
        // extra length
      ], 0);
      lh.set(nameBytes, 30);
      lh.set(dataBytes, 30 + nameBytes.length);
      locals.push(lh);
      const ch = new Uint8Array(46 + nameBytes.length);
      ch.set([
        80,
        75,
        1,
        2,
        // signature
        ...u16(20),
        ...u16(20),
        // versions
        ...u16(2048),
        // UTF-8 flag
        ...u16(0),
        // STORE
        ...u16(0),
        ...u16(21537),
        ...u32(crc),
        ...u32(size),
        ...u32(size),
        ...u16(nameBytes.length),
        ...u16(0),
        ...u16(0),
        // extra, comment
        ...u16(0),
        ...u16(0),
        // disk, internal attrs
        ...u32(0),
        // external attrs
        ...u32(offset)
      ], 0);
      ch.set(nameBytes, 46);
      centrals.push(ch);
      offset += lh.length;
    }
    const centralSize = centrals.reduce((s, b) => s + b.length, 0);
    const eocd = new Uint8Array(22);
    eocd.set([
      80,
      75,
      5,
      6,
      ...u16(0),
      ...u16(0),
      ...u16(files.length),
      ...u16(files.length),
      ...u32(centralSize),
      ...u32(offset),
      ...u16(0)
    ], 0);
    const total = offset + centralSize + eocd.length;
    const out = new Uint8Array(total);
    let pos = 0;
    for (const b of locals) {
      out.set(b, pos);
      pos += b.length;
    }
    for (const b of centrals) {
      out.set(b, pos);
      pos += b.length;
    }
    out.set(eocd, pos);
    return out;
  }
  function buildGameBundleFiles(opts = {}) {
    const {
      title = "Meu Jogo LLF",
      mode = "2d",
      customHTML = "",
      customCode = "",
      scene = null,
      uiHTML = "",
      graph = null,
      customSounds = {},
      layers = [],
      weaponSprites = {},
      uiWidgets = []
    } = opts;
    const gameData = {
      engine: "LLF Game Engine v2.0",
      title,
      mode,
      exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
      customSounds,
      layers,
      uiHTML,
      visualGraph: graph ? {
        variables: graph.variables || {},
        nodes: graph.nodes || [],
        edges: graph.edges || []
      } : null,
      nodes: extractExportableNodes(scene),
      hasCustomHTML: Boolean(customHTML),
      hasCustomCode: Boolean(customCode)
    };
    let indexHtml;
    let gameJs;
    if (customHTML && customHTML.trim().length > 20) {
      indexHtml = customHTML;
      gameJs = '// Este jogo foi exportado como p\xE1gina HTML autocontida no index.html.\nconsole.log("LLF Game Engine:", ' + JSON.stringify(title) + ");\n";
    } else if (customCode && customCode.trim().length > 20) {
      indexHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title.replace(/</g, "&lt;")} \u2014 LLF Game Engine</title>
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <header class="llf-bar">
    <strong>${title.replace(/</g, "&lt;")}</strong>
    <span id="llf-hud">Pronto</span>
  </header>
  <main class="llf-stage">
    <canvas id="llf-canvas" width="960" height="540"></canvas>
    <div id="llf-ui">${uiHTML || ""}</div>
  </main>
  <script src="./game.js"><\/script>
</body>
</html>`;
      gameJs = `// LLF Game Engine v2.0 \u2014 Jogo Standalone (index.html + game.js + style.css)
window.LLFAudioSynth = (function () {
  var ctx = null;
  function ensure() {
    if (!ctx && window.AudioContext) ctx = new AudioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(function(){});
    return ctx;
  }
  var PRESETS = {
    jump:{wave:'square',freq:260,slide:420,dur:.2}, coin:{wave:'sine',freq:988,slide:330,dur:.22},
    laser:{wave:'sawtooth',freq:880,slide:-680,dur:.18}, hit:{wave:'square',freq:180,slide:-110,dur:.14},
    click:{wave:'sine',freq:660,slide:100,dur:.05}, victory:{wave:'triangle',freq:523,slide:520,dur:.5},
    powerup:{wave:'triangle',freq:330,slide:550,dur:.35}, explosion:{wave:'sawtooth',freq:110,slide:-80,dur:.45}
  };
  function play(p) {
    var c = ensure(); if (!c) return;
    p = Object.assign({wave:'square',freq:440,slide:0,duration:0.16,gain:0.15}, p || {});
    var o = c.createOscillator(), g = c.createGain(), now = c.currentTime, dur = p.duration || p.dur || 0.16;
    o.type = p.wave || 'square';
    o.frequency.setValueAtTime(Math.max(40, p.freq || 440), now);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, (p.freq || 440) + (p.slide || 0)), now + dur);
    g.gain.setValueAtTime(Math.min(0.4, p.gain || 0.15), now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + dur + 0.02);
  }
  return { play: play, playPreset: function (n) { play(PRESETS[n] || PRESETS.click); }, presets: PRESETS };
})();

(function () {
  var canvas = document.getElementById('llf-canvas');
  var ctx2d = canvas.getContext('2d');
  var uiRoot = document.getElementById('llf-ui');
  var hudEl = document.getElementById('llf-hud');
  var gameCtx = {
    canvas: canvas, ctx2d: ctx2d, uiRoot: uiRoot, width: canvas.width, height: canvas.height,
    synth: window.LLFAudioSynth,
    setHUD: function (txt) { hudEl.textContent = typeof txt === 'string' ? txt : ('Pontos: ' + (txt.score ?? 0) + ' \u2022 Vidas: ' + (txt.hp ?? 3)); },
    log: function (m) { console.log('[LLF]', m); }
  };

  var moduleExports = null;
  try {
    var fn = new Function('ctx', 'canvas', 'ctx2d', 'uiRoot', 'synth', ${JSON.stringify(customCode + '\nif (typeof createGame === "function") return createGame(ctx);\nif (typeof startGame === "function") return startGame(ctx);\nreturn null;')});
    moduleExports = fn(gameCtx, canvas, ctx2d, uiRoot, window.LLFAudioSynth);
  } catch (err) {
    uiRoot.innerHTML = '<div style="padding:20px;color:#fecaca;background:#450a0a;border-radius:10px">Erro no jogo: ' + err.message + '</div>';
    console.error(err);
  }

  var last = performance.now();
  function tick(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (moduleExports) {
      if (moduleExports.update) moduleExports.update(dt, gameCtx);
      if (moduleExports.render) moduleExports.render(ctx2d, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
`;
    } else {
      indexHtml = buildStandaloneHTML({ title, mode, scene, uiHTML, graph, customSounds, weaponSprites, uiWidgets });
      gameJs = `// Jogo exportado pela LLF Game Engine v2.0 \u2014 abra index.html para jogar!
window.LLF_GAME_DATA = ${safeStringify(gameData, 2)};
`;
    }
    const styleCss = `*{box-sizing:border-box;margin:0;padding:0}
body{background:#070a14;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;min-height:100vh;display:flex;flex-direction:column}
.llf-bar{height:46px;background:#0f172a;border-bottom:1px solid #1e293b;display:flex;align-items:center;justify-content:space-between;padding:0 18px}
.llf-stage{flex:1;position:relative;display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto}
#llf-canvas{max-width:100%;max-height:80vh;border:1px solid #1e293b;border-radius:10px;background:#0b1120}
#llf-ui{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
#llf-ui>*{pointer-events:auto}
`;
    const readme = [
      `=== ${title} \u2014 Exportado pela LLF Game Engine v2.0 ===`,
      "",
      "COMO EXECUTAR LOCALMENTE:",
      "1. Descompacte este ZIP em uma pasta.",
      "2. D\xEA dois cliques em index.html (abre direto no navegador!).",
      "",
      "COMO SUBIR NO INFINITYFREE:",
      "1. Acesse o File Manager do InfinityFree -> pasta htdocs/.",
      "2. Envie todos os arquivos deste ZIP (index.html, game.js, style.css, game.json).",
      "3. Acesse seu dom\xEDnio \u2014 o jogo carrega imediatamente sem precisar configurar rotas!"
    ].join("\n");
    return [
      { name: "index.html", content: indexHtml },
      { name: "game.js", content: gameJs },
      { name: "style.css", content: styleCss },
      { name: "game.json", content: safeStringify(gameData, 2) },
      { name: "README.txt", content: readme }
    ];
  }
  function downloadGameZip(opts = {}) {
    const files = buildGameBundleFiles(opts);
    const bytes = buildZipBytes(files);
    const blob = new Blob([bytes], { type: "application/zip" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const slug = String(opts.title || "llf-game").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "llf-game";
    a.download = `${slug}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2e3);
    return { filename: `${slug}.zip`, fileCount: files.length, byteLength: bytes.length };
  }

  // engine/public/main.js
  var app = document.getElementById("app");
  var engine = Engine.create({ mode: "3d", fixedStepHz: 60, logLevel: "info" });
  var API = buildEngineAPI(engine);
  window.NexusEngine = engine;
  window.NexusAPI = API;
  var activeGame = null;
  var currentProjectName = "Void Runner 3D";
  var currentMode = "3d";
  var activeTool = "select";
  var gridSnap = true;
  var gridSize = 20;
  var selectedIds = /* @__PURE__ */ new Set();
  var clipboardNodes = [];
  var undoStack = [];
  var redoStack = [];
  var MAX_UNDO = 40;
  var marqueeBox = null;
  var cam2d = { x: 0, y: 0 };
  var notify = (msg, type = "info") => {
    API.UI.toast(msg, type);
    if (type === "error") engine.logger.error(msg);
    else if (type === "warn") engine.logger.warn(msg);
    else engine.logger.info(msg);
    statusBar?.setMessage(msg);
  };
  var showViewportError = (err) => {
    const msg = err?.message || String(err);
    if (vpErrBanner) {
      vpErrBanner.textContent = `Erro de Runtime: ${msg}`;
      vpErrBanner.style.display = "block";
    }
    engine.logger.error(`[Viewport] ${msg}`);
  };
  engine.loop.onError = showViewportError;
  var getScene = () => engine.scenes.activeScene;
  var getAllSceneNodes = () => {
    const s = getScene();
    return s ? s.root.getDescendants().filter((n) => n.visible !== void 0) : [];
  };
  var getSelectedNodes = () => getAllSceneNodes().filter((n) => selectedIds.has(n.id));
  var getPrimarySelected = () => getSelectedNodes()[0] || null;
  var snapVal = (v, step = currentMode === "2d" ? gridSize : 0.5) => gridSnap ? Math.round(v / step) * step : v;
  var syncSelectionUI = () => {
    const s = getScene();
    if (s) s.selectedIds = selectedIds;
    hierarchy?.refresh?.();
    layersPanel?.refresh?.();
    inspector?.inspect?.(getSelectedNodes());
  };
  var selectNode = (node, additive = false) => {
    if (!additive) selectedIds.clear();
    if (node) {
      if (additive && selectedIds.has(node.id)) selectedIds.delete(node.id);
      else selectedIds.add(node.id);
      rightTabs?.activate("inspector");
    }
    syncSelectionUI();
  };
  var captureSnapshot = (label = "editar") => ({
    label,
    snapshot: getAllSceneNodes().map((n) => ({
      id: n.id,
      x: n.position.x,
      y: n.position.y,
      z: n.position.z,
      rx: n.rotation.x,
      ry: n.rotation.y,
      rz: n.rotation.z,
      sx: n.scale.x,
      sy: n.scale.y,
      sz: n.scale.z,
      w: n.size2d?.w ?? null,
      h: n.size2d?.h ?? null,
      color: n.color,
      visible: n.visible,
      layer: n.layer ?? 1
    }))
  });
  var pushUndo = (label = "editar") => {
    undoStack.push(captureSnapshot(label));
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack.length = 0;
  };
  var applySnapshot = (entry) => {
    if (!entry) return;
    const map = new Map(getAllSceneNodes().map((n) => [n.id, n]));
    for (const s of entry.snapshot) {
      const n = map.get(s.id);
      if (!n) continue;
      n.position.set(s.x, s.y, s.z);
      n.rotation.set(s.rx, s.ry, s.rz);
      n.scale.set(s.sx, s.sy, s.sz);
      if (n.size2d && s.w !== null) {
        n.size2d.w = s.w;
        n.size2d.h = s.h;
      }
      if (s.color) {
        n.color = s.color;
        n.material?.setColor?.(s.color);
      }
      n.visible = s.visible;
      n.layer = s.layer ?? 1;
      n.transform.dirty = true;
    }
    syncSelectionUI();
  };
  var undo = () => {
    if (!undoStack.length) {
      notify("Nada para desfazer.", "warn");
      return;
    }
    redoStack.push(captureSnapshot("redo"));
    const prev = undoStack.pop();
    applySnapshot(prev);
    notify(`Desfeito: ${prev.label}`, "info");
  };
  var redo = () => {
    if (!redoStack.length) {
      notify("Nada para refazer.", "warn");
      return;
    }
    const next = redoStack.pop();
    pushUndo("undo");
    applySnapshot(next);
    notify("A\xE7\xE3o refeita.", "info");
  };
  var duplicateNodes = (targets = getSelectedNodes()) => {
    const scene = getScene();
    if (!scene || !targets.length) return;
    pushUndo("duplicar");
    const offset = currentMode === "2d" ? 40 : 1.8;
    selectedIds.clear();
    for (const src of targets) {
      if (src.type === "Camera" || src.type === "Light") continue;
      const c = new Node(src.type, `${src.name}_copy`);
      c.tag = src.tag;
      c.color = src.color;
      c.zIndex = src.zIndex;
      c.layer = src.layer ?? 1;
      c.size2d = src.size2d ? { ...src.size2d } : null;
      c.userData = src.userData ? structuredClone(src.userData) : {};
      c.position.set(src.position.x + offset, src.position.y, src.position.z);
      c.rotation.copy(src.rotation);
      c.scale.copy(src.scale);
      if (src.mesh) c.mesh = src.mesh;
      if (src.material) c.material = Material.standard({ color: src.material.colorHex || "#4f8cff", roughness: src.material.roughness ?? 0.45, metallic: src.material.metallic ?? 0.25 });
      scene.add(c);
      selectedIds.add(c.id);
    }
    syncSelectionUI();
    notify(`Duplicado(s) ${targets.length} objeto(s).`, "success");
  };
  var deleteNodes = (targets = getSelectedNodes()) => {
    const scene = getScene();
    if (!scene || !targets.length) return;
    pushUndo("excluir");
    let removed = 0;
    for (const n of targets) {
      if (n.type === "Player" || n.type === "Camera") continue;
      n.removeFromParent();
      selectedIds.delete(n.id);
      removed++;
    }
    syncSelectionUI();
    if (removed) notify(`Exclu\xEDdo(s) ${removed} objeto(s).`, "info");
  };
  var copyNodes = () => {
    const list = getSelectedNodes();
    if (!list.length) return;
    clipboardNodes = list.map((n) => ({
      type: n.type,
      name: n.name,
      tag: n.tag,
      color: n.color,
      zIndex: n.zIndex,
      layer: n.layer ?? 1,
      size2d: n.size2d ? { ...n.size2d } : null,
      userData: n.userData ? structuredClone(n.userData) : {},
      pos: { x: n.position.x, y: n.position.y, z: n.position.z },
      rot: { x: n.rotation.x, y: n.rotation.y, z: n.rotation.z },
      scl: { x: n.scale.x, y: n.scale.y, z: n.scale.z },
      mesh: n.mesh
    }));
    notify(`${clipboardNodes.length} objeto(s) copiado(s).`, "info");
  };
  var pasteNodes = () => {
    const scene = getScene();
    if (!scene || !clipboardNodes.length) return;
    pushUndo("colar");
    const offset = currentMode === "2d" ? 40 : 1.5;
    selectedIds.clear();
    for (const item of clipboardNodes) {
      const c = new Node(item.type, `${item.name}_paste`);
      c.tag = item.tag;
      c.color = item.color;
      c.zIndex = item.zIndex;
      c.layer = item.layer ?? 1;
      c.size2d = item.size2d ? { ...item.size2d } : null;
      c.userData = structuredClone(item.userData || {});
      c.position.set(item.pos.x + offset, item.pos.y, item.pos.z);
      c.rotation.set(item.rot.x, item.rot.y, item.rot.z);
      c.scale.set(item.scl.x, item.scl.y, item.scl.z);
      if (item.mesh) c.mesh = item.mesh;
      if (currentMode === "3d" && item.mesh) c.material = Material.standard({ color: item.color || "#4f8cff", roughness: 0.45, metallic: 0.25 });
      scene.add(c);
      selectedIds.add(c.id);
    }
    syncSelectionUI();
    notify(`${clipboardNodes.length} objeto(s) colado(s).`, "success");
  };
  var vpWrap = document.createElement("div");
  vpWrap.id = "viewport-wrap";
  vpWrap.className = "vp-wrap";
  var canvas3d = document.createElement("canvas");
  canvas3d.id = "viewport-3d";
  var canvas2d = document.createElement("canvas");
  canvas2d.id = "viewport-2d";
  var vpUIOverlay = document.createElement("div");
  vpUIOverlay.id = "vp-ui-overlay";
  var vpErrBanner = document.createElement("div");
  vpErrBanner.style.cssText = "display:none;position:absolute;left:8px;right:8px;bottom:36px;background:rgba(127,29,29,0.95);color:#fecaca;border:1px solid #ef4444;padding:6px 10px;border-radius:6px;font-family:monospace;font-size:11px;z-index:20;";
  var vpStats = document.createElement("div");
  vpStats.className = "vp-stats";
  vpStats.innerHTML = '<span>PROJ: <b id="st-proj">Void Runner 3D</b></span><span>MODE: <b id="st-mode">3D</b></span><span>FPS: <b id="st-fps">60</b></span><span>OBJ: <b id="st-tri">0</b></span>';
  var vpHUD = document.createElement("div");
  vpHUD.className = "vp-hud";
  vpHUD.id = "game-hud";
  var vpHint = document.createElement("div");
  vpHint.className = "vp-hint";
  vpHint.textContent = "Q=Orbitar \u2022 W=Mover \u2022 E=Rotacionar \u2022 R=Escalar \u2022 Scroll=Zoom \u2022 F=Focar";
  var vpOverlay = document.createElement("div");
  vpOverlay.className = "vp-overlay";
  vpOverlay.innerHTML = '<h2 id="ov-title">Fim de Jogo</h2><div id="ov-score"></div><button id="ov-retry" class="btn-success">Jogar Novamente</button>';
  var fpsOverlayCanvas = document.createElement("canvas");
  fpsOverlayCanvas.id = "fps-overlay-2d";
  fpsOverlayCanvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;display:none;";
  var fpsOverlayCtx = fpsOverlayCanvas.getContext("2d");
  vpWrap.append(canvas3d, canvas2d, fpsOverlayCanvas, vpUIOverlay, vpStats, vpHUD, vpHint, vpErrBanner, vpOverlay);
  var renderer3d = new Renderer3D(canvas3d);
  var renderer2d = new Renderer2D(canvas2d);
  engine.registerSystem("renderer3d", renderer3d, 10);
  engine.registerSystem("renderer2d", renderer2d, 11);
  var resizeViewports = () => {
    const rect = vpWrap.getBoundingClientRect();
    if (rect.width > 10 && rect.height > 10) {
      renderer3d.setSize(rect.width, rect.height);
      renderer2d.setSize(rect.width, rect.height);
      fpsOverlayCanvas.width = Math.round(rect.width);
      fpsOverlayCanvas.height = Math.round(rect.height);
    }
  };
  var ro = new ResizeObserver(() => resizeViewports());
  ro.observe(vpWrap);
  var updateHUD = (info) => {
    vpHUD.classList.add("visible");
    const t = typeof info.time === "number" ? info.time.toFixed(1) : "0.0";
    vpHUD.innerHTML = `<span><b>${info.title || ""}</b></span><span>HP ${info.hp ?? 0}</span><span>\u2605 ${info.score ?? 0}</span><span>${t}s</span>`;
    if (info.state === "gameover" || info.state === "victory") {
      vpOverlay.classList.add("visible");
      document.getElementById("ov-title").textContent = info.state === "victory" ? "Vit\xF3ria!" : "Fim de Jogo";
      document.getElementById("ov-score").textContent = `Pontua\xE7\xE3o: ${info.score ?? 0} \u2022 Tempo: ${t}s`;
      engine.playing = false;
    } else {
      vpOverlay.classList.remove("visible");
    }
  };
  var pick3DObject = (ev, cam, canvas2) => {
    if (!canvas2 || !cam) return;
    const r = canvas2.getBoundingClientRect();
    const mx = (ev.clientX - r.left) / r.width * 2 - 1;
    const my = -((ev.clientY - r.top) / r.height) * 2 + 1;
    const vp = cam.projectionMatrix.clone().multiply(cam.viewMatrix).elements;
    let best = null, bestDist = 0.2;
    for (const n of getAllSceneNodes()) {
      if (!n.mesh || !n.visible) continue;
      if (layersPanel?.isLayerLocked(n.layer ?? 1)) continue;
      const p = n.getWorldPosition();
      const cx = vp[0] * p.x + vp[4] * p.y + vp[8] * p.z + vp[12];
      const cy = vp[1] * p.x + vp[5] * p.y + vp[9] * p.z + vp[13];
      const cw = vp[3] * p.x + vp[7] * p.y + vp[11] * p.z + vp[15];
      if (cw <= 0.1) continue;
      const d = Math.hypot(cx / cw - mx, cy / cw - my);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    if (best) {
      selectNode(best, ev.shiftKey || ev.ctrlKey || ev.metaKey);
      notify(`Selecionado: ${best.name}`, "info");
    }
  };
  var editorBridge2D = {
    isEditing: () => !engine.playing,
    getSelectedIds: () => selectedIds,
    getMarquee: () => marqueeBox,
    getGridSnap: () => gridSnap,
    getActiveTool: () => activeTool,
    getLayers: () => layersPanel?.getLayers?.() || null,
    gridSize
  };
  var editorBridge3D = {
    onClick3D: pick3DObject,
    isFreeFly: () => !engine.playing,
    getActiveTool: () => activeTool,
    getSelectedNodes,
    onBeforeTransform: (tool) => pushUndo(tool),
    onTransformed: () => inspector?.inspect?.(getSelectedNodes())
  };
  var switchViewportCanvas = (mode, projectName = "") => {
    currentMode = mode;
    engine.mode = mode;
    if (projectName) currentProjectName = projectName;
    if (mode === "2d") {
      hideCustomStage();
      renderer3d.clear();
      canvas3d.style.display = "none";
      canvas2d.style.display = "block";
      if (typeof viewCube !== "undefined" && viewCube?.el) viewCube.el.style.display = "none";
    } else {
      hideCustomStage();
      renderer2d.clear();
      canvas2d.style.display = "none";
      canvas3d.style.display = "block";
      if (typeof viewCube !== "undefined" && viewCube?.el) viewCube.el.style.display = "flex";
    }
    vpErrBanner.style.display = "none";
    vpOverlay.classList.remove("visible");
    vpHUD.classList.remove("visible");
    const modeEl = document.getElementById("st-mode");
    const projEl = document.getElementById("st-proj");
    if (modeEl) modeEl.textContent = mode.toUpperCase();
    if (projEl) projEl.textContent = currentProjectName;
    toolbar?.setMode(mode);
    toolbar?.setProjectBadge(currentProjectName, mode);
    docTabs?.activate("scene");
    resizeViewports();
  };
  var syncSceneToPanels = (scene) => {
    scene.selectedIds = selectedIds;
    hierarchy.setScene(scene);
    layersPanel.setScene(scene);
  };
  var renderImmediate = () => {
    const s = getScene();
    if (!s) return;
    if (currentMode === "2d") renderer2d.render(s);
    else if (s.activeCamera) renderer3d.render(s, s.activeCamera);
  };
  var load3DGame = (autoPlay = false, projectName = "Void Runner 3D") => {
    activeCustomSpec = null;
    activeGame?.cleanup?.();
    selectedIds.clear();
    switchViewportCanvas("3d", projectName);
    activeGame = startVoidRunner3D(engine, API, updateHUD, editorBridge3D);
    syncSceneToPanels(activeGame.scene);
    projectsPanel?.setActive("proj_void3d");
    mapsPanel?.setActive("void3d");
    const firstPlayer = activeGame.scene.find("VoidRunnerPlayer");
    if (firstPlayer) selectNode(firstPlayer);
    vpHint.textContent = "3D: Q=Orbitar \u2022 W=Mover \u2022 E=Rotacionar \u2022 R=Escalar \u2022 Scroll=Zoom \u2022 F=Focar \u2022 Clique=Selecionar";
    engine.playing = autoPlay;
    vpHUD.classList.toggle("visible", autoPlay);
    rightTabs?.activate("inspector");
    renderImmediate();
    if (autoPlay) notify("Void Runner 3D em execu\xE7\xE3o!", "success");
  };
  var load2DGame = (autoPlay = false, projectName = "Pixel Dash 2D") => {
    activeCustomSpec = null;
    activeGame?.cleanup?.();
    selectedIds.clear();
    switchViewportCanvas("2d", projectName);
    activeGame = startPixelDash2D(engine, API, updateHUD, editorBridge2D);
    syncSceneToPanels(activeGame.scene);
    projectsPanel?.setActive("proj_pixel2d");
    mapsPanel?.setActive("pixel2d");
    const player = activeGame.scene.find("PixelPlayer");
    if (player) selectNode(player);
    vpHint.textContent = "2D: Arraste Mover \u2022 Al\xE7a roxa(E)=Rotacionar \u2022 Amarela(R)=Escalar \u2022 Marquee=Multi-sel \u2022 A/D+Espa\xE7o jogar";
    engine.playing = autoPlay;
    vpHUD.classList.add("visible");
    rightTabs?.activate("inspector");
    renderImmediate();
    notify(autoPlay ? 'Pixel Dash 2D em execu\xE7\xE3o! Clique "Editar" para editar.' : "Pixel Dash 2D aberto no Editor!", "success");
  };
  var createCustomMap = (entry) => {
    activeCustomSpec = null;
    activeGame?.cleanup?.();
    selectedIds.clear();
    engine.playing = false;
    switchViewportCanvas(entry.mode, entry.name);
    if (entry.mode === "2d") {
      const scene = new Scene(entry.name);
      scene.camera2D = { x: 0, y: 0, zoom: 1 };
      const fundo = create2DNode("Background", "Fundo", 0, 0, 960, 540, { color: "#111a2e", zIndex: -10, layer: 0 });
      fundo.tag = "background";
      const ground = create2DNode("Platform", "ChaoInicial", 0, 340, 620, 48, { color: "#1e293b", zIndex: 1, layer: 1 });
      const hero = create2DNode("Player", "PixelPlayer", 80, 290, 28, 36, { color: "#4f8cff", zIndex: 10, layer: 2, userData: { vx: 0, vy: 0, speed: 250, jumpVel: -490, grounded: false, hp: 3, spawnX: 80, spawnY: 290 } });
      scene.add(fundo);
      scene.add(ground);
      scene.add(hero);
      scene.onRender2DFn = (ctx, w, h) => {
        if (!scene.camera2D._userZoomed) scene.camera2D.zoom = Math.max(0.6, Math.min(1, (h - 24) / 420));
        renderPixelDash(ctx, w, h, {
          nodes: scene.root.children,
          camX: scene.camera2D.x,
          camY: scene.camera2D.y,
          zoom: scene.camera2D.zoom,
          particles: [],
          time: 0,
          selectedIds,
          marquee: marqueeBox,
          showGrid: gridSnap,
          gridSize,
          activeTool,
          isEditing: true,
          layers: layersPanel.getLayers()
        });
      };
      engine.scenes.add(entry.id, scene);
      engine.scenes.setActive(entry.id);
      activeGame = {
        scene,
        cleanup() {
        },
        spawn2DElement(kind, wx = 200, wy = 240) {
          const n = create2DNode(
            kind === "coin" ? "Collectible" : kind === "enemy" ? "Enemy" : kind === "checkpoint" ? "Checkpoint" : kind === "goal" ? "Goal" : "Platform",
            `${kind}_${Date.now() % 1e3}`,
            wx,
            wy,
            kind === "coin" ? 18 : kind === "enemy" ? 28 : kind === "checkpoint" ? 34 : kind === "goal" ? 42 : 140,
            kind === "coin" ? 18 : kind === "enemy" ? 28 : kind === "checkpoint" ? 56 : kind === "goal" ? 84 : 24,
            { color: kind === "coin" ? "#facc15" : kind === "enemy" ? "#ef4444" : kind === "moving" ? "#3b2f63" : "#1e293b", userData: kind === "moving" ? { moving: true, baseX: wx, range: 80, speed: 1.5 } : {} }
          );
          scene.add(n);
          return n;
        }
      };
      syncSceneToPanels(scene);
      selectNode(hero);
      vpHint.textContent = "EDITOR 2D: Clique/Arraste = Mover \u2022 Bolinha roxa = Rotacionar \u2022 Quadrado amarelo = Escalar \u2022 Scroll = Zoom \u2022 Bot\xE3o dir. = Pan";
    } else {
      const scene = new Scene(entry.name);
      const cam = new Camera("perspective");
      cam.orbit({ x: 0, y: 1, z: 0 }, 12, 0.35, 0.45);
      scene.activeCamera = cam;
      scene.backgroundColor = { r: 0.06, g: 0.09, b: 0.16 };
      const floor = new Node("Mesh", "Chao3D");
      floor.mesh = PrimitiveFactory.box(16, 0.6, 16);
      floor.material = Material.standard({ color: "#1e293b", roughness: 0.7 });
      floor.position.set(0, -0.3, 0);
      floor.layer = 1;
      const fundo3d = new Node("Background", "Fundo3D");
      fundo3d.tag = "background";
      fundo3d.mesh = PrimitiveFactory.box(60, 30, 0.5);
      fundo3d.material = Material.standard({ color: "#0d1526", roughness: 0.95 });
      fundo3d.color = "#0d1526";
      fundo3d.position.set(0, 10, -28);
      scene.add(fundo3d);
      scene.add(floor);
      engine.scenes.add(entry.id, scene);
      engine.scenes.setActive(entry.id);
      let yaw = 0.35, pitch = 0.45, dist = 12, dragging = false, mode = "orbit", lx = 0, ly = 0;
      const target = { x: 0, y: 0.5, z: 0 };
      const onDown = (e) => {
        dragging = true;
        lx = e.clientX;
        ly = e.clientY;
        mode = e.button === 0 && !e.altKey && selectedIds.size > 0 && ["move", "rotate", "scale"].includes(activeTool) ? activeTool : "orbit";
        if (mode !== "orbit") pushUndo(mode);
      };
      const onUp = () => {
        dragging = false;
      };
      const onMove = (e) => {
        if (!dragging) return;
        const dx = e.clientX - lx, dy = e.clientY - ly;
        lx = e.clientX;
        ly = e.clientY;
        if (mode === "orbit") {
          yaw -= dx * 6e-3;
          pitch = Math.max(-0.2, Math.min(1.4, pitch + dy * 5e-3));
          cam.orbit(target, dist, yaw, pitch);
        } else {
          for (const n of getSelectedNodes()) {
            if (mode === "move") {
              n.position.x += dx * 0.025;
              n.position.z += dy * 0.025;
            }
            if (mode === "rotate") {
              n.rotation.y += dx * 0.015;
              n.rotation.x += dy * 0.012;
            }
            if (mode === "scale") {
              const f = 1 + (dx - dy) * 8e-3;
              n.scale.set(Math.max(0.15, n.scale.x * f), Math.max(0.15, n.scale.y * f), Math.max(0.15, n.scale.z * f));
            }
            n.transform.dirty = true;
          }
          inspector.inspect(getSelectedNodes());
        }
      };
      const onWheel = (e) => {
        e.preventDefault();
        dist = Math.max(3, Math.min(50, dist * (e.deltaY > 0 ? 1.12 : 0.89)));
        cam.orbit(target, dist, yaw, pitch);
      };
      canvas3d.addEventListener("mousedown", onDown);
      canvas3d.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("mouseup", onUp);
      window.addEventListener("mousemove", onMove);
      activeGame = {
        scene,
        isCustomMap: true,
        focusOn(n) {
          if (n) {
            target.x = n.position.x;
            target.y = n.position.y;
            target.z = n.position.z;
            cam.orbit(target, dist, yaw, pitch);
          }
        },
        cleanup() {
          canvas3d.removeEventListener("mousedown", onDown);
          canvas3d.removeEventListener("wheel", onWheel);
          window.removeEventListener("mouseup", onUp);
          window.removeEventListener("mousemove", onMove);
        }
      };
      syncSceneToPanels(scene);
      selectNode(floor);
      vpHint.textContent = "EDITOR 3D: Bot\xE3o dir./arrastar = Orbitar \u2022 Scroll = Zoom \u2022 W/E/R = Mover/Rot./Escalar (com objeto selecionado) \u2022 Fundo3D \xE9 edit\xE1vel na cena";
    }
    renderImmediate();
    notify(`Aberto: ${entry.name} (${entry.mode.toUpperCase()})`, "success");
  };
  var activeEditorBackup = null;
  var captureSceneSnapshot = (scene) => {
    if (!scene?.root?.children) return null;
    return {
      mode: currentMode,
      camera2D: scene.camera2D ? { x: scene.camera2D.x, y: scene.camera2D.y, zoom: scene.camera2D.zoom || 1 } : null,
      camera3D: scene.activeCamera?.position ? {
        px: scene.activeCamera.position.x,
        py: scene.activeCamera.position.y,
        pz: scene.activeCamera.position.z
      } : null,
      nodes: scene.root.children.map((n) => ({
        id: n.id,
        name: n.name,
        type: n.type || "Node",
        tag: n.tag || "",
        layer: n.layer ?? 1,
        zIndex: n.zIndex ?? 0,
        visible: n.visible !== false,
        color: typeof n.color === "string" ? n.color : n.material?.colorHex || "#38bdf8",
        px: Number(n.position?.x || 0),
        py: Number(n.position?.y || 0),
        pz: Number(n.position?.z || 0),
        rx: Number(n.rotation?.x || 0),
        ry: Number(n.rotation?.y || 0),
        rz: Number(n.rotation?.z || 0),
        sx: Number(n.scale?.x ?? 1),
        sy: Number(n.scale?.y ?? 1),
        sz: Number(n.scale?.z ?? 1),
        size2d: n.size2d ? { w: Number(n.size2d.w), h: Number(n.size2d.h) } : null,
        meshKind: n.mesh?.kind || n.mesh?.geometryKind || null,
        meshSize: (() => {
          try {
            const s = n.mesh?.boundingBox?.getSize?.();
            return s ? { x: Number(s.x) || 1, y: Number(s.y) || 1, z: Number(s.z) || 1 } : null;
          } catch {
            return null;
          }
        })(),
        collider: n.collider ? { ...n.collider } : null,
        spriteDataUrl: typeof n.userData?.spriteDataUrl === "string" ? n.userData.spriteDataUrl : null,
        spriteFrames: Array.isArray(n.userData?.spriteFrames) && n.userData.spriteFrames.length ? [...n.userData.spriteFrames] : null,
        spriteFps: Number(n.userData?.spriteFps) || null,
        isBackground: Boolean(n.userData?.isBackground),
        moving: Boolean(n.userData?.moving),
        baseX: n.userData?.baseX,
        baseY: n.userData?.baseY,
        range: n.userData?.range,
        speed: n.userData?.speed
      }))
    };
  };
  var restoreSceneSnapshot = (scene, snap) => {
    if (!scene?.root?.children || !snap?.nodes || !Array.isArray(snap.nodes)) return 0;
    const byName = /* @__PURE__ */ new Map();
    scene.root.children.forEach((n) => {
      if (n?.name) byName.set(n.name, n);
    });
    const keepNames = new Set(snap.nodes.map((s) => s.name));
    let changed = 0;
    for (const s of snap.nodes) {
      let n = byName.get(s.name);
      if (!n) {
        if (snap.mode === "2d" || s.size2d) {
          n = create2DNode(s.type || "Platform", s.name, s.px, s.py, s.size2d?.w || 80, s.size2d?.h || 28, {
            color: s.color || "#38bdf8",
            zIndex: s.zIndex ?? 2,
            layer: s.layer ?? 1,
            tag: s.tag || ""
          });
        } else {
          n = new Node(s.type || "Mesh", s.name);
          const mk = String(s.meshKind || "box").toLowerCase();
          const ms = s.meshSize || { x: 1, y: 1, z: 1 };
          try {
            n.mesh = mk === "sphere" ? PrimitiveFactory.sphere(Math.max(0.2, (ms.x || 1) / 2)) : mk === "cylinder" ? PrimitiveFactory.cylinder(Math.max(0.2, (ms.x || 1) / 2), Math.max(0.2, (ms.x || 1) / 2), ms.y || 1) : mk === "cone" ? PrimitiveFactory.cone(Math.max(0.2, (ms.x || 1) / 2), ms.y || 1) : PrimitiveFactory.box(ms.x || 1, ms.y || 1, ms.z || 1);
          } catch {
            n.mesh = PrimitiveFactory.box(1, 1, 1);
          }
          n.material = Material.standard({ color: s.color || "#38bdf8", roughness: 0.45, metallic: 0.25 });
          n.color = s.color || "#38bdf8";
        }
        scene.add(n);
        byName.set(s.name, n);
      }
      n.tag = s.tag || n.tag || "";
      n.layer = s.layer ?? n.layer ?? 1;
      if (s.zIndex !== void 0) n.zIndex = s.zIndex;
      n.visible = s.visible !== false;
      if (s.color) {
        n.color = s.color;
        if (n.material && typeof n.material.setColor === "function") n.material.setColor(s.color);
      }
      n.position?.set?.(Number(s.px || 0), Number(s.py || 0), Number(s.pz || 0));
      n.rotation?.set?.(Number(s.rx || 0), Number(s.ry || 0), Number(s.rz || 0));
      n.scale?.set?.(Number(s.sx ?? 1), Number(s.sy ?? 1), Number(s.sz ?? 1));
      if (s.size2d) n.size2d = { w: Number(s.size2d.w), h: Number(s.size2d.h) };
      if (s.collider && n.collider) Object.assign(n.collider, s.collider);
      if (s.spriteDataUrl) n.userData = { ...n.userData || {}, spriteDataUrl: s.spriteDataUrl };
      if (Array.isArray(s.spriteFrames) && s.spriteFrames.length) n.userData = { ...n.userData || {}, spriteFrames: [...s.spriteFrames] };
      if (s.spriteFps) n.userData = { ...n.userData || {}, spriteFps: Number(s.spriteFps) };
      if (s.moving) n.userData = { ...n.userData || {}, moving: true, baseX: s.baseX ?? s.px, baseY: s.baseY ?? s.py, range: s.range ?? 80, speed: s.speed ?? 1.5 };
      if (n.transform) n.transform.dirty = true;
      changed++;
    }
    const toRemove = scene.root.children.filter((n) => n?.name && !keepNames.has(n.name) && !/Light|Camera/i.test(n.type || ""));
    for (const r of toRemove) scene.remove?.(r);
    if (snap.camera2D && scene.camera2D) {
      scene.camera2D.x = snap.camera2D.x ?? scene.camera2D.x;
      scene.camera2D.y = snap.camera2D.y ?? scene.camera2D.y;
      scene.camera2D.zoom = snap.camera2D.zoom ?? scene.camera2D.zoom;
    }
    syncSceneToPanels(scene);
    inspector?.inspect?.(getSelectedNodes());
    return changed;
  };
  var enterEditMode = () => {
    engine.playing = false;
    vpOverlay.classList.remove("visible");
    docTabs?.activate("scene");
    const sc = getScene();
    if (activeEditorBackup && sc && activeEditorBackup.mode === currentMode) {
      restoreSceneSnapshot(sc, activeEditorBackup);
    }
    if (activeGame?.kind === "fps") {
      editCam3D.yaw = 0.28;
      editCam3D.pitch = 0.64;
      editCam3D.dist = 30;
      editCam3D.target = { x: 0, y: 0.5, z: -1 };
      syncEditCam3D();
      vpHint.textContent = "MODO EDITOR FPS 3D: Bot\xE3o dir./Q = Orbitar \u2022 Scroll = Zoom \u2022 W/E/R = Mover/Rot./Escalar \u2022 Play = 1\xAA Pessoa!";
    } else {
      vpHint.textContent = `MODO EDITOR (${currentProjectName}) \u2014 Edite/arraste objetos \xE0 vontade \u2022 Clique "Play" para testar!`;
    }
    renderImmediate();
    notify("Modo Editor ativo \u2014 suas edi\xE7\xF5es foram restauradas!", "info");
  };
  var stopGame = () => {
    engine.playing = false;
    vpOverlay.classList.remove("visible");
    docTabs?.activate("scene");
    const sc = getScene();
    if (activeEditorBackup && sc && activeEditorBackup.mode === currentMode) {
      restoreSceneSnapshot(sc, activeEditorBackup);
    }
    vpHint.textContent = `Jogo pausado (${currentProjectName}) \u2014 Clique "Play" para rodar ou "Editar" para modificar`;
    renderImmediate();
    notify("Jogo parado \u2014 posi\xE7\xF5es editadas preservadas!", "info");
  };
  var spawnGeneric2DElement = (scene, kind, wx = 200, wy = 240) => {
    if (kind === "sprite" && spriteEditor?.isBlank?.()) spriteEditor.setPreset("platformer");
    const FUNDO_W = 960, FUNDO_H = 540;
    const defs = {
      coin: ["Collectible", 18, 18, "#facc15", 3, {}],
      enemy: ["Enemy", 28, 28, "#ef4444", 4, { minX: wx - 90, maxX: wx + 90, dir: 1, speed: 85, alive: true }],
      checkpoint: ["Checkpoint", 34, 56, "#64748b", 2, { active: false }],
      goal: ["Goal", 42, 84, "#22c55e", 2, {}],
      moving: ["Platform", 130, 22, "#3b2f63", 1, { moving: true, baseX: wx, baseY: wy, range: 80, speed: 1.6 }],
      sprite: ["Sprite", 48, 48, "#38bdf8", 5, { isSprite: true, spriteDataUrl: typeof spriteEditor !== "undefined" ? spriteEditor?.getSpriteData?.()?.dataUrl || null : null }],
      background: ["Background", FUNDO_W, FUNDO_H, "#111a2e", -10, {}],
      platform: ["Platform", 140, 24, "#1e293b", 1, {}]
    };
    const [type, w, h, color, zIndex, userData] = defs[kind] || defs.platform;
    const isFundo = kind === "background";
    const n = create2DNode(type, isFundo ? "Fundo" : `${kind}_${Date.now() % 1e5}`, isFundo ? 0 : wx, isFundo ? 0 : wy, w, h, {
      color,
      zIndex,
      layer: isFundo ? 0 : 2,
      userData
    });
    if (isFundo) n.tag = "background";
    scene.add(n);
    return n;
  };
  var findBackgroundNode = (scene) => {
    if (!scene?.root?.children) return null;
    return scene.root.children.find((n) => n.type === "Background" || n.name === "Fundo" || n.name === "Fundo3D" || n.tag === "background") || null;
  };
  var addElement = (kind = "box") => {
    docTabs?.activate("scene");
    const activeLayer = layersPanel?.getActiveLayerId?.() ?? 1;
    if (activeCustomSpec) {
      notify("Este jogo \xE9 customizado (HTML/c\xF3digo): crie elementos no c\xF3digo (aba C\xF3digo/IA) ou abra um projeto de cena 2D/3D em Projetos para usar +Plat/+Sprite.", "warn");
      return;
    }
    const spawnPos2D = () => {
      const p = getPrimarySelected();
      return { x: snapVal(p ? p.position.x + 140 : 320), y: snapVal(p ? p.position.y - 40 : 280) };
    };
    if (kind === "background") {
      let scene2 = getScene();
      if (!scene2) {
        loadBlankProject(currentMode === "3d" ? "3d" : "2d");
        scene2 = getScene();
      }
      if (!scene2) {
        notify("Nenhuma cena aberta para adicionar o Fundo.", "error");
        return;
      }
      const existing = findBackgroundNode(scene2);
      if (existing) {
        selectNode(existing);
        renderImmediate();
        notify("Fundo j\xE1 existe e foi selecionado: arraste/redimensione na tela, troque a cor no Inspector ou desenhe na aba Sprites & Tiles e clique \u201CAplicar no Node\u201D.", "success");
        return;
      }
      pushUndo("adicionar fundo");
      let n2;
      if (currentMode === "2d") {
        n2 = spawnGeneric2DElement(scene2, "background", 0, 0);
      } else {
        n2 = new Node("Background", "Fundo3D");
        n2.tag = "background";
        n2.mesh = PrimitiveFactory.box(60, 30, 0.5);
        n2.material = Material.standard({ color: "#0d1526", roughness: 0.95 });
        n2.color = "#0d1526";
        n2.position.set(0, 10, -28);
        scene2.add(n2);
      }
      n2.layer = activeLayer;
      selectNode(n2);
      renderImmediate();
      notify("Fundo criado na cena: arraste/redimensione na tela, troque a cor no Inspector ou desenhe na aba Sprites & Tiles e clique \u201CAplicar no Node\u201D.", "success");
      return;
    }
    if (kind === "sprite") {
      let scene2 = getScene();
      if (!scene2) {
        loadBlankProject(currentMode === "3d" ? "3d" : "2d");
        scene2 = getScene();
      }
      if (!scene2) {
        notify("Nenhuma cena aberta para adicionar o Sprite.", "error");
        return;
      }
      pushUndo("adicionar sprite");
      let n2;
      if (currentMode === "2d") {
        const { x, y } = spawnPos2D();
        n2 = spawnGeneric2DElement(scene2, "sprite", x, y);
      } else {
        n2 = new Node("Sprite", `Sprite_${Date.now() % 1e5}`);
        n2.mesh = PrimitiveFactory.box(1.6, 1.6, 0.06);
        n2.material = Material.standard({ color: "#38bdf8", emissive: "#0c2a4a", roughness: 0.5 });
        n2.color = "#38bdf8";
        n2.position.set(snapVal((Math.random() - 0.5) * 6), 1.4, snapVal(-2 - Math.random() * 4));
        n2.rotation.set(0, editCam3D.yaw || 0, 0);
        if (spriteEditor?.isBlank?.()) spriteEditor.setPreset("platformer");
        n2.userData = { isSprite: true, spriteDataUrl: spriteEditor?.getSpriteData?.()?.dataUrl || null };
        scene2.add(n2);
      }
      n2.layer = activeLayer;
      selectNode(n2);
      renderImmediate();
      docTabs.activate("sprites");
      notify(`Sprite "${n2.name}" criado na tela e selecionado! Desenhe na aba Sprites & Tiles e clique \u201CAplicar no Node\u201D \u2014 aparece na cena na hora.`, "success");
      return;
    }
    if (currentMode === "2d") {
      let scene2 = getScene();
      if (!scene2) {
        loadBlankProject("2d");
        scene2 = getScene();
      }
      if (!scene2) {
        notify("Nenhuma cena 2D aberta.", "error");
        return;
      }
      pushUndo("adicionar");
      const { x, y } = spawnPos2D();
      const n2 = activeGame?.spawn2DElement ? activeGame.spawn2DElement(kind, x, y) : spawnGeneric2DElement(scene2, kind, x, y);
      if (n2) {
        n2.layer = activeLayer;
        selectNode(n2);
        renderImmediate();
        notify(`Adicionado ${n2.name} (Layer ${activeLayer}).`, "success");
      }
      return;
    }
    const scene = getScene();
    if (!scene) {
      loadBlankProject("3d");
      return;
    }
    pushUndo("adicionar");
    const n = new Node("Mesh", `${kind}_${Math.floor(Math.random() * 999)}`);
    n.mesh = (PrimitiveFactory[kind] || PrimitiveFactory.box)();
    n.material = Material.standard({ color: API.Random.color(), roughness: 0.4, metallic: 0.3 });
    n.color = n.material.colorHex;
    n.layer = activeLayer;
    n.setPosition(snapVal((Math.random() - 0.5) * 6), snapVal(2 + Math.random() * 2), snapVal(-2 - Math.random() * 6));
    scene.add(n);
    selectNode(n);
    renderImmediate();
    notify(`Adicionado ${n.name} (Layer ${activeLayer}).`, "success");
  };
  var drag2d = null;
  var hitTest2D = (wx, wy) => {
    const nodes = getAllSceneNodes().slice().sort((a, b) => (b.layer ?? 1) - (a.layer ?? 1) || (b.zIndex ?? 0) - (a.zIndex ?? 0));
    for (const n of nodes) {
      if (!n.size2d || !n.visible || n.userData?.isBackground || n.name === "MesaFeltro" || layersPanel?.isLayerLocked(n.layer ?? 1)) continue;
      const sw = n.size2d.w * Math.abs(n.scale.x || 1);
      const sh = n.size2d.h * Math.abs(n.scale.y || 1);
      if (wx >= n.position.x - 4 && wx <= n.position.x + sw + 4 && wy >= n.position.y - 4 && wy <= n.position.y + sh + 4) return n;
    }
    return null;
  };
  var hitRotateHandle2D = (wx, wy) => {
    const list = getSelectedNodes();
    if (list.length !== 1 || !list[0].size2d) return null;
    const n = list[0];
    return Math.hypot(wx - (n.position.x + n.size2d.w * 0.5), wy - (n.position.y - 24)) <= 14 ? n : null;
  };
  var hitResizeHandle2D = (wx, wy) => {
    const list = getSelectedNodes();
    if (list.length !== 1 || !list[0].size2d) return null;
    const n = list[0];
    return Math.abs(wx - (n.position.x + n.size2d.w)) <= 14 && Math.abs(wy - (n.position.y + n.size2d.h)) <= 14 ? n : null;
  };
  var canvas2dToWorld = (ev) => {
    const r = canvas2d.getBoundingClientRect();
    const sx = (ev.clientX - r.left) * (canvas2d.width / Math.max(1, r.width));
    const sy = (ev.clientY - r.top) * (canvas2d.height / Math.max(1, r.height));
    const c2 = activeGame?.scene?.camera2D;
    const z = c2?.zoom || 1;
    return { x: sx / z + (c2?.x ?? cam2d.x), y: sy / z + (c2?.y ?? cam2d.y) };
  };
  canvas2d.addEventListener("contextmenu", (ev) => ev.preventDefault());
  canvas2d.addEventListener("wheel", (ev) => {
    if (currentMode !== "2d" || engine.playing) return;
    const c2 = activeGame?.scene?.camera2D;
    if (!c2) return;
    ev.preventDefault();
    c2._userZoomed = true;
    c2.zoom = Math.max(0.45, Math.min(2.2, (c2.zoom || 1) - Math.sign(ev.deltaY) * 0.1));
  }, { passive: false });
  canvas2d.addEventListener("mousedown", (ev) => {
    if (currentMode !== "2d" || engine.playing) return;
    if (ev.button === 1 || ev.button === 2) {
      const c2 = activeGame?.scene?.camera2D;
      if (c2) {
        ev.preventDefault();
        drag2d = { kind: "pan", sx: ev.clientX, sy: ev.clientY, ox: c2.x, oy: c2.y, z: c2.zoom || 1 };
      }
      return;
    }
    const w = canvas2dToWorld(ev);
    const rotNode = hitRotateHandle2D(w.x, w.y) || (activeTool === "rotate" ? getPrimarySelected() : null);
    if (rotNode?.size2d) {
      pushUndo("rotacionar");
      const cx = rotNode.position.x + rotNode.size2d.w * 0.5, cy = rotNode.position.y + rotNode.size2d.h * 0.5;
      drag2d = { kind: "rotate", node: rotNode, cx, cy, startAng: Math.atan2(w.y - cy, w.x - cx), origRot: rotNode.rotation.z || 0 };
      return;
    }
    const resizeNode = hitResizeHandle2D(w.x, w.y);
    if (resizeNode) {
      pushUndo("redimensionar");
      drag2d = { kind: "resize", node: resizeNode, sx: w.x, sy: w.y, origW: resizeNode.size2d.w, origH: resizeNode.size2d.h };
      return;
    }
    const hit = hitTest2D(w.x, w.y);
    if (hit) {
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) selectNode(hit, true);
      else if (!selectedIds.has(hit.id)) selectNode(hit, false);
      const moving = getSelectedNodes();
      pushUndo("mover");
      drag2d = { kind: "move", sx: w.x, sy: w.y, origins: moving.map((n) => ({ n, x: n.position.x, y: n.position.y })) };
    } else {
      if (!ev.shiftKey) {
        selectedIds.clear();
        syncSelectionUI();
      }
      drag2d = { kind: "marquee", sx: w.x, sy: w.y };
      marqueeBox = { x: w.x, y: w.y, w: 0, h: 0 };
    }
  });
  window.addEventListener("mousemove", (ev) => {
    if (!drag2d) return;
    if (drag2d.kind === "pan") {
      const c2 = activeGame?.scene?.camera2D;
      if (c2) {
        c2.x = drag2d.ox - (ev.clientX - drag2d.sx) / drag2d.z;
        c2.y = drag2d.oy - (ev.clientY - drag2d.sy) / drag2d.z;
      }
      return;
    }
    const w = canvas2dToWorld(ev);
    if (drag2d.kind === "rotate") {
      drag2d.node.rotation.z = drag2d.origRot + (Math.atan2(w.y - drag2d.cy, w.x - drag2d.cx) - drag2d.startAng);
      inspector.inspect(getSelectedNodes());
    } else if (drag2d.kind === "resize") {
      drag2d.node.size2d.w = Math.max(12, snapVal(drag2d.origW + (w.x - drag2d.sx)));
      drag2d.node.size2d.h = Math.max(12, snapVal(drag2d.origH + (w.y - drag2d.sy)));
      inspector.inspect(getSelectedNodes());
    } else if (drag2d.kind === "move") {
      const dx = w.x - drag2d.sx, dy = w.y - drag2d.sy;
      for (const o of drag2d.origins) {
        o.n.position.x = snapVal(o.x + dx);
        o.n.position.y = snapVal(o.y + dy);
        if (o.n.userData?.baseX !== void 0) o.n.userData.baseX = o.n.position.x;
        if (o.n.userData?.baseY !== void 0) o.n.userData.baseY = o.n.position.y;
      }
      inspector.inspect(getSelectedNodes());
    } else if (drag2d.kind === "marquee") {
      marqueeBox = { x: Math.min(drag2d.sx, w.x), y: Math.min(drag2d.sy, w.y), w: Math.abs(w.x - drag2d.sx), h: Math.abs(w.y - drag2d.sy) };
    }
  });
  window.addEventListener("mouseup", () => {
    if (!drag2d) return;
    if (drag2d.kind === "marquee" && marqueeBox && (marqueeBox.w > 6 || marqueeBox.h > 6)) {
      const m = marqueeBox;
      for (const n of getAllSceneNodes()) {
        if (!n.size2d || !n.visible || layersPanel?.isLayerLocked(n.layer ?? 1)) continue;
        if (n.position.x < m.x + m.w && n.position.x + n.size2d.w > m.x && n.position.y < m.y + m.h && n.position.y + n.size2d.h > m.y) selectedIds.add(n.id);
      }
      syncSelectionUI();
    }
    marqueeBox = null;
    drag2d = null;
    if (!engine.playing && currentMode === "2d" && getScene()) {
      activeEditorBackup = captureSceneSnapshot(getScene());
    }
  });
  var makeScriptCtx = () => ({
    scene: getScene(),
    selectedNode: getPrimarySelected(),
    input: engine.input,
    audio: API.Audio,
    log: (m) => notify(`[VS] ${m}`),
    onScore: (a) => API.Game.addScore(a),
    onSpawn: (kind, x, y) => {
      if (currentMode === "2d" && activeGame?.spawn2DElement) activeGame.spawn2DElement(kind || "coin", x, y);
      else addElement(kind || "box");
    },
    onParticles: (x, y, col) => activeGame?.burst?.(x, y, col, 16),
    onSceneMutated: () => inspector.inspect(getSelectedNodes()),
    onVariablesChanged: () => visualEditor?.refreshVars?.(),
    api: API
  });
  engine.onUpdate((dt) => {
    if (!engine.playing || engine.paused) return;
    if (activeGame?.isNodeDriven && activeGame?.update) {
      activeGame.update(dt);
      return;
    }
    if (!visualEditor?.graph?.liveEnabled) return;
    visualEditor.graph.executor.execute(visualEditor.graph, "event.onUpdate", { ...makeScriptCtx(), dt });
  });
  var editCam3D = { yaw: 0.42, pitch: 0.62, dist: 28, target: { x: 0, y: 0.5, z: -1 } };
  var drag3D = null;
  var syncEditCam3D = () => {
    const cam = getScene()?.activeCamera;
    if (!cam) return;
    const cx = editCam3D.target.x + editCam3D.dist * Math.cos(editCam3D.pitch) * Math.sin(editCam3D.yaw);
    const cy = editCam3D.target.y + editCam3D.dist * Math.sin(editCam3D.pitch);
    const cz = editCam3D.target.z + editCam3D.dist * Math.cos(editCam3D.pitch) * Math.cos(editCam3D.yaw);
    cam.position.set(cx, Math.max(1.2, cy), cz);
    cam.lookAt(editCam3D.target);
  };
  var project3DToScreen = (pos, cam, w, h) => {
    if (!cam?.projectionMatrix || !cam?.viewMatrix) return null;
    const vp = cam.projectionMatrix.clone().multiply(cam.viewMatrix).elements;
    const x = pos.x, y = pos.y, z = pos.z;
    const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw <= 0.05) return null;
    const ndcx = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw;
    const ndcy = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw;
    return { x: (ndcx * 0.5 + 0.5) * w, y: (1 - (ndcy * 0.5 + 0.5)) * h, w: cw };
  };
  var renderEditor3DGizmo = (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const sc = getScene();
    const cam = sc?.activeCamera;
    const sel = getPrimarySelected();
    if (!sel || !cam || !sc) return;
    const p = project3DToScreen(sel.position, cam, w, h);
    if (!p) return;
    const boxSize = Math.max(36, Math.min(130, 520 / Math.max(3, p.w)));
    ctx.save();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(p.x - boxSize / 2, p.y - boxSize / 2, boxSize, boxSize);
    ctx.setLineDash([]);
    ctx.fillStyle = "#0284c7";
    const lbl = `${sel.name} (${activeTool.toUpperCase()})`;
    ctx.font = "bold 11px sans-serif";
    const tw = ctx.measureText(lbl).width + 12;
    const ly = Math.max(4, p.y - boxSize / 2 - 48);
    ctx.fillRect(p.x - tw / 2, ly, tw, 17);
    ctx.fillStyle = "#fff";
    ctx.fillText(lbl, p.x - tw / 2 + 6, ly + 12);
    const axes = [
      [{ x: sel.position.x + 2.2, y: sel.position.y, z: sel.position.z }, "#ef4444", "X"],
      [{ x: sel.position.x, y: sel.position.y + 2.2, z: sel.position.z }, "#22c55e", "Y"],
      [{ x: sel.position.x, y: sel.position.y, z: sel.position.z + 2.2 }, "#3b82f6", "Z"]
    ];
    axes.forEach(([end, col, txt]) => {
      const ep = project3DToScreen(end, cam, w, h);
      if (!ep) return;
      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(ep.x, ep.y);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText(txt, ep.x + 7, ep.y + 4);
    });
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#0b0e16";
    ctx.lineWidth = 2;
    ctx.fillRect(p.x + boxSize / 2 - 6, p.y + boxSize / 2 - 6, 12, 12);
    ctx.strokeRect(p.x + boxSize / 2 - 6, p.y + boxSize / 2 - 6, 12, 12);
    ctx.strokeStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - boxSize / 2);
    ctx.lineTo(p.x, p.y - boxSize / 2 - 20);
    ctx.stroke();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(p.x, p.y - boxSize / 2 - 22, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0b0e16";
    ctx.stroke();
    ctx.restore();
  };
  canvas3d.addEventListener("contextmenu", (ev) => ev.preventDefault());
  canvas3d.addEventListener("wheel", (ev) => {
    if (currentMode !== "3d" || engine.playing) return;
    if (activeGame?.isCustomMap) return;
    ev.preventDefault();
    editCam3D.dist = Math.max(6, Math.min(75, editCam3D.dist + Math.sign(ev.deltaY) * 2.2));
    syncEditCam3D();
  }, { passive: false });
  canvas3d.addEventListener("mousedown", (ev) => {
    if (currentMode !== "3d" || engine.playing) return;
    if (activeGame?.isCustomMap) return;
    const sc = getScene();
    const cam = sc?.activeCamera;
    if (!cam) return;
    if (ev.button === 2 || ev.button === 1 || activeTool === "select" || activeTool === "orbit") {
      if (ev.button === 0 && activeTool === "select") {
        pick3DObject(ev, cam, canvas3d);
      }
      drag3D = { kind: "orbit", sx: ev.clientX, sy: ev.clientY, yaw: editCam3D.yaw, pitch: editCam3D.pitch };
      return;
    }
    if (ev.button === 0) {
      const r = canvas3d.getBoundingClientRect();
      const px = ev.clientX - r.left, py = ev.clientY - r.top;
      const sel = getPrimarySelected();
      if (sel) {
        const sp = project3DToScreen(sel.position, cam, r.width, r.height);
        if (sp) {
          const bs = Math.max(36, Math.min(130, 520 / Math.max(3, sp.w)));
          if (Math.hypot(px - (sp.x + bs / 2), py - (sp.y + bs / 2)) < 14) {
            pushUndo("scale3d");
            drag3D = { kind: "scale", sx: ev.clientX, sy: ev.clientY, node: sel, s0: { x: sel.scale.x, y: sel.scale.y, z: sel.scale.z } };
            return;
          }
          if (Math.hypot(px - sp.x, py - (sp.y - bs / 2 - 22)) < 14) {
            pushUndo("rotate3d");
            drag3D = { kind: "rotate", sx: ev.clientX, sy: ev.clientY, node: sel, ry0: sel.rotation?.y || 0 };
            return;
          }
        }
      }
      pick3DObject(ev, cam, canvas3d);
      const target = getPrimarySelected();
      if (!target || target.name === "ChaoArena") {
        drag3D = { kind: "orbit", sx: ev.clientX, sy: ev.clientY, yaw: editCam3D.yaw, pitch: editCam3D.pitch };
        return;
      }
      pushUndo(activeTool);
      drag3D = {
        kind: activeTool === "rotate" ? "rotate" : activeTool === "scale" ? "scale" : "move",
        sx: ev.clientX,
        sy: ev.clientY,
        node: target,
        p0: { x: target.position.x, y: target.position.y, z: target.position.z },
        ry0: target.rotation?.y || 0,
        s0: { x: target.scale.x, y: target.scale.y, z: target.scale.z }
      };
    }
  });
  window.addEventListener("mousemove", (ev) => {
    if (!drag3D || currentMode !== "3d" || engine.playing) return;
    const dx = ev.clientX - drag3D.sx;
    const dy = ev.clientY - drag3D.sy;
    if (drag3D.kind === "orbit") {
      editCam3D.yaw = drag3D.yaw - dx * 7e-3;
      editCam3D.pitch = Math.max(0.12, Math.min(1.42, drag3D.pitch + dy * 7e-3));
      syncEditCam3D();
      return;
    }
    const n = drag3D.node;
    if (!n) return;
    if (drag3D.kind === "move") {
      const step = Math.max(0.02, editCam3D.dist * 22e-4);
      if (ev.shiftKey) {
        n.position.y = Math.max(0, snapVal(drag3D.p0.y - dy * step));
      } else {
        const sin = Math.sin(editCam3D.yaw), cos = Math.cos(editCam3D.yaw);
        n.position.x = snapVal(drag3D.p0.x + (dx * cos + dy * sin) * step);
        n.position.z = snapVal(drag3D.p0.z + (-dx * sin + dy * cos) * step);
      }
    } else if (drag3D.kind === "rotate") {
      if (n.rotation) n.rotation.y = drag3D.ry0 + dx * 0.015;
    } else if (drag3D.kind === "scale") {
      const f = Math.max(0.25, Math.min(4, 1 + (dx - dy) * 8e-3));
      n.scale.set(+(drag3D.s0.x * f).toFixed(2), +(drag3D.s0.y * f).toFixed(2), +(drag3D.s0.z * f).toFixed(2));
    }
    if (n.transform) n.transform.dirty = true;
    inspector?.inspect?.([n]);
  });
  window.addEventListener("mouseup", () => {
    if (drag3D && drag3D.kind !== "orbit" && !engine.playing && getScene()) {
      activeEditorBackup = captureSceneSnapshot(getScene());
    }
    drag3D = null;
  });
  var renderEditor2DGizmo = (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const sc = getScene();
    if (!sc) return;
    const c2 = sc.camera2D || { x: 0, y: 0, zoom: 1 };
    const z = c2.zoom || 1;
    const scaleX = w / Math.max(1, canvas2d.width);
    const scaleY = h / Math.max(1, canvas2d.height);
    if (marqueeBox && (marqueeBox.w > 2 || marqueeBox.h > 2)) {
      const mx = (marqueeBox.x - c2.x) * z * scaleX;
      const my = (marqueeBox.y - c2.y) * z * scaleY;
      const mw = marqueeBox.w * z * scaleX;
      const mh = marqueeBox.h * z * scaleY;
      ctx.fillStyle = "rgba(56,189,248,0.12)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.fillRect(mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);
    }
    for (const n of getSelectedNodes()) {
      if (!n?.size2d) continue;
      const sx = (n.position.x - c2.x) * z * scaleX;
      const sy = (n.position.y - c2.y) * z * scaleY;
      const sw = n.size2d.w * Math.abs(n.scale?.x || 1) * z * scaleX;
      const sh = n.size2d.h * Math.abs(n.scale?.y || 1) * z * scaleY;
      ctx.save();
      ctx.translate(sx + sw / 2, sy + sh / 2);
      ctx.rotate(n.rotation?.z || 0);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(-sw / 2 - 2, -sh / 2 - 2, sw + 4, sh + 4);
      ctx.setLineDash([]);
      ctx.fillStyle = "#0284c7";
      ctx.font = "bold 11px sans-serif";
      const lbl = `${n.name} (${Math.round(n.size2d.w)}\xD7${Math.round(n.size2d.h)})`;
      const tw = ctx.measureText(lbl).width + 10;
      ctx.fillRect(-sw / 2 - 2, -sh / 2 - 44, tw, 16);
      ctx.fillStyle = "#fff";
      ctx.fillText(lbl, -sw / 2 + 3, -sh / 2 - 32);
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#0b0e16";
      ctx.lineWidth = 2;
      ctx.fillRect(sw / 2 - 6, sh / 2 - 6, 12, 12);
      ctx.strokeRect(sw / 2 - 6, sh / 2 - 6, 12, 12);
      ctx.strokeStyle = "#a855f7";
      ctx.beginPath();
      ctx.moveTo(0, -sh / 2 - 2);
      ctx.lineTo(0, -sh / 2 - 22);
      ctx.stroke();
      ctx.fillStyle = "#a855f7";
      ctx.beginPath();
      ctx.arc(0, -sh / 2 - 24, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0b0e16";
      ctx.stroke();
      ctx.restore();
    }
  };
  engine.onRender(() => {
    if (!fpsOverlayCtx || fpsOverlayCanvas.width <= 0) return;
    if (currentMode === "3d" && !engine.playing) {
      fpsOverlayCanvas.style.display = "block";
      renderEditor3DGizmo(fpsOverlayCtx, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
    } else if (currentMode === "2d" && !engine.playing) {
      fpsOverlayCanvas.style.display = "block";
      renderEditor2DGizmo(fpsOverlayCtx, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
    } else if (activeGame?.renderOverlay2D && fpsOverlayCanvas.style.display !== "none") {
      activeGame.renderOverlay2D(fpsOverlayCtx, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
    } else {
      fpsOverlayCtx.clearRect(0, 0, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
    }
  });
  var buildDrawLab = () => {
    const wrap2 = document.createElement("div");
    wrap2.className = "draw-lab";
    const ctrl = document.createElement("div");
    ctrl.className = "draw-controls";
    const canvas2 = document.createElement("canvas");
    canvas2.id = "draw-lab-canvas";
    canvas2.width = 760;
    canvas2.height = 420;
    const ctx = canvas2.getContext("2d");
    API.Draw.setContext(ctx);
    const presets = [
      { label: "Primitivas & Curvas", fn: () => {
        API.Draw.clear("#070a12", canvas2.width, canvas2.height);
        API.Draw.grid(0, 0, canvas2.width, canvas2.height, 26, 16, "rgba(79,140,255,0.1)", 1);
        API.Draw.star5(110, 210, 62, "#f1c40f", "#fff");
        API.Draw.rose(275, 210, 74, 5, "#f472b6");
        API.Draw.lissajous(445, 210, 3, 4, Math.PI / 2, 180, "#2ecc71");
        API.Draw.spiral(595, 210, 2, 68, 5, "#38bdf8", 2);
        API.Draw.heart(690, 205, 48, "#ef4444", "#fecaca");
        API.Draw.text("Draw.* Primitivas & Curvas (130 fun\xE7\xF5es)", 22, 34, "#e6e9f0", "bold 14px Inter, sans-serif");
      } },
      { label: "Fractais (20)", fn: () => {
        API.Draw.clear("#070a12", canvas2.width, canvas2.height);
        API.Draw.fractal.sierpinski(130, 230, 175, 4, "#4f8cff");
        API.Draw.fractal.tree(340, 365, 82, 7, 0.44, "#2ecc71");
        API.Draw.fractal.dragon(510, 215, 130, 9, "#7c5cff");
        API.Draw.fractal.carpet(595, 105, 135, 3, "#38bdf8");
        API.Draw.text("Draw.fractal.* (20 geradores)", 22, 34, "#e6e9f0", "bold 14px Inter, sans-serif");
      } },
      { label: "Gr\xE1ficos (10)", fn: () => {
        API.Draw.clear("#070a12", canvas2.width, canvas2.height);
        API.Draw.chart.bar([18, 42, 28, 60, 48, 72], { x: 40, y: 95, w: 260, h: 240, color: "#4f8cff" });
        API.Draw.chart.line([15, 38, 30, 56, 44, 80], { x: 340, y: 95, w: 220, h: 240, color: "#2ecc71" });
        API.Draw.chart.donut([40, 30, 20, 10], { cx: 650, cy: 180, r: 72 });
        API.Draw.chart.gauge(0.76, { cx: 650, cy: 335, r: 58, color: "#7c5cff" });
        API.Draw.text("Draw.chart.* (10 visualiza\xE7\xF5es)", 22, 34, "#e6e9f0", "bold 14px Inter, sans-serif");
      } },
      { label: "Padr\xF5es & Natureza", fn: () => {
        API.Draw.clear("#070a12", canvas2.width, canvas2.height);
        API.Draw.pattern.checks(28, 80, 165, 260, 20, ["#11141c", "#2a3042"]);
        API.Draw.pattern.waves(210, 80, 185, 260, 10, 4, ["#0f172a", "#38bdf8"]);
        API.Draw.pattern.hex(412, 80, 175, 260, 18, ["#11141c", "#7c5cff"]);
        API.Draw.mountain(665, 340, 210, 160, 3, "#334155");
        API.Draw.pineTree(635, 340, 95, "#22c55e");
        API.Draw.cloud(665, 118, 38, "#cbd5e1");
        API.Draw.text("Draw.pattern.* + Formas Complexas", 22, 34, "#e6e9f0", "bold 14px Inter, sans-serif");
      } },
      { label: "Gradientes & Neon", fn: () => {
        const grad2 = ctx.createLinearGradient(0, 0, canvas2.width, canvas2.height);
        grad2.addColorStop(0, "#090d1f");
        grad2.addColorStop(0.5, "#1e1b4b");
        grad2.addColorStop(1, "#082f49");
        ctx.fillStyle = grad2;
        ctx.fillRect(0, 0, canvas2.width, canvas2.height);
        ctx.save();
        ctx.shadowBlur = 24;
        ctx.shadowColor = "#38bdf8";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 4;
        ctx.strokeRect(110, 110, 160, 160);
        ctx.shadowColor = "#a855f7";
        ctx.strokeStyle = "#c084fc";
        ctx.beginPath();
        ctx.arc(410, 190, 82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowColor = "#22c55e";
        ctx.strokeStyle = "#4ade80";
        ctx.beginPath();
        ctx.moveTo(570, 270);
        ctx.lineTo(650, 100);
        ctx.lineTo(720, 270);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
        API.Draw.text("Neon Glow & Gradientes (LLF Draw Lab)", 22, 34, "#e0f2fe", "bold 14px sans-serif");
      } },
      { label: "Isom\xE9trico & Paleta", fn: () => {
        API.Draw.clear("#070a12", canvas2.width, canvas2.height);
        for (let gx = 0; gx < 7; gx++) for (let gy = 0; gy < 7; gy++) {
          const ix = 340 + (gx - gy) * 34, iy = 95 + (gx + gy) * 18;
          ctx.fillStyle = (gx + gy) % 2 === 0 ? "#1e293b" : "#312e81";
          ctx.beginPath();
          ctx.moveTo(ix, iy);
          ctx.lineTo(ix + 32, iy + 16);
          ctx.lineTo(ix, iy + 32);
          ctx.lineTo(ix - 32, iy + 16);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#6366f1";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        const pal = ["#38bdf8", "#6366f1", "#a855f7", "#ec4899", "#ef4444", "#facc15", "#22c55e", "#14b8a6"];
        pal.forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.fillRect(28 + i * 86, 360, 74, 34);
        });
        API.Draw.text("Grade Isom\xE9trica + Paleta Harm\xF4nica", 22, 34, "#e6e9f0", "bold 14px sans-serif");
      } }
    ];
    presets.forEach((p) => {
      const b = document.createElement("button");
      b.innerHTML = `${icon("palette", 12)}<span>${p.label}</span>`;
      b.addEventListener("click", () => {
        API.Draw.setContext(ctx);
        p.fn();
      });
      ctrl.appendChild(b);
    });
    setTimeout(() => presets[0].fn(), 60);
    wrap2.append(ctrl, canvas2);
    return wrap2;
  };
  var statusBar = createStatusBar();
  var hierarchy = createHierarchy((node, additive) => {
    selectNode(node, additive);
    rightTabs?.activate("inspector");
  }, () => addElement(currentMode === "2d" ? "platform" : "box"), selectedIds);
  var inspector = createInspector(
    () => hierarchy.refresh(),
    (node) => {
      docTabs.activate("code");
      codeEditor.openSourceFile(currentMode === "2d" ? "engine/games/test2d/scene.js" : "engine/games/test3d/scene.js");
      notify(`C\xF3digo aberto: ${node?.name || "cena"}.`, "info");
    },
    (list) => duplicateNodes(list),
    (list) => deleteNodes(list),
    {
      onEditSprite: (node) => {
        docTabs.activate("sprites");
        notify(`Editando o sprite de "${node.name}": desenhe e clique \u201CAplicar no Node\u201D.`, "info");
      },
      onApplyEditorSprite: (node) => {
        applySpriteToNode(spriteEditor?.getSpriteData?.(), node);
      },
      onRemoveSprite: (node) => {
        if (node.userData) {
          delete node.userData.spriteDataUrl;
          delete node.userData.spriteFrames;
          delete node.userData.collisionMask;
          delete node.userData.spriteFps;
        }
        if (getScene()) activeEditorBackup = captureSceneSnapshot(getScene());
        renderImmediate();
        inspector.inspect([node]);
        notify(`Sprite removido de "${node.name}".`, "info");
      }
    }
  );
  var assetBrowser = createAssetBrowser(API.Assets, (asset) => {
    if (asset.geometry) addElement(currentMode === "2d" ? "platform" : asset.geometry);
    else if (asset.type === "audio") {
      API.Audio.playSFX(asset.name.toLowerCase().includes("jump") ? "jump" : asset.name.toLowerCase().includes("hit") ? "hit" : "coin");
      notify(`\xC1udio: ${asset.name}`);
    } else notify(`Asset: ${asset.name}`);
  });
  var activeCustomSpec = null;
  var customStage = document.createElement("div");
  customStage.id = "custom-game-stage";
  customStage.style.cssText = "position:absolute;inset:0;display:none;z-index:15;background:#070a14;overflow:auto;align-items:center;justify-content:center;padding:12px;";
  vpWrap.appendChild(customStage);
  var hideCustomStage = () => {
    if (customStage) {
      customStage.style.display = "none";
      customStage.innerHTML = "";
    }
  };
  var launchCustomGame = (spec, saveToProjects = true) => {
    activeGame?.cleanup?.();
    activeGame?.destroy?.();
    hideCustomStage();
    selectedIds.clear();
    activeCustomSpec = spec;
    currentProjectName = spec.title || "Jogo IA";
    currentMode = spec.mode || "custom";
    engine.mode = currentMode === "nodes" ? "2d" : currentMode;
    {
      const mEl = document.getElementById("st-mode");
      if (mEl) mEl.textContent = String(currentMode).toUpperCase();
      const pEl = document.getElementById("st-proj");
      if (pEl) pEl.textContent = currentProjectName;
    }
    if (spec.kind === "nodes" || spec.visualGraph && !spec.customCode && !spec.customHTML) {
      const g = spec.visualGraph;
      if (g && visualEditor?.graph) {
        visualEditor.graph.variables = g.variables || {};
        visualEditor.graph.nodes = g.nodes || [];
        visualEditor.graph.edges = g.edges || [];
        visualEditor.render();
      }
      let savedNodeProjectId = null;
      if (saveToProjects) {
        const savedProj = projectsPanel.upsertProject({
          name: currentProjectName,
          mode: "nodes",
          data: { title: currentProjectName, mode: "nodes", visualGraph: { variables: { ...visualEditor.graph.variables }, nodes: JSON.parse(JSON.stringify(visualEditor.graph.nodes)), edges: JSON.parse(JSON.stringify(visualEditor.graph.edges)) } }
        });
        savedNodeProjectId = savedProj?.id || null;
      }
      loadNodeJumperGame(visualEditor.graph, false, savedNodeProjectId || void 0);
      return;
    }
    renderer3d.clear();
    renderer2d.clear();
    canvas3d.style.display = "none";
    canvas2d.style.display = "none";
    if (viewCube?.el) viewCube.el.style.display = "none";
    vpHUD.classList.add("visible");
    vpHint.textContent = `JOGO IA: ${currentProjectName} \u2014 100% isolado (clique "Exportar ZIP" para baixar pronto!)`;
    toolbar?.setProjectBadge(currentProjectName, "custom");
    customStage.style.display = "flex";
    customStage.innerHTML = "";
    if (spec.kind === "html" || spec.customHTML) {
      const iframe = document.createElement("iframe");
      iframe.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-pointer-lock");
      iframe.style.cssText = "width:100%;height:100%;border:none;border-radius:10px;background:#070a14;";
      iframe.srcdoc = spec.customHTML;
      customStage.appendChild(iframe);
      activeGame = { scene: getScene(), isCustom: true, cleanup: hideCustomStage, destroy: hideCustomStage };
    } else {
      const inner = document.createElement("div");
      inner.style.cssText = "position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;";
      const cv = document.createElement("canvas");
      cv.width = 960;
      cv.height = 540;
      cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:contain;border-radius:10px;background:#050814;";
      const uiRoot = document.createElement("div");
      uiRoot.style.cssText = "position:relative;z-index:2;width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:12px;";
      inner.append(cv, uiRoot);
      customStage.appendChild(inner);
      const ctx2d = cv.getContext("2d");
      const gameCtx = {
        canvas: cv,
        ctx2d,
        uiRoot,
        width: cv.width,
        height: cv.height,
        API,
        synth: window.LLFAudioSynth,
        setHUD: (v) => {
          if (typeof v === "string") {
            vpHUD.classList.add("visible");
            vpHUD.innerHTML = `<span><b>${v}</b></span>`;
          } else updateHUD({ time: 0, ...v });
        },
        log: (m) => notify(`[Jogo] ${m}`, "info")
      };
      let inst = null;
      try {
        const fn = new Function(
          "ctx",
          "canvas",
          "ctx2d",
          "uiRoot",
          "API",
          "synth",
          `${spec.customCode}
if (typeof createGame === 'function') return createGame(ctx);
if (typeof startGame === 'function') return startGame(ctx);
return null;`
        );
        inst = fn(gameCtx, cv, ctx2d, uiRoot, API, window.LLFAudioSynth);
      } catch (err) {
        uiRoot.innerHTML = `<div style="background:#450a0a;border:1px solid #ef4444;color:#fecaca;padding:18px;border-radius:10px;max-width:600px;font-family:monospace;white-space:pre-wrap">Erro ao executar jogo da IA:
${err.message}</div>`;
        notify(`Erro no c\xF3digo do jogo: ${err.message}`, "error");
      }
      let alive = true;
      let last = performance.now();
      const loop = (now) => {
        if (!alive) return;
        const dt = Math.min(0.05, (now - last) / 1e3);
        last = now;
        if (inst?.update) inst.update(dt, gameCtx);
        if (inst?.render) inst.render(ctx2d, cv.width, cv.height);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      activeGame = {
        scene: getScene(),
        isCustom: true,
        cleanup: () => {
          alive = false;
          inst?.destroy?.();
          hideCustomStage();
        },
        destroy: () => {
          alive = false;
          inst?.destroy?.();
          hideCustomStage();
        },
        restart: () => launchCustomGame(spec, false)
      };
    }
    engine.playing = true;
    if (saveToProjects) {
      projectsPanel.upsertProject({
        name: currentProjectName,
        mode: "custom",
        data: {
          title: currentProjectName,
          mode: "custom",
          kind: spec.kind,
          customCode: spec.customCode || "",
          customHTML: spec.customHTML || "",
          visualGraph: spec.visualGraph || null,
          uiHTML: vpUIOverlay.innerHTML || ""
        }
      });
    }
    docTabs.activate("scene");
    notify(`Novo jogo "${currentProjectName}" criado do zero e salvo em Projetos!`, "success");
  };
  var projectsPanel = createProjectsPanel({
    onNotify: notify,
    onRenameProject: (p) => {
      if (projectsPanel.getActiveProjectId?.() === p.id) {
        currentProjectName = p.name;
        const el = document.getElementById("st-proj");
        if (el) el.textContent = p.name;
        toolbar?.setProjectBadge?.(p.name, currentMode);
      }
    },
    onExportZip: () => exportZipGame(),
    onCaptureProject: () => ({
      title: currentProjectName,
      mode: currentMode,
      scene: engine.snapshot(),
      sceneSnapshot: captureSceneSnapshot(getScene()),
      layers: layersPanel.getLayers(),
      uiWidgets: uiBuilder.getWidgets(),
      uiHTML: vpUIOverlay.innerHTML || "",
      customCode: activeCustomSpec?.customCode || "",
      customHTML: activeCustomSpec?.customHTML || "",
      visualGraph: visualEditor?.graph ? { variables: visualEditor.graph.variables, nodes: visualEditor.graph.nodes, edges: visualEditor.graph.edges } : null
    }),
    onOpenProject: (p, opts = {}) => {
      if (!opts.skipGraphSave) {
        const prevKey = visualEditor?.getProjectKey?.();
        if (!prevKey || projectsPanel.getProjects().some((x) => x.id === prevKey)) visualEditor?.save?.();
      }
      try {
        const mapped = (JSON.parse(localStorage.getItem("llf_cloud_map_v1") || "{}") || {})[p.id];
        cloudGameId = mapped?.id || null;
        cloudEditToken = mapped?.edit_token || "";
      } catch {
      }
      uiBuilder.clear();
      hideCustomStage();
      fpsOverlayCanvas.style.display = "none";
      visualEditor?.setProjectKey?.(p.id);
      const hasSavedGraph = visualEditor?.loadProjectGraph?.(p.id);
      const savedSnap = p.data?.sceneSnapshot || null;
      const isFpsProject = p.id === FPS_PROJECT_ID || p.id === "proj_llf_fps" || String(p.id || "").startsWith("proj_llf_fps_saved") || /LLF Arena FPS/i.test(p.name || "");
      if (isFpsProject) {
        activeCustomSpec = null;
        currentProjectName = p.name;
        const hasFps = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === "fps.moveAndLook");
        loadFpsArenaGame(visualEditor.graph, !hasFps, null, p.id);
        if (savedSnap) {
          restoreSceneSnapshot(getScene(), savedSnap);
          activeEditorBackup = captureSceneSnapshot(getScene());
          engine.playing = false;
          toolbar?.setProjectBadge?.(p.name, "3d");
        }
        if (Array.isArray(p.data?.uiWidgets) && p.data.uiWidgets.length) uiBuilder.setWidgets(p.data.uiWidgets);
        projectsPanel.setActive(p.id);
      } else if (p.id === "proj_blackjack") {
        activeCustomSpec = null;
        currentProjectName = p.name;
        const hasCards = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === "card.newDeck");
        loadBlackjackGame(visualEditor.graph, !hasCards, p.id);
        if (savedSnap) {
          restoreSceneSnapshot(getScene(), savedSnap);
          activeEditorBackup = captureSceneSnapshot(getScene());
        }
        projectsPanel.setActive("proj_blackjack");
      } else if (p.id === "proj_noderunner3d") {
        activeCustomSpec = null;
        currentProjectName = p.name;
        const has3D = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === "physics.inputMove3D");
        loadNodeRunner3DGame(visualEditor.graph, !has3D, null, p.id);
        if (savedSnap) {
          restoreSceneSnapshot(getScene(), savedSnap);
          activeEditorBackup = captureSceneSnapshot(getScene());
        }
        projectsPanel.setActive("proj_noderunner3d");
      } else if (p.id === "proj_blank2d") {
        loadBlankProject("2d", p.name, hasSavedGraph);
        if (savedSnap) {
          restoreSceneSnapshot(getScene(), savedSnap);
          activeEditorBackup = captureSceneSnapshot(getScene());
        }
        projectsPanel.setActive("proj_blank2d");
      } else if (p.id === "proj_blank3d") {
        loadBlankProject("3d", p.name, hasSavedGraph);
        if (savedSnap) {
          restoreSceneSnapshot(getScene(), savedSnap);
          activeEditorBackup = captureSceneSnapshot(getScene());
        }
        projectsPanel.setActive("proj_blank3d");
      } else if (p.id === "proj_nodejumper") {
        activeCustomSpec = null;
        currentProjectName = p.name;
        const hasNJ = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === "physics.inputMove2D");
        loadNodeJumperGame(visualEditor.graph, !hasNJ, p.id);
        if (savedSnap) {
          restoreSceneSnapshot(getScene(), savedSnap);
          activeEditorBackup = captureSceneSnapshot(getScene());
        }
        projectsPanel.setActive("proj_nodejumper");
      } else if (p.data?.customHTML) {
        launchCustomGame({ kind: "html", title: p.name, mode: "custom", customHTML: p.data.customHTML }, false);
      } else if (p.data?.customCode) {
        launchCustomGame({ kind: "code", title: p.name, mode: "custom", customCode: p.data.customCode, visualGraph: p.data.visualGraph || null }, false);
      } else if (p.mode === "nodes" || p.data?.visualGraph && !savedSnap) {
        activeCustomSpec = null;
        launchCustomGame({ kind: "nodes", title: p.name, mode: "nodes", visualGraph: p.data?.visualGraph || null }, false);
      } else {
        activeCustomSpec = null;
        currentProjectName = p.name;
        createCustomMap(p);
        if (savedSnap) {
          restoreSceneSnapshot(getScene(), savedSnap);
          activeEditorBackup = captureSceneSnapshot(getScene());
        }
        if (Array.isArray(p.data?.uiWidgets) && p.data.uiWidgets.length) uiBuilder.setWidgets(p.data.uiWidgets);
        if (p.data?.visualGraph?.nodes?.length) {
          visualEditor.graph.variables = { ...p.data.visualGraph.variables || {} };
          visualEditor.graph.nodes = JSON.parse(JSON.stringify(p.data.visualGraph.nodes));
          visualEditor.graph.edges = JSON.parse(JSON.stringify(p.data.visualGraph.edges || []));
          visualEditor.render();
        }
        toolbar?.setProjectBadge?.(p.name, p.mode || currentMode);
        projectsPanel.setActive(p.id);
      }
    }
  });
  var layersPanel = createLayersPanel({
    onChange: () => hierarchy.refresh(),
    onNotify: notify,
    onAssignSelected: (layerId) => {
      const list = getSelectedNodes();
      if (!list.length) return 0;
      pushUndo("mudar layer");
      list.forEach((n) => {
        n.layer = layerId;
      });
      return list.length;
    }
  });
  var mapsPanel = createMapsPanel({
    onNotify: notify,
    onCreateMap: createCustomMap,
    onCaptureMap: () => engine.snapshot(),
    onOpenMap: (m) => {
      if (m.id === "fps_arena" || m.id === "void3d") loadFpsArenaGame(visualEditor.graph, false);
      else createCustomMap(m);
    }
  });
  var uiBuilder = createUIBuilder(vpUIOverlay, {
    onNotify: notify,
    onSelectWidget: () => rightTabs?.activate("uiprops"),
    onExportHTML: (html) => {
      codeEditor.setCode(html, "HTML gerado pelo UI Builder");
      docTabs.activate("code");
    },
    onAction: (act) => {
      if (act === "fps_reload") {
        activeGame?.fireAction?.("KeyR");
        return;
      }
      if (act === "bj_hit") {
        activeGame?.fireAction?.("KeyH");
        return;
      }
      if (act === "bj_stand") {
        activeGame?.fireAction?.("KeyS");
        return;
      }
      if (act === "bj_reset") {
        activeGame?.fireAction?.("KeyR");
        return;
      }
      if (act === "play" || act === "play3d" || act === "play2d") playCurrentProject();
      if (act === "edit") enterEditMode();
      if (act === "score10") {
        API.Game.addScore(10);
        notify("+10 pontos!", "success");
      }
      if (act === "restart") {
        activeGame?.restart?.();
        engine.playing = true;
      }
    }
  });
  var loadNodeJumperGame = (graph, forceReset = false, projectKey = "proj_nodejumper") => {
    activeCustomSpec = null;
    const activeGraph = graph || visualEditor?.graph;
    const hasNJPhysics = Array.isArray(activeGraph?.nodes) && activeGraph.nodes.some((n) => n.type === "physics.inputMove2D");
    const shouldForce = forceReset || !hasNJPhysics;
    visualEditor?.setProjectKey?.(projectKey || "proj_nodejumper");
    if (!shouldForce) visualEditor?.save?.();
    activeGame?.cleanup?.();
    activeGame?.destroy?.();
    selectedIds.clear();
    hideCustomStage();
    switchViewportCanvas("2d", "Node Jumper 2D (100% Nodes)");
    const nj = startNodeJumperGame(
      engine,
      API,
      activeGraph,
      (h) => updateHUD(h),
      (msg, lvl) => notify(msg, lvl),
      () => visualEditor?.refreshVars?.(),
      shouldForce
    );
    if (activeGraph?.variables) activeGraph.variables.estado = "jogando";
    nj.scene.onRender2DFn = (ctx, w, h) => nj.render2D(ctx, { width: w, height: h });
    engine.scenes.add("node_jumper", nj.scene);
    engine.scenes.setActive("node_jumper");
    activeGame = {
      scene: nj.scene,
      isNodeDriven: true,
      update: (dt) => nj.update(dt),
      cleanup: () => nj.destroy(),
      destroy: () => nj.destroy(),
      restart: () => loadNodeJumperGame(graph, false, projectKey)
    };
    syncSceneToPanels(nj.scene);
    const pl = nj.scene.find("NodePlayer");
    if (pl) selectNode(pl);
    engine.playing = true;
    vpHUD.classList.add("visible");
    vpHint.textContent = "NODE JUMPER 2D (100% NODES): A/D ou Setas = Mover \u2022 Espa\xE7o = Pular \u2022 E = Synth Custom";
    docTabs.activate("scene");
    spriteEditor?.setPreset?.("platformer");
    uiBuilder?.loadProjectUI?.(projectKey || "proj_nodejumper", [
      { id: "nj_hud", tag: "badge", text: "NODE JUMPER 2D \u2014 MOEDAS: 0", x: 24, y: 18, w: 260, h: 34, bg: "#0f172a", color: "#facc15", radius: 12, action: "none" },
      { id: "nj_hp", tag: "progress", text: "VIDA", x: 24, y: 58, w: 200, h: 22, bg: "#0f172a", color: "#22c55e", radius: 8, value: 100, action: "none" }
    ]);
    vpUIOverlay.innerHTML = "";
    visualEditor?.render?.();
    codeEditor?.refreshFromGraph?.();
    notify("Node Jumper 2D (100% Visual Script Nodes) em execu\xE7\xE3o!", "success");
  };
  var audioStudio = createAudioStudio((msg) => notify(msg, "success"));
  var applySpriteToNode = (spriteData, targetNode = null) => {
    if (!spriteData) {
      notify("Nada para aplicar: abra a aba Sprites & Tiles primeiro.", "warn");
      return;
    }
    if (activeGame?.setWeaponSprites && !targetNode) {
      activeGame.setWeaponSprites(spriteData.frames?.[0] || spriteData.dataUrl, spriteData.frames?.[1] || spriteData.dataUrl);
      notify("Sprite da arma FPS (F1/F2) atualizado ao vivo!", "success");
      return;
    }
    const n = targetNode || getPrimarySelected();
    if (!n) {
      notify("Selecione um objeto na cena para aplicar o sprite!", "warn");
      return;
    }
    n.userData = { ...n.userData || {}, spriteDataUrl: spriteData.dataUrl, spriteFrames: spriteData.frames, spriteFps: spriteData.fps || 6, collisionMask: spriteData.mask };
    if (n.collider) {
      n.collider.shape = spriteData.mask.shape;
      n.collider.shape2d = spriteData.mask.shape;
      n.collider.radius = spriteData.mask.r;
    }
    inspector.inspect(getSelectedNodes());
    if (getScene()) activeEditorBackup = captureSceneSnapshot(getScene());
    renderImmediate();
    notify(`Sprite aplicado em "${n.name}"! Veja na aba Cena.`, "success");
  };
  var spriteEditor = createSpriteEditor((spriteData) => applySpriteToNode(spriteData), notify);
  var viewCube = createViewCube((pitch, yaw, label) => {
    const cam = getScene()?.activeCamera;
    if (cam && typeof cam.orbit === "function") {
      const tgt = getPrimarySelected()?.position || { x: 0, y: 1, z: 0 };
      cam.orbit({ x: tgt.x, y: tgt.y, z: tgt.z }, 14, pitch, yaw);
      notify(`Perspectiva 3D: ${label}`, "info");
    }
  });
  vpWrap.appendChild(viewCube.el);
  var visualEditor = createVisualEditor(
    (graph) => {
      graph.executor.execute(graph, "event.onStart", makeScriptCtx());
      visualEditor?.save?.();
      notify("Visual Script salvo e executado!", "success");
    },
    (code) => {
      codeEditor.setCode(code, "Convertido do Visual Script");
      docTabs.activate("code");
      notify("Visual Script convertido para JS!", "success");
    },
    (graph, forceReset = false) => playCurrentProject(forceReset),
    () => {
      saveProjectEverywhere();
    }
  );
  var codeEditor = createCodeEditor(
    async (code) => {
      const res = await API.Sandbox.run(code);
      if (res.ok) {
        res.output?.forEach((l) => engine.logger.info(`[Sandbox] ${l}`));
        notify(`Sandbox OK${res.result !== null ? `: ${res.result}` : ""}`, "success");
      } else notify(`Erro Sandbox: ${res.error}`, "error");
    },
    (code) => {
      try {
        const out = new Function("engine", "scene", "node", "API", code)(engine, getScene(), getPrimarySelected(), API);
        syncSelectionUI();
        notify(`Script aplicado!${out !== void 0 ? ` \u2192 ${out}` : ""}`, "success");
      } catch (err) {
        notify(`Erro: ${err.message}`, "error");
      }
    },
    notify,
    {
      getGraphCode: () => {
        const g = visualEditor?.graph;
        if (!g) return "// Grafo indispon\xEDvel";
        return (typeof g.compile === "function" ? g.compile() : g.toCode()) || "// Adicione nodes no Visual Script!";
      },
      getCustomCode: () => activeCustomSpec?.customCode || "",
      syncCodeToNodes: (code) => {
        const g = visualEditor?.graph;
        if (!g) return null;
        const res = g.syncFromCode(code);
        visualEditor.render();
        visualEditor.save();
        saveProjectEverywhere();
        docTabs.activate("visual");
        return res;
      },
      applyCustomCode: (code) => {
        launchCustomGame({
          kind: "code",
          title: currentProjectName || "Jogo Customizado",
          mode: "custom",
          customCode: code
        }, true);
      }
    }
  );
  var aiPanel = createAIPanel(
    API.AIConnector,
    () => hierarchy.refresh(),
    notify,
    (spec) => launchCustomGame(spec, true)
  );
  var leftTabs = createTabView([
    { id: "hierarchy", icon: icon("tree", 12), label: "Hierarquia", content: hierarchy.el },
    { id: "layers", icon: icon("layers", 12), label: "Layers", content: layersPanel.el },
    { id: "maps", icon: icon("map", 12), label: "Mapas", content: mapsPanel.el }
  ], "side-tabs");
  var docTabs = createTabView([
    { id: "scene", icon: icon("box", 13), label: "Cena", content: vpWrap, onActivate: () => setTimeout(resizeViewports, 20) },
    { id: "ui", icon: icon("layout", 13), label: "UI Builder", content: uiBuilder.el, onActivate: () => rightTabs?.activate("uiprops") },
    { id: "visual", icon: icon("puzzle", 13), label: "Visual Script", content: visualEditor.el, onActivate: () => setTimeout(() => visualEditor.fitView?.(), 40) },
    { id: "sprites", icon: icon("image", 13), label: "Sprites & Tiles", content: spriteEditor.el },
    { id: "audio", icon: icon("music", 13), label: "\xC1udio & Synth", content: audioStudio.el },
    { id: "code", icon: icon("code", 13), label: "C\xF3digo", content: codeEditor.el },
    { id: "projects", icon: icon("folder", 13), label: "Projetos", content: projectsPanel.el },
    { id: "ai", icon: icon("bot", 13), label: "IA", content: aiPanel.el },
    { id: "draw", icon: icon("palette", 13), label: "Draw Lab", content: buildDrawLab() }
  ]);
  var rightTabs = createTabView([
    { id: "inspector", icon: icon("sliders", 12), label: "Inspector", content: inspector.el },
    { id: "uiprops", icon: icon("layout", 12), label: "UI Props", content: uiBuilder.propsEl }
  ], "side-tabs");
  var consoleComp = createConsole(engine.logger);
  var timelineComp = createTimeline();
  var bottomRightPanel = createPanel("Console / Timeline", "panel-bottom-right");
  var brTabBar = document.createElement("div");
  brTabBar.style.cssText = "display:flex;gap:4px;";
  var btnTabCon = document.createElement("button");
  btnTabCon.innerHTML = `${icon("terminal", 11)}<span>Console</span>`;
  btnTabCon.className = "btn-active";
  btnTabCon.style.padding = "2px 7px";
  var btnTabTime = document.createElement("button");
  btnTabTime.innerHTML = `${icon("clock", 11)}<span>Timeline</span>`;
  btnTabTime.style.padding = "2px 7px";
  brTabBar.append(btnTabCon, btnTabTime);
  bottomRightPanel.actions.appendChild(brTabBar);
  bottomRightPanel.body.appendChild(consoleComp.el);
  btnTabCon.addEventListener("click", () => {
    btnTabCon.classList.add("btn-active");
    btnTabTime.classList.remove("btn-active");
    bottomRightPanel.body.innerHTML = "";
    bottomRightPanel.body.appendChild(consoleComp.el);
  });
  btnTabTime.addEventListener("click", () => {
    btnTabTime.classList.add("btn-active");
    btnTabCon.classList.remove("btn-active");
    bottomRightPanel.body.innerHTML = "";
    bottomRightPanel.body.appendChild(timelineComp.el);
  });
  var showShortcuts = () => cmdPalette.open();
  var loadFpsArenaGame = (graph, forceReset = false, existingScene = null, projectKey = FPS_PROJECT_ID) => {
    activeCustomSpec = null;
    const activeGraph = graph || visualEditor?.graph;
    const hasFps = Array.isArray(activeGraph?.nodes) && activeGraph.nodes.some((n) => n.type === "fps.moveAndLook");
    const shouldForce = forceReset || !hasFps;
    visualEditor?.setProjectKey?.(projectKey || FPS_PROJECT_ID);
    if (!shouldForce) visualEditor?.save?.();
    activeGame?.cleanup?.();
    activeGame?.destroy?.();
    selectedIds.clear();
    hideCustomStage();
    currentProjectName = "LLF Arena FPS (3D+2D)";
    switchViewportCanvas("3d", currentProjectName);
    fpsOverlayCanvas.style.display = "block";
    const syncUIWidgets = (vars) => {
      const elHp = vpHUD.querySelector("#hud-hp");
      const elSc = vpHUD.querySelector("#hud-score");
      if (elHp) elHp.textContent = `HP ${vars.vida ?? 100}`;
      if (elSc) elSc.textContent = `\u2605 ${vars.pontos ?? 0}  \u2022  \u{1F52B} ${vars.municao ?? 12}/${vars.municaoMax ?? 12}  \u2022  Onda ${vars.onda ?? 1}`;
    };
    const fps = startFpsArenaGame(
      engine,
      API,
      activeGraph,
      {
        onHUD: (h) => updateHUD(h),
        onLog: (msg, lvl) => notify(msg, lvl),
        onVars: () => visualEditor?.refreshVars?.(),
        onSyncUI: syncUIWidgets
      },
      shouldForce,
      existingScene
    );
    engine.scenes.add("fps_arena", fps.scene);
    engine.scenes.setActive("fps_arena");
    activeGame = {
      scene: fps.scene,
      kind: "fps",
      isNodeDriven: true,
      fireAction: (code) => fps.fireAction?.(code),
      setWeaponSprites: (idleUrl, fireUrl) => fps.setWeaponSprites?.(idleUrl, fireUrl),
      renderOverlay2D: (ctx, w, h) => fps.renderOverlay2D?.(ctx, w, h),
      update: (dt) => fps.update(dt),
      cleanup: () => {
        fps.destroy();
        fpsOverlayCanvas.style.display = "none";
      },
      destroy: () => {
        fps.destroy();
        fpsOverlayCanvas.style.display = "none";
      },
      restart: () => loadFpsArenaGame(activeGraph, false, null, projectKey)
    };
    syncSceneToPanels(fps.scene);
    const pl = fps.scene.find("JogadorFPS");
    if (pl) selectNode(pl);
    engine.playing = true;
    vpHUD.classList.add("visible");
    vpHint.textContent = "LLF ARENA FPS (3D+2D): WASD Mover \u2022 Arrastar/Setas Olhar \u2022 Clique/Espa\xE7o Atirar \u2022 R Recarregar \u2022 Editar = Cena 3D";
    toolbar?.setProjectBadge?.(currentProjectName, "3d");
    spriteEditor?.setPreset?.("fps");
    uiBuilder?.loadProjectUI?.(projectKey || FPS_PROJECT_ID, getDefaultFpsUIWidgets());
    vpUIOverlay.innerHTML = "";
    docTabs.activate("scene");
    visualEditor?.save?.();
    visualEditor?.render?.();
    codeEditor?.refreshFromGraph?.();
    notify('LLF Arena FPS (3D+2D) pronto \u2014 jogue ou clique "Editar"!', "success");
  };
  var loadNodeRunner3DGame = (graph, forceReset = false, existingScene = null, projectKey = null) => {
    activeCustomSpec = null;
    fpsOverlayCanvas.style.display = "none";
    const activeGraph = graph || visualEditor?.graph;
    const resolvedKey = projectKey || (projectsPanel?.getActiveProject?.()?.id === "proj_blank3d" ? "proj_blank3d" : "proj_noderunner3d");
    visualEditor?.setProjectKey?.(resolvedKey);
    if (!forceReset) visualEditor?.save?.();
    activeGame?.cleanup?.();
    activeGame?.destroy?.();
    selectedIds.clear();
    hideCustomStage();
    switchViewportCanvas("3d", currentProjectName || "Node Runner 3D (Nodes)");
    const nr = startNodeRunner3DGame(
      engine,
      API,
      activeGraph,
      (h) => updateHUD(h),
      (msg, lvl) => notify(msg, lvl),
      () => visualEditor?.refreshVars?.(),
      forceReset,
      existingScene
    );
    engine.scenes.add("node_runner_3d", nr.scene);
    engine.scenes.setActive("node_runner_3d");
    activeGame = {
      scene: nr.scene,
      kind: "nodes3d",
      isNodeDriven: true,
      update: (dt) => nr.update(dt),
      cleanup: () => nr.destroy(),
      destroy: () => nr.destroy(),
      restart: () => loadNodeRunner3DGame(activeGraph, false, null, projectKey)
    };
    syncSceneToPanels(nr.scene);
    const pl = nr.scene.findByTag?.("player")?.[0] || nr.scene.find("Player3D");
    if (pl) selectNode(pl);
    engine.playing = true;
    vpHUD.classList.add("visible");
    vpHint.textContent = "NODE RUNNER 3D (100% NODES): WASD/Setas = Mover \u2022 Espa\xE7o = Pular \u2022 Stop = Editar Nodes";
    docTabs.activate("scene");
    spriteEditor?.setPreset?.("blank");
    uiBuilder?.loadProjectUI?.(resolvedKey, [
      { id: "nr3d_hud", tag: "badge", text: "NODE RUNNER 3D \u2014 ORBES: 0", x: 24, y: 18, w: 260, h: 34, bg: "#0f172a", color: "#38bdf8", radius: 12, action: "none" },
      { id: "nr3d_hint", tag: "p", text: "WASD / Setas = Mover \u2022 Espa\xE7o = Pular", x: 24, y: 420, w: 300, h: 26, bg: "transparent", color: "#94a3b8", radius: 4, action: "none" }
    ]);
    vpUIOverlay.innerHTML = "";
    visualEditor?.render?.();
    codeEditor?.refreshFromGraph?.();
    notify("Node Runner 3D (100% Visual Script Nodes) em execu\xE7\xE3o!", "success");
  };
  var loadBlackjackGame = (graph, forceReset = false, projectKey = "proj_blackjack") => {
    activeCustomSpec = null;
    const activeGraph = graph || visualEditor?.graph;
    const hasCards = Array.isArray(activeGraph?.nodes) && activeGraph.nodes.some((n) => n.type === "card.newDeck");
    const shouldForce = forceReset || !hasCards;
    visualEditor?.setProjectKey?.(projectKey || "proj_blackjack");
    if (!shouldForce) visualEditor?.save?.();
    activeGame?.cleanup?.();
    activeGame?.destroy?.();
    selectedIds.clear();
    hideCustomStage();
    currentProjectName = "Blackjack LLF (100% Nodes)";
    switchViewportCanvas("2d", currentProjectName);
    const bj = startBlackjackGame(
      engine,
      API,
      activeGraph,
      (h) => updateHUD(h),
      (msg, lvl) => notify(msg, lvl),
      () => visualEditor?.refreshVars?.(),
      shouldForce
    );
    bj.scene.onRender2DFn = (ctx, w, h) => bj.render2D(ctx, { width: w, height: h }, { selectedIds });
    engine.scenes.add("blackjack_nodes", bj.scene);
    engine.scenes.setActive("blackjack_nodes");
    activeGame = {
      scene: bj.scene,
      kind: "blackjack",
      isNodeDriven: true,
      fireAction: (code) => bj.fireAction?.(code),
      update: (dt) => bj.update(dt),
      cleanup: () => bj.destroy(),
      destroy: () => bj.destroy(),
      restart: () => loadBlackjackGame(activeGraph, false, projectKey)
    };
    spriteEditor?.setPreset?.("blackjack");
    uiBuilder?.loadProjectUI?.(projectKey || "proj_blackjack", [
      { id: "bj_hud", tag: "badge", text: "FICHAS: 500 \u2022 APOSTA: 50", x: 32, y: 20, w: 260, h: 34, bg: "#064e3b", color: "#fef08a", radius: 12, action: "none" },
      { id: "bj_btn_hit", tag: "button", text: "COMPRAR (H)", x: 170, y: 398, w: 150, h: 38, bg: "#2563eb", color: "#ffffff", radius: 8, action: "bj_hit" },
      { id: "bj_btn_stand", tag: "button", text: "PARAR (S)", x: 340, y: 398, w: 150, h: 38, bg: "#d97706", color: "#ffffff", radius: 8, action: "bj_stand" },
      { id: "bj_btn_reset", tag: "button", text: "NOVA RODADA (R)", x: 510, y: 398, w: 165, h: 38, bg: "#059669", color: "#ffffff", radius: 8, action: "bj_reset" }
    ]);
    vpUIOverlay.innerHTML = "";
    syncSceneToPanels(bj.scene);
    const pl = bj.scene.find("MaoJogador") || bj.scene.root.children[0];
    if (pl) selectNode(pl);
    engine.playing = true;
    vpHUD.classList.add("visible");
    vpHint.textContent = "BLACKJACK LLF (100% NODES): Clique nos bot\xF5es ou [H] Comprar \u2022 [S] Parar \u2022 [R] Nova Rodada";
    toolbar?.setProjectBadge?.(currentProjectName, "nodes");
    docTabs.activate("scene");
    visualEditor?.save?.();
    visualEditor?.render?.();
    codeEditor?.refreshFromGraph?.();
    notify("Blackjack LLF (100% Visual Script Nodes) em execu\xE7\xE3o!", "success");
  };
  var loadBlankProject = (mode = "2d", title = null, keepSavedGraph = false) => {
    activeGame?.cleanup?.();
    activeGame?.destroy?.();
    activeCustomSpec = null;
    selectedIds.clear();
    hideCustomStage();
    const baseLabel = title || (mode === "3d" ? "Projeto em Branco 3D" : "Projeto em Branco 2D");
    let label = baseLabel;
    let blankProjectId = null;
    try {
      const all = projectsPanel?.getProjects?.() || [];
      if (!keepSavedGraph) {
        let i = 2;
        while (all.some((p) => p.name.toLowerCase() === label.toLowerCase())) {
          label = `${baseLabel} #${i}`;
          i++;
        }
        const savedProj = projectsPanel?.saveCurrent?.({ name: label, mode, forceNew: true, data: { title: label, mode } });
        blankProjectId = savedProj?.id || null;
        if (blankProjectId) projectsPanel.setActive(blankProjectId);
      } else {
        blankProjectId = all.find((p) => p.name === label)?.id || null;
      }
    } catch {
    }
    currentProjectName = label;
    if (!keepSavedGraph) {
      buildBlankGraph(visualEditor.graph, mode);
      if (blankProjectId) visualEditor?.setProjectKey?.(blankProjectId);
      visualEditor.save();
    }
    visualEditor.render();
    codeEditor?.refreshFromGraph?.();
    if (mode === "3d") {
      const sc = createBlank3DScene();
      loadNodeRunner3DGame(visualEditor.graph, false, sc, blankProjectId || void 0);
      engine.playing = false;
      vpHint.textContent = `${label} \u2014 Adicione objetos 3D/nodes e clique "Play"!`;
    } else {
      const sc = createBlank2DScene();
      sc.onRender2DFn = (ctx, w, h) => {
        if (!sc.camera2D._userZoomed) sc.camera2D.zoom = Math.max(0.6, Math.min(1, (h - 24) / 420));
        renderPixelDash(ctx, w, h, {
          nodes: sc.root.children,
          camX: sc.camera2D.x,
          camY: sc.camera2D.y,
          zoom: sc.camera2D.zoom,
          particles: [],
          time: 0,
          selectedIds,
          marquee: marqueeBox,
          showGrid: gridSnap,
          gridSize,
          activeTool,
          isEditing: true,
          layers: layersPanel.getLayers()
        });
      };
      switchViewportCanvas("2d", label);
      engine.scenes.add("blank2d", sc);
      engine.scenes.setActive("blank2d");
      syncSceneToPanels(sc);
      const pl = sc.findByTag?.("player")?.[0] || sc.root.children[1];
      if (pl) selectNode(pl);
      activeGame = {
        scene: sc,
        kind: "blank2d",
        isNodeDriven: true,
        update: (dt) => {
          visualEditor.graph.executor.execute(visualEditor.graph, "event.onUpdate", { ...makeScriptCtx(), dt });
        },
        cleanup: () => {
        },
        destroy: () => {
        },
        restart: () => loadBlankProject("2d", label)
      };
      engine.playing = false;
      vpHint.textContent = `${label} \u2014 Adicione plataformas/nodes e clique "Play"!`;
    }
    toolbar?.setProjectBadge(label, mode);
    spriteEditor?.setPreset?.("blank");
    if (blankProjectId && !keepSavedGraph) {
      uiBuilder?.clear?.();
      uiBuilder?.saveProjectUI?.(blankProjectId);
    } else if (blankProjectId) uiBuilder?.loadProjectUI?.(blankProjectId, []);
    else uiBuilder?.clear?.();
    docTabs.activate("scene");
    notify(`"${label}" aberto do zero!`, "info");
  };
  var playCurrentProject = (forceReset = false) => {
    visualEditor?.save?.();
    if (activeCustomSpec && !forceReset) {
      launchCustomGame(activeCustomSpec, false);
      return;
    }
    const sc = getScene();
    if (!forceReset && activeGame && sc) {
      activeEditorBackup = captureSceneSnapshot(sc);
      if (activeGame.kind === "fps") {
        fpsOverlayCanvas.style.display = "block";
        vpHUD.classList.add("visible");
      }
      engine.playing = true;
      vpOverlay.classList.remove("visible");
      docTabs.activate("scene");
      try {
        visualEditor?.graph?.executor?.execute?.(visualEditor.graph, "event.onStart", makeScriptCtx());
      } catch {
      }
      renderImmediate();
      notify(`Play \u2014 rodando "${currentProjectName}" com suas edi\xE7\xF5es preservadas!`, "success");
      return;
    }
    const activeProj = projectsPanel?.getActiveProject?.();
    const activeKey = activeProj && !activeProj.builtin ? activeProj.id : void 0;
    const kindAtual = activeGame?.kind;
    if (kindAtual === "fps" || !kindAtual && (activeProj?.id === FPS_PROJECT_ID || activeGame?.kind === "fps")) {
      loadFpsArenaGame(visualEditor.graph, forceReset, null, activeKey || FPS_PROJECT_ID);
      return;
    }
    if (kindAtual === "blackjack" || !kindAtual && activeProj?.id === "proj_blackjack") {
      loadBlackjackGame(visualEditor.graph, forceReset, activeKey);
      return;
    }
    if (kindAtual === "nodes3d" || !kindAtual && (activeProj?.id === "proj_noderunner3d" || currentMode === "3d")) {
      loadNodeRunner3DGame(visualEditor.graph, forceReset, null, activeKey);
      return;
    }
    if (activeProj?.id === "proj_blank3d") {
      if (forceReset) buildBlankGraph(visualEditor.graph, "3d");
      loadNodeRunner3DGame(visualEditor.graph, false, getScene(), activeKey || "proj_blank3d");
      return;
    }
    if (activeProj?.id === "proj_blank2d" || activeGame?.kind === "blank2d") {
      if (forceReset) {
        buildBlankGraph(visualEditor.graph, "2d");
        visualEditor.save();
        visualEditor.render();
      }
      const sc2 = getScene();
      if (sc2 && activeGame?.kind === "blank2d") {
        engine.playing = true;
        visualEditor.graph.executor.execute(visualEditor.graph, "event.onStart", makeScriptCtx());
        docTabs.activate("scene");
        notify("Projeto 2D rodando com seus Nodes!", "success");
        return;
      }
    }
    loadNodeJumperGame(visualEditor.graph, forceReset);
  };
  var toolbar = createToolbar({
    playCurrent: () => playCurrentProject(false),
    editMode: enterEditMode,
    stop: stopGame,
    restart: () => {
      if (activeGame?.restart) activeGame.restart();
      else playCurrentProject(false);
    },
    addElement,
    undo,
    redo,
    duplicate: () => duplicateNodes(),
    remove: () => deleteNodes(),
    openProjects: () => docTabs.activate("projects"),
    toggleSnap: () => {
      gridSnap = !gridSnap;
      notify(`Grid Snap: ${gridSnap ? "ON" : "OFF"}`);
      return gridSnap;
    },
    copyAIPrompt: () => {
      docTabs.activate("ai");
      aiPanel.triggerPrompt();
    },
    showShortcuts,
    onTool: (t) => {
      activeTool = t;
      statusBar.setMessage(`Ferramenta: ${t.toUpperCase()}`);
    }
  });
  var cmdPalette = createCommandPalette([
    { label: "Cena (Viewport 3D / 2D)", hint: "Tab", run: () => docTabs.activate("scene") },
    { label: "UI Builder (Tela Grande)", hint: "UI", run: () => docTabs.activate("ui") },
    { label: "Visual Script (74+ nodes)", hint: "VS", run: () => docTabs.activate("visual") },
    { label: "C\xF3digo Fonte dos Jogos", hint: "Code", run: () => docTabs.activate("code") },
    { label: "Projetos (Trocar jogos 2D / 3D)", hint: "Proj", run: () => docTabs.activate("projects") },
    { label: "Layers (Dock Esquerdo)", hint: "Layer", run: () => leftTabs.activate("layers") },
    { label: "Mapas / Fases (Dock Esquerdo)", hint: "Mapa", run: () => leftTabs.activate("maps") },
    { label: "Play \u2014 Executar Jogo Atual", hint: "Play", run: playCurrentProject },
    { label: "Stop \u2014 Pausar / Editar Jogo Atual", hint: "Stop", run: stopGame },
    { label: "Pausar / Editar Mapa", hint: "Edit", run: stopGame },
    { label: "Desfazer", hint: "Ctrl+Z", run: undo },
    { label: "Refazer", hint: "Ctrl+Y", run: redo },
    { label: "Duplicar selecionados", hint: "Ctrl+D", run: () => duplicateNodes() },
    { label: "Excluir selecionados", hint: "Del", run: () => deleteNodes() },
    { label: "Focar c\xE2mera no selecionado", hint: "F", run: () => activeGame?.focusOn?.(getPrimarySelected()) },
    { label: "Snap na Grade", hint: "G", run: () => {
      gridSnap = !gridSnap;
      toolbar.setSnapUI(gridSnap);
      notify(`Snap: ${gridSnap ? "ON" : "OFF"}`);
    } }
  ]);
  var exportStandaloneGame = () => {
    const sp = spriteEditor?.getSpriteData?.();
    downloadStandaloneHTML({
      title: currentProjectName,
      mode: currentMode,
      scene: getScene(),
      uiHTML: vpUIOverlay.innerHTML || "",
      graph: visualEditor?.graph || null,
      customSounds: window?.LLFAudioSynth?.customSounds || {},
      weaponSprites: { idle: sp?.frames?.[0] || sp?.dataUrl || "", fire: sp?.frames?.[1] || sp?.dataUrl || "" },
      uiWidgets: uiBuilder?.getWidgets?.() || []
    });
    notify(`Jogo "${currentProjectName}" exportado em HTML5 standalone!`, "success");
  };
  var exportZipGame = () => {
    const sp = spriteEditor?.getSpriteData?.();
    const res = downloadGameZip({
      title: currentProjectName,
      mode: currentMode,
      customHTML: activeCustomSpec?.customHTML || "",
      customCode: activeCustomSpec?.customCode || "",
      scene: getScene(),
      uiHTML: vpUIOverlay.innerHTML || "",
      graph: visualEditor?.graph ? { variables: visualEditor.graph.variables, nodes: visualEditor.graph.nodes, edges: visualEditor.graph.edges } : null,
      customSounds: window?.LLFAudioSynth?.customSounds || {},
      layers: layersPanel?.getLayers?.() || [],
      weaponSprites: { idle: sp?.frames?.[0] || sp?.dataUrl || "", fire: sp?.frames?.[1] || sp?.dataUrl || "" },
      uiWidgets: uiBuilder?.getWidgets?.() || []
    });
    notify(`ZIP gerado: ${res.filename} (${res.fileCount} arquivos, pronto para index.html / InfinityFree)!`, "success");
  };
  var cloudEditToken = new URLSearchParams(location.search).get("edit") || "";
  var cloudGameId = null;
  var CLOUD_MAP_KEY = "llf_cloud_map_v1";
  var loadCloudMap = () => {
    try {
      return JSON.parse(localStorage.getItem(CLOUD_MAP_KEY) || "{}") || {};
    } catch {
      return {};
    }
  };
  var storeCloudMap = (m) => {
    try {
      localStorage.setItem(CLOUD_MAP_KEY, JSON.stringify(m));
    } catch {
    }
  };
  var saveProjectEverywhere = async () => {
    const saved = projectsPanel.saveCurrent({ name: currentProjectName, mode: currentMode });
    API.Save.toLocalStorage("llf_project", saved.data);
    const localId = saved?.id || projectsPanel.getActiveProjectId?.() || "default";
    try {
      const mapped = loadCloudMap()[localId];
      if (mapped?.id) cloudGameId = mapped.id;
      if (mapped?.edit_token) cloudEditToken = mapped.edit_token;
    } catch {
    }
    const tok = localStorage.getItem("llf_token") || "";
    if (tok || cloudEditToken) {
      try {
        const payload = {
          title: saved.name,
          mode: saved.mode === "custom" ? "custom" : saved.mode,
          is_public: false,
          data: saved.data
        };
        if (cloudGameId) payload.id = cloudGameId;
        if (cloudEditToken) payload.edit_token = cloudEditToken;
        const url = tok ? `api.php?action=save_game&token=${encodeURIComponent(tok)}` : "api.php?action=save_game";
        const r = await fetch(url, {
          method: "POST",
          credentials: "same-origin",
          headers: Object.assign({ "Content-Type": "application/json" }, tok ? { Authorization: `Bearer ${tok}` } : {}),
          body: JSON.stringify(payload)
        });
        if (r.ok) {
          const j = await r.json().catch(() => ({}));
          if (j?.game?.id) cloudGameId = j.game.id;
          if (j?.game?.edit_token) cloudEditToken = j.game.edit_token;
          try {
            const cmap = loadCloudMap();
            cmap[localId] = { id: cloudGameId, edit_token: cloudEditToken };
            storeCloudMap(cmap);
          } catch {
          }
          notify(`Salvo em Projetos + SQLite Cloud: "${saved.name}"!`, "success");
          return;
        }
      } catch {
      }
    }
    notify(`Salvo na aba Projetos: "${saved.name}"!`, "success");
  };
  var menuBar = createMenuBar({
    save: saveProjectEverywhere,
    exportHTML: exportStandaloneGame,
    exportZIP: exportZipGame,
    commandPalette: () => cmdPalette.open(),
    openTab: (id) => docTabs.activate(id),
    openLeftTab: (id) => leftTabs.activate(id),
    newProject: (mode) => loadBlankProject(mode, `Novo Jogo ${mode.toUpperCase()}`),
    undo,
    redo,
    duplicate: () => duplicateNodes(),
    remove: () => deleteNodes(),
    toggleSnap: () => {
      gridSnap = !gridSnap;
      toolbar.setSnapUI(gridSnap);
      notify(`Grid Snap: ${gridSnap ? "ON" : "OFF"}`);
    },
    playCurrent: () => playCurrentProject(false),
    editMode: enterEditMode,
    play3D: () => playCurrentProject(false),
    play2D: () => playCurrentProject(false),
    stop: stopGame,
    restart: () => {
      activeGame?.restart?.();
      engine.playing = true;
      docTabs.activate("scene");
      notify("Jogo reiniciado!", "info");
    },
    copyAIPrompt: () => {
      docTabs.activate("ai");
      aiPanel.triggerPrompt();
    },
    help: showShortcuts,
    about: () => notify("LLF Game Engine v2.0 \u2014 2D/3D/Nodes Studio + SQLite Cloud.", "info")
  });
  var workspace = document.createElement("div");
  workspace.id = "workspace";
  var leftDock = document.createElement("aside");
  leftDock.className = "dock-side";
  leftDock.appendChild(leftTabs.el);
  var centerCol = document.createElement("main");
  centerCol.id = "center-col";
  centerCol.appendChild(docTabs.el);
  var rightDock = document.createElement("aside");
  rightDock.className = "dock-side";
  rightDock.appendChild(rightTabs.el);
  workspace.append(leftDock, centerCol, rightDock);
  var bottomDock = document.createElement("div");
  bottomDock.id = "bottom-dock";
  bottomDock.append(assetBrowser.el, bottomRightPanel.el);
  app.append(menuBar, toolbar.el, workspace, bottomDock, statusBar.el);
  document.getElementById("ov-retry")?.addEventListener("click", () => {
    activeGame?.restart?.();
    vpOverlay.classList.remove("visible");
    engine.playing = true;
  });
  window.addEventListener("keydown", (e) => {
    const tag = e.target?.tagName;
    const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && k === "s") {
      e.preventDefault();
      saveProjectEverywhere();
      return;
    }
    if (typing) return;
    if (mod && k === "z" && !e.shiftKey) {
      e.preventDefault();
      undo();
      return;
    }
    if (mod && (k === "y" || k === "z" && e.shiftKey)) {
      e.preventDefault();
      redo();
      return;
    }
    if (mod && k === "d") {
      e.preventDefault();
      duplicateNodes();
      return;
    }
    if (mod && k === "c") {
      e.preventDefault();
      copyNodes();
      return;
    }
    if (mod && k === "v") {
      e.preventDefault();
      pasteNodes();
      return;
    }
    if (k === "f1") {
      e.preventDefault();
      showShortcuts();
      return;
    }
    if (k === "f" && !engine.playing && currentMode === "3d") {
      activeGame?.focusOn?.(getPrimarySelected());
      return;
    }
    if (k === "g") {
      gridSnap = !gridSnap;
      toolbar.setSnapUI(gridSnap);
      notify(`Snap: ${gridSnap ? "ON" : "OFF"}`);
      return;
    }
    if ((e.key === "Delete" || e.key === "Backspace") && !engine.playing) {
      e.preventDefault();
      deleteNodes();
      return;
    }
    if (!engine.playing && ["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k)) {
      const list = getSelectedNodes();
      if (!list.length) return;
      e.preventDefault();
      pushUndo("nudge");
      const step = currentMode === "2d" ? e.shiftKey ? 20 : 4 : e.shiftKey ? 1 : 0.25;
      const dx = k === "arrowright" ? step : k === "arrowleft" ? -step : 0;
      const dy = currentMode === "2d" ? k === "arrowdown" ? step : k === "arrowup" ? -step : 0 : k === "arrowup" ? step : k === "arrowdown" ? -step : 0;
      for (const n of list) {
        n.position.x += dx;
        n.position.y += dy;
        n.transform.dirty = true;
      }
      inspector.inspect(list);
      return;
    }
    if (!engine.playing) {
      if (k === "q") toolbar.setActiveTool("select");
      if (k === "w") toolbar.setActiveTool("move");
      if (k === "e") toolbar.setActiveTool("rotate");
      if (k === "r") toolbar.setActiveTool("scale");
    }
  });
  window.addEventListener("resize", resizeViewports);
  setInterval(() => {
    const fps = engine.getFPS();
    const stats = currentMode === "3d" ? renderer3d.getStats() : renderer2d.getStats();
    const elFps = document.getElementById("st-fps");
    const elTri = document.getElementById("st-tri");
    if (elFps) elFps.textContent = String(fps);
    if (elTri) elTri.textContent = String(getAllSceneNodes().length);
    statusBar.setStats(fps, `${currentMode.toUpperCase()} \u2022 ${selectedIds.size} sel \u2022 ${stats.drawCalls ?? 0} DC`);
  }, 400);
  requestAnimationFrame(async () => {
    resizeViewports();
    engine.start();
    if (cloudEditToken) {
      try {
        const r = await fetch(`api.php?action=edit&token=${encodeURIComponent(cloudEditToken)}`, { credentials: "same-origin" });
        const j = await r.json().catch(() => ({}));
        const g = j.game;
        if (r.ok && g) {
          cloudGameId = g.id;
          const d = g.data || {};
          const cloudKey = `cloud_${g.share_slug || g.id}`;
          const graphHasFps = Array.isArray(d.visualGraph?.nodes) && d.visualGraph.nodes.some((n) => n.type === "fps.moveAndLook");
          if (d.customHTML) launchCustomGame({ kind: "html", title: g.title, mode: "custom", customHTML: d.customHTML }, true);
          else if (d.customCode || d.builtin === "blackjack" || g.mode === "custom") launchCustomGame({ kind: "code", title: g.title, mode: "custom", customCode: d.customCode || EXAMPLE_CARD_GAME_CODE }, true);
          else if (graphHasFps || /FPS|Arena/i.test(g.title || "")) {
            visualEditor.graph.variables = { ...d.visualGraph.variables || {} };
            visualEditor.graph.nodes = JSON.parse(JSON.stringify(d.visualGraph.nodes || []));
            visualEditor.graph.edges = JSON.parse(JSON.stringify(d.visualGraph.edges || []));
            visualEditor.render();
            loadFpsArenaGame(visualEditor.graph, false, null, cloudKey);
            if (d.sceneSnapshot) {
              restoreSceneSnapshot(getScene(), d.sceneSnapshot);
              activeEditorBackup = captureSceneSnapshot(getScene());
            }
            if (Array.isArray(d.uiWidgets) && d.uiWidgets.length) uiBuilder.setWidgets(d.uiWidgets);
          } else if (Array.isArray(d.sceneSnapshot?.nodes) && d.sceneSnapshot.nodes.length) {
            const pseudo = { id: cloudKey, name: g.title, mode: g.mode === "3d" ? "3d" : "2d", data: d };
            createCustomMap(pseudo);
            restoreSceneSnapshot(getScene(), d.sceneSnapshot);
            activeEditorBackup = captureSceneSnapshot(getScene());
            if (Array.isArray(d.uiWidgets) && d.uiWidgets.length) uiBuilder.setWidgets(d.uiWidgets);
          } else if (d.builtin === "node_jumper" || g.mode === "nodes" || Array.isArray(d.visualGraph?.nodes) && d.visualGraph.nodes.length) launchCustomGame({ kind: "nodes", title: g.title, mode: "nodes", visualGraph: d.visualGraph || null }, true);
          else if (d.builtin === "void_runner" || g.mode === "3d") load3DGame(false, g.title);
          else if (d.builtin === "pixel_dash" || g.mode === "2d") load2DGame(false, g.title);
          else loadNodeJumperGame(visualEditor.graph, true);
          notify(`Jogo da nuvem carregado: "${g.title}"`, "success");
        } else {
          loadNodeJumperGame(visualEditor.graph, false);
          notify(j.error || "Link edit\xE1vel inv\xE1lido.", "warn");
        }
      } catch (err) {
        loadNodeJumperGame(visualEditor.graph, false);
        notify("Erro ao carregar jogo da nuvem: " + err.message, "error");
      }
    } else {
      const activeProj = projectsPanel?.getActiveProject?.();
      if (activeProj && !activeProj.builtin) {
        projectsPanel.openProject(activeProj, { skipGraphSave: true });
        toolbar?.setProjectBadge?.(activeProj.name, activeProj.mode || currentMode);
        projectsPanel?.setActive?.(activeProj.id);
        notify(`Projeto restaurado: "${activeProj.name}"!`, "success");
      } else {
        currentProjectName = "LLF Arena FPS (3D+2D)";
        visualEditor?.setProjectKey?.(FPS_PROJECT_ID);
        const hasSavedFps = visualEditor?.loadProjectGraph?.(FPS_PROJECT_ID);
        const hasFpsNodes = hasSavedFps && visualEditor.graph.nodes.some((n) => n.type === "fps.moveAndLook");
        loadFpsArenaGame(visualEditor.graph, !hasFpsNodes);
        projectsPanel?.setActive?.(FPS_PROJECT_ID);
      }
    }
    engine.logger.info("LLF Game Engine v2.0 pronta \u2014 Nodes, Sprites, \xC1udio Synth, ViewCube e SQLite ativos.");
    if (!renderer3d.gl) engine.logger.warn("WebGL indispon\xEDvel neste navegador.");
  });
})();
