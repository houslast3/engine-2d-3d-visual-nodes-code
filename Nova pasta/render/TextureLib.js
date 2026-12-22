// file: engine/render/TextureLib.js
// Gerenciamento de texturas WebGL (itens 203–213).

export class Texture {
  constructor(source = null, width = 1, height = 1) {
    this.source = source;
    this.width = width;
    this.height = height;
    this.minFilter = 'LINEAR';
    this.magFilter = 'LINEAR';
    this.wrapS = 'REPEAT';
    this.wrapT = 'REPEAT';
    this.anisotropy = 1;
    this.mipmaps = true;
    this.flipY = true;
    this.colorSpace = 'srgb';
    this._glTexture = null;
  }

  setFilter(min, mag) { this.minFilter = min; this.magFilter = mag || min; return this; }
  setWrap(s, t) { this.wrapS = s; this.wrapT = t || s; return this; }
  setAnisotropy(n) { this.anisotropy = n; return this; }
  generateMipmaps(bool) { this.mipmaps = Boolean(bool); return this; }
  setFlipY(bool) { this.flipY = Boolean(bool); return this; }
  setColorSpace(space) { this.colorSpace = space; return this; }
  dispose(gl = null) {
    if (gl && this._glTexture) gl.deleteTexture(this._glTexture);
    this._glTexture = null;
  }

  static fromURL(url) {
    const tex = new Texture(url);
    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        tex.source = img;
        tex.width = img.width;
        tex.height = img.height;
      };
      img.src = url;
    }
    return tex;
  }
  static fromCanvas(canvas) { return new Texture(canvas, canvas?.width || 1, canvas?.height || 1); }
  static fromImage(img) { return new Texture(img, img?.width || 1, img?.height || 1); }
  static fromData(data, w, h) { return new Texture(data, w, h); }
}

export const TextureLib = Texture;
export default Texture;
