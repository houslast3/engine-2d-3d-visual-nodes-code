// file: engine/scripting/NodeExecutor.js
// Executor topológico real para o VisualGraph — executa position.x, variáveis,
// teclado, mouse, spawn/destroy, partículas, UI, áudio e chamadas universais API (1000+).

function resolveTarget(ref, ctx) {
  const scene = ctx.scene;
  if (!scene) return null;
  if (!ref || ref === '@selected') return ctx.selectedNode || scene.findByTag?.('player')?.[0] || scene.root?.children?.[0] || null;
  if (ref === '@player') return scene.findByTag?.('player')?.[0] || scene.find?.('PixelPlayer') || scene.find?.('VoidRunnerPlayer') || null;
  return scene.find?.(ref) || scene.findByTag?.(ref)?.[0] || null;
}

function getNested(obj, path) {
  return String(path).split('.').reduce((acc, k) => (acc == null ? undefined : acc[k]), obj);
}

function setNestedWithOp(obj, path, op, rawVal) {
  const parts = String(path).split('.');
  const last = parts.pop();
  const target = parts.reduce((acc, k) => {
    if (acc[k] === undefined || acc[k] === null) acc[k] = {};
    return acc[k];
  }, obj);
  if (!target) return;
  const num = Number(rawVal);
  const val = rawVal === 'true' ? true : rawVal === 'false' ? false : (!Number.isNaN(num) && String(rawVal).trim() !== '' ? num : rawVal);
  const cur = target[last] ?? 0;
  if (op === '+=') target[last] = (typeof cur === 'number' ? cur : 0) + Number(val || 0);
  else if (op === '-=') target[last] = (typeof cur === 'number' ? cur : 0) - Number(val || 0);
  else if (op === '*=') target[last] = (typeof cur === 'number' ? cur : 0) * Number(val || 1);
  else if (op === '/=') target[last] = (typeof cur === 'number' ? cur : 0) / (Number(val) || 1);
  else target[last] = val;
  if (obj.transform) obj.transform.dirty = true;
}

export class NodeExecutor {
  constructor(registry = null) {
    this.registry = registry;
  }

  /**
   * Executa nós disparados por um evento específico.
   * @param {import('./VisualGraph.js').VisualGraph} graph
   * @param {string} eventType
   * @param {object} context
   */
  execute(graph, eventType = 'event.onStart', context = {}) {
    if (!graph) return { executed: 0 };
    if (!graph.variables) graph.variables = {};
    const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
    const starts = graph.nodes.filter((n) => {
      if (n.type !== eventType) return false;
      if ((eventType === 'event.onKeyDown' || eventType === 'event.onKeyHeld' || eventType === 'event.onKeyUp') && context?.key) {
        return !n.params?.key || n.params.key === context.key;
      }
      return true;
    });
    let executed = 0;

    const evalValue = (valRef, vars) => {
      if (typeof valRef === 'string' && valRef in vars) return vars[valRef];
      const n = Number(valRef);
      return !Number.isNaN(n) && String(valRef).trim() !== '' ? n : valRef;
    };

    const evalCondition = (node) => {
      const p = node.params || {};
      if (node.type === 'cond.compare') {
        const a = evalValue(p.a, graph.variables);
        const b = evalValue(p.b, graph.variables);
        switch (p.op) {
          case '==': return a == b;
          case '!=': return a != b;
          case '>': return Number(a) > Number(b);
          case '<': return Number(a) < Number(b);
          case '>=': return Number(a) >= Number(b);
          case '<=': return Number(a) <= Number(b);
          default: return Boolean(a);
        }
      }
      if (node.type === 'input.isKeyDown') return Boolean(context.api?.Input?.keyboard?.isDown?.(p.key));
      if (node.type === 'input.isMouseDown') return Boolean(context.api?.Input?.mouse?.isDown?.(Number(p.button || 0)));
      return true;
    };

    const step = (node, visited = new Set(), depth = 0) => {
      if (!node || visited.has(node.id) || depth > 64) return;
      visited.add(node.id);
      const branch = this._runNode(node, graph, context, nodeById, evalCondition, evalValue);
      executed++;

      if (node.type === 'flow.wait') {
        const ms = Number(node.params?.ms ?? 500);
        const nextEdges = graph.edges.filter((e) => e.fromId === node.id);
        setTimeout(() => {
          for (const edge of nextEdges) step(nodeById.get(edge.toId), new Set(visited), depth + 1);
        }, ms);
        return;
      }

      if (node.type === 'flow.repeat') {
        const count = Math.min(20, Math.max(1, Number(node.params?.count ?? 3)));
        const loopEdges = graph.edges.filter((e) => e.fromId === node.id && e.fromPort === 'loop');
        const doneEdges = graph.edges.filter((e) => e.fromId === node.id && e.fromPort === 'done');
        for (let i = 0; i < count; i++) {
          for (const e of loopEdges) step(nodeById.get(e.toId), new Set(visited), depth + 1);
        }
        for (const e of doneEdges) step(nodeById.get(e.toId), new Set(visited), depth + 1);
        return;
      }

      const outgoing = graph.edges.filter((e) => e.fromId === node.id);
      for (const edge of outgoing) {
        if (branch && edge.fromPort !== branch) continue;
        step(nodeById.get(edge.toId), visited, depth + 1);
      }
    };

    for (const s of starts) {
      if (eventType === 'event.onKeyDown' || eventType === 'event.onKeyHeld' || eventType === 'event.onKeyUp') {
        if (context.key && s.params?.key && s.params.key !== context.key) continue;
      }
      step(s, new Set(), 0);
    }
    return { executed };
  }

