// file: engine/animation/Timeline.js
// Timeline de faixas e keyframes (itens 373–379).

export class Timeline {
  constructor() {
    this.tracks = [];
    this.time = 0;
    this.duration = 5;
    this.playing = false;
  }

  static create() { return new Timeline(); }
  addTrack(track) { this.tracks.push({ keyframes: [], ...track }); return this; }
  addKeyframe(time, value, trackIndex = 0) {
    if (!this.tracks[trackIndex]) this.tracks[trackIndex] = { name: `Track ${trackIndex + 1}`, keyframes: [] };
    this.tracks[trackIndex].keyframes.push({ time, value });
    this.tracks[trackIndex].keyframes.sort((a, b) => a.time - b.time);
    this.duration = Math.max(this.duration, time);
    return this;
  }
  play() { this.playing = true; return this; }
  pause() { this.playing = false; return this; }
  setTime(t) { this.time = Math.max(0, Math.min(this.duration, t)); return this; }
  getDuration() { return this.duration; }
  update(dt) {
    if (!this.playing) return;
    this.time = (this.time + dt) % Math.max(0.001, this.duration);
  }
}

export default Timeline;
