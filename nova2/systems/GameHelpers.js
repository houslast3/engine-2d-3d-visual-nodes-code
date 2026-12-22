// file: engine/systems/GameHelpers.js
// Helpers de alto nível para jogos (score, vidas, níveis, inventário, quests, diálogos) (itens 702–750).

export function createGameHelpers(engine = null) {
  let score = 0, lives = 3, level = 1, player = null, camera = null;
  const inventory = [], quests = [], listeners = { over: [], win: [], score: [], life: [], level: [] };
  let dialogue = null;

  const G = {
    spawn: (prefab, pos) => ({ prefab, pos }),
    destroy: (node) => node?.destroy?.(),
    findByName: (name) => engine?.scenes?.activeScene?.find?.(name) || null,
    findByTag: (tag) => engine?.scenes?.activeScene?.findByTag?.(tag) || [],
    getPlayer: () => player,
    setPlayer: (n) => { player = n; return G; },
    getCamera: () => camera || engine?.scenes?.activeScene?.activeCamera || null,
    setCamera: (c) => { camera = c; return G; },
    getScene: () => engine?.scenes?.activeScene || null,
    loadScene: (name) => engine?.scenes?.setActive?.(name),
    restartScene: () => engine?.events?.emit('game:restart'),
    pauseScene: () => engine?.pause?.(),
    resumeScene: () => engine?.resume?.(),
    getScore: () => score,
    setScore: (n) => { score = n; listeners.score.forEach((f) => f(score)); return score; },
    addScore: (n = 1) => G.setScore(score + n),
    getLives: () => lives,
    setLives: (n) => { lives = Math.max(0, n); return lives; },
    loseLife: () => { lives = Math.max(0, lives - 1); listeners.life.forEach((f) => f(lives)); if (lives === 0) G.gameOver(); return lives; },
    getLevel: () => level,
    nextLevel: () => { level++; listeners.level.forEach((f) => f(level)); return level; },
    prevLevel: () => { level = Math.max(1, level - 1); return level; },
    checkpoint: () => ({ score, lives, level }),
    respawn: () => engine?.events?.emit('game:respawn'),
    gameOver: () => listeners.over.forEach((f) => f()),
    victory: () => listeners.win.forEach((f) => f()),
    onGameOver: (fn) => listeners.over.push(fn),
    onVictory: (fn) => listeners.win.push(fn),
    onScoreChange: (fn) => listeners.score.push(fn),
    onLifeLost: (fn) => listeners.life.push(fn),
    onLevelStart: (fn) => listeners.level.push(fn),
    getInventory: () => [...inventory],
    addItem: (item) => { inventory.push(item); return inventory; },
    removeItem: (item) => { const i = inventory.indexOf(item); if (i >= 0) inventory.splice(i, 1); },
    hasItem: (item) => inventory.includes(item),
    getQuests: () => [...quests],
    addQuest: (q) => { quests.push({ ...q, done: false }); },
    completeQuest: (id) => { const q = quests.find((x) => x.id === id || x.name === id); if (q) q.done = true; },
    getDialogue: () => dialogue,
    startDialogue: (tree) => { dialogue = { tree, index: 0 }; return dialogue; },
    nextDialogue: () => { if (dialogue) dialogue.index++; return dialogue; },
    chooseDialogue: (i) => { if (dialogue) dialogue.choice = i; return dialogue; },
    getAIPath: (from, to) => [from, to],
    moveTo: (node, path) => { if (node && path?.length) node.setPosition(path[path.length - 1]); },
    attack: (_n, target) => G.damage(target, 10),
    damage: (target, amount = 10) => { if (target?.userData) target.userData.hp = Math.max(0, (target.userData.hp ?? 100) - amount); },
    heal: (target, amount = 10) => { if (target?.userData) target.userData.hp = (target.userData.hp ?? 100) + amount; },
    spawnEnemy: (prefab, pos) => G.spawn(prefab, pos),
    spawnItem: (prefab, pos) => G.spawn(prefab, pos)
  };
  return G;
}

export const Game = createGameHelpers();
export default Game;
