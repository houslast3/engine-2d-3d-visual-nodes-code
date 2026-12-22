# LLF Game Engine v2.0 — Referência Completa de Funções, Scripts e Visual Nodes

<img width="1915" height="909" alt="Captura de tela 2026-12-22 161537" src="https://github.com/user-attachments/assets/366a02ff-8ee7-4a26-a8bb-c742afb3c5d7" />

<img width="729" height="573" alt="Captura de tela 2026-12-22 143306" src="https://github.com/user-attachments/assets/97fb337a-1106-49ee-838d-037781604eae" />
<img width="858" height="637" alt="Captura de tela 2026-12-22 140329" src="https://github.com/user-attachments/assets/16846868-b0c3-45f2-a51d-ce6851287761" />
<img width="757" height="472" alt="Captura de tela 2026-12-22 125524" src="https://github.com/user-attachments/assets/d32ca087-9ce5-4d38-9fbd-095d0933f764" />
<img width="1210" height="827" alt="Captura de tela 2026-12-22 125517" src="https://github.com/user-attachments/assets/838a0318-8dfb-4082-8f75-1e384cf16eb8" />
<img width="684" height="483" alt="Captura de tela 2026-12-22 110227" src="https://github.com/user-attachments/assets/5fed82a3-0119-4295-a53f-ab8e062f2859" />
<img width="573" height="500" alt="Captura de tela 2026-12-22 104531" src="https://github.com/user-attachments/assets/7384d105-9b6a-464f-9346-5946ef0fe487" />



> Documento técnico gerado automaticamente a partir do código-fonte da **LLF Game Engine v2.0**.
> Ideal para enviar diretamente a outra IA (ChatGPT, Claude, Gemini etc.) ao criar jogos, scripts JS, grafos de Visual Script, áudio sintetizado, sprites, UI ou integrações SQLite/PHP.

## Resumo Quantitativo Real

- **Namespaces na API unificada (`window.NexusAPI` / `buildEngineAPI`):** 72
- **Funções / métodos executáveis catalogados:** 699
- **Tipos de Nodes no Visual Script:** 90 (em 18 categorias)
- **Presets de Áudio Synth (`window.LLFAudioSynth`):** 8
- **Backend SQLite + PHP:** 11 endpoints REST idênticos em `server.mjs` (`backend/db_cli.py`) e `backend/api.php`
- **Exportador HTML5 standalone:** `downloadStandaloneHTML()` (`engine/build/HtmlExporter.js`)

---

## 1. Prompt Base para Passar para Outra IA

Cole este bloco antes do seu pedido para outra IA:

```text
Você é um programador especialista na LLF Game Engine v2.0.
Use APENAS os namespaces de window.NexusAPI (ou parâmetros engine, scene, node, API),
os tipos de nodes do Visual Script e o sintetizador window.LLFAudioSynth listados neste documento.
Escreva JavaScript ES Module limpo (use operadores normais !==, ===, =>, <=, >=).
Se eu pedir um jogo 100% em nodes, retorne o JSON { variables, nodes, edges } usando apenas os types documentados.
```

---

## 2. Globais, Contexto de Script e Estrutura de `Node`

| Global / Parâmetro | Função |
|---|---|
| `window.NexusEngine` | Instância principal de `Engine` (`mode`, `playing`, `scenes`, `input`, `logger`, `start()`, `stop()`, `snapshot()`, `getFPS()`). |
| `window.NexusAPI` / `API` | Objeto retornado por `buildEngineAPI(engine)` contendo todos os namespaces da seção 4. |
| `window.LLFAudioSynth` | Motor Web Audio sintetizador (`play(params)`, `playPreset(name)`, `saveCustom(name, params)`, `customSounds`, `files`). |
| `engine, scene, node, API` | Injetados automaticamente pelo editor de código no botão **Aplicar na Cena**. |
| `@selected` / `@player` | Seletores especiais nos campos `node` do Visual Script. |

### Estrutura de um `Node` de Cena (`engine/scene/Node.js`)

```js
{
  id, name, type, tag, layer, visible, enabled,
  position: { x, y, z },
  rotation: { x, y, z }, // radianos
  scale: { x, y, z },
  size2d: { w, h } | null, // objetos 2D
  color: "#38bdf8",
  material: { colorHex, roughness, metalness, setColor(hex), setRoughness(v) } | null,
  collider: {
    enabled: true, isTrigger: false,
    shape: "box" | "sphere" | "cylinder" | "capsule" | "mesh",
    shape2d: "box" | "circle" | "capsule" | "polygon",
    w, h, d, radius, offsetX, offsetY, offsetZ,
    mass, restitution, friction, layer, mask
  },
  userData: {
    vx, vy, grounded, facing, animState, animTime, hp,
    spriteDataUrl, spriteFrames, collisionMask
  },
  components: []
}
```

Métodos do `Node`: `setPosition(x, y, z)`, `translate(dx, dy, dz)`, `setName(name)`, `setTag(tag)`, `setVisible(bool)`, `setEnabled(bool)`, `clone()`, `destroy()`, `getWorldPosition()`, `getDescendants()`, `removeFromParent()`.

---

## 3. Visual Script — Todos os 90 Tipos de Nodes

Formato JSON de grafo (`VisualGraph`):

```json
{
  "variables": { "pontos": 0, "vidas": 3, "estado": "jogando" },
  "nodes": [
    { "id": "vg_1", "type": "event.onStart", "x": 24, "y": 24, "params": {} },
    { "id": "vg_2", "type": "var.set", "x": 240, "y": 24, "params": { "name": "pontos", "value": "0" } }
  ],
  "edges": [
    { "id": "e_1", "fromId": "vg_1", "fromPort": "flow", "toId": "vg_2", "toPort": "flow" }
  ]
}
```

