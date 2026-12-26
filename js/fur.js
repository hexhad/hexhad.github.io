// A HEXHAD cell grown out of fur: every strand is a curved, tapered ribbon, drawn in one instanced WebGL2 call.
// No library. It combs away from the pointer and sways a little.
// The H of the mark is dyed into the front, like a tufted rug. Keep the face full: no bare patch, parting or dark middle.
const SEG = 7; // bends per strand
const MARK_SCALE = 3.7;
const MARK = 'M30.04 35.00L36.96 31.00Q38.00 30.40 38.00 31.60L38.00 43.30Q38.00 44.50 39.04 45.10L48.96 50.83Q50.00 51.43 51.04 50.83L60.96 45.10Q62.00 44.50 62.00 43.30L62.00 31.60Q62.00 30.40 63.04 31.00L69.96 35.00Q71.00 35.60 71.00 36.80L71.00 63.20Q71.00 64.40 69.96 65.00L63.04 69.00Q62.00 69.60 62.00 68.40L62.00 55.90Q62.00 54.70 60.96 55.30L51.04 61.03Q50.00 61.63 48.96 61.03L39.04 55.30Q38.00 54.70 38.00 55.90L38.00 68.40Q38.00 69.60 36.96 69.00L30.04 65.00Q29.00 64.40 29.00 63.20L29.00 36.80Q29.00 35.60 30.04 35.00Z';

const VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aDir;   // unit direction of the root, random
layout(location=1) in vec4 aRnd;
uniform float uTime, uGrow, uScale, uWidth;
uniform vec2 uPtr, uComb;
uniform vec2 uTilt;
uniform sampler2D uMark;
out vec3 vCol;
const float SEG = ${SEG}.0;

float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
vec3 noise3(vec3 p){ return vec3(noise(p), noise(p+19.7), noise(p+41.3)) * 2. - 1.; }
// distance from the centre to the edge of a pointy-top hexagon, the shape of the mark
float hexR(vec2 d){ float a = mod(atan(d.x, d.y) + 0.5235988, 1.0471976) - 0.5235988; return 0.9 / cos(0.5235988 - abs(a)); }

