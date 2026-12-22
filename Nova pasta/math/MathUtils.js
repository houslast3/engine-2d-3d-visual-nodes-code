// file: engine/math/MathUtils.js
// Utilitários matemáticos puros (itens 91–100 do catálogo).

export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;

/**
 * Restringe um valor ao intervalo [a, b].
 * @param {number} v
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

/**
 * Interpolação linear entre a e b.
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Interpolação suave Hermite entre as bordas a e b.
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function smoothstep(a, b, t) {
  const x = clamp((t - a) / (b - a || 1), 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Mapeia v do intervalo [a1, b1] para [a2, b2].
 * @param {number} v
 * @param {number} a1
 * @param {number} b1
 * @param {number} a2
 * @param {number} b2
 * @returns {number}
 */
export function mapRange(v, a1, b1, a2, b2) {
  return a2 + ((v - a1) / (b1 - a1 || 1)) * (b2 - a2);
}

/**
 * Retorna número aleatório em [a, b).
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function randomRange(a, b) {
  return a + Math.random() * (b - a);
}

/**
 * Retorna inteiro aleatório em [a, b].
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function randomInt(a, b) {
  const lo = Math.ceil(Math.min(a, b));
  const hi = Math.floor(Math.max(a, b));
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

/**
 * Amortecimento exponencial independente de frame rate.
 * @param {number} a
 * @param {number} b
 * @param {number} lambda
 * @param {number} dt
 * @returns {number}
 */
export function damp(a, b, lambda, dt) {
  return lerp(a, b, 1 - Math.exp(-lambda * dt));
}

/**
 * Envolve v ciclicamente no intervalo [a, b).
 * @param {number} v
 * @param {number} a
 * @param {number} b
 * @returns {number}
 */
export function wrap(v, a, b) {
  const range = b - a;
  if (range === 0) return a;
  return ((((v - a) % range) + range) % range) + a;
}

/**
 * Converte graus para radianos.
 * @param {number} d
 * @returns {number}
 */
export function degToRad(d) {
  return d * DEG2RAD;
}

/**
 * Converte radianos para graus.
 * @param {number} r
 * @returns {number}
 */
export function radToDeg(r) {
  return r * RAD2DEG;
}

export const MathUtils = {
  clamp, lerp, smoothstep, mapRange, randomRange, randomInt, damp, wrap, degToRad, radToDeg
};

export default MathUtils;