Portas suportadas: `flow`, `number`, `string`, `boolean`, `vec3`, `node`, `any`.

### Eventos (`Event`) — 8 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `event.onStart` | Ao Iniciar | — | flow | — |
| `event.onUpdate` | A Cada Frame | — | flow, dt | — |
| `event.onFixedUpdate` | Física (60Hz) | — | flow, dt | — |
| `event.onKeyDown` | Tecla Pressionada | — | flow | `key` (select: Space/KeyW/KeyA/KeyS/KeyD/KeyE/…) |
| `event.onKeyHeld` | Tecla Segurada | — | flow | `key` (select: Space/KeyW/KeyA/KeyS/KeyD/KeyE/…) |
| `event.onKeyUp` | Tecla Solta | — | flow | `key` (select: Space/KeyW/KeyA/KeyS/KeyD/KeyE/…) |
| `event.onMouseDown` | Clique do Mouse | — | flow, x, y | `button` (select: 0,Esquerdo/1,Meio/2,Direito) |
| `event.onCollision` | Ao Colidir | — | flow, other | `tagA` (text), `tagB` (text) |

### Movimento & Transform (`Transform`) — 9 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `action.setProp` | Definir Propriedade | flow, value | flow | `node` (text), `prop` (select: position.x/position.y/position.z/rotation.x/rotation.y/rotation.z/…), `op` (select: =/+=/-=/*=//=), `value` (text) |
| `action.getProp` | Ler Propriedade | node | value | `node` (text), `prop` (select: position.x/position.y/position.z/rotation.x/rotation.y/rotation.z/…) |
| `action.setPosition` | Set Position (XYZ) | flow | flow | `node` (text), `x` (number), `y` (number), `z` (number) |
| `action.move` | Mover (Translate) | flow | flow | `node` (text), `dx` (number), `dy` (number), `dz` (number) |
| `action.rotate` | Rotacionar Node | flow | flow | `node` (text), `axis` (select: x/y/z), `angle` (number) |
| `action.scale` | Escalar Node | flow | flow | `node` (text), `sx` (number), `sy` (number), `sz` (number) |
| `action.lookAt` | Olhar Para (LookAt) | flow | flow | `node` (text), `target` (text) |
| `render.setColor` | Mudar Cor | flow | flow | `node` (text), `color` (color) |
| `render.setVisible` | Visibilidade | flow | flow | `node` (text), `visible` (checkbox) |

### Variáveis & Estado (`Variables`) — 4 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `var.set` | Definir Variável | flow, value | flow | `name` (text), `value` (text) |
| `var.inc` | Somar Variável (+=) | flow | flow, value | `name` (text), `amount` (number) |
| `var.get` | Ler Variável | — | value | `name` (text) |
| `var.toggle` | Inverter Booleano | flow | flow, value | `name` (text) |

### Player (`Player`) — 8 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `player.move` | Mover Jogador | flow | flow | `dx` (number), `dy` (number) |
| `player.jump` | Pular Jogador | flow | flow | `force` (number) |
| `player.teleport` | Teleportar Jogador | flow | flow | `x` (number), `y` (number), `z` (number) |
| `action.setScore` | Adicionar Score | flow | flow | `amount` (number) |
| `game.damage` | Causar Dano | flow | flow | `node` (text), `amount` (number) |
| `game.heal` | Curar | flow | flow | `node` (text), `amount` (number) |
| `game.victory` | Vitória! | flow | flow | — |
| `game.gameOver` | Game Over | flow | flow | — |

### Input / Teclado (`Input`) — 6 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `input.isKeyDown` | Tecla Segurada? | — | pressed | `key` (select: Space/KeyW/KeyA/KeyS/KeyD/KeyE/…) |
| `input.getAxis` | Eixo Teclado (-1/1) | — | axis | `neg` (select: Space/KeyW/KeyA/KeyS/KeyD/KeyE/…), `pos` (select: Space/KeyW/KeyA/KeyS/KeyD/KeyE/…) |
| `input.mousePos` | Posição do Mouse | — | x, y | — |
| `input.isMouseDown` | Mouse Pressionado? | — | pressed | `button` (select: 0,Esquerdo/2,Direito) |
| `input.mouseDelta` | Delta do Mouse | — | dx, dy | — |
| `input.gamepadAxis` | Eixo Gamepad | — | axis | `pad` (number), `idx` (number) |

### Spawn & Prefabs (`Spawn`) — 4 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `action.spawn` | Spawnar Objeto | flow | flow, node | `kind` (select: box/sphere/cylinder/cone/torus/capsule/…), `x` (number), `y` (number), `z` (number), `color` (color) |
| `action.destroy` | Destruir Node | flow | flow | `node` (text) |
| `action.clone` | Duplicar Node | flow | flow, node | `node` (text), `offsetX` (number) |
| `action.setEnabled` | Ativar/Desativar | flow | flow | `node` (text), `enabled` (checkbox) |

