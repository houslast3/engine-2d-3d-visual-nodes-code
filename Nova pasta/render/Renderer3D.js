// file: engine/render/Renderer3D.js
// Pipeline de renderização 3D WebGL2/WebGL1 confiável, sem tela preta, com grade 3D,
// eixos XYZ, culling, iluminação e pós-processamento opcional.

import { WebGLContext } from './WebGLContext.js';
import { ShaderLib } from './ShaderLib.js';
import { PostProcessing } from './PostProcessing.js';
import { ShadowSystem } from './ShadowSystem.js';
import { CullingSystem } from './CullingSystem.js';
import { Matrix3 } from '../math/Matrix3.js';
import { Matrix4 } from '../math/Matrix4.js';
import { Color } from '../math/Color.js';
import { Vector3 } from '../math/Vector3.js';

export class Renderer3D {
  /**
   * @param {HTMLCanvasElement|null} canvas
   * @param {object} [options]
   */
  constructor(canvas = null, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas ? new WebGLContext(canvas, options) : null;
    this.gl = this.ctx?.gl || null;
    this.width = canvas?.width || 800;
    this.height = canvas?.height || 450;
    this.pixelRatio = options.pixelRatio || (typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.clearColor = Color.hex('#0d1324');
    this.shadows = new ShadowSystem();
    this.culling = new CullingSystem();
    this.postFX = this.gl ? new PostProcessing(this.gl, this.width, this.height) : new PostProcessing(null);
    this.showGrid = true;
    this.lastShaderError = null;
    this._normalMat = new Matrix3();
    this._identityMat = new Matrix4();
    this._gridBuffer = null;
    this._gridVertexCount = 0;
    this._axesBuffer = null;
    this._stats = { drawCalls: 0, triangles: 0, vertices: 0, culled: 0, webglVersion: this.ctx?.version || 0 };
    if (this.gl) {
      this.setClearColor(this.clearColor);
      this._initDebugBuffers();
    }
  }

  static create(canvas, options = {}) {
    return new Renderer3D(canvas, options);
  }

  _initDebugBuffers() {
    const gl = this.gl;
    if (!gl) return;
    // Grade no plano Y = 0
    const pts = [];
    const size = 24;
    const step = 2;
    for (let i = -size; i <= size; i += step) {
      pts.push(i, -0.02, -size, i, -0.02, size);
      pts.push(-size, -0.02, i, size, -0.02, i);
    }
    this._gridBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._gridBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    this._gridVertexCount = pts.length / 3;

    // Eixos XYZ
    this._axesBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this._axesBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      0, 0, 0, 3, 0, 0,
      0, 0, 0, 0, 3, 0,
      0, 0, 0, 0, 0, 3
    ]), gl.STATIC_DRAW);
  }

  setSize(w, h) {
    const nw = Math.max(1, Math.floor(w));
    const nh = Math.max(1, Math.floor(h));
    if (nw === this.width && nh === this.height && this.canvas?.width === Math.floor(nw * this.pixelRatio)) return this;
    this.width = nw;
    this.height = nh;
    const pw = Math.max(1, Math.floor(this.width * this.pixelRatio));
    const ph = Math.max(1, Math.floor(this.height * this.pixelRatio));
    if (this.canvas) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    if (this.gl) {
      this.gl.viewport(0, 0, pw, ph);
    }
    this.postFX?.resize?.(pw, ph);
    return this;
  }

  setPixelRatio(r) { this.pixelRatio = r; return this; }

  setClearColor(c) {
    this.clearColor = Color.hex(c);
    if (this.gl) this.gl.clearColor(this.clearColor.r, this.clearColor.g, this.clearColor.b, 1);
    return this;
  }

  clear() {
    if (!this.gl) return;
    this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
  }

  setPostProcessing(pipeline) { this.postFX = pipeline; return this; }
  enableShadows(bool) { this.shadows.enable(bool); return this; }
  setShadowQuality(q) { this.shadows.setResolution(q); return this; }
  enableMSAA(_bool) { return this; }
  setScissor(x, y, w, h) { if (this.gl) this.gl.scissor(x, y, w, h); return this; }
  setViewport(x, y, w, h) { if (this.gl) this.gl.viewport(x, y, w, h); return this; }
  getStats() { return { ...this._stats }; }

  readPixels(x = 0, y = 0, w = 1, h = 1) {
    const out = new Uint8Array(w * h * 4);
    if (this.gl) this.gl.readPixels(x, y, w, h, this.gl.RGBA, this.gl.UNSIGNED_BYTE, out);
    return out;
  }

  screenshot() {
    return new Promise((resolve) => {
      if (this.canvas && typeof this.canvas.toBlob === 'function') {
        this.canvas.toBlob((blob) => resolve(blob), 'image/png');
      } else resolve(null);
    });
  }

  _uploadMesh(mesh) {
    const gl = this.gl;
    if (!gl) return null;
    if (mesh._gpuBuffers && !mesh.dirty) return mesh._gpuBuffers;
    const buffers = mesh._gpuBuffers || {};
    const makeVBO = (existing, arr) => {
      const b = existing || gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
      return b;
    };
    buffers.position = makeVBO(buffers.position, mesh.positions);
    buffers.normal = makeVBO(buffers.normal, mesh.normals.length ? mesh.normals : new Float32Array(mesh.positions.length));
    buffers.uv = makeVBO(buffers.uv, mesh.uvs.length ? mesh.uvs : new Float32Array((mesh.positions.length / 3) * 2));
    if (mesh.indices) {
      buffers.index = buffers.index || gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
    }
    mesh._gpuBuffers = buffers;
    mesh.dirty = false;
    return buffers;
  }

  _renderGridAndAxes(gl, unlitProg, camera) {
    if (!this.showGrid || !this._gridBuffer) return;
    ShaderLib.use(unlitProg);
    ShaderLib.setUniform('uView', camera.viewMatrix.elements);
    ShaderLib.setUniform('uProj', camera.projectionMatrix.elements);
    ShaderLib.setUniform('uModel', this._identityMat.elements);
    ShaderLib.setUniform('uNormalMatrix', this._normalMat.identity().elements);
    ShaderLib.setUniform('uEmissive', [0, 0, 0]);
    ShaderLib.setUniform('uOpacity', 0.55);

    const aPos = gl.getAttribLocation(unlitProg.program, 'aPosition');
    const aNorm = gl.getAttribLocation(unlitProg.program, 'aNormal');
    const aUV = gl.getAttribLocation(unlitProg.program, 'aUV');
    if (aNorm >= 0) gl.disableVertexAttribArray(aNorm);
    if (aUV >= 0) gl.disableVertexAttribArray(aUV);

    gl.bindBuffer(gl.ARRAY_BUFFER, this._gridBuffer);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    ShaderLib.setUniform('uColor', [0.22, 0.34, 0.58]);
    gl.drawArrays(gl.LINES, 0, this._gridVertexCount);

    // Eixos X/Y/Z
    gl.bindBuffer(gl.ARRAY_BUFFER, this._axesBuffer);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    ShaderLib.setUniform('uColor', [0.95, 0.32, 0.32]);
    gl.drawArrays(gl.LINES, 0, 2);
    ShaderLib.setUniform('uColor', [0.25, 0.88, 0.48]);
    gl.drawArrays(gl.LINES, 2, 2);
    ShaderLib.setUniform('uColor', [0.32, 0.58, 1.0]);
    gl.drawArrays(gl.LINES, 4, 2);
  }

  render(scene, camera) {
    if (!scene || !camera) return;
    const gl = this.gl;
    const pw = this.canvas?.width || this.width;
    const ph = this.canvas?.height || this.height;
    if (pw < 2 || ph < 2) return;

    this._stats.drawCalls = 0;
    this._stats.triangles = 0;
    this._stats.vertices = 0;

    // 1. Atualiza matrizes da cena e câmera
    scene.root.updateWorldMatrix(false);
    camera.setAspect(pw / Math.max(1, ph));
    camera.updateView();

    // 2. Coleta nós renderizáveis (respeita visibilidade de layers)
    const layerMap = Array.isArray(scene.layers) ? new Map(scene.layers.map((l) => [l.id, l])) : null;
    const renderNodes = [];
    scene.traverse((n) => {
      if (!n.visible || !n.mesh) return;
      if (layerMap) {
        const ly = layerMap.get(n.layer ?? 1);
        if (ly && ly.visible === false) return;
      }
      renderNodes.push(n);
    });

    // 3. Frustum culling (mantém sempre o que estiver visível)
    const visible = this.culling.filterVisible(renderNodes, camera);
    this._stats.culled = this.culling.culledCount;

    if (!gl) return;

    // 4. Separa opacos e transparentes
    const opaques = [];
    const transparents = [];
    for (const n of visible) {
      if (n.material?.transparent) transparents.push(n);
      else opaques.push(n);
    }
    const camPos = camera.position;
    transparents.sort((a, b) =>
      Vector3.distance(b.getWorldPosition(), camPos) - Vector3.distance(a.getWorldPosition(), camPos)
    );

    // 5. Framebuffer padrão ou offscreen PostFX
    const usedPost = this.postFX?.beginCapture?.();
    if (!usedPost) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, pw, ph);
    }

    const bg = scene.backgroundColor || this.clearColor;
    gl.clearColor(bg.r, bg.g, bg.b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    let prog, unlitProg;
    try {
      prog = ShaderLib.getCompiled(gl, 'standard');
      unlitProg = ShaderLib.getCompiled(gl, 'unlit');
    } catch (err) {
      this.lastShaderError = err.message;
      return;
    }

    // Desenha grade do editor e eixos XYZ primeiro
    this._renderGridAndAxes(gl, unlitProg, camera);

    // Extrai iluminação da cena
    let lightDir = new Vector3(0.55, 0.85, 0.45);
    let lightColor = new Color(1, 0.96, 0.9);
    let ambientColor = new Color(0.38, 0.46, 0.68);
    const pointLights = [];

    for (const l of scene.lights || []) {
      if (l.kind === 'ambient') {
        ambientColor = new Color(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity);
      } else if (l.kind === 'directional') {
        lightDir = l.direction || lightDir;
        lightColor = new Color(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity);
      } else if (l.kind === 'point' && pointLights.length < 4) {
        const p = l.node ? l.node.getWorldPosition() : new Vector3(0, 3, 0);
        pointLights.push({
          pos: [p.x, p.y, p.z],
          color: [l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity],
          range: l.range || 18
        });
      }
    }

    ShaderLib.use(prog);
    ShaderLib.setUniform('uView', camera.viewMatrix.elements);
    ShaderLib.setUniform('uProj', camera.projectionMatrix.elements);
    ShaderLib.setUniform('uCameraPos', [camPos.x, camPos.y, camPos.z]);
    ShaderLib.setUniform('uLightDir', [lightDir.x, lightDir.y, lightDir.z]);
    ShaderLib.setUniform('uLightColor', [lightColor.r, lightColor.g, lightColor.b]);
    ShaderLib.setUniform('uAmbientColor', [ambientColor.r, ambientColor.g, ambientColor.b]);
    const fog = scene.fog || { enabled: false, color: bg, near: 40, far: 120 };
    ShaderLib.setUniform('uFogColor', [fog.color.r, fog.color.g, fog.color.b]);
    ShaderLib.setUniform('uFogNear', fog.enabled ? fog.near : 9999);
    ShaderLib.setUniform('uFogFar', fog.enabled ? fog.far : 10000);
    ShaderLib.setUniform('uTime', performance.now() * 0.001);

    const locPC = gl.getUniformLocation(prog.program, 'uPointCount');
    if (locPC) gl.uniform1i(locPC, pointLights.length);
    for (let i = 0; i < 4; i++) {
      const pl = pointLights[i] || { pos: [0, 0, 0], color: [0, 0, 0], range: 1 };
      ShaderLib.setUniform(`uPointPos[${i}]`, pl.pos);
      ShaderLib.setUniform(`uPointColor[${i}]`, pl.color);
      ShaderLib.setUniform(`uPointRange[${i}]`, pl.range);
    }

    const aPos = gl.getAttribLocation(prog.program, 'aPosition');
    const aNorm = gl.getAttribLocation(prog.program, 'aNormal');
    const aUV = gl.getAttribLocation(prog.program, 'aUV');

    const drawList = (nodes, transparent) => {
      if (transparent) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
      } else {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
      }

      for (const n of nodes) {
        const mesh = n.mesh;
        const mat = n.material || {};
        const bufs = this._uploadMesh(mesh);
        if (!bufs) continue;

        if (mat.doubleSided || mesh.kind === 'plane') gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);

        this._normalMat.normalFromMat4(n.transform.worldMatrix);
        ShaderLib.setUniform('uModel', n.transform.worldMatrix.elements);
        ShaderLib.setUniform('uNormalMatrix', this._normalMat.elements);
        const col = mat.color || { r: 0.35, g: 0.55, b: 1 };
        const emi = mat.emissive || { r: 0, g: 0, b: 0 };
        ShaderLib.setUniform('uColor', [col.r, col.g, col.b]);
        ShaderLib.setUniform('uEmissive', [emi.r, emi.g, emi.b]);
        ShaderLib.setUniform('uOpacity', mat.opacity ?? 1);
        ShaderLib.setUniform('uRoughness', mat.roughness ?? 0.45);
        ShaderLib.setUniform('uMetallic', mat.metallic ?? 0.15);
        ShaderLib.setUniform('uGridPattern', mat.gridPattern ? 1 : 0);
        ShaderLib.setUniform('uToon', mat.toon ? 1 : 0);
        ShaderLib.setUniform('uUseTexture', 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, bufs.position);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

        if (aNorm >= 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, bufs.normal);
          gl.enableVertexAttribArray(aNorm);
          gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
        }
        if (aUV >= 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, bufs.uv);
          gl.enableVertexAttribArray(aUV);
          gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
        }

        const mode = mat.wireframe ? gl.LINES : (mesh.drawMode === 'LINES' ? gl.LINES : mesh.drawMode === 'POINTS' ? gl.POINTS : gl.TRIANGLES);
        if (mesh.indices) {
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs.index);
          const idxType = mesh.indices instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
          gl.drawElements(mode, mesh.indices.length, idxType, 0);
        } else {
          gl.drawArrays(mode, 0, mesh.vertexCount);
        }

        this._stats.drawCalls++;
        this._stats.triangles += Math.round(mesh.triangleCount);
        this._stats.vertices += Math.round(mesh.vertexCount);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    };

    drawList(opaques, false);
    drawList(transparents, true);

    // Gizmo 3D (eixos RGB + caixa de seleção) sobre os objetos selecionados
    if (scene.selectedIds && scene.selectedIds.size > 0 && unlitProg && this._axesBuffer) {
      try {
        ShaderLib.use(unlitProg);
        ShaderLib.setUniform('uView', camera.viewMatrix.elements);
        ShaderLib.setUniform('uProj', camera.projectionMatrix.elements);
        ShaderLib.setUniform('uNormalMatrix', this._normalMat.identity().elements);
        ShaderLib.setUniform('uEmissive', [0, 0, 0]);
        ShaderLib.setUniform('uOpacity', 1);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        const uPos = gl.getAttribLocation(unlitProg.program, 'aPosition');
        const uNorm = gl.getAttribLocation(unlitProg.program, 'aNormal');
        const uUV = gl.getAttribLocation(unlitProg.program, 'aUV');
        if (uNorm >= 0) gl.disableVertexAttribArray(uNorm);
        if (uUV >= 0) gl.disableVertexAttribArray(uUV);
        gl.bindBuffer(gl.ARRAY_BUFFER, this._axesBuffer);
        gl.enableVertexAttribArray(uPos);
        gl.vertexAttribPointer(uPos, 3, gl.FLOAT, false, 0, 0);

        for (const n of visible) {
          if (!scene.selectedIds.has(n.id)) continue;
          const p = n.getWorldPosition();
          const m = new Matrix4();
          m.elements[12] = p.x; m.elements[13] = p.y; m.elements[14] = p.z;
          ShaderLib.setUniform('uModel', m.elements);
          ShaderLib.setUniform('uColor', [1.0, 0.25, 0.25]);
          gl.drawArrays(gl.LINES, 0, 2);
          ShaderLib.setUniform('uColor', [0.2, 1.0, 0.45]);
          gl.drawArrays(gl.LINES, 2, 2);
          ShaderLib.setUniform('uColor', [0.25, 0.65, 1.0]);
          gl.drawArrays(gl.LINES, 4, 2);
        }
        gl.enable(gl.DEPTH_TEST);
      } catch { /* gizmo fallback silencioso */ }
    }

    if (usedPost) {
      this.postFX.endAndBlit(pw, ph);
    }
  }

  dispose() {
    this.postFX?.dispose?.();
    if (this.gl) {
      if (this._gridBuffer) this.gl.deleteBuffer(this._gridBuffer);
      if (this._axesBuffer) this.gl.deleteBuffer(this._axesBuffer);
    }
    this.gl = null;
  }
}

export default Renderer3D;
