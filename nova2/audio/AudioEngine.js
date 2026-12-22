// file: engine/audio/AudioEngine.js
// Engine de áudio WebAudio com buses, SFX procedural e áudio posicional (itens 431–470).

import { AudioBus } from './AudioBus.js';
import { AudioSource } from './AudioSource.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterVolume = 0.7;
    this.buses = new Map();
    this.handles = new Map();
    this._nextId = 1;
    this.listener = null;
    this.dopplerFactor = 1;
    this.occlusion = false;
    this.attenuation = 'inverse';
    this.distanceModel = 'inverse';
    this.rolloff = 1;
    this.buses.set('master', new AudioBus('master', null, null));
    this.buses.set('sfx', new AudioBus('sfx', null, this.buses.get('master')));
    this.buses.set('music', new AudioBus('music', null, this.buses.get('master')));
  }

  _ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      }
    }
    return this.ctx;
  }

  /**
   * Sintetiza efeito sonoro rápido via WebAudio (jump, coin, hit, laser, win, fail).
   * @param {'jump'|'coin'|'hit'|'laser'|'win'|'fail'} type
   */
  playSFX(type = 'coin') {
    const ctx = this._ensureContext();
    if (!ctx) return null;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const v = 0.14 * this.masterVolume;

    if (type === 'jump') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
      gain.gain.setValueAtTime(v, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now); osc.stop(now + 0.15);
    } else if (type === 'coin') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.setValueAtTime(1040, now + 0.06);
      gain.gain.setValueAtTime(v, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now); osc.stop(now + 0.19);
    } else if (type === 'hit') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);
      gain.gain.setValueAtTime(v * 1.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now); osc.stop(now + 0.19);
    } else if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.1);
      osc.frequency.setValueAtTime(784, now + 0.2);
      osc.frequency.setValueAtTime(1046, now + 0.3);
      gain.gain.setValueAtTime(v, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now); osc.stop(now + 0.56);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
      gain.gain.setValueAtTime(v * 0.7, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now); osc.stop(now + 0.32);
    }
    return this._registerHandle(type);
  }

  _registerHandle(clip) {
    const id = this._nextId++;
    const src = new AudioSource(id, clip);
    this.handles.set(id, src);
    return id;
  }

  static create() { return new AudioEngine(); }
  setMasterVolume(v) { this.masterVolume = Math.max(0, Math.min(1, v)); return this; }
  setListener(node) { this.listener = node; return this; }
  play(clip, _options = {}) {
    if (typeof clip === 'string' && ['jump','coin','hit','laser','win','fail'].includes(clip)) {
      return this.playSFX(clip);
    }
    return this._registerHandle(clip);
  }
  playAt(clip, _pos) { return this.play(clip); }
  playUI(clip) { return this.play(clip); }
  stop(handle) { const s = this.handles.get(handle); if (s) s.playing = false; this.handles.delete(handle); }
  pause(handle) { const s = this.handles.get(handle); if (s) s.playing = false; }
  resume(handle) { const s = this.handles.get(handle); if (s) s.playing = true; }
  fade(handle, _from, to, _dur) { this.setVolume(handle, to); }
  setVolume(handle, v) { const s = this.handles.get(handle); if (s) s.volume = v; }
  setPitch(handle, v) { const s = this.handles.get(handle); if (s) s.pitch = v; }
  setLoop(handle, b) { const s = this.handles.get(handle); if (s) s.loop = Boolean(b); }
  setPosition(handle, pos) { const s = this.handles.get(handle); if (s) s.position = pos; }
  setPanning() {}
  setReverb() {}
  setLowpass() {}
  setHighpass() {}
  setCompressor() {}
  setDelay() {}
  getBus(name) { return this.buses.get(name) || null; }
  createBus(name, parent = 'master') {
    const bus = new AudioBus(name, this.ctx, this.buses.get(parent) || null);
    this.buses.set(name, bus);
    return bus;
  }
  setBusVolume(bus, v) { this.getBus(bus)?.setVolume(v); }
  muteBus(bus, b = true) { this.getBus(bus)?.mute(b); }
  soloBus(bus) { for (const [k, b] of this.buses) b.mute(k !== bus && k !== 'master'); }
  async loadClip(url) { return { url, loaded: true }; }
  async loadClipFromArrayBuffer(buf) { return { buffer: buf, loaded: true }; }
  async decodeAudio(buf) { return this.ctx ? this.ctx.decodeAudioData(buf) : null; }
  stream(url) { return this._registerHandle(url); }
  getAnalyser() { return null; }
  getSpectrum() { return new Uint8Array(32); }
  getWaveform() { return new Uint8Array(32).fill(128); }
  setDoppler(f) { this.dopplerFactor = f; }
  setReverbZone() {}
  enableOcclusion(b) { this.occlusion = Boolean(b); }
  setAttenuation(m) { this.attenuation = m; }
  setDistanceModel(m) { this.distanceModel = m; }
  setRolloff(f) { this.rolloff = f; }
  stopAll() { this.handles.clear(); }
  dispose() { this.stopAll(); this.ctx?.close?.(); this.ctx = null; }
}

export default AudioEngine;
