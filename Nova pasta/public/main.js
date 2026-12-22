// file: engine/public/main.js
// Nexus Engine Studio — Arquitetura IDE Profissional:
// - Dock Esquerdo em abas: Hierarquia | Layers | Mapas
// - Área Central em abas TELA CHEIA: Cena | UI Builder | Visual Script | Código | Projetos | IA | Draw Lab
// - Dock Direito em abas: Inspector | UI Props
// - Dock Inferior: Assets | Console / Timeline

import { Engine } from '../core/Engine.js';
import { Renderer3D } from '../render/Renderer3D.js';
import { Renderer2D } from '../render/Renderer2D.js';
import { Scene } from '../scene/Scene.js';
import { Node } from '../scene/Node.js';
import { Camera } from '../scene/Camera.js';
import { PrimitiveFactory } from '../geometry/PrimitiveFactory.js';
import { Material } from '../render/MaterialLib.js';
import { buildEngineAPI } from '../systems/CatalogAPI.js';
import { icon } from '../ui/icons.js';
import { createMenuBar } from '../ui/components/MenuBar.js';
import { createToolbar } from '../ui/components/Toolbar.js';
import { createHierarchy } from '../ui/components/Hierarchy.js';
import { createInspector } from '../ui/components/Inspector.js';
import { createAssetBrowser } from '../ui/components/AssetBrowser.js';
import { createConsole } from '../ui/components/Console.js';
import { createTimeline } from '../ui/components/Timeline.js';
import { createVisualEditor } from '../ui/components/VisualEditor.js';
import { createAudioStudio } from '../ui/components/AudioStudio.js';
import { createSpriteEditor } from '../ui/components/SpriteEditor.js';
import { createViewCube } from '../ui/components/ViewCube.js';
import { createCodeEditor } from '../ui/components/CodeEditor.js';
import { createAIPanel, EXAMPLE_CARD_GAME_CODE } from '../ui/components/AIPanel.js';
import { createProjectsPanel } from '../ui/components/ProjectsPanel.js';
import { createLayersPanel } from '../ui/components/LayersPanel.js';
import { createMapsPanel } from '../ui/components/MapsPanel.js';
import { createUIBuilder } from '../ui/components/UIBuilder.js';
import { createStatusBar } from '../ui/components/StatusBar.js';
import { createCommandPalette } from '../ui/components/CommandPalette.js';
import { createTabView } from '../ui/layout/TabView.js';
import { createPanel } from '../ui/layout/Panel.js';
import { startVoidRunner3D } from '../games/test3d/index.js';
import { startPixelDash2D, create2DNode } from '../games/test2d/index.js';
import { renderPixelDash } from '../games/test2d/scene.js';
import { startNodeJumperGame, startNodeRunner3DGame, startBlackjackGame, buildNodeJumperGraph, buildNodeRunner3DGraph, buildBlackjackGraph, buildBlankGraph, createBlank2DScene, createBlank3DScene, createNodeRunner3DScene } from '../scripting/NodeGames.js';
import { startFpsArenaGame, getDefaultFpsUIWidgets, FPS_PROJECT_ID } from '../games/fps_arena/index.js';
import { downloadStandaloneHTML } from '../build/HtmlExporter.js';
import { downloadGameZip } from '../build/ZipExporter.js';

const app = document.getElementById('app');

const engine = Engine.create({ mode: '3d', fixedStepHz: 60, logLevel: 'info' });
const API = buildEngineAPI(engine);
window.NexusEngine = engine;
window.NexusAPI = API;

let activeGame = null;
let currentProjectName = 'Void Runner 3D';
let currentMode = '3d';
let activeTool = 'select';
let gridSnap = true;
const gridSize = 20;
const selectedIds = new Set();
let clipboardNodes = [];
const undoStack = [];
const redoStack = [];
const MAX_UNDO = 40;
let marqueeBox = null;
const cam2d = { x: 0, y: 0 };

const notify = (msg, type = 'info') => {
  API.UI.toast(msg, type);
  if (type === 'error') engine.logger.error(msg);
  else if (type === 'warn') engine.logger.warn(msg);
  else engine.logger.info(msg);
  statusBar?.setMessage(msg);
};

const showViewportError = (err) => {
  const msg = err?.message || String(err);
  if (vpErrBanner) {
    vpErrBanner.textContent = `Erro de Runtime: ${msg}`;
    vpErrBanner.style.display = 'block';
  }
  engine.logger.error(`[Viewport] ${msg}`);
};
engine.loop.onError = showViewportError;

const getScene = () => engine.scenes.activeScene;
const getAllSceneNodes = () => {
  const s = getScene();
  return s ? s.root.getDescendants().filter((n) => n.visible !== undefined) : [];
};
const getSelectedNodes = () => getAllSceneNodes().filter((n) => selectedIds.has(n.id));
const getPrimarySelected = () => getSelectedNodes()[0] || null;
const snapVal = (v, step = currentMode === '2d' ? gridSize : 0.5) => (gridSnap ? Math.round(v / step) * step : v);

const syncSelectionUI = () => {
  const s = getScene();
  if (s) s.selectedIds = selectedIds;
  hierarchy?.refresh?.();
  layersPanel?.refresh?.();
  inspector?.inspect?.(getSelectedNodes());
};

const selectNode = (node, additive = false) => {
  if (!additive) selectedIds.clear();
  if (node) {
    if (additive && selectedIds.has(node.id)) selectedIds.delete(node.id);
    else selectedIds.add(node.id);
    // Selecionou na cena/hierarquia/adicionar: traz o Inspector para frente (senão fica escondido na aba UI Props!)
    rightTabs?.activate('inspector');
  }
  syncSelectionUI();
};

const captureSnapshot = (label = 'editar') => ({
  label,
  snapshot: getAllSceneNodes().map((n) => ({
    id: n.id,
    x: n.position.x, y: n.position.y, z: n.position.z,
    rx: n.rotation.x, ry: n.rotation.y, rz: n.rotation.z,
    sx: n.scale.x, sy: n.scale.y, sz: n.scale.z,
    w: n.size2d?.w ?? null, h: n.size2d?.h ?? null,
    color: n.color, visible: n.visible, layer: n.layer ?? 1
  }))
});

const pushUndo = (label = 'editar') => {
  undoStack.push(captureSnapshot(label));
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack.length = 0;
};

const applySnapshot = (entry) => {
  if (!entry) return;
  const map = new Map(getAllSceneNodes().map((n) => [n.id, n]));
  for (const s of entry.snapshot) {
    const n = map.get(s.id);
    if (!n) continue;
    n.position.set(s.x, s.y, s.z);
    n.rotation.set(s.rx, s.ry, s.rz);
    n.scale.set(s.sx, s.sy, s.sz);
    if (n.size2d && s.w !== null) { n.size2d.w = s.w; n.size2d.h = s.h; }
    if (s.color) { n.color = s.color; n.material?.setColor?.(s.color); }
    n.visible = s.visible;
    n.layer = s.layer ?? 1;
    n.transform.dirty = true;
  }
  syncSelectionUI();
};

const undo = () => {
  if (!undoStack.length) { notify('Nada para desfazer.', 'warn'); return; }
  redoStack.push(captureSnapshot('redo'));
  const prev = undoStack.pop();
  applySnapshot(prev);
  notify(`Desfeito: ${prev.label}`, 'info');
};

const redo = () => {
  if (!redoStack.length) { notify('Nada para refazer.', 'warn'); return; }
  const next = redoStack.pop();
  pushUndo('undo');
  applySnapshot(next);
  notify('Ação refeita.', 'info');
};

const duplicateNodes = (targets = getSelectedNodes()) => {
  const scene = getScene();
  if (!scene || !targets.length) return;
  pushUndo('duplicar');
  const offset = currentMode === '2d' ? 40 : 1.8;
  selectedIds.clear();
  for (const src of targets) {
    if (src.type === 'Camera' || src.type === 'Light') continue;
    const c = new Node(src.type, `${src.name}_copy`);
    c.tag = src.tag; c.color = src.color; c.zIndex = src.zIndex; c.layer = src.layer ?? 1;
    c.size2d = src.size2d ? { ...src.size2d } : null;
    c.userData = src.userData ? structuredClone(src.userData) : {};
    c.position.set(src.position.x + offset, src.position.y, src.position.z);
    c.rotation.copy(src.rotation);
    c.scale.copy(src.scale);
    if (src.mesh) c.mesh = src.mesh;
    if (src.material) c.material = Material.standard({ color: src.material.colorHex || '#4f8cff', roughness: src.material.roughness ?? 0.45, metallic: src.material.metallic ?? 0.25 });
    scene.add(c);
    selectedIds.add(c.id);
  }
  syncSelectionUI();
  notify(`Duplicado(s) ${targets.length} objeto(s).`, 'success');
};

const deleteNodes = (targets = getSelectedNodes()) => {
  const scene = getScene();
  if (!scene || !targets.length) return;
  pushUndo('excluir');
  let removed = 0;
  for (const n of targets) {
    if (n.type === 'Player' || n.type === 'Camera') continue;
    n.removeFromParent();
    selectedIds.delete(n.id);
    removed++;
  }
  syncSelectionUI();
  if (removed) notify(`Excluído(s) ${removed} objeto(s).`, 'info');
};

const copyNodes = () => {
  const list = getSelectedNodes();
  if (!list.length) return;
  clipboardNodes = list.map((n) => ({
    type: n.type, name: n.name, tag: n.tag, color: n.color, zIndex: n.zIndex, layer: n.layer ?? 1,
    size2d: n.size2d ? { ...n.size2d } : null,
    userData: n.userData ? structuredClone(n.userData) : {},
    pos: { x: n.position.x, y: n.position.y, z: n.position.z },
    rot: { x: n.rotation.x, y: n.rotation.y, z: n.rotation.z },
    scl: { x: n.scale.x, y: n.scale.y, z: n.scale.z },
    mesh: n.mesh
  }));
  notify(`${clipboardNodes.length} objeto(s) copiado(s).`, 'info');
};

const pasteNodes = () => {
  const scene = getScene();
  if (!scene || !clipboardNodes.length) return;
  pushUndo('colar');
  const offset = currentMode === '2d' ? 40 : 1.5;
  selectedIds.clear();
  for (const item of clipboardNodes) {
    const c = new Node(item.type, `${item.name}_paste`);
    c.tag = item.tag; c.color = item.color; c.zIndex = item.zIndex; c.layer = item.layer ?? 1;
    c.size2d = item.size2d ? { ...item.size2d } : null;
    c.userData = structuredClone(item.userData || {});
    c.position.set(item.pos.x + offset, item.pos.y, item.pos.z);
    c.rotation.set(item.rot.x, item.rot.y, item.rot.z);
    c.scale.set(item.scl.x, item.scl.y, item.scl.z);
    if (item.mesh) c.mesh = item.mesh;
    if (currentMode === '3d' && item.mesh) c.material = Material.standard({ color: item.color || '#4f8cff', roughness: 0.45, metallic: 0.25 });
    scene.add(c);
    selectedIds.add(c.id);
  }
  syncSelectionUI();
  notify(`${clipboardNodes.length} objeto(s) colado(s).`, 'success');
};

// Viewport central (full height inside the "Cena" document tab!)
const vpWrap = document.createElement('div');
vpWrap.id = 'viewport-wrap';
vpWrap.className = 'vp-wrap'; // FPS procura .vp-wrap p/ mouse-look; sem a classe o arrastar nunca attachava!

const canvas3d = document.createElement('canvas');
canvas3d.id = 'viewport-3d';
const canvas2d = document.createElement('canvas');
canvas2d.id = 'viewport-2d';
const vpUIOverlay = document.createElement('div');
vpUIOverlay.id = 'vp-ui-overlay';

const vpErrBanner = document.createElement('div');
vpErrBanner.style.cssText = 'display:none;position:absolute;left:8px;right:8px;bottom:36px;background:rgba(127,29,29,0.95);color:#fecaca;border:1px solid #ef4444;padding:6px 10px;border-radius:6px;font-family:monospace;font-size:11px;z-index:20;';

const vpStats = document.createElement('div');
vpStats.className = 'vp-stats';
vpStats.innerHTML = '<span>PROJ: <b id="st-proj">Void Runner 3D</b></span><span>MODE: <b id="st-mode">3D</b></span><span>FPS: <b id="st-fps">60</b></span><span>OBJ: <b id="st-tri">0</b></span>';

const vpHUD = document.createElement('div');
vpHUD.className = 'vp-hud';
vpHUD.id = 'game-hud';

const vpHint = document.createElement('div');
vpHint.className = 'vp-hint';
vpHint.textContent = 'Q=Orbitar • W=Mover • E=Rotacionar • R=Escalar • Scroll=Zoom • F=Focar';

const vpOverlay = document.createElement('div');
vpOverlay.className = 'vp-overlay';
vpOverlay.innerHTML = '<h2 id="ov-title">Fim de Jogo</h2><div id="ov-score"></div><button id="ov-retry" class="btn-success">Jogar Novamente</button>';

const fpsOverlayCanvas = document.createElement('canvas');
fpsOverlayCanvas.id = 'fps-overlay-2d';
fpsOverlayCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;display:none;';
const fpsOverlayCtx = fpsOverlayCanvas.getContext('2d');

vpWrap.append(canvas3d, canvas2d, fpsOverlayCanvas, vpUIOverlay, vpStats, vpHUD, vpHint, vpErrBanner, vpOverlay);

const renderer3d = new Renderer3D(canvas3d);
const renderer2d = new Renderer2D(canvas2d);
engine.registerSystem('renderer3d', renderer3d, 10);
engine.registerSystem('renderer2d', renderer2d, 11);

const resizeViewports = () => {
  const rect = vpWrap.getBoundingClientRect();
  if (rect.width > 10 && rect.height > 10) {
    renderer3d.setSize(rect.width, rect.height);
    renderer2d.setSize(rect.width, rect.height);
    fpsOverlayCanvas.width = Math.round(rect.width);
    fpsOverlayCanvas.height = Math.round(rect.height);
  }
};
const ro = new ResizeObserver(() => resizeViewports());
ro.observe(vpWrap);

const updateHUD = (info) => {
  vpHUD.classList.add('visible');
  const t = typeof info.time === 'number' ? info.time.toFixed(1) : '0.0';
  vpHUD.innerHTML = `<span><b>${info.title || ''}</b></span><span>HP ${info.hp ?? 0}</span><span>★ ${info.score ?? 0}</span><span>${t}s</span>`;
  if (info.state === 'gameover' || info.state === 'victory') {
    vpOverlay.classList.add('visible');
    document.getElementById('ov-title').textContent = info.state === 'victory' ? 'Vitória!' : 'Fim de Jogo';
    document.getElementById('ov-score').textContent = `Pontuação: ${info.score ?? 0} • Tempo: ${t}s`;
    engine.playing = false;
  } else {
    vpOverlay.classList.remove('visible');
  }
};

const pick3DObject = (ev, cam, canvas) => {
  if (!canvas || !cam) return;
  const r = canvas.getBoundingClientRect();
  const mx = ((ev.clientX - r.left) / r.width) * 2 - 1;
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
    if (d < bestDist) { bestDist = d; best = n; }
  }
  if (best) {
    selectNode(best, ev.shiftKey || ev.ctrlKey || ev.metaKey);
    notify(`Selecionado: ${best.name}`, 'info');
  }
};