### Física & Colisão (`Physics`) — 14 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `physics.setVelocity` | Definir Velocidade | flow | flow | `node` (text), `vx` (number), `vy` (number), `vz` (number) |
| `physics.addImpulse` | Aplicar Impulso | flow | flow | `node` (text), `ix` (number), `iy` (number), `iz` (number) |
| `physics.addForce` | Aplicar Força | flow | flow | `node` (text), `fx` (number), `fy` (number), `fz` (number) |
| `physics.setGravity` | Definir Gravidade | flow | flow | `y` (number) |
| `physics.explode` | Explosão Física | flow | flow | `radius` (number), `force` (number) |
| `physics.raycast` | Raycast | origin, dir | hit, dist | — |
| `physics.inputMove2D` | Mover Player (A/D/Setas) | flow | flow | `node` (text), `speed` (number) |
| `physics.jumpInput2D` | Pulo por Tecla (Espaço/W) | flow | flow | `key` (text), `jumpForce` (number), `sfx` (text) |
| `physics.gravity2D` | Aplicar Gravidade 2D | flow | flow | `node` (text), `gravity` (number) |
| `physics.collidePlatforms` | Colisão Plataformas | flow | flow | `node` (text), `tag` (text) |
| `physics.collectTag` | Coletar Itens (Moedas) | flow | flow | `tag` (text), `points` (number), `varName` (text), `sfx` (text), `color` (color) |
| `physics.enemyHit` | Dano por Inimigo (-HP) | flow | flow | `tag` (text), `damage` (number), `hpVar` (text), `knockback` (number), `sfx` (text) |
| `physics.goalTrigger` | Chegar na Meta (Vitória) | flow | flow | `tag` (text), `bonus` (number), `sfx` (text) |
| `game.checkFallDeath` | Checar Queda no Abismo | flow | flow | `maxY` (number), `hpVar` (text), `respawnX` (number), `respawnY` (number) |

### Partículas (`Particles`) — 4 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `render.spawnParticles` | Emitir Partículas | flow | flow | `color` (color), `count` (number) |
| `action.shakeCamera` | Tremer Câmera | flow | flow | `intensity` (number), `duration` (number) |
| `render.bloom` | Ajustar Bloom/PostFX | flow | flow | `enabled` (checkbox), `intensity` (number) |
| `render.clearColor` | Cor de Fundo | flow | flow | `color` (color) |

### UI & HUD (`UI`) — 4 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `ui.toast` | Notificação Toast | flow | flow | `message` (text), `type` (select: info/success/warn/error) |
| `action.log` | Console Log | flow, message | flow | `message` (text) |
| `ui.setHUD` | Alterar Título HUD | flow | flow | `text` (text) |
| `hud.syncGame` | Atualizar HUD do Jogo | flow | flow | `title` (text), `scoreVar` (text), `hpVar` (text) |

### Som & Synth (`Audio`) — 5 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `audio.playSFX` | Tocar SFX | flow | flow | `clip` (select: coin/jump/hit/win/fail) |
| `audio.setVolume` | Volume Master | flow | flow | `vol` (number) |
| `audio.stopAll` | Parar Áudios | flow | flow | — |
| `audio.synth` | Sintetizar Som (Synth) | flow | flow | `wave` (select: sine/square/sawtooth/triangle), `freq` (number), `slide` (number), `duration` (number), `gain` (number) |
| `audio.playPreset` | Tocar Preset Synth | flow | flow | `preset` (select: jump/coin/laser/explosion/powerup/hit/…) |

### Fluxo & Lógica (`Flow`) — 4 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `flow.if` | Se (If / Branch) | flow, cond | true, false | — |
| `flow.sequence` | Sequência (1→2) | flow | out1, out2 | — |
| `flow.repeat` | Repetir N Vezes | flow | loop, done | `count` (number) |
| `flow.wait` | Aguardar (ms) | flow | flow | `ms` (number) |

### Condições (`Condition`) — 4 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `cond.compare` | Comparar (A op B) | a, b | result | `a` (text), `op` (select: ==/!=/>/</>=/<=), `b` (text) |
| `cond.and` | E (AND) | a, b | result | — |
| `cond.or` | OU (OR) | a, b | result | — |
| `cond.not` | NÃO (NOT) | a | result | — |

### Matemática (`Math`) — 5 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `math.op` | Operação (A op B) | a, b | result | `a` (number), `op` (select: +/-/*///%/^), `b` (number) |
| `math.func` | Função Math | x | result | `fn` (select: sin/cos/tan/abs/sqrt/floor/…), `x` (number) |
| `math.random` | Aleatório [min, max] | — | value | `min` (number), `max` (number) |
| `math.clamp` | Clamp | v | result | `min` (number), `max` (number) |
| `math.lerp` | Lerp | a, b, t | result | `t` (number) |

### Desenho (Draw) (`Draw`) — 3 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `draw.circle` | Draw.circle() | flow | flow | `x` (number), `y` (number), `r` (number), `color` (color) |
| `draw.rect` | Draw.rect() | flow | flow | `x` (number), `y` (number), `w` (number), `h` (number), `color` (color) |
| `draw.text` | Draw.text() | flow | flow | `text` (text), `x` (number), `y` (number), `color` (color) |

### IA & Patrulha (`AI`) — 3 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `ai.findPath` | Buscar Caminho A* | from, to | path | — |
| `ai.wander` | Patrulhar Node | flow | flow | `node` (text), `radius` (number) |
| `ai.patrolRange` | Patrulha Inimigo (A↔B) | flow | flow | `tag` (text), `speed` (number), `range` (number) |

### Sprite & Animação (`Sprite`) — 3 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `sprite.autoState` | Auto Animação (Idle/Run/Jump) | flow | flow | `node` (text), `idle` (text), `run` (text), `jump` (text) |
| `sprite.playAnim` | Tocar Animação Sprite | flow | flow | `node` (text), `anim` (text), `fps` (number) |
| `sprite.setFlip` | Espelhar Sprite (Flip) | flow | flow | `node` (text), `flipX` (checkbox) |

### Câmera & Cena (`Camera`) — 1 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `camera.follow2D` | Câmera Seguir Player | flow | flow | `node` (text), `smooth` (number), `offsetX` (number) |

### Engine API (1000+) (`API`) — 1 nodes

| `type` | Nome na UI | Entradas | Saídas | Parâmetros (`params`) |
|---|---|---|---|---|
| `api.call` | Chamar API (1000+) | flow | flow, result | `namespace` (select: Engine/Vec2/Vec3/Matrix4/Quat/Color/…), `method` (text), `args` (text) |

---

## 4. API Unificada da Engine (`window.NexusAPI` — 699 funções)

