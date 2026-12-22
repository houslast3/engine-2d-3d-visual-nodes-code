// file: tests/run-tests.mjs
// Suite de testes unitários e auditoria da Nexus Engine Studio.

import assert from 'node:assert/strict';
import { Engine } from '../engine/core/Engine.js';
import { buildEngineAPI } from '../engine/systems/CatalogAPI.js';
import { buildStandaloneHTML, extractExportableNodes } from '../engine/build/HtmlExporter.js';
import { buildGameBundleFiles, buildZipBytes } from '../engine/build/ZipExporter.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ ${name}: ${err.message}`);
  }
}

console.log('=== Nexus Engine Studio — Suite de Testes ===');

const engine = Engine.create({ logLevel: 'silent' });
const API = buildEngineAPI(engine);

test('Core: EventBus emite e cancela eventos', () => {
  let count = 0;
  const off = engine.on('ping', (v) => { count += v; });
  engine.emit('ping', 5);
  off();
  engine.emit('ping', 10);
  assert.equal(count, 5);
});

test('Core: Fixed timestep loop executa determinístico', () => {
  let ticks = 0;
  engine.onFixedUpdate(() => ticks++);
  engine.loop.step(0);
  engine.loop.step(50); // ~3 steps em 60Hz
  assert.ok(ticks >= 2 && ticks <= 4, `ticks=${ticks}`);
});

test('Math: Vec2 / Vec3 / Matrix4 / Quat', () => {
  const a = API.Vec2(3, 4);
  assert.equal(API.Vec2.length(a), 5);
  const c = API.Vec3.cross(API.Vec3(1, 0, 0), API.Vec3(0, 1, 0));
  assert.equal(c.z, 1);
  const m = API.Matrix4.compose(API.Vec3(2, 3, 4), API.Quat.identity(), API.Vec3(1, 1, 1));
  const dec = API.Matrix4.decompose(m);
  assert.ok(Math.abs(dec.pos.x - 2) < 1e-4);
  assert.ok(Math.abs(dec.pos.y - 3) < 1e-4);
  assert.ok(Math.abs(dec.pos.z - 4) < 1e-4);
});

test('Math: Ray / AABB / Sphere / Noise', () => {
  const box = API.AABB.fromCenterSize(API.Vec3(0, 0, 0), API.Vec3(2, 2, 2));
  const ray = new API.Ray(API.Vec3(0, 0, 5), API.Vec3(0, 0, -1));
  const hit = API.Ray.intersectAABB(ray, box);
  assert.ok(hit && Math.abs(hit.t - 4) < 1e-4);
  assert.ok(Number.isFinite(API.Noise.fbm(1.2, 3.4, 0, 4)));
});

test('Geometry: Primitivas 3D válidas com bounding box e normais', () => {
  for (const kind of ['box', 'sphere', 'cylinder', 'cone', 'plane', 'torus', 'capsule', 'icosahedron', 'octahedron']) {
    const mesh = API.Mesh[kind]();
    assert.ok(mesh.positions.length > 0, `${kind} sem vértices`);
    assert.ok(mesh.normals.length === mesh.positions.length, `${kind} sem normais`);
    assert.ok(mesh.boundingBox !== null, `${kind} sem boundingBox`);
  }
});

test('Physics 3D & 2D: gravidade e detecção AABB', () => {
  const world = API.Physics.create();
  const node = API.Node.create('Mesh', 'Ball');
  node.setPosition(0, 10, 0);
  const rb = API.Rigidbody.create(1);
  node.addComponent(rb);
  world.addRigidbody(rb);
  world.step(0.1);
  assert.ok(node.position.y < 10);
  assert.ok(API.Physics2D.aabbOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }));
});

test('NavMesh: Pathfinding A* desvia de obstáculos', () => {
  API.Nav.createGrid(8, 8);
  API.Nav.setBlocked(2, 0, true);
  API.Nav.setBlocked(2, 1, true);
  const path = API.Nav.findPath({ x: 0, y: 0 }, { x: 4, y: 0 });
  assert.ok(path.length > 4);
  assert.ok(!path.some((p) => p.x === 2 && p.y === 0));
});