const editorBridge2D = {
  isEditing: () => !engine.playing,
  getSelectedIds: () => selectedIds,
  getMarquee: () => marqueeBox,
  getGridSnap: () => gridSnap,
  getActiveTool: () => activeTool,
  getLayers: () => layersPanel?.getLayers?.() || null,
  gridSize
};
const editorBridge3D = {
  onClick3D: pick3DObject,
  isFreeFly: () => !engine.playing,
  getActiveTool: () => activeTool,
  getSelectedNodes,
  onBeforeTransform: (tool) => pushUndo(tool),
  onTransformed: () => inspector?.inspect?.(getSelectedNodes())
};

const switchViewportCanvas = (mode, projectName = '') => {
  currentMode = mode;
  engine.mode = mode;
  if (projectName) currentProjectName = projectName;
  if (mode === '2d') {
    hideCustomStage();
    renderer3d.clear();
    canvas3d.style.display = 'none';
    canvas2d.style.display = 'block';
    if (typeof viewCube !== 'undefined' && viewCube?.el) viewCube.el.style.display = 'none';
  } else {
    hideCustomStage();
    renderer2d.clear();
    canvas2d.style.display = 'none';
    canvas3d.style.display = 'block';
    if (typeof viewCube !== 'undefined' && viewCube?.el) viewCube.el.style.display = 'flex';
  }
  vpErrBanner.style.display = 'none';
  vpOverlay.classList.remove('visible');
  vpHUD.classList.remove('visible');
  const modeEl = document.getElementById('st-mode');
  const projEl = document.getElementById('st-proj');
  if (modeEl) modeEl.textContent = mode.toUpperCase();
  if (projEl) projEl.textContent = currentProjectName;
  toolbar?.setMode(mode);
  toolbar?.setProjectBadge(currentProjectName, mode);
  docTabs?.activate('scene');
  resizeViewports();
};

const syncSceneToPanels = (scene) => {
  scene.selectedIds = selectedIds;
  hierarchy.setScene(scene);
  layersPanel.setScene(scene);
};

const renderImmediate = () => {
  const s = getScene();
  if (!s) return;
  if (currentMode === '2d') renderer2d.render(s);
  else if (s.activeCamera) renderer3d.render(s, s.activeCamera);
};

const load3DGame = (autoPlay = false, projectName = 'Void Runner 3D') => {
  activeCustomSpec = null;
  activeGame?.cleanup?.();
  selectedIds.clear();
  switchViewportCanvas('3d', projectName);
  activeGame = startVoidRunner3D(engine, API, updateHUD, editorBridge3D);
  syncSceneToPanels(activeGame.scene);
  projectsPanel?.setActive('proj_void3d');
  mapsPanel?.setActive('void3d');
  const firstPlayer = activeGame.scene.find('VoidRunnerPlayer');
  if (firstPlayer) selectNode(firstPlayer);
  vpHint.textContent = '3D: Q=Orbitar • W=Mover • E=Rotacionar • R=Escalar • Scroll=Zoom • F=Focar • Clique=Selecionar';
  engine.playing = autoPlay;
  vpHUD.classList.toggle('visible', autoPlay);
  rightTabs?.activate('inspector');
  renderImmediate();
  if (autoPlay) notify('Void Runner 3D em execução!', 'success');
};

const load2DGame = (autoPlay = false, projectName = 'Pixel Dash 2D') => {
  activeCustomSpec = null;
  activeGame?.cleanup?.();
  selectedIds.clear();
  switchViewportCanvas('2d', projectName);
  activeGame = startPixelDash2D(engine, API, updateHUD, editorBridge2D);
  syncSceneToPanels(activeGame.scene);
  projectsPanel?.setActive('proj_pixel2d');
  mapsPanel?.setActive('pixel2d');
  const player = activeGame.scene.find('PixelPlayer');
  if (player) selectNode(player);
  vpHint.textContent = '2D: Arraste Mover • Alça roxa(E)=Rotacionar • Amarela(R)=Escalar • Marquee=Multi-sel • A/D+Espaço jogar';
  engine.playing = autoPlay;
  vpHUD.classList.add('visible');
  rightTabs?.activate('inspector');
  renderImmediate();
  notify(autoPlay ? 'Pixel Dash 2D em execução! Clique "Editar" para editar.' : 'Pixel Dash 2D aberto no Editor!', 'success');
};

const createCustomMap = (entry) => {
  activeCustomSpec = null;
  activeGame?.cleanup?.();
  selectedIds.clear();
  engine.playing = false;
  switchViewportCanvas(entry.mode, entry.name);

  if (entry.mode === '2d') {
    const scene = new Scene(entry.name);
    scene.camera2D = { x: 0, y: 0, zoom: 1 };
    const fundo = create2DNode('Background', 'Fundo', 0, 0, 960, 540, { color: '#111a2e', zIndex: -10, layer: 0 });
    fundo.tag = 'background';
    const ground = create2DNode('Platform', 'ChaoInicial', 0, 340, 620, 48, { color: '#1e293b', zIndex: 1, layer: 1 });
    const hero = create2DNode('Player', 'PixelPlayer', 80, 290, 28, 36, { color: '#4f8cff', zIndex: 10, layer: 2, userData: { vx: 0, vy: 0, speed: 250, jumpVel: -490, grounded: false, hp: 3, spawnX: 80, spawnY: 290 } });
    scene.add(fundo); scene.add(ground); scene.add(hero);
    scene.onRender2DFn = (ctx, w, h) => {
      if (!scene.camera2D._userZoomed) scene.camera2D.zoom = Math.max(0.6, Math.min(1, (h - 24) / 420));
      renderPixelDash(ctx, w, h, {
        nodes: scene.root.children, camX: scene.camera2D.x, camY: scene.camera2D.y, zoom: scene.camera2D.zoom,
        particles: [], time: 0, selectedIds, marquee: marqueeBox, showGrid: gridSnap, gridSize,
        activeTool, isEditing: true, layers: layersPanel.getLayers()
      });
    };
    engine.scenes.add(entry.id, scene);
    engine.scenes.setActive(entry.id);
    activeGame = {
      scene, cleanup() {},
      spawn2DElement(kind, wx = 200, wy = 240) {
        const n = create2DNode(
          kind === 'coin' ? 'Collectible' : kind === 'enemy' ? 'Enemy' : kind === 'checkpoint' ? 'Checkpoint' : kind === 'goal' ? 'Goal' : 'Platform',
          `${kind}_${Date.now() % 1000}`, wx, wy,
          kind === 'coin' ? 18 : kind === 'enemy' ? 28 : kind === 'checkpoint' ? 34 : kind === 'goal' ? 42 : 140,
          kind === 'coin' ? 18 : kind === 'enemy' ? 28 : kind === 'checkpoint' ? 56 : kind === 'goal' ? 84 : 24,
          { color: kind === 'coin' ? '#facc15' : kind === 'enemy' ? '#ef4444' : kind === 'moving' ? '#3b2f63' : '#1e293b', userData: kind === 'moving' ? { moving: true, baseX: wx, range: 80, speed: 1.5 } : {} }
        );
        scene.add(n); return n;
      }
    };
    syncSceneToPanels(scene);
    selectNode(hero);
    vpHint.textContent = 'EDITOR 2D: Clique/Arraste = Mover • Bolinha roxa = Rotacionar • Quadrado amarelo = Escalar • Scroll = Zoom • Botão dir. = Pan';
  } else {
    const scene = new Scene(entry.name);
    const cam = new Camera('perspective');
    cam.orbit({ x: 0, y: 1, z: 0 }, 12, 0.35, 0.45);
    scene.activeCamera = cam;
    scene.backgroundColor = { r: 0.06, g: 0.09, b: 0.16 };
    const floor = new Node('Mesh', 'Chao3D');
    floor.mesh = PrimitiveFactory.box(16, 0.6, 16);
    floor.material = Material.standard({ color: '#1e293b', roughness: 0.7 });
    floor.position.set(0, -0.3, 0); floor.layer = 1;
    const fundo3d = new Node('Background', 'Fundo3D');
    fundo3d.tag = 'background';
    fundo3d.mesh = PrimitiveFactory.box(60, 30, 0.5);
    fundo3d.material = Material.standard({ color: '#0d1526', roughness: 0.95 });
    fundo3d.color = '#0d1526';
    fundo3d.position.set(0, 10, -28);
    scene.add(fundo3d);
    scene.add(floor);
    engine.scenes.add(entry.id, scene);
    engine.scenes.setActive(entry.id);

    let yaw = 0.35, pitch = 0.45, dist = 12, dragging = false, mode = 'orbit', lx = 0, ly = 0;
    const target = { x: 0, y: 0.5, z: 0 };
    const onDown = (e) => {
      dragging = true; lx = e.clientX; ly = e.clientY;
      mode = (e.button === 0 && !e.altKey && selectedIds.size > 0 && ['move', 'rotate', 'scale'].includes(activeTool)) ? activeTool : 'orbit';
      if (mode !== 'orbit') pushUndo(mode);
    };
    const onUp = () => { dragging = false; };
    const onMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY;
      if (mode === 'orbit') { yaw -= dx * 0.006; pitch = Math.max(-0.2, Math.min(1.4, pitch + dy * 0.005)); cam.orbit(target, dist, yaw, pitch); }
      else {
        for (const n of getSelectedNodes()) {
          if (mode === 'move') { n.position.x += dx * 0.025; n.position.z += dy * 0.025; }
          if (mode === 'rotate') { n.rotation.y += dx * 0.015; n.rotation.x += dy * 0.012; }
          if (mode === 'scale') { const f = 1 + (dx - dy) * 0.008; n.scale.set(Math.max(0.15, n.scale.x * f), Math.max(0.15, n.scale.y * f), Math.max(0.15, n.scale.z * f)); }
          n.transform.dirty = true;
        }
        inspector.inspect(getSelectedNodes());
      }
    };
    const onWheel = (e) => { e.preventDefault(); dist = Math.max(3, Math.min(50, dist * (e.deltaY > 0 ? 1.12 : 0.89))); cam.orbit(target, dist, yaw, pitch); };
    canvas3d.addEventListener('mousedown', onDown);
    canvas3d.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);
    activeGame = {
      scene,
      isCustomMap: true,
      focusOn(n) { if (n) { target.x = n.position.x; target.y = n.position.y; target.z = n.position.z; cam.orbit(target, dist, yaw, pitch); } },
      cleanup() { canvas3d.removeEventListener('mousedown', onDown); canvas3d.removeEventListener('wheel', onWheel); window.removeEventListener('mouseup', onUp); window.removeEventListener('mousemove', onMove); }
    };
    syncSceneToPanels(scene);
    selectNode(floor);
    vpHint.textContent = 'EDITOR 3D: Botão dir./arrastar = Orbitar • Scroll = Zoom • W/E/R = Mover/Rot./Escalar (com objeto selecionado) • Fundo3D é editável na cena';
  }
  renderImmediate();
  notify(`Aberto: ${entry.name} (${entry.mode.toUpperCase()})`, 'success');
};

// --- Snapshot & Restauração REAL de Cenas (preserva TODAS as edições no Play, Editar, Stop, Salvar e Reabrir!) ---
let activeEditorBackup = null;

