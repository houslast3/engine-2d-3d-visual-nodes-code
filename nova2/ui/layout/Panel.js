// file: engine/ui/layout/Panel.js
export function createPanel(title, id = '') {
  const el = document.createElement('section');
  el.className = 'panel';
  if (id) el.id = id;
  const header = document.createElement('div');
  header.className = 'panel-header';
  const titleEl = document.createElement('span');
  titleEl.textContent = title;
  const actions = document.createElement('div');
  actions.style.display = 'flex';
  actions.style.gap = '4px';
  header.append(titleEl, actions);
  const body = document.createElement('div');
  body.className = 'panel-body';
  el.append(header, body);
  return { el, header, actions, body };
}
export default createPanel;
