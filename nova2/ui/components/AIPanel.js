// file: engine/ui/components/AIPanel.js
// Painel de IA da LLF Game Engine v2.0 — CRIAR JOGO NOVO DO ZERO (não polui a cena demo!).
// Aceita resposta de ChatGPT/Claude/Gemini em 3 formatos:
//   1) JSON híbrido { title, mode, customCode, customHTML, visualGraph }
//   2) Código HTML5 completo (<!DOCTYPE html>...)
//   3) Código JavaScript completo (createGame(ctx) / startGame(ctx))
//   4) Visual Script Graph JSON ({ variables, nodes, edges })
// Inclui exemplo real jogável "Jogo de Cartas — Blackjack LLF" para testar em 1 clique!

import { icon } from '../icons.js';

export const EXAMPLE_CARD_GAME_CODE = `// Jogo de Cartas Completo — Blackjack LLF (criado do zero via injeção de IA!)
function createGame(ctx) {
  var ui = ctx.uiRoot;
  var c = ctx.ctx2d;
  var W = ctx.width, H = ctx.height;
  var suits = [
    { sym: '♠', red: false }, { sym: '♥', red: true },
    { sym: '♦', red: true },  { sym: '♣', red: false }
  ];
  var ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

  var deck = [], player = [], dealer = [];
  var chips = 500, bet = 50, phase = 'menu', msg = 'Aposte e clique em Jogar!';

  function makeDeck() {
    var d = [];
    for (var s = 0; s < suits.length; s++) {
      for (var r = 0; r < ranks.length; r++) {
        d.push({ rank: ranks[r], suit: suits[s].sym, red: suits[s].red });
      }
    }
    for (var i = d.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = d[i]; d[i] = d[j]; d[j] = tmp;
    }
    return d;
  }

  function handValue(h) {
    var total = 0, aces = 0;
    for (var i = 0; i < h.length; i++) {
      var rk = h[i].rank;
      if (rk === 'A') { total += 11; aces++; }
      else if (rk === 'K' || rk === 'Q' || rk === 'J') total += 10;
      else total += parseInt(rk, 10);
    }
    while (total > 21 && aces > 0) { total -= 10; aces--; }
    return total;
  }

  function startRound() {
    if (chips < bet) { chips = 500; msg = 'Fichas recarregadas para 500!'; }
    chips -= bet;
    deck = makeDeck();
    player = [deck.pop(), deck.pop()];
    dealer = [deck.pop(), deck.pop()];
    phase = 'playing';
    msg = 'Sua vez! Comprar ou Parar?';
    ctx.synth && ctx.synth.playPreset('click');
    if (handValue(player) === 21) finishRound(true);
    renderUI();
  }

  function hit() {
    if (phase !== 'playing') return;
    player.push(deck.pop());
    ctx.synth && ctx.synth.playPreset('coin');
    if (handValue(player) > 21) {
      phase = 'done';
      msg = 'Estourou (' + handValue(player) + ')! Dealer venceu.';
      ctx.synth && ctx.synth.playPreset('hit');
    }
    renderUI();
  }

  function stand() {
    if (phase !== 'playing') return;
    while (handValue(dealer) < 17) dealer.push(deck.pop());
    finishRound(false);
  }

  function finishRound(natural) {
    var pv = handValue(player), dv = handValue(dealer);
    phase = 'done';
    if (natural && dv !== 21) {
      chips += Math.round(bet * 2.5);
      msg = 'BLACKJACK! Você ganhou +' + Math.round(bet * 1.5) + ' fichas!';
      ctx.synth && ctx.synth.playPreset('victory');
    } else if (dv > 21 || pv > dv) {
      chips += bet * 2;
      msg = 'VITÓRIA! (' + pv + ' vs ' + dv + ') +' + bet + ' fichas!';
      ctx.synth && ctx.synth.playPreset('victory');
    } else if (pv === dv) {
      chips += bet;
      msg = 'Empate (' + pv + ' vs ' + dv + '). Aposta devolvida!';
      ctx.synth && ctx.synth.playPreset('click');
    } else {
      msg = 'Derrota (' + pv + ' vs ' + dv + '). Tente novamente!';
      ctx.synth && ctx.synth.playPreset('hit');
    }
    renderUI();
  }

  function cardHTML(card, hidden) {
    if (hidden) {
      return '<div style="width:74px;height:106px;border-radius:10px;background:repeating-linear-gradient(45deg,#312e81,#312e81 6px,#1e1b4b 6px,#1e1b4b 12px);border:2px solid #818cf8;box-shadow:0 8px 18px rgba(0,0,0,.45)"></div>';
    }
    var col = card.red ? '#dc2626' : '#0f172a';
    return '<div style="width:74px;height:106px;border-radius:10px;background:#f8fafc;color:' + col + ';border:2px solid #cbd5e1;display:flex;flex-direction:column;justify-content:space-between;padding:6px;font-weight:800;box-shadow:0 8px 18px rgba(0,0,0,.45)">'
      + '<div style="font-size:16px;line-height:1">' + card.rank + '</div>'
      + '<div style="font-size:28px;text-align:center">' + card.suit + '</div>'
      + '<div style="font-size:16px;text-align:right;line-height:1">' + card.rank + '</div>'
      + '</div>';
  }

  function renderUI() {
    ctx.setHUD && ctx.setHUD('Fichas: ' + chips + ' • Aposta: ' + bet);
    if (phase === 'menu') {
      ui.innerHTML = '<div style="background:rgba(9,13,26,.92);border:1px solid #334155;border-radius:16px;padding:28px 34px;text-align:center;max-width:440px;box-shadow:0 24px 60px rgba(0,0,0,.6)">'
        + '<div style="font-size:40px;margin-bottom:8px">♠ ♥ ♦ ♣</div>'
        + '<h2 style="font-size:26px;color:#fff;margin-bottom:6px">Blackjack LLF</h2>'
        + '<p style="color:#94a3b8;font-size:13px;margin-bottom:18px">Jogo de cartas completo criado do zero na LLF Game Engine (zero elementos da cena demo!).</p>'
        + '<div style="display:flex;gap:8px;justify-content:center;margin-bottom:14px">'
        + '<button data-bet="25" style="padding:7px 14px;border-radius:8px;border:1px solid #475569;background:' + (bet===25?'#4f46e5':'#1e293b') + ';color:#fff;cursor:pointer">$25</button>'
        + '<button data-bet="50" style="padding:7px 14px;border-radius:8px;border:1px solid #475569;background:' + (bet===50?'#4f46e5':'#1e293b') + ';color:#fff;cursor:pointer">$50</button>'
        + '<button data-bet="100" style="padding:7px 14px;border-radius:8px;border:1px solid #475569;background:' + (bet===100?'#4f46e5':'#1e293b') + ';color:#fff;cursor:pointer">$100</button>'
        + '</div>'
        + '<button id="bj-start" style="width:100%;padding:12px;border:none;border-radius:10px;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-size:16px;font-weight:800;cursor:pointer">JOGAR</button>'
        + '</div>';
      ui.querySelectorAll('[data-bet]').forEach(function (b) {
        b.onclick = function () { bet = parseInt(b.dataset.bet, 10); ctx.synth && ctx.synth.playPreset('click'); renderUI(); };
      });
      ui.querySelector('#bj-start').onclick = startRound;
      return;
    }
    var hideDealer = phase === 'playing';
    ui.innerHTML = '<div style="width:100%;max-width:680px;background:radial-gradient(circle,#14532d,#052e16);border:4px solid #78350f;border-radius:22px;padding:20px 24px;display:flex;flex-direction:column;gap:14px;box-shadow:0 24px 60px rgba(0,0,0,.65);color:#fff">'
      + '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px"><b>Dealer (' + (hideDealer ? '?' : handValue(dealer)) + ')</b><span>Fichas: <b style="color:#facc15">' + chips + '</b></span></div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;min-height:108px">' + dealer.map(function (card, idx) { return cardHTML(card, hideDealer && idx === 1); }).join('') + '</div>'
      + '<div style="text-align:center;font-size:14px;font-weight:700;padding:8px;border-radius:10px;background:rgba(0,0,0,.35);color:#fef08a">' + msg + '</div>'
      + '<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px"><b>Você (' + handValue(player) + ')</b><span>Aposta: $' + bet + '</span></div>'
      + '<div style="display:flex;gap:10px;flex-wrap:wrap;min-height:108px">' + player.map(function (card) { return cardHTML(card, false); }).join('') + '</div>'
      + '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">'
      + (phase === 'playing'
        ? '<button id="bj-hit" style="padding:10px 22px;border:none;border-radius:9px;background:#2563eb;color:#fff;font-weight:800;cursor:pointer">Comprar Carta</button>'
          + '<button id="bj-stand" style="padding:10px 22px;border:none;border-radius:9px;background:#dc2626;color:#fff;font-weight:800;cursor:pointer">Parar</button>'
        : '<button id="bj-again" style="padding:10px 22px;border:none;border-radius:9px;background:#10b981;color:#fff;font-weight:800;cursor:pointer">Nova Rodada</button>'
          + '<button id="bj-menu" style="padding:10px 18px;border:1px solid #94a3b8;border-radius:9px;background:rgba(0,0,0,.3);color:#fff;font-weight:700;cursor:pointer">Menu</button>')
      + '</div></div>';
    if (ui.querySelector('#bj-hit')) ui.querySelector('#bj-hit').onclick = hit;
    if (ui.querySelector('#bj-stand')) ui.querySelector('#bj-stand').onclick = stand;
    if (ui.querySelector('#bj-again')) ui.querySelector('#bj-again').onclick = startRound;
    if (ui.querySelector('#bj-menu')) ui.querySelector('#bj-menu').onclick = function () { phase = 'menu'; renderUI(); };
  }

  renderUI();
  return {
    update: function () {},
    render: function () {
      c.fillStyle = '#052e16';
      c.fillRect(0, 0, W, H);
    },
    destroy: function () { ui.innerHTML = ''; }
  };
}`;