const captureSceneSnapshot = (scene) => {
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
      type: n.type || 'Node',
      tag: n.tag || '',
      layer: n.layer ?? 1,
      zIndex: n.zIndex ?? 0,
      visible: n.visible !== false,
      color: typeof n.color === 'string' ? n.color : (n.material?.colorHex || '#38bdf8'),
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
      meshSize: (() => { try { const s = n.mesh?.boundingBox?.getSize?.(); return s ? { x: Number(s.x) || 1, y: Number(s.y) || 1, z: Number(s.z) || 1 } : null; } catch { return null; } })(),
      collider: n.collider ? { ...n.collider } : null,
      spriteDataUrl: typeof n.userData?.spriteDataUrl === 'string' ? n.userData.spriteDataUrl : null,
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

const restoreSceneSnapshot = (scene, snap) => {
  if (!scene?.root?.children || !snap?.nodes || !Array.isArray(snap.nodes)) return 0;
  const byName = new Map();
  scene.root.children.forEach((n) => { if (n?.name) byName.set(n.name, n); });
  const keepNames = new Set(snap.nodes.map((s) => s.name));
  let changed = 0;

  for (const s of snap.nodes) {
    let n = byName.get(s.name);
    if (!n) {
      // Recria objeto extra que o usuário adicionou na cena!
      if (snap.mode === '2d' || s.size2d) {
        n = create2DNode(s.type || 'Platform', s.name, s.px, s.py, s.size2d?.w || 80, s.size2d?.h || 28, {
          color: s.color || '#38bdf8',
          zIndex: s.zIndex ?? 2,
          layer: s.layer ?? 1,
          tag: s.tag || ''
        });
      } else {
        n = new Node(s.type || 'Mesh', s.name);
        const mk = String(s.meshKind || 'box').toLowerCase();
        const ms = s.meshSize || { x: 1, y: 1, z: 1 };
        try {
          n.mesh = mk === 'sphere' ? PrimitiveFactory.sphere(Math.max(0.2, (ms.x || 1) / 2))
            : mk === 'cylinder' ? PrimitiveFactory.cylinder(Math.max(0.2, (ms.x || 1) / 2), Math.max(0.2, (ms.x || 1) / 2), ms.y || 1)
            : mk === 'cone' ? PrimitiveFactory.cone(Math.max(0.2, (ms.x || 1) / 2), ms.y || 1)
            : PrimitiveFactory.box(ms.x || 1, ms.y || 1, ms.z || 1);
        } catch { n.mesh = PrimitiveFactory.box(1, 1, 1); }
        n.material = Material.standard({ color: s.color || '#38bdf8', roughness: 0.45, metallic: 0.25 });
        n.color = s.color || '#38bdf8';
      }
      scene.add(n);
      byName.set(s.name, n);
    }
    n.tag = s.tag || n.tag || '';
    n.layer = s.layer ?? n.layer ?? 1;
    if (s.zIndex !== undefined) n.zIndex = s.zIndex;
    n.visible = s.visible !== false;
    if (s.color) {
      n.color = s.color;
      if (n.material && typeof n.material.setColor === 'function') n.material.setColor(s.color);
    }
    n.position?.set?.(Number(s.px || 0), Number(s.py || 0), Number(s.pz || 0));
    n.rotation?.set?.(Number(s.rx || 0), Number(s.ry || 0), Number(s.rz || 0));
    n.scale?.set?.(Number(s.sx ?? 1), Number(s.sy ?? 1), Number(s.sz ?? 1));
    if (s.size2d) n.size2d = { w: Number(s.size2d.w), h: Number(s.size2d.h) };
    if (s.collider && n.collider) Object.assign(n.collider, s.collider);
    if (s.spriteDataUrl) n.userData = { ...(n.userData || {}), spriteDataUrl: s.spriteDataUrl };
    if (Array.isArray(s.spriteFrames) && s.spriteFrames.length) n.userData = { ...(n.userData || {}), spriteFrames: [...s.spriteFrames] };
    if (s.spriteFps) n.userData = { ...(n.userData || {}), spriteFps: Number(s.spriteFps) };
    if (s.moving) n.userData = { ...(n.userData || {}), moving: true, baseX: s.baseX ?? s.px, baseY: s.baseY ?? s.py, range: s.range ?? 80, speed: s.speed ?? 1.5 };
    if (n.transform) n.transform.dirty = true;
    changed++;
  }

  // Remove nós que o usuário excluiu antes de salvar
  const toRemove = scene.root.children.filter((n) => n?.name && !keepNames.has(n.name) && !/Light|Camera/i.test(n.type || ''));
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

const enterEditMode = () => {
  engine.playing = false;
  vpOverlay.classList.remove('visible');
  docTabs?.activate('scene');
  const sc = getScene();
  if (activeEditorBackup && sc && activeEditorBackup.mode === currentMode) {
    restoreSceneSnapshot(sc, activeEditorBackup);
  }
  if (activeGame?.kind === 'fps') {
    editCam3D.yaw = 0.28;
    editCam3D.pitch = 0.64;
    editCam3D.dist = 30;
    editCam3D.target = { x: 0, y: 0.5, z: -1 };
    syncEditCam3D();
    vpHint.textContent = 'MODO EDITOR FPS 3D: Botão dir./Q = Orbitar • Scroll = Zoom • W/E/R = Mover/Rot./Escalar • Play = 1ª Pessoa!';
  } else {
    vpHint.textContent = `MODO EDITOR (${currentProjectName}) — Edite/arraste objetos à vontade • Clique "Play" para testar!`;
  }
  renderImmediate();
  notify('Modo Editor ativo — suas edições foram restauradas!', 'info');
};

const stopGame = () => {
  engine.playing = false;
  vpOverlay.classList.remove('visible');
  docTabs?.activate('scene');
  const sc = getScene();
  if (activeEditorBackup && sc && activeEditorBackup.mode === currentMode) {
    restoreSceneSnapshot(sc, activeEditorBackup);
  }
  vpHint.textContent = `Jogo pausado (${currentProjectName}) — Clique "Play" para rodar ou "Editar" para modificar`;
  renderImmediate();
  notify('Jogo parado — posições editadas preservadas!', 'info');
};

// Spawn genérico 2D para cenas que não têm spawn2DElement próprio (em branco, Node Jumper etc.)
// NUNCA troca de cena/jogo: adiciona SEMPRE na cena atual!
const spawnGeneric2DElement = (scene, kind, wx = 200, wy = 240) => {
  // Sprite novo não nasce invisível: se o editor está em branco, carrega o herói pronto
  if (kind === 'sprite' && spriteEditor?.isBlank?.()) spriteEditor.setPreset('platformer');
  const FUNDO_W = 960, FUNDO_H = 540;
  const defs = {
    coin: ['Collectible', 18, 18, '#facc15', 3, {}],
    enemy: ['Enemy', 28, 28, '#ef4444', 4, { minX: wx - 90, maxX: wx + 90, dir: 1, speed: 85, alive: true }],
    checkpoint: ['Checkpoint', 34, 56, '#64748b', 2, { active: false }],
    goal: ['Goal', 42, 84, '#22c55e', 2, {}],
    moving: ['Platform', 130, 22, '#3b2f63', 1, { moving: true, baseX: wx, baseY: wy, range: 80, speed: 1.6 }],
    sprite: ['Sprite', 48, 48, '#38bdf8', 5, { isSprite: true, spriteDataUrl: (typeof spriteEditor !== 'undefined' ? (spriteEditor?.getSpriteData?.()?.dataUrl || null) : null) }],
    background: ['Background', FUNDO_W, FUNDO_H, '#111a2e', -10, {}],
    platform: ['Platform', 140, 24, '#1e293b', 1, {}]
  };
  const [type, w, h, color, zIndex, userData] = defs[kind] || defs.platform;
  const isFundo = kind === 'background';
  const n = create2DNode(type, isFundo ? 'Fundo' : `${kind}_${Date.now() % 100000}`, isFundo ? 0 : wx, isFundo ? 0 : wy, w, h, {
    color, zIndex, layer: isFundo ? 0 : 2, userData
  });
  if (isFundo) n.tag = 'background';
  scene.add(n);
  return n;
};

const findBackgroundNode = (scene) => {
  if (!scene?.root?.children) return null;
  return scene.root.children.find((n) => n.type === 'Background' || n.name === 'Fundo' || n.name === 'Fundo3D' || n.tag === 'background') || null;
};

const addElement = (kind = 'box') => {
  docTabs?.activate('scene');
  const activeLayer = layersPanel?.getActiveLayerId?.() ?? 1;
  // Jogo customizado (HTML/código da IA): NÃO destrói a tela abrindo demo antiga!
  if (activeCustomSpec) {
    notify('Este jogo é customizado (HTML/código): crie elementos no código (aba Código/IA) ou abra um projeto de cena 2D/3D em Projetos para usar +Plat/+Sprite.', 'warn');
    return;
  }
  const spawnPos2D = () => {
    const p = getPrimarySelected();
    return { x: snapVal(p ? p.position.x + 140 : 320), y: snapVal(p ? p.position.y - 40 : 280) };
  };

  // ---------- FUNDO editável: cria uma vez, depois só seleciona ----------
  if (kind === 'background') {
    let scene = getScene();
    if (!scene) { loadBlankProject(currentMode === '3d' ? '3d' : '2d'); scene = getScene(); }
    if (!scene) { notify('Nenhuma cena aberta para adicionar o Fundo.', 'error'); return; }
    const existing = findBackgroundNode(scene);
    if (existing) {
      selectNode(existing);
      renderImmediate();
      notify('Fundo já existe e foi selecionado: arraste/redimensione na tela, troque a cor no Inspector ou desenhe na aba Sprites & Tiles e clique “Aplicar no Node”.', 'success');
      return;
    }
    pushUndo('adicionar fundo');
    let n;
    if (currentMode === '2d') {
      n = spawnGeneric2DElement(scene, 'background', 0, 0);
    } else {
      n = new Node('Background', 'Fundo3D');
      n.tag = 'background';
      n.mesh = PrimitiveFactory.box(60, 30, 0.5);
      n.material = Material.standard({ color: '#0d1526', roughness: 0.95 });
      n.color = '#0d1526';
      n.position.set(0, 10, -28);
      scene.add(n);
    }
    n.layer = activeLayer;
    selectNode(n);
    renderImmediate();
    notify('Fundo criado na cena: arraste/redimensione na tela, troque a cor no Inspector ou desenhe na aba Sprites & Tiles e clique “Aplicar no Node”.', 'success');
    return;
  }

  // ---------- SPRITE: cria o elemento NA TELA e abre o editor para definir ----------
  if (kind === 'sprite') {
    let scene = getScene();
    if (!scene) { loadBlankProject(currentMode === '3d' ? '3d' : '2d'); scene = getScene(); }
    if (!scene) { notify('Nenhuma cena aberta para adicionar o Sprite.', 'error'); return; }
    pushUndo('adicionar sprite');
    let n;
    if (currentMode === '2d') {
      const { x, y } = spawnPos2D();
      n = spawnGeneric2DElement(scene, 'sprite', x, y);
    } else {
      n = new Node('Sprite', `Sprite_${Date.now() % 100000}`);
      n.mesh = PrimitiveFactory.box(1.6, 1.6, 0.06);
      n.material = Material.standard({ color: '#38bdf8', emissive: '#0c2a4a', roughness: 0.5 });
      n.color = '#38bdf8';
      n.position.set(snapVal((Math.random() - 0.5) * 6), 1.4, snapVal(-2 - Math.random() * 4));
      n.rotation.set(0, editCam3D.yaw || 0, 0);
      if (spriteEditor?.isBlank?.()) spriteEditor.setPreset('platformer');
      n.userData = { isSprite: true, spriteDataUrl: spriteEditor?.getSpriteData?.()?.dataUrl || null };
      scene.add(n);
    }
    n.layer = activeLayer;
    selectNode(n);
    renderImmediate();
    docTabs.activate('sprites');
    notify(`Sprite "${n.name}" criado na tela e selecionado! Desenhe na aba Sprites & Tiles e clique “Aplicar no Node” — aparece na cena na hora.`, 'success');
    return;
  }

  // ---------- 2D: sempre na cena atual (nunca carrega demo!) ----------
  if (currentMode === '2d') {
    let scene = getScene();
    if (!scene) { loadBlankProject('2d'); scene = getScene(); }
    if (!scene) { notify('Nenhuma cena 2D aberta.', 'error'); return; }
    pushUndo('adicionar');
    const { x, y } = spawnPos2D();
    const n = activeGame?.spawn2DElement ? activeGame.spawn2DElement(kind, x, y) : spawnGeneric2DElement(scene, kind, x, y);
    if (n) { n.layer = activeLayer; selectNode(n); renderImmediate(); notify(`Adicionado ${n.name} (Layer ${activeLayer}).`, 'success'); }
    return;
  }

  // ---------- 3D: sempre na cena atual ----------
  const scene = getScene();
  if (!scene) { loadBlankProject('3d'); return; }
  pushUndo('adicionar');
  const n = new Node('Mesh', `${kind}_${Math.floor(Math.random() * 999)}`);
  n.mesh = (PrimitiveFactory[kind] || PrimitiveFactory.box)();
  n.material = Material.standard({ color: API.Random.color(), roughness: 0.4, metallic: 0.3 });
  n.color = n.material.colorHex;
  n.layer = activeLayer;
  n.setPosition(snapVal((Math.random() - 0.5) * 6), snapVal(2.0 + Math.random() * 2), snapVal(-2 - Math.random() * 6));
  scene.add(n);
  selectNode(n);
  renderImmediate();
  notify(`Adicionado ${n.name} (Layer ${activeLayer}).`, 'success');
};

// Interação 2D direta na tela
let drag2d = null;
const hitTest2D = (wx, wy) => {
  const nodes = getAllSceneNodes().slice().sort((a, b) => ((b.layer ?? 1) - (a.layer ?? 1)) || ((b.zIndex ?? 0) - (a.zIndex ?? 0)));
  for (const n of nodes) {
    if (!n.size2d || !n.visible || n.userData?.isBackground || n.name === 'MesaFeltro' || layersPanel?.isLayerLocked(n.layer ?? 1)) continue;
    const sw = n.size2d.w * Math.abs(n.scale.x || 1);
    const sh = n.size2d.h * Math.abs(n.scale.y || 1);
    if (wx >= n.position.x - 4 && wx <= n.position.x + sw + 4 && wy >= n.position.y - 4 && wy <= n.position.y + sh + 4) return n;
  }
  return null;
};
const hitRotateHandle2D = (wx, wy) => {
  const list = getSelectedNodes();
  if (list.length !== 1 || !list[0].size2d) return null;
  const n = list[0];
  return Math.hypot(wx - (n.position.x + n.size2d.w * 0.5), wy - (n.position.y - 24)) <= 14 ? n : null;
};
const hitResizeHandle2D = (wx, wy) => {
  const list = getSelectedNodes();
  if (list.length !== 1 || !list[0].size2d) return null;
  const n = list[0];
  return Math.abs(wx - (n.position.x + n.size2d.w)) <= 14 && Math.abs(wy - (n.position.y + n.size2d.h)) <= 14 ? n : null;
};
const canvas2dToWorld = (ev) => {
  const r = canvas2d.getBoundingClientRect();
  const sx = (ev.clientX - r.left) * (canvas2d.width / Math.max(1, r.width));
  const sy = (ev.clientY - r.top) * (canvas2d.height / Math.max(1, r.height));
  const c2 = activeGame?.scene?.camera2D;
  const z = c2?.zoom || 1;
  return { x: sx / z + (c2?.x ?? cam2d.x), y: sy / z + (c2?.y ?? cam2d.y) };
};

canvas2d.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas2d.addEventListener('wheel', (ev) => {
  if (currentMode !== '2d' || engine.playing) return;
  const c2 = activeGame?.scene?.camera2D;
  if (!c2) return;
  ev.preventDefault();
  c2._userZoomed = true;
  c2.zoom = Math.max(0.45, Math.min(2.2, (c2.zoom || 1) - Math.sign(ev.deltaY) * 0.1));
}, { passive: false });

canvas2d.addEventListener('mousedown', (ev) => {
  if (currentMode !== '2d' || engine.playing) return;
  if (ev.button === 1 || ev.button === 2) {
    const c2 = activeGame?.scene?.camera2D;
    if (c2) { ev.preventDefault(); drag2d = { kind: 'pan', sx: ev.clientX, sy: ev.clientY, ox: c2.x, oy: c2.y, z: c2.zoom || 1 }; }
    return;
  }
// Clique no canvas 2D: detecta handles de rotação/redimensionamento em qualquer ferramenta, mover, seleção e marquee
  const w = canvas2dToWorld(ev);
  const rotNode = hitRotateHandle2D(w.x, w.y) || (activeTool === 'rotate' ? getPrimarySelected() : null);
  if (rotNode?.size2d) {
    pushUndo('rotacionar');
    const cx = rotNode.position.x + rotNode.size2d.w * 0.5, cy = rotNode.position.y + rotNode.size2d.h * 0.5;
    drag2d = { kind: 'rotate', node: rotNode, cx, cy, startAng: Math.atan2(w.y - cy, w.x - cx), origRot: rotNode.rotation.z || 0 };
    return;
  }
  const resizeNode = hitResizeHandle2D(w.x, w.y);
  if (resizeNode) {
    pushUndo('redimensionar');
    drag2d = { kind: 'resize', node: resizeNode, sx: w.x, sy: w.y, origW: resizeNode.size2d.w, origH: resizeNode.size2d.h };
    return;
  }
  const hit = hitTest2D(w.x, w.y);
  if (hit) {
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey) selectNode(hit, true);
    else if (!selectedIds.has(hit.id)) selectNode(hit, false);
    const moving = getSelectedNodes();
    pushUndo('mover');
    drag2d = { kind: 'move', sx: w.x, sy: w.y, origins: moving.map((n) => ({ n, x: n.position.x, y: n.position.y })) };
  } else {
    if (!ev.shiftKey) { selectedIds.clear(); syncSelectionUI(); }
    drag2d = { kind: 'marquee', sx: w.x, sy: w.y };
    marqueeBox = { x: w.x, y: w.y, w: 0, h: 0 };
  }
});

window.addEventListener('mousemove', (ev) => {
  if (!drag2d) return;
  if (drag2d.kind === 'pan') {
    const c2 = activeGame?.scene?.camera2D;
    if (c2) { c2.x = drag2d.ox - (ev.clientX - drag2d.sx) / drag2d.z; c2.y = drag2d.oy - (ev.clientY - drag2d.sy) / drag2d.z; }
    return;
  }
  const w = canvas2dToWorld(ev);
  if (drag2d.kind === 'rotate') {
    drag2d.node.rotation.z = drag2d.origRot + (Math.atan2(w.y - drag2d.cy, w.x - drag2d.cx) - drag2d.startAng);
    inspector.inspect(getSelectedNodes());
  } else if (drag2d.kind === 'resize') {
    drag2d.node.size2d.w = Math.max(12, snapVal(drag2d.origW + (w.x - drag2d.sx)));
    drag2d.node.size2d.h = Math.max(12, snapVal(drag2d.origH + (w.y - drag2d.sy)));
    inspector.inspect(getSelectedNodes());
  } else if (drag2d.kind === 'move') {
    const dx = w.x - drag2d.sx, dy = w.y - drag2d.sy;
    for (const o of drag2d.origins) {
      o.n.position.x = snapVal(o.x + dx);
      o.n.position.y = snapVal(o.y + dy);
      if (o.n.userData?.baseX !== undefined) o.n.userData.baseX = o.n.position.x;
      if (o.n.userData?.baseY !== undefined) o.n.userData.baseY = o.n.position.y;
    }
    inspector.inspect(getSelectedNodes());
  } else if (drag2d.kind === 'marquee') {
    marqueeBox = { x: Math.min(drag2d.sx, w.x), y: Math.min(drag2d.sy, w.y), w: Math.abs(w.x - drag2d.sx), h: Math.abs(w.y - drag2d.sy) };
  }
});

window.addEventListener('mouseup', () => {
  if (!drag2d) return;
  if (drag2d.kind === 'marquee' && marqueeBox && (marqueeBox.w > 6 || marqueeBox.h > 6)) {
    const m = marqueeBox;
    for (const n of getAllSceneNodes()) {
      if (!n.size2d || !n.visible || layersPanel?.isLayerLocked(n.layer ?? 1)) continue;
      if (n.position.x < m.x + m.w && n.position.x + n.size2d.w > m.x && n.position.y < m.y + m.h && n.position.y + n.size2d.h > m.y) selectedIds.add(n.id);
    }
    syncSelectionUI();
  }
  marqueeBox = null;
  drag2d = null;
  if (!engine.playing && currentMode === '2d' && getScene()) {
    activeEditorBackup = captureSceneSnapshot(getScene());
  }
});

const makeScriptCtx = () => ({
  scene: getScene(), selectedNode: getPrimarySelected(), input: engine.input, audio: API.Audio,
  log: (m) => notify(`[VS] ${m}`), onScore: (a) => API.Game.addScore(a),
  onSpawn: (kind, x, y) => { if (currentMode === '2d' && activeGame?.spawn2DElement) activeGame.spawn2DElement(kind || 'coin', x, y); else addElement(kind || 'box'); },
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
  visualEditor.graph.executor.execute(visualEditor.graph, 'event.onUpdate', { ...makeScriptCtx(), dt });
});

// --- Controles universais do Editor 3D (órbita Q/botão direito, zoom, clique selecionar, mover W, rotacionar E, escalar R + gizmo visual!) ---
const editCam3D = { yaw: 0.42, pitch: 0.62, dist: 28, target: { x: 0, y: 0.5, z: -1 } };
let drag3D = null;

const syncEditCam3D = () => {
  const cam = getScene()?.activeCamera;
  if (!cam) return;
  const cx = editCam3D.target.x + editCam3D.dist * Math.cos(editCam3D.pitch) * Math.sin(editCam3D.yaw);
  const cy = editCam3D.target.y + editCam3D.dist * Math.sin(editCam3D.pitch);
  const cz = editCam3D.target.z + editCam3D.dist * Math.cos(editCam3D.pitch) * Math.cos(editCam3D.yaw);
  cam.position.set(cx, Math.max(1.2, cy), cz);
  cam.lookAt(editCam3D.target);
};

const project3DToScreen = (pos, cam, w, h) => {
  if (!cam?.projectionMatrix || !cam?.viewMatrix) return null;
  const vp = cam.projectionMatrix.clone().multiply(cam.viewMatrix).elements;
  const x = pos.x, y = pos.y, z = pos.z;
  const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (cw <= 0.05) return null;
  const ndcx = (vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / cw;
  const ndcy = (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / cw;
  return { x: (ndcx * 0.5 + 0.5) * w, y: (1 - (ndcy * 0.5 + 0.5)) * h, w: cw };
};

const renderEditor3DGizmo = (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const sc = getScene();
  const cam = sc?.activeCamera;
  const sel = getPrimarySelected();
  if (!sel || !cam || !sc) return;
  const p = project3DToScreen(sel.position, cam, w, h);
  if (!p) return;

  // Caixa / borda tracejada de seleção em volta do objeto 3D
  const boxSize = Math.max(36, Math.min(130, 520 / Math.max(3, p.w)));
  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(p.x - boxSize / 2, p.y - boxSize / 2, boxSize, boxSize);
  ctx.setLineDash([]);

  // Nome do objeto selecionado (acima da haste do handle de rotação!)
  ctx.fillStyle = '#0284c7';
  const lbl = `${sel.name} (${activeTool.toUpperCase()})`;
  ctx.font = 'bold 11px sans-serif';
  const tw = ctx.measureText(lbl).width + 12;
  const ly = Math.max(4, p.y - boxSize / 2 - 48);
  ctx.fillRect(p.x - tw / 2, ly, tw, 17);
  ctx.fillStyle = '#fff';
  ctx.fillText(lbl, p.x - tw / 2 + 6, ly + 12);

  // Eixos coloridos X (vermelho), Y (verde), Z (azul)
  const axes = [
    [{ x: sel.position.x + 2.2, y: sel.position.y, z: sel.position.z }, '#ef4444', 'X'],
    [{ x: sel.position.x, y: sel.position.y + 2.2, z: sel.position.z }, '#22c55e', 'Y'],
    [{ x: sel.position.x, y: sel.position.y, z: sel.position.z + 2.2 }, '#3b82f6', 'Z']
  ];
  axes.forEach(([end, col, txt]) => {
    const ep = project3DToScreen(end, cam, w, h);
    if (!ep) return;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(ep.x, ep.y); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(ep.x, ep.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(txt, ep.x + 7, ep.y + 4);
  });

  // Ponto de Escala (amarelo, canto inferior direito) + Ponto de Rotação (ciano, topo)
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#0b0e16';
  ctx.lineWidth = 2;
  ctx.fillRect(p.x + boxSize / 2 - 6, p.y + boxSize / 2 - 6, 12, 12);
  ctx.strokeRect(p.x + boxSize / 2 - 6, p.y + boxSize / 2 - 6, 12, 12);

  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath(); ctx.moveTo(p.x, p.y - boxSize / 2); ctx.lineTo(p.x, p.y - boxSize / 2 - 20); ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(p.x, p.y - boxSize / 2 - 22, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#0b0e16';
  ctx.stroke();
  ctx.restore();
};

canvas3d.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas3d.addEventListener('wheel', (ev) => {
  if (currentMode !== '3d' || engine.playing) return;
  if (activeGame?.isCustomMap) return; // mapas customizados têm zoom próprio (evita briga de câmera/drag)
  ev.preventDefault();
  editCam3D.dist = Math.max(6, Math.min(75, editCam3D.dist + Math.sign(ev.deltaY) * 2.2));
  syncEditCam3D();
}, { passive: false });

canvas3d.addEventListener('mousedown', (ev) => {
  if (currentMode !== '3d' || engine.playing) return;
  if (activeGame?.isCustomMap) return; // idem: handler próprio do mapa (pick+drag) comanda
  const sc = getScene();
  const cam = sc?.activeCamera;
  if (!cam) return;
  // Botão direito ou ferramenta Q = orbitar câmera 3D
  if (ev.button === 2 || ev.button === 1 || activeTool === 'select' || activeTool === 'orbit') {
    if (ev.button === 0 && (activeTool === 'select')) {
      pick3DObject(ev, cam, canvas3d);
    }
    drag3D = { kind: 'orbit', sx: ev.clientX, sy: ev.clientY, yaw: editCam3D.yaw, pitch: editCam3D.pitch };
    return;
  }
  // Clique com W/E/R: seleciona objeto (se clicar em outro) e inicia mover/rotacionar/escalar
  if (ev.button === 0) {
    const r = canvas3d.getBoundingClientRect();
    const px = ev.clientX - r.left, py = ev.clientY - r.top;
    const sel = getPrimarySelected();
    // Verifica se clicou no handle de escala ou rotação do objeto selecionado
    if (sel) {
      const sp = project3DToScreen(sel.position, cam, r.width, r.height);
      if (sp) {
        const bs = Math.max(36, Math.min(130, 520 / Math.max(3, sp.w)));
        if (Math.hypot(px - (sp.x + bs / 2), py - (sp.y + bs / 2)) < 14) {
          pushUndo('scale3d');
          drag3D = { kind: 'scale', sx: ev.clientX, sy: ev.clientY, node: sel, s0: { x: sel.scale.x, y: sel.scale.y, z: sel.scale.z } };
          return;
        }
        if (Math.hypot(px - sp.x, py - (sp.y - bs / 2 - 22)) < 14) {
          pushUndo('rotate3d');
          drag3D = { kind: 'rotate', sx: ev.clientX, sy: ev.clientY, node: sel, ry0: sel.rotation?.y || 0 };
          return;
        }
      }
    }
    pick3DObject(ev, cam, canvas3d);
    const target = getPrimarySelected();
    if (!target || target.name === 'ChaoArena') {
      drag3D = { kind: 'orbit', sx: ev.clientX, sy: ev.clientY, yaw: editCam3D.yaw, pitch: editCam3D.pitch };
      return;
    }
    pushUndo(activeTool);
    drag3D = {
      kind: activeTool === 'rotate' ? 'rotate' : activeTool === 'scale' ? 'scale' : 'move',
      sx: ev.clientX, sy: ev.clientY,
      node: target,
      p0: { x: target.position.x, y: target.position.y, z: target.position.z },
      ry0: target.rotation?.y || 0,
      s0: { x: target.scale.x, y: target.scale.y, z: target.scale.z }
    };
  }
});

window.addEventListener('mousemove', (ev) => {
  if (!drag3D || currentMode !== '3d' || engine.playing) return;
  const dx = ev.clientX - drag3D.sx;
  const dy = ev.clientY - drag3D.sy;
  if (drag3D.kind === 'orbit') {
    editCam3D.yaw = drag3D.yaw - dx * 0.007;
    editCam3D.pitch = Math.max(0.12, Math.min(1.42, drag3D.pitch + dy * 0.007));
    syncEditCam3D();
    return;
  }
  const n = drag3D.node;
  if (!n) return;
  if (drag3D.kind === 'move') {
    const step = Math.max(0.02, editCam3D.dist * 0.0022);
    if (ev.shiftKey) {
      n.position.y = Math.max(0, snapVal(drag3D.p0.y - dy * step));
    } else {
      const sin = Math.sin(editCam3D.yaw), cos = Math.cos(editCam3D.yaw);
      n.position.x = snapVal(drag3D.p0.x + (dx * cos + dy * sin) * step);
      n.position.z = snapVal(drag3D.p0.z + (-dx * sin + dy * cos) * step);
    }
  } else if (drag3D.kind === 'rotate') {
    if (n.rotation) n.rotation.y = drag3D.ry0 + dx * 0.015;
  } else if (drag3D.kind === 'scale') {
    const f = Math.max(0.25, Math.min(4, 1 + (dx - dy) * 0.008));
    n.scale.set(+(drag3D.s0.x * f).toFixed(2), +(drag3D.s0.y * f).toFixed(2), +(drag3D.s0.z * f).toFixed(2));
  }
  if (n.transform) n.transform.dirty = true;
  inspector?.inspect?.([n]);
});

window.addEventListener('mouseup', () => {
  if (drag3D && drag3D.kind !== 'orbit' && !engine.playing && getScene()) {
    activeEditorBackup = captureSceneSnapshot(getScene());
  }
  drag3D = null;
});

const renderEditor2DGizmo = (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const sc = getScene();
  if (!sc) return;
  const c2 = sc.camera2D || { x: 0, y: 0, zoom: 1 };
  const z = c2.zoom || 1;
  const scaleX = w / Math.max(1, canvas2d.width);
  const scaleY = h / Math.max(1, canvas2d.height);

  // Desenha marquee box de seleção múltipla
  if (marqueeBox && (marqueeBox.w > 2 || marqueeBox.h > 2)) {
    const mx = (marqueeBox.x - c2.x) * z * scaleX;
    const my = (marqueeBox.y - c2.y) * z * scaleY;
    const mw = marqueeBox.w * z * scaleX;
    const mh = marqueeBox.h * z * scaleY;
    ctx.fillStyle = 'rgba(56,189,248,0.12)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);
  }

  // Caixa tracejada ciano + quadrado amarelo de escala + círculo roxo de rotação para objetos selecionados
  for (const n of getSelectedNodes()) {
    if (!n?.size2d) continue;
    const sx = (n.position.x - c2.x) * z * scaleX;
    const sy = (n.position.y - c2.y) * z * scaleY;
    const sw = n.size2d.w * Math.abs(n.scale?.x || 1) * z * scaleX;
    const sh = n.size2d.h * Math.abs(n.scale?.y || 1) * z * scaleY;
    ctx.save();
    ctx.translate(sx + sw / 2, sy + sh / 2);
    ctx.rotate(n.rotation?.z || 0);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-sw / 2 - 2, -sh / 2 - 2, sw + 4, sh + 4);
    ctx.setLineDash([]);

    // Label
    ctx.fillStyle = '#0284c7';
    ctx.font = 'bold 11px sans-serif';
    const lbl = `${n.name} (${Math.round(n.size2d.w)}×${Math.round(n.size2d.h)})`;
    const tw = ctx.measureText(lbl).width + 10;
    ctx.fillRect(-sw / 2 - 2, -sh / 2 - 44, tw, 16);
    ctx.fillStyle = '#fff';
    ctx.fillText(lbl, -sw / 2 + 3, -sh / 2 - 32);

    // Handle amarelo (redimensionar canto inferior direito)
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0b0e16';
    ctx.lineWidth = 2;
    ctx.fillRect(sw / 2 - 6, sh / 2 - 6, 12, 12);
    ctx.strokeRect(sw / 2 - 6, sh / 2 - 6, 12, 12);

    // Handle ciano/roxo (rotacionar topo)
    ctx.strokeStyle = '#a855f7';
    ctx.beginPath(); ctx.moveTo(0, -sh / 2 - 2); ctx.lineTo(0, -sh / 2 - 22); ctx.stroke();
    ctx.fillStyle = '#a855f7';
    ctx.beginPath(); ctx.arc(0, -sh / 2 - 24, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0b0e16';
    ctx.stroke();
    ctx.restore();
  }
};

engine.onRender(() => {
  if (!fpsOverlayCtx || fpsOverlayCanvas.width <= 0) return;
  if (currentMode === '3d' && !engine.playing) {
    fpsOverlayCanvas.style.display = 'block';
    renderEditor3DGizmo(fpsOverlayCtx, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
  } else if (currentMode === '2d' && !engine.playing) {
    fpsOverlayCanvas.style.display = 'block';
    renderEditor2DGizmo(fpsOverlayCtx, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
  } else if (activeGame?.renderOverlay2D && fpsOverlayCanvas.style.display !== 'none') {
    activeGame.renderOverlay2D(fpsOverlayCtx, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
  } else {
    fpsOverlayCtx.clearRect(0, 0, fpsOverlayCanvas.width, fpsOverlayCanvas.height);
  }
});

const buildDrawLab = () => {
  const wrap = document.createElement('div');
  wrap.className = 'draw-lab';
  const ctrl = document.createElement('div');
  ctrl.className = 'draw-controls';
  const canvas = document.createElement('canvas');
  canvas.id = 'draw-lab-canvas';
  canvas.width = 760; canvas.height = 420;
  const ctx = canvas.getContext('2d');
  API.Draw.setContext(ctx);
  const presets = [
    { label: 'Primitivas & Curvas', fn: () => {
      API.Draw.clear('#070a12', canvas.width, canvas.height);
      API.Draw.grid(0, 0, canvas.width, canvas.height, 26, 16, 'rgba(79,140,255,0.1)', 1);
      API.Draw.star5(110, 210, 62, '#f1c40f', '#fff');
      API.Draw.rose(275, 210, 74, 5, '#f472b6');
      API.Draw.lissajous(445, 210, 3, 4, Math.PI / 2, 180, '#2ecc71');
      API.Draw.spiral(595, 210, 2, 68, 5, '#38bdf8', 2);
      API.Draw.heart(690, 205, 48, '#ef4444', '#fecaca');
      API.Draw.text('Draw.* Primitivas & Curvas (130 funções)', 22, 34, '#e6e9f0', 'bold 14px Inter, sans-serif');
    }},
    { label: 'Fractais (20)', fn: () => {
      API.Draw.clear('#070a12', canvas.width, canvas.height);
      API.Draw.fractal.sierpinski(130, 230, 175, 4, '#4f8cff');
      API.Draw.fractal.tree(340, 365, 82, 7, 0.44, '#2ecc71');
      API.Draw.fractal.dragon(510, 215, 130, 9, '#7c5cff');
      API.Draw.fractal.carpet(595, 105, 135, 3, '#38bdf8');
      API.Draw.text('Draw.fractal.* (20 geradores)', 22, 34, '#e6e9f0', 'bold 14px Inter, sans-serif');
    }},
    { label: 'Gráficos (10)', fn: () => {
      API.Draw.clear('#070a12', canvas.width, canvas.height);
      API.Draw.chart.bar([18, 42, 28, 60, 48, 72], { x: 40, y: 95, w: 260, h: 240, color: '#4f8cff' });
      API.Draw.chart.line([15, 38, 30, 56, 44, 80], { x: 340, y: 95, w: 220, h: 240, color: '#2ecc71' });
      API.Draw.chart.donut([40, 30, 20, 10], { cx: 650, cy: 180, r: 72 });
      API.Draw.chart.gauge(0.76, { cx: 650, cy: 335, r: 58, color: '#7c5cff' });
      API.Draw.text('Draw.chart.* (10 visualizações)', 22, 34, '#e6e9f0', 'bold 14px Inter, sans-serif');
    }},
    { label: 'Padrões & Natureza', fn: () => {
      API.Draw.clear('#070a12', canvas.width, canvas.height);
      API.Draw.pattern.checks(28, 80, 165, 260, 20, ['#11141c', '#2a3042']);
      API.Draw.pattern.waves(210, 80, 185, 260, 10, 4, ['#0f172a', '#38bdf8']);
      API.Draw.pattern.hex(412, 80, 175, 260, 18, ['#11141c', '#7c5cff']);
      API.Draw.mountain(665, 340, 210, 160, 3, '#334155');
      API.Draw.pineTree(635, 340, 95, '#22c55e');
      API.Draw.cloud(665, 118, 38, '#cbd5e1');
      API.Draw.text('Draw.pattern.* + Formas Complexas', 22, 34, '#e6e9f0', 'bold 14px Inter, sans-serif');
    }},
    { label: 'Gradientes & Neon', fn: () => {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#090d1f'); grad.addColorStop(0.5, '#1e1b4b'); grad.addColorStop(1, '#082f49');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.save(); ctx.shadowBlur = 24; ctx.shadowColor = '#38bdf8';
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
      ctx.strokeRect(110, 110, 160, 160);
      ctx.shadowColor = '#a855f7'; ctx.strokeStyle = '#c084fc';
      ctx.beginPath(); ctx.arc(410, 190, 82, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowColor = '#22c55e'; ctx.strokeStyle = '#4ade80';
      ctx.beginPath(); ctx.moveTo(570, 270); ctx.lineTo(650, 100); ctx.lineTo(720, 270); ctx.closePath(); ctx.stroke();
      ctx.restore();
      API.Draw.text('Neon Glow & Gradientes (LLF Draw Lab)', 22, 34, '#e0f2fe', 'bold 14px sans-serif');
    }},
    { label: 'Isométrico & Paleta', fn: () => {
      API.Draw.clear('#070a12', canvas.width, canvas.height);
      for (let gx = 0; gx < 7; gx++) for (let gy = 0; gy < 7; gy++) {
        const ix = 340 + (gx - gy) * 34, iy = 95 + (gx + gy) * 18;
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#1e293b' : '#312e81';
        ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(ix + 32, iy + 16); ctx.lineTo(ix, iy + 32); ctx.lineTo(ix - 32, iy + 16); ctx.closePath();
        ctx.fill(); ctx.strokeStyle = '#6366f1'; ctx.lineWidth = 1; ctx.stroke();
      }
      const pal = ['#38bdf8', '#6366f1', '#a855f7', '#ec4899', '#ef4444', '#facc15', '#22c55e', '#14b8a6'];
      pal.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(28 + i * 86, 360, 74, 34); });
      API.Draw.text('Grade Isométrica + Paleta Harmônica', 22, 34, '#e6e9f0', 'bold 14px sans-serif');
    }}
  ];
  presets.forEach((p) => {
    const b = document.createElement('button');
    b.innerHTML = `${icon('palette', 12)}<span>${p.label}</span>`;
    b.addEventListener('click', () => { API.Draw.setContext(ctx); p.fn(); });
    ctrl.appendChild(b);
  });
  setTimeout(() => presets[0].fn(), 60);
  wrap.append(ctrl, canvas);
  return wrap;
};

// Instancia componentes
const statusBar = createStatusBar();
const hierarchy = createHierarchy((node, additive) => { selectNode(node, additive); rightTabs?.activate('inspector'); }, () => addElement(currentMode === '2d' ? 'platform' : 'box'), selectedIds);
const inspector = createInspector(
  () => hierarchy.refresh(),
  (node) => { docTabs.activate('code'); codeEditor.openSourceFile(currentMode === '2d' ? 'engine/games/test2d/scene.js' : 'engine/games/test3d/scene.js'); notify(`Código aberto: ${node?.name || 'cena'}.`, 'info'); },
  (list) => duplicateNodes(list),
  (list) => deleteNodes(list),
  {
    onEditSprite: (node) => { docTabs.activate('sprites'); notify(`Editando o sprite de "${node.name}": desenhe e clique “Aplicar no Node”.`, 'info'); },
    onApplyEditorSprite: (node) => { applySpriteToNode(spriteEditor?.getSpriteData?.(), node); },
    onRemoveSprite: (node) => {
      if (node.userData) { delete node.userData.spriteDataUrl; delete node.userData.spriteFrames; delete node.userData.collisionMask; delete node.userData.spriteFps; }
      if (getScene()) activeEditorBackup = captureSceneSnapshot(getScene());
      renderImmediate();
      inspector.inspect([node]);
      notify(`Sprite removido de "${node.name}".`, 'info');
    }
  }
);
const assetBrowser = createAssetBrowser(API.Assets, (asset) => {
  if (asset.geometry) addElement(currentMode === '2d' ? 'platform' : asset.geometry);
  else if (asset.type === 'audio') { API.Audio.playSFX(asset.name.toLowerCase().includes('jump') ? 'jump' : asset.name.toLowerCase().includes('hit') ? 'hit' : 'coin'); notify(`Áudio: ${asset.name}`); }
  else notify(`Asset: ${asset.name}`);
});

let activeCustomSpec = null;
const customStage = document.createElement('div');
customStage.id = 'custom-game-stage';
customStage.style.cssText = 'position:absolute;inset:0;display:none;z-index:15;background:#070a14;overflow:auto;align-items:center;justify-content:center;padding:12px;';
vpWrap.appendChild(customStage);

const hideCustomStage = () => {
  if (customStage) {
    customStage.style.display = 'none';
    customStage.innerHTML = '';
  }
};

const launchCustomGame = (spec, saveToProjects = true) => {
  activeGame?.cleanup?.();
  activeGame?.destroy?.();
  hideCustomStage();
  selectedIds.clear();
  activeCustomSpec = spec;
  currentProjectName = spec.title || 'Jogo IA';
  currentMode = spec.mode || 'custom';
  engine.mode = currentMode === 'nodes' ? '2d' : currentMode;
  // Badge do viewport sempre sincronizado (antes ficava o nome do jogo anterior na tela!)
  { const mEl = document.getElementById('st-mode'); if (mEl) mEl.textContent = String(currentMode).toUpperCase(); const pEl = document.getElementById('st-proj'); if (pEl) pEl.textContent = currentProjectName; }

  if (spec.kind === 'nodes' || (spec.visualGraph && !spec.customCode && !spec.customHTML)) {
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
        name: currentProjectName, mode: 'nodes',
        data: { title: currentProjectName, mode: 'nodes', visualGraph: { variables: { ...visualEditor.graph.variables }, nodes: JSON.parse(JSON.stringify(visualEditor.graph.nodes)), edges: JSON.parse(JSON.stringify(visualEditor.graph.edges)) } }
      });
      savedNodeProjectId = savedProj?.id || null;
    }
    loadNodeJumperGame(visualEditor.graph, false, savedNodeProjectId || undefined);
    return;
  }

  // Esconde canvas 3D/2D antigos completamente (ZERO bleed da demo!)
  renderer3d.clear(); renderer2d.clear();
  canvas3d.style.display = 'none';
  canvas2d.style.display = 'none';
  if (viewCube?.el) viewCube.el.style.display = 'none';
  vpHUD.classList.add('visible');
  vpHint.textContent = `JOGO IA: ${currentProjectName} — 100% isolado (clique "Exportar ZIP" para baixar pronto!)`;
  toolbar?.setProjectBadge(currentProjectName, 'custom');
  customStage.style.display = 'flex';
  customStage.innerHTML = '';

  if (spec.kind === 'html' || spec.customHTML) {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-pointer-lock');
    iframe.style.cssText = 'width:100%;height:100%;border:none;border-radius:10px;background:#070a14;';
    iframe.srcdoc = spec.customHTML;
    customStage.appendChild(iframe);
    activeGame = { scene: getScene(), isCustom: true, cleanup: hideCustomStage, destroy: hideCustomStage };
  } else {
    const inner = document.createElement('div');
    inner.style.cssText = 'position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;';
    const cv = document.createElement('canvas');
    cv.width = 960; cv.height = 540;
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;border-radius:10px;background:#050814;';
    const uiRoot = document.createElement('div');
    uiRoot.style.cssText = 'position:relative;z-index:2;width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:12px;';
    inner.append(cv, uiRoot);
    customStage.appendChild(inner);

    const ctx2d = cv.getContext('2d');
    const gameCtx = {
      canvas: cv, ctx2d, uiRoot, width: cv.width, height: cv.height,
      API, synth: window.LLFAudioSynth,
      setHUD: (v) => {
        if (typeof v === 'string') { vpHUD.classList.add('visible'); vpHUD.innerHTML = `<span><b>${v}</b></span>`; }
        else updateHUD({ time: 0, ...v });
      },
      log: (m) => notify(`[Jogo] ${m}`, 'info')
    };
    let inst = null;
    try {
      const fn = new Function(
        'ctx', 'canvas', 'ctx2d', 'uiRoot', 'API', 'synth',
        `${spec.customCode}\nif (typeof createGame === 'function') return createGame(ctx);\nif (typeof startGame === 'function') return startGame(ctx);\nreturn null;`
      );
      inst = fn(gameCtx, cv, ctx2d, uiRoot, API, window.LLFAudioSynth);
    } catch (err) {
      uiRoot.innerHTML = `<div style="background:#450a0a;border:1px solid #ef4444;color:#fecaca;padding:18px;border-radius:10px;max-width:600px;font-family:monospace;white-space:pre-wrap">Erro ao executar jogo da IA:\n${err.message}</div>`;
      notify(`Erro no código do jogo: ${err.message}`, 'error');
    }
    let alive = true;
    let last = performance.now();
    const loop = (now) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (inst?.update) inst.update(dt, gameCtx);
      if (inst?.render) inst.render(ctx2d, cv.width, cv.height);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    activeGame = {
      scene: getScene(), isCustom: true,
      cleanup: () => { alive = false; inst?.destroy?.(); hideCustomStage(); },
      destroy: () => { alive = false; inst?.destroy?.(); hideCustomStage(); },
      restart: () => launchCustomGame(spec, false)
    };
  }

  engine.playing = true;
  if (saveToProjects) {
    projectsPanel.upsertProject({
      name: currentProjectName,
      mode: 'custom',
      data: {
        title: currentProjectName, mode: 'custom', kind: spec.kind,
        customCode: spec.customCode || '', customHTML: spec.customHTML || '',
        visualGraph: spec.visualGraph || null, uiHTML: vpUIOverlay.innerHTML || ''
      }
    });
  }
  docTabs.activate('scene');
  notify(`Novo jogo "${currentProjectName}" criado do zero e salvo em Projetos!`, 'success');
};

const projectsPanel = createProjectsPanel({
  onNotify: notify,
  onRenameProject: (p) => {
    // Renomear na lista mantém o nome do projeto em sincronia (senão o Salvar revertia o nome!)
    if (projectsPanel.getActiveProjectId?.() === p.id) {
      currentProjectName = p.name;
      const el = document.getElementById('st-proj'); if (el) el.textContent = p.name;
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
    uiHTML: vpUIOverlay.innerHTML || '',
    customCode: activeCustomSpec?.customCode || '',
    customHTML: activeCustomSpec?.customHTML || '',
    visualGraph: visualEditor?.graph ? { variables: visualEditor.graph.variables, nodes: visualEditor.graph.nodes, edges: visualEditor.graph.edges } : null
  }),
  onOpenProject: (p, opts = {}) => {
    // Salva o grafo do projeto anterior só se ele ainda EXISTE (projeto apagado não pode "ressuscitar" a chave!)
    if (!opts.skipGraphSave) {
      const prevKey = visualEditor?.getProjectKey?.();
      if (!prevKey || projectsPanel.getProjects().some((x) => x.id === prevKey)) visualEditor?.save?.();
    }
    // Cloud: cada projeto local tem seu próprio id/edit_token na nuvem (nunca sobrescreve outro jogo!)
    try {
      const mapped = (JSON.parse(localStorage.getItem('llf_cloud_map_v1') || '{}') || {})[p.id];
      cloudGameId = mapped?.id || null;
      cloudEditToken = mapped?.edit_token || '';
    } catch { /* ignore */ }
    uiBuilder.clear();
    hideCustomStage();
    fpsOverlayCanvas.style.display = 'none';
    visualEditor?.setProjectKey?.(p.id);
    const hasSavedGraph = visualEditor?.loadProjectGraph?.(p.id);
    const savedSnap = p.data?.sceneSnapshot || null;
    const isFpsProject = p.id === FPS_PROJECT_ID || p.id === 'proj_llf_fps' || String(p.id || '').startsWith('proj_llf_fps_saved') || /LLF Arena FPS/i.test(p.name || '');

    if (isFpsProject) {
      activeCustomSpec = null;
      currentProjectName = p.name;
      const hasFps = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === 'fps.moveAndLook');
      loadFpsArenaGame(visualEditor.graph, !hasFps, null, p.id);
      if (savedSnap) {
        restoreSceneSnapshot(getScene(), savedSnap);
        activeEditorBackup = captureSceneSnapshot(getScene());
        engine.playing = false;
        toolbar?.setProjectBadge?.(p.name, '3d');
      }
      if (Array.isArray(p.data?.uiWidgets) && p.data.uiWidgets.length) uiBuilder.setWidgets(p.data.uiWidgets);
      projectsPanel.setActive(p.id);
    } else if (p.id === 'proj_blackjack') {
      activeCustomSpec = null;
      currentProjectName = p.name;
      const hasCards = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === 'card.newDeck');
      loadBlackjackGame(visualEditor.graph, !hasCards, p.id);
      if (savedSnap) { restoreSceneSnapshot(getScene(), savedSnap); activeEditorBackup = captureSceneSnapshot(getScene()); }
      projectsPanel.setActive('proj_blackjack');
    } else if (p.id === 'proj_noderunner3d') {
      activeCustomSpec = null;
      currentProjectName = p.name;
      const has3D = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === 'physics.inputMove3D');
      loadNodeRunner3DGame(visualEditor.graph, !has3D, null, p.id);
      if (savedSnap) { restoreSceneSnapshot(getScene(), savedSnap); activeEditorBackup = captureSceneSnapshot(getScene()); }
      projectsPanel.setActive('proj_noderunner3d');
    } else if (p.id === 'proj_blank2d') {
      loadBlankProject('2d', p.name, hasSavedGraph);
      if (savedSnap) { restoreSceneSnapshot(getScene(), savedSnap); activeEditorBackup = captureSceneSnapshot(getScene()); }
      projectsPanel.setActive('proj_blank2d');
    } else if (p.id === 'proj_blank3d') {
      loadBlankProject('3d', p.name, hasSavedGraph);
      if (savedSnap) { restoreSceneSnapshot(getScene(), savedSnap); activeEditorBackup = captureSceneSnapshot(getScene()); }
      projectsPanel.setActive('proj_blank3d');
    } else if (p.id === 'proj_nodejumper') {
      activeCustomSpec = null;
      currentProjectName = p.name;
      const hasNJ = hasSavedGraph && visualEditor.graph.nodes.some((n) => n.type === 'physics.inputMove2D');
      loadNodeJumperGame(visualEditor.graph, !hasNJ, p.id);
      if (savedSnap) { restoreSceneSnapshot(getScene(), savedSnap); activeEditorBackup = captureSceneSnapshot(getScene()); }
      projectsPanel.setActive('proj_nodejumper');
    } else if (p.data?.customHTML) {
      launchCustomGame({ kind: 'html', title: p.name, mode: 'custom', customHTML: p.data.customHTML }, false);
    } else if (p.data?.customCode) {
      launchCustomGame({ kind: 'code', title: p.name, mode: 'custom', customCode: p.data.customCode, visualGraph: p.data.visualGraph || null }, false);
    } else if (p.mode === 'nodes' || (p.data?.visualGraph && !savedSnap)) {
      activeCustomSpec = null;
      launchCustomGame({ kind: 'nodes', title: p.name, mode: 'nodes', visualGraph: p.data?.visualGraph || null }, false);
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
        visualEditor.graph.variables = { ...(p.data.visualGraph.variables || {}) };
        visualEditor.graph.nodes = JSON.parse(JSON.stringify(p.data.visualGraph.nodes));
        visualEditor.graph.edges = JSON.parse(JSON.stringify(p.data.visualGraph.edges || []));
        visualEditor.render();
      }
      toolbar?.setProjectBadge?.(p.name, p.mode || currentMode);
      projectsPanel.setActive(p.id);
    }
  }
});

