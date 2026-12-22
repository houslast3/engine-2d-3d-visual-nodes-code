// file: engine/assets/VideoLoader.js
export const VideoLoader = {
  load(url) {
    if (typeof document === 'undefined') return { url };
    const v = document.createElement('video');
    v.src = url;
    v.crossOrigin = 'anonymous';
    return v;
  }
};
export default VideoLoader;
