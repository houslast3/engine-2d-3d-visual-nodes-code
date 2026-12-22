// file: engine/systems/CatalogAPI.js
// Agregador unificado que expõe todos os namespaces das 1000 funções (§6) + 130 de desenho (§7).

import { Engine } from '../core/Engine.js';
import { Vec2 } from '../math/Vector2.js';
import { Vec3 } from '../math/Vector3.js';
import { Vec4 } from '../math/Vector4.js';
import { Matrix4 } from '../math/Matrix4.js';
import { Quat } from '../math/Quaternion.js';
import { Euler } from '../math/Euler.js';
import { Color } from '../math/Color.js';
import { Ray } from '../math/Ray.js';
import { AABB } from '../math/AABB.js';
import { Sphere } from '../math/Sphere.js';
import { Frustum } from '../math/Frustum.js';
import { Noise } from '../math/Noise.js';
import { MathUtils } from '../math/MathUtils.js';
import { Scene } from '../scene/Scene.js';
import { Node } from '../scene/Node.js';
import { Camera } from '../scene/Camera.js';
import { PrimitiveFactory } from '../geometry/PrimitiveFactory.js';
import { GeometryUtils } from '../geometry/GeometryUtils.js';
import { MeshBuilder } from '../geometry/MeshBuilder.js';
import { TerrainGenerator } from '../geometry/TerrainGenerator.js';
import { Material } from '../render/MaterialLib.js';
import { Texture } from '../render/TextureLib.js';
import { ShaderLib } from '../render/ShaderLib.js';
import { Renderer3D } from '../render/Renderer3D.js';
import { LightingSystem } from '../render/LightingSystem.js';
import { ShadowSystem } from '../render/ShadowSystem.js';
import { PostProcessing } from '../render/PostProcessing.js';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { Rigidbody } from '../physics/Rigidbody.js';
import { Collider } from '../physics/Collider.js';
import { Constraint } from '../physics/Constraint.js';
import { Raycast } from '../physics/Raycast.js';
import { CharacterController } from '../physics/CharacterController.js';
import { Physics2D, Rigidbody2D, Collider2D } from '../physics/Physics2D.js';
import { Animator } from '../animation/Animator.js';
import { AnimationClip } from '../animation/AnimationClip.js';
import { AnimationMixer } from '../animation/AnimationMixer.js';
import { Tween, Ease } from '../animation/Tween.js';
import { Timeline } from '../animation/Timeline.js';
import { IKChain } from '../animation/IKChain.js';
import { Keyboard } from '../input/Keyboard.js';
import { Mouse } from '../input/Mouse.js';
import { GamepadInput } from '../input/Gamepad.js';
import { TouchInput } from '../input/Touch.js';
import { ActionMap } from '../input/ActionMap.js';
import { AudioEngine } from '../audio/AudioEngine.js';
import { AssetLoader } from '../assets/AssetLoader.js';
import { ParticleSystem, Trail, Decal, VFX } from './Particles.js';
import { UI } from './UIAPI.js';
import { VisualGraph } from '../scripting/VisualGraph.js';
import { defaultNodeRegistry } from '../scripting/NodeRegistry.js';
import { SandboxRunner } from '../scripting/SandboxRunner.js';
import { AIConnector } from '../ai/AIConnector.js';
import { Save, Utils } from './SaveUtils.js';
import { createGameHelpers } from './GameHelpers.js';
import { Perf, Debug } from './PerfDebug.js';
import { Net } from './Network.js';
import { Nav } from './NavMesh.js';
import { Screen } from './ScreenFX.js';
import { I18n, A11y } from './I18nA11y.js';
import { Plugin } from './PluginSystem.js';
import { Deploy } from './DeployExport.js';
import { Test } from './TestFramework.js';
import { Random, Grid, Pool, Octree, QuadTree, SpatialHash, Bitmask, EventQueue, StateMachine } from './Extras.js';
import { createDrawAPI } from '../draw2d/Canvas2D.js';
import { createDraw3D } from '../draw2d/Draw3D.js';

