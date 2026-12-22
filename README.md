# Nexus Engine Studio — 3D/2D Game Engine (ES Modules)

Engine de jogos 3D e 2D em **JavaScript puro (ES Modules)**, sem frameworks externos obrigatórios, com UI dark completa, editor visual estilo Scratch/Blueprints, editor de código com Web Worker sandbox, integração com IA via copy/paste, catálogo de funções de alto nível, **130 funções de desenho programático (`Draw.*` e `Draw3D.*`)** e dois jogos completos e jogáveis.

## Estrutura

- `/engine/core` — `Engine`, `Loop` (fixed timestep 60Hz + interpolação), `Time`, `EventBus`, `SystemRegistry`, `SceneManager`, `Logger`
- `/engine/math` — `Vector2/3/4`, `Matrix3/4`, `Quaternion`, `Euler`, `Color`, `Ray`, `Plane`, `AABB`, `Sphere`, `Frustum`, `Transform`, `Noise`, `MathUtils`
- `/engine/render` — `Renderer3D` (WebGL2/WebGL1 + culling + point/directional/ambient lights + transparência + postFX ACES/bloom/vignette), `Renderer2D`, `WebGLContext`, `WebGPUContext`, `ShaderLib`, `MaterialLib`, `TextureLib`, `Framebuffer`, `PostProcessing`, `LightingSystem`, `ShadowSystem`, `CullingSystem`
- `/engine/scene` — `Node`, `Scene`, `Camera`, `Transform3D`, `Transform2D`, `Group`, `Prefab`
- `/engine/geometry` — `Mesh`, `PrimitiveFactory`, `MeshBuilder`, `GeometryUtils`, `TerrainGenerator`, `Skin`, `Skeleton`
- `/engine/physics` — `PhysicsWorld`, `Rigidbody`, `Collider`, `Constraint`, `Raycast`, `CharacterController` (com coyote time), `Physics2D`
- `/engine/animation` — `Animator`, `AnimationClip`, `AnimationMixer`, `Tween`/`Ease`, `Timeline`, `IKChain`
- `/engine/input` — `Keyboard`, `Mouse`, `Gamepad`, `Touch`, `ActionMap`
- `/engine/audio` — `AudioEngine` (buses + SFX procedural WebAudio), `AudioBus`, `AudioSource`, `AudioListener`, `AudioEffect`
- `/engine/assets` — `AssetLoader`, `AssetCache`, `ModelLoader`, `TextureLoader`, `AudioLoader`, `FontLoader`, `VideoLoader`
- `/engine/draw2d` — 130 funções de desenho (`Draw.*`: primitivas, curvas, texto, formas complexas, padrões, fractais, gráficos; `Draw3D.*`: linhas, primitivas, grid 3D)
- `/engine/scripting` — `VisualGraph`, `NodeRegistry` (58 tipos de nós), `NodeExecutor`, `ScriptCompiler` (Visual → JS), `SandboxRunner` (Web Worker isolado)
- `/engine/ai` — `AIConnector`, `PromptBuilder`, `ResponseParser`, `CodeInjector`, `SceneAutoBuilder`
- `/engine/systems` — `Particles`, `Trail`, `Decal`, `VFX`, `UI`, `Save`, `Utils`, `Game`, `Perf`, `Debug`, `Net`, `Nav` (A*), `Screen`, `I18n`, `A11y`, `Plugin`, `Deploy`, `Test`, `Random`, `Grid`, `Pool`, `Octree`, `QuadTree`, `SpatialHash`, `Bitmask`, `EventQueue`, `StateMachine`, `CatalogAPI`
- `/engine/ui` — tema dark (`tokens.css`, `dark.css`), layout e 12 componentes
- `/engine/games/test3d` — **Void Runner 3D**
- `/engine/games/test2d` — **Pixel Dash 2D**
- `/engine/public` — `index.html`, `styles.css`, `main.js`

## Como executar

```bash
npm start   # Inicia servidor estático em http://localhost:3000
npm test    # Roda suite de testes unitários e auditoria da API
```

## Jogos incluídos

1. **Void Runner 3D (`▶ Play`)**: WASD para mover, Espaço para pular (coyote time), arraste o mouse ou use Q/E para orbitar a câmera. Colete orbes dourados, desvie dos sentinelas e alcance o portal verde!
2. **Pixel Dash 2D (`▶ Play 2D`)**: A/D ou ←/→ para mover, Espaço/W/↑ para pular. Plataformas móveis, inimigos patrulhando (pule sobre eles!), moedas, checkpoint, 3 camadas parallax e bandeira FIM.
