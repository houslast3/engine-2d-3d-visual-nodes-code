// file: engine/ui/components/Toolbar.js
// Toolbar profissional com ícones SVG inline, grupos organizados, badge do projeto ativo e controles Play/Edit.

import { icon } from '../icons.js';

export function createToolbar(actions = {}) {
  const bar = document.createElement('div');
  bar.id = 'toolbar';
  bar.setAttribute('role', 'toolbar');

  // Grupo 1: Ferramentas de transformação + snap
  const gLeft = document.createElement('div');
  gLeft.className = 'tb-group';

  const toolDefs = [
    { id: 'select', ico: 'cursor', key: 'Q', title: 'Selecionar / Câmera (Q)' },
    { id: 'move', ico: 'move', key: 'W', title: 'Mover (W)' },
    { id: 'rotate', ico: 'rotate', key: 'E', title: 'Rotacionar (E)' },
    { id: 'scale', ico: 'scale', key: 'R', title: 'Escalar (R)' }
  ];
  const toolBtns = new Map();
  const setActiveTool = (id) => {
    for (const [k, b] of toolBtns) b.classList.toggle('btn-active', k === id);
    actions.onTool?.(id);
  };
  toolDefs.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = `tb-btn${i === 0 ? ' btn-active' : ''}`;
    b.innerHTML = `${icon(t.ico, 13)}<span class="tb-key">${t.key}</span>`;
    b.title = t.title;
    b.setAttribute('aria-label', t.title);
    b.addEventListener('click', () => setActiveTool(t.id));
    gLeft.appendChild(b);
    toolBtns.set(t.id, b);
  });

  const sep0 = document.createElement('span'); sep0.className = 'tb-sep';

  const btnSnap = document.createElement('button');
  btnSnap.className = 'tb-btn btn-active';
  btnSnap.innerHTML = `${icon('grid', 13)}<span class="tb-key">G</span>`;
  btnSnap.title = 'Snap na Grade (G)';
  btnSnap.addEventListener('click', () => {
    const on = actions.toggleSnap?.();
    btnSnap.classList.toggle('btn-active', Boolean(on));
  });

  const btnUndo = document.createElement('button');
  btnUndo.className = 'tb-btn';
  btnUndo.innerHTML = icon('undo', 13);
  btnUndo.title = 'Desfazer (Ctrl+Z)';
  btnUndo.addEventListener('click', () => actions.undo?.());

  const btnRedo = document.createElement('button');
  btnRedo.className = 'tb-btn';
  btnRedo.innerHTML = icon('redo', 13);
  btnRedo.title = 'Refazer (Ctrl+Y)';
  btnRedo.addEventListener('click', () => actions.redo?.());

  const btnDup = document.createElement('button');
  btnDup.className = 'tb-btn';
  btnDup.innerHTML = icon('copy', 13);
  btnDup.title = 'Duplicar selecionados (Ctrl+D)';
  btnDup.addEventListener('click', () => actions.duplicate?.());

  const btnDel = document.createElement('button');
  btnDel.className = 'tb-btn';
  btnDel.innerHTML = icon('trash', 13);
  btnDel.title = 'Excluir selecionados (Del)';
  btnDel.addEventListener('click', () => actions.remove?.());

  const sep1 = document.createElement('span'); sep1.className = 'tb-sep';

  // Botões rápidos adaptados ao modo 2D / 3D
  const addWrap = document.createElement('div');
  addWrap.className = 'tb-group';
  const updateAddButtons = (mode) => {
    addWrap.innerHTML = '';
    const defs = mode === '2d'
      ? [
          ['platform', 'box', 'Plat'],
          ['moving', 'move', 'Móvel'],
          ['coin', 'coin', 'Moeda'],
          ['enemy', 'skull', 'Inim.'],
          ['checkpoint', 'flag', 'Check'],
          ['goal', 'flag', 'Meta'],
          ['sprite', 'image', 'Sprite'],
          ['background', 'image', 'Fundo']
        ]
      : [
          ['box', 'box', 'Cubo'],
          ['sphere', 'sparkles', 'Esfera'],
          ['cylinder', 'layers', 'Cilind.'],
          ['octahedron', 'sparkles', 'Cristal'],
          ['sprite', 'image', 'Sprite'],
          ['background', 'image', 'Fundo']
        ];
    for (const [kind, ico, label] of defs) {
      const b = document.createElement('button');
      b.className = 'tb-btn tb-add';
      b.innerHTML = `${icon('plus', 11)}<span>${label}</span>`;
      b.title = kind === 'sprite' ? 'Criar elemento Sprite na cena e abrir este editor para desenhar'
        : kind === 'background' ? 'Criar/selecionar o Fundo editável (arraste, redimensione, troque cor ou sprite)'
        : `Adicionar ${label}`;
      b.addEventListener('click', () => actions.addElement?.(kind));
      addWrap.appendChild(b);
    }
  };
  updateAddButtons('3d');

  gLeft.append(sep0, btnSnap, btnUndo, btnRedo, btnDup, btnDel, sep1, addWrap);

  // Grupo central: Play / Stop + badge do projeto ativo
  const gCenter = document.createElement('div');
  gCenter.className = 'tb-group';

  const projPill = document.createElement('span');
  projPill.className = 'tb-proj-pill';
  projPill.innerHTML = `${icon('folder', 12)}<span id="tb-proj-name">Node Jumper 2D</span><b id="tb-proj-mode" class="pill-2d">NODES</b>`;
  projPill.title = 'Clique para abrir a aba Projetos';
  projPill.style.cursor = 'pointer';
  projPill.addEventListener('click', () => actions.openProjects?.());

  const btnPlay = document.createElement('button');
  btnPlay.className = 'tb-btn btn-success';
  btnPlay.innerHTML = `${icon('play', 12)}<span>Play</span>`;
  btnPlay.title = 'Salva e executa o jogo atual usando seus Nodes / Script';
  btnPlay.addEventListener('click', () => actions.playCurrent?.());

  const btnEdit = document.createElement('button');
  btnEdit.className = 'tb-btn btn-primary';
  btnEdit.innerHTML = `${icon('edit', 12)}<span>Editar</span>`;
  btnEdit.title = 'Sair do modo jogo e voltar para o modo edição da cena';
  btnEdit.addEventListener('click', () => actions.editMode?.());

  const btnStop = document.createElement('button');
  btnStop.className = 'tb-btn btn-danger';
  btnStop.innerHTML = `${icon('stop', 12)}<span>Stop</span>`;
  btnStop.title = 'Parar execução do jogo atual';
  btnStop.addEventListener('click', () => actions.stop?.());

  const btnRestart = document.createElement('button');
  btnRestart.className = 'tb-btn';
  btnRestart.innerHTML = `${icon('refresh', 12)}<span>Reiniciar</span>`;
  btnRestart.title = 'Reiniciar partida do jogo atual';
  btnRestart.addEventListener('click', () => actions.restart?.());

  gCenter.append(projPill, btnPlay, btnEdit, btnStop, btnRestart);

  // Grupo direita: Ajuda e IA
  const gRight = document.createElement('div');
  gRight.className = 'tb-group';

  const btnHelp = document.createElement('button');
  btnHelp.className = 'tb-btn';
  btnHelp.innerHTML = `${icon('keyboard', 13)}`;
  btnHelp.title = 'Atalhos de teclado (F1)';
  btnHelp.addEventListener('click', () => actions.showShortcuts?.());

  const btnAI = document.createElement('button');
  btnAI.className = 'tb-btn btn-purple';
  btnAI.innerHTML = `${icon('bot', 13)}<span>IA</span>`;
  btnAI.title = 'Abrir Estúdio IA Copy/Paste';
  btnAI.addEventListener('click', () => actions.copyAIPrompt?.());

  gRight.append(btnHelp, btnAI);

  bar.append(gLeft, gCenter, gRight);
  return {
    el: bar,
    setActiveTool,
    setMode: updateAddButtons,
    setProjectBadge(name, mode) {
      const nEl = bar.querySelector('#tb-proj-name');
      const mEl = bar.querySelector('#tb-proj-mode');
      if (nEl) nEl.textContent = name;
      if (mEl) { mEl.textContent = mode.toUpperCase(); mEl.className = mode === '2d' ? 'pill-2d' : 'pill-3d'; }
    },
    setSnapUI: (on) => btnSnap.classList.toggle('btn-active', Boolean(on))
  };
}
export default createToolbar;
