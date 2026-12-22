// file: engine/games/test2d/scene.js
// Renderização parallax (3 camadas), entidades baseadas em Nodes, partículas e overlay de edição 2D.

import { drawProceduralPlayer } from './player.js';

// Cache de imagens de sprite aplicado pelo Sprite Editor (dataUrl -> Image)
const spriteImageCache = new Map();
function getCachedSpriteImage(url) {
  let img = spriteImageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    if (spriteImageCache.size > 64) spriteImageCache.clear();
    spriteImageCache.set(url, img);
  }
  return img;
}

export function renderPixelDash(ctx, w, h, state) {
  const { nodes, camX, camY, zoom, particles, time, selectedIds, marquee, showGrid, gridSize, activeTool, isEditing, layers } = state;
  const z = zoom || 1;

  // Céu gradiente dark cyber
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#070a14');
  sky.addColorStop(0.65, '#131d36');
  sky.addColorStop(1, '#1e293b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Camada parallax 1: estrelas
  ctx.fillStyle = 'rgba(226,232,240,0.6)';
  for (let i = 0; i < 45; i++) {
    const x = ((i * 97 - camX * 0.1) % w + w) % w;
    const y = (i * 53) % (h * 0.65);
    ctx.fillRect(x, y, 2, 2);
  }

  // Camada parallax 2: montanhas distantes
  ctx.fillStyle = '#162038';
  for (let i = -1; i < 8; i++) {
    const bx = i * 240 - ((camX * 0.25) % 240);
    ctx.beginPath();
    ctx.moveTo(bx, h);
    ctx.lineTo(bx + 120, h - 180);
    ctx.lineTo(bx + 240, h);
    ctx.closePath();
    ctx.fill();
  }

  // Camada parallax 3: skyline neon
  ctx.fillStyle = '#0f172a';
  for (let i = -1; i < 16; i++) {
    const bx = i * 95 - ((camX * 0.5) % 95);
    const bh = 80 + ((i * 37) & 63);
    ctx.fillRect(bx, h - bh, 72, bh);
    ctx.fillStyle = 'rgba(79,140,255,0.22)';
    ctx.fillRect(bx + 10, h - bh + 16, 12, 8);
    ctx.fillRect(bx + 36, h - bh + 32, 12, 8);
    ctx.fillStyle = '#0f172a';
  }

  ctx.save();
  ctx.scale(z, z);
  ctx.translate(-camX, -camY);

  // Grade do editor de mapa 2D
  if (showGrid && isEditing) {
    const g = gridSize || 20;
    const startX = Math.floor(camX / g) * g;
    const endX = camX + w / z + g;
    const startY = Math.floor(camY / g) * g;
    const endY = camY + h / z + g;
    ctx.strokeStyle = 'rgba(79,140,255,0.12)';
    ctx.lineWidth = 1 / z;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += g) { ctx.moveTo(x, startY); ctx.lineTo(x, endY); }
    for (let y = startY; y <= endY; y += g) { ctx.moveTo(startX, y); ctx.lineTo(endX, y); }
    ctx.stroke();
  }

  // Desenha todos os Nodes reais da cena 2D respeitando sistema de Layers
  const layerMap = layers ? new Map(layers.map((l, idx) => [l.id ?? idx, l])) : null;
  const layerOrder = layers ? new Map(layers.map((l, idx) => [l.id ?? idx, idx])) : null;
  const ordered = [...nodes]
    .filter((n) => {
      if (!n.visible) return false;
      if (layerMap) {
        const ly = layerMap.get(n.layer ?? 1);
        if (ly && ly.visible === false) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const la = layerOrder ? (layerOrder.get(a.layer ?? 1) ?? a.layer ?? 1) : (a.layer ?? 0);
      const lb = layerOrder ? (layerOrder.get(b.layer ?? 1) ?? b.layer ?? 1) : (b.layer ?? 0);
      return (la - lb) || ((a.zIndex || 0) - (b.zIndex || 0));
    });
  for (const n of ordered) {
    const sz = n.size2d || { w: 40, h: 40 };
    const sw = sz.w * Math.abs(n.scale.x || 1);
    const sh = sz.h * Math.abs(n.scale.y || 1);
    const x = n.position.x;
    const y = n.position.y;
    const rot = n.rotation.z || 0;
    const cx = x + sw * 0.5;
    const cy = y + sh * 0.5;
    const lyAlpha = layerMap?.get(n.layer ?? 1)?.opacity ?? 1;

    ctx.save();
    ctx.globalAlpha = lyAlpha;
    if (rot !== 0) {
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.translate(-cx, -cy);
    }

    // Fundo editável (node na cena) e sprite aplicado pelo Sprite Editor têm prioridade de desenho
    const sprFramesArr = Array.isArray(n.userData?.spriteFrames) && n.userData.spriteFrames.length ? n.userData.spriteFrames : null;
    const sprUrl = sprFramesArr
      ? sprFramesArr[Math.floor((typeof performance !== 'undefined' ? performance.now() / 1000 : 0) * (Number(n.userData?.spriteFps) || 6)) % sprFramesArr.length]
      : n.userData?.spriteDataUrl;
    const sprImg = sprUrl ? getCachedSpriteImage(sprUrl) : null;
    const sprReady = Boolean(sprImg && sprImg.complete && sprImg.naturalWidth > 0);
    if (n.type === 'Background') {
      if (sprReady) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sprImg, x, y, sw, sh);
        ctx.imageSmoothingEnabled = true;
      } else {
        ctx.fillStyle = n.color || '#0b1120';
        ctx.fillRect(x, y, sw, sh);
      }
    } else if (sprUrl) {
      if (sprReady) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sprImg, x, y, sw, sh);
        ctx.imageSmoothingEnabled = true;
      } else {
        ctx.fillStyle = n.color || '#38bdf8';
        ctx.fillRect(x, y, sw, sh);
      }
    } else if (n.type === 'Platform') {
      const isMoving = Boolean(n.userData?.moving);
      ctx.fillStyle = n.color || (isMoving ? '#3b2f63' : '#1e293b');
      ctx.fillRect(x, y, sw, sh);
      ctx.fillStyle = isMoving ? '#a855f7' : '#2ecc71';
      ctx.fillRect(x, y, sw, Math.min(6, sh));
    } else if (n.type === 'Checkpoint') {
      const active = Boolean(n.userData?.active);
      ctx.fillStyle = active ? '#2ecc71' : '#64748b';
      ctx.fillRect(x, y, 6, sh);
      ctx.beginPath();
      ctx.moveTo(x + 6, y);
      ctx.lineTo(x + sw, y + 12);
      ctx.lineTo(x + 6, y + 24);
      ctx.fill();
    } else if (n.type === 'Goal') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x, y, 8, sh);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 8, y, Math.max(24, sw - 8), 24);
      ctx.fillStyle = '#0b0d12';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('FIM', x + 13, y + 16);
    } else if (n.type === 'Collectible') {
      if (!n.userData?.collected) {
        const bob = isEditing ? 0 : Math.sin(time * 5 + x * 0.05) * 4;
        ctx.fillStyle = n.color || '#facc15';
        ctx.beginPath();
        ctx.arc(cx, cy + bob, Math.min(sw, sh) * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (n.type === 'Enemy') {
      ctx.fillStyle = n.color || '#ef4444';
      ctx.fillRect(x, y, sw, sh);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + sw * 0.18, y + sh * 0.25, sw * 0.22, sh * 0.22);
      ctx.fillRect(x + sw * 0.6, y + sh * 0.25, sw * 0.22, sh * 0.22);
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(x + sw * 0.25, y + sh * 0.32, sw * 0.1, sh * 0.1);
      ctx.fillRect(x + sw * 0.67, y + sh * 0.32, sw * 0.1, sh * 0.1);
    } else if (n.type === 'Player') {
      const pState = {
        x, y, w: sw, h: sh,
        facing: n.userData?.facing ?? 1,
        animTime: n.userData?.animTime ?? 0,
        animState: n.userData?.animState ?? 'idle'
      };
      drawProceduralPlayer(ctx, pState, 0);
    } else {
      // Genérico (bloco decorativo criado pelo usuário)
      ctx.fillStyle = n.color || '#4f8cff';
      ctx.fillRect(x, y, sw, sh);
      ctx.strokeStyle = '#e6e9f0';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, sw, sh);
    }

    // Gizmo de seleção (caixa + alças de redimensionamento e rotação)
    if (selectedIds?.has(n.id)) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 / z;
      ctx.setLineDash([4 / z, 3 / z]);
      ctx.strokeRect(x - 2, y - 2, sw + 4, sh + 4);
      ctx.setLineDash([]);

      // Rótulo do node selecionado
      ctx.fillStyle = '#38bdf8';
      ctx.font = `bold ${Math.max(10, 10 / z)}px system-ui, sans-serif`;
      ctx.fillText(n.name, x, y - 7);

      // Alça de escala no canto inferior direito
      if (activeTool === 'scale' || activeTool === 'select' || activeTool === 'move') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(x + sw - 5, y + sh - 5, 10, 10);
      }
      // Alça de rotação no topo
      if (activeTool === 'rotate') {
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2 / z;
        ctx.beginPath(); ctx.moveTo(cx, y - 2); ctx.lineTo(cx, y - 22); ctx.stroke();
        ctx.fillStyle = '#a855f7';
        ctx.beginPath(); ctx.arc(cx, y - 24, 6, 0, Math.PI * 2); ctx.fill();
      }
      // Alça de movimento (setas X/Y)
      if (activeTool === 'move') {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2 / z;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 28, cy); ctx.stroke();
        ctx.strokeStyle = '#22c55e';
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 28); ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Partículas
  for (const pt of particles) {
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = Math.max(0, pt.life);
    ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Retângulo de seleção múltipla (marquee — aceita {x,y,w,h} ou {x1,y1,x2,y2})
  if (marquee) {
    const mx = marquee.w !== undefined ? marquee.x : Math.min(marquee.x1, marquee.x2);
    const my = marquee.h !== undefined ? marquee.y : Math.min(marquee.y1, marquee.y2);
    const mw = marquee.w !== undefined ? marquee.w : Math.abs(marquee.x2 - marquee.x1);
    const mh = marquee.h !== undefined ? marquee.h : Math.abs(marquee.y2 - marquee.y1);
    ctx.fillStyle = 'rgba(79,140,255,0.18)';
    ctx.strokeStyle = '#4f8cff';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);
  }
}
