// Kilumen V2 look: final enlargement of the 1x world frame to the window. A second canvas sits exactly over #world and shows
// the frame through a sharp-bilinear filter: every art pixel stays a solid block with a one-device-pixel blend on its edge,
// so 1.25x or 1.5x is as crisp as 2x. #world stays in the page underneath, so everything that measures it keeps working.
// No WebGL2: a two-step 2D copy (nearest to the next whole size, then smooth down) gives nearly the same picture.
const VS = `#version 300 es
in vec2 aP; out vec2 vUv; void main(){ vUv = vec2(aP.x*.5+.5, .5-aP.y*.5); gl_Position = vec4(aP,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uS; uniform vec2 uTex, uOut;
void main(){ vec2 p = vUv*uTex, k = uOut/uTex, seam = floor(p+.5); p = seam + clamp((p-seam)*k, -.5, .5);
  o = vec4(texture(uS, p/uTex).rgb, 1.); }`;

export class Presenter {
  constructor(world) {
    this.world = world; this.cv = null; this.gl = null; this.mode = null; this.w = 0; this.h = 0;
  }
  _mount() {
    if (this.cv) return;
    const c = document.createElement('canvas'); c.id = 'world-present'; c.setAttribute('aria-hidden', 'true');
    this.world.insertAdjacentElement('afterend', c); this.cv = c;
    const gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) { this.mode = '2d'; this.ctx = c.getContext('2d', { alpha: false }); return; }
    try {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      this.uTex = gl.getUniformLocation(p, 'uTex'); this.uOut = gl.getUniformLocation(p, 'uOut');
      this.gl = gl; this.mode = 'gl';
      c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this._remount(); });
    } catch (e) { console.warn('present: 2D path,', e.message); this._remount(); }
  }
  /** A canvas keeps its first context type for life, so the 2D path needs a fresh element. */
  _remount() {
    this.cv?.remove(); const c = document.createElement('canvas'); c.id = 'world-present'; c.setAttribute('aria-hidden', 'true');
    this.world.insertAdjacentElement('afterend', c); this.cv = c; this.gl = null; this.mode = '2d'; this.ctx = c.getContext('2d', { alpha: false }); this.w = this.h = 0;
  }
  /** Window size in device px. Whole-number scales need no second canvas: CSS `pixelated` is already exact. */
  size(w, h, scale) {
    this.scale = scale; this.on = !Number.isInteger(scale);
    if (!this.on) { if (this.cv) this.cv.style.display = 'none'; return; }
    this._mount(); this.cv.style.display = '';
    if (this.w !== w || this.h !== h) { this.w = this.cv.width = w; this.h = this.cv.height = h; }
  }
  draw() {
    if (!this.on || !this.cv) return;
    const src = this.world;
    // the heal close-up scales #world with a CSS transform: the copy follows it
    const st = src.style, d = this.cv.style; if (d.transform !== st.transform) { d.transformOrigin = st.transformOrigin; d.transition = st.transition; d.transform = st.transform; }
    if (this.mode === 'gl') {
      const gl = this.gl; gl.viewport(0, 0, this.w, this.h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.uniform2f(this.uTex, src.width, src.height); gl.uniform2f(this.uOut, this.w, this.h); gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }
    const n = Math.ceil(this.scale), b = (this.buf ||= document.createElement('canvas'));
    if (b.width !== src.width * n || b.height !== src.height * n) { b.width = src.width * n; b.height = src.height * n; }
    const x = b.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, b.width, b.height);
    this.ctx.imageSmoothingEnabled = true; this.ctx.imageSmoothingQuality = 'high'; this.ctx.drawImage(b, 0, 0, this.w, this.h);
  }
}
