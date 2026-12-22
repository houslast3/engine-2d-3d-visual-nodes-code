// file: engine/ui/components/AudioStudio.js
// Estúdio de Áudio da LLF Game Engine:
// 1) Sintetizador Web Audio complexo (ADSR, Filter, LFO Vibrato, Noise, Delay, Pitch Slide, Piano)
// 2) Upload de arquivos de áudio locais (.mp3 / .wav / .ogg)
// 3) Integração Freesound API (busca, preview e importação)
// Expõe window.LLFAudioSynth para scripts e Visual Script nodes.

import { icon } from '../icons.js';

export const SYNTH_PRESETS = {
  jump:      { wave: 'square',   freq: 260, slide: 420, duration: 0.22, gain: 0.18, attack: 0.005, decay: 0.05, sustain: 0.5, release: 0.08, cutoff: 4200, q: 1, lfoRate: 0, lfoDepth: 0, noise: 0, delay: 0.0 },
  coin:      { wave: 'sine',     freq: 988, slide: 330, duration: 0.24, gain: 0.22, attack: 0.002, decay: 0.04, sustain: 0.6, release: 0.12, cutoff: 9000, q: 1, lfoRate: 0, lfoDepth: 0, noise: 0, delay: 0.15 },
  laser:     { wave: 'sawtooth', freq: 880, slide: -680, duration: 0.20, gain: 0.16, attack: 0.002, decay: 0.04, sustain: 0.4, release: 0.06, cutoff: 5200, q: 4, lfoRate: 0, lfoDepth: 0, noise: 0.08, delay: 0.12 },
  explosion: { wave: 'sawtooth', freq: 120, slide: -95, duration: 0.55, gain: 0.26, attack: 0.005, decay: 0.15, sustain: 0.35, release: 0.25, cutoff: 900, q: 2, lfoRate: 12, lfoDepth: 15, noise: 0.85, delay: 0.2 },
  powerup:   { wave: 'triangle', freq: 330, slide: 560, duration: 0.42, gain: 0.22, attack: 0.01, decay: 0.06, sustain: 0.7, release: 0.14, cutoff: 7000, q: 2, lfoRate: 14, lfoDepth: 28, noise: 0, delay: 0.18 },
  hit:       { wave: 'square',   freq: 190, slide: -120, duration: 0.14, gain: 0.24, attack: 0.001, decay: 0.04, sustain: 0.2, release: 0.06, cutoff: 1600, q: 2, lfoRate: 0, lfoDepth: 0, noise: 0.45, delay: 0 },
  click:     { wave: 'sine',     freq: 660, slide: 120, duration: 0.06, gain: 0.14, attack: 0.001, decay: 0.02, sustain: 0.1, release: 0.02, cutoff: 6000, q: 1, lfoRate: 0, lfoDepth: 0, noise: 0, delay: 0 },
  victory:   { wave: 'triangle', freq: 523, slide: 523, duration: 0.65, gain: 0.22, attack: 0.01, decay: 0.08, sustain: 0.75, release: 0.25, cutoff: 8000, q: 1.5, lfoRate: 6, lfoDepth: 14, noise: 0, delay: 0.25 }
};

class LLFAudioSynthEngine {
  constructor() {
    this.ctx = null;
    this.customSounds = {};
    this.files = [];
  }
  ensureCtx() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }
  play(params = {}) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const p = { ...SYNTH_PRESETS.coin, ...params };
    const now = ctx.currentTime;
    const dur = Math.max(0.03, Number(p.duration || 0.2));
    const attack = Math.max(0.001, Number(p.attack ?? 0.005));
    const decay = Math.max(0.005, Number(p.decay ?? 0.05));
    const sustain = Math.max(0.001, Math.min(1, Number(p.sustain ?? 0.5)));
    const release = Math.max(0.01, Number(p.release ?? 0.08));
    const totalDur = dur + release;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(80, Number(p.cutoff ?? 4200)), now);
    filter.Q.setValueAtTime(Math.max(0.1, Number(p.q ?? 1)), now);

    const env = ctx.createGain();
    const g = Math.max(0.001, Math.min(0.6, Number(p.gain ?? 0.2)));
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(g, now + attack);
    env.gain.linearRampToValueAtTime(g * sustain, now + attack + decay);
    env.gain.setValueAtTime(g * sustain, now + dur);
    env.gain.exponentialRampToValueAtTime(0.0001, now + totalDur);

    const out = ctx.createGain();
    out.gain.value = 1;
    filter.connect(env);
    env.connect(out);
    out.connect(ctx.destination);

    if (Number(p.delay || 0) > 0.01) {
      const dly = ctx.createDelay(0.6);
      dly.delayTime.value = 0.14;
      const fb = ctx.createGain();
      fb.gain.value = Math.min(0.65, Number(p.delay));
      env.connect(dly);
      dly.connect(fb);
      fb.connect(dly);
      dly.connect(ctx.destination);
    }

    const osc = ctx.createOscillator();
    osc.type = ['sine', 'square', 'sawtooth', 'triangle'].includes(p.wave) ? p.wave : 'square';
    const f0 = Math.max(30, Number(p.freq || 440));
    const f1 = Math.max(30, f0 + Number(p.slide || 0));
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + dur);

    if (Number(p.lfoRate || 0) > 0 && Number(p.lfoDepth || 0) > 0) {
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = Number(p.lfoRate);
      lfoG.gain.value = Number(p.lfoDepth);
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + totalDur + 0.05);
    }

    osc.connect(filter);
    osc.start(now);
    osc.stop(now + totalDur + 0.05);

    if (Number(p.noise || 0) > 0.01) {
      const len = Math.floor(ctx.sampleRate * totalDur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const nGain = ctx.createGain();
      nGain.gain.value = Math.min(1, Number(p.noise));
      src.connect(nGain);
      nGain.connect(filter);
      src.start(now);
      src.stop(now + totalDur + 0.05);
    }
  }
  playPreset(name) {
    if (this.customSounds[name]) return this.play(this.customSounds[name]);
    return this.play(SYNTH_PRESETS[name] || SYNTH_PRESETS.coin);
  }
  saveCustom(name, params) {
    this.customSounds[name] = { ...params };
  }
}

