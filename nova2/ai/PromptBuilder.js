// file: engine/ai/PromptBuilder.js
// Constrói um prompt focado nas FUNÇÕES DA ENGINE (sem despejar a cena demo existente!),
// permitindo que qualquer IA externa crie um JOGO COMPLETO DO ZERO:
// menu inicial, regras, UI, áudio sintetizado, Visual Script Nodes ou código JS/HTML standalone.

import { defaultNodeRegistry } from '../scripting/NodeRegistry.js';

export class PromptBuilder {
  buildProjectPrompt(engine, extraInstruction = '') {
    const req = extraInstruction.trim() || 'Crie um jogo completo e divertido do zero (menu inicial, pontuação, vitória/derrota, reiniciar e sons).';
    const nodeTypes = defaultNodeRegistry.list().slice(0, 45).map((d) => d.type).join(', ');

    return [
      '=== LLF GAME ENGINE v2.0 — CRIAÇÃO DE JOGO COMPLETO DO ZERO ===',
      'IMPORTANTE: NÃO modifique nem retorne objetos para uma cena existente.',
      'Crie um JOGO NOVO, COMPLETO, JOGÁVEL e AUTOCONTIDO (com menu inicial, estado de jogo, regras, pontuação/vidas, vitória/derrota, botão reiniciar e efeitos sonoros).',
      '',
      `PEDIDO DO USUÁRIO: ${req}`,
      '',
      'VOCÊ PODE RESPONDER EM UM DESTES 3 FORMATOS (escolha o melhor para o pedido):',
      '',
      '--- FORMATO A (RECOMENDADO PARA JOGOS DE CARTAS, RPG, PUZZLE, ARCADE, UI RICA): ---',
      'Retorne um ÚNICO JSON válido:',
      '```json',
      '{',
      '  "title": "Nome do Jogo",',
      '  "mode": "custom",',
      '  "description": "Resumo curto do jogo",',
      '  "customCode": "// JS completo com function createGame(ctx) { ... return { update(dt){}, render(ctx2d,w,h){}, destroy(){} }; }"',
      '}',
      '```',
      '',
      '--- FORMATO B (PÁGINA HTML5 COMPLETA AUTOCONTIDA): ---',
      'Retorne diretamente um arquivo <!DOCTYPE html>... completo com CSS + JS (funciona em sandbox e exporta direto pro ZIP!).',
      '',
      '--- FORMATO C (JOGO 100% EM VISUAL SCRIPT NODES): ---',
      'Retorne JSON: { "title": "...", "mode": "nodes", "visualGraph": { "variables": {...}, "nodes": [...], "edges": [...] } }',
      '',
      '=== FUNÇÕES DISPONÍVEIS NO `ctx` (QUANDO USAR `createGame(ctx)`) ===',
      '- ctx.canvas        : HTMLCanvasElement (960x540)',
      '- ctx.ctx2d         : CanvasRenderingContext2D',
      '- ctx.uiRoot        : HTMLElement sobreposto ao canvas (monte menu inicial, cartas, botões, formulários HTML aqui!)',
      '- ctx.width/height  : dimensões do canvas',
      '- ctx.setHUD(val)   : string ou { score, hp, estado }',
      '- ctx.synth.playPreset(name) : "jump" | "coin" | "laser" | "explosion" | "powerup" | "hit" | "click" | "victory"',
      '- ctx.synth.play({ wave, freq, slide, duration, gain, attack, decay, sustain, release, cutoff, q, lfoRate, lfoDepth, noise, delay })',
      '- ctx.API           : window.NexusAPI (699 funções em 72 namespaces: Draw, Draw3D, MathUtils, Vec2, Vec3, Color, Noise, Random, Physics, Physics2D, Tween, Ease, Input, Audio, Game, Save, StateMachine, Grid, Particles, UI, etc.)',
      '- ctx.log(msg)      : imprime no Console da engine',
      '',
      '=== TIPOS DE VISUAL SCRIPT NODES DISPONÍVEIS (90 no total) ===',
      nodeTypes + ' ...',
      '',
      '=== REGRAS OBRIGATÓRIAS ===',
      '1. Use operadores JavaScript padrão (!==, ===, =>, <=, >=).',
      '2. Se usar HTML no uiRoot, estilize com tema escuro elegante e botões claros.',
      '3. Inclua menu inicial com botão "JOGAR" e botão "Jogar Novamente" ao vencer/perder.',
      '4. Chame ctx.synth.playPreset(...) nas interações (clique, acerto, erro, vitória).',
      '5. NÃO dependa de imagens ou CDNs externas — use SVG, CSS, Canvas2D ou ctx.API.Draw.*.'
    ].join('\n');
  }

  buildNodePrompt(node) {
    return `Descreva melhorias e scripts usando LLF Game Engine API para o node:\n${JSON.stringify(node?.serialize?.() || node, null, 2)}`;
  }

  buildScenePrompt(scene) {
    return JSON.stringify(scene?.serialize?.() || {}, null, 2);
  }
}

export default PromptBuilder;