### `API.A11y` (13)

```text
A11y.setHighContrast()  |  A11y.setReducedMotion()  |  A11y.setScreenReader()  |  A11y.setFontSize()
A11y.setSubtitles()  |  A11y.setSubtitleSource()  |  A11y.setColorBlindMode()  |  A11y.setRemapKeys()
A11y.setStickyKeys()  |  A11y.setSlowMode()  |  A11y.setNarration()  |  A11y.describeNode()
A11y.focusNode()
```

### `API.AABB` (1)

```text
AABB.AABB()
```

### `API.AIConnector` (3)

```text
AIConnector.engine.loop.onFixedUpdate()  |  AIConnector.engine.loop.onUpdate()  |  AIConnector.engine.loop.onRender()
```

### `API.AnimationClip` (1)

```text
AnimationClip.AnimationClip()
```

### `API.AnimationMixer` (1)

```text
AnimationMixer.AnimationMixer()
```

### `API.Animator` (1)

```text
Animator.Animator()
```

### `API.Assets` (2)

```text
Assets.dragging.get()  |  Assets.dragging.set()
```

### `API.Bitmask` (8)

```text
Bitmask.create()  |  Bitmask.set()  |  Bitmask.clear()  |  Bitmask.test()
Bitmask.and()  |  Bitmask.or()  |  Bitmask.xor()  |  Bitmask.not()
```

### `API.Camera` (1)

```text
Camera.Camera()
```

### `API.CharacterController` (1)

```text
CharacterController.CharacterController()
```

### `API.Collider` (1)

```text
Collider.Collider()
```

### `API.Collider2D` (1)

```text
Collider2D.Collider2D()
```

### `API.Color` (1)

```text
Color.Color()
```

### `API.Constraint` (1)

```text
Constraint.Constraint()
```

### `API.Debug` (16)

```text
Debug.drawLine()  |  Debug.drawBox()  |  Debug.drawSphere()  |  Debug.drawRay()
Debug.drawFrustum()  |  Debug.drawText()  |  Debug.drawGrid()  |  Debug.drawAxes()
Debug.watch()  |  Debug.inspect()  |  Debug.trace()  |  Debug.breakOn()
Debug.step()  |  Debug.continue()  |  Debug.setBreakpoint()  |  Debug.clearBreakpoints()
```

### `API.Decal` (4)

```text
Decal.create()  |  Decal.project()  |  Decal.fade()  |  Decal.remove()
```

### `API.Deploy` (20)

```text
Deploy.exportWeb()  |  Deploy.exportDesktop()  |  Deploy.exportMobile()  |  Deploy.exportPWA()
Deploy.exportWASM()  |  Deploy.exportZip()  |  Deploy.minify()  |  Deploy.treeShake()
Deploy.bundle()  |  Deploy.hashAssets()  |  Deploy.generateSW()  |  Deploy.generateManifest()
Deploy.generateIcons()  |  Deploy.splitChunks()  |  Deploy.prefetch()  |  Deploy.preload()
Deploy.cdnBase()  |  Deploy.setEnv()  |  Deploy.preview()  |  Deploy.publish()
```

### `API.Draw` (123)

```text
Draw.setContext()  |  Draw.getContext()  |  Draw.clear()  |  Draw.point()
Draw.line()  |  Draw.dashedLine()  |  Draw.polyline()  |  Draw.polygon()
Draw.rect()  |  Draw.rectRounded()  |  Draw.circle()  |  Draw.ellipse()
Draw.arc()  |  Draw.pie()  |  Draw.sector()  |  Draw.ring()
Draw.star()  |  Draw.triangle()  |  Draw.quad()  |  Draw.regularPolygon()
Draw.spiral()  |  Draw.grid()  |  Draw.cross()  |  Draw.cloud()
Draw.lightningPath()  |  Draw.mountain()  |  Draw.tree()  |  Draw.pineTree()
Draw.bush()  |  Draw.flower()  |  Draw.grass()  |  Draw.star5()
Draw.star6()  |  Draw.crystal()  |  Draw.flame()  |  Draw.drop()
Draw.leaf()  |  Draw.feather()  |  Draw.fish()  |  Draw.bird()
Draw.house()  |  Draw.castle()  |  Draw.tower()  |  Draw.bezier2()
Draw.bezier3()  |  Draw.catmullRom()  |  Draw.bspline()  |  Draw.path()
Draw.curve()  |  Draw.smoothPath()  |  Draw.arcPath()  |  Draw.wave()
Draw.sineWave()  |  Draw.rose()  |  Draw.lissajous()  |  Draw.heart()
Draw.heartPath()  |  Draw.infinity()  |  Draw.mobius()  |  Draw.rose3D()
Draw.hypotrochoid()  |  Draw.epitrochoid()  |  Draw.spirograph()  |  Draw.text()
Draw.textOutlined()  |  Draw.textGradient()  |  Draw.textShadow()  |  Draw.textPath()
Draw.textVertical()  |  Draw.textWave()  |  Draw.textGlitch()  |  Draw.textMultiline()
Draw.textRun()  |  Draw.measureText()  |  Draw.measureMultiline()  |  Draw.fitText()
Draw.wrapText()  |  Draw.truncateText()  |  Draw.pattern.stripes()  |  Draw.pattern.checks()
Draw.pattern.dots()  |  Draw.pattern.zigzag()  |  Draw.pattern.waves()  |  Draw.pattern.hex()
Draw.pattern.triangles()  |  Draw.pattern.brick()  |  Draw.pattern.marble()  |  Draw.pattern.wood()
Draw.pattern.terrain()  |  Draw.pattern.clouds()  |  Draw.pattern.noise()  |  Draw.pattern.weave()
Draw.pattern.argyle()  |  Draw.fractal.mandelbrot()  |  Draw.fractal.julia()  |  Draw.fractal.sierpinski()
Draw.fractal.koch()  |  Draw.fractal.dragon()  |  Draw.fractal.tree()  |  Draw.fractal.fern()
Draw.fractal.leaf()  |  Draw.fractal.barnsley()  |  Draw.fractal.lsystem()  |  Draw.fractal.terrain()
Draw.fractal.cloud()  |  Draw.fractal.plant()  |  Draw.fractal.coral()  |  Draw.fractal.spiral()
Draw.fractal.carpet()  |  Draw.fractal.circle()  |  Draw.fractal.hexaflake()  |  Draw.fractal.arrowhead()
Draw.fractal.peano()  |  Draw.chart.bar()  |  Draw.chart.line()  |  Draw.chart.pie()
Draw.chart.donut()  |  Draw.chart.scatter()  |  Draw.chart.radar()  |  Draw.chart.candlestick()
Draw.chart.heatmap()  |  Draw.chart.treemap()  |  Draw.chart.gauge()
```