void main(){
  float s = floor(float(gl_VertexID) * .5) / SEG;
  float side = float(gl_VertexID & 1) * 2. - 1.;
  vec3 n = aDir.xyz;
  float cy = cos(uTilt.x), sy = sin(uTilt.x), cx = cos(uTilt.y), sx = sin(uTilt.y);

  float flatness = length(n.xy);
  float r = mix(1., pow(hexR(n.xy / max(flatness, 1e-3)) * 1.05, 1.7), smoothstep(.3, .9, flatness));
  vec3 root = n * vec3(r, r, .82) * .84;
  // where this strand sits on the mark: 1 inside the H, 0 outside
  float face = smoothstep(.0, .3, n.z);
  float dye = texture(uMark, root.xy * .5 + .5).r * face;

  vec3 tuft = noise3(n * 5.5);            // neighbours lean together, so the coat clumps
  vec3 fine = noise3(n * 19. + 7.);
  vec3 dir = normalize(n + tuft * .55 + fine * .3 + (aRnd.xyz - .5) * .3);
  float len = (.235 + .17 * aRnd.w + .13 * tuft.x) * uGrow;

  // the front is cut shorter and stands up, so the mark keeps its edges
  float crop = smoothstep(.12, .6, n.z);
  dir = normalize(mix(dir, vec3(n.xy * .22 + tuft.xy * .1 + fine.xy * .12, 1.), crop * .93));
  len *= mix(1., .5, crop) * (1. + .3 * dye);

  // the pointer combs what it passes over
  vec2 away = root.xy - uPtr;
  float near = exp(-dot(away, away) * 7.) * step(0., n.z + .3);
  vec3 comb = vec3(uComb * 1.5 + normalize(away + 1e-4) * .35 * min(1., length(uComb) * 3.), 0.) * near;
  vec3 wind = vec3(sin(uTime * .9 + root.y * 3. + root.x * 2.), cos(uTime * .7 + root.x * 3.), 0.) * .06;
  vec3 bend = (vec3(0., -.3, 0.) + tuft * .35) * (1. - crop * .82) + wind * (1. - crop * .5) + comb;

  vec3 p = root + dir * len * s + bend * len * s * s;
  vec3 tan_ = normalize(dir + 2. * bend * s + 1e-4);

  mat3 R = mat3(cy,0,-sy, 0,1,0, sy,0,cy) * mat3(1,0,0, 0,cx,sx, 0,-sx,cx);
  p = R * p; tan_ = R * tan_; vec3 nn = R * n;

  vec2 perp = normalize(vec2(-tan_.y, tan_.x) + 1e-5);
  p.xy += perp * side * uWidth * (1. - s * s * .92) * (.7 + .6 * aRnd.x);

  // colour: dark at the root, mint at the tip, lit from the upper left
  vec3 L = normalize(vec3(-.35, .8, .55));
  float lit = smoothstep(-.55, .95, dot(normalize(nn + tuft * .35), L));
  float sheen = pow(sqrt(max(0., 1. - pow(dot(tan_, normalize(L + vec3(0,0,1))), 2.))), 22.);
  vec3 deep = vec3(.008, .07, .056), mid = vec3(.07, .43, .345), tip = vec3(.56, .93, .80);
  float t = s * (.72 + .5 * aRnd.y);
  vec3 c = mix(deep, mid, smoothstep(.05, .75, t));
  c = mix(c, tip, smoothstep(.45, 1.15, t) * lit);
  c *= mix(.34, 1.12, lit);
  vec3 dyed = mix(vec3(.30, .50, .43), vec3(.95, .98, .95), smoothstep(.1, .8, t)) * mix(.62, 1.04, lit);
  c = mix(c, dyed, dye);
  c += vec3(.55, .9, .78) * sheen * s * lit * .22;
  vCol = c;
  gl_Position = vec4((p.xy + vec2(0., .07)) * uScale, -p.z * .3, 1.);
}`;
const FRAG = `#version 300 es
precision mediump float;
in vec3 vCol; out vec4 o;
void main(){ o = vec4(pow(vCol, vec3(.86)), 1.); }`;

function rng(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function mountFur({ host, reducedMotion = false, onReady }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'fur-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;

  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U = Object.fromEntries(['uTime', 'uGrow', 'uScale', 'uWidth', 'uPtr', 'uComb', 'uTilt'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const small = matchMedia('(max-width: 760px)').matches;
  const count = small ? 16000 : 34000;
  const rnd = rng(11);
  const data = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const z = 1 - 1.55 * ((i + 0.5) / count); // the far side is never seen, so it grows no fur
    const a = i * 2.399963 + rnd() * 0.5;
    const q = Math.sqrt(1 - z * z);
    data.set([Math.cos(a) * q, Math.sin(a) * q, z, 0, rnd(), rnd(), rnd(), rnd()], i * 8);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  for (const [loc, off] of [[0, 0], [1, 16]]) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, off);
    gl.vertexAttribDivisor(loc, 1);
  }
  // the H from src/brand/hexhad-mark.svg, drawn once into a small texture
  const art = document.createElement('canvas'); art.width = art.height = 256;
  const pen = art.getContext('2d');
  pen.fillRect(0, 0, 256, 256);
  pen.setTransform(MARK_SCALE, 0, 0, -MARK_SCALE, 128 - 50 * MARK_SCALE, 128 + 50 * MARK_SCALE); // y up, as in the shader
  pen.fillStyle = '#fff';
  pen.fill(new Path2D(MARK));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  const HALF = 1.56; // the host shows this much on each side of the centre
  const BLEED = 1.3; // the canvas is this much larger (see .fur-canvas), so combed strands never meet its edge
  const st = { grow: reducedMotion ? 1 : 0.12, px: 9, py: 9, cx: 0, cy: 0, tx: 0, ty: 0, tiltX: 0, tiltY: 0 };
  let raf = 0; let visible = false; let last = 0; let t0 = performance.now(); let dead = false;

  function size() {
    const w = Math.max(1, Math.round(host.clientWidth * BLEED * Math.min(devicePixelRatio || 1, small ? 2 : 1.75)));
    if (canvas.width !== w) { canvas.width = w; canvas.height = w; gl.viewport(0, 0, w, w); }
  }
  function draw(now) {
    size();
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(U.uTime, reducedMotion ? 2 : (now - t0) / 1000);
    gl.uniform1f(U.uGrow, st.grow);
    gl.uniform1f(U.uScale, 1 / (HALF * BLEED));
    gl.uniform1f(U.uWidth, small ? 0.0085 : 0.0062);
    gl.uniform2f(U.uPtr, st.px, st.py);
    gl.uniform2f(U.uComb, st.cx, st.cy);
    gl.uniform2f(U.uTilt, st.tiltX, st.tiltY);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2, count);
  }
  function frame(now) {
    raf = 0;
    if (dead || !visible) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const ease = (k) => 1 - Math.exp(-dt * k);
    st.grow += (1 - st.grow) * ease(2.6);
    st.cx *= Math.exp(-dt * 1.6); st.cy *= Math.exp(-dt * 1.6); // combed fur springs back slowly
    st.tiltX += (st.tx - st.tiltX) * ease(3); st.tiltY += (st.ty - st.tiltY) * ease(3);
    draw(now);
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && visible && !dead && !reducedMotion) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  let lx = null; let ly = null;
  function move(e) {
    if (reducedMotion || !visible) return;
    const r = host.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width * 2 - 1) * HALF;
    const y = -((e.clientY - r.top) / r.height * 2 - 1) * HALF - 0.07;
    if (lx !== null) {
      const lim = (v) => Math.max(-0.9, Math.min(0.9, v));
      st.cx = lim(st.cx + (x - lx) * 1.4); st.cy = lim(st.cy + (y - ly) * 1.4);
    }
    lx = x; ly = y; st.px = x; st.py = y;
    st.tx = Math.max(-0.22, Math.min(0.22, x * 0.09)); st.ty = Math.max(-0.16, Math.min(0.16, -y * 0.07));
  }
  addEventListener('pointermove', move, { passive: true });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dead = true; host.classList.remove('fur-ready'); });

  host.append(canvas);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { if (reducedMotion) draw(0); else wake(); } });
  io.observe(host);
  new ResizeObserver(() => { if (reducedMotion && visible) draw(0); }).observe(host);
  draw(performance.now());
  host.classList.add('fur-ready');
  onReady?.();
  return canvas;
}
