// file: engine/animation/AnimationClip.js
// Clipe de animação por keyframes (itens 345–350).

export class AnimationClip {
  constructor(name = 'clip', duration = 1) {
    this.name = name;
    this.duration = duration;
    this.tracks = [];
  }

  static fromKeyframes(track, times, values) {
    const clip = new AnimationClip(track, times[times.length - 1] || 1);
    clip.addTrack({ name: track, times, values });
    return clip;
  }

  static fromGLTF(clip) {
    return new AnimationClip(clip?.name || 'gltfClip', clip?.duration || 1);
  }

  setDuration(d) { this.duration = d; return this; }
  addTrack(track) { this.tracks.push(track); return this; }

  reverse() {
    for (const tr of this.tracks) {
      tr.values.reverse();
    }
    return this;
  }

  sample(t) {
    const out = {};
    for (const tr of this.tracks) {
      if (!tr.times.length) continue;
      let i = 0;
      while (i < tr.times.length - 1 && tr.times[i + 1] < t) i++;
      const t0 = tr.times[i], t1 = tr.times[Math.min(i + 1, tr.times.length - 1)];
      const alpha = t1 > t0 ? Math.max(0, Math.min(1, (t - t0) / (t1 - t0))) : 0;
      const v0 = tr.values[i], v1 = tr.values[Math.min(i + 1, tr.values.length - 1)];
      out[tr.name] = typeof v0 === 'number' ? v0 + (v1 - v0) * alpha : v0;
    }
    return out;
  }
}

export default AnimationClip;