const layersPanel = createLayersPanel({
  onChange: () => hierarchy.refresh(),
  onNotify: notify,
  onAssignSelected: (layerId) => {
    const list = getSelectedNodes();
    if (!list.length) return 0;
    pushUndo('mudar layer');
    list.forEach((n) => { n.layer = layerId; });
    return list.length;
  }
});

const mapsPanel = createMapsPanel({
  onNotify: notify,
  onCreateMap: createCustomMap,
  onCaptureMap: () => engine.snapshot(),
  onOpenMap: (m) => {
    if (m.id === 'fps_arena' || m.id === 'void3d') loadFpsArenaGame(visualEditor.graph, false);
    else createCustomMap(m);
  }
});

const uiBuilder = createUIBuilder(vpUIOverlay, {
  onNotify: notify,
  onSelectWidget: () => rightTabs?.activate('uiprops'),
  onExportHTML: (html) => { codeEditor.setCode(html, 'HTML gerado pelo UI Builder'); docTabs.activate('code'); },
  onAction: (act) => {
    if (act === 'fps_reload') { activeGame?.fireAction?.('KeyR'); return; }
    if (act === 'bj_hit') { activeGame?.fireAction?.('KeyH'); return; }
    if (act === 'bj_stand') { activeGame?.fireAction?.('KeyS'); return; }
    if (act === 'bj_reset') { activeGame?.fireAction?.('KeyR'); return; }
    if (act === 'play' || act === 'play3d' || act === 'play2d') playCurrentProject();
    if (act === 'edit') enterEditMode();
    if (act === 'score10') { API.Game.addScore(10); notify('+10 pontos!', 'success'); }
    if (act === 'restart') { activeGame?.restart?.(); engine.playing = true; }
  }
});

