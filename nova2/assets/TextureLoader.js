// file: engine/assets/TextureLoader.js
import { Texture } from '../render/TextureLib.js';
export const TextureLoader = { load: (url) => Texture.fromURL(url) };
export default TextureLoader;
