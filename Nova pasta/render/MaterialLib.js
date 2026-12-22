// file: engine/render/MaterialLib.js
// Sistema de materiais PBR/Standard/Toon/Unlit/Wireframe/Custom (itens 181–202).

import { Color } from '../math/Color.js';

export class Material {
  constructor(type = 'standard', params = {}) {
    this.type = type;
    const col = params.color ? Color.hex(params.color) : Color.hex('#4f8cff');
    const emi = params.emissive ? Color.hex(params.emissive) : Color.hex('#000000');
    this.color = col;
    this.colorHex = col.toHex();
    this.emissive = emi;
    this.emissiveHex = emi.toHex();
    this.opacity = params.opacity ?? 1;
    this.transparent = params.transparent ?? (this.opacity < 1);
    this.roughness = params.roughness ?? 0.45;
    this.metallic = params.metallic ?? 0.15;
    this.wireframe = type === 'wireframe' || Boolean(params.wireframe);
    this.gridPattern = Boolean(params.gridPattern);
    this.toon = type === 'toon' || Boolean(params.toon);
    this.doubleSided = Boolean(params.doubleSided);
    this.depthTest = params.depthTest ?? true;
    this.depthWrite = params.depthWrite ?? !this.transparent;
    this.blendMode = params.blendMode || 'normal';
    this.cullMode = params.cullMode || 'back';
    this.textures = new Map();
    this.uniforms = new Map();
    this.vertexShader = params.vertexShader || null;
    this.fragmentShader = params.fragmentShader || null;
  }

  setColor(c) {
    this.color = Color.hex(c);
    this.colorHex = this.color.toHex();
    return this;
  }
  setEmissive(c) {
    this.emissive = Color.hex(c);
    this.emissiveHex = this.emissive.toHex();
    return this;
  }
  setTexture(slot, tex) { this.textures.set(slot, tex); return this; }
  setUniform(name, value) { this.uniforms.set(name, value); return this; }
  setBlendMode(mode) { this.blendMode = mode; return this; }
  setDepthTest(bool) { this.depthTest = Boolean(bool); return this; }
  setDepthWrite(bool) { this.depthWrite = Boolean(bool); return this; }
  setCullMode(mode) { this.cullMode = mode; return this; }
  setDoubleSided(bool) { this.doubleSided = Boolean(bool); return this; }
  setOpacity(o) { this.opacity = o; this.transparent = o < 1; return this; }
  setTransparent(bool) { this.transparent = Boolean(bool); return this; }
  setMetallic(v) { this.metallic = v; return this; }
  setRoughness(v) { this.roughness = v; return this; }
  clone() {
    const m = new Material(this.type, {
      color: this.colorHex,
      emissive: this.emissiveHex,
      opacity: this.opacity,
      transparent: this.transparent,
      roughness: this.roughness,
      metallic: this.metallic,
      wireframe: this.wireframe,
      gridPattern: this.gridPattern,
      toon: this.toon,
      doubleSided: this.doubleSided
    });
    return m;
  }
  dispose() { this.textures.clear(); this.uniforms.clear(); }

  static create(type = 'standard', params = {}) { return new Material(type, params); }
  static standard(params = {}) { return new Material('standard', params); }
  static pbr(params = {}) { return new Material('pbr', params); }
  static unlit(params = {}) { return new Material('unlit', params); }
  static toon(params = {}) { return new Material('toon', params); }
  static wireframe(params = {}) { return new Material('wireframe', params); }
  static custom(vs, fs, params = {}) { return new Material('custom', { ...params, vertexShader: vs, fragmentShader: fs }); }
  static clone(mat) { return mat.clone(); }
}

export const MaterialLib = Material;
export default Material;