const loadNodeJumperGame = (graph, forceReset = false, projectKey = 'proj_nodejumper') => {
  activeCustomSpec = null; // cena builtin: export/ZIP não pode reutilizar o customCode de um jogo IA anterior!
  const activeGraph = graph || visualEditor?.graph;
  // Sempre garante que os nodes de física/movimento existem (evita grafo antigo salvo no localStorage travar o jogo!)
  const hasNJPhysics = Array.isArray(activeGraph?.nodes) && activeGraph.nodes.some((n) => n.type === 'physics.inputMove2D');
  const shouldForce = forceReset || !hasNJPhysics;
  visualEditor?.setProjectKey?.(projectKey || 'proj_nodejumper');
  if (!shouldForce) visualEditor?.save?.();
  activeGame?.cleanup?.();
  activeGame?.destroy?.();
  selectedIds.clear();
  hideCustomStage();
  switchViewportCanvas('2d', 'Node Jumper 2D (100% Nodes)');
  const nj = startNodeJumperGame(
    engine, API, activeGraph,
    (h) => updateHUD(h),
    (msg, lvl) => notify(msg, lvl),
    () => visualEditor?.refreshVars?.(),
    shouldForce
  );
  if (activeGraph?.variables) activeGraph.variables.estado = 'jogando';
  nj.scene.onRender2DFn = (ctx, w, h) => nj.render2D(ctx, { width: w, height: h });
  engine.scenes.add('node_jumper', nj.scene);
  engine.scenes.setActive('node_jumper');
  activeGame = {
    scene: nj.scene,
    isNodeDriven: true,
    update: (dt) => nj.update(dt),
    cleanup: () => nj.destroy(),
    destroy: () => nj.destroy(),
    restart: () => loadNodeJumperGame(graph, false, projectKey)
  };
  syncSceneToPanels(nj.scene);
  const pl = nj.scene.find('NodePlayer');
  if (pl) selectNode(pl);
  engine.playing = true;
  vpHUD.classList.add('visible');
  vpHint.textContent = 'NODE JUMPER 2D (100% NODES): A/D ou Setas = Mover • Espaço = Pular • E = Synth Custom';
  docTabs.activate('scene');
  spriteEditor?.setPreset?.('platformer');
  uiBuilder?.loadProjectUI?.(projectKey || 'proj_nodejumper', [
    { id: 'nj_hud', tag: 'badge', text: 'NODE JUMPER 2D — MOEDAS: 0', x: 24, y: 18, w: 260, h: 34, bg: '#0f172a', color: '#facc15', radius: 12, action: 'none' },
    { id: 'nj_hp', tag: 'progress', text: 'VIDA', x: 24, y: 58, w: 200, h: 22, bg: '#0f172a', color: '#22c55e', radius: 8, value: 100, action: 'none' }
  ]);
  vpUIOverlay.innerHTML = '';
  visualEditor?.render?.();
  codeEditor?.refreshFromGraph?.();
  notify('Node Jumper 2D (100% Visual Script Nodes) em execução!', 'success');
};