### `API.Draw3D` (10)

```text
Draw3D.line()  |  Draw3D.polyline()  |  Draw3D.triangle()  |  Draw3D.quad()
Draw3D.box()  |  Draw3D.sphere()  |  Draw3D.cylinder()  |  Draw3D.cone()
Draw3D.arrow()  |  Draw3D.grid()
```

### `API.Ease` (8)

```text
Ease.linear()  |  Ease.quadIn()  |  Ease.quadOut()  |  Ease.cubicInOut()
Ease.elastic()  |  Ease.bounce()  |  Ease.back()  |  Ease.expo()
```

### `API.Engine` (1)

```text
Engine.Engine()
```

### `API.Euler` (1)

```text
Euler.Euler()
```

### `API.EventQueue` (5)

```text
EventQueue.create()  |  EventQueue.push()  |  EventQueue.process()  |  EventQueue.size()
EventQueue.clear()
```

### `API.Frustum` (1)

```text
Frustum.Frustum()
```

### `API.Game` (49)

```text
Game.spawn()  |  Game.destroy()  |  Game.findByName()  |  Game.findByTag()
Game.getPlayer()  |  Game.setPlayer()  |  Game.getCamera()  |  Game.setCamera()
Game.getScene()  |  Game.loadScene()  |  Game.restartScene()  |  Game.pauseScene()
Game.resumeScene()  |  Game.getScore()  |  Game.setScore()  |  Game.addScore()
Game.getLives()  |  Game.setLives()  |  Game.loseLife()  |  Game.getLevel()
Game.nextLevel()  |  Game.prevLevel()  |  Game.checkpoint()  |  Game.respawn()
Game.gameOver()  |  Game.victory()  |  Game.onGameOver()  |  Game.onVictory()
Game.onScoreChange()  |  Game.onLifeLost()  |  Game.onLevelStart()  |  Game.getInventory()
Game.addItem()  |  Game.removeItem()  |  Game.hasItem()  |  Game.getQuests()
Game.addQuest()  |  Game.completeQuest()  |  Game.getDialogue()  |  Game.startDialogue()
Game.nextDialogue()  |  Game.chooseDialogue()  |  Game.getAIPath()  |  Game.moveTo()
Game.attack()  |  Game.damage()  |  Game.heal()  |  Game.spawnEnemy()
Game.spawnItem()
```

### `API.Grid` (10)

```text
Grid.create()  |  Grid.set()  |  Grid.get()  |  Grid.neighbors()
Grid.forEach()  |  Grid.findPath()  |  Grid.toWorld()  |  Grid.fromWorld()
Grid.resize()  |  Grid.clear()
```

### `API.I18n` (7)

```text
I18n.setLocale()  |  I18n.get()  |  I18n.set()  |  I18n.format()
I18n.onChange()  |  I18n.listLocales()  |  I18n.autoDetect()
```

### `API.IKChain` (1)

```text
IKChain.IKChain()
```

### `API.Input` (8)

```text
Input.vr.getControllers()  |  Input.vr.getPose()  |  Input.vr.getHaptics()  |  Input.xr.startSession()
Input.xr.endSession()  |  Input.xr.isSupported()  |  Input.haptics.supported()  |  Input.haptics.vibrate()
```

### `API.Light` (5)

```text
Light.ambient()  |  Light.directional()  |  Light.point()  |  Light.spot()
Light.hemisphere()
```

### `API.Material` (1)

```text
Material.Material()
```

### `API.MathUtils` (10)

```text
MathUtils.clamp()  |  MathUtils.lerp()  |  MathUtils.smoothstep()  |  MathUtils.mapRange()
MathUtils.randomRange()  |  MathUtils.randomInt()  |  MathUtils.damp()  |  MathUtils.wrap()
MathUtils.degToRad()  |  MathUtils.radToDeg()
```

### `API.Matrix4` (1)

```text
Matrix4.Matrix4()
```

### `API.Mesh` (39)

```text
Mesh.box()  |  Mesh.sphere()  |  Mesh.cylinder()  |  Mesh.cone()
Mesh.plane()  |  Mesh.torus()  |  Mesh.capsule()  |  Mesh.icosahedron()
Mesh.dodecahedron()  |  Mesh.tetrahedron()  |  Mesh.octahedron()  |  Mesh.skybox()
Mesh.sprite()  |  Mesh.merge()  |  Mesh.transform()  |  Mesh.fromOBJ()
Mesh.extrude()  |  Mesh.lathe()  |  Mesh.tube()  |  Mesh.ribbon()
Mesh.lines()  |  Mesh.points()  |  Mesh.text3D()  |  Mesh.terrain()
Mesh.water()  |  Mesh.fromGLTF()  |  Mesh.clone()  |  Mesh.computeNormals()
Mesh.computeTangents()  |  Mesh.computeBoundingBox()  |  Mesh.computeBoundingSphere()  |  Mesh.setAttribute()
Mesh.setIndex()  |  Mesh.getAttribute()  |  Mesh.getIndex()  |  Mesh.setDrawMode()
Mesh.setInstanced()  |  Mesh.setInstanceData()  |  Mesh.dispose()
```

