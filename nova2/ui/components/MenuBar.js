// file: engine/ui/components/MenuBar.js
// Barra de menus superior estilo IDE profissional com dropdowns organizados e ícones SVG.

import { icon, LLF_LOGO_SVG } from '../icons.js';

export function createMenuBar(actions = {}) {
  const bar = document.createElement('header');
  bar.id = 'menubar';
  bar.setAttribute('role', 'menubar');

  const left = document.createElement('div');
  left.className = 'menu-group';
  const brand = document.createElement('a');
  brand.className = 'brand';
  brand.href = 'index.php';
  brand.title = 'Ir para a Página Inicial / Login / Meus Jogos';
  brand.style.textDecoration = 'none';
  brand.innerHTML = `${LLF_LOGO_SVG}<span>LLF Game Engine</span><span class="brand-ver">v2.0</span>`;
  left.appendChild(brand);

  let openMenu = null;
  const closeAll = () => {
    bar.querySelectorAll('.menu-dropdown').forEach((d) => d.remove());
    bar.querySelectorAll('.menu-item').forEach((b) => b.classList.remove('open'));
    openMenu = null;
  };
  document.addEventListener('click', (e) => {
    if (!bar.contains(e.target)) closeAll();
  });

  const menus = [
    {
      label: 'Arquivo',
      items: [
        { ico: 'home', label: 'Página Inicial / Login', fn: () => { location.href = 'index.php'; } },
        { ico: 'globe', label: 'Galeria Pública de Jogos', fn: () => { location.href = 'index.php?page=gallery'; } },
        { sep: true },
        { ico: 'folder', label: 'Projetos (2D / 3D)', fn: () => actions.openTab?.('projects') },
        { ico: 'plus', label: 'Novo Jogo 3D', fn: () => actions.newProject?.('3d') },
        { ico: 'plus', label: 'Novo Jogo 2D', fn: () => actions.newProject?.('2d') },
        { sep: true },
        { ico: 'download', label: 'Exportar Jogo HTML (.html)', fn: () => actions.exportHTML?.() },
        { ico: 'folder', label: 'Exportar Jogo ZIP (InfinityFree / index.html)', fn: () => actions.exportZIP?.() },
        { ico: 'save', label: 'Salvar Projeto', hint: 'Ctrl+S', fn: () => actions.save?.() }
      ]
    },
    {
      label: 'Editar',
      items: [
        { ico: 'undo', label: 'Desfazer', hint: 'Ctrl+Z', fn: () => actions.undo?.() },
        { ico: 'redo', label: 'Refazer', hint: 'Ctrl+Y', fn: () => actions.redo?.() },
        { sep: true },
        { ico: 'copy', label: 'Duplicar', hint: 'Ctrl+D', fn: () => actions.duplicate?.() },
        { ico: 'trash', label: 'Excluir', hint: 'Del', fn: () => actions.remove?.() },
        { sep: true },
        { ico: 'search', label: 'Paleta de Comandos', hint: 'Ctrl+K', fn: () => actions.commandPalette?.() }
      ]
    },
    {
      label: 'Exibir',
      items: [
        { ico: 'box', label: 'Cena (Viewport)', fn: () => actions.openTab?.('scene') },
        { ico: 'layout', label: 'UI Builder (Tela Cheia)', fn: () => actions.openTab?.('ui') },
        { ico: 'puzzle', label: 'Visual Script', fn: () => actions.openTab?.('visual') },
        { ico: 'code', label: 'Código Fonte', fn: () => actions.openTab?.('code') },
        { ico: 'folder', label: 'Projetos', fn: () => actions.openTab?.('projects') },
        { ico: 'palette', label: 'Draw Lab (130)', fn: () => actions.openTab?.('draw') },
        { sep: true },
        { ico: 'layers', label: 'Layers (Esq.)', fn: () => actions.openLeftTab?.('layers') },
        { ico: 'map', label: 'Mapas (Esq.)', fn: () => actions.openLeftTab?.('maps') },
        { ico: 'grid', label: 'Alternar Snap na Grade', hint: 'G', fn: () => actions.toggleSnap?.() }
      ]
    },
    {
      label: 'Jogo',
      items: [
        { ico: 'play', label: 'Play — Executar Jogo Atual', fn: () => actions.playCurrent?.() },
        { ico: 'edit', label: 'Editar — Voltar ao Editor', fn: () => actions.editMode?.() },
        { ico: 'stop', label: 'Stop — Parar Jogo Atual', fn: () => actions.stop?.() },
        { ico: 'rotate', label: 'Reiniciar Jogo Atual', fn: () => actions.restart?.() }
      ]
    },
    {
      label: 'IA',
      items: [
        { ico: 'bot', label: 'Abrir Estúdio IA', fn: () => actions.openTab?.('ai') },
        { ico: 'sparkles', label: 'Gerar Prompt da Cena', fn: () => actions.copyAIPrompt?.() }
      ]
    },
    {
      label: 'Ajuda',
      items: [
        { ico: 'keyboard', label: 'Atalhos de Teclado', hint: 'F1', fn: () => actions.help?.() },
        { ico: 'help', label: 'Sobre LLF Game Engine', fn: () => actions.about?.() }
      ]
    }
  ];

  for (const menu of menus) {
    const holder = document.createElement('div');
    holder.style.position = 'relative';

    const b = document.createElement('button');
    b.className = 'menu-item';
    b.textContent = menu.label;
    b.setAttribute('aria-label', menu.label);
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasSame = openMenu === menu.label;
      closeAll();
      if (wasSame) return;
      openMenu = menu.label;
      b.classList.add('open');
      const dd = document.createElement('div');
      dd.className = 'menu-dropdown';
      for (const it of menu.items) {
        if (it.sep) {
          const s = document.createElement('div'); s.className = 'menu-sep'; dd.appendChild(s); continue;
        }
        const row = document.createElement('button');
        row.className = 'menu-dd-item';
        const leftSpan = document.createElement('span');
        leftSpan.className = 'menu-dd-label';
        leftSpan.innerHTML = `${icon(it.ico, 13)}<span>${it.label}</span>`;
        row.appendChild(leftSpan);
        if (it.hint) {
          const h = document.createElement('span'); h.className = 'menu-dd-hint'; h.textContent = it.hint; row.appendChild(h);
        }
        row.addEventListener('click', (ev) => { ev.stopPropagation(); closeAll(); it.fn?.(); });
        dd.appendChild(row);
      }
      holder.appendChild(dd);
    });
    holder.appendChild(b);
    left.appendChild(holder);
  }

  const right = document.createElement('div');
  right.className = 'menu-group';
  const btnCmd = document.createElement('button');
  btnCmd.className = 'menu-action';
  btnCmd.innerHTML = `${icon('search', 12)}<span>Comandos</span><kbd>Ctrl+K</kbd>`;
  btnCmd.addEventListener('click', () => actions.commandPalette?.());

  const btnSave = document.createElement('button');
  btnSave.className = 'menu-action btn-primary';
  btnSave.innerHTML = `${icon('save', 12)}<span>Salvar</span>`;
  btnSave.addEventListener('click', () => actions.save?.());

  const btnExport = document.createElement('button');
  btnExport.className = 'menu-action btn-green';
  btnExport.innerHTML = `${icon('download', 12)}<span>Exportar ZIP</span>`;
  btnExport.title = 'Baixar ZIP com index.html, game.js, style.css pronto para jogar ou subir no InfinityFree';
  btnExport.addEventListener('click', () => actions.exportZIP?.());

  const btnHome = document.createElement('a');
  btnHome.className = 'menu-action';
  btnHome.href = 'index.php';
  btnHome.innerHTML = `${icon('home', 12)}<span>Portal</span>`;

  right.append(btnHome, btnCmd, btnExport, btnSave);
  bar.append(left, right);
  return bar;
}
export default createMenuBar;
