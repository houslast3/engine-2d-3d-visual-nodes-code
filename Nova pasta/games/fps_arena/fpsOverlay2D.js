// file: engine/games/fps_arena/fpsOverlay2D.js
// Camada 2D integrada em tempo real sobre a cena 3D (arma 1ª pessoa do Sprite Editor,
// mira dinâmica + hitmarker, minimapa/radar tático, partículas de disparo e flash de dano).

import { ARENA_HALF } from './fpsScene3D.js';

export function renderFpsOverlay2D(ctx, w, h, state) {
  ctx.clearRect(0, 0, w, h);
  const { scene, vars = {}, weaponIdleImg, weaponFireImg, particles = [], isPlaying = true, elapsed = 0 } = state;
  const pl = scene?.find?.('JogadorFPS');
  const ud = pl?.userData || { yaw: 0, recoil: 0, muzzle: 0, bob: 0, hitmarker: 0, dmgFlash: 0 };

  // 1. Flash vermelho nas bordas quando toma dano
  if (ud.dmgFlash > 0.01) {
    ctx.save();
    const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.22, w / 2, h / 2, Math.max(w, h) * 0.65);
    grad.addColorStop(0, 'rgba(239,68,68,0)');
    grad.addColorStop(1, `rgba(239,68,68,${Math.min(0.55, ud.dmgFlash * 0.55)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 2. Partículas 2D de impacto / faísca na mira
  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color || '#facc15';
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }

  // 3. Minimapa / Radar 2D no canto superior direito
  if (isPlaying && scene) {
    const mapSize = 118;
    const mx = w - mapSize - 16;
    const my = 126; // abaixo do ViewCube 3D para nunca sobrepor
    const scale = mapSize / (ARENA_HALF * 2);
    const toMap = (wx, wz) => ({
      x: mx + mapSize / 2 + wx * scale,
      y: my + mapSize / 2 + wz * scale
    });

    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 2;
    ctx.fillRect(mx, my, mapSize, mapSize);
    ctx.strokeRect(mx, my, mapSize, mapSize);

    // Coberturas
    ctx.fillStyle = '#475569';
    for (const c of (scene.root?.children || [])) {
      if (c.name?.startsWith('Cobertura_')) {
        const p = toMap(c.position.x, c.position.z);
        ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
      }
    }

    // Pickups (munição amarelo, medkit verde)
    for (const a of (scene.findByTag?.('ammo') || [])) {
      if (!a.visible) continue;
      const p = toMap(a.position.x, a.position.z);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
    }
    for (const m of (scene.findByTag?.('medkit') || [])) {
      if (!m.visible) continue;
      const p = toMap(m.position.x, m.position.z);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
    }

    // Inimigos ativos (vermelho pulsante)
    for (const en of (scene.findByTag?.('enemy') || [])) {
      if (!en.visible) continue;
      const p = toMap(en.position.x, en.position.z);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    // Jogador (seta ciano indicando direção)
    if (pl) {
      const pp = toMap(pl.position.x, pl.position.z);
      ctx.translate(pp.x, pp.y);
      ctx.rotate(-(ud.yaw || 0));
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-4.5, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(186,230,253,0.9)';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RADAR 2D', mx + mapSize / 2, my - 5);
    ctx.restore();
  }

  // 4. Mira central (Crosshair) + Hitmarker
  if (isPlaying) {
    const cx = w / 2, cy = h / 2;
    const spread = 6 + (ud.recoil || 0) * 14;
    ctx.save();
    ctx.strokeStyle = ud.hitmarker > 0 ? '#ef4444' : 'rgba(56, 189, 248, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - spread - 7, cy); ctx.lineTo(cx - spread, cy);
    ctx.moveTo(cx + spread, cy); ctx.lineTo(cx + spread + 7, cy);
    ctx.moveTo(cx, cy - spread - 7); ctx.lineTo(cx, cy - spread);
    ctx.moveTo(cx, cy + spread); ctx.lineTo(cx, cy + spread + 7);
    ctx.stroke();

    // Ponto central
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);

    // Hitmarker X vermelho ao acertar inimigo
    if (ud.hitmarker > 0) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 10); ctx.lineTo(cx - 4, cy - 4);
      ctx.moveTo(cx + 10, cy - 10); ctx.lineTo(cx + 4, cy - 4);
      ctx.moveTo(cx - 10, cy + 10); ctx.lineTo(cx - 4, cy + 4);
      ctx.moveTo(cx + 10, cy + 10); ctx.lineTo(cx + 4, cy + 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Arma em 1ª pessoa (Sprite 2D vindo direto do Sprite Editor!)
  if (isPlaying) {
    const firing = (ud.muzzle || 0) > 0;
    const img = firing ? (weaponFireImg || weaponIdleImg) : weaponIdleImg;
    const wpSize = Math.min(240, Math.max(150, h * 0.42));
    const bobX = Math.sin(ud.bob || 0) * 8;
    const bobY = Math.abs(Math.cos(ud.bob || 0)) * 7;
    const recoilY = (ud.recoil || 0) * 28;
    const wx = w / 2 - wpSize * 0.5 + bobX;
    const wy = h - wpSize + 18 + bobY + recoilY;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, wx, wy, wpSize, wpSize);
    } else {
      // Fallback caso imagem ainda esteja carregando no primeiro frame
      ctx.fillStyle = '#334155';
      ctx.fillRect(w / 2 - 22 + bobX, h - 110 + bobY + recoilY, 44, 110);
      if (firing) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(w / 2 + bobX, h - 118 + bobY, 22, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // 6. Banner de Game Over / Vitória de Onda
  if (isPlaying && vars.estado === 'gameover') {
    ctx.save();
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', w / 2, h / 2 - 14);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Abates: ${vars.abates || 0} • Pontos: ${vars.pontos || 0} • Onda ${vars.onda || 1}`, w / 2, h / 2 + 22);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px sans-serif';
    ctx.fillText('Clique "Reiniciar" para jogar novamente', w / 2, h / 2 + 52);
    ctx.restore();
  } else if (isPlaying && vars.municao === 0) {
    ctx.save();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SEM MUNIÇÃO! APERTE [R] PARA RECARREGAR', w / 2, h / 2 + 48 + Math.sin(elapsed * 8) * 2);
    ctx.restore();
  }
}