### `API.Nav` (20)

```text
Nav.createGrid()  |  Nav.setBlocked()  |  Nav.getNeighbors()  |  Nav.cost()
Nav.findPath()  |  Nav.findPathSmooth()  |  Nav.setHeuristic()  |  Nav.setAgentRadius()
Nav.setAgentHeight()  |  Nav.flee()  |  Nav.wander()  |  Nav.followPath()
Nav.steerSeek()  |  Nav.steerFlee()  |  Nav.steerArrive()  |  Nav.steerSeparation()
Nav.steerAlign()  |  Nav.steerCohesion()  |  Nav.setFlowField()  |  Nav.sampleFlow()
```

### `API.Net` (30)

```text
Net.connect()  |  Net.disconnect()  |  Net.send()  |  Net.on()
Net.off()  |  Net.getLatency()  |  Net.getPeers()  |  Net.broadcast()
Net.sendTo()  |  Net.setReliable()  |  Net.setOrdered()  |  Net.getState()
Net.setInterpolation()  |  Net.setPrediction()  |  Net.setReconciliation()  |  Net.syncNode()
Net.syncTransform()  |  Net.syncVariable()  |  Net.onSync()  |  Net.createRoom()
Net.joinRoom()  |  Net.leaveRoom()  |  Net.listRooms()  |  Net.setMaxPeers()
Net.setMetadata()  |  Net.setAuth()  |  Net.reconnect()  |  Net.onError()
Net.onClose()  |  Net.stats()
```

### `API.Node` (1)

```text
Node.Node()
```

### `API.Noise` (5)

```text
Noise.perlin()  |  Noise.simplex()  |  Noise.value()  |  Noise.fbm()
Noise.worley()
```

### `API.Octree` (5)

```text
Octree.create()  |  Octree.insert()  |  Octree.remove()  |  Octree.query()
Octree.clear()
```

### `API.Particles` (1)

```text
Particles.Particles()
```

### `API.Perf` (14)

```text
Perf.startProfiling()  |  Perf.stopProfiling()  |  Perf.getReport()  |  Perf.measure()
Perf.getFPS()  |  Perf.getFrameTime()  |  Perf.getDrawCalls()  |  Perf.getTriangles()
Perf.getVertices()  |  Perf.getMemory()  |  Perf.getGPUTime()  |  Perf.getCPUTime()
Perf.setBudget()  |  Perf.enableOverlay()
```

### `API.Physics` (1)

```text
Physics.Physics()
```

### `API.Physics2D` (1)

```text
Physics2D.Physics2D()
```

### `API.Plugin` (20)

```text
Plugin.load()  |  Plugin.unload()  |  Plugin.register()  |  Plugin.list()
Plugin.enable()  |  Plugin.disable()  |  Plugin.hotReload()  |  Plugin.getInfo()
Plugin.call()  |  Plugin.on()  |  Plugin.emit()  |  Plugin.request()
Plugin.grant()  |  Plugin.revoke()  |  Plugin.audit()  |  Plugin.sandbox()
Plugin.vet()  |  Plugin.sign()  |  Plugin.verify()  |  Plugin.docs()
```

### `API.Pool` (7)

```text
Pool.create()  |  Pool.acquire()  |  Pool.release()  |  Pool.size()
Pool.clear()  |  Pool.prewarm()  |  Pool.stats()
```

### `API.QuadTree` (4)

```text
QuadTree.create()  |  QuadTree.insert()  |  QuadTree.query()  |  QuadTree.clear()
```

### `API.Quat` (1)

```text
Quat.Quat()
```

### `API.Random` (10)

```text
Random.seed()  |  Random.float()  |  Random.int()  |  Random.pick()
Random.shuffle()  |  Random.weighted()  |  Random.gauss()  |  Random.uuid()
Random.name()  |  Random.color()
```

### `API.Ray` (1)

```text
Ray.Ray()
```

### `API.Raycast` (4)

```text
Raycast.bindWorld()  |  Raycast.cast()  |  Raycast.castAll()  |  Raycast.fromScreen()
```

### `API.Renderer` (1)

```text
Renderer.Renderer()
```

### `API.Rigidbody` (1)

```text
Rigidbody.Rigidbody()
```

### `API.Rigidbody2D` (1)

```text
Rigidbody2D.Rigidbody2D()
```

### `API.Save` (18)

```text
Save.toLocalStorage()  |  Save.fromLocalStorage()  |  Save.toIndexedDB()  |  Save.fromIndexedDB()
Save.toFile()  |  Save.fromFile()  |  Save.toClipboard()  |  Save.fromClipboard()
Save.autoSave()  |  Save.autoLoad()  |  Save.snapshot()  |  Save.restore()
Save.compress()  |  Save.decompress()  |  Save.encrypt()  |  Save.decrypt()
Save.version()  |  Save.migrate()
```

### `API.Scene` (1)

```text
Scene.Scene()
```

### `API.Screen` (30)

```text
Screen.getWidth()  |  Screen.getHeight()  |  Screen.getAspect()  |  Screen.setResolution()
Screen.setFullscreen()  |  Screen.setQuality()  |  Screen.setVSync()  |  Screen.setMaxFPS()
Screen.setLetterbox()  |  Screen.setSafezone()  |  Screen.captureFrame()  |  Screen.record()
Screen.recordGIF()  |  Screen.takeScreenshot()  |  Screen.drawOverlay()  |  Screen.setCursor()
Screen.hideCursor()  |  Screen.showCursor()  |  Screen.setBrightness()  |  Screen.setGamma()
Screen.setExposure()  |  Screen.setContrast()  |  Screen.setSaturation()  |  Screen.setHue()
Screen.setInvert()  |  Screen.setSepia()  |  Screen.setGrayscale()  |  Screen.setBlur()
Screen.setSharpen()  |  Screen.setSharpen2()
```

