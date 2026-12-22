// file: engine/games/fps_arena/fpsGraph.js
// Grafo 100% Visual Script Nodes para o "LLF Arena FPS (3D+2D)".

export function buildFpsArenaGraph(graph) {
  graph.nodes = [];
  graph.edges = [];
  graph.variables = {
    vida: 100,
    municao: 12,
    municaoMax: 12,
    abates: 0,
    pontos: 0,
    onda: 1,
    estado: 'jogando',
    mensagem: 'WASD Mover • Setas/Mouse Olhar • Clique/Espaço Atirar • R Recarregar'
  };

  // Linha 1: Inicialização
  const nStart = graph.addNode('event.onStart', { x: 24, y: 24 });
  const nHp = graph.addNode('var.set', { x: 304, y: 24 }, { name: 'vida', value: '100' });
  const nAmmo = graph.addNode('var.set', { x: 584, y: 24 }, { name: 'municao', value: '12' });
  const nWave = graph.addNode('var.set', { x: 864, y: 24 }, { name: 'onda', value: '1' });
  const nLog = graph.addNode('action.log', { x: 1144, y: 24 }, { message: 'LLF Arena FPS (3D+2D) iniciado!' });
  graph.connect(nStart.id, 'flow', nHp.id, 'flow');
  graph.connect(nHp.id, 'flow', nAmmo.id, 'flow');
  graph.connect(nAmmo.id, 'flow', nWave.id, 'flow');
  graph.connect(nWave.id, 'flow', nLog.id, 'flow');

  // Linha 2: Loop principal (A Cada Frame)
  const nUpd = graph.addNode('event.onUpdate', { x: 24, y: 210 });
  const nMove = graph.addNode('fps.moveAndLook', { x: 304, y: 210 }, { speed: 9.5, turnSpeed: 2.2, arenaLimit: 16.5 });
  const nAI = graph.addNode('fps.enemyAI', { x: 584, y: 210 }, { tag: 'enemy', damage: 12, attackRange: 1.9 });
  const nPick = graph.addNode('fps.collectPickups', { x: 864, y: 210 }, { radius: 2.0, ammoGain: 8, healGain: 30, sfx: 'coin' });
  const nHUD = graph.addNode('fps.syncHUD', { x: 1144, y: 210 }, { title: 'LLF Arena FPS (3D+2D)' });
  graph.connect(nUpd.id, 'flow', nMove.id, 'flow');
  graph.connect(nMove.id, 'flow', nAI.id, 'flow');
  graph.connect(nAI.id, 'flow', nPick.id, 'flow');
  graph.connect(nPick.id, 'flow', nHUD.id, 'flow');

  // Linha 3: Atirar (Espaço / Clique)
  const nKeyShoot = graph.addNode('event.onKeyDown', { x: 24, y: 400 }, { key: 'Space' });
  const nShoot = graph.addNode('fps.shoot', { x: 304, y: 400 }, { range: 36, damage: 1, pointsPerKill: 100, sfx: 'laser', sfxKill: 'explosion' });
  graph.connect(nKeyShoot.id, 'flow', nShoot.id, 'flow');

  // Linha 4: Recarregar (R)
  const nKeyR = graph.addNode('event.onKeyDown', { x: 24, y: 570 }, { key: 'KeyR' });
  const nReload = graph.addNode('fps.reload', { x: 304, y: 570 }, { maxAmmo: 12, sfx: 'powerup' });
  graph.connect(nKeyR.id, 'flow', nReload.id, 'flow');
}