const audioStudio = createAudioStudio((msg) => notify(msg, 'success'));
const applySpriteToNode = (spriteData, targetNode = null) => {
  if (!spriteData) { notify('Nada para aplicar: abra a aba Sprites & Tiles primeiro.', 'warn'); return; }
  if (activeGame?.setWeaponSprites && !targetNode) {
    activeGame.setWeaponSprites(spriteData.frames?.[0] || spriteData.dataUrl, spriteData.frames?.[1] || spriteData.dataUrl);
    notify('Sprite da arma FPS (F1/F2) atualizado ao vivo!', 'success');
    return;
  }
  const n = targetNode || getPrimarySelected();
  if (!n) { notify('Selecione um objeto na cena para aplicar o sprite!', 'warn'); return; }
  n.userData = { ...(n.userData || {}), spriteDataUrl: spriteData.dataUrl, spriteFrames: spriteData.frames, spriteFps: spriteData.fps || 6, collisionMask: spriteData.mask };
  if (n.collider) {
    n.collider.shape = spriteData.mask.shape;
    n.collider.shape2d = spriteData.mask.shape;
    n.collider.radius = spriteData.mask.r;
  }
  inspector.inspect(getSelectedNodes());
  // Aparece na tela na hora (e fica preservado no Play/Editar via snapshot)
  if (getScene()) activeEditorBackup = captureSceneSnapshot(getScene());
  renderImmediate();
  notify(`Sprite aplicado em "${n.name}"! Veja na aba Cena.`, 'success');
};

const spriteEditor = createSpriteEditor((spriteData) => applySpriteToNode(spriteData), notify);

const viewCube = createViewCube((pitch, yaw, label) => {
  const cam = getScene()?.activeCamera;
  if (cam && typeof cam.orbit === 'function') {
    const tgt = getPrimarySelected()?.position || { x: 0, y: 1, z: 0 };
    cam.orbit({ x: tgt.x, y: tgt.y, z: tgt.z }, 14, pitch, yaw);
    notify(`Perspectiva 3D: ${label}`, 'info');
  }
});
vpWrap.appendChild(viewCube.el);

const visualEditor = createVisualEditor(
  (graph) => { graph.executor.execute(graph, 'event.onStart', makeScriptCtx()); visualEditor?.save?.(); notify('Visual Script salvo e executado!', 'success'); },
  (code) => { codeEditor.setCode(code, 'Convertido do Visual Script'); docTabs.activate('code'); notify('Visual Script convertido para JS!', 'success'); },
  (graph, forceReset = false) => playCurrentProject(forceReset),
  () => { saveProjectEverywhere(); }
);

const codeEditor = createCodeEditor(
  async (code) => {
    const res = await API.Sandbox.run(code);
    if (res.ok) { res.output?.forEach((l) => engine.logger.info(`[Sandbox] ${l}`)); notify(`Sandbox OK${res.result !== null ? `: ${res.result}` : ''}`, 'success'); }
    else notify(`Erro Sandbox: ${res.error}`, 'error');
  },
  (code) => {
    try { const out = new Function('engine', 'scene', 'node', 'API', code)(engine, getScene(), getPrimarySelected(), API); syncSelectionUI(); notify(`Script aplicado!${out !== undefined ? ` → ${out}` : ''}`, 'success'); }
    catch (err) { notify(`Erro: ${err.message}`, 'error'); }
  },
  notify,
  {
    getGraphCode: () => {
      const g = visualEditor?.graph;
      if (!g) return '// Grafo indisponível';
      return (typeof g.compile === 'function' ? g.compile() : g.toCode()) || '// Adicione nodes no Visual Script!';
    },
    getCustomCode: () => activeCustomSpec?.customCode || '',
    syncCodeToNodes: (code) => {
      const g = visualEditor?.graph;
      if (!g) return null;
      const res = g.syncFromCode(code);
      visualEditor.render();
      visualEditor.save();
      saveProjectEverywhere();
      docTabs.activate('visual');
      return res;
    },
    applyCustomCode: (code) => {
      launchCustomGame({
        kind: 'code',
        title: currentProjectName || 'Jogo Customizado',
        mode: 'custom',
        customCode: code
      }, true);
    }
  }
);

const aiPanel = createAIPanel(
  API.AIConnector,
  () => hierarchy.refresh(),
  notify,
  (spec) => launchCustomGame(spec, true)
);

// === ARQUITETURA PRO: 3 ZONAS EM ABAS LIMPAS ===
// 1. DOCK ESQUERDO: Hierarquia | Layers | Mapas
const leftTabs = createTabView([
  { id: 'hierarchy', icon: icon('tree', 12), label: 'Hierarquia', content: hierarchy.el },
  { id: 'layers', icon: icon('layers', 12), label: 'Layers', content: layersPanel.el },
  { id: 'maps', icon: icon('map', 12), label: 'Mapas', content: mapsPanel.el }
], 'side-tabs');

// 2. ÁREA CENTRAL (TELA CHEIA!): Cena | UI Builder | Visual Script | Sprites & Tiles | Áudio & Synth | Código | Projetos | IA | Draw Lab
const docTabs = createTabView([
  { id: 'scene', icon: icon('box', 13), label: 'Cena', content: vpWrap, onActivate: () => setTimeout(resizeViewports, 20) },
  { id: 'ui', icon: icon('layout', 13), label: 'UI Builder', content: uiBuilder.el, onActivate: () => rightTabs?.activate('uiprops') },
  { id: 'visual', icon: icon('puzzle', 13), label: 'Visual Script', content: visualEditor.el, onActivate: () => setTimeout(() => visualEditor.fitView?.(), 40) },
  { id: 'sprites', icon: icon('image', 13), label: 'Sprites & Tiles', content: spriteEditor.el },
  { id: 'audio', icon: icon('music', 13), label: 'Áudio & Synth', content: audioStudio.el },
  { id: 'code', icon: icon('code', 13), label: 'Código', content: codeEditor.el },
  { id: 'projects', icon: icon('folder', 13), label: 'Projetos', content: projectsPanel.el },
  { id: 'ai', icon: icon('bot', 13), label: 'IA', content: aiPanel.el },
  { id: 'draw', icon: icon('palette', 13), label: 'Draw Lab', content: buildDrawLab() }
]);

// 3. DOCK DIREITO: Inspector | UI Props
const rightTabs = createTabView([
  { id: 'inspector', icon: icon('sliders', 12), label: 'Inspector', content: inspector.el },
  { id: 'uiprops', icon: icon('layout', 12), label: 'UI Props', content: uiBuilder.propsEl }
], 'side-tabs');

// Dock inferior limpo: Assets | Console / Timeline
const consoleComp = createConsole(engine.logger);
const timelineComp = createTimeline();
const bottomRightPanel = createPanel('Console / Timeline', 'panel-bottom-right');
const brTabBar = document.createElement('div'); brTabBar.style.cssText = 'display:flex;gap:4px;';
const btnTabCon = document.createElement('button'); btnTabCon.innerHTML = `${icon('terminal', 11)}<span>Console</span>`; btnTabCon.className = 'btn-active'; btnTabCon.style.padding = '2px 7px';
const btnTabTime = document.createElement('button'); btnTabTime.innerHTML = `${icon('clock', 11)}<span>Timeline</span>`; btnTabTime.style.padding = '2px 7px';
brTabBar.append(btnTabCon, btnTabTime);
bottomRightPanel.actions.appendChild(brTabBar);
bottomRightPanel.body.appendChild(consoleComp.el);

btnTabCon.addEventListener('click', () => { btnTabCon.classList.add('btn-active'); btnTabTime.classList.remove('btn-active'); bottomRightPanel.body.innerHTML = ''; bottomRightPanel.body.appendChild(consoleComp.el); });
btnTabTime.addEventListener('click', () => { btnTabTime.classList.add('btn-active'); btnTabCon.classList.remove('btn-active'); bottomRightPanel.body.innerHTML = ''; bottomRightPanel.body.appendChild(timelineComp.el); });

const showShortcuts = () => cmdPalette.open();