function stripFence(raw) {
  const m = raw.trim().match(/^```(?:json|html|js|javascript)?\s*([\s\S]*?)```$/i);
  return m ? m[1].trim() : raw.trim();
}

export function parseAIResponse(rawText) {
  const clean = stripFence(rawText);
  if (!clean) throw new Error('Cole a resposta da IA primeiro.');

  // 1) Página HTML5 completa
  if (/^<!doctype\s+html/i.test(clean) || /^<html[\s>]/i.test(clean)) {
    const titleMatch = clean.match(/<title[^>]*>([^<]+)<\/title>/i);
    return { kind: 'html', title: titleMatch ? titleMatch[1].trim() : 'Jogo IA (HTML)', customHTML: clean, mode: 'custom' };
  }

  // 2) JSON estruturado (hybrid / nodes / scene)
  if (clean.startsWith('{')) {
    const parsed = JSON.parse(clean);
    if (parsed.customHTML) {
      return { kind: 'html', title: parsed.title || 'Jogo IA (HTML)', description: parsed.description || '', customHTML: parsed.customHTML, mode: 'custom' };
    }
    if (parsed.customCode) {
      return { kind: 'code', title: parsed.title || 'Jogo IA (JS)', description: parsed.description || '', customCode: parsed.customCode, visualGraph: parsed.visualGraph || null, mode: 'custom' };
    }
    if (parsed.visualGraph || (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges))) {
      return { kind: 'nodes', title: parsed.title || 'Jogo IA (Nodes)', description: parsed.description || '', visualGraph: parsed.visualGraph || parsed, mode: 'nodes' };
    }
    if (parsed.scene) {
      return { kind: 'scene', title: parsed.scene.name || parsed.title || 'Cena IA', data: parsed, mode: '3d' };
    }
  }

  // 3) Código JavaScript puro (ex.: function createGame(ctx) { ... })
  if (/function\s+(createGame|startGame)|const\s+(createGame|startGame)|export\s+function/i.test(clean)) {
    return { kind: 'code', title: 'Jogo IA (JS Custom)', customCode: clean, mode: 'custom' };
  }

  throw new Error('Formato não reconhecido. Cole HTML completo, JS com createGame(ctx) ou JSON { title, customCode / visualGraph }.');
}

