// file: engine/ui/components/AssetBrowser.js
import { createPanel } from '../layout/Panel.js';

export function createAssetBrowser(assets, onSpawnAsset = () => {}) {
  const panel = createPanel('Assets', 'panel-assets');
  const filter = document.createElement('select');
  filter.innerHTML = `<option value="all">Todos</option><option value="model">Modelos</option><option value="texture">Texturas</option><option value="audio">Áudio</option><option value="prefab">Prefabs</option>`;
  filter.style.padding = '1px 4px';
  filter.style.fontSize = '10px';
  panel.actions.appendChild(filter);

  const grid = document.createElement('div');
  grid.className = 'asset-grid';
  panel.body.appendChild(grid);

  const render = () => {
    grid.innerHTML = '';
    const items = assets.list(filter.value);
    for (const a of items) {
      const card = document.createElement('div');
      card.className = 'asset-card';
      card.title = `${a.name} (${a.path})`;
      card.innerHTML = `<span class="asset-icon">${a.icon || '📦'}</span><span>${a.name}</span>`;
      card.addEventListener('click', () => onSpawnAsset(a));
      grid.appendChild(card);
    }
  };
  filter.addEventListener('change', render);
  render();

  return { el: panel.el, refresh: render };
}
export default createAssetBrowser;
