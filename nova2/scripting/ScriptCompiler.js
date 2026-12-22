// file: engine/scripting/ScriptCompiler.js
// Compilador de VisualGraph para JavaScript ES legível e executável.

export class ScriptCompiler {
  constructor(registry = null) {
    this.registry = registry;
  }

  compile(graph) {
    const nodes = graph?.nodes || [];
    const edges = graph?.edges || [];
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const lines = [
      '// Código gerado automaticamente pelo Visual Script Editor (Nexus Engine Studio)',
      'export function runVisualScript(engine, scene, API) {',
      '  const { Game, Audio, Input, Utils, Draw, Draw3D } = API;',
      `  const vars = ${JSON.stringify(graph?.variables || {}, null, 2).replace(/\n/g, '\n  ')};`,
      '  const getNode = (ref) => ref === "@player" ? (scene.findByTag("player")[0] || scene.find("PixelPlayer")) : scene.find(ref);'
    ];

    const renderStmt = (node, ind = '    ') => {
      const p = node.params || {};
      switch (node.type) {
        case 'action.setProp':
          return `${ind}{ const n = getNode(${JSON.stringify(p.node || '@selected')}); if (n) n.${p.prop || 'position.x'} ${p.op || '+='} ${Number.isNaN(Number(p.value)) ? JSON.stringify(p.value) : Number(p.value)}; }`;
        case 'action.setPosition':
          return `${ind}getNode(${JSON.stringify(p.node)})?.setPosition(${p.x ?? 0}, ${p.y ?? 0}, ${p.z ?? 0});`;
        case 'action.move':
          return `${ind}getNode(${JSON.stringify(p.node)})?.translate(${p.dx ?? 0}, ${p.dy ?? 0}, ${p.dz ?? 0});`;
        case 'action.rotate':
          return `${ind}getNode(${JSON.stringify(p.node)})?.rotate(${JSON.stringify(p.axis || 'y')}, ${p.angle ?? 0.08});`;
        case 'action.scale':
          return `${ind}{ const n = getNode(${JSON.stringify(p.node)}); n?.setScale(n.scale.x*${p.sx ?? 1.1}, n.scale.y*${p.sy ?? 1.1}, n.scale.z*${p.sz ?? 1.1}); }`;
        case 'render.setColor':
          return `${ind}{ const n = getNode(${JSON.stringify(p.node)}); if (n?.material) n.material.setColor(${JSON.stringify(p.color || '#7c5cff')}); }`;
        case 'render.setVisible':
          return `${ind}getNode(${JSON.stringify(p.node)})?.setVisible(${Boolean(p.visible)});`;
        case 'var.set':
          return `${ind}vars[${JSON.stringify(p.name || 'x')}] = ${Number.isNaN(Number(p.value)) ? JSON.stringify(p.value) : Number(p.value)};`;
        case 'var.inc':
          return `${ind}vars[${JSON.stringify(p.name || 'x')}] = (vars[${JSON.stringify(p.name || 'x')}] || 0) + ${p.amount ?? 1};`;
        case 'player.move':
          return `${ind}getNode("@player")?.translate(${p.dx ?? 120} * dt, ${p.dy ?? 0} * dt, 0);`;
        case 'player.jump':
          return `${ind}getNode("@player")?.rigidbody?.addImpulse({ x: 0, y: ${p.force ?? 10}, z: 0 });`;
        case 'action.setScore':
          return `${ind}Game.addScore(${p.amount ?? 100});`;
        case 'action.spawn':
          return `${ind}Game.spawn(${JSON.stringify(p.kind || 'box')}, { x: ${p.x ?? 0}, y: ${p.y ?? 2}, z: ${p.z ?? 0} });`;
        case 'action.destroy':
          return `${ind}getNode(${JSON.stringify(p.node)})?.destroy();`;
        case 'render.spawnParticles':
          return `${ind}// Partículas (${p.count ?? 14}, ${p.color || '#facc15'})`;
        case 'action.shakeCamera':
          return `${ind}scene.activeCamera?.shake(${p.intensity ?? 0.4}, ${p.duration ?? 0.25});`;
        case 'audio.playSFX':
          return `${ind}Audio.playSFX(${JSON.stringify(p.clip || 'coin')});`;
        case 'ui.toast':
          return `${ind}API.UI.toast(${JSON.stringify(p.message || 'Evento!')}, ${JSON.stringify(p.type || 'info')});`;
        case 'action.log':
          return `${ind}Utils.log(${JSON.stringify(p.message || 'Tick')});`;
        case 'api.call':
          return `${ind}API.${p.namespace || 'Game'}.${p.method || 'addScore'}(...${p.args || '[]'});`;
        default:
          return `${ind}// [${node.type}] ${JSON.stringify(p)}`;
      }
    };

    const followChain = (startNode, indent, visited = new Set()) => {
      const out = [];
      for (const edge of edges.filter((e) => e.fromId === startNode.id)) {
        const next = nodeById.get(edge.toId);
        if (!next || visited.has(next.id)) continue;
        visited.add(next.id);
        out.push(renderStmt(next, indent));
        out.push(...followChain(next, indent, visited));
      }
      return out;
    };

    for (const ev of nodes.filter((n) => n.type.startsWith('event.'))) {
      const p = ev.params || {};
      const body = followChain(ev, '    ');
      if (ev.type === 'event.onUpdate' || ev.type === 'event.onFixedUpdate') {
        lines.push(`  engine.onUpdate((dt) => {`);
        lines.push(...body);
        lines.push('  });');
      } else if (ev.type === 'event.onKeyDown') {
        lines.push(`  Input.keyboard.onDown(${JSON.stringify(p.key || 'Space')}, () => {`);
        lines.push(...body);
        lines.push('  });');
      } else if (ev.type === 'event.onKeyHeld') {
        lines.push(`  engine.onUpdate((dt) => { if (Input.keyboard.isDown(${JSON.stringify(p.key || 'KeyD')})) {`);
        lines.push(...body.map((l) => '  ' + l));
        lines.push('  }});');
      } else if (ev.type === 'event.onMouseDown') {
        lines.push(`  Input.mouse.onDown(${Number(p.button || 0)}, () => {`);
        lines.push(...body);
        lines.push('  });');
      } else {
        lines.push(`  // Evento: ${ev.label}`);
        lines.push(...body.map((l) => l.slice(2)));
      }
    }

    lines.push('}');
    return lines.join('\n');
  }
}

export default ScriptCompiler;
