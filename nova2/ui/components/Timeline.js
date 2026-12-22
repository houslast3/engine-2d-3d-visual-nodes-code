// file: engine/ui/components/Timeline.js
export function createTimeline() {
  const wrap = document.createElement('div');
  wrap.style.display = 'flex';
  wrap.style.flexDirection = 'column';
  wrap.style.height = '100%';

  const bar = document.createElement('div');
  bar.style.display = 'flex'; bar.style.alignItems = 'center'; bar.style.gap = '6px'; bar.style.marginBottom = '4px';
  let playing = false;
  let headPct = 22;

  const btnPlay = document.createElement('button');
  btnPlay.textContent = '▶ Playhead';
  btnPlay.style.padding = '2px 8px';
  const timeLbl = document.createElement('span');
  timeLbl.style.fontFamily = 'var(--font-mono)'; timeLbl.style.color = 'var(--text-1)';
  timeLbl.textContent = '00:01.10 / 00:05.00';
  bar.append(btnPlay, timeLbl);

  const tracks = [
    { name: 'VoidRunnerPlayer.pos.y', keys: [5, 28, 52, 78, 95] },
    { name: 'GoalPortal.rot.z', keys: [0, 33, 66, 100] },
    { name: 'CoreOrb_0.emissive', keys: [15, 50, 85] }
  ];

  const heads = [];
  const trackEls = document.createElement('div');
  trackEls.style.overflow = 'auto';
  for (const t of tracks) {
    const row = document.createElement('div');
    row.className = 'timeline-track';
    const lbl = document.createElement('span');
    lbl.style.width = '160px'; lbl.style.color = 'var(--text-1)';
    lbl.textContent = t.name;
    const tb = document.createElement('div');
    tb.className = 'timeline-bar';
    for (const k of t.keys) {
      const key = document.createElement('div');
      key.className = 'timeline-key';
      key.style.left = `calc(${k}% - 4px)`;
      tb.appendChild(key);
    }
    const head = document.createElement('div');
    head.className = 'timeline-head';
    head.style.left = `${headPct}%`;
    tb.appendChild(head);
    heads.push(head);
    row.append(lbl, tb);
    trackEls.appendChild(row);
  }

  let timer = 0;
  btnPlay.addEventListener('click', () => {
    playing = !playing;
    btnPlay.textContent = playing ? '⏸ Pausar' : '▶ Playhead';
    if (playing) {
      timer = setInterval(() => {
        headPct = (headPct + 0.8) % 100;
        heads.forEach((h) => (h.style.left = `${headPct}%`));
        timeLbl.textContent = `00:${((headPct / 100) * 5).toFixed(2).padStart(5, '0')} / 00:05.00`;
      }, 40);
    } else {
      clearInterval(timer);
    }
  });

  wrap.append(bar, trackEls);
  return { el: wrap };
}
export default createTimeline;
