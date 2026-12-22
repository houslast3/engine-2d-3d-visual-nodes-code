// file: engine/scripting/NodeRegistry.js
// Registro completo de 75+ tipos de nós editáveis para o Visual Script Editor,
// cobrindo transform/position.x, variáveis, jogador, teclado, mouse, colisão,
// spawn/destruição, partículas, UI, áudio, matemática, lógica e chamada universal
// para todas as 1000+ funções da Nexus Engine + 130 funções Draw/Draw3D.

const CATEGORY_COLORS = {
  Event: '#ef4444',
  Transform: '#3b82f6',
  Variables: '#10b981',
  Player: '#0ea5e9',
  Input: '#eab308',
  Physics: '#06b6d4',
  Sprite: '#d946ef',
  Spawn: '#f97316',
  Condition: '#f59e0b',
  Flow: '#64748b',
  Math: '#a855f7',
  Particles: '#ec4899',
  UI: '#22c55e',
  Audio: '#14b8a6',
  Draw: '#f43f5e',
  Camera: '#38bdf8',
  AI: '#8b5cf6',
  API: '#6366f1'
};

export const CATEGORY_META = {
  Event: { label: 'Eventos', icon: 'zap', color: '#ef4444' },
  Player: { label: 'Player', icon: 'user', color: '#0ea5e9' },
  Physics: { label: 'Física & Colisão', icon: 'shield', color: '#06b6d4' },
  Input: { label: 'Input / Teclado', icon: 'keyboard', color: '#eab308' },
  Transform: { label: 'Movimento & Transform', icon: 'move', color: '#3b82f6' },
  Sprite: { label: 'Sprite & Animação', icon: 'film', color: '#d946ef' },
  Audio: { label: 'Som & Synth', icon: 'volume', color: '#14b8a6' },
  Variables: { label: 'Variáveis & Estado', icon: 'hash', color: '#10b981' },
  Condition: { label: 'Condições', icon: 'target', color: '#f59e0b' },
  Flow: { label: 'Fluxo & Lógica', icon: 'gitBranch', color: '#64748b' },
  Math: { label: 'Matemática', icon: 'sliders', color: '#a855f7' },
  UI: { label: 'UI & HUD', icon: 'layout', color: '#22c55e' },
  Draw: { label: 'Desenho (Draw)', icon: 'palette', color: '#f43f5e' },
  Particles: { label: 'Partículas', icon: 'sparkles', color: '#ec4899' },
  Camera: { label: 'Câmera & Cena', icon: 'camera', color: '#38bdf8' },
  Spawn: { label: 'Spawn & Prefabs', icon: 'plus', color: '#f97316' },
  AI: { label: 'IA & Patrulha', icon: 'cpu', color: '#8b5cf6' },
  API: { label: 'Engine API (1000+)', icon: 'code', color: '#6366f1' }
};

export const PORT_COLORS = {
  flow: '#f1f5f9',
  number: '#a855f7',
  string: '#22c55e',
  boolean: '#f59e0b',
  vec3: '#06b6d4',
  node: '#ec4899',
  any: '#4f8cff'
};

export class NodeRegistry {
  constructor() {
    this.defs = new Map();
    this._registerDefaults();
  }

  register(type, def) {
    this.defs.set(type, {
      type,
      category: def.category || 'Transform',
      color: def.color || CATEGORY_COLORS[def.category] || '#4f8cff',
      label: def.label || type,
      inputs: def.inputs || [],
      outputs: def.outputs || [],
      params: def.params || {},
      fields: def.fields || [] // [{ key, label, kind: 'text'|'number'|'select'|'color'|'checkbox', options? }]
    });
    return this;
  }

  get(type) { return this.defs.get(type) || null; }
  list() { return Array.from(this.defs.values()); }
  categories() { return Array.from(new Set(this.list().map((d) => d.category))); }

  search(q, category = 'ALL') {
    const s = String(q || '').toLowerCase();
    return this.list().filter((d) => {
      if (category && category !== 'ALL' && d.category !== category) return false;
      if (!s) return true;
      return d.type.toLowerCase().includes(s) || d.label.toLowerCase().includes(s) || d.category.toLowerCase().includes(s);
    });
  }

