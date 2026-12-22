// file: engine/core/SceneManager.js
// Gerenciador de múltiplas cenas, carregamento e transição.

/**
 * Gerencia cenas nomeadas e a cena ativa.
 */
export class SceneManager {
  /**
   * @param {import('./EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    /** @type {Map<string, any>} */
    this.scenes = new Map();
    /** @type {any} */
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
    const next = typeof nameOrScene === 'string' ? this.scenes.get(nameOrScene) : nameOrScene;
    if (!next) {
      throw new Error(`Cena não encontrada: ${nameOrScene}`);
    }
    if (prev && typeof prev.onExit === 'function') prev.onExit();
    this.activeScene = next;
    if (typeof next.onEnter === 'function') next.onEnter();
    this.eventBus?.emit('scene:changed', { previous: prev, current: next });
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
}

export default SceneManager;
