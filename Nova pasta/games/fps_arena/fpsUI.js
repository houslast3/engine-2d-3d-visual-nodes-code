// file: engine/games/fps_arena/fpsUI.js
// Widgets reais do UI Builder para o "LLF Arena FPS (3D+2D)".
// Podem ser selecionados, movidos, renomeados e estilizados na aba "UI Builder" / "UI Props".

export const FPS_PROJECT_ID = 'proj_llf_fps';

export function getDefaultFpsUIWidgets() {
  return [
    {
      id: 'fps_hud_hp',
      tag: 'progress',
      label: 'Barra HP',
      text: 'VIDA',
      x: 20,
      y: 18,
      w: 210,
      h: 24,
      bg: '#0f172a',
      color: '#22c55e',
      radius: 8,
      value: 100,
      action: 'none'
    },
    {
      id: 'fps_hud_ammo',
      tag: 'badge',
      label: 'Score Badge',
      text: 'MUNIÇÃO: 12 / 12',
      x: 20,
      y: 50,
      w: 175,
      h: 30,
      bg: '#0f172a',
      color: '#38bdf8',
      radius: 12,
      action: 'fps_reload'
    },
    {
      id: 'fps_hud_score',
      tag: 'badge',
      label: 'Score Badge',
      text: 'ABATES: 0 • PTS: 0',
      x: 20,
      y: 88,
      w: 195,
      h: 30,
      bg: '#0f172a',
      color: '#facc15',
      radius: 12,
      action: 'none'
    },
    {
      id: 'fps_hud_wave',
      tag: 'badge',
      label: 'Score Badge',
      text: 'ONDA 1',
      x: 20,
      y: 126,
      w: 110,
      h: 28,
      bg: '#1e1b4b',
      color: '#c4b5fd',
      radius: 12,
      action: 'none'
    },
    {
      id: 'fps_btn_reload',
      tag: 'button',
      label: 'Botão',
      text: 'RECARREGAR (R)',
      x: 20,
      y: 416,
      w: 155,
      h: 36,
      bg: '#0284c7',
      color: '#ffffff',
      radius: 8,
      action: 'fps_reload'
    },
    {
      id: 'fps_btn_restart',
      tag: 'button',
      label: 'Botão',
      text: 'REINICIAR',
      x: 186,
      y: 416,
      w: 120,
      h: 36,
      bg: '#475569',
      color: '#ffffff',
      radius: 8,
      action: 'restart'
    }
  ];
}
