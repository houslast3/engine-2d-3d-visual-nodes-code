// file: engine/animation/Tween.js
// Sistema de tweens e funções de easing (itens 355–372).

export const Ease = {
  linear: (t) => t,
  quadIn: (t) => t * t,
  quadOut: (t) => t * (2 - t),
  cubicInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  elastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
  bounce: (t) => {
    const n1 = 7.5625, d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
  back: (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  expo: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t))
};

const activeTweens = new Set();

export class TweenInstance {
  constructor(target, from, to, duration, ease = Ease.cubicInOut) {
    this.target = target;
    this.from = { ...from };
    this.to = { ...to };
    this.duration = Math.max(0.001, duration);
    this.ease = typeof ease === 'string' ? (Ease[ease] || Ease.linear) : ease;
    this.elapsed = 0;
    this.delayMs = 0;
    this.isYoyo = false;
    this.repeats = 0;
    this._dir = 1;
    this._updateCbs = [];
    this._completeCbs = [];
    this.cancelled = false;
    activeTweens.add(this);
  }

  delay(ms) { this.delayMs = ms; return this; }
  yoyo(bool) { this.isYoyo = Boolean(bool); return this; }
  repeat(n) { this.repeats = n; return this; }
  onUpdate(fn) { this._updateCbs.push(fn); return this; }
  onComplete(fn) { this._completeCbs.push(fn); return this; }
  cancel() { this.cancelled = true; activeTweens.delete(this); return this; }

  step(dt) {
    if (this.cancelled) return;
    if (this.delayMs > 0) { this.delayMs -= dt * 1000; return; }
    this.elapsed += dt * this._dir;
    const rawT = Math.max(0, Math.min(1, this.elapsed / this.duration));
    const e = this.ease(rawT);
    for (const k of Object.keys(this.to)) {
      const a = this.from[k] ?? 0;
      const b = this.to[k];
      this.target[k] = a + (b - a) * e;
    }
    for (const fn of this._updateCbs) fn(this.target, rawT);
    if ((this._dir === 1 && rawT >= 1) || (this._dir === -1 && rawT <= 0)) {
      if (this.repeats > 0) {
        this.repeats--;
        if (this.isYoyo) this._dir *= -1;
        else this.elapsed = 0;
      } else {
        activeTweens.delete(this);
        for (const fn of this._completeCbs) fn(this.target);
      }
    }
  }
}

export const Tween = {
  to(target, props, dur = 0.5, ease = Ease.cubicInOut) {
    const from = {};
    for (const k of Object.keys(props)) from[k] = target[k] ?? 0;
    return new TweenInstance(target, from, props, dur, ease);
  },
  from(target, props, dur = 0.5, ease = Ease.cubicInOut) {
    const to = {};
    for (const k of Object.keys(props)) { to[k] = target[k] ?? 0; target[k] = props[k]; }
    return new TweenInstance(target, props, to, dur, ease);
  },
  fromTo(target, from, to, dur = 0.5, ease = Ease.cubicInOut) {
    return new TweenInstance(target, from, to, dur, ease);
  },
  delay(ms) { return new Promise((r) => setTimeout(r, ms)); },
  yoyo(tw, bool = true) { return tw?.yoyo ? tw.yoyo(bool) : tw; },
  repeat(tw, n = 1) { return tw?.repeat ? tw.repeat(n) : tw; },
  onUpdate(tw, fn) { return tw?.onUpdate ? tw.onUpdate(fn) : tw; },
  onComplete(tw, fn) { return tw?.onComplete ? tw.onComplete(fn) : tw; },
  cancel(tw) { tw?.cancel?.(); },
  killAll() { activeTweens.clear(); },
  updateAll(dt) { for (const tw of [...activeTweens]) tw.step(dt); }
};

export default Tween;