export function createAIPanel(ai, onApplied = () => {}, notify = () => {}, onCreateNewGame = () => {}) {
  const wrap = document.createElement('div');
  wrap.className = 'ai-wrap';

  const left = document.createElement('div');
  left.className = 'ai-col';
  const lTitle = document.createElement('div');
  lTitle.className = 'insp-title';
  lTitle.textContent = '1. Gerar Prompt com TODAS as Funções da Engine';
  const promptInstr = document.createElement('input');
  promptInstr.placeholder = 'Ex.: Crie um jogo de cartas Blackjack com apostas, menu inicial e sons';
  const promptOut = document.createElement('textarea');
  promptOut.placeholder = 'O prompt completo com as funções da LLF Game Engine aparecerá aqui para colar no ChatGPT / Claude / Gemini...';
  const lBtns = document.createElement('div');
  lBtns.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
  const btnGen = document.createElement('button');
  btnGen.className = 'btn-primary';
  btnGen.innerHTML = `${icon('sparkles', 12)} <span>Gerar & Copiar Prompt</span>`;
  const btnExample = document.createElement('button');
  btnExample.className = 'btn-green';
  btnExample.innerHTML = `${icon('play', 12)} <span>Exemplo: Jogo de Cartas</span>`;
  lBtns.append(btnGen, btnExample);
  left.append(lTitle, promptInstr, promptOut, lBtns);

  const right = document.createElement('div');
  right.className = 'ai-col';
  const rTitle = document.createElement('div');
  rTitle.className = 'insp-title';
  rTitle.textContent = '2. Colar Resposta da IA & Criar JOGO NOVO DO ZERO';
  const respIn = document.createElement('textarea');
  respIn.placeholder = 'Cole aqui o JSON { "title": "...", "customCode": "..." }, HTML completo (<!DOCTYPE html>...) ou código JS com function createGame(ctx) { ... }';
  const rBtns = document.createElement('div');
  rBtns.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
  const btnNewGame = document.createElement('button');
  btnNewGame.className = 'btn-primary';
  btnNewGame.innerHTML = `${icon('zap', 12)} <span>Criar Novo Jogo do Zero</span>`;
  const btnAddScene = document.createElement('button');
  btnAddScene.innerHTML = `${icon('plus', 12)} <span>Só Adicionar na Cena Atual</span>`;
  const btnUndo = document.createElement('button');
  btnUndo.innerHTML = `${icon('undo', 12)} <span>Rollback</span>`;
  rBtns.append(btnNewGame, btnAddScene, btnUndo);
  right.append(rTitle, respIn, rBtns);

  btnGen.addEventListener('click', async () => {
    const p = ai.buildProjectPrompt(promptInstr.value);
    promptOut.value = p;
    const copied = await ai.copyToClipboard(p);
    if (copied) {
      notify('Prompt completo copiado! Cole em qualquer IA.', 'success');
    } else {
      promptOut.focus();
      promptOut.select();
      notify('Prompt gerado e selecionado! O navegador bloqueou a cópia automática — aperte Ctrl+C.', 'warn');
    }
  });

  btnExample.addEventListener('click', () => {
    const spec = {
      title: 'Blackjack LLF (Cartas)',
      mode: 'custom',
      description: 'Jogo de cartas completo com menu inicial, apostas, dealer IA e sons sintetizados.',
      customCode: EXAMPLE_CARD_GAME_CODE
    };
    respIn.value = JSON.stringify(spec, null, 2);
    onCreateNewGame({ kind: 'code', ...spec });
  });

  btnNewGame.addEventListener('click', () => {
    try {
      const spec = parseAIResponse(respIn.value);
      onCreateNewGame(spec);
    } catch (err) {
      notify(`Erro ao interpretar jogo da IA: ${err.message}`, 'error');
    }
  });

  btnAddScene.addEventListener('click', () => {
    try {
      const res = ai.applyToScene(respIn.value);
      notify(`Adicionado à cena atual (${res.created} nodes).`, 'success');
      onApplied();
    } catch (err) {
      notify(`Erro ao aplicar JSON na cena: ${err.message}`, 'error');
    }
  });

  btnUndo.addEventListener('click', () => {
    const ok = ai.rollback(1);
    notify(ok ? 'Última alteração desfeita.' : 'Nada para desfazer.', ok ? 'info' : 'warn');
    onApplied();
  });

  wrap.append(left, right);
  return { el: wrap, triggerPrompt: () => btnGen.click() };
}

export default createAIPanel;