test('Visual Script: 50+ node types, execução e compilação JS', () => {
  const count = API.NodeRegistry.list().length;
  assert.ok(count >= 50, `Esperado >=50 nodes, obteve ${count}`);
  const code = API.VisualGraph.toCode();
  assert.ok(code.includes('export function runVisualScript'));
  const exec = API.VisualGraph.execute('event.onStart', { log: () => {} });
  assert.ok(exec.executed >= 2);
});

test('AI Copy/Paste: PromptBuilder, ResponseParser markdown e SceneAutoBuilder', () => {
  const scene = API.Scene.create('AITest');
  engine.scenes.add('aitest', scene);
  engine.scenes.setActive('aitest');
  const prompt = API.AIConnector.buildProjectPrompt('Criar torre');
  assert.ok(prompt.includes('LLF GAME ENGINE'));
  const raw = '```json\n{"scene":{"name":"Demo","nodes":[{"id":"Gem","type":"Mesh","geometry":"octahedron","transform":{"pos":[1,2,3]},"material":{"color":"#facc15"}}]}}\n```';
  const res = API.AIConnector.applyToScene(raw);
  assert.equal(res.created, 1);
  assert.ok(scene.find('Gem'));
});

test('Draw & Draw3D: 130 funções de desenho programático disponíveis', () => {
  const draw2dMethods = [
    // 1-20
    'point','line','dashedLine','polyline','polygon','rect','rectRounded','circle','ellipse','arc',
    'pie','sector','ring','star','triangle','quad','regularPolygon','spiral','grid','cross',
    // 21-40
    'bezier2','bezier3','catmullRom','bspline','path','curve','smoothPath','arcPath','wave','sineWave',
    'rose','lissajous','heart','heartPath','infinity','mobius','rose3D','hypotrochoid','epitrochoid','spirograph',
    // 41-55
    'text','textOutlined','textGradient','textShadow','textPath','textVertical','textWave','textGlitch','textMultiline','textRun',
    'measureText','measureMultiline','fitText','wrapText','truncateText',
    // 56-75
    'cloud','lightningPath','mountain','tree','pineTree','bush','flower','grass','star5','star6',
    'crystal','flame','drop','leaf','feather','fish','bird','house','castle','tower'
  ];
  const patternMethods = ['stripes','checks','dots','zigzag','waves','hex','triangles','brick','marble','wood','terrain','clouds','noise','weave','argyle'];
  const fractalMethods = ['mandelbrot','julia','sierpinski','koch','dragon','tree','fern','leaf','barnsley','lsystem','terrain','cloud','plant','coral','spiral','carpet','circle','hexaflake','arrowhead','peano'];
  const chartMethods = ['bar','line','pie','donut','scatter','radar','candlestick','heatmap','treemap','gauge'];
  const draw3dMethods = ['line','polyline','triangle','quad','box','sphere','cylinder','cone','arrow','grid'];

  for (const m of draw2dMethods) assert.equal(typeof API.Draw[m], 'function', `Draw.${m}`);
  for (const m of patternMethods) assert.equal(typeof API.Draw.pattern[m], 'function', `Draw.pattern.${m}`);
  for (const m of fractalMethods) assert.equal(typeof API.Draw.fractal[m], 'function', `Draw.fractal.${m}`);
  for (const m of chartMethods) assert.equal(typeof API.Draw.chart[m], 'function', `Draw.chart.${m}`);
  for (const m of draw3dMethods) assert.equal(typeof API.Draw3D[m], 'function', `Draw3D.${m}`);

  const total = draw2dMethods.length + patternMethods.length + fractalMethods.length + chartMethods.length + draw3dMethods.length;
  assert.equal(total, 130, `Total draw=${total}`);
});

