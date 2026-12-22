// file: engine/ui/components/CommandPalette.js
export function createCommandPalette(commands = []) {
  const overlay = document.createElement('div');
  overlay.id = 'cmd-palette';
  const box = document.createElement('div');
  box.className = 'cmd-box';
  const input = document.createElement('input');
  input.placeholder = 'Digite um comando (ex.: Play, 2D, IA, Salvar, Fractal)...';
  const list = document.createElement('div');
  list.className = 'cmd-list';
  box.append(input, list);
  overlay.appendChild(box);

  const render = () => {
    list.innerHTML = '';
    const q = input.value.toLowerCase();
    for (const cmd of commands.filter((c) => !q || c.label.toLowerCase().includes(q))) {
      const item = document.createElement('div');
      item.className = 'cmd-item';
      item.innerHTML = `<span>${cmd.label}</span><span style="color:var(--text-2);font-size:10.5px">${cmd.hint || ''}</span>`;
      item.addEventListener('click', () => { close(); cmd.run?.(); });
      list.appendChild(item);
    }
  };

  const open = () => { overlay.classList.add('open'); input.value = ''; render(); input.focus(); };
  const close = () => { overlay.classList.remove('open'); };

  input.addEventListener('input', render);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
    if (e.key === 'Escape') close();
  });

  document.body.appendChild(overlay);
  return { open, close };
}
export default createCommandPalette;
