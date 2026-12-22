// file: engine/assets/ModelLoader.js
// Carregador OBJ/glTF leve.

import { GeometryUtils } from '../geometry/GeometryUtils.js';

export const ModelLoader = {
  async load(url) {
    if (typeof fetch === 'undefined') return null;
    const res = await fetch(url);
    const text = await res.text();
    if (url.toLowerCase().endsWith('.obj')) return GeometryUtils.fromOBJ(text);
    return JSON.parse(text);
  }
};

export default ModelLoader;