test('Auditoria de namespaces da API unificada', () => {
  const expected = [
    'Engine','Vec2','Vec3','Vec4','Matrix4','Quat','Euler','Color','Ray','AABB','Sphere','Frustum','Noise','MathUtils',
    'Scene','Node','Camera','Mesh','Material','Texture','ShaderLib','Renderer','Light','ShadowSystem','PostFX',
    'Physics','Rigidbody','Collider','Constraint','Raycast','CharacterController','Physics2D','Rigidbody2D','Collider2D',
    'Animator','AnimationClip','AnimationMixer','Tween','Ease','Timeline','IKChain','Input','Audio','Assets',
    'Particles','Trail','Decal','VFX','UI','Script','Sandbox','VisualGraph','NodeRegistry','AIConnector',
    'Save','Utils','Game','Perf','Debug','Net','Nav','Screen','I18n','A11y','Plugin','Deploy','Test',
    'Random','Grid','Pool','Octree','QuadTree','SpatialHash','Bitmask','EventQueue','StateMachine','Draw','Draw3D'
  ];
  for (const k of expected) assert.ok(API[k] !== undefined, `Namespace ausente: ${k}`);
});

test('Exportador: FPS exporta cubo 3D real (faces projetadas), não retângulo billboard', () => {
  const fakeNode = (name, extra = {}) => ({
    name, type: 'Mesh', tag: '', color: '', material: { colorHex: '#334155' },
    position: { x: 0, y: 1, z: -5 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
    size2d: null, visible: true, userData: {}, mesh: { kind: 'box' },
    ...extra
  });
  const scene = { root: { children: [fakeNode('Cobertura_1'), fakeNode('JogadorFPS'), fakeNode('AlvoRobo_1')] } };
  const html = buildStandaloneHTML({ title: 'LLF Arena FPS (3D+2D)', mode: '3d', scene, graph: null });
  assert.ok(html.includes('const FACES'), 'FPS deve projetar as 8 vértices/faces do cubo');
  assert.ok(html.includes('drawEnemy3D'), 'FPS deve desenhar inimigo com corpo+cabeça 3D');
  assert.ok(html.includes('Grade do piso em perspectiva') || html.includes('Grade'), 'FPS deve desenhar grade do piso em perspectiva');
  assert.ok(!html.includes('ctx.strokeRect(p.sx - sw/2, p.sy - sh/2, sw, sh);'), 'FPS não pode usar o retângulo flat antigo');
});

test('Exportador: 3D genérico NÃO vira FPS; 2D preserva a fase do usuário (sem fallback)', () => {
  const fake = (name, type, tag = '', size2d = null, pos = { x: 10, y: 20, z: 0 }) => ({
    name, type, tag, color: '#22c55e', material: { colorHex: '#22c55e' },
    position: pos, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 },
    size2d, visible: true, userData: {}, mesh: { kind: 'box' }
  });
  const scene3d = { root: { children: [fake('CuboAzul', 'Mesh', '', null, { x: 1, y: 2, z: 3 })] } };
  const html3d = buildStandaloneHTML({ title: 'Cena X', mode: '3d', scene: scene3d, graph: null });
  assert.ok(html3d.includes('Orbitar'), '3D genérico deve usar o viewer orbital');
  assert.ok(!html3d.includes('ABATES'), '3D genérico não pode virar template FPS');

  const scene2d = { root: { children: [
    fake('MinhaPlataforma', 'Platform', '', { w: 200, h: 24 }, { x: 0, y: 300, z: 0 }),
    fake('MeuJogador', 'Player', '', { w: 28, h: 36 }, { x: 40, y: 250, z: 0 })
  ] } };
  const nodes = extractExportableNodes(scene2d);
  assert.equal(nodes[0].tag, 'platform', 'tag platform inferida do tipo');
  assert.equal(nodes[1].tag, 'player', 'tag player inferida do tipo');
  const html2d = buildStandaloneHTML({ title: 'MeuNivel', mode: '2d', scene: scene2d, graph: null });
  assert.ok(html2d.includes('MinhaPlataforma'), 'export 2D deve manter os nodes do usuário');
  assert.ok(!html2d.includes('Plat_0'), 'export 2D não pode substituir a fase do usuário pelo fallback');

  const files = buildGameBundleFiles({ title: 'MeuNivel', mode: '2d', scene: scene2d });
  const zip = buildZipBytes(files);
  assert.ok(zip[0] === 0x50 && zip[1] === 0x4b, 'ZIP deve começar com PK');
  assert.ok(files.some((f) => f.name === 'index.html'));
});

engine.dispose();
console.log(`\nResultado: ${passed} passaram, ${failed} falharam.`);
if (failed > 0) process.exit(1);
