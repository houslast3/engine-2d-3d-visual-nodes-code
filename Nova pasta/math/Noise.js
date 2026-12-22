// file: engine/math/Noise.js
// Geradores de ruído procedural Perlin, Simplex-aprox, Value, fBM e Worley (itens 86–90).

const PERM = new Uint8Array(512);
const BASE = new Uint8Array(256);
for (let i = 0; i < 256; i++) BASE[i] = i;
let seedState = 1337;
for (let i = 255; i > 0; i--) {
  seedState = (seedState * 16807) % 2147483647;
  const j = seedState % (i + 1);
  const tmp = BASE[i]; BASE[i] = BASE[j]; BASE[j] = tmp;
}
for (let i = 0; i < 512; i++) PERM[i] = BASE[i & 255];

function fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function lerp(a, b, t) { return a + t * (b - a); }
function grad(hash, x, y, z) {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}

export const Noise = {
  /**
   * Ruído Perlin 3D no intervalo [-1, 1].
   */
  perlin(x, y = 0, z = 0) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = PERM[X] + Y, AA = PERM[A] + Z, AB = PERM[A + 1] + Z;
    const B = PERM[X + 1] + Y, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;
    return lerp(
      lerp(
        lerp(grad(PERM[AA], x, y, z), grad(PERM[BA], x - 1, y, z), u),
        lerp(grad(PERM[AB], x, y - 1, z), grad(PERM[BB], x - 1, y - 1, z), u),
        v
      ),
      lerp(
        lerp(grad(PERM[AA + 1], x, y, z - 1), grad(PERM[BA + 1], x - 1, y, z - 1), u),
        lerp(grad(PERM[AB + 1], x, y - 1, z - 1), grad(PERM[BB + 1], x - 1, y - 1, z - 1), u),
        v
      ),
      w
    );
  },

  /**
   * Ruído estilo Simplex 3D (normalizado).
   */
  simplex(x, y = 0, z = 0) {
    return Noise.perlin(x * 1.2 + 11.7, y * 1.2 - 5.3, z * 1.2 + 3.1);
  },

  /**
   * Ruído de valor determinístico em [0, 1].
   */
  value(x, y = 0, z = 0) {
    const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  },

  /**
   * Movimento Browniano Fracionário (fBM).
   */
  fbm(x, y = 0, z = 0, octaves = 4) {
    let val = 0, amp = 0.5, freq = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += Noise.perlin(x * freq, y * freq, z * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return val / (norm || 1);
  },

  /**
   * Ruído celular Worley em [0, 1].
   */
  worley(x, y = 0, z = 0) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let minDist = 10;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          const cx = xi + dx, cy = yi + dy, cz = zi + dz;
          const px = cx + Noise.value(cx, cy, cz);
          const py = cy + Noise.value(cx + 19, cy - 7, cz + 3);
          const pz = cz + Noise.value(cx - 11, cy + 13, cz - 29);
          const d = Math.hypot(px - x, py - y, pz - z);
          if (d < minDist) minDist = d;
        }
      }
    }
    return Math.min(1, minDist);
  }
};

export default Noise;
