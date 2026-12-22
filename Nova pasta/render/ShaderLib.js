// file: engine/render/ShaderLib.js
// Biblioteca e compilador de shaders GLSL (itens 214–220).

const STANDARD_VS = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aUV;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform mat3 uNormalMatrix;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec2 vUV;

void main() {
  vec4 worldPos = uModel * vec4(aPosition, 1.0);
  vWorldPos = worldPos.xyz;
  vNormal = normalize(uNormalMatrix * aNormal);
  vUV = aUV;
  gl_Position = uProj * uView * worldPos;
}
`;

const STANDARD_FS = `
precision mediump float;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec2 vUV;

uniform vec3 uColor;
uniform vec3 uEmissive;
uniform float uOpacity;
uniform float uRoughness;
uniform float uMetallic;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform vec3 uAmbientColor;
uniform vec3 uCameraPos;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uGridPattern;
uniform float uToon;
uniform float uTime;
uniform float uUseTexture;
uniform sampler2D uTexture;

// Point lights (até 4 luzes dinâmicas)
uniform int uPointCount;
uniform vec3 uPointPos[4];
uniform vec3 uPointColor[4];
uniform float uPointRange[4];

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uLightDir);
  vec3 V = normalize(uCameraPos - vWorldPos);
  vec3 H = normalize(L + V);

  vec3 baseColor = uColor;
  if (uUseTexture > 0.5) {
    baseColor *= texture2D(uTexture, vUV).rgb;
  }
  if (uGridPattern > 0.5) {
    vec2 g = abs(fract(vWorldPos.xz * 0.5 - 0.5) - 0.5) / 0.04;
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    baseColor = mix(baseColor, baseColor * 1.65 + vec3(0.08, 0.14, 0.25), line * 0.65);
  }

  float diff = max(dot(N, L), 0.0);
  if (uToon > 0.5) {
    diff = floor(diff * 3.0 + 0.5) / 3.0;
  }
  float shininess = mix(96.0, 8.0, clamp(uRoughness, 0.05, 1.0));
  float specPow = pow(max(dot(N, H), 0.0), shininess);
  float specStrength = mix(0.25, 0.85, clamp(uMetallic, 0.0, 1.0));

  // Garante iluminação legível mesmo com luz ambiente baixa
  vec3 color = baseColor * (uAmbientColor + vec3(0.18, 0.22, 0.30));
  color += baseColor * uLightColor * diff;
  color += uLightColor * specPow * specStrength * 0.65;

  // Rim light sutil para visual dark/sci-fi
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  color += vec3(0.22, 0.42, 0.95) * rim * 0.35;

  // Point lights
  for (int i = 0; i < 4; i++) {
    if (i >= uPointCount) break;
    vec3 toL = uPointPos[i] - vWorldPos;
    float dist = length(toL);
    float range = max(uPointRange[i], 0.1);
    float att = clamp(1.0 - dist / range, 0.0, 1.0);
    att *= att;
    float pDiff = max(dot(N, normalize(toL)), 0.0);
    color += baseColor * uPointColor[i] * pDiff * att * 1.4;
  }

  color += uEmissive;

  // Neblina atmosférica
  float camDist = length(uCameraPos - vWorldPos);
  float fogFactor = clamp((camDist - uFogNear) / max(uFogFar - uFogNear, 0.001), 0.0, 1.0);
  color = mix(color, uFogColor, fogFactor * 0.85);

  gl_FragColor = vec4(color, uOpacity);
}
`;

const UNLIT_FS = `
precision mediump float;
varying vec2 vUV;
uniform vec3 uColor;
uniform vec3 uEmissive;
uniform float uOpacity;
void main() {
  gl_FragColor = vec4(uColor + uEmissive, uOpacity);
}
`;

const POST_VS = `
attribute vec2 aPos;
varying vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const POST_FS = `
precision mediump float;
varying vec2 vUV;
uniform sampler2D uScene;
uniform float uBloom;
uniform float uVignette;
uniform float uExposure;
uniform float uSaturation;
uniform float uContrast;
uniform float uInvert;
uniform float uGrayscale;
uniform vec2 uTexelSize;

void main() {
  vec3 col = texture2D(uScene, vUV).rgb;
  if (uBloom > 0.01) {
    vec3 b = vec3(0.0);
    b += texture2D(uScene, vUV + vec2( uTexelSize.x,  0.0) * 3.0).rgb;
    b += texture2D(uScene, vUV + vec2(-uTexelSize.x,  0.0) * 3.0).rgb;
    b += texture2D(uScene, vUV + vec2( 0.0,  uTexelSize.y) * 3.0).rgb;
    b += texture2D(uScene, vUV + vec2( 0.0, -uTexelSize.y) * 3.0).rgb;
    b *= 0.25;
    float lum = dot(b, vec3(0.299, 0.587, 0.114));
    vec3 glow = max(b - vec3(0.35), vec3(0.0)) * (0.7 + lum);
    col += glow * uBloom;
  }
  // Tone mapping ACES-like
  col *= uExposure;
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = (col - 0.5) * uContrast + 0.5;
  float gray = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(gray), col, uSaturation);
  if (uGrayscale > 0.5) col = vec3(gray);
  if (uInvert > 0.5) col = 1.0 - col;

  // Vignette
  vec2 d = vUV - 0.5;
  float vig = 1.0 - dot(d, d) * uVignette * 1.45;
  col *= clamp(vig, 0.2, 1.0);

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const SOURCES = new Map([
  ['standard', { vs: STANDARD_VS, fs: STANDARD_FS }],
  ['unlit', { vs: STANDARD_VS, fs: UNLIT_FS }],
  ['post', { vs: POST_VS, fs: POST_FS }]
]);

export const ShaderLib = {
  _compiled: new Map(),
  _active: null,
  _gl: null,

  get(name) {
    return SOURCES.get(name) || null;
  },

  register(name, src) {
    SOURCES.set(name, src);
    this._compiled.delete(name);
    return src;
  },

  compile(gl, vsSrc, fsSrc) {
    if (!gl) return { vsSrc, fsSrc, mock: true };
    this._gl = gl;
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, vsSrc);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(vs);
      gl.deleteShader(vs);
      throw new Error(`Erro no Vertex Shader: ${log}`);
    }
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, fsSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(fs);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      throw new Error(`Erro no Fragment Shader: ${log}`);
    }
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Erro ao linkar shader: ${log}`);
    }
    return { program, uniforms: new Map(), attribs: new Map() };
  },

  getCompiled(gl, name) {
    if (this._compiled.has(name)) return this._compiled.get(name);
    const src = SOURCES.get(name);
    if (!src) throw new Error(`Shader não registrado: ${name}`);
    const prog = this.compile(gl, src.vs, src.fs);
    this._compiled.set(name, prog);
    return prog;
  },

  use(shader) {
    this._active = shader;
    if (this._gl && shader?.program) {
      this._gl.useProgram(shader.program);
    }
    return shader;
  },

  setUniform(name, val) {
    if (!this._gl || !this._active?.program) return;
    const gl = this._gl;
    let loc = this._active.uniforms.get(name);
    if (loc === undefined) {
      loc = gl.getUniformLocation(this._active.program, name);
      this._active.uniforms.set(name, loc);
    }
    if (loc === null) return;
    if (typeof val === 'number') gl.uniform1f(loc, val);
    else if (val.length === 2) gl.uniform2fv(loc, val);
    else if (val.length === 3) gl.uniform3fv(loc, val);
    else if (val.length === 4) gl.uniform4fv(loc, val);
    else if (val.length === 9) gl.uniformMatrix3fv(loc, false, val);
    else if (val.length === 16) gl.uniformMatrix4fv(loc, false, val);
  },

  dispose(shader) {
    if (this._gl && shader?.program) this._gl.deleteProgram(shader.program);
    if (typeof shader === 'string') this._compiled.delete(shader);
  },

  hotReload() {
    this._compiled.clear();
    return true;
  }
};

export default ShaderLib;