  _registerDefaults() {
    const add = (type, category, label, inputs, outputs, params = {}, fields = []) =>
      this.register(type, { category, label, inputs, outputs, params, fields });

    const propOptions = [
      'position.x', 'position.y', 'position.z',
      'rotation.x', 'rotation.y', 'rotation.z',
      'scale.x', 'scale.y', 'scale.z',
      'userData.hp', 'userData.speed', 'userData.vx', 'userData.vy',
      'visible', 'enabled', 'color', 'name'
    ];
    const opOptions = ['=', '+=', '-=', '*=', '/='];
    const keyOptions = ['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ', 'KeyR', 'KeyH', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'Enter', 'KeyF', 'KeyJ', 'KeyK'];
    const sfxOptions = ['coin', 'jump', 'hit', 'powerup', 'victory', 'laser', 'explosion'];

    // --- JOGO 3D (100% NODES) ---
    add('physics.inputMove3D', 'Physics', 'Mover 3D (WASD)', ['flow'], ['flow'], { node: '@player', speed: 9 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'speed', label: 'Vel.', kind: 'number' }
    ]);
    add('physics.jumpInput3D', 'Physics', 'Pulo 3D (Espaço)', ['flow'], ['flow'], { key: 'Space', jumpForce: 11, sfx: 'jump' }, [
      { key: 'key', label: 'Tecla', kind: 'select', options: keyOptions },
      { key: 'jumpForce', label: 'Força', kind: 'number' },
      { key: 'sfx', label: 'Som', kind: 'text' }
    ]);
    add('physics.gravity3D', 'Physics', 'Gravidade 3D', ['flow'], ['flow'], { node: '@player', gravity: 26, groundY: 1 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'gravity', label: 'Grav.', kind: 'number' },
      { key: 'groundY', label: 'Chão Y', kind: 'number' }
    ]);
    add('game.collectOrbs3D', 'Player', 'Coletar Orbes 3D', ['flow'], ['flow'], { node: '@player', tag: 'coin', radius: 1.5, points: 10, sfx: 'coin' }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'radius', label: 'Raio', kind: 'number' },
      { key: 'points', label: 'Pontos', kind: 'number' }
    ]);
    add('game.checkGoal3D', 'Player', 'Checar Meta 3D', ['flow'], ['flow'], { node: '@player', tag: 'goal', radius: 2.2, sfx: 'victory' }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'radius', label: 'Raio', kind: 'number' }
    ]);
    add('transform.spinByTag', 'Transform', 'Girar por Tag (3D)', ['flow'], ['flow'], { tag: 'coin', axis: 'y', speed: 2.5 }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'axis', label: 'Eixo', kind: 'select', options: ['x', 'y', 'z'] },
      { key: 'speed', label: 'Vel.', kind: 'number' }
    ]);

    // --- SCRIPT CUSTOMIZADO (sincronizado com a aba Código) ---
    add('script.custom', 'API', 'Script Customizado JS', ['flow'], ['flow'], { code: '// Código customizado' }, [{ key: 'code', label: 'JS', kind: 'text' }]);

    // --- EVENTOS (8) ---
    add('event.onStart', 'Event', 'Ao Iniciar', [], ['flow']);
    add('event.onUpdate', 'Event', 'A Cada Frame', [], ['flow', 'dt']);
    add('event.onFixedUpdate', 'Event', 'Física (60Hz)', [], ['flow', 'dt']);
    add('event.onKeyDown', 'Event', 'Tecla Pressionada', [], ['flow'], { key: 'Space' }, [
      { key: 'key', label: 'Tecla', kind: 'select', options: keyOptions }
    ]);
    add('event.onKeyHeld', 'Event', 'Tecla Segurada', [], ['flow'], { key: 'KeyD' }, [
      { key: 'key', label: 'Tecla', kind: 'select', options: keyOptions }
    ]);
    add('event.onKeyUp', 'Event', 'Tecla Solta', [], ['flow'], { key: 'Space' }, [
      { key: 'key', label: 'Tecla', kind: 'select', options: keyOptions }
    ]);
    add('event.onMouseDown', 'Event', 'Clique do Mouse', [], ['flow', 'x', 'y'], { button: '0' }, [
      { key: 'button', label: 'Botão', kind: 'select', options: [['0', 'Esquerdo'], ['1', 'Meio'], ['2', 'Direito']] }
    ]);
    add('event.onCollision', 'Event', 'Ao Colidir', [], ['flow', 'other'], { tagA: 'player', tagB: 'enemy' }, [
      { key: 'tagA', label: 'Tag A', kind: 'text' },
      { key: 'tagB', label: 'Tag B', kind: 'text' }
    ]);

    // --- TRANSFORM & PROPRIEDADES (9) ---
    add('action.setProp', 'Transform', 'Definir Propriedade', ['flow', 'value'], ['flow'], { node: '@selected', prop: 'position.x', op: '+=', value: '5' }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'prop', label: 'Prop', kind: 'select', options: propOptions },
      { key: 'op', label: 'Op', kind: 'select', options: opOptions },
      { key: 'value', label: 'Valor', kind: 'text' }
    ]);
    add('action.getProp', 'Transform', 'Ler Propriedade', ['node'], ['value'], { node: '@selected', prop: 'position.x' }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'prop', label: 'Prop', kind: 'select', options: propOptions }
    ]);
    add('action.setPosition', 'Transform', 'Set Position (XYZ)', ['flow'], ['flow'], { node: '@selected', x: 0, y: 2, z: 0 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'x', label: 'X', kind: 'number' },
      { key: 'y', label: 'Y', kind: 'number' },
      { key: 'z', label: 'Z', kind: 'number' }
    ]);
    add('action.move', 'Transform', 'Mover (Translate)', ['flow'], ['flow'], { node: '@selected', dx: 2, dy: 0, dz: 0 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'dx', label: 'dX', kind: 'number' },
      { key: 'dy', label: 'dY', kind: 'number' },
      { key: 'dz', label: 'dZ', kind: 'number' }
    ]);
    add('action.rotate', 'Transform', 'Rotacionar Node', ['flow'], ['flow'], { node: '@selected', axis: 'y', angle: 0.08 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'axis', label: 'Eixo', kind: 'select', options: ['x', 'y', 'z'] },
      { key: 'angle', label: 'Rad', kind: 'number' }
    ]);
    add('action.scale', 'Transform', 'Escalar Node', ['flow'], ['flow'], { node: '@selected', sx: 1.1, sy: 1.1, sz: 1.1 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'sx', label: 'SX', kind: 'number' },
      { key: 'sy', label: 'SY', kind: 'number' },
      { key: 'sz', label: 'SZ', kind: 'number' }
    ]);
    add('action.lookAt', 'Transform', 'Olhar Para (LookAt)', ['flow'], ['flow'], { node: '@selected', target: 'VoidRunnerPlayer' }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'target', label: 'Alvo', kind: 'text' }
    ]);
    add('render.setColor', 'Transform', 'Mudar Cor', ['flow'], ['flow'], { node: '@selected', color: '#7c5cff' }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'color', label: 'Cor', kind: 'color' }
    ]);
    add('render.setVisible', 'Transform', 'Visibilidade', ['flow'], ['flow'], { node: '@selected', visible: true }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'visible', label: 'Visível', kind: 'checkbox' }
    ]);

    // --- VARIÁVEIS (4) ---
    add('var.set', 'Variables', 'Definir Variável', ['flow', 'value'], ['flow'], { name: 'pontos', value: '0' }, [
      { key: 'name', label: 'Var', kind: 'text' },
      { key: 'value', label: 'Valor', kind: 'text' }
    ]);
    add('var.inc', 'Variables', 'Somar Variável (+=)', ['flow'], ['flow', 'value'], { name: 'pontos', amount: 10 }, [
      { key: 'name', label: 'Var', kind: 'text' },
      { key: 'amount', label: '+=', kind: 'number' }
    ]);
    add('var.get', 'Variables', 'Ler Variável', [], ['value'], { name: 'pontos' }, [
      { key: 'name', label: 'Var', kind: 'text' }
    ]);
    add('var.toggle', 'Variables', 'Inverter Booleano', ['flow'], ['flow', 'value'], { name: 'ativo' }, [
      { key: 'name', label: 'Var', kind: 'text' }
    ]);

    // --- JOGADOR & GAMEPLAY (8) ---
    add('player.move', 'Player', 'Mover Jogador', ['flow'], ['flow'], { dx: 120, dy: 0 }, [
      { key: 'dx', label: 'Vel X', kind: 'number' },
      { key: 'dy', label: 'Vel Y', kind: 'number' }
    ]);
    add('player.jump', 'Player', 'Pular Jogador', ['flow'], ['flow'], { force: 480 }, [
      { key: 'force', label: 'Força', kind: 'number' }
    ]);
    add('player.teleport', 'Player', 'Teleportar Jogador', ['flow'], ['flow'], { x: 60, y: 260, z: 0 }, [
      { key: 'x', label: 'X', kind: 'number' },
      { key: 'y', label: 'Y', kind: 'number' },
      { key: 'z', label: 'Z', kind: 'number' }
    ]);
    add('action.setScore', 'Player', 'Adicionar Score', ['flow'], ['flow'], { amount: 100 }, [
      { key: 'amount', label: 'Pontos', kind: 'number' }
    ]);
    add('game.damage', 'Player', 'Causar Dano', ['flow'], ['flow'], { node: '@player', amount: 10 }, [
      { key: 'node', label: 'Alvo', kind: 'text' },
      { key: 'amount', label: 'Dano', kind: 'number' }
    ]);
    add('game.heal', 'Player', 'Curar', ['flow'], ['flow'], { node: '@player', amount: 10 }, [
      { key: 'node', label: 'Alvo', kind: 'text' },
      { key: 'amount', label: 'Cura', kind: 'number' }
    ]);
    add('game.victory', 'Player', 'Vitória!', ['flow'], ['flow']);
    add('game.gameOver', 'Player', 'Game Over', ['flow'], ['flow']);

    // --- INPUT TECLADO & MOUSE (6) ---
    add('input.isKeyDown', 'Input', 'Tecla Segurada?', [], ['pressed'], { key: 'KeyW' }, [
      { key: 'key', label: 'Tecla', kind: 'select', options: keyOptions }
    ]);
    add('input.getAxis', 'Input', 'Eixo Teclado (-1/1)', [], ['axis'], { neg: 'KeyA', pos: 'KeyD' }, [
      { key: 'neg', label: 'Neg (-)', kind: 'select', options: keyOptions },
      { key: 'pos', label: 'Pos (+)', kind: 'select', options: keyOptions }
    ]);
    add('input.mousePos', 'Input', 'Posição do Mouse', [], ['x', 'y']);
    add('input.isMouseDown', 'Input', 'Mouse Pressionado?', [], ['pressed'], { button: '0' }, [
      { key: 'button', label: 'Botão', kind: 'select', options: [['0', 'Esquerdo'], ['2', 'Direito']] }
    ]);
    add('input.mouseDelta', 'Input', 'Delta do Mouse', [], ['dx', 'dy']);
    add('input.gamepadAxis', 'Input', 'Eixo Gamepad', [], ['axis'], { pad: 0, idx: 0 }, [
      { key: 'pad', label: 'Pad', kind: 'number' },
      { key: 'idx', label: 'Eixo', kind: 'number' }
    ]);

    // --- SPAWN / DESTRUIR (4) ---
    add('action.spawn', 'Spawn', 'Spawnar Objeto', ['flow'], ['flow', 'node'], { kind: 'box', x: 0, y: 2, z: 0, color: '#4f8cff' }, [
      { key: 'kind', label: 'Tipo', kind: 'select', options: ['box', 'sphere', 'cylinder', 'cone', 'torus', 'capsule', 'octahedron', 'platform', 'moving', 'coin', 'enemy', 'checkpoint', 'goal'] },
      { key: 'x', label: 'X', kind: 'number' },
      { key: 'y', label: 'Y', kind: 'number' },
      { key: 'z', label: 'Z', kind: 'number' },
      { key: 'color', label: 'Cor', kind: 'color' }
    ]);
    add('action.destroy', 'Spawn', 'Destruir Node', ['flow'], ['flow'], { node: '@selected' }, [
      { key: 'node', label: 'Node', kind: 'text' }
    ]);
    add('action.clone', 'Spawn', 'Duplicar Node', ['flow'], ['flow', 'node'], { node: '@selected', offsetX: 2 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'offsetX', label: 'Off X', kind: 'number' }
    ]);
    add('action.setEnabled', 'Spawn', 'Ativar/Desativar', ['flow'], ['flow'], { node: '@selected', enabled: true }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'enabled', label: 'Ativo', kind: 'checkbox' }
    ]);

    // --- FÍSICA & COLISÃO (6) ---
    add('physics.setVelocity', 'Physics', 'Definir Velocidade', ['flow'], ['flow'], { node: '@player', vx: 0, vy: 8, vz: 0 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'vx', label: 'VX', kind: 'number' },
      { key: 'vy', label: 'VY', kind: 'number' },
      { key: 'vz', label: 'VZ', kind: 'number' }
    ]);
    add('physics.addImpulse', 'Physics', 'Aplicar Impulso', ['flow'], ['flow'], { node: '@player', ix: 0, iy: 10, iz: 0 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'ix', label: 'IX', kind: 'number' },
      { key: 'iy', label: 'IY', kind: 'number' },
      { key: 'iz', label: 'IZ', kind: 'number' }
    ]);
    add('physics.addForce', 'Physics', 'Aplicar Força', ['flow'], ['flow'], { node: '@player', fx: 0, fy: 20, fz: 0 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'fx', label: 'FX', kind: 'number' },
      { key: 'fy', label: 'FY', kind: 'number' },
      { key: 'fz', label: 'FZ', kind: 'number' }
    ]);
    add('physics.setGravity', 'Physics', 'Definir Gravidade', ['flow'], ['flow'], { y: -22 }, [
      { key: 'y', label: 'Grav Y', kind: 'number' }
    ]);
    add('physics.explode', 'Physics', 'Explosão Física', ['flow'], ['flow'], { x: 0, y: 1, z: 0, radius: 8, force: 18 }, [
      { key: 'radius', label: 'Raio', kind: 'number' },
      { key: 'force', label: 'Força', kind: 'number' }
    ]);
    add('physics.raycast', 'Physics', 'Raycast', ['origin', 'dir'], ['hit', 'dist']);

    // --- PARTÍCULAS / VFX / CÂMERA (4) ---
    add('render.spawnParticles', 'Particles', 'Emitir Partículas', ['flow'], ['flow'], { x: 100, y: 200, color: '#facc15', count: 16 }, [
      { key: 'color', label: 'Cor', kind: 'color' },
      { key: 'count', label: 'Qtd', kind: 'number' }
    ]);
    add('action.shakeCamera', 'Particles', 'Tremer Câmera', ['flow'], ['flow'], { intensity: 0.4, duration: 0.25 }, [
      { key: 'intensity', label: 'Força', kind: 'number' },
      { key: 'duration', label: 'Dur (s)', kind: 'number' }
    ]);
    add('render.bloom', 'Particles', 'Ajustar Bloom/PostFX', ['flow'], ['flow'], { enabled: true, intensity: 0.45 }, [
      { key: 'enabled', label: 'PostFX', kind: 'checkbox' },
      { key: 'intensity', label: 'Bloom', kind: 'number' }
    ]);
    add('render.clearColor', 'Particles', 'Cor de Fundo', ['flow'], ['flow'], { color: '#0f1629' }, [
      { key: 'color', label: 'Cor', kind: 'color' }
    ]);

    // --- UI & LOG (3) ---
    add('ui.toast', 'UI', 'Notificação Toast', ['flow'], ['flow'], { message: 'Evento disparado!', type: 'success' }, [
      { key: 'message', label: 'Texto', kind: 'text' },
      { key: 'type', label: 'Tipo', kind: 'select', options: ['info', 'success', 'warn', 'error'] }
    ]);
    add('action.log', 'UI', 'Console Log', ['flow', 'message'], ['flow'], { message: 'Olá Nexus!' }, [
      { key: 'message', label: 'Msg', kind: 'text' }
    ]);
    add('ui.setHUD', 'UI', 'Alterar Título HUD', ['flow'], ['flow'], { text: 'Fase 2!' }, [
      { key: 'text', label: 'HUD', kind: 'text' }
    ]);

    // --- ÁUDIO (3) ---
    add('audio.playSFX', 'Audio', 'Tocar SFX', ['flow'], ['flow'], { clip: 'coin' }, [
      { key: 'clip', label: 'Som', kind: 'select', options: ['coin', 'jump', 'hit', 'win', 'fail'] }
    ]);
    add('audio.setVolume', 'Audio', 'Volume Master', ['flow'], ['flow'], { vol: 0.7 }, [
      { key: 'vol', label: 'Vol', kind: 'number' }
    ]);
    add('audio.stopAll', 'Audio', 'Parar Áudios', ['flow'], ['flow']);

    // --- FLUXO & CONDIÇÕES (8) ---
    add('flow.if', 'Flow', 'Se (If / Branch)', ['flow', 'cond'], ['true', 'false']);
    add('flow.sequence', 'Flow', 'Sequência (1→2)', ['flow'], ['out1', 'out2']);
    add('flow.repeat', 'Flow', 'Repetir N Vezes', ['flow'], ['loop', 'done'], { count: 3 }, [
      { key: 'count', label: 'Vezes', kind: 'number' }
    ]);
    add('flow.wait', 'Flow', 'Aguardar (ms)', ['flow'], ['flow'], { ms: 500 }, [
      { key: 'ms', label: 'ms', kind: 'number' }
    ]);
    add('cond.compare', 'Condition', 'Comparar (A op B)', ['a', 'b'], ['result'], { a: 'pontos', op: '>=', b: '100' }, [
      { key: 'a', label: 'A', kind: 'text' },
      { key: 'op', label: 'Op', kind: 'select', options: ['==', '!=', '>', '<', '>=', '<='] },
      { key: 'b', label: 'B', kind: 'text' }
    ]);
    add('cond.and', 'Condition', 'E (AND)', ['a', 'b'], ['result']);
    add('cond.or', 'Condition', 'OU (OR)', ['a', 'b'], ['result']);
    add('cond.not', 'Condition', 'NÃO (NOT)', ['a'], ['result']);

    // --- MATEMÁTICA (5) ---
    add('math.op', 'Math', 'Operação (A op B)', ['a', 'b'], ['result'], { a: 1, op: '+', b: 2 }, [
      { key: 'a', label: 'A', kind: 'number' },
      { key: 'op', label: 'Op', kind: 'select', options: ['+', '-', '*', '/', '%', '^'] },
      { key: 'b', label: 'B', kind: 'number' }
    ]);
    add('math.func', 'Math', 'Função Math', ['x'], ['result'], { fn: 'sin', x: 1 }, [
      { key: 'fn', label: 'fn', kind: 'select', options: ['sin', 'cos', 'tan', 'abs', 'sqrt', 'floor', 'ceil', 'round'] },
      { key: 'x', label: 'X', kind: 'number' }
    ]);
    add('math.random', 'Math', 'Aleatório [min, max]', [], ['value'], { min: 0, max: 10 }, [
      { key: 'min', label: 'Min', kind: 'number' },
      { key: 'max', label: 'Max', kind: 'number' }
    ]);
    add('math.clamp', 'Math', 'Clamp', ['v'], ['result'], { min: 0, max: 100 }, [
      { key: 'min', label: 'Min', kind: 'number' },
      { key: 'max', label: 'Max', kind: 'number' }
    ]);
    add('math.lerp', 'Math', 'Lerp', ['a', 'b', 't'], ['result'], { a: 0, b: 10, t: 0.5 }, [
      { key: 't', label: 'T', kind: 'number' }
    ]);

    // --- DESENHO PROGRAMÁTICO (3) ---
    add('draw.circle', 'Draw', 'Draw.circle()', ['flow'], ['flow'], { x: 120, y: 90, r: 30, color: '#4f8cff' }, [
      { key: 'x', label: 'X', kind: 'number' }, { key: 'y', label: 'Y', kind: 'number' }, { key: 'r', label: 'R', kind: 'number' }, { key: 'color', label: 'Cor', kind: 'color' }
    ]);
    add('draw.rect', 'Draw', 'Draw.rect()', ['flow'], ['flow'], { x: 40, y: 40, w: 80, h: 40, color: '#7c5cff' }, [
      { key: 'x', label: 'X', kind: 'number' }, { key: 'y', label: 'Y', kind: 'number' }, { key: 'w', label: 'W', kind: 'number' }, { key: 'h', label: 'H', kind: 'number' }, { key: 'color', label: 'Cor', kind: 'color' }
    ]);
    add('draw.text', 'Draw', 'Draw.text()', ['flow'], ['flow'], { text: 'Nexus!', x: 40, y: 40, color: '#e6e9f0' }, [
      { key: 'text', label: 'Texto', kind: 'text' }, { key: 'x', label: 'X', kind: 'number' }, { key: 'y', label: 'Y', kind: 'number' }, { key: 'color', label: 'Cor', kind: 'color' }
    ]);

    // --- AI (3) ---
    add('ai.findPath', 'AI', 'Buscar Caminho A*', ['from', 'to'], ['path']);
    add('ai.wander', 'AI', 'Patrulhar Node', ['flow'], ['flow'], { node: '@selected', radius: 4 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'radius', label: 'Raio', kind: 'number' }
    ]);
    add('ai.patrolRange', 'AI', 'Patrulha Inimigo (A↔B)', ['flow'], ['flow'], { tag: 'enemy', speed: 85, range: 110 }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'speed', label: 'Vel.', kind: 'number' },
      { key: 'range', label: 'Alcance', kind: 'number' }
    ]);

    // --- FÍSICA & COLISÃO COMPLETA DE JOGO (100% NODES) ---
    add('physics.inputMove2D', 'Physics', 'Mover Player (A/D/Setas)', ['flow'], ['flow'], { speed: 240, node: '@player' }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'speed', label: 'Velocidade', kind: 'number' }
    ]);
    add('physics.jumpInput2D', 'Physics', 'Pulo por Tecla (Espaço/W)', ['flow'], ['flow'], { key: 'Space', jumpForce: -520, sfx: 'jump' }, [
      { key: 'key', label: 'Tecla', kind: 'text' },
      { key: 'jumpForce', label: 'Força', kind: 'number' },
      { key: 'sfx', label: 'Som', kind: 'text' }
    ]);
    add('physics.gravity2D', 'Physics', 'Aplicar Gravidade 2D', ['flow'], ['flow'], { gravity: 1180, node: '@player' }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'gravity', label: 'Grav.', kind: 'number' }
    ]);
    add('physics.collidePlatforms', 'Physics', 'Colisão Plataformas', ['flow'], ['flow'], { node: '@player', tag: 'platform' }, [
      { key: 'node', label: 'Player', kind: 'text' },
      { key: 'tag', label: 'Tag Plat.', kind: 'text' }
    ]);
    add('physics.collectTag', 'Physics', 'Coletar Itens (Moedas)', ['flow'], ['flow'], { tag: 'coin', points: 10, varName: 'pontos', sfx: 'coin', color: '#facc15' }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'points', label: 'Pontos', kind: 'number' },
      { key: 'varName', label: 'Var', kind: 'text' },
      { key: 'sfx', label: 'Som', kind: 'text' },
      { key: 'color', label: 'Partíc.', kind: 'color' }
    ]);
    add('physics.enemyHit', 'Physics', 'Dano por Inimigo (-HP)', ['flow'], ['flow'], { tag: 'enemy', damage: 1, hpVar: 'vidas', knockback: -320, sfx: 'hit' }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'damage', label: 'Dano', kind: 'number' },
      { key: 'hpVar', label: 'Var HP', kind: 'text' },
      { key: 'knockback', label: 'Impulso', kind: 'number' },
      { key: 'sfx', label: 'Som', kind: 'text' }
    ]);
    add('physics.goalTrigger', 'Physics', 'Chegar na Meta (Vitória)', ['flow'], ['flow'], { tag: 'goal', bonus: 100, sfx: 'victory' }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'bonus', label: 'Bônus', kind: 'number' },
      { key: 'sfx', label: 'Som', kind: 'text' }
    ]);

    // --- SPRITE & ANIMAÇÃO ---
    add('sprite.autoState', 'Sprite', 'Auto Animação (Idle/Run/Jump)', ['flow'], ['flow'], { node: '@player', idle: 'idle', run: 'correr', jump: 'pular' }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'idle', label: 'Idle', kind: 'text' },
      { key: 'run', label: 'Correr', kind: 'text' },
      { key: 'jump', label: 'Pular', kind: 'text' }
    ]);
    add('sprite.playAnim', 'Sprite', 'Tocar Animação Sprite', ['flow'], ['flow'], { node: '@player', anim: 'correr', fps: 10 }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'anim', label: 'Anim', kind: 'text' },
      { key: 'fps', label: 'FPS', kind: 'number' }
    ]);
    add('sprite.setFlip', 'Sprite', 'Espelhar Sprite (Flip)', ['flow'], ['flow'], { node: '@player', flipX: true }, [
      { key: 'node', label: 'Node', kind: 'text' },
      { key: 'flipX', label: 'Flip X', kind: 'checkbox' }
    ]);

    // --- SOM & SINTETIZADOR ---
    add('audio.synth', 'Audio', 'Sintetizar Som (Synth)', ['flow'], ['flow'], { wave: 'square', freq: 520, slide: 220, duration: 0.16, gain: 0.18 }, [
      { key: 'wave', label: 'Onda', kind: 'select', options: ['sine', 'square', 'sawtooth', 'triangle'] },
      { key: 'freq', label: 'Freq Hz', kind: 'number' },
      { key: 'slide', label: 'Slide Hz', kind: 'number' },
      { key: 'duration', label: 'Dur (s)', kind: 'number' },
      { key: 'gain', label: 'Vol', kind: 'number' }
    ]);
    add('audio.playPreset', 'Audio', 'Tocar Preset Synth', ['flow'], ['flow'], { preset: 'coin' }, [
      { key: 'preset', label: 'Preset', kind: 'select', options: ['jump', 'coin', 'laser', 'explosion', 'powerup', 'hit', 'click', 'victory'] }
    ]);

    // --- CÂMERA & HUD ---
    add('camera.follow2D', 'Camera', 'Câmera Seguir Player', ['flow'], ['flow'], { node: '@player', smooth: 0.12, offsetX: -260 }, [
      { key: 'node', label: 'Alvo', kind: 'text' },
      { key: 'smooth', label: 'Suavidade', kind: 'number' },
      { key: 'offsetX', label: 'Offset X', kind: 'number' }
    ]);
    add('hud.syncGame', 'UI', 'Atualizar HUD do Jogo', ['flow'], ['flow'], { scoreVar: 'pontos', hpVar: 'vidas', title: 'Node Jumper 2D' }, [
      { key: 'title', label: 'Título', kind: 'text' },
      { key: 'scoreVar', label: 'Var Pts', kind: 'text' },
      { key: 'hpVar', label: 'Var HP', kind: 'text' }
    ]);
    add('game.checkFallDeath', 'Physics', 'Checar Queda no Abismo', ['flow'], ['flow'], { maxY: 620, hpVar: 'vidas', respawnX: 60, respawnY: 260 }, [
      { key: 'maxY', label: 'Max Y', kind: 'number' },
      { key: 'hpVar', label: 'Var HP', kind: 'text' },
      { key: 'respawnX', label: 'Resp. X', kind: 'number' },
      { key: 'respawnY', label: 'Resp. Y', kind: 'number' }
    ]);

    // --- JOGO FPS 3D+2D (6) ---
    add('fps.moveAndLook', 'Physics', 'FPS Mover & Olhar (WASD)', ['flow'], ['flow'], { speed: 9.5, turnSpeed: 2.2, arenaLimit: 16.5 }, [
      { key: 'speed', label: 'Vel.', kind: 'number' },
      { key: 'turnSpeed', label: 'Giro', kind: 'number' },
      { key: 'arenaLimit', label: 'Limite', kind: 'number' }
    ]);
    add('fps.shoot', 'Game', 'FPS Atirar (Raycast 3D)', ['flow'], ['flow'], { range: 36, damage: 1, pointsPerKill: 100, sfx: 'laser', sfxKill: 'explosion' }, [
      { key: 'range', label: 'Alcance', kind: 'number' },
      { key: 'damage', label: 'Dano', kind: 'number' },
      { key: 'pointsPerKill', label: 'Pts Abate', kind: 'number' },
      { key: 'sfx', label: 'Som Tiro', kind: 'select', options: sfxOptions },
      { key: 'sfxKill', label: 'Som Abate', kind: 'select', options: sfxOptions }
    ]);
    add('fps.reload', 'Game', 'FPS Recarregar (R)', ['flow'], ['flow'], { maxAmmo: 12, sfx: 'powerup' }, [
      { key: 'maxAmmo', label: 'Munição', kind: 'number' },
      { key: 'sfx', label: 'Som', kind: 'select', options: sfxOptions }
    ]);
    add('fps.enemyAI', 'AI', 'FPS IA Inimigos 3D', ['flow'], ['flow'], { tag: 'enemy', damage: 12, attackRange: 1.9 }, [
      { key: 'tag', label: 'Tag', kind: 'text' },
      { key: 'damage', label: 'Dano', kind: 'number' },
      { key: 'attackRange', label: 'Dist.', kind: 'number' }
    ]);
    add('fps.collectPickups', 'Game', 'FPS Coletar Munição/HP', ['flow'], ['flow'], { radius: 2.0, ammoGain: 8, healGain: 30, sfx: 'coin' }, [
      { key: 'radius', label: 'Raio', kind: 'number' },
      { key: 'ammoGain', label: '+Munição', kind: 'number' },
      { key: 'healGain', label: '+Vida', kind: 'number' },
      { key: 'sfx', label: 'Som', kind: 'select', options: sfxOptions }
    ]);
    add('fps.syncHUD', 'UI', 'FPS Sincronizar HUD', ['flow'], ['flow'], { title: 'LLF Arena FPS (3D+2D)' }, [
      { key: 'title', label: 'Título', kind: 'text' }
    ]);

    // --- JOGOS DE CARTAS / BLACKJACK (5) ---
    add('card.newDeck', 'Game', 'Baralho 52 Cartas', ['flow'], ['flow'], { fichas: 500, aposta: 50 }, [
      { key: 'fichas', label: 'Fichas', kind: 'number' },
      { key: 'aposta', label: 'Aposta', kind: 'number' }
    ]);
    add('card.dealInitial', 'Game', 'Distribuir Cartas', ['flow'], ['flow'], { sfx: 'coin' }, [
      { key: 'sfx', label: 'Som', kind: 'select', options: sfxOptions }
    ]);
    add('card.hit', 'Game', 'Comprar Carta (Hit)', ['flow'], ['flow'], { sfx: 'jump' }, [
      { key: 'sfx', label: 'Som', kind: 'select', options: sfxOptions }
    ]);
    add('card.stand', 'Game', 'Parar / Vez Dealer (Stand)', ['flow'], ['flow'], { minDealer: 17, sfxWin: 'victory', sfxLose: 'hit' }, [
      { key: 'minDealer', label: 'Dealer ≥', kind: 'number' },
      { key: 'sfxWin', label: 'Som Vit.', kind: 'select', options: sfxOptions },
      { key: 'sfxLose', label: 'Som Der.', kind: 'select', options: sfxOptions }
    ]);
    add('card.checkBlackjack', 'Game', 'Checar Blackjack (21)', ['flow'], ['flow'], { sfx: 'powerup' }, [
      { key: 'sfx', label: 'Som', kind: 'select', options: sfxOptions }
    ]);

    // --- CHAMADA UNIVERSAL PARA TODAS AS 1000+ FUNÇÕES DO CATÁLOGO ---
    add('api.call', 'API', 'Chamar API (1000+)', ['flow'], ['flow', 'result'], {
      namespace: 'Game',
      method: 'addScore',
      args: '[50]'
    }, [
      { key: 'namespace', label: 'NS', kind: 'select', options: [
        'Engine','Vec2','Vec3','Matrix4','Quat','Color','Ray','AABB','Sphere','Noise','MathUtils',
        'Scene','Node','Camera','Mesh','Material','Texture','ShaderLib','Light','PostFX',
        'Physics','Rigidbody','Collider','Raycast','CharacterController','Physics2D',
        'Animator','Tween','Ease','Timeline','Input','Audio','Assets','Particles','Trail','Decal','VFX',
        'UI','Save','Utils','Game','Perf','Debug','Net','Nav','Screen','I18n','A11y','Plugin','Deploy','Test',
        'Random','Grid','Pool','Octree','QuadTree','SpatialHash','Bitmask','EventQueue','StateMachine','Draw','Draw3D'
      ]},
      { key: 'method', label: 'Fn', kind: 'text' },
      { key: 'args', label: 'Args', kind: 'text' }
    ]);
  }
}

export const defaultNodeRegistry = new NodeRegistry();
export default NodeRegistry;
