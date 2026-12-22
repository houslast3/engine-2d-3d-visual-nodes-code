// file: engine/systems/Particles.js
// Sistema de partículas, trails, decals e VFX (itens 511–550).

export class ParticleSystem {
  constructor(config = {}) {
    this.config = { shape: 'sphere', rate: 10, lifetime: [0.4, 1.2], speed: [1, 4], size: [0.1, 0.3], color: ['#4f8cff', '#7c5cff'], gravity: -9.8, max: 200, ...config };
    this.emitter = null;
    this.particles = [];
    this.playing = false;
  }
  static create(config = {}) { return new ParticleSystem(config); }
  setEmitter(node) { this.emitter = node; return this; }
  setShape(s) { this.config.shape = s; return this; }
  setRate(r) { this.config.rate = r; return this; }
  setLifetime(min, max) { this.config.lifetime = [min, max]; return this; }
  setSpeed(min, max) { this.config.speed = [min, max]; return this; }
  setSize(min, max) { this.config.size = [min, max]; return this; }
  setColor(from, to) { this.config.color = [from, to]; return this; }
  setGravity(v) { this.config.gravity = v; return this; }
  setTexture(tex) { this.config.texture = tex; return this; }
  setBlend(mode) { this.config.blend = mode; return this; }
  setMax(count) { this.config.max = count; return this; }
  play() { this.playing = true; return this; }
  pause() { this.playing = false; return this; }
  stop() { this.playing = false; this.clear(); return this; }
  clear() { this.particles.length = 0; return this; }
  burst(n = 12) {
    for (let i = 0; i < n && this.particles.length < this.config.max; i++) {
      this.particles.push({ x: 0, y: 0, z: 0, vx: (Math.random()-0.5)*4, vy: Math.random()*4, vz: (Math.random()-0.5)*4, life: 1 });
    }
    return this;
  }
  getAlive() { return this.particles.length; }
  setCollision(b) { this.config.collision = Boolean(b); return this; }
  setTrails(b) { this.config.trails = Boolean(b); return this; }
  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy += this.config.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }
}

export const Trail = {
  create(node, width = 0.2, dur = 0.4) { return { node, width, dur, points: [], emitting: true, c1: '#4f8cff', c2: '#7c5cff' }; },
  setColor(t, c1, c2) { if (t) { t.c1 = c1; t.c2 = c2; } return t; },
  setTexture(t, tex) { if (t) t.texture = tex; return t; },
  setEmit(t, b) { if (t) t.emitting = Boolean(b); return t; },
  clear(t) { if (t) t.points = []; return t; }
};

export const Decal = {
  create(texture) { return { texture, target: null, opacity: 1 }; },
  project(d, node) { if (d) d.target = node; return d; },
  fade(d, _dur = 1) { if (d) d.opacity = 0; return d; },
  remove(d) { if (d) d.target = null; }
};

export const VFX = {
  lightning: (from, to, dur = 0.2) => ({ type: 'lightning', from, to, dur }),
  explosion: (pos, radius = 4) => ({ type: 'explosion', pos, radius }),
  smoke: (pos, size = 2) => ({ type: 'smoke', pos, size }),
  fire: (pos, size = 2) => ({ type: 'fire', pos, size }),
  rain: (intensity = 0.5) => ({ type: 'rain', intensity }),
  snow: (intensity = 0.5) => ({ type: 'snow', intensity }),
  fog: (density = 0.02, color = '#0b0e18') => ({ type: 'fog', density, color }),
  godRays: (intensity = 0.5) => ({ type: 'godRays', intensity }),
  distortion: (amount = 0.1) => ({ type: 'distortion', amount }),
  chromatic: (amount = 0.02) => ({ type: 'chromatic', amount }),
  glitch: (amount = 0.2) => ({ type: 'glitch', amount })
};
