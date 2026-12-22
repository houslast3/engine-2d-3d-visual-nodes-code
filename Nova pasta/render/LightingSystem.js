// file: engine/render/LightingSystem.js
// Sistema de luzes (ambient, directional, point, spot, hemisphere) (itens 251–260).

import { Color } from '../math/Color.js';
import { Vector3 } from '../math/Vector3.js';

export class Light {
  constructor(kind, color = '#ffffff', intensity = 1) {
    this.type = 'Light';
    this.kind = kind;
    this.color = Color.hex(color);
    this.intensity = intensity;
    this.range = 20;
    this.angle = Math.PI / 6;
    this.groundColor = Color.hex('#1a2033');
    this.direction = Vector3.normalize(new Vector3(0.55, 0.85, 0.45));
    this.castShadow = false;
    this.shadowBias = 0.002;
    this.shadowMapSize = 1024;
    this.target = null;
    this.node = null;
  }

  setCastShadow(bool) { this.castShadow = Boolean(bool); return this; }
  setShadowBias(b) { this.shadowBias = b; return this; }
  setShadowMapSize(s) { this.shadowMapSize = s; return this; }
  setTarget(node) { this.target = node; return this; }
  dispose() {}
}

export const LightingSystem = {
  ambient(color = '#3b4a70', intensity = 0.65) { return new Light('ambient', color, intensity); },
  directional(color = '#fff4e0', intensity = 1.1) { return new Light('directional', color, intensity); },
  point(color = '#4f8cff', intensity = 1.5, range = 18) {
    const l = new Light('point', color, intensity);
    l.range = range;
    return l;
  },
  spot(color = '#ffffff', intensity = 1.5, angle = Math.PI / 6) {
    const l = new Light('spot', color, intensity);
    l.angle = angle;
    return l;
  },
  hemisphere(sky = '#6ba3ff', ground = '#141928', intensity = 0.7) {
    const l = new Light('hemisphere', sky, intensity);
    l.groundColor = Color.hex(ground);
    return l;
  }
};

export default LightingSystem;
