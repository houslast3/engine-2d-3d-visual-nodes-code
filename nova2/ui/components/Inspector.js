// file: engine/ui/components/Inspector.js
// Inspector avançado da LLF Game Engine:
// - Sliders sincronizados em TODOS os parâmetros numéricos
// - Seção completa de Colisão & Física em TODOS os elementos (box/sphere/cylinder/capsule/circle/mask)
// - Suporte a seleção múltipla, material, sprite customizado, propriedades e ações.

import { createPanel } from '../layout/Panel.js';
import { icon } from '../icons.js';

export function createInspector(onChanged = () => {}, onOpenScript = () => {}, onDuplicate = () => {}, onDelete = () => {}, spriteActions = {}) {
  const panel = createPanel('Inspector', 'panel-inspector');

  const renderSliderNum = (label, value, min, max, step, onVal) => {
    const row = document.createElement('div');
    row.className = 'insp-srow';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const rng = document.createElement('input');
    rng.type = 'range';
    rng.min = String(min);
    rng.max = String(max);
    rng.step = String(step);
    rng.value = String(value ?? 0);
    const num = document.createElement('input');
    num.type = 'number';
    num.step = String(step);
    num.value = Number(value ?? 0).toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0);
    rng.addEventListener('input', () => {
      const v = parseFloat(rng.value) || 0;
      num.value = v.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0);
      onVal(v);
    });
    num.addEventListener('input', () => {
      const v = parseFloat(num.value) || 0;
      rng.value = String(Math.max(min, Math.min(max, v)));
      onVal(v);
    });
    row.append(lbl, rng, num);
    return row;
  };

  const renderVec3Sliders = (label, vec, min, max, step, onChange) => {
    const box = document.createElement('div');
    box.className = 'insp-vec3-box';
    const head = document.createElement('div');
    head.className = 'insp-sublabel';
    head.textContent = label;
    box.appendChild(head);
    ['x', 'y', 'z'].forEach((axis) => {
      box.appendChild(renderSliderNum(axis.toUpperCase(), vec[axis] ?? 0, min, max, step, (v) => {
        vec[axis] = v;
        onChange();
      }));
    });
    return box;
  };

  const inspect = (nodesOrNode) => {
    panel.body.innerHTML = '';
    const list = Array.isArray(nodesOrNode) ? nodesOrNode.filter(Boolean) : (nodesOrNode ? [nodesOrNode] : []);

    if (list.length === 0) {
      panel.body.innerHTML = '<div style="color:var(--text-2);padding:12px;text-align:center;line-height:1.5">Clique em um objeto na Viewport ou Hierarquia.<br><br>Use <b>Q/W/E/R</b> ou o <b>Cubo 3D</b> para navegar.<br><b>Shift+Clique</b> seleciona vários!</div>';
      return;
    }

    if (list.length > 1) {
      const sec = document.createElement('div');
      sec.className = 'insp-section';
      sec.innerHTML = `<div class="insp-title">Seleção Múltipla (${list.length} objetos)</div>`;
      const names = document.createElement('div');
      names.style.cssText = 'color:var(--text-1);font-size:11px;margin-bottom:8px;max-height:110px;overflow:auto;';
      names.innerHTML = list.map((n) => `• ${n.name}`).join('<br>');
      sec.appendChild(names);
      const colAll = document.createElement('input');
      colAll.type = 'color'; colAll.value = '#4f8cff'; colAll.style.cssText = 'width:100%;height:26px;margin-bottom:6px;';
      colAll.addEventListener('input', () => {
        list.forEach((n) => { n.color = colAll.value; if (n.material) n.material.setColor(colAll.value); });
      });
      sec.appendChild(colAll);
      const btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex;gap:4px;';
      const bDup = document.createElement('button'); bDup.innerHTML = `${icon('copy', 12)} Duplicar`; bDup.style.flex = '1';
      bDup.addEventListener('click', () => onDuplicate(list));
      const bDel = document.createElement('button'); bDel.className = 'btn-danger'; bDel.innerHTML = `${icon('trash', 12)} Excluir`;
      bDel.addEventListener('click', () => onDelete(list));
      btnRow.append(bDup, bDel);
      sec.appendChild(btnRow);
      panel.body.appendChild(sec);
      return;
    }

    const node = list[0];

    // Identidade
    const secId = document.createElement('div');
    secId.className = 'insp-section';
    secId.innerHTML = `<div class="insp-title">Objeto (${node.type})</div>`;
    const rName = document.createElement('div');
    rName.className = 'insp-row';
    rName.innerHTML = `<label>Nome</label>`;
    const nameInp = document.createElement('input');
    nameInp.value = node.name;
    nameInp.addEventListener('input', () => { node.setName(nameInp.value); onChanged(); });
    rName.appendChild(nameInp);
    secId.appendChild(rName);

    const rTag = document.createElement('div');
    rTag.className = 'insp-row';
    rTag.innerHTML = `<label>Tag</label>`;
    const tagInp = document.createElement('input');
    tagInp.value = node.tag || '';
    tagInp.addEventListener('input', () => { node.setTag(tagInp.value); });
    rTag.appendChild(tagInp);
    secId.appendChild(rTag);

    secId.appendChild(renderSliderNum('Layer', node.layer ?? 0, 0, 10, 1, (v) => { node.layer = Math.round(v); onChanged(); }));
    panel.body.appendChild(secId);

    // Transform com SLIDERS em todos os eixos!
    const secTx = document.createElement('div');
    secTx.className = 'insp-section';
    secTx.innerHTML = '<div class="insp-title">Transform (Sliders)</div>';
    const posMax = node.size2d ? 1600 : 30;
    const posMin = node.size2d ? -200 : -30;
    const posStep = node.size2d ? 1 : 0.1;
    secTx.appendChild(renderVec3Sliders('Posição', node.position, posMin, posMax, posStep, () => { if (node.transform) node.transform.dirty = true; }));
    secTx.appendChild(renderVec3Sliders('Rotação (rad)', node.rotation, -3.14, 3.14, 0.05, () => { if (node.transform) node.transform.dirty = true; }));
    secTx.appendChild(renderVec3Sliders('Escala', node.scale, 0.1, 6, 0.05, () => { if (node.transform) node.transform.dirty = true; }));
    if (node.size2d) {
      secTx.appendChild(renderSliderNum('Largura 2D', node.size2d.w, 6, 600, 1, (v) => { node.size2d.w = Math.max(4, v); }));
      secTx.appendChild(renderSliderNum('Altura 2D', node.size2d.h, 6, 400, 1, (v) => { node.size2d.h = Math.max(4, v); }));
    }
    panel.body.appendChild(secTx);

    // Sprite & Animação: preview + editar/aplicar/remover (lugar único p/ mexer no sprite do elemento)
    {
      const secSpr = document.createElement('div');
      secSpr.className = 'insp-section';
      secSpr.innerHTML = `<div class="insp-title">${icon('image', 11)} Sprite &amp; Animação</div>`;
      const sprUrl = node.userData?.spriteDataUrl || null;
      const sprFrames = Array.isArray(node.userData?.spriteFrames) ? node.userData.spriteFrames : (sprUrl ? [sprUrl] : []);
      const prevRow = document.createElement('div');
      prevRow.style.cssText = 'display:flex;gap:8px;align-items:center;margin-bottom:6px;';
      if (sprUrl) {
        const thumb = document.createElement('img');
        thumb.src = sprUrl;
        thumb.style.cssText = 'width:52px;height:52px;object-fit:contain;image-rendering:pixelated;background:#0b0e16;border:1px solid #26304a;border-radius:6px;';
        thumb.alt = 'Sprite aplicado';
        prevRow.appendChild(thumb);
      } else {
        const ph = document.createElement('div');
        ph.style.cssText = 'width:52px;height:52px;display:flex;align-items:center;justify-content:center;background:#0b0e16;border:1px dashed #334155;border-radius:6px;font-size:16px;color:#64748b;';
        ph.textContent = '?';
        prevRow.appendChild(ph);
      }
      const sprInfo = document.createElement('div');
      sprInfo.style.cssText = 'font-size:11px;color:var(--text-2);line-height:1.45;';
      sprInfo.textContent = sprUrl
        ? `${sprFrames.length} frame(s)${sprFrames.length > 1 ? ` • animação ${node.userData?.spriteFps || 6} FPS` : ''}`
        : 'Sem sprite aplicado';
      prevRow.append(sprInfo);
      secSpr.appendChild(prevRow);
      if (sprFrames.length > 1) {
        secSpr.appendChild(renderSliderNum('Animação FPS', node.userData?.spriteFps ?? 6, 1, 24, 1, (v) => { node.userData.spriteFps = Math.round(v); }));
      }
      const sprBtns = document.createElement('div');
      sprBtns.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;margin:4px 0;';
      const bEditSpr = document.createElement('button');
      bEditSpr.innerHTML = `${icon('edit', 12)} <span>Editar Sprite</span>`;
      bEditSpr.title = 'Abre a aba Sprites & Tiles para desenhar/animar este elemento';
      bEditSpr.addEventListener('click', () => spriteActions.onEditSprite?.(node));
      const bApplySpr = document.createElement('button');
      bApplySpr.innerHTML = `${icon('check', 12)} <span>Aplicar Editor</span>`;
      bApplySpr.title = 'Aplica o desenho atual do Sprite Editor neste elemento';
      bApplySpr.addEventListener('click', () => spriteActions.onApplyEditorSprite?.(node));
      sprBtns.append(bEditSpr, bApplySpr);
      secSpr.appendChild(sprBtns);
      if (sprUrl) {
        const bRemSpr = document.createElement('button');
        bRemSpr.style.cssText = 'width:100%;font-size:11px;';
        bRemSpr.textContent = 'Remover sprite';
        bRemSpr.addEventListener('click', () => spriteActions.onRemoveSprite?.(node));
        secSpr.appendChild(bRemSpr);
      }
      panel.body.appendChild(secSpr);
    }

    // Colisão & Física (disponível em TODOS os elementos 2D e 3D!)
    if (!node.collider) {
      node.collider = {
        enabled: true,
        isTrigger: false,
        shape: node.size2d ? 'box' : 'box',
        shape2d: 'box',
        w: node.size2d?.w ?? 1,
        h: node.size2d?.h ?? 1,
        d: 1,
        radius: node.size2d ? Math.round(Math.min(node.size2d.w, node.size2d.h) / 2) : 0.5,
        offsetX: 0, offsetY: 0, offsetZ: 0,
        mass: 1, restitution: 0.2, friction: 0.5,
        layer: 'default', mask: 'all'
      };
    }
    const c = node.collider;
    const secCol = document.createElement('div');
    secCol.className = 'insp-section';
    secCol.innerHTML = `<div class="insp-title">${icon('shield', 11)} Colisão & Física</div>`;

    const mkCheck = (lbl, val, fn) => {
      const r = document.createElement('label');
      r.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;margin-bottom:5px;color:var(--text-1);cursor:pointer;';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = Boolean(val);
      cb.addEventListener('change', () => fn(cb.checked));
      r.append(cb, document.createTextNode(lbl));
      return r;
    };
    secCol.appendChild(mkCheck('Colisor ativo (mostrar wireframe)', c.enabled, (v) => { c.enabled = v; }));
    secCol.appendChild(mkCheck('Trigger (atravessável / evento)', c.isTrigger, (v) => { c.isTrigger = v; }));

    const rShape = document.createElement('div');
    rShape.className = 'insp-row';
    rShape.innerHTML = '<label>Forma</label>';
    const shSel = document.createElement('select');
    const shapeOpts = node.size2d
      ? [['box', 'Caixa (Box)'], ['circle', 'Circular'], ['capsule', 'Cápsula'], ['polygon', 'Máscara Sprite']]
      : [['box', 'Caixa (Box)'], ['sphere', 'Esfera (Circular)'], ['cylinder', 'Cilindro'], ['capsule', 'Cápsula'], ['mesh', 'Malha (Mesh)']];
    shapeOpts.forEach(([v, l]) => {
      const o = document.createElement('option'); o.value = v; o.textContent = l; shSel.appendChild(o);
    });
    shSel.value = node.size2d ? (c.shape2d || c.shape || 'box') : (c.shape || 'box');
    shSel.addEventListener('change', () => {
      c.shape = shSel.value;
      c.shape2d = shSel.value;
    });
    rShape.appendChild(shSel);
    secCol.appendChild(rShape);

    secCol.appendChild(renderSliderNum('Offset X', c.offsetX ?? 0, -40, 40, 0.5, (v) => { c.offsetX = v; }));
    secCol.appendChild(renderSliderNum('Offset Y', c.offsetY ?? 0, -40, 40, 0.5, (v) => { c.offsetY = v; }));
    secCol.appendChild(renderSliderNum('Raio', c.radius ?? 1, 0.1, node.size2d ? 160 : 12, node.size2d ? 1 : 0.1, (v) => { c.radius = v; }));
    secCol.appendChild(renderSliderNum('Massa', c.mass ?? 1, 0, 50, 0.5, (v) => { c.mass = v; }));
    secCol.appendChild(renderSliderNum('Quique', c.restitution ?? 0.2, 0, 1, 0.05, (v) => { c.restitution = v; }));
    secCol.appendChild(renderSliderNum('Fricção', c.friction ?? 0.5, 0, 1, 0.05, (v) => { c.friction = v; }));
    panel.body.appendChild(secCol);

    // Material / Cor
    if (node.material || node.color !== null) {
      const secMat = document.createElement('div');
      secMat.className = 'insp-section';
      secMat.innerHTML = '<div class="insp-title">Material / Cor</div>';
      const rCol = document.createElement('div');
      rCol.className = 'insp-row';
      rCol.innerHTML = '<label>Cor</label>';
      const colInp = document.createElement('input');
      colInp.type = 'color';
      colInp.value = node.material?.colorHex || node.color || '#4f8cff';
      colInp.style.cssText = 'height:24px;width:100%';
      colInp.addEventListener('input', () => {
        node.color = colInp.value;
        if (node.material) node.material.setColor(colInp.value);
      });
      rCol.appendChild(colInp);
      secMat.appendChild(rCol);
      if (node.material) {
        secMat.appendChild(renderSliderNum('Roughness', node.material.roughness ?? 0.45, 0.05, 1, 0.05, (v) => {
          node.material.setRoughness(v);
        }));
        secMat.appendChild(renderSliderNum('Metalness', node.material.metalness ?? 0.1, 0, 1, 0.05, (v) => {
          if (node.material.metalness !== undefined) node.material.metalness = v;
        }));
      }
      panel.body.appendChild(secMat);
    }

    // Propriedades de Gameplay (userData com sliders!)
    if (node.userData && Object.keys(node.userData).length > 0) {
      const secUD = document.createElement('div');
      secUD.className = 'insp-section';
      secUD.innerHTML = '<div class="insp-title">Propriedades de Jogo</div>';
      for (const [k, v] of Object.entries(node.userData)) {
        if (k === 'spriteDataUrl' || k === 'spriteFrames' || k === 'collisionMask' || k === 'spriteFps' || k === 'isSprite') continue;
        if (typeof v === 'number') {
          const rngMax = Math.max(100, Math.abs(v) * 2 + 20);
          const rngMin = v < 0 ? -Math.max(100, Math.abs(v) * 2) : 0;
          secUD.appendChild(renderSliderNum(k, v, rngMin, rngMax, Math.abs(v) < 2 ? 0.1 : 1, (nv) => { node.userData[k] = nv; }));
        } else if (typeof v === 'boolean') {
          secUD.appendChild(mkCheck(k, v, (nv) => { node.userData[k] = nv; }));
        } else if (typeof v === 'string' && v.length < 120) {
          const r = document.createElement('div');
          r.className = 'insp-row';
          r.innerHTML = `<label>${k}</label>`;
          const inp = document.createElement('input');
          inp.value = v;
          inp.addEventListener('input', () => { node.userData[k] = inp.value; });
          r.appendChild(inp);
          secUD.appendChild(r);
        }
      }
      panel.body.appendChild(secUD);
    }

    // Ações do Node
    const secAct = document.createElement('div');
    secAct.className = 'insp-section';
    secAct.innerHTML = `<div class="insp-title">Ações (${node.components.length} comps)</div>`;
    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:4px;';
    const btnScript = document.createElement('button');
    btnScript.innerHTML = `${icon('code', 12)} <span>Código</span>`;
    btnScript.addEventListener('click', () => onOpenScript(node));
    const btnDup = document.createElement('button');
    btnDup.innerHTML = `${icon('copy', 12)} <span>Duplicar</span>`;
    btnDup.addEventListener('click', () => onDuplicate([node]));
    btnRow.append(btnScript, btnDup);

    const btnDel = document.createElement('button');
    btnDel.className = 'btn-danger';
    btnDel.style.width = '100%';
    btnDel.innerHTML = `${icon('trash', 12)} <span>Excluir (Del)</span>`;
    btnDel.addEventListener('click', () => onDelete([node]));
    secAct.append(btnRow, btnDel);
    panel.body.appendChild(secAct);
  };

  inspect([]);
  return { el: panel.el, inspect };
}

export default createInspector;
