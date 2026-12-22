// file: engine/assets/FontLoader.js
export const FontLoader = {
  async load(name, url) {
    if (typeof FontFace !== 'undefined') {
      const f = new FontFace(name, `url(${url})`);
      await f.load();
      document.fonts?.add(f);
      return f;
    }
    return { name, url };
  }
};
export default FontLoader;