### `API.Script` (11)

```text
Script.compile()  |  Script.run()  |  Script.register()  |  Script.unregister()
Script.hotReload()  |  Script.getErrors()  |  Script.setContext()  |  Script.on()
Script.lifecycle.onCreate()  |  Script.lifecycle.onUpdate()  |  Script.lifecycle.onDestroy()
```

### `API.ShaderLib` (8)

```text
ShaderLib.get()  |  ShaderLib.register()  |  ShaderLib.compile()  |  ShaderLib.getCompiled()
ShaderLib.use()  |  ShaderLib.setUniform()  |  ShaderLib.dispose()  |  ShaderLib.hotReload()
```

### `API.SpatialHash` (4)

```text
SpatialHash.create()  |  SpatialHash.insert()  |  SpatialHash.query()  |  SpatialHash.clear()
```

### `API.Sphere` (1)

```text
Sphere.Sphere()
```

### `API.StateMachine` (7)

```text
StateMachine.create()  |  StateMachine.add()  |  StateMachine.go()  |  StateMachine.current()
StateMachine.onEnter()  |  StateMachine.onExit()  |  StateMachine.onUpdate()
```

### `API.Test` (20)

```text
Test.describe()  |  Test.it()  |  Test.expect()  |  Test.assertEqual()
Test.assertClose()  |  Test.assertThrows()  |  Test.mock()  |  Test.spy()
Test.snapshot()  |  Test.cover()  |  Test.run()  |  Test.report()
Test.watch()  |  Test.bench()  |  Test.seed()  |  Test.random()
Test.fakeTime()  |  Test.advanceTime()  |  Test.reset()  |  Test.ci()
```

### `API.Texture` (1)

```text
Texture.Texture()
```

### `API.Timeline` (1)

```text
Timeline.Timeline()
```

### `API.Trail` (5)

```text
Trail.create()  |  Trail.setColor()  |  Trail.setTexture()  |  Trail.setEmit()
Trail.clear()
```

### `API.Tween` (11)

```text
Tween.to()  |  Tween.from()  |  Tween.fromTo()  |  Tween.delay()
Tween.yoyo()  |  Tween.repeat()  |  Tween.onUpdate()  |  Tween.onComplete()
Tween.cancel()  |  Tween.killAll()  |  Tween.updateAll()
```

### `API.UI` (50)

```text
UI.createRoot()  |  UI.panel()  |  UI.button()  |  UI.label()
UI.input()  |  UI.slider()  |  UI.toggle()  |  UI.dropdown()
UI.image()  |  UI.progress()  |  UI.list()  |  UI.tabs()
UI.grid()  |  UI.flex()  |  UI.stack()  |  UI.modal()
UI.toast()  |  UI.tooltip()  |  UI.menu()  |  UI.contextMenu()
UI.colorPicker()  |  UI.numberDrag()  |  UI.vector3()  |  UI.assetSlot()
UI.search()  |  UI.hierarchy()  |  UI.inspector()  |  UI.timeline()
UI.graphEditor()  |  UI.codeEditor()  |  UI.canvas()  |  UI.split()
UI.dock()  |  UI.statusBar()  |  UI.menuBar()  |  UI.toolbar()
UI.console()  |  UI.loading()  |  UI.errorOverlay()  |  UI.confirm()
UI.prompt()  |  UI.alert()  |  UI.theme.dark()  |  UI.theme.light()
UI.theme.custom()  |  UI.scale()  |  UI.focus()  |  UI.blur()
UI.undo()  |  UI.redo()
```

### `API.Utils` (33)

```text
Utils.uuid()  |  Utils.hash()  |  Utils.debounce()  |  Utils.throttle()
Utils.raf()  |  Utils.nextFrame()  |  Utils.sleep()  |  Utils.deepClone()
Utils.deepEqual()  |  Utils.merge()  |  Utils.formatBytes()  |  Utils.formatTime()
Utils.isMobile()  |  Utils.isTouch()  |  Utils.getGPUInfo()  |  Utils.getMemoryInfo()
Utils.getDevicePixelRatio()  |  Utils.fullscreen()  |  Utils.exitFullscreen()  |  Utils.lockOrientation()
Utils.vibrate()  |  Utils.share()  |  Utils.openURL()  |  Utils.copyText()
Utils.paste()  |  Utils.download()  |  Utils.upload()  |  Utils.log()
Utils.warn()  |  Utils.error()  |  Utils.assert()  |  Utils.profiler.start()
Utils.profiler.end()
```

### `API.Vec2` (1)

```text
Vec2.Vec2()
```

### `API.Vec3` (1)

```text
Vec3.Vec3()
```

### `API.Vec4` (1)

```text
Vec4.Vec4()
```

### `API.VFX` (11)

```text
VFX.lightning()  |  VFX.explosion()  |  VFX.smoke()  |  VFX.fire()
VFX.rain()  |  VFX.snow()  |  VFX.fog()  |  VFX.godRays()
VFX.distortion()  |  VFX.chromatic()  |  VFX.glitch()
```

---

## 5. Sintetizador de Áudio (`window.LLFAudioSynth`)

```js
window.LLFAudioSynth.playPreset("coin"); // jump | coin | laser | explosion | powerup | hit | click | victory
window.LLFAudioSynth.play({
  wave: "square", freq: 440, slide: 220, duration: 0.2, gain: 0.18,
  attack: 0.005, decay: 0.05, sustain: 0.5, release: 0.08,
  cutoff: 4200, q: 1, lfoRate: 0, lfoDepth: 0, noise: 0, delay: 0
});
window.LLFAudioSynth.saveCustom("meu_tiro", { wave: "sawtooth", freq: 900, slide: -650, duration: 0.18 });
```