const loadFpsArenaGame = (graph, forceReset = false, existingScene = null, projectKey = FPS_PROJECT_ID) => {
  activeCustomSpec = null; // cena builtin: export/ZIP não pode reutilizar o customCode de um jogo IA anterior!
  const activeGraph = graph || visualEditor?.graph;
  const hasFps = Array.isArray(activeGraph?.nodes) && activeGraph.nodes.some((n) => n.type === 'fps.moveAndLook');
  const shouldForce = forceReset || !hasFps;
  visualEditor?.setProjectKey?.(projectKey || FPS_PROJECT_ID);
  if (!shouldForce) visualEditor?.save?.();
  activeGame?.cleanup?.();
  activeGame?.destroy?.();
  selectedIds.clear();
  hideCustomStage();
  currentProjectName = 'LLF Arena FPS (3D+2D)';
  switchViewportCanvas('3d', currentProjectName);
  fpsOverlayCanvas.style.display = 'block';

  const syncUIWidgets = (vars) => {
    const elHp = vpHUD.querySelector('#hud-hp');
    const elSc = vpHUD.querySelector('#hud-score');
    if (elHp) elHp.textContent = `HP ${vars.vida ?? 100}`;
    if (elSc) elSc.textContent = `★ ${vars.pontos ?? 0}  •  🔫 ${vars.municao ?? 12}/${vars.municaoMax ?? 12}  •  Onda ${vars.onda ?? 1}`;
  };

  const fps = startFpsArenaGame(
    engine, API, activeGraph,
    {
      onHUD: (h) => updateHUD(h),
      onLog: (msg, lvl) => notify(msg, lvl),
      onVars: () => visualEditor?.refreshVars?.(),
      onSyncUI: syncUIWidgets
    },
    shouldForce,
    existingScene
  );

  engine.scenes.add('fps_arena', fps.scene);
  engine.scenes.setActive('fps_arena');
  activeGame = {
    scene: fps.scene,
    kind: 'fps',
    isNodeDriven: true,
    fireAction: (code) => fps.fireAction?.(code),
    setWeaponSprites: (idleUrl, fireUrl) => fps.setWeaponSprites?.(idleUrl, fireUrl),
    renderOverlay2D: (ctx, w, h) => fps.renderOverlay2D?.(ctx, w, h),
    update: (dt) => fps.update(dt),
    cleanup: () => { fps.destroy(); fpsOverlayCanvas.style.display = 'none'; },
    destroy: () => { fps.destroy(); fpsOverlayCanvas.style.display = 'none'; },
    restart: () => loadFpsArenaGame(activeGraph, false, null, projectKey)
  };
  syncSceneToPanels(fps.scene);
  const pl = fps.scene.find('JogadorFPS');
  if (pl) selectNode(pl);
  engine.playing = true;
  vpHUD.classList.add('visible');
  vpHint.textContent = 'LLF ARENA FPS (3D+2D): WASD Mover • Arrastar/Setas Olhar • Clique/Espaço Atirar • R Recarregar • Editar = Cena 3D';
  toolbar?.setProjectBadge?.(currentProjectName, '3d');
  spriteEditor?.setPreset?.('fps');
  uiBuilder?.loadProjectUI?.(projectKey || FPS_PROJECT_ID, getDefaultFpsUIWidgets());
  vpUIOverlay.innerHTML = '';
  docTabs.activate('scene');
  visualEditor?.save?.();
  visualEditor?.render?.();
  codeEditor?.refreshFromGraph?.();
  notify('LLF Arena FPS (3D+2D) pronto — jogue ou clique "Editar"!', 'success');
};

const loadNodeRunner3DGame = (graph, forceReset = false, existingScene = null, projectKey = null) => {
  activeCustomSpec = null;
  fpsOverlayCanvas.style.display = 'none';
  const activeGraph = graph || visualEditor?.graph;
  const resolvedKey = projectKey || (projectsPanel?.getActiveProject?.()?.id === 'proj_blank3d' ? 'proj_blank3d' : 'proj_noderunner3d');
  visualEditor?.setProjectKey?.(resolvedKey);
  if (!forceReset) visualEditor?.save?.();
  activeGame?.cleanup?.();
  activeGame?.destroy?.();
  selectedIds.clear();
  hideCustomStage();
  switchViewportCanvas('3d', currentProjectName || 'Node Runner 3D (Nodes)');
  const nr = startNodeRunner3DGame(
    engine, API, activeGraph,
    (h) => updateHUD(h),
    (msg, lvl) => notify(msg, lvl),
    () => visualEditor?.refreshVars?.(),
    forceReset,
    existingScene
  );
  engine.scenes.add('node_runner_3d', nr.scene);
  engine.scenes.setActive('node_runner_3d');
  activeGame = {
    scene: nr.scene,
    kind: 'nodes3d',
    isNodeDriven: true,
    update: (dt) => nr.update(dt),
    cleanup: () => nr.destroy(),
    destroy: () => nr.destroy(),
    restart: () => loadNodeRunner3DGame(activeGraph, false, null, projectKey)
  };
  syncSceneToPanels(nr.scene);
  const pl = nr.scene.findByTag?.('player')?.[0] || nr.scene.find('Player3D');
  if (pl) selectNode(pl);
  engine.playing = true;
  vpHUD.classList.add('visible');
  vpHint.textContent = 'NODE RUNNER 3D (100% NODES): WASD/Setas = Mover • Espaço = Pular • Stop = Editar Nodes';
  docTabs.activate('scene');
  spriteEditor?.setPreset?.('blank');
  uiBuilder?.loadProjectUI?.(resolvedKey, [
    { id: 'nr3d_hud', tag: 'badge', text: 'NODE RUNNER 3D — ORBES: 0', x: 24, y: 18, w: 260, h: 34, bg: '#0f172a', color: '#38bdf8', radius: 12, action: 'none' },
    { id: 'nr3d_hint', tag: 'p', text: 'WASD / Setas = Mover • Espaço = Pular', x: 24, y: 420, w: 300, h: 26, bg: 'transparent', color: '#94a3b8', radius: 4, action: 'none' }
  ]);
  vpUIOverlay.innerHTML = '';
  visualEditor?.render?.();
  codeEditor?.refreshFromGraph?.();
  notify('Node Runner 3D (100% Visual Script Nodes) em execução!', 'success');
};

const loadBlackjackGame = (graph, forceReset = false, projectKey = 'proj_blackjack') => {
  activeCustomSpec = null;
  const activeGraph = graph || visualEditor?.graph;
  const hasCards = Array.isArray(activeGraph?.nodes) && activeGraph.nodes.some((n) => n.type === 'card.newDeck');
  const shouldForce = forceReset || !hasCards;
  visualEditor?.setProjectKey?.(projectKey || 'proj_blackjack');
  if (!shouldForce) visualEditor?.save?.();
  activeGame?.cleanup?.();
  activeGame?.destroy?.();
  selectedIds.clear();
  hideCustomStage();
  currentProjectName = 'Blackjack LLF (100% Nodes)';
  switchViewportCanvas('2d', currentProjectName);
  const bj = startBlackjackGame(
    engine, API, activeGraph,
    (h) => updateHUD(h),
    (msg, lvl) => notify(msg, lvl),
    () => visualEditor?.refreshVars?.(),
    shouldForce
  );
  bj.scene.onRender2DFn = (ctx, w, h) => bj.render2D(ctx, { width: w, height: h }, { selectedIds });
  engine.scenes.add('blackjack_nodes', bj.scene);
  engine.scenes.setActive('blackjack_nodes');
  activeGame = {
    scene: bj.scene,
    kind: 'blackjack',
    isNodeDriven: true,
    fireAction: (code) => bj.fireAction?.(code),
    update: (dt) => bj.update(dt),
    cleanup: () => bj.destroy(),
    destroy: () => bj.destroy(),
    restart: () => loadBlackjackGame(activeGraph, false, projectKey)
  };
  spriteEditor?.setPreset?.('blackjack');
  uiBuilder?.loadProjectUI?.(projectKey || 'proj_blackjack', [
    { id: 'bj_hud', tag: 'badge', text: 'FICHAS: 500 • APOSTA: 50', x: 32, y: 20, w: 260, h: 34, bg: '#064e3b', color: '#fef08a', radius: 12, action: 'none' },
    { id: 'bj_btn_hit', tag: 'button', text: 'COMPRAR (H)', x: 170, y: 398, w: 150, h: 38, bg: '#2563eb', color: '#ffffff', radius: 8, action: 'bj_hit' },
    { id: 'bj_btn_stand', tag: 'button', text: 'PARAR (S)', x: 340, y: 398, w: 150, h: 38, bg: '#d97706', color: '#ffffff', radius: 8, action: 'bj_stand' },
    { id: 'bj_btn_reset', tag: 'button', text: 'NOVA RODADA (R)', x: 510, y: 398, w: 165, h: 38, bg: '#059669', color: '#ffffff', radius: 8, action: 'bj_reset' }
  ]);
  // Não cobre o canvas 2D com overlay duplicado no boot — usuário edita livremente no UI Builder
  vpUIOverlay.innerHTML = '';
  syncSceneToPanels(bj.scene);
  const pl = bj.scene.find('MaoJogador') || bj.scene.root.children[0];
  if (pl) selectNode(pl);
  engine.playing = true;
  vpHUD.classList.add('visible');
  vpHint.textContent = 'BLACKJACK LLF (100% NODES): Clique nos botões ou [H] Comprar • [S] Parar • [R] Nova Rodada';
  toolbar?.setProjectBadge?.(currentProjectName, 'nodes');
  docTabs.activate('scene');
  visualEditor?.save?.();
  visualEditor?.render?.();
  codeEditor?.refreshFromGraph?.();
  notify('Blackjack LLF (100% Visual Script Nodes) em execução!', 'success');
};

const loadBlankProject = (mode = '2d', title = null, keepSavedGraph = false) => {
  activeGame?.cleanup?.();
  activeGame?.destroy?.();
  activeCustomSpec = null;
  selectedIds.clear();
  hideCustomStage();
  const baseLabel = title || (mode === '3d' ? 'Projeto em Branco 3D' : 'Projeto em Branco 2D');
  // Registra o projeto novo no painel: sem isso o ativo continua o anterior (FPS/demo)
  // e Play/Restaurar roteavam para o jogo errado, além de o boot não restaurar este projeto!
  let label = baseLabel;
  let blankProjectId = null;
  try {
    const all = projectsPanel?.getProjects?.() || [];
    if (!keepSavedGraph) {
      let i = 2;
      while (all.some((p) => p.name.toLowerCase() === label.toLowerCase())) { label = `${baseLabel} #${i}`; i++; }
      // saveCurrent direto com forceNew: upsertProject forçaria reaproveitar o projeto ativo (ex.: cópia do FPS) e a UI vazaria junto!
      const savedProj = projectsPanel?.saveCurrent?.({ name: label, mode, forceNew: true, data: { title: label, mode } });
      blankProjectId = savedProj?.id || null;
      if (blankProjectId) projectsPanel.setActive(blankProjectId);
    } else {
      blankProjectId = all.find((p) => p.name === label)?.id || null;
    }
  } catch { /* painel ainda não pronto */ }
  currentProjectName = label;
  if (!keepSavedGraph) {
    buildBlankGraph(visualEditor.graph, mode);
    if (blankProjectId) visualEditor?.setProjectKey?.(blankProjectId);
    visualEditor.save();
  }
  visualEditor.render();
  codeEditor?.refreshFromGraph?.();
  if (mode === '3d') {
    const sc = createBlank3DScene();
    loadNodeRunner3DGame(visualEditor.graph, false, sc, blankProjectId || undefined);
    engine.playing = false;
    vpHint.textContent = `${label} — Adicione objetos 3D/nodes e clique "Play"!`;
  } else {
    const sc = createBlank2DScene();
    sc.onRender2DFn = (ctx, w, h) => {
      if (!sc.camera2D._userZoomed) sc.camera2D.zoom = Math.max(0.6, Math.min(1, (h - 24) / 420));
      renderPixelDash(ctx, w, h, {
        nodes: sc.root.children, camX: sc.camera2D.x, camY: sc.camera2D.y, zoom: sc.camera2D.zoom,
        particles: [], time: 0, selectedIds, marquee: marqueeBox, showGrid: gridSnap, gridSize,
        activeTool, isEditing: true, layers: layersPanel.getLayers()
      });
    };
    switchViewportCanvas('2d', label);
    engine.scenes.add('blank2d', sc);
    engine.scenes.setActive('blank2d');
    syncSceneToPanels(sc);
    const pl = sc.findByTag?.('player')?.[0] || sc.root.children[1];
    if (pl) selectNode(pl);
    activeGame = {
      scene: sc,
      kind: 'blank2d',
      isNodeDriven: true,
      update: (dt) => {
        visualEditor.graph.executor.execute(visualEditor.graph, 'event.onUpdate', { ...makeScriptCtx(), dt });
      },
      cleanup: () => {},
      destroy: () => {},
      restart: () => loadBlankProject('2d', label)
    };
    engine.playing = false;
    vpHint.textContent = `${label} — Adicione plataformas/nodes e clique "Play"!`;
  }
  toolbar?.setProjectBadge(label, mode);
  spriteEditor?.setPreset?.('blank');
  // Projeto NOVO zera a UI mesmo: nada do projeto anterior fica na tela nem no localStorage da chave nova
  if (blankProjectId && !keepSavedGraph) { uiBuilder?.clear?.(); uiBuilder?.saveProjectUI?.(blankProjectId); }
  else if (blankProjectId) uiBuilder?.loadProjectUI?.(blankProjectId, []);
  else uiBuilder?.clear?.();
  docTabs.activate('scene');
  notify(`"${label}" aberto do zero!`, 'info');
};

const playCurrentProject = (forceReset = false) => {
  visualEditor?.save?.();
  if (activeCustomSpec && !forceReset) {
    launchCustomGame(activeCustomSpec, false);
    return;
  }
  const sc = getScene();
  // Se já existe uma cena ativa e NÃO foi pedido reset total:
  // PRESERVA TODAS AS EDIÇÕES do usuário em vez de recriar a cena do zero!
  if (!forceReset && activeGame && sc) {
    activeEditorBackup = captureSceneSnapshot(sc);
    if (activeGame.kind === 'fps') {
      fpsOverlayCanvas.style.display = 'block';
      vpHUD.classList.add('visible');
    }
    engine.playing = true;
    vpOverlay.classList.remove('visible');
    docTabs.activate('scene');
    try { visualEditor?.graph?.executor?.execute?.(visualEditor.graph, 'event.onStart', makeScriptCtx()); } catch {}
    renderImmediate();
    notify(`Play — rodando "${currentProjectName}" com suas edições preservadas!`, 'success');
    return;
  }
  const activeProj = projectsPanel?.getActiveProject?.();
  const activeKey = activeProj && !activeProj.builtin ? activeProj.id : undefined;
  // A cena ATUAL manda no roteamento (painel pode estar dessincronizado em fluxos antigos)
  const kindAtual = activeGame?.kind;
  if (kindAtual === 'fps' || (!kindAtual && (activeProj?.id === FPS_PROJECT_ID || activeGame?.kind === 'fps'))) {
    loadFpsArenaGame(visualEditor.graph, forceReset, null, activeKey || FPS_PROJECT_ID);
    return;
  }
  if (kindAtual === 'blackjack' || (!kindAtual && activeProj?.id === 'proj_blackjack')) {
    loadBlackjackGame(visualEditor.graph, forceReset, activeKey);
    return;
  }
  if (kindAtual === 'nodes3d' || (!kindAtual && (activeProj?.id === 'proj_noderunner3d' || currentMode === '3d'))) {
    loadNodeRunner3DGame(visualEditor.graph, forceReset, null, activeKey);
    return;
  }
  if (activeProj?.id === 'proj_blank3d') {
    if (forceReset) buildBlankGraph(visualEditor.graph, '3d');
    loadNodeRunner3DGame(visualEditor.graph, false, getScene(), activeKey || 'proj_blank3d');
    return;
  }
  if (activeProj?.id === 'proj_blank2d' || activeGame?.kind === 'blank2d') {
    if (forceReset) {
      buildBlankGraph(visualEditor.graph, '2d');
      visualEditor.save();
      visualEditor.render();
    }
    const sc = getScene();
    if (sc && activeGame?.kind === 'blank2d') {
      engine.playing = true;
      visualEditor.graph.executor.execute(visualEditor.graph, 'event.onStart', makeScriptCtx());
      docTabs.activate('scene');
      notify('Projeto 2D rodando com seus Nodes!', 'success');
      return;
    }
  }
  loadNodeJumperGame(visualEditor.graph, forceReset);
};