export function buildEngineAPI(engine) {
  const keyboard = new Keyboard();
  const mouse = new Mouse();
  const touch = new TouchInput();
  const gamepad = new GamepadInput();
  const actionMap = new ActionMap(keyboard);
  const audio = new AudioEngine();
  const assets = new AssetLoader();
  const sandbox = new SandboxRunner();
  const visualGraph = new VisualGraph(defaultNodeRegistry);
  const ai = new AIConnector(engine, visualGraph);
  const Draw = createDrawAPI(null);
  const Draw3D = createDraw3D(() => engine?.scenes?.activeScene || null);
  const Game = createGameHelpers(engine);
  const Script = {
    compile: (code) => ({ ok: true, code }),
    run: (code) => sandbox.run(code),
    register: (name, code) => engine._scripts.set(name, code),
    unregister: (name) => engine._scripts.delete(name),
    hotReload: () => engine.hotReload(),
    getErrors: () => (sandbox.lastError ? [sandbox.lastError] : []),
    setContext: (node) => ({ node }),
    on: (ev, fn) => engine.on(ev, fn),
    lifecycle: { onCreate: (fn) => fn, onUpdate: (fn) => engine.onUpdate(fn), onDestroy: (fn) => fn }
  };

  engine.registerSystem('audio', audio, 20);
  engine.registerSystem('assets', assets, 25);
  engine.registerSystem('sandbox', sandbox, 30);
  engine.registerSystem('visualGraph', visualGraph, 35);
  engine.registerSystem('ai', ai, 40);

  return {
    Engine, Vec2, Vec3, Vec4, Matrix4, Quat, Euler, Color, Ray, AABB, Sphere, Frustum, Noise, MathUtils,
    Scene, Node, Camera,
    Mesh: { ...PrimitiveFactory, ...GeometryUtils, ...MeshBuilder, ...TerrainGenerator, fromGLTF: (d) => ({ format: 'gltf', d }), clone: (m) => m.clone(), computeNormals: (m) => m.computeNormals(), computeTangents: (m) => m.computeTangents(), computeBoundingBox: (m) => m.computeBoundingBox(), computeBoundingSphere: (m) => m.computeBoundingSphere(), setAttribute: (m, n, a, s) => m.setAttribute(n, a, s), setIndex: (m, a) => m.setIndex(a), getAttribute: (m, n) => m.getAttribute(n), getIndex: (m) => m.getIndex(), setDrawMode: (m, mode) => m.setDrawMode(mode), setInstanced: (m, c) => m.setInstanced(c), setInstanceData: (m, i, d) => m.setInstanceData(i, d), dispose: (m) => m.dispose() },
    Material, Texture, ShaderLib,
    Renderer: Renderer3D, Light: LightingSystem, ShadowSystem: new ShadowSystem(), PostFX: new PostProcessing(),
    Physics: PhysicsWorld, Rigidbody, Collider, Constraint, Raycast, CharacterController,
    Physics2D, Rigidbody2D, Collider2D,
    Animator, AnimationClip, AnimationMixer, Tween, Ease, Timeline, IKChain,
    Input: {
      keyboard, mouse, touch, gamepad, actionMap,
      vr: { getControllers: () => [], getPose: () => null, getHaptics: () => null },
      xr: { startSession: async () => false, endSession: async () => {}, isSupported: () => false },
      haptics: { supported: () => typeof navigator !== 'undefined' && 'vibrate' in navigator, vibrate: (ms) => Utils.vibrate(ms) }
    },
    Audio: audio, Assets: assets,
    Particles: ParticleSystem, Trail, Decal, VFX,
    UI, Script, Sandbox: sandbox, VisualGraph: visualGraph, NodeRegistry: defaultNodeRegistry, AIConnector: ai,
    Save, Utils, Game, Perf, Debug, Net, Nav, Screen, I18n, A11y, Plugin, Deploy, Test,
    Random, Grid, Pool, Octree, QuadTree, SpatialHash, Bitmask, EventQueue, StateMachine,
    Draw, Draw3D
  };
}

export default buildEngineAPI;