| Preset | Onda | Freq (Hz) | Slide | Dur (s) | Filtro Hz | Noise | Delay |
|---|---|---|---|---|---|---|---|
| `jump` | square | 260 | 420 | 0.22 | 4200 | 0 | 0 |
| `coin` | sine | 988 | 330 | 0.24 | 9000 | 0 | 0.15 |
| `laser` | sawtooth | 880 | -680 | 0.2 | 5200 | 0.08 | 0.12 |
| `explosion` | sawtooth | 120 | -95 | 0.55 | 900 | 0.85 | 0.2 |
| `powerup` | triangle | 330 | 560 | 0.42 | 7000 | 0 | 0.18 |
| `hit` | square | 190 | -120 | 0.14 | 1600 | 0.45 | 0 |
| `click` | sine | 660 | 120 | 0.06 | 6000 | 0 | 0 |
| `victory` | triangle | 523 | 523 | 0.65 | 8000 | 0 | 0.25 |

---

## 6. Módulos de Jogos, Estúdios e Exportação

| Módulo | Arquivo | Funções Exportadas Principais |
|---|---|---|
| Jogo 100% Nodes | `engine/scripting/NodeGames.js` | `buildNodeJumperGraph(graph)`, `createNodeJumperScene()`, `startNodeJumperGame(engine, api, graph, onHUD, onLog, onVars)` |
| Pixel Dash 2D | `engine/games/test2d/index.js` | `create2DNode(type, name, x, y, w, h, opts)`, `startPixelDash2D(engine, api, onHUD, editorBridge)` |
| Void Runner 3D | `engine/games/test3d/index.js` | `startVoidRunner3D(engine, api, onHUD, editorBridge)` |
| Exportador HTML5 | `engine/build/HtmlExporter.js` | `buildStandaloneHTML({ title, mode, scene, uiHTML, graph, customSounds })`, `downloadStandaloneHTML(opts)` |
| Sprite & Tiles Studio | `engine/ui/components/SpriteEditor.js` | `createSpriteEditor(onApplyToNode, onNotify)` — pixel art, Onion Skin, Tile Slicer por linha, máscara de colisão |
| Áudio Studio | `engine/ui/components/AudioStudio.js` | `createAudioStudio(onNotify)`, `SYNTH_PRESETS` — Web Audio synth, upload local, Freesound API v2 |
| UI Screen Builder | `engine/ui/components/UIBuilder.js` | `createUIBuilder(overlayEl, opts)` — 14 widgets HTML, presets, `exportHTML()` |
| ViewCube 3D | `engine/ui/components/ViewCube.js` | `createViewCube(onSnapView)` — `FRENTE`, `TRÁS`, `ESQ`, `DIR`, `TOPO`, `BASE`, `ISO` |
| Ícones & Logo LLF | `engine/ui/icons.js` | `LLF_LOGO_SVG`, `icon(name, size, cls)`, `setBtnIcon(btn, iconName, label, size)` |

---

## 7. Exemplos de Scripts Prontos (Aplicar na Cena)

```js
// 1) Mover objeto selecionado e tocar som sintetizado
if (node) {
  node.translate(20, 0, 0);
  window.LLFAudioSynth?.playPreset("jump");
}

// 2) Definir colisor circular/esférico como Trigger
if (node) {
  node.collider = { enabled: true, isTrigger: true, shape: "sphere", shape2d: "circle", radius: 18 };
}

// 3) Pontuar e registrar no log
API.Game.addScore(50);
engine.logger.info("Pontos: " + API.Game.getScore());

// 4) Desenhar fractal no Draw Lab
const ctx = document.getElementById("draw-lab-canvas")?.getContext("2d");
if (ctx) {
  API.Draw.setContext(ctx);
  API.Draw.clear("#070a12", 760, 420);
  API.Draw.fractal.tree(380, 390, 90, 7, 0.44, "#22c55e");
}
```

---

## 8. API REST SQLite / PHP (`server.mjs` + `backend/db_cli.py` + `backend/api.php`)

| Método | Rota | Auth | Função |
|---|---|---|---|
| `POST` | `/api/register` | — | Cria usuário (`{ username, email, password, display_name }`) -> `{ token, user }` |
| `POST` | `/api/login` | — | Autentica (`{ login, password }`) -> `{ token, user }` |
| `POST` | `/api/logout` | Bearer | Encerra sessão |
| `GET` | `/api/me` | Bearer | Usuário autenticado |
| `GET` | `/api/public-games?q=&mode=` | — | Lista jogos públicos (`2d`, `3d`, `nodes`) |
| `GET` | `/api/games` | Bearer | Lista jogos do usuário (com `edit_token` e `edit_url`) |
| `POST` | `/api/games` | Bearer | Salva novo jogo (`{ title, description, mode, is_public, data }`) |
| `PUT` | `/api/games/:id` | Bearer ou `edit_token` | Atualiza jogo / visibilidade pública / `data` |
| `DELETE` | `/api/games/:id` | Bearer (dono) | Exclui jogo |
| `GET` | `/api/play/:slug` | — | Carrega jogo compartilhável e incrementa `plays` |
| `GET` | `/api/edit/:editToken` | — | Carrega jogo pelo link editável |

Páginas web servidas:
- `/` (ou `/studio`) — IDE completa da **LLF Game Engine**
- `/home.html` — Portal inicial, Login/Cadastro, **Meus Jogos** e destaques públicos
- `/gallery.html` — Galeria pública com busca e filtro
- `/play.html?id=<slug>` — Player standalone compartilhável