const toolbar = createToolbar({
  playCurrent: () => playCurrentProject(false),
  editMode: enterEditMode,
  stop: stopGame,
  restart: () => { if (activeGame?.restart) activeGame.restart(); else playCurrentProject(false); },
  addElement,
  undo, redo,
  duplicate: () => duplicateNodes(),
  remove: () => deleteNodes(),
  openProjects: () => docTabs.activate('projects'),
  toggleSnap: () => { gridSnap = !gridSnap; notify(`Grid Snap: ${gridSnap ? 'ON' : 'OFF'}`); return gridSnap; },
  copyAIPrompt: () => { docTabs.activate('ai'); aiPanel.triggerPrompt(); },
  showShortcuts,
  onTool: (t) => { activeTool = t; statusBar.setMessage(`Ferramenta: ${t.toUpperCase()}`); }
});

const cmdPalette = createCommandPalette([
  { label: 'Cena (Viewport 3D / 2D)', hint: 'Tab', run: () => docTabs.activate('scene') },
  { label: 'UI Builder (Tela Grande)', hint: 'UI', run: () => docTabs.activate('ui') },
  { label: 'Visual Script (74+ nodes)', hint: 'VS', run: () => docTabs.activate('visual') },
  { label: 'Código Fonte dos Jogos', hint: 'Code', run: () => docTabs.activate('code') },
  { label: 'Projetos (Trocar jogos 2D / 3D)', hint: 'Proj', run: () => docTabs.activate('projects') },
  { label: 'Layers (Dock Esquerdo)', hint: 'Layer', run: () => leftTabs.activate('layers') },
  { label: 'Mapas / Fases (Dock Esquerdo)', hint: 'Mapa', run: () => leftTabs.activate('maps') },
  { label: 'Play — Executar Jogo Atual', hint: 'Play', run: playCurrentProject },
  { label: 'Stop — Pausar / Editar Jogo Atual', hint: 'Stop', run: stopGame },
  { label: 'Pausar / Editar Mapa', hint: 'Edit', run: stopGame },
  { label: 'Desfazer', hint: 'Ctrl+Z', run: undo },
  { label: 'Refazer', hint: 'Ctrl+Y', run: redo },
  { label: 'Duplicar selecionados', hint: 'Ctrl+D', run: () => duplicateNodes() },
  { label: 'Excluir selecionados', hint: 'Del', run: () => deleteNodes() },
  { label: 'Focar câmera no selecionado', hint: 'F', run: () => activeGame?.focusOn?.(getPrimarySelected()) },
  { label: 'Snap na Grade', hint: 'G', run: () => { gridSnap = !gridSnap; toolbar.setSnapUI(gridSnap); notify(`Snap: ${gridSnap ? 'ON' : 'OFF'}`); } }
]);

const exportStandaloneGame = () => {
  const sp = spriteEditor?.getSpriteData?.();
  downloadStandaloneHTML({
    title: currentProjectName,
    mode: currentMode,
    scene: getScene(),
    uiHTML: vpUIOverlay.innerHTML || '',
    graph: visualEditor?.graph || null,
    customSounds: window?.LLFAudioSynth?.customSounds || {},
    weaponSprites: { idle: sp?.frames?.[0] || sp?.dataUrl || '', fire: sp?.frames?.[1] || sp?.dataUrl || '' },
    uiWidgets: uiBuilder?.getWidgets?.() || []
  });
  notify(`Jogo "${currentProjectName}" exportado em HTML5 standalone!`, 'success');
};

const exportZipGame = () => {
  const sp = spriteEditor?.getSpriteData?.();
  const res = downloadGameZip({
    title: currentProjectName,
    mode: currentMode,
    customHTML: activeCustomSpec?.customHTML || '',
    customCode: activeCustomSpec?.customCode || '',
    scene: getScene(),
    uiHTML: vpUIOverlay.innerHTML || '',
    graph: visualEditor?.graph ? { variables: visualEditor.graph.variables, nodes: visualEditor.graph.nodes, edges: visualEditor.graph.edges } : null,
    customSounds: window?.LLFAudioSynth?.customSounds || {},
    layers: layersPanel?.getLayers?.() || [],
    weaponSprites: { idle: sp?.frames?.[0] || sp?.dataUrl || '', fire: sp?.frames?.[1] || sp?.dataUrl || '' },
    uiWidgets: uiBuilder?.getWidgets?.() || []
  });
  notify(`ZIP gerado: ${res.filename} (${res.fileCount} arquivos, pronto para index.html / InfinityFree)!`, 'success');
};

let cloudEditToken = new URLSearchParams(location.search).get('edit') || '';
let cloudGameId = null;

const CLOUD_MAP_KEY = 'llf_cloud_map_v1';
const loadCloudMap = () => { try { return JSON.parse(localStorage.getItem(CLOUD_MAP_KEY) || '{}') || {}; } catch { return {}; } };
const storeCloudMap = (m) => { try { localStorage.setItem(CLOUD_MAP_KEY, JSON.stringify(m)); } catch { /* ignore */ } };

const saveProjectEverywhere = async () => {
  const saved = projectsPanel.saveCurrent({ name: currentProjectName, mode: currentMode });
  API.Save.toLocalStorage('llf_project', saved.data);
  const localId = saved?.id || projectsPanel.getActiveProjectId?.() || 'default';
  // Retoma o vínculo nuvem DESTE projeto local (sobrevive ao F5; não mistura jogos!)
  try {
    const mapped = loadCloudMap()[localId];
    if (mapped?.id) cloudGameId = mapped.id;
    if (mapped?.edit_token) cloudEditToken = mapped.edit_token;
  } catch { /* ignore */ }
  const tok = localStorage.getItem('llf_token') || '';
  if (tok || cloudEditToken) {
    try {
      const payload = {
        title: saved.name,
        mode: saved.mode === 'custom' ? 'custom' : saved.mode,
        is_public: false,
        data: saved.data
      };
      if (cloudGameId) payload.id = cloudGameId;
      if (cloudEditToken) payload.edit_token = cloudEditToken;
      const url = tok ? `api.php?action=save_game&token=${encodeURIComponent(tok)}` : 'api.php?action=save_game';
      const r = await fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: `Bearer ${tok}` } : {}),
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
        } catch { /* ignore */ }
        notify(`Salvo em Projetos + SQLite Cloud: "${saved.name}"!`, 'success');
        return;
      }
    } catch { /* fallback local */ }
  }
  notify(`Salvo na aba Projetos: "${saved.name}"!`, 'success');
};

const menuBar = createMenuBar({
  save: saveProjectEverywhere,
  exportHTML: exportStandaloneGame,
  exportZIP: exportZipGame,
  commandPalette: () => cmdPalette.open(),
  openTab: (id) => docTabs.activate(id),
  openLeftTab: (id) => leftTabs.activate(id),
  newProject: (mode) => loadBlankProject(mode, `Novo Jogo ${mode.toUpperCase()}`),
  undo, redo, duplicate: () => duplicateNodes(), remove: () => deleteNodes(),
  toggleSnap: () => { gridSnap = !gridSnap; toolbar.setSnapUI(gridSnap); notify(`Grid Snap: ${gridSnap ? 'ON' : 'OFF'}`); },
  playCurrent: () => playCurrentProject(false),
  editMode: enterEditMode,
  play3D: () => playCurrentProject(false),
  play2D: () => playCurrentProject(false),
  stop: stopGame,
  restart: () => { activeGame?.restart?.(); engine.playing = true; docTabs.activate('scene'); notify('Jogo reiniciado!', 'info'); },
  copyAIPrompt: () => { docTabs.activate('ai'); aiPanel.triggerPrompt(); },
  help: showShortcuts,
  about: () => notify('LLF Game Engine v2.0 — 2D/3D/Nodes Studio + SQLite Cloud.', 'info')
});

// Monta shell IDE
const workspace = document.createElement('div');
workspace.id = 'workspace';

const leftDock = document.createElement('aside');
leftDock.className = 'dock-side';
leftDock.appendChild(leftTabs.el);

const centerCol = document.createElement('main');
centerCol.id = 'center-col';
centerCol.appendChild(docTabs.el);

const rightDock = document.createElement('aside');
rightDock.className = 'dock-side';
rightDock.appendChild(rightTabs.el);

workspace.append(leftDock, centerCol, rightDock);

const bottomDock = document.createElement('div');
bottomDock.id = 'bottom-dock';
bottomDock.append(assetBrowser.el, bottomRightPanel.el);

app.append(menuBar, toolbar.el, workspace, bottomDock, statusBar.el);

document.getElementById('ov-retry')?.addEventListener('click', () => {
  activeGame?.restart?.(); vpOverlay.classList.remove('visible'); engine.playing = true;
});

window.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();

  if (mod && k === 's') { e.preventDefault(); saveProjectEverywhere(); return; }
  if (typing) return;
  if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
  if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); return; }
  if (mod && k === 'd') { e.preventDefault(); duplicateNodes(); return; }
  if (mod && k === 'c') { e.preventDefault(); copyNodes(); return; }
  if (mod && k === 'v') { e.preventDefault(); pasteNodes(); return; }
  if (k === 'f1') { e.preventDefault(); showShortcuts(); return; }
  if (k === 'f' && !engine.playing && currentMode === '3d') { activeGame?.focusOn?.(getPrimarySelected()); return; }
  if (k === 'g') { gridSnap = !gridSnap; toolbar.setSnapUI(gridSnap); notify(`Snap: ${gridSnap ? 'ON' : 'OFF'}`); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && !engine.playing) { e.preventDefault(); deleteNodes(); return; }
  if (!engine.playing && ['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) {
    const list = getSelectedNodes(); if (!list.length) return;
    e.preventDefault(); pushUndo('nudge');
    const step = currentMode === '2d' ? (e.shiftKey ? 20 : 4) : (e.shiftKey ? 1 : 0.25);
    const dx = k === 'arrowright' ? step : k === 'arrowleft' ? -step : 0;
    const dy = currentMode === '2d' ? (k === 'arrowdown' ? step : k === 'arrowup' ? -step : 0) : (k === 'arrowup' ? step : k === 'arrowdown' ? -step : 0);
    for (const n of list) { n.position.x += dx; n.position.y += dy; n.transform.dirty = true; }
    inspector.inspect(list);
    return;
  }
  if (!engine.playing) {
    if (k === 'q') toolbar.setActiveTool('select');
    if (k === 'w') toolbar.setActiveTool('move');
    if (k === 'e') toolbar.setActiveTool('rotate');
    if (k === 'r') toolbar.setActiveTool('scale');
  }
});

window.addEventListener('resize', resizeViewports);

setInterval(() => {
  const fps = engine.getFPS();
  const stats = currentMode === '3d' ? renderer3d.getStats() : renderer2d.getStats();
  const elFps = document.getElementById('st-fps');
  const elTri = document.getElementById('st-tri');
  if (elFps) elFps.textContent = String(fps);
  if (elTri) elTri.textContent = String(getAllSceneNodes().length);
  statusBar.setStats(fps, `${currentMode.toUpperCase()} • ${selectedIds.size} sel • ${stats.drawCalls ?? 0} DC`);
}, 400);

requestAnimationFrame(async () => {
  resizeViewports();
  engine.start();
  if (cloudEditToken) {
    try {
      const r = await fetch(`api.php?action=edit&token=${encodeURIComponent(cloudEditToken)}`, { credentials: 'same-origin' });
      const j = await r.json().catch(() => ({}));
      const g = j.game;
      if (r.ok && g) {
        cloudGameId = g.id;
        const d = g.data || {};
        const cloudKey = `cloud_${g.share_slug || g.id}`;
        const graphHasFps = Array.isArray(d.visualGraph?.nodes) && d.visualGraph.nodes.some((n) => n.type === 'fps.moveAndLook');
        if (d.customHTML) launchCustomGame({ kind: 'html', title: g.title, mode: 'custom', customHTML: d.customHTML }, true);
        else if (d.customCode || d.builtin === 'blackjack' || g.mode === 'custom') launchCustomGame({ kind: 'code', title: g.title, mode: 'custom', customCode: d.customCode || EXAMPLE_CARD_GAME_CODE }, true);
        else if (graphHasFps || /FPS|Arena/i.test(g.title || '')) {
          visualEditor.graph.variables = { ...(d.visualGraph.variables || {}) };
          visualEditor.graph.nodes = JSON.parse(JSON.stringify(d.visualGraph.nodes || []));
          visualEditor.graph.edges = JSON.parse(JSON.stringify(d.visualGraph.edges || []));
          visualEditor.render();
          loadFpsArenaGame(visualEditor.graph, false, null, cloudKey);
          if (d.sceneSnapshot) { restoreSceneSnapshot(getScene(), d.sceneSnapshot); activeEditorBackup = captureSceneSnapshot(getScene()); }
          if (Array.isArray(d.uiWidgets) && d.uiWidgets.length) uiBuilder.setWidgets(d.uiWidgets);
        }
        else if (Array.isArray(d.sceneSnapshot?.nodes) && d.sceneSnapshot.nodes.length) {
          // Snapshot da cena salva tem prioridade sobre visualGraph vazio/genérico (senão abria o Node Jumper!)
          const pseudo = { id: cloudKey, name: g.title, mode: g.mode === '3d' ? '3d' : '2d', data: d };
          createCustomMap(pseudo);
          restoreSceneSnapshot(getScene(), d.sceneSnapshot);
          activeEditorBackup = captureSceneSnapshot(getScene());
          if (Array.isArray(d.uiWidgets) && d.uiWidgets.length) uiBuilder.setWidgets(d.uiWidgets);
        }
        else if (d.builtin === 'node_jumper' || g.mode === 'nodes' || (Array.isArray(d.visualGraph?.nodes) && d.visualGraph.nodes.length)) launchCustomGame({ kind: 'nodes', title: g.title, mode: 'nodes', visualGraph: d.visualGraph || null }, true);
        else if (d.builtin === 'void_runner' || g.mode === '3d') load3DGame(false, g.title);
        else if (d.builtin === 'pixel_dash' || g.mode === '2d') load2DGame(false, g.title);
        else loadNodeJumperGame(visualEditor.graph, true);
        notify(`Jogo da nuvem carregado: "${g.title}"`, 'success');
      } else {
        loadNodeJumperGame(visualEditor.graph, false);
        notify(j.error || 'Link editável inválido.', 'warn');
      }
    } catch (err) {
      loadNodeJumperGame(visualEditor.graph, false);
      notify('Erro ao carregar jogo da nuvem: ' + err.message, 'error');
    }
  } else {
    const activeProj = projectsPanel?.getActiveProject?.();
    if (activeProj && !activeProj.builtin) {
      // Restaura o projeto ativo MESMO sem data (novo recém-criado): antes caía no FPS builtin
      // e o usuário achava que "reabria o jogo antigo"!
      projectsPanel.openProject(activeProj, { skipGraphSave: true });
      toolbar?.setProjectBadge?.(activeProj.name, activeProj.mode || currentMode);
      projectsPanel?.setActive?.(activeProj.id);
      notify(`Projeto restaurado: "${activeProj.name}"!`, 'success');
    } else {
      currentProjectName = 'LLF Arena FPS (3D+2D)';
      visualEditor?.setProjectKey?.(FPS_PROJECT_ID);
      const hasSavedFps = visualEditor?.loadProjectGraph?.(FPS_PROJECT_ID);
      const hasFpsNodes = hasSavedFps && visualEditor.graph.nodes.some((n) => n.type === 'fps.moveAndLook');
      loadFpsArenaGame(visualEditor.graph, !hasFpsNodes);
      projectsPanel?.setActive?.(FPS_PROJECT_ID);
    }
  }
  engine.logger.info('LLF Game Engine v2.0 pronta — Nodes, Sprites, Áudio Synth, ViewCube e SQLite ativos.');
  if (!renderer3d.gl) engine.logger.warn('WebGL indisponível neste navegador.');
});
