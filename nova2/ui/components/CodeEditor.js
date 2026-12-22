// file: engine/ui/components/CodeEditor.js
// Editor de código focado 100% NO JOGO ATUAL (não mistura código interno da Engine!).
// Sincronização bidirecional:
//   - Nodes -> Código: gera automaticamente a versão JS do Visual Script ativo!
//   - Código -> Nodes: converte padrões conhecidos para nodes nativos e coloca qualquer
//     lógica extra em um node `script.custom` ("Script Customizado JS")!

export function createCodeEditor(onRunSandbox = () => {}, onApplyLive = () => {}, onNotify = () => {}, callbacks = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'code-wrap';

  const bar = document.createElement('div');
  bar.className = 'code-bar';

  const fileSel = document.createElement('select');
  fileSel.innerHTML =
    '<option value="@graph">⚡ Visual Script → Código JS (Sincronizado)</option>' +
    '<option value="@custom">🎮 Código Customizado do Jogo (IA / JS)</option>' +
    '<option value="@live">🧩 Script Live da Cena</option>';
  fileSel.style.maxWidth = '280px';

  const snippets = document.createElement('select');
  snippets.innerHTML = `
    <option value="">Snippets...</option>
    <option value="vars">Definir vidas/velocidade/pulo</option>
    <option value="score">Score +100 + Som</option>
    <option value="toast">Notificação + Log</option>
    <option value="move">Mover position.x += 2</option>
    <option value="custom">Lógica customizada JS</option>
  `;

  const btnFromNodes = document.createElement('button');
  btnFromNodes.textContent = '⇩ Atualizar dos Nodes';
  btnFromNodes.title = 'Gera o código JS a partir dos nodes atuais do Visual Script';

  const btnToNodes = document.createElement('button');
  btnToNodes.className = 'btn-primary';
  btnToNodes.textContent = '⇄ Código → Nodes';
  btnToNodes.title = 'Envia este código para o Visual Script (cria/atualiza nodes e coloca extras em Script Customizado)';

  const btnApply = document.createElement('button');
  btnApply.className = 'btn-success';
  btnApply.textContent = '⚡ Aplicar na Cena';
  btnApply.title = 'Executa este código ao vivo na cena atual';

  const btnRun = document.createElement('button');
  btnRun.textContent = '▶ Sandbox';
  btnRun.title = 'Executa isolado em Web Worker';

  const statusLbl = document.createElement('span');
  statusLbl.style.marginLeft = 'auto';
  statusLbl.style.color = 'var(--text-2)';
  statusLbl.style.fontSize = '10.5px';
  statusLbl.textContent = 'Sincronizado com o jogo atual';

  bar.append(fileSel, snippets, btnFromNodes, btnToNodes, btnApply, btnRun, statusLbl);

  const editorRow = document.createElement('div');
  editorRow.className = 'code-editor-row';

  const gutter = document.createElement('pre');
  gutter.className = 'code-gutter';
  gutter.textContent = '1';

  const area = document.createElement('textarea');
  area.className = 'code-area';
  area.spellcheck = false;

  const syncLines = () => {
    const count = area.value.split('\n').length;
    let nums = '';
    for (let i = 1; i <= count; i++) nums += i + '\n';
    gutter.textContent = nums;
  };
  area.addEventListener('input', syncLines);
  area.addEventListener('scroll', () => { gutter.scrollTop = area.scrollTop; });

  const loadCurrentMode = () => {
    const v = fileSel.value;
    if (v === '@graph') {
      const code = callbacks.getGraphCode?.() || '// Adicione nodes na aba Visual Script!';
      area.value = code;
      statusLbl.textContent = 'Código gerado do Visual Script';
    } else if (v === '@custom') {
      const code = callbacks.getCustomCode?.() || '// Este jogo ainda não tem código customizado (createGame).\n// Cole ou gere pela aba IA, ou edite aqui e clique "Código → Nodes".';
      area.value = code;
      statusLbl.textContent = 'Código customizado do jogo ativo';
    } else {
      area.value = `// Script Live da cena atual — clique "⚡ Aplicar na Cena"!\nif (node) {\n  node.position.x += 2;\n  node.transform.dirty = true;\n}\nAPI.Game.addScore(50);\nAPI.Audio.playSFX('coin');`;
      statusLbl.textContent = 'Script Live da cena';
    }
    syncLines();
  };

  fileSel.addEventListener('change', loadCurrentMode);

  btnFromNodes.addEventListener('click', () => {
    fileSel.value = '@graph';
    loadCurrentMode();
    onNotify('Código atualizado a partir dos Nodes atuais!', 'info');
  });

  btnToNodes.addEventListener('click', () => {
    const res = callbacks.syncCodeToNodes?.(area.value);
    if (res) {
      const msg = res.customNode
        ? `Sincronizado com Visual Script (${res.matched} nodes + node "Script Customizado JS" criado/atualizado)!`
        : `Sincronizado com Visual Script (${res.matched} nodes atualizados)!`;
      onNotify(msg, 'success');
      statusLbl.textContent = 'Enviado para Visual Script';
    }
  });

  snippets.addEventListener('change', () => {
    const v = snippets.value;
    if (v === 'vars') area.value += `\nsetVar('vidas', 5);\nspeed = 340;\njumpForce = -600;\ngravity = 1100;`;
    if (v === 'score') area.value += `\naddScore(100);\nplayPreset('coin');`;
    if (v === 'toast') area.value += `\nnotify('Fase iniciada!');\nconsole.log('Jogo rodando!');`;
    if (v === 'move') area.value += `\nnode.position.x += 2;`;
    if (v === 'custom') area.value += `\n// Regra customizada (virará node "Script Customizado JS")\nconst bonus = Math.random() > 0.5 ? 50 : 25;`;
    snippets.value = '';
    syncLines();
  });

  btnApply.addEventListener('click', () => {
    if (fileSel.value === '@custom' && callbacks.applyCustomCode) {
      callbacks.applyCustomCode(area.value);
    } else {
      onApplyLive(area.value);
    }
  });
  btnRun.addEventListener('click', () => onRunSandbox(area.value));

  editorRow.append(gutter, area);
  wrap.append(bar, editorRow);

  // Carrega código dos nodes logo após o boot
  setTimeout(loadCurrentMode, 80);

  return {
    el: wrap,
    setCode(code, label = '') {
      area.value = code;
      if (label) statusLbl.textContent = label;
      syncLines();
    },
    getCode: () => area.value,
    refreshFromGraph() {
      if (fileSel.value === '@graph') loadCurrentMode();
    },
    openSourceFile() {
      fileSel.value = '@graph';
      loadCurrentMode();
    }
  };
}

export default createCodeEditor;
