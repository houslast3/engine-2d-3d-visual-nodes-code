// file: engine/ai/CodeInjector.js
// Injeta código gerado pela IA no registro de scripts da engine.

export class CodeInjector {
  inject(engine, name, code) {
    if (!engine) return false;
    engine._scripts.set(name, code);
    engine.events.emit('script:injected', { name, code });
    return true;
  }
}

export default CodeInjector;
