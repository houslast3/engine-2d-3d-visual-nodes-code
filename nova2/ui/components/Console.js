// file: engine/ui/components/Console.js
export function createConsole(logger) {
  const wrap = document.createElement('div');
  wrap.className = 'console-wrap';
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.height = '100%';

  const bar = document.createElement('div');
  bar.style.display = 'flex'; bar.style.gap = '6px'; bar.style.marginBottom = '4px'; bar.style.alignItems = 'center';
  const filter = document.createElement('select');
  filter.innerHTML = `<option value="all">Todos</option><option value="info">Info</option><option value="warn">Warn</option><option value="error">Error</option>`;
  filter.style.padding = '2px 5px';
  const search = document.createElement('input');
  search.placeholder = 'Filtrar logs...';
  search.style.flex = '1'; search.style.padding = '2px 6px';
  const btnClear = document.createElement('button');
  btnClear.textContent = 'Limpar';
  btnClear.style.padding = '2px 8px';
  btnClear.addEventListener('click', () => logger.clear());
  bar.append(filter, search, btnClear);

  const list = document.createElement('div');
  list.className = 'console-list';
  list.style.overflow = 'auto'; list.style.flex = '1';
  wrap.append(bar, list);

  const render = () => {
    list.innerHTML = '';
    const entries = logger.getEntries({ level: filter.value, search: search.value });
    for (const e of entries.slice(-100)) {
      const line = document.createElement('div');
      line.className = `log-${e.level}`;
      line.textContent = `[${e.time}] [${e.level.toUpperCase()}] ${e.message}`;
      list.appendChild(line);
    }
    list.scrollTop = list.scrollHeight;
  };
  filter.addEventListener('change', render);
  search.addEventListener('input', render);
  logger.eventBus?.on('log', render);
  logger.eventBus?.on('log:clear', render);
  render();

  return { el: wrap, refresh: render };
}
export default createConsole;