if (typeof window !== 'undefined' && !window.LLFAudioSynth) {
  window.LLFAudioSynth = new LLFAudioSynthEngine();
}

export function createAudioStudio(onNotify = () => {}) {
  const synth = window.LLFAudioSynth || new LLFAudioSynthEngine();
  const state = { ...SYNTH_PRESETS.jump, name: 'meu_som' };

  const wrap = document.createElement('div');
  wrap.className = 'audio-studio';

  // Top bar
  const top = document.createElement('div');
  top.className = 'as-top';
  top.innerHTML = `<span class="as-brand">${icon('music', 14)} <b>Estúdio de Áudio & Sintetizador</b></span>`;
  const btnPlay = document.createElement('button');
  btnPlay.className = 'btn-green';
  btnPlay.innerHTML = `${icon('play', 12)} <span>Tocar Som</span>`;
  btnPlay.addEventListener('click', () => { synth.play(state); drawWave(); });

  const nameInp = document.createElement('input');
  nameInp.value = state.name;
  nameInp.placeholder = 'Nome do SFX';
  nameInp.style.width = '130px';
  nameInp.addEventListener('input', () => { state.name = nameInp.value.trim() || 'som'; });

  const btnSave = document.createElement('button');
  btnSave.className = 'btn-primary';
  btnSave.innerHTML = `${icon('save', 12)} <span>Salvar SFX</span>`;
  btnSave.addEventListener('click', () => {
    synth.saveCustom(state.name, state);
    renderLibrary();
    onNotify(`SFX "${state.name}" salvo! Use no Visual Script.`);
  });
  top.append(nameInp, btnPlay, btnSave);

  // Body 3 columns
  const grid = document.createElement('div');
  grid.className = 'as-grid';

  // Col 1: Synth Controls
  const colSynth = document.createElement('div');
  colSynth.className = 'as-card';
  colSynth.innerHTML = `<div class="insp-title">Sintetizador (Web Audio)</div>`;

  const waveCanvas = document.createElement('canvas');
  waveCanvas.width = 360;
  waveCanvas.height = 76;
  waveCanvas.className = 'as-wave';
  colSynth.appendChild(waveCanvas);

  const presetRow = document.createElement('div');
  presetRow.className = 'as-presets';
  Object.keys(SYNTH_PRESETS).forEach((k) => {
    const b = document.createElement('button');
    b.textContent = k;
    b.addEventListener('click', () => {
      Object.assign(state, SYNTH_PRESETS[k]);
      syncControls();
      synth.play(state);
      drawWave();
    });
    presetRow.appendChild(b);
  });
  colSynth.appendChild(presetRow);

  const waveRow = document.createElement('div');
  waveRow.className = 'insp-row';
  waveRow.innerHTML = '<label>Forma Onda</label>';
  const waveSel = document.createElement('select');
  ['sine', 'square', 'sawtooth', 'triangle'].forEach((w) => {
    const o = document.createElement('option'); o.value = w; o.textContent = w; waveSel.appendChild(o);
  });
  waveSel.value = state.wave;
  waveSel.addEventListener('change', () => { state.wave = waveSel.value; drawWave(); });
  waveRow.appendChild(waveSel);
  colSynth.appendChild(waveRow);

  const slidersSpec = [
    ['freq', 'Freq (Hz)', 40, 2000, 1],
    ['slide', 'Slide (Hz)', -1000, 1000, 5],
    ['duration', 'Duração (s)', 0.04, 1.5, 0.01],
    ['gain', 'Volume', 0.02, 0.5, 0.01],
    ['attack', 'Attack', 0.001, 0.3, 0.005],
    ['decay', 'Decay', 0.01, 0.4, 0.01],
    ['sustain', 'Sustain', 0.05, 1, 0.05],
    ['release', 'Release', 0.02, 0.8, 0.01],
    ['cutoff', 'Filtro Hz', 150, 9500, 50],
    ['q', 'Ress. (Q)', 0.5, 14, 0.5],
    ['lfoRate', 'LFO Hz', 0, 30, 1],
    ['lfoDepth', 'LFO Prof.', 0, 120, 2],
    ['noise', 'Ruído Mix', 0, 1, 0.05],
    ['delay', 'Eco / Delay', 0, 0.6, 0.05]
  ];
  const inputs = {};
  const sliderBox = document.createElement('div');
  sliderBox.className = 'as-sliders';
  slidersSpec.forEach(([key, label, min, max, step]) => {
    const row = document.createElement('div');
    row.className = 'as-srow';
    const lbl = document.createElement('label'); lbl.textContent = label;
    const rng = document.createElement('input'); rng.type = 'range'; rng.min = min; rng.max = max; rng.step = step; rng.value = state[key];
    const num = document.createElement('span'); num.className = 'as-sval'; num.textContent = Number(state[key]).toFixed(step < 0.1 ? 2 : 0);
    rng.addEventListener('input', () => {
      state[key] = parseFloat(rng.value);
      num.textContent = Number(state[key]).toFixed(step < 0.1 ? 2 : 0);
      drawWave();
    });
    inputs[key] = { rng, num, step };
    row.append(lbl, rng, num);
    sliderBox.appendChild(row);
  });
  colSynth.appendChild(sliderBox);

  const syncControls = () => {
    waveSel.value = state.wave;
    slidersSpec.forEach(([k, , , , step]) => {
      inputs[k].rng.value = state[k];
      inputs[k].num.textContent = Number(state[k]).toFixed(step < 0.1 ? 2 : 0);
    });
  };

  // Piano interativo C4 - C5
  const piano = document.createElement('div');
  piano.className = 'as-piano';
  const notes = [
    ['C4', 261.6], ['D4', 293.7], ['E4', 329.6], ['F4', 349.2],
    ['G4', 392.0], ['A4', 440.0], ['B4', 493.9], ['C5', 523.3]
  ];
  notes.forEach(([label, freq]) => {
    const k = document.createElement('button');
    k.textContent = label;
    k.addEventListener('click', () => {
      state.freq = freq;
      syncControls();
      synth.play({ ...state, freq, slide: 0 });
      drawWave();
    });
    piano.appendChild(k);
  });
  colSynth.appendChild(piano);

  const drawWave = () => {
    const ctx = waveCanvas.getContext('2d');
    const w = waveCanvas.width, h = waveCanvas.height;
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(99,102,241,0.22)';
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w; x++) {
      const t = x / w;
      const ph = t * Math.PI * 2 * (3 + state.freq / 180);
      let v = Math.sin(ph);
      if (state.wave === 'square') v = Math.sin(ph) >= 0 ? 1 : -1;
      else if (state.wave === 'sawtooth') v = 2 * ((ph / (Math.PI * 2)) % 1) - 1;
      else if (state.wave === 'triangle') v = (2 / Math.PI) * Math.asin(Math.sin(ph));
      const env = t < 0.08 ? t / 0.08 : Math.max(0.05, 1 - (t - 0.08) * 0.9);
      const noise = (Math.random() * 2 - 1) * state.noise * 0.35;
      const y = h / 2 - (v * 0.72 + noise) * env * (h * 0.42);
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  drawWave();

  // Col 2: Upload Local + Biblioteca do Projeto
  const colLib = document.createElement('div');
  colLib.className = 'as-card';
  colLib.innerHTML = `<div class="insp-title">Carregar Som Local & Biblioteca</div>`;
  const upInp = document.createElement('input');
  upInp.type = 'file';
  upInp.accept = 'audio/*';
  upInp.style.cssText = 'width:100%;margin-bottom:8px;font-size:11px;';
  upInp.addEventListener('change', () => {
    const file = upInp.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    synth.files.push({ name: file.name, url, size: file.size });
    renderLibrary();
    onNotify(`Áudio carregado: ${file.name}`);
  });
  const libList = document.createElement('div');
  libList.className = 'as-lib-list';
  colLib.append(upInp, libList);

  const renderLibrary = () => {
    libList.innerHTML = '';
    const customEntries = Object.entries(synth.customSounds);
    if (!customEntries.length && !synth.files.length) {
      libList.innerHTML = '<div style="color:var(--text-2);font-size:11px;padding:6px">Salve um som do sintetizador ou carregue um arquivo .mp3/.wav/.ogg.</div>';
      return;
    }
    customEntries.forEach(([nm, params]) => {
      const r = document.createElement('div');
      r.className = 'as-lib-item';
      r.innerHTML = `<span>${icon('zap', 11)} <b>${nm}</b> <small>(synth)</small></span>`;
      const b = document.createElement('button');
      b.innerHTML = icon('play', 11);
      b.addEventListener('click', () => synth.play(params));
      r.appendChild(b);
      libList.appendChild(r);
    });
    synth.files.forEach((f) => {
      const r = document.createElement('div');
      r.className = 'as-lib-item';
      r.innerHTML = `<span>${icon('volume', 11)} <b>${f.name}</b></span>`;
      const aud = document.createElement('audio');
      aud.src = f.url; aud.controls = true; aud.style.cssText = 'height:24px;width:130px;';
      r.appendChild(aud);
      libList.appendChild(r);
    });
  };
  renderLibrary();

  // Col 3: Freesound API
  const colFS = document.createElement('div');
  colFS.className = 'as-card';
  colFS.innerHTML = `<div class="insp-title">Freesound API</div>
    <div style="font-size:11px;color:var(--text-2);margin-bottom:6px">Cole sua API Key gratuita de <b>freesound.org</b> para buscar e ouvir efeitos sonoros reais na nuvem.</div>`;
  const fsKey = document.createElement('input');
  fsKey.type = 'password';
  fsKey.placeholder = 'Freesound API Key...';
  fsKey.value = localStorage.getItem('llf_freesound_key') || '';
  fsKey.style.cssText = 'width:100%;margin-bottom:6px;';
  fsKey.addEventListener('input', () => localStorage.setItem('llf_freesound_key', fsKey.value.trim()));

  const fsSearchRow = document.createElement('div');
  fsSearchRow.style.cssText = 'display:flex;gap:4px;margin-bottom:8px;';
  const fsQuery = document.createElement('input');
  fsQuery.placeholder = 'Ex: laser, jump, rain...';
  fsQuery.style.flex = '1';
  const fsBtn = document.createElement('button');
  fsBtn.className = 'btn-primary';
  fsBtn.innerHTML = `${icon('search', 12)} <span>Buscar</span>`;
  fsSearchRow.append(fsQuery, fsBtn);

  const fsResults = document.createElement('div');
  fsResults.className = 'as-lib-list';
  fsResults.innerHTML = '<div style="color:var(--text-2);font-size:11px">Pronto para buscar via Freesound API v2.</div>';

  fsBtn.addEventListener('click', async () => {
    const key = fsKey.value.trim();
    const q = fsQuery.value.trim() || 'jump';
    if (!key) {
      fsResults.innerHTML = '<div style="color:#fbbf24;font-size:11px">Informe sua Freesound API Key acima. Enquanto isso, use o Sintetizador ao lado (funciona 100% offline!).</div>';
      return;
    }
    fsResults.innerHTML = '<div style="font-size:11px;color:var(--text-2)">Buscando na Freesound...</div>';
    try {
      const r = await fetch(`https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(q)}&fields=id,name,previews,duration&page_size=8&token=${encodeURIComponent(key)}`);
      const json = await r.json();
      if (!json.results?.length) {
        fsResults.innerHTML = '<div style="font-size:11px;color:var(--text-2)">Nenhum som encontrado.</div>';
        return;
      }
      fsResults.innerHTML = '';
      json.results.forEach((s) => {
        const prev = s.previews?.['preview-hq-mp3'] || s.previews?.['preview-lq-mp3'];
        const row = document.createElement('div');
        row.className = 'as-lib-item';
        row.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:120px" title="${s.name}">${s.name}</span>`;
        const bAdd = document.createElement('button');
        bAdd.textContent = '+ Usar';
        bAdd.addEventListener('click', () => {
          if (prev) {
            synth.files.push({ name: s.name, url: prev });
            renderLibrary();
            onNotify(`Adicionado: ${s.name}`);
          }
        });
        row.appendChild(bAdd);
        fsResults.appendChild(row);
      });
    } catch (e) {
      fsResults.innerHTML = `<div style="color:#f87171;font-size:11px">Erro na busca Freesound: ${e.message}</div>`;
    }
  });
  colFS.append(fsKey, fsSearchRow, fsResults);

  grid.append(colSynth, colLib, colFS);
  wrap.append(top, grid);

  return { el: wrap, synth };
}

export default createAudioStudio;