  _runNode(node, graph, ctx, nodeById, evalCondition, evalValue) {
    const p = node.params || {};
    const scene = ctx.scene;
    const api = ctx.api;
    const dt = ctx.dt || (1 / 60);

    switch (node.type) {
      case 'action.setProp': {
        const target = resolveTarget(p.node, ctx);
        if (!target) return null;
        const val = evalValue(p.value, graph.variables);
        if (p.prop === 'color' && target.material) target.material.setColor(val);
        else setNestedWithOp(target, p.prop || 'position.x', p.op || '+=', val);
        ctx.onSceneMutated?.(target);
        return null;
      }
      case 'action.setPosition': {
        const target = resolveTarget(p.node, ctx);
        if (target) { target.setPosition(Number(p.x ?? 0), Number(p.y ?? 0), Number(p.z ?? 0)); ctx.onSceneMutated?.(target); }
        return null;
      }
      case 'action.move': {
        const target = resolveTarget(p.node, ctx);
        if (target) { target.translate(Number(p.dx ?? 0), Number(p.dy ?? 0), Number(p.dz ?? 0)); ctx.onSceneMutated?.(target); }
        return null;
      }
      case 'action.rotate': {
        const target = resolveTarget(p.node, ctx);
        if (target) { target.rotate(p.axis || 'y', Number(p.angle ?? 0.05)); ctx.onSceneMutated?.(target); }
        return null;
      }
      case 'action.scale': {
        const target = resolveTarget(p.node, ctx);
        if (target) {
          target.setScale(
            target.scale.x * Number(p.sx ?? 1.1),
            target.scale.y * Number(p.sy ?? 1.1),
            target.scale.z * Number(p.sz ?? 1.1)
          );
          ctx.onSceneMutated?.(target);
        }
        return null;
      }
      case 'action.lookAt': {
        const target = resolveTarget(p.node, ctx);
        const look = resolveTarget(p.target, ctx);
        if (target && look) target.lookAt(look.position);
        return null;
      }
      case 'render.setColor': {
        const target = resolveTarget(p.node, ctx);
        if (target) {
          if (target.material) target.material.setColor(p.color || '#7c5cff');
          target.color = p.color || '#7c5cff';
          ctx.onSceneMutated?.(target);
        }
        return null;
      }
      case 'render.setVisible': {
        const target = resolveTarget(p.node, ctx);
        if (target) { target.setVisible(Boolean(p.visible)); ctx.onSceneMutated?.(target); }
        return null;
      }
      case 'var.set': {
        graph.variables[p.name || 'var'] = evalValue(p.value, graph.variables);
        ctx.onVariablesChanged?.(graph.variables);
        return null;
      }
      case 'var.inc': {
        const k = p.name || 'var';
        graph.variables[k] = Number(graph.variables[k] || 0) + Number(p.amount ?? 1);
        ctx.onVariablesChanged?.(graph.variables);
        return null;
      }
      case 'var.toggle': {
        const k = p.name || 'ativo';
        graph.variables[k] = !Boolean(graph.variables[k]);
        ctx.onVariablesChanged?.(graph.variables);
        return null;
      }
      case 'player.move': {
        const pl = resolveTarget('@player', ctx);
        if (pl) {
          const factor = ctx.mode === '2d' ? dt : dt * 0.02;
          pl.translate(Number(p.dx ?? 0) * factor, Number(p.dy ?? 0) * factor, 0);
        }
        return null;
      }
      case 'player.jump': {
        const pl = resolveTarget('@player', ctx);
        if (pl?.rigidbody) pl.rigidbody.velocity.y = Number(p.force ?? 10) * 0.022;
        else if (pl?.userData) pl.userData.vy = -Math.abs(Number(p.force ?? 480));
        return null;
      }
      case 'player.teleport': {
        const pl = resolveTarget('@player', ctx);
        if (pl) pl.setPosition(Number(p.x ?? 0), Number(p.y ?? 2), Number(p.z ?? 0));
        return null;
      }
      case 'action.setScore': {
        ctx.onScore?.(Number(p.amount ?? 10));
        api?.Game?.addScore?.(Number(p.amount ?? 10));
        return null;
      }
      case 'game.damage': {
        const t = resolveTarget(p.node, ctx);
        if (t?.userData) t.userData.hp = Math.max(0, (t.userData.hp ?? 100) - Number(p.amount ?? 10));
        return null;
      }
      case 'game.heal': {
        const t = resolveTarget(p.node, ctx);
        if (t?.userData) t.userData.hp = (t.userData.hp ?? 100) + Number(p.amount ?? 10);
        return null;
      }
      case 'game.victory': api?.Game?.victory?.(); ctx.log?.('Vitória acionada pelo Visual Script!'); return null;
      case 'game.gameOver': api?.Game?.gameOver?.(); ctx.log?.('Game Over acionado pelo Visual Script!'); return null;
      case 'action.spawn': {
        ctx.onSpawn?.(p.kind || 'box', Number(p.x ?? 0), Number(p.y ?? 2), Number(p.z ?? 0), p.color);
        return null;
      }
      case 'action.destroy': {
        const t = resolveTarget(p.node, ctx);
        if (t && t.type !== 'SceneRoot') { t.destroy(); ctx.onSceneMutated?.(null); }
        return null;
      }
      case 'action.clone': {
        const t = resolveTarget(p.node, ctx);
        if (t && scene) {
          const copy = t.clone();
          copy.translate(Number(p.offsetX ?? 2), 0, 0);
          scene.add(copy);
          ctx.onSceneMutated?.(copy);
        }
        return null;
      }
      case 'action.setEnabled': {
        const t = resolveTarget(p.node, ctx);
        if (t) t.setEnabled(Boolean(p.enabled));
        return null;
      }
      case 'render.spawnParticles': {
        ctx.onParticles?.(Number(p.x ?? 120), Number(p.y ?? 200), p.color || '#facc15', Number(p.count ?? 14));
        return null;
      }
      case 'action.shakeCamera': {
        scene?.activeCamera?.shake?.(Number(p.intensity ?? 0.35), Number(p.duration ?? 0.25));
        return null;
      }
      case 'render.bloom': {
        const r3d = ctx.engine?.getSystem?.('renderer3d');
        if (r3d?.postFX) {
          r3d.postFX.enabled = Boolean(p.enabled);
          r3d.postFX.bloom(Number(p.intensity ?? 0.45));
        }
        return null;
      }
      case 'render.clearColor': {
        if (scene && api?.Color) scene.backgroundColor = api.Color.hex(p.color || '#0f1629');
        return null;
      }
      case 'ui.toast': ctx.log?.(p.message || 'VisualScript toast', p.type || 'success'); return null;
      case 'action.log': ctx.log?.(p.message || 'VisualScript tick'); return null;
      case 'audio.playSFX':
        if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset && ['jump','coin','laser','explosion','powerup','hit','click','victory'].includes(p.clip)) {
          window.LLFAudioSynth.playPreset(p.clip);
        } else { api?.Audio?.playSFX?.(p.clip || 'coin'); }
        return null;
      case 'audio.playPreset':
        if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.preset || 'coin');
        else api?.Audio?.playSFX?.(p.preset || 'coin');
        return null;
      case 'audio.synth':
        if (typeof window !== 'undefined' && window.LLFAudioSynth?.play) {
          window.LLFAudioSynth.play({
            wave: p.wave || 'square',
            freq: Number(p.freq ?? 520),
            slide: Number(p.slide ?? 0),
            duration: Number(p.duration ?? 0.16),
            gain: Number(p.gain ?? 0.18)
          });
        }
        return null;
      case 'audio.setVolume': api?.Audio?.setMasterVolume?.(Number(p.vol ?? 0.7)); return null;
      case 'audio.stopAll': api?.Audio?.stopAll?.(); return null;
      case 'physics.inputMove2D': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl) return null;
        if (!pl.userData) pl.userData = {};
        const spd = Number(p.speed ?? 240);
        const kb = ctx.keys || {};
        const left = kb.ArrowLeft || kb.KeyA || api?.Input?.keyboard?.isDown?.('ArrowLeft') || api?.Input?.keyboard?.isDown?.('KeyA');
        const right = kb.ArrowRight || kb.KeyD || api?.Input?.keyboard?.isDown?.('ArrowRight') || api?.Input?.keyboard?.isDown?.('KeyD');
        const dir = (right ? 1 : 0) - (left ? 1 : 0);
        pl.userData.vx = dir * spd;
        if (dir !== 0) pl.userData.facing = dir;
        pl.position.x += pl.userData.vx * dt;
        if (pl.position.x < 10) pl.position.x = 10;
        if (pl.transform) pl.transform.dirty = true;
        return null;
      }
      case 'physics.jumpInput2D': {
        const pl = resolveTarget('@player', ctx);
        if (!pl) return null;
        if (!pl.userData) pl.userData = {};
        const kb = ctx.keys || {};
        const k = p.key || 'Space';
        const down = kb[k] || kb.ArrowUp || kb.KeyW || api?.Input?.keyboard?.isDown?.(k) || api?.Input?.keyboard?.isDown?.('ArrowUp') || api?.Input?.keyboard?.isDown?.('KeyW');
        if (down && pl.userData.grounded) {
          pl.userData.vy = Number(p.jumpForce ?? -520);
          pl.userData.grounded = false;
          if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
        }
        return null;
      }
      case 'physics.gravity2D': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl) return null;
        if (!pl.userData) pl.userData = {};
        const g = Number(p.gravity ?? 1180);
        pl.userData.vy = (pl.userData.vy ?? 0) + g * dt;
        pl.position.y += pl.userData.vy * dt;
        if (pl.transform) pl.transform.dirty = true;
        return null;
      }
      case 'physics.collidePlatforms': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl || !scene) return null;
        const pw = pl.size2d?.w ?? 28;
        const ph = pl.size2d?.h ?? 36;
        pl.userData = pl.userData || {};
        pl.userData.grounded = false;
        const plats = scene.findByTag?.(p.tag || 'platform') || [];
        for (const plat of plats) {
          if (!plat.visible) continue;
          const bw = plat.size2d?.w ?? 120;
          const bh = plat.size2d?.h ?? 22;
          const ox = pl.position.x < plat.position.x + bw && pl.position.x + pw > plat.position.x;
          const oy = pl.position.y < plat.position.y + bh && pl.position.y + ph > plat.position.y;
          if (ox && oy && (pl.userData.vy ?? 0) >= 0 && pl.position.y + ph - (pl.userData.vy ?? 0) * dt <= plat.position.y + 18) {
            pl.position.y = plat.position.y - ph;
            pl.userData.vy = 0;
            pl.userData.grounded = true;
            if (pl.transform) pl.transform.dirty = true;
          }
        }
        return null;
      }
      case 'physics.collectTag': {
        const pl = resolveTarget('@player', ctx);
        if (!pl || !scene) return null;
        const pw = pl.size2d?.w ?? 28, ph = pl.size2d?.h ?? 36;
        const items = scene.findByTag?.(p.tag || 'coin') || [];
        for (const it of items) {
          if (!it.visible || it.userData?.collected) continue;
          const iw = it.size2d?.w ?? 20, ih = it.size2d?.h ?? 20;
          if (pl.position.x < it.position.x + iw && pl.position.x + pw > it.position.x &&
              pl.position.y < it.position.y + ih && pl.position.y + ph > it.position.y) {
            it.userData = { ...(it.userData || {}), collected: true };
            it.visible = false;
            const k = p.varName || 'pontos';
            graph.variables[k] = Number(graph.variables[k] || 0) + Number(p.points ?? 10);
            ctx.onVariablesChanged?.(graph.variables);
            ctx.onParticles?.(it.position.x + iw / 2, it.position.y + ih / 2, p.color || '#facc15', 14);
            if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
          }
        }
        return null;
      }
      case 'physics.enemyHit': {
        const pl = resolveTarget('@player', ctx);
        if (!pl || !scene) return null;
        pl.userData = pl.userData || {};
        pl.userData.invuln = Math.max(0, (pl.userData.invuln ?? 0) - dt);
        if (pl.userData.invuln > 0) return null;
        const pw = pl.size2d?.w ?? 28, ph = pl.size2d?.h ?? 36;
        const enemies = scene.findByTag?.(p.tag || 'enemy') || [];
        for (const en of enemies) {
          if (!en.visible) continue;
          const ew = en.size2d?.w ?? 28, eh = en.size2d?.h ?? 28;
          if (pl.position.x < en.position.x + ew && pl.position.x + pw > en.position.x &&
              pl.position.y < en.position.y + eh && pl.position.y + ph > en.position.y) {
            const hpVar = p.hpVar || 'vidas';
            graph.variables[hpVar] = Math.max(0, Number(graph.variables[hpVar] ?? 3) - Number(p.damage ?? 1));
            pl.userData.vy = Number(p.knockback ?? -320);
            pl.userData.invuln = 1.0;
            ctx.onParticles?.(pl.position.x + pw / 2, pl.position.y + ph / 2, '#f87171', 18);
            if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
            if (graph.variables[hpVar] <= 0) graph.variables.estado = 'gameover';
            ctx.onVariablesChanged?.(graph.variables);
            break;
          }
        }
        return null;
      }
      case 'physics.goalTrigger': {
        const pl = resolveTarget('@player', ctx);
        if (!pl || !scene || graph.variables.estado === 'vitoria') return null;
        const pw = pl.size2d?.w ?? 28, ph = pl.size2d?.h ?? 36;
        const goals = scene.findByTag?.(p.tag || 'goal') || [];
        for (const g of goals) {
          const gw = g.size2d?.w ?? 42, gh = g.size2d?.h ?? 64;
          if (pl.position.x < g.position.x + gw && pl.position.x + pw > g.position.x &&
              pl.position.y < g.position.y + gh && pl.position.y + ph > g.position.y) {
            graph.variables.pontos = Number(graph.variables.pontos || 0) + Number(p.bonus ?? 100);
            graph.variables.estado = 'vitoria';
            ctx.onParticles?.(g.position.x + gw / 2, g.position.y + gh / 2, '#34d399', 28);
            if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
            ctx.onVariablesChanged?.(graph.variables);
            ctx.log?.('VITÓRIA! Parabéns — jogo 100% feito com Nodes!', 'success');
          }
        }
        return null;
      }
      case 'game.checkFallDeath': {
        const pl = resolveTarget('@player', ctx);
        if (!pl) return null;
        if (pl.position.y > Number(p.maxY ?? 620)) {
          const hpVar = p.hpVar || 'vidas';
          graph.variables[hpVar] = Math.max(0, Number(graph.variables[hpVar] ?? 3) - 1);
          pl.position.x = Number(p.respawnX ?? 60);
          pl.position.y = Number(p.respawnY ?? 260);
          if (pl.userData) pl.userData.vy = 0;
          if (graph.variables[hpVar] <= 0) graph.variables.estado = 'gameover';
          ctx.onVariablesChanged?.(graph.variables);
        }
        return null;
      }
      case 'ai.patrolRange': {
        if (!scene) return null;
        const enemies = scene.findByTag?.(p.tag || 'enemy') || [];
        const spd = Number(p.speed ?? 85);
        const range = Number(p.range ?? 110);
        for (const en of enemies) {
          en.userData = en.userData || {};
          if (en.userData.startX === undefined) en.userData.startX = en.position.x;
          if (en.userData.dir === undefined) en.userData.dir = 1;
          en.position.x += en.userData.dir * spd * dt;
          if (en.position.x > en.userData.startX + range) en.userData.dir = -1;
          if (en.position.x < en.userData.startX - range) en.userData.dir = 1;
          if (en.transform) en.transform.dirty = true;
        }
        return null;
      }
      case 'sprite.autoState': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl) return null;
        pl.userData = pl.userData || {};
        if (!pl.userData.grounded) pl.userData.animState = p.jump || 'pular';
        else if (Math.abs(pl.userData.vx || 0) > 8) pl.userData.animState = p.run || 'correr';
        else pl.userData.animState = p.idle || 'idle';
        pl.userData.animTime = (pl.userData.animTime || 0) + dt;
        return null;
      }
      case 'sprite.playAnim': {
        const t = resolveTarget(p.node || '@player', ctx);
        if (t) { t.userData = t.userData || {}; t.userData.animState = p.anim || 'idle'; t.userData.animFps = Number(p.fps ?? 10); }
        return null;
      }
      case 'sprite.setFlip': {
        const t = resolveTarget(p.node || '@player', ctx);
        if (t) { t.userData = t.userData || {}; t.userData.facing = p.flipX ? -1 : 1; }
        return null;
      }
      case 'camera.follow2D': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (pl && scene?.camera2D) {
          const targetX = Math.max(0, pl.position.x + Number(p.offsetX ?? -260));
          const sm = Number(p.smooth ?? 0.12);
          scene.camera2D.x = scene.camera2D.x + (targetX - scene.camera2D.x) * sm;
        }
        return null;
      }
      case 'hud.syncGame': {
        ctx.onHUD?.({
          title: p.title || 'Node Jumper 2D',
          score: Number(graph.variables[p.scoreVar || 'pontos'] || 0),
          hp: Number(graph.variables[p.hpVar || 'vidas'] ?? 3),
          estado: graph.variables.estado || 'jogando'
        });
        return null;
      }
      case 'flow.if': {
        const condEdge = graph.edges.find((e) => e.toId === node.id && e.toPort === 'cond');
        const condNode = condEdge ? nodeById.get(condEdge.fromId) : null;
        const ok = condNode ? evalCondition(condNode) : true;
        return ok ? 'true' : 'false';
      }
      case 'ai.wander': {
        const t = resolveTarget(p.node, ctx);
        if (t) {
          const r = Number(p.radius ?? 4) * 0.05;
          t.translate((Math.random() - 0.5) * r * 2, 0, (Math.random() - 0.5) * r * 2);
        }
        return null;
      }
      case 'physics.inputMove3D': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl) return 'flow';
        pl.userData = pl.userData || {};
        const spd = Number(p.speed ?? 9);
        const kb = ctx.keys || {};
        const left = kb.ArrowLeft || kb.KeyA || api?.Input?.keyboard?.isDown?.('ArrowLeft') || api?.Input?.keyboard?.isDown?.('KeyA');
        const right = kb.ArrowRight || kb.KeyD || api?.Input?.keyboard?.isDown?.('ArrowRight') || api?.Input?.keyboard?.isDown?.('KeyD');
        const fwd = kb.ArrowUp || kb.KeyW || api?.Input?.keyboard?.isDown?.('ArrowUp') || api?.Input?.keyboard?.isDown?.('KeyW');
        const back = kb.ArrowDown || kb.KeyS || api?.Input?.keyboard?.isDown?.('ArrowDown') || api?.Input?.keyboard?.isDown?.('KeyS');
        const dx = (right ? 1 : 0) - (left ? 1 : 0);
        const dz = (back ? 1 : 0) - (fwd ? 1 : 0);
        pl.position.x = Math.max(-10, Math.min(10, pl.position.x + dx * spd * dt));
        pl.position.z = pl.position.z + dz * spd * dt;
        if (pl.transform) pl.transform.dirty = true;
        return 'flow';
      }
      case 'physics.jumpInput3D': {
        const pl = resolveTarget('@player', ctx);
        if (!pl) return 'flow';
        pl.userData = pl.userData || {};
        const kb = ctx.keys || {};
        const k = p.key || 'Space';
        const pressed = kb[k] || api?.Input?.keyboard?.isDown?.(k);
        if (pressed && pl.userData.grounded) {
          pl.userData.vy = Number(p.jumpForce ?? 11);
          pl.userData.grounded = false;
          if (p.sfx && ctx.playPreset) ctx.playPreset(p.sfx);
        }
        return 'flow';
      }
      case 'physics.gravity3D': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl) return 'flow';
        pl.userData = pl.userData || {};
        const g = Number(p.gravity ?? 26);
        const groundY = Number(p.groundY ?? 1);
        pl.userData.vy = (pl.userData.vy ?? 0) - g * dt;
        pl.position.y += pl.userData.vy * dt;
        if (pl.position.y <= groundY) {
          pl.position.y = groundY;
          pl.userData.vy = 0;
          pl.userData.grounded = true;
        }
        if (pl.transform) pl.transform.dirty = true;
        return 'flow';
      }
      case 'game.collectOrbs3D': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl || !scene) return 'flow';
        const r = Number(p.radius ?? 1.5);
        const r2 = r * r;
        const list = scene.findByTag?.(p.tag || 'coin') || [];
        for (const c of list) {
          if (!c.visible) continue;
          const dx = pl.position.x - c.position.x;
          const dy = pl.position.y - c.position.y;
          const dz = pl.position.z - c.position.z;
          if (dx * dx + dy * dy + dz * dz <= r2) {
            c.visible = false;
            const pts = Number(p.points ?? 10);
            graph.variables.pontos = (Number(graph.variables.pontos) || 0) + pts;
            if (p.sfx && ctx.playPreset) ctx.playPreset(p.sfx);
            ctx.onParticles?.(c.position.x, c.position.y, '#facc15');
            ctx.onVars?.(graph.variables);
          }
        }
        return 'flow';
      }
      case 'game.checkGoal3D': {
        const pl = resolveTarget(p.node || '@player', ctx);
        if (!pl || !scene) return 'flow';
        const r = Number(p.radius ?? 2.2);
        const goals = scene.findByTag?.(p.tag || 'goal') || [];
        for (const gl of goals) {
          if (!gl.visible) continue;
          const dx = pl.position.x - gl.position.x;
          const dz = pl.position.z - gl.position.z;
          if (dx * dx + dz * dz <= r * r && graph.variables.estado !== 'victory') {
            graph.variables.estado = 'victory';
            graph.variables.pontos = (Number(graph.variables.pontos) || 0) + 100;
            if (p.sfx && ctx.playPreset) ctx.playPreset(p.sfx);
            ctx.onVars?.(graph.variables);
          }
        }
        return 'flow';
      }
      case 'transform.spinByTag': {
        if (!scene) return 'flow';
        const list = scene.findByTag?.(p.tag || 'coin') || [];
        const ax = p.axis || 'y';
        const spd = Number(p.speed ?? 2.5);
        for (const obj of list) {
          if (!obj.visible || !obj.rotation) continue;
          obj.rotation[ax] = (obj.rotation[ax] || 0) + spd * dt;
          if (obj.transform) obj.transform.dirty = true;
        }
        return 'flow';
      }
      case 'fps.moveAndLook': {
        if (!scene) return 'flow';
        const pl = scene.find?.('JogadorFPS') || scene.findByTag?.('player')?.[0];
        if (!pl) return 'flow';
        pl.userData = pl.userData || {};
        const kb = ctx.keys || {};
        const isD = (c) => !!(kb[c] || api?.Input?.keyboard?.isDown?.(c));
        const spd = Number(p.speed ?? 9.5);
        const turn = Number(p.turnSpeed ?? 2.2);
        const lim = Number(p.arenaLimit ?? 16.5);

        // Giro com Setas Esquerda/Direita ou Q/E
        if (isD('ArrowLeft') || isD('KeyQ')) pl.userData.yaw = (pl.userData.yaw || 0) + turn * dt;
        if (isD('ArrowRight') || isD('KeyE')) pl.userData.yaw = (pl.userData.yaw || 0) - turn * dt;
        const yaw = pl.userData.yaw || 0;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const rx = Math.cos(yaw), rz = -Math.sin(yaw);

        let mx = 0, mz = 0;
        if (isD('KeyW') || isD('ArrowUp')) { mx += fx; mz += fz; }
        if (isD('KeyS') || isD('ArrowDown')) { mx -= fx; mz -= fz; }
        if (isD('KeyD')) { mx += rx; mz += rz; }
        if (isD('KeyA')) { mx -= rx; mz -= rz; }
        const len = Math.hypot(mx, mz);
        if (len > 0) {
          pl.position.x = Math.max(-lim, Math.min(lim, pl.position.x + (mx / len) * spd * dt));
          pl.position.z = Math.max(-lim, Math.min(lim, pl.position.z + (mz / len) * spd * dt));
          pl.userData.bob = (pl.userData.bob || 0) + dt * 11;
        }
        // Sincroniza câmera 1ª pessoa
        if (scene.activeCamera) {
          const pitch = pl.userData.pitch || 0;
          scene.activeCamera.position.set(pl.position.x, pl.position.y, pl.position.z);
          scene.activeCamera.lookAt({
            x: pl.position.x + fx * 10,
            y: pl.position.y + Math.sin(pitch) * 10,
            z: pl.position.z + fz * 10
          });
        }
        return 'flow';
      }
      case 'fps.shoot': {
        if (!scene) return 'flow';
        const v = graph.variables;
        if (v.estado === 'gameover') return 'flow';
        const pl = scene.find?.('JogadorFPS') || scene.findByTag?.('player')?.[0];
        if (!pl) return 'flow';
        pl.userData = pl.userData || {};
        if (Number(v.municao ?? 0) <= 0) {
          v.mensagem = 'Sem munição! Aperte [R] para recarregar!';
          if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset('hit');
          return 'flow';
        }
        v.municao = Math.max(0, Number(v.municao) - 1);
        pl.userData.recoil = 1.0;
        pl.userData.muzzle = 1.0;
        if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);

        // Raycast 3D simples a partir da mira central
        const yaw = pl.userData.yaw || 0;
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const range = Number(p.range ?? 36);
        let hitEnemy = null, bestDist = range;
        for (const en of (scene.findByTag?.('enemy') || [])) {
          if (!en.visible) continue;
          const dx = en.position.x - pl.position.x;
          const dz = en.position.z - pl.position.z;
          const proj = dx * fx + dz * fz;
          if (proj <= 0.3 || proj > bestDist) continue;
          const perp = Math.abs(dx * (-fz) + dz * fx);
          if (perp <= 1.25) {
            bestDist = proj;
            hitEnemy = en;
          }
        }
        if (hitEnemy) {
          hitEnemy.userData = hitEnemy.userData || {};
          hitEnemy.userData.hp = Number(hitEnemy.userData.hp ?? 2) - Number(p.damage ?? 1);
          pl.userData.hitmarker = 1.0;
          ctx.onImpact?.('#facc15', 10);
          if (hitEnemy.userData.hp <= 0) {
            hitEnemy.visible = false;
            v.abates = Number(v.abates || 0) + 1;
            v.pontos = Number(v.pontos || 0) + Number(p.pointsPerKill ?? 100);
            ctx.onImpact?.('#ef4444', 18);
            if (p.sfxKill && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfxKill);
            ctx.log?.(`Alvo abatido! +${p.pointsPerKill ?? 100} pts`, 'success');
          } else {
            v.pontos = Number(v.pontos || 0) + 25;
            if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset('hit');
          }
        }
        ctx.onVariablesChanged?.(v);
        return 'flow';
      }
      case 'fps.reload': {
        const v = graph.variables;
        v.municao = Number(p.maxAmmo ?? v.municaoMax ?? 12);
        v.mensagem = 'Arma recarregada!';
        if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
        ctx.onVariablesChanged?.(v);
        return 'flow';
      }
      case 'fps.enemyAI': {
        if (!scene) return 'flow';
        const pl = scene.find?.('JogadorFPS') || scene.findByTag?.('player')?.[0];
        if (!pl) return 'flow';
        const v = graph.variables;
        const atk = Number(p.attackRange ?? 1.9);
        const dmg = Number(p.damage ?? 12);
        for (const en of (scene.findByTag?.(p.tag || 'enemy') || [])) {
          if (!en.visible) continue;
          en.userData = en.userData || {};
          const dx = pl.position.x - en.position.x;
          const dz = pl.position.z - en.position.z;
          const dist = Math.hypot(dx, dz);
          const spd = Number(en.userData.speed ?? 2.0);
          if (dist > 1.35) {
            en.position.x += (dx / dist) * spd * dt;
            en.position.z += (dz / dist) * spd * dt;
            if (en.rotation) en.rotation.y = Math.atan2(dx, dz);
          }
          if (en.transform) en.transform.dirty = true;
          en.userData.hitCooldown = Math.max(0, (en.userData.hitCooldown || 0) - dt);
          if (dist <= atk && en.userData.hitCooldown <= 0) {
            en.userData.hitCooldown = 1.1;
            v.vida = Math.max(0, Number(v.vida ?? 100) - dmg);
            pl.userData.dmgFlash = 1.0;
            if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset('hit');
            if (v.vida <= 0) {
              v.estado = 'gameover';
              v.mensagem = 'GAME OVER — Clique em Reiniciar!';
            }
            ctx.onVariablesChanged?.(v);
          }
        }
        return 'flow';
      }
      case 'fps.collectPickups': {
        if (!scene) return 'flow';
        const pl = scene.find?.('JogadorFPS') || scene.findByTag?.('player')?.[0];
        if (!pl) return 'flow';
        const v = graph.variables;
        const r = Number(p.radius ?? 2.0);
        for (const a of (scene.findByTag?.('ammo') || [])) {
          if (!a.visible) continue;
          if (a.rotation) a.rotation.y = (a.rotation.y || 0) + 2.2 * dt;
          if (Math.hypot(pl.position.x - a.position.x, pl.position.z - a.position.z) <= r) {
            a.visible = false;
            v.municao = Math.min(Number(v.municaoMax ?? 12), Number(v.municao ?? 0) + Number(p.ammoGain ?? 8));
            if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
            ctx.log?.(`+${p.ammoGain ?? 8} munição!`, 'success');
            ctx.onVariablesChanged?.(v);
          }
        }
        for (const m of (scene.findByTag?.('medkit') || [])) {
          if (!m.visible) continue;
          if (m.rotation) m.rotation.y = (m.rotation.y || 0) + 2.2 * dt;
          if (Math.hypot(pl.position.x - m.position.x, pl.position.z - m.position.z) <= r) {
            m.visible = false;
            v.vida = Math.min(100, Number(v.vida ?? 100) + Number(p.healGain ?? 30));
            if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
            ctx.log?.(`+${p.healGain ?? 30} vida!`, 'success');
            ctx.onVariablesChanged?.(v);
          }
        }
        return 'flow';
      }
      case 'fps.syncHUD': {
        ctx.onSyncUI?.(graph.variables);
        return 'flow';
      }
      case 'card.newDeck': {
        const suits = ['♠', '♥', '♦', '♣'];
        const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
        const deck = [];
        for (const s of suits) for (const r of ranks) deck.push({ r, s, v: r === 'A' ? 11 : (['J', 'Q', 'K'].includes(r) ? 10 : Number(r)) });
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
        }
        const v = graph.variables;
        v.baralho = deck;
        v.maoJogador = [];
        v.maoDealer = [];
        v.pontosJogador = 0;
        v.pontosDealer = 0;
        if (v.fichas === undefined || Number.isNaN(Number(v.fichas)) || Number(v.fichas) <= 0) v.fichas = Number(p.fichas ?? 500);
        v.aposta = Math.min(Number(p.aposta ?? 50), Number(v.fichas));
        v.estado = 'jogando';
        v.mensagem = 'Sua vez: Comprar (H) ou Parar (S)';
        ctx.onVariablesChanged?.(v);
        return 'flow';
      }
      case 'card.dealInitial': {
        const v = graph.variables;
        if (!Array.isArray(v.baralho) || v.baralho.length < 10) return 'flow';
        const scoreHand = (hand) => {
          let total = 0, aces = 0;
          for (const c of hand) { total += c.v; if (c.r === 'A') aces++; }
          while (total > 21 && aces > 0) { total -= 10; aces--; }
          return total;
        };
        v.maoJogador = [v.baralho.pop(), v.baralho.pop()];
        v.maoDealer = [v.baralho.pop(), v.baralho.pop()];
        v.pontosJogador = scoreHand(v.maoJogador);
        v.pontosDealer = scoreHand([v.maoDealer[0]]);
        v.revelarDealer = false;
        v.estado = 'jogando';
        v.mensagem = 'Sua vez: Comprar (H) ou Parar (S)';
        if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
        ctx.onVariablesChanged?.(v);
        return 'flow';
      }
      case 'card.hit': {
        const v = graph.variables;
        if (v.estado !== 'jogando' || !Array.isArray(v.baralho) || !v.baralho.length) return 'flow';
        const scoreHand = (hand) => {
          let total = 0, aces = 0;
          for (const c of hand) { total += c.v; if (c.r === 'A') aces++; }
          while (total > 21 && aces > 0) { total -= 10; aces--; }
          return total;
        };
        v.maoJogador = Array.isArray(v.maoJogador) ? v.maoJogador : [];
        v.maoJogador.push(v.baralho.pop());
        v.pontosJogador = scoreHand(v.maoJogador);
        if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
        if (v.pontosJogador > 21) {
          v.revelarDealer = true;
          v.pontosDealer = scoreHand(v.maoDealer || []);
          v.fichas = Math.max(0, Number(v.fichas || 0) - Number(v.aposta || 50));
          v.estado = 'perdeu';
          v.mensagem = `Estourou (${v.pontosJogador})! Dealer venceu. [R] Nova Rodada`;
          if (typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset('hit');
        } else if (v.pontosJogador === 21) {
          v.mensagem = '21! Aperte Parar (S) para o Dealer jogar.';
        } else {
          v.mensagem = `Você tem ${v.pontosJogador}. Comprar (H) ou Parar (S)?`;
        }
        ctx.onVariablesChanged?.(v);
        return 'flow';
      }
      case 'card.stand': {
        const v = graph.variables;
        if (v.estado !== 'jogando') return 'flow';
        const scoreHand = (hand) => {
          let total = 0, aces = 0;
          for (const c of hand) { total += c.v; if (c.r === 'A') aces++; }
          while (total > 21 && aces > 0) { total -= 10; aces--; }
          return total;
        };
        v.revelarDealer = true;
        v.maoDealer = Array.isArray(v.maoDealer) ? v.maoDealer : [];
        const minDealer = Number(p.minDealer ?? 17);
        while (scoreHand(v.maoDealer) < minDealer && Array.isArray(v.baralho) && v.baralho.length) {
          v.maoDealer.push(v.baralho.pop());
        }
        v.pontosDealer = scoreHand(v.maoDealer);
        const jp = scoreHand(v.maoJogador || []);
        v.pontosJogador = jp;
        const ap = Number(v.aposta || 50);
        if (v.pontosDealer > 21 || jp > v.pontosDealer) {
          v.fichas = Number(v.fichas || 0) + ap;
          v.estado = 'vitoria';
          v.mensagem = `VOCÊ VENCEU! (${jp} x ${v.pontosDealer}) +${ap} fichas! [R] Nova`;
          if (p.sfxWin && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfxWin);
        } else if (jp < v.pontosDealer) {
          v.fichas = Math.max(0, Number(v.fichas || 0) - ap);
          v.estado = 'perdeu';
          v.mensagem = `Dealer venceu (${v.pontosDealer} x ${jp}) -${ap} fichas. [R] Nova`;
          if (p.sfxLose && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfxLose);
        } else {
          v.estado = 'empate';
          v.mensagem = `Empate (${jp} x ${v.pontosDealer})! Aposta devolvida. [R] Nova`;
        }
        ctx.onVariablesChanged?.(v);
        return 'flow';
      }
      case 'card.checkBlackjack': {
        const v = graph.variables;
        if (v.estado !== 'jogando') return 'flow';
        if (Array.isArray(v.maoJogador) && v.maoJogador.length === 2 && Number(v.pontosJogador) === 21) {
          const scoreHand = (hand) => {
            let total = 0, aces = 0;
            for (const c of hand) { total += c.v; if (c.r === 'A') aces++; }
            while (total > 21 && aces > 0) { total -= 10; aces--; }
            return total;
          };
          v.revelarDealer = true;
          v.pontosDealer = scoreHand(v.maoDealer || []);
          const bonus = Math.round(Number(v.aposta || 50) * 1.5);
          v.fichas = Number(v.fichas || 0) + bonus;
          v.estado = 'vitoria';
          v.mensagem = `BLACKJACK NATURAL (21)! +${bonus} fichas! [R] Nova`;
          if (p.sfx && typeof window !== 'undefined' && window.LLFAudioSynth?.playPreset) window.LLFAudioSynth.playPreset(p.sfx);
          ctx.onVariablesChanged?.(v);
        }
        return 'flow';
      }
      case 'script.custom': {
        const rawCode = String(p.code || '').trim();
        if (rawCode) {
          try {
            const fn = new Function('ctx', 'vars', 'engine', 'scene', 'API', rawCode);
            fn(ctx, graph.variables, ctx.engine, ctx.scene, ctx.API);
          } catch (err) {
            ctx.log?.(`Erro em Script Customizado: ${err.message}`, 'error');
          }
        }
        return 'flow';
      }
      case 'api.call': {
        const ns = api?.[p.namespace];
        const fn = ns?.[p.method];
        if (typeof fn === 'function') {
          let args = [];
          try { args = JSON.parse(p.args || '[]'); } catch { args = []; }
          const res = fn.apply(ns, Array.isArray(args) ? args : [args]);
          graph.variables._lastResult = res;
          ctx.log?.(`API ${p.namespace}.${p.method}() => ${String(res)}`);
        } else {
          ctx.log?.(`API não encontrada: ${p.namespace}.${p.method}`, 'warn');
        }
        return null;
      }
      default:
        return null;
    }
  }
}

export default NodeExecutor;
