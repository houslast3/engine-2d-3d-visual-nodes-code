// file: engine/assets/AudioLoader.js
export const AudioLoader = {
  async load(url) {
    if (typeof fetch === 'undefined') return { url };
    const res = await fetch(url);
    return { url, data: await res.arrayBuffer() };
  }
};
export default AudioLoader;
