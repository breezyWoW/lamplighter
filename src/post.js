'use strict';
// Постобработка на WebGL: свечение (bloom), хроматическая аберрация, виньетка,
// цветокоррекция, плёночное зерно, вспышки урона. При отсутствии WebGL — 2D-запасной вариант.
(function (G) {
  const VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`;

  const FS_BRIGHT = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThresh;
void main(){
  vec3 c = texture2D(uTex, vUv + uTexel*vec2(-1.0,-1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel*vec2(1.0,-1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel*vec2(-1.0,1.0)).rgb;
  c += texture2D(uTex, vUv + uTexel*vec2(1.0,1.0)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = smoothstep(uThresh, uThresh + 0.35, l);
  gl_FragColor = vec4(c * k, 1.0);
}`;

  const FS_BLUR = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  vec3 c = texture2D(uTex, vUv).rgb * 0.227027;
  c += texture2D(uTex, vUv + uDir*1.3846153).rgb * 0.3162162;
  c += texture2D(uTex, vUv - uDir*1.3846153).rgb * 0.3162162;
  c += texture2D(uTex, vUv + uDir*3.2307692).rgb * 0.0702702;
  c += texture2D(uTex, vUv - uDir*3.2307692).rgb * 0.0702702;
  gl_FragColor = vec4(c, 1.0);
}`;

  const FS_FINAL = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uScene; uniform sampler2D uBloom; uniform sampler2D uBloom2;
uniform float uTime, uBloomAmt, uCA, uGrain, uSat, uFlash, uHurt, uVig, uDesat;
uniform vec3 uTint; uniform vec2 uRes;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 uv = vUv;
  vec2 d = uv - 0.5;
  float r2 = dot(d, d);
  vec2 off = d * uCA * (0.4 + r2 * 2.5);
  vec3 col;
  col.r = texture2D(uScene, uv + off).r;
  col.g = texture2D(uScene, uv).g;
  col.b = texture2D(uScene, uv - off).b;
  vec3 bloom = texture2D(uBloom, uv).rgb * 0.8 + texture2D(uBloom2, uv).rgb * 0.9;
  col += bloom * uBloomAmt;
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(luma), col, uSat * (1.0 - uDesat));
  col *= uTint;
  // мягкое плечо — яркие места не выжигаются
  col = col / (1.0 + max(col - 0.85, 0.0) * 0.9);
  float vig = smoothstep(0.95, 0.18, r2 * uVig);
  col *= mix(0.55, 1.0, vig);
  col = mix(col, vec3(0.42, 0.02, 0.05), uHurt * smoothstep(0.08, 0.5, r2 * 2.0));
  col = mix(col, vec3(1.0, 0.97, 0.9), uFlash);
  float n = hash(uv * uRes + fract(uTime * 7.31) * 113.0) - 0.5;
  col += n * uGrain;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  class Post {
    constructor(canvas) {
      this.canvas = canvas;
      this.ok = false;
      this.quality = 2;
      try {
        this.gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
      } catch (e) {
        this.gl = null;
      }
      if (!this.gl) return;
      try {
        this.setup();
        this.ok = true;
      } catch (e) {
        console.warn('WebGL post disabled:', e);
        this.ok = false;
      }
    }

    compile(fs) {
      const gl = this.gl;
      const mk = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const p = gl.createProgram();
      gl.attachShader(p, mk(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
      gl.bindAttribLocation(p, 0, 'aPos');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        u[info.name] = gl.getUniformLocation(p, info.name);
      }
      return { p, u };
    }

    setup() {
      const gl = this.gl;
      this.buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.pBright = this.compile(FS_BRIGHT);
      this.pBlur = this.compile(FS_BLUR);
      this.pFinal = this.compile(FS_FINAL);
      this.sceneTex = this.makeTex();
      this.fbos = [];
      this.w = this.h = 0;
    }

    makeTex() {
      const gl = this.gl;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }

    makeFbo(w, h) {
      const gl = this.gl;
      const tex = this.makeTex();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, w, h, 0, gl.RGB, gl.UNSIGNED_BYTE, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fb, tex, w, h };
    }

    resize(w, h) {
      if (!this.ok) return;
      if (w === this.w && h === this.h) return;
      this.w = w;
      this.h = h;
      const gl = this.gl;
      for (const f of this.fbos) {
        gl.deleteFramebuffer(f.fb);
        gl.deleteTexture(f.tex);
      }
      const w4 = Math.max(16, Math.round(w / 4)), h4 = Math.max(16, Math.round(h / 4));
      const w8 = Math.max(8, Math.round(w / 10)), h8 = Math.max(8, Math.round(h / 10));
      this.fbos = [this.makeFbo(w4, h4), this.makeFbo(w4, h4), this.makeFbo(w8, h8), this.makeFbo(w8, h8)];
    }

    pass(prog, target, setup) {
      const gl = this.gl;
      gl.useProgram(prog.p);
      if (target) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
        gl.viewport(0, 0, target.w, target.h);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      }
      setup(prog.u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    render(src, fx) {
      const gl = this.gl;
      if (gl.isContextLost()) return false;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      const [A, B, C, D] = this.fbos;
      const bloomOn = this.quality >= 2;
      if (bloomOn) {
        this.pass(this.pBright, A, (u) => {
          gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
          gl.uniform1i(u.uTex, 0);
          gl.uniform2f(u.uTexel, 1 / src.width, 1 / src.height);
          gl.uniform1f(u.uThresh, fx.thresh);
        });
        const blur = (from, to, dx, dy) =>
          this.pass(this.pBlur, to, (u) => {
            gl.bindTexture(gl.TEXTURE_2D, from.tex);
            gl.uniform1i(u.uTex, 0);
            gl.uniform2f(u.uDir, dx / from.w, dy / from.h);
          });
        blur(A, B, 1, 0);
        blur(B, A, 0, 1);
        blur(A, B, 2, 0);
        blur(B, A, 0, 2);
        // широкий ореол
        blur(A, C, 1, 0);
        blur(C, D, 0, 1.5);
        blur(D, C, 2.5, 0);
        blur(C, D, 0, 2.5);
      }
      this.pass(this.pFinal, null, (u) => {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
        gl.uniform1i(u.uScene, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, A.tex);
        gl.uniform1i(u.uBloom, 1);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, D.tex);
        gl.uniform1i(u.uBloom2, 2);
        gl.uniform1f(u.uTime, fx.time);
        gl.uniform1f(u.uBloomAmt, bloomOn ? fx.bloom : 0);
        gl.uniform1f(u.uCA, fx.ca);
        gl.uniform1f(u.uGrain, fx.grain);
        gl.uniform1f(u.uSat, fx.sat);
        gl.uniform1f(u.uFlash, fx.flash);
        gl.uniform1f(u.uHurt, fx.hurt);
        gl.uniform1f(u.uVig, fx.vig);
        gl.uniform1f(u.uDesat, fx.desat);
        gl.uniform3f(u.uTint, fx.tint[0], fx.tint[1], fx.tint[2]);
        gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
        gl.activeTexture(gl.TEXTURE0);
      });
      return true;
    }
  }

  G.Post = Post;
})(window.G);
