/**
 * Living backgrounds, drawn on the graphics card and stirred by the pointer. Loaded only when one is chosen.
 *
 *   smoke  a fluid simulation: the pointer pushes velocity through coloured smoke, which slowly settles back
 *   jelly  an elastic sheet: every point is sprung to its place and to its neighbours
 *   lava   soft blobs that rise, sink and get out of the pointer's way
 *   silk   slow folds of cloth that twist around the pointer
 *   aurora curtains of light over a dark ridge; the pointer is a wind that bends and brightens them
 *   ink    drops of ink that sink through lit water, on the same fluid as smoke; the pointer draws with it
 *   rain   drops on a misted window at night; the pointer wipes the mist away
 *
 * It costs nothing when nobody looks: no frames while the tab is hidden or the page has been left alone,
 * half the frames when the pointer rests or the computer runs on its battery, and a smaller picture when the graphics card cannot keep up.
 */
import type { LiveName } from './catalog';

type GL = WebGL2RenderingContext;
type Uniforms = Record<string, number | readonly number[] | Target>;
interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}
interface Pointer {
  /** Position with y up; x is measured in heights, so circles stay round. */
  x: number;
  y: number;
  /** Movement since the last frame. */
  dx: number;
  dy: number;
  inside: boolean;
  /** Set for one frame by a click on the background. */
  hit: boolean;
}
interface Sim {
  step(dt: number, t: number, p: Pointer): void;
  draw(t: number, p: Pointer): void;
}

const VERTEX = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`;
const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 o;
uniform float aspect, time, dt;
uniform vec3 c0, c1, c2, c3;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; }
  return s;
}
vec3 dither(vec3 c) { return c + (hash(gl_FragCoord.xy * .071 + fract(time)) - .5) / 160.; }
`;

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

class Painter {
  private programs = new Map<string, { p: WebGLProgram; at: Map<string, WebGLUniformLocation | null> }>();
  constructor(
    readonly gl: GL,
    private common: () => Uniforms,
  ) {}
  target(w: number, h: number): Target {
    const { gl } = this;
    const tex = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  }
  /** Runs one full-surface pass of `source` into `to`, or onto the page. */
  pass(source: string, uniforms: Uniforms, to?: Target): void {
    const { gl } = this;
    let e = this.programs.get(source);
    if (!e) {
      const p = gl.createProgram() as WebGLProgram;
      for (const [type, code] of [
        [gl.VERTEX_SHADER, VERTEX],
        [gl.FRAGMENT_SHADER, HEAD + source],
      ] as const) {
        const s = gl.createShader(type) as WebGLShader;
        gl.shaderSource(s, code);
        gl.compileShader(s);
        gl.attachShader(p, s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost())
          throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      }
      gl.linkProgram(p);
      e = { p, at: new Map() };
      this.programs.set(source, e);
    }
    gl.useProgram(e.p);
    let unit = 0;
    for (const [k, v] of Object.entries({ ...this.common(), ...uniforms })) {
      if (!e.at.has(k)) e.at.set(k, gl.getUniformLocation(e.p, k));
      const at = e.at.get(k) ?? null;
      if (!at) continue;
      if (typeof v === 'number') gl.uniform1f(at, v);
      else if ('tex' in v) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v.tex);
        gl.uniform1i(at, unit++);
      } else if (v.length === 2) gl.uniform2fv(at, v);
      else gl.uniform3fv(at, v);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null);
    gl.viewport(0, 0, to?.w ?? gl.drawingBufferWidth, to?.h ?? gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
/** Two targets that swap, for passes that read what they write. */
class Pair {
  private a: Target;
  private b: Target;
  constructor(
    private g: Painter,
    w: number,
    h: number,
  ) {
    this.a = g.target(w, h);
    this.b = g.target(w, h);
  }
  get now(): Target {
    return this.a;
  }
  run(source: string, u: Uniforms): void {
    this.g.pass(source, { ...u, self: this.a, px: [1 / this.a.w, 1 / this.a.h] }, this.b);
    [this.a, this.b] = [this.b, this.a];
  }
}

// ---- Smoke --------------------------------------------------------------------------------------

const SPLAT = `uniform sampler2D self; uniform vec2 at; uniform vec3 add; uniform float size;
void main() { vec2 p = (uv - at) * vec2(aspect, 1.); o = texture(self, uv) + vec4(add * exp(-dot(p, p) / size), 0.); }`;
const MOVE = `uniform sampler2D self; uniform vec2 px;
void main() { o = texture(self, uv - dt * texture(self, uv).xy * px) / (1. + .55 * dt); }`;
const CURL = `uniform sampler2D vel; uniform vec2 px;
void main() {
  float a = texture(vel, uv + vec2(px.x, 0)).y - texture(vel, uv - vec2(px.x, 0)).y;
  float b = texture(vel, uv + vec2(0, px.y)).x - texture(vel, uv - vec2(0, px.y)).x;
  o = vec4((a - b) * .5);
}`;
const SWIRL = `uniform sampler2D self, curl; uniform vec2 px;
void main() {
  float l = abs(texture(curl, uv - vec2(px.x, 0)).x), r = abs(texture(curl, uv + vec2(px.x, 0)).x);
  float b = abs(texture(curl, uv - vec2(0, px.y)).x), t = abs(texture(curl, uv + vec2(0, px.y)).x);
  vec2 f = vec2(t - b, l - r);
  f = f / (length(f) + 1e-4) * texture(curl, uv).x * 9.;
  vec2 v = texture(self, uv).xy;
  vec2 mean = (texture(self, uv + vec2(px.x, 0)).xy + texture(self, uv - vec2(px.x, 0)).xy + texture(self, uv + vec2(0, px.y)).xy + texture(self, uv - vec2(0, px.y)).xy) * .25;
  v = mix(v, mean, .12) + f * dt;
  // A breath of wind, so the smoke is never dead.
  vec2 q = vec2(uv.x * aspect, uv.y) * 2.2;
  v += vec2(noise(q + time * .07) - .5, noise(q.yx - time * .06 + 9.) - .5) * 26. * dt;
  o = vec4(clamp(v, -900., 900.), 0., 1.);
}`;
const DIVERGE = `uniform sampler2D vel; uniform vec2 px;
void main() {
  vec2 c = texture(vel, uv).xy;
  float l = uv.x < px.x ? -c.x : texture(vel, uv - vec2(px.x, 0)).x, r = uv.x > 1. - px.x ? -c.x : texture(vel, uv + vec2(px.x, 0)).x;
  float b = uv.y < px.y ? -c.y : texture(vel, uv - vec2(0, px.y)).y, t = uv.y > 1. - px.y ? -c.y : texture(vel, uv + vec2(0, px.y)).y;
  o = vec4((r - l + t - b) * .5);
}`;
const PRESSURE = `uniform sampler2D self, div; uniform vec2 px;
void main() {
  o = vec4((texture(self, uv - vec2(px.x, 0)).x + texture(self, uv + vec2(px.x, 0)).x + texture(self, uv - vec2(0, px.y)).x
    + texture(self, uv + vec2(0, px.y)).x - texture(div, uv).x) * .25);
}`;
const PROJECT = `uniform sampler2D self, prs; uniform vec2 px;
void main() {
  o = vec4(texture(self, uv).xy - vec2(texture(prs, uv + vec2(px.x, 0)).x - texture(prs, uv - vec2(px.x, 0)).x,
    texture(prs, uv + vec2(0, px.y)).x - texture(prs, uv - vec2(0, px.y)).x), 0., 1.);
}`;
const CARRY = `uniform sampler2D self, vel; uniform vec2 vpx; uniform float settle;
void main() {
  vec3 c = texture(self, uv - dt * texture(vel, uv).xy * vpx).rgb;
  // Smoke that was pushed away slowly drifts back in.
  vec2 p = vec2(uv.x * aspect, uv.y) * 1.5;
  vec2 w = vec2(fbm(p + time * .03), fbm(p + 5.2 - time * .025));
  float a = smoothstep(.34, .8, fbm(p + 1.8 * w)), b = smoothstep(.36, .82, fbm(p * 1.2 + 2. * w.yx + 11.)), d = smoothstep(.45, .85, fbm(p * .9 - 2. * w + 23.));
  vec3 rest = c1 * a * .75 + c2 * b * .6 + c3 * d * .4;
  o = vec4(mix(c, rest, settle), 1.);
}`;
const SMOKE = `uniform sampler2D dye; uniform vec2 px;
void main() {
  vec3 c = texture(dye, uv).rgb;
  float x = length(texture(dye, uv + vec2(px.x, 0)).rgb) - length(texture(dye, uv - vec2(px.x, 0)).rgb);
  float y = length(texture(dye, uv + vec2(0, px.y)).rgb) - length(texture(dye, uv - vec2(0, px.y)).rgb);
  float light = clamp(dot(normalize(vec3(x, y, .3)), normalize(vec3(-.4, .7, .7))), 0., 1.);
  // Compress by the strongest channel only, so thick smoke stays coloured instead of turning white.
  float m = max(c.r, max(c.g, c.b)) + 1e-4;
  c *= (1. - exp(-m * 1.35)) / m;
  o = vec4(dither(c0 * (.75 + .35 * uv.y) * (1. - .5 * min(m, 1.)) + c * (.6 + .5 * light)), 1.);
}`;

function smoke(g: Painter, aspect: number, colors: number[][]): Sim {
  const size = (h: number) => [Math.round(h * aspect), h] as const;
  const vel = new Pair(g, ...size(128));
  const prs = new Pair(g, ...size(128));
  const dye = new Pair(g, ...size(420));
  const curl = g.target(...size(128));
  const div = g.target(...size(128));
  const px = [1 / curl.w, 1 / curl.h];
  let hue = 0;
  const splat = (x: number, y: number, fx: number, fy: number, r: number, amount: number) => {
    const at = [x / aspect, y];
    vel.run(SPLAT, { at, add: [fx, fy, 0], size: r });
    const c = colors[1 + (Math.floor(hue) % 3)] as number[];
    const n = colors[1 + ((Math.floor(hue) + 1) % 3)] as number[];
    const m = hue % 1;
    if (amount)
      dye.run(SPLAT, {
        at,
        add: c.map((v, i) => (v * (1 - m) + (n[i] as number) * m) * amount),
        size: r * 0.8,
      });
  };
  dye.run(CARRY, { vel: vel.now, vpx: px, settle: 1 });
  return {
    step(dt, _t, p) {
      const d = Math.hypot(p.dx, p.dy);
      if (p.inside && d > 0.0005) {
        hue = (hue + d * 0.9) % 3;
        // Quick strokes are filled in, so they leave a trail rather than dots.
        const n = Math.min(6, Math.ceil(d / 0.04));
        for (let i = 1; i <= n; i++) {
          const k = i / n;
          splat(
            p.x - p.dx * (1 - k),
            p.y - p.dy * (1 - k),
            (p.dx * 5200) / n,
            (p.dy * 5200) / n,
            0.0042,
            Math.min(0.34, d * 5) / n,
          );
        }
      }
      if (p.hit) {
        hue = (hue + 1) % 3;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const [cx, cy] = [Math.cos(a), Math.sin(a)];
          splat(p.x + cx * 0.045, p.y + cy * 0.045, cx * 330, cy * 330, 0.003, 0.22);
        }
      }
      g.pass(CURL, { vel: vel.now, px }, curl);
      vel.run(SWIRL, { curl, dt });
      g.pass(DIVERGE, { vel: vel.now, px }, div);
      for (let i = 0; i < 18; i++) prs.run(PRESSURE, { div });
      vel.run(PROJECT, { prs: prs.now });
      vel.run(MOVE, { dt });
      dye.run(CARRY, { vel: vel.now, vpx: px, dt, settle: 1 - Math.exp(-0.16 * dt) });
    },
    draw: () => g.pass(SMOKE, { dye: dye.now, px: [1.5 / dye.now.w, 1.5 / dye.now.h] }),
  };
}

// ---- Jelly --------------------------------------------------------------------------------------

const SPRING = `uniform sampler2D self; uniform vec2 px, at, push; uniform float poke, press;
void main() {
  vec4 s = texture(self, uv);
  vec4 n = texture(self, uv + vec2(px.x, 0)) + texture(self, uv - vec2(px.x, 0)) + texture(self, uv + vec2(0, px.y)) + texture(self, uv - vec2(0, px.y));
  vec2 d = (uv - at) * vec2(aspect, 1.);
  float near = exp(-dot(d, d) / .012);
  vec2 mean = n.zw * .25;
  vec2 f = 1500. * (n.xy - 4. * s.xy) - 26. * s.xy;
  vec2 v = s.zw + dt * f;
  v += push * near + d * (poke * exp(-dot(d, d) / .02) + press * near * dt);
  v = mix(v, mean, .16) * exp(-1.1 * dt);
  o = vec4(clamp(s.xy + dt * v, -.3, .3), v);
}`;
const JELLY = `uniform sampler2D sheet; uniform vec2 px;
vec2 at(vec2 q) {
  vec2 e = px * .75;
  return (texture(sheet, q + e).xy + texture(sheet, q - e).xy + texture(sheet, q + vec2(e.x, -e.y)).xy + texture(sheet, q + vec2(-e.x, e.y)).xy) * .25;
}
// Soft cells packed together, like set gel: x is the height, y tells the cells apart.
vec2 cells(vec2 p) {
  p *= 2.7;
  vec2 k = floor(p), f = p - k;
  float a = 9., b = 9., id = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j);
    float r = hash(k + g + 17.);
    vec2 d = g + .5 + .36 * sin(time * .12 + 6.28 * vec2(r, hash(k + g + 5.))) - f;
    float q = dot(d, d);
    if (q < a) { b = a; a = q; id = r; } else if (q < b) b = q;
  }
  float e = clamp((sqrt(b) - sqrt(a)) * 1.5, 0., 1.);
  return vec2(sqrt(1. - (1. - e) * (1. - e)), id);
}
float height(vec2 q) {
  vec2 e = px * 3.;
  float stretch = (at(q + vec2(e.x, 0)).x - at(q - vec2(e.x, 0)).x) / (2. * e.x * aspect) + (at(q + vec2(0, e.y)).y - at(q - vec2(0, e.y)).y) / (2. * e.y);
  return .075 * cells(vec2(q.x * aspect, q.y) - at(q)).x - .09 * stretch / (1. + abs(stretch) * .7);
}
void main() {
  vec2 e = px * 1.6;
  vec3 n = normalize(vec3(height(uv - vec2(e.x, 0)) - height(uv + vec2(e.x, 0)), height(uv - vec2(0, e.y)) - height(uv + vec2(0, e.y)), .021));
  // What lies inside is seen bent through the surface.
  vec2 p = vec2(uv.x * aspect, uv.y) - at(uv) * 1.3 + n.xy * .09;
  vec2 cell = cells(vec2(uv.x * aspect, uv.y) - at(uv));
  float a = noise(p * 1.6 + 2.) + (cell.y - .5) * .35, b = noise(p * 1.9 - 7. + a) + (cell.y - .5) * .2;
  vec3 c = mix(c1, c2, smoothstep(.25, .72, a));
  c = mix(c, c3, smoothstep(.5, .85, b) * .85);
  c *= .45 + .55 * cell.x;
  vec3 l = normalize(vec3(-.45, .8, .55));
  float d = dot(n, l), rim = 1. - n.z;
  float shine = pow(max(dot(reflect(-l, n), vec3(0, 0, 1)), 0.), 60.) * .55 + smoothstep(.86, .9, dot(n, normalize(vec3(.35, .62, .7)))) * .07;
  // Light gathers on the far side of every bump, as in real gel.
  float glow = pow(clamp(-dot(n.xy, l.xy) * 1.1, 0., 1.), 1.5);
  c = c * (.42 + .5 * max(d, 0.)) + c * glow * .75 + mix(c2, vec3(1.), .3) * rim * rim * .22 + shine;
  o = vec4(dither(c), 1.);
}`;

function jelly(g: Painter, aspect: number): Sim {
  const sheet = new Pair(g, Math.round(150 * aspect), 150);
  return {
    step(dt, _t, p) {
      const n = 3;
      for (let i = 0; i < n; i++)
        sheet.run(SPRING, {
          dt: Math.min(dt, 1 / 45) / n,
          at: [p.x / aspect, p.y],
          push: p.inside ? [(p.dx * 11) / n, (p.dy * 11) / n] : [0, 0],
          press: p.inside ? 26 : 0,
          poke: p.hit && !i ? 26 : 0,
        });
    },
    draw: () => g.pass(JELLY, { sheet: sheet.now, px: [1 / sheet.now.w, 1 / sheet.now.h] }),
  };
}

// ---- Lava ---------------------------------------------------------------------------------------

const BLOBS = 11;
const LAVA = `uniform vec3 blob[${BLOBS}];
void main() {
  vec2 p = vec2(uv.x * aspect, uv.y);
  float f = 0., w = 0.; vec2 side = vec2(0.); vec3 c = vec3(0.);
  for (int i = 0; i < ${BLOBS}; i++) {
    vec2 d = p - blob[i].xy;
    float q = blob[i].z * blob[i].z / (dot(d, d) + .0012);
    float k = q * q;
    f += q; w += k; side += k * d / blob[i].z;
    c += k * (i % 3 == 0 ? c1 : i % 3 == 1 ? c2 : c3);
  }
  c /= w;
  float inside = smoothstep(.93, 1.07, f);
  // Each ball's own roundness, blended where they meet, so joined blobs share one smooth skin.
  side /= w;
  side /= max(1., length(side));
  vec3 n = vec3(side, sqrt(max(0., 1. - dot(side, side))));
  float light = dot(n, normalize(vec3(-.4, .8, .6)));
  vec3 back = c0 * (.75 + .35 * (1. - uv.y)) + c * .3 * smoothstep(.1, 1., f);
  float under = max(dot(n, normalize(vec3(.35, -.85, .25))), 0.);
  vec3 body = c * (.34 + .62 * max(light, 0.)) + c3 * under * .22 + pow(max(light, 0.), 40.) * .3 + c * pow(1. - n.z, 3.) * .14;
  o = vec4(dither(mix(back, body, inside)), 1.);
}`;

function lava(g: Painter, aspect: number): Sim {
  const b = Array.from({ length: BLOBS }, (_, i) => ({
    x: ((i * 0.618) % 1) * aspect,
    y: (i * 0.387) % 1,
    vx: 0,
    vy: 0,
    r: 0.055 + 0.055 * ((i * 0.731) % 1),
    heat: (i * 0.53) % 1,
  }));
  const flat = new Float32Array(BLOBS * 3);
  return {
    step(dt, t, p) {
      b.forEach((o, i) => {
        // Warm at the bottom and rise, cool at the top and sink.
        o.heat += dt * (o.y < 0.5 ? 0.16 : -0.16) * (0.7 + o.r * 4);
        o.heat = Math.max(-0.1, Math.min(1.1, o.heat));
        o.vy += dt * (o.heat - 0.5) * 0.11;
        o.vx += dt * 0.02 * Math.sin(t * 0.21 + i * 2.1);
        for (const q of b) {
          if (q === o) continue;
          const [dx, dy] = [o.x - q.x, o.y - q.y];
          const d = Math.hypot(dx, dy) + 1e-3;
          const near = (o.r + q.r) * 0.9 - d;
          if (near > 0) {
            o.vx += (dx / d) * near * dt * 1.4;
            o.vy += (dy / d) * near * dt * 1.4;
          }
        }
        if (p.inside) {
          const [dx, dy] = [o.x - p.x, o.y - p.y];
          const d2 = dx * dx + dy * dy;
          const k = Math.exp(-d2 / 0.035);
          const d = Math.sqrt(d2) + 1e-3;
          o.vx += k * ((dx / d) * dt * 0.75 + p.dx * 1.5) + (p.hit ? (k * dx) / d : 0) * 0.8;
          o.vy += k * ((dy / d) * dt * 0.75 + p.dy * 1.5) + (p.hit ? (k * dy) / d : 0) * 0.8;
        }
        const drag = Math.exp(-0.9 * dt);
        o.vx *= drag;
        o.vy *= drag;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        const [m, w] = [o.r * 0.5, aspect - o.r * 0.5];
        if (o.x < m) o.vx += (m - o.x) * dt * 6;
        if (o.x > w) o.vx += (w - o.x) * dt * 6;
        if (o.y < m) o.vy += (m - o.y) * dt * 6;
        if (o.y > 1 - m) o.vy += (1 - m - o.y) * dt * 6;
        flat.set([o.x, o.y, o.r], i * 3);
      });
    },
    draw: () => g.pass(LAVA, { 'blob[0]': flat as unknown as number[] }),
  };
}

// ---- Silk ---------------------------------------------------------------------------------------

const SILK = `uniform sampler2D wake;
float cloth(vec2 p, out float tone) {
  float t = time * .06;
  vec2 q = p + .5 * vec2(noise(p * 1.1 + t), noise(p * 1.1 + 7. - t));
  q += .3 * vec2(sin(q.y * 2.6 + t * 3.), cos(q.x * 2.2 - t * 2.));
  float a = q.x * .8 + q.y * 1.35;
  tone = noise(q * 1.2 + 3.);
  return .5 + .5 * sin(a * 10. + 5. * noise(q * 1.7 - t)) * (.55 + .45 * tone);
}
void main() {
  vec2 p = vec2(uv.x * aspect, uv.y) - texture(wake, uv).xy;
  float k, tone, e = .0035;
  float h = cloth(p, tone);
  vec3 n = normalize(vec3(cloth(p - vec2(e, 0), k) - cloth(p + vec2(e, 0), k), cloth(p - vec2(0, e), k) - cloth(p + vec2(0, e), k), .03));
  float light = dot(n, normalize(vec3(-.5, .7, .6)));
  vec3 c = mix(c1, c2, smoothstep(.2, .8, tone + .25 * (h - .5)));
  c = mix(c, c3, pow(h, 3.) * .5);
  c *= .3 + .85 * smoothstep(-.2, 1., light);
  // The sheen of satin: broad along the fold, narrow across it.
  c += mix(c2, vec3(1.), .45) * pow(max(dot(reflect(-normalize(vec3(-.5, .7, .6)), n), vec3(0, 0, 1)), 0.), 9.) * .2;
  o = vec4(dither(mix(c0 * .8, c, .92)), 1.);
}`;
const WAKE = `uniform sampler2D self; uniform vec2 px, at, push; uniform float poke;
void main() {
  vec2 d = (uv - at) * vec2(aspect, 1.);
  vec2 s = texture(self, uv).xy;
  vec2 a = (texture(self, uv + vec2(px.x, 0)).xy + texture(self, uv - vec2(px.x, 0)).xy + texture(self, uv + vec2(0, px.y)).xy + texture(self, uv - vec2(0, px.y)).xy) * .25;
  s = mix(s, a, .35) + push * exp(-dot(d, d) / .03) + d * poke * exp(-dot(d, d) / .03);
  o = vec4(clamp(s * exp(-.75 * dt), -.45, .45), 0., 1.);
}`;

function silk(g: Painter, aspect: number): Sim {
  const wake = new Pair(g, Math.round(96 * aspect), 96);
  return {
    step(dt, _t, p) {
      wake.run(WAKE, {
        dt,
        at: [p.x / aspect, p.y],
        push: p.inside ? [p.dx * 0.8, p.dy * 0.8] : [0, 0],
        poke: p.hit ? 1.2 : 0,
      });
    },
    draw: () => g.pass(SILK, { wake: wake.now }),
  };
}

// ---- Aurora -------------------------------------------------------------------------------------

const AIR = `uniform sampler2D self; uniform vec2 px, at; uniform float push, stir, poke;
void main() {
  float d = uv.x - at.x;
  vec2 e = (uv - at) * vec2(aspect, 1.);
  vec3 s = texture(self, uv).xyz;
  vec3 a = (texture(self, uv + vec2(px.x, 0)).xyz + texture(self, uv - vec2(px.x, 0)).xyz + texture(self, uv + vec2(0, px.y)).xyz + texture(self, uv - vec2(0, px.y)).xyz) * .25;
  s = mix(s, a, vec3(.5, .35, .5));
  // Sideways only and very wide: a curtain sways, it does not tear or curl up.
  s.x = s.x * exp(-.9 * dt) + push * exp(-d * d * aspect * aspect / .09);
  s.y = s.y * exp(-.75 * dt) + stir * exp(-dot(e, e) / .035);
  // A click sends a brighter ray running out along the light.
  s.z = s.z * exp(-1.1 * dt) + poke * exp(-d * d * aspect * aspect / .004);
  o = vec4(clamp(s, vec3(-.09, 0., 0.), vec3(.09, 1., 1.6)), 1.);
}`;
/**
 * Seen from above: thin ribbons on a map. Across is the direction somebody looks in, up is the distance (as a logarithm).
 * Red is light, green how high it reaches.
 */
const RIBBONS = `void main() {
  float t = time * .05, light = 0., tall = 0.;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float far = .22 + .22 * f;
    float x = (uv.x - .5) * aspect * 1.55 * 1.4 * exp(far * 2.) * (1. - .16 * f) + f * 17.3;
    // The warp makes the ribbon fold back over itself.
    x += .8 * (noise(vec2(uv.y * 8. + f * 3., t * 1.6 + x * .3)) - .5);
    // Each crosses the sky at a slant of its own.
    float way = far + (uv.x - .5) * (f == 1. ? -.75 : .62) + .34 * (noise(vec2(x * .55 + t, t * .8 + f * 5.)) - .5) + .15 * (noise(vec2(x * 1.7 - t * 1.4, t * 1.5 + f * 9.)) - .5);
    float d = (uv.y - way) / ((.011 + .009 * noise(vec2(x * 1.3, t + f))) * (1.75 - uv.y));
    float rays = .42 + .5 * noise(vec2(x * 7. + t * 2., t * 5.)) + .42 * noise(vec2(x * 21. - t * 3., t * 7. + f));
    float some = smoothstep(.2, .62, noise(vec2(x * .5 - t * 1.2, 30. + f * 5. + t * .6)));
    float glow = exp(-d * d) * rays * rays * (.12 + some) * (f == 2. ? .45 : 1.);
    light += glow;
    tall += glow * (.35 + .9 * noise(vec2(x * 2.6 + t, 60. + f + t * 2.)));
  }
  o = vec4(light, tall / max(light, 1e-3), 0., 1.);
}`;
const AURORA = `uniform sampler2D air, map;
void main() {
  vec3 a = texture(air, uv).xyz;
  vec2 p = vec2(uv.x * aspect, uv.y);
  // The map is wider than the view, so that swaying never reaches its edge.
  float side = (uv.x - .5) * .71;
  float up = (uv.y - .1) * 1.12;
  vec3 light = vec3(0.);
  if (up > .02) {
    // Follow the line of sight through the layer of air where the light hangs.
    const int N = 52;
    float shift = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
    for (int i = 0; i < N; i++) {
      float k = (float(i) + shift) / float(N);
      k *= k;
      float v = log((1. + 1.5 * k) / up / 1.4) * .5;
      if (v < 0. || v > 1.) continue;
      vec2 m = texture(map, vec2(side - a.x * (.5 + k) + .5, v)).xy;
      float high = smoothstep(0., .035, k) * exp(-k * 3. / (.25 + m.y));
      vec3 hue = mix(mix(c1, c3, .2) * 1.3 + .04, mix(c2, c3, .15) * 1.15, smoothstep(.03, .42, k));
      hue += (c3 + .12) * .55 * exp(-k * 26.);
      light += hue * m.x * high * (2. * sqrt(k) + .04) * exp(-v * .7) * smoothstep(0., .07, v);
    }
    light *= 58. / float(N) * smoothstep(.02, .16, up);
  }
  light *= 1. + 1.1 * a.y + 1.8 * a.z;
  vec3 sky = c0 * (.35 + .55 * exp(-max(up, 0.) * 2.6)) + mix(c1, c3, .5) * .07 * exp(-max(up, 0.) * 3.2);
  vec2 g = p * 52., cell = floor(g);
  float r = hash(cell + 3.1);
  vec2 e = fract(g) - .5 - (vec2(hash(cell), hash(cell + 9.)) - .5) * .7;
  float star = step(.84, r) * smoothstep(.05 + .09 * hash(cell + 5.), 0., length(e)) * (.45 + .3 * sin(time * (.6 + 1.6 * r) + r * 90.));
  vec3 c = sky + light;
  c += star * vec3(.8, .86, 1.) * exp(-dot(light, vec3(2.))) * smoothstep(.12, .45, uv.y);
  float m = max(c.r, max(c.g, c.b)) + 1e-4;
  c *= (1. - exp(-m * 1.35)) / m;
  float ridge = .055 + .085 * noise(vec2(p.x * 1.5 + 4., 1.)) + .028 * noise(vec2(p.x * 6., 2.)) + .008 * noise(vec2(p.x * 34., 3.));
  c = mix(c, c0 * .2, smoothstep(.003, -.0015, uv.y - ridge));
  o = vec4(dither(c), 1.);
}`;

function aurora(g: Painter, aspect: number): Sim {
  const air = new Pair(g, Math.round(64 * aspect), 64);
  const map = g.target(1280, 192);
  return {
    step(dt, _t, p) {
      air.run(AIR, {
        dt,
        at: [p.x / aspect, p.y],
        push: p.inside ? p.dx * 0.13 : 0,
        stir: p.inside ? Math.min(Math.hypot(p.dx, p.dy) * 1.6, 0.3) : 0,
        poke: p.hit ? 1.2 : 0,
      });
    },
    draw() {
      g.pass(RIBBONS, {}, map);
      g.pass(AURORA, { air: air.now, map });
    },
  };
}

// ---- Ink ----------------------------------------------------------------------------------------

const SINK = `uniform sampler2D self, dye;
void main() {
  vec3 d = texture(dye, uv).rgb;
  vec2 v = texture(self, uv).xy;
  // Ink is heavier than water until it has thinned out.
  o = vec4(v - vec2(0., 62. * min(d.x + d.y + d.z, 1.6) * dt), 0., 1.);
}`;
const SPREAD = `uniform sampler2D self, vel; uniform vec2 vpx;
void main() { o = vec4(texture(self, uv - dt * texture(vel, uv).xy * vpx).rgb * exp(-.085 * dt), 1.); }`;
const CLOUD = `void main() {
  vec2 p = vec2(uv.x * aspect, uv.y) * 1.9;
  vec2 w = vec2(fbm(p + 3.), fbm(p * 1.1 + 8.));
  float top = smoothstep(-.1, .9, uv.y);
  o = vec4(smoothstep(.45, .8, fbm(p + 2.6 * w)), smoothstep(.48, .82, fbm(p * 1.2 + 2.3 * w.yx + 5.)), smoothstep(.5, .85, fbm(p * 1.1 - 2.5 * w + 11.)), 1.) * top * .55;
}`;
const INK = `uniform sampler2D dye; uniform vec2 px;
void main() {
  vec3 d = texture(dye, uv).rgb;
  float s = d.x + d.y + d.z;
  vec3 u = vec3(1.);
  float x = dot(texture(dye, uv + vec2(px.x, 0)).rgb - texture(dye, uv - vec2(px.x, 0)).rgb, u);
  float y = dot(texture(dye, uv + vec2(0, px.y)).rgb - texture(dye, uv - vec2(0, px.y)).rgb, u);
  float lit = clamp(dot(normalize(vec3(-x, -y, .22)), normalize(vec3(-.35, .8, .5))), 0., 1.);
  // Lit water from above, darker towards the bottom.
  float glow = exp(-dot((uv - vec2(.5, 1.05)) * vec2(aspect * .55, 1.), (uv - vec2(.5, 1.05)) * vec2(aspect * .55, 1.)) * 1.3);
  vec3 water = mix(c0 * 1.3, mix(c3, vec3(.92), .42) * .66, .1 + .85 * glow);
  vec3 ink = (c1 * d.x + c2 * d.y + mix(c3, vec3(1.), .3) * d.z) / (s + 1e-3);
  float thick = 1. - exp(-s * 3.);
  vec3 c = mix(water, ink * (.16 + .84 * lit), thick);
  // Thin edges glow, because light passes through them.
  c += ink * thick * (1. - thick) * .5 * (.4 + glow);
  o = vec4(dither(c), 1.);
}`;

function ink(g: Painter, aspect: number): Sim {
  const size = (h: number) => [Math.round(h * aspect), h] as const;
  const vel = new Pair(g, ...size(144));
  const prs = new Pair(g, ...size(144));
  const dye = new Pair(g, ...size(600));
  const curl = g.target(...size(144));
  const div = g.target(...size(144));
  const px = [1 / curl.w, 1 / curl.h];
  let next = 0;
  let n = 0;
  let pen = 0;
  const splat = (x: number, y: number, fx: number, fy: number, r: number, which: number, amount: number) => {
    const at = [x / aspect, y];
    vel.run(SPLAT, { at, add: [fx, fy, 0], size: r });
    dye.run(SPLAT, { at, add: [0, 1, 2].map((i) => (i === which % 3 ? amount : 0)), size: r * 0.6 });
  };
  dye.run(CLOUD, {});
  return {
    step(dt, t, p) {
      if (t > next) {
        // A drop falls in from above, never twice in the same place.
        n++;
        next = t + 1.5 + ((n * 0.37) % 1) * 1.6;
        const x = (0.08 + 0.84 * ((n * 0.618) % 1)) * aspect;
        splat(x, 0.97, 0, -46, 0.0011, n, 0.95);
        splat(x + 0.012, 0.93, 9, -30, 0.0005, n, 0.7);
      }
      const d = Math.hypot(p.dx, p.dy);
      if (p.inside && d > 0.0005) {
        pen += d * 0.7;
        const k = Math.min(6, Math.ceil(d / 0.03));
        for (let i = 1; i <= k; i++) {
          const b = 1 - i / k;
          splat(
            p.x - p.dx * b,
            p.y - p.dy * b,
            (p.dx * 3200) / k,
            (p.dy * 3200) / k,
            0.0014,
            Math.floor(pen),
            Math.min(0.5, d * 9) / k,
          );
        }
      }
      if (p.hit) {
        pen += 1;
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + n;
          const [cx, cy] = [Math.cos(a), Math.sin(a)];
          splat(p.x + cx * 0.02, p.y + cy * 0.02, cx * 190, cy * 190, 0.0012, Math.floor(pen), 0.5);
        }
      }
      vel.run(SINK, { dye: dye.now, dt });
      g.pass(CURL, { vel: vel.now, px }, curl);
      vel.run(SWIRL, { curl, dt });
      g.pass(DIVERGE, { vel: vel.now, px }, div);
      for (let i = 0; i < 18; i++) prs.run(PRESSURE, { div });
      vel.run(PROJECT, { prs: prs.now });
      vel.run(MOVE, { dt });
      dye.run(SPREAD, { vel: vel.now, vpx: px, dt });
    },
    draw: () => g.pass(INK, { dye: dye.now, px: [1.5 / dye.now.w, 1.5 / dye.now.h] }),
  };
}

// ---- Rain ---------------------------------------------------------------------------------------

const WIPE = `uniform sampler2D self; uniform vec2 at, from; uniform float wipe, poke;
void main() {
  vec2 k = vec2(aspect, 1.), p = uv * k, a = from * k, b = at * k - a;
  float h = clamp(dot(p - a, b) / (dot(b, b) + 1e-6), 0., 1.);
  float d = length(p - a - b * h);
  float s = texture(self, uv).x * exp(-.11 * dt);
  // A finger leaves a clear stripe; the glass mists over again.
  s = max(s, wipe * smoothstep(.05, .03, d));
  s = max(s, poke * smoothstep(.17, .1, length(p - at * k)));
  o = vec4(s, 0., 0., 1.);
}`;
const RAIN = `uniform sampler2D mist;
vec3 city(vec2 p, float blur) {
  vec3 c = mix(c1 * .3 + c0 * .5, c0 * .8, smoothstep(0., .75, p.y)) + c3 * .1 * exp(-abs(p.y - .3) * 5.);
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec2 g = p * (3. + 1.7 * f) + f * 3.3, k = floor(g);
    float r = hash(k + f * 11.), s = hash(k + 4.4 + f);
    float size = (.14 + .2 * s) * (.6 + .4 * blur);
    vec2 d = fract(g) - .5 - (vec2(s, hash(k + 8.)) - .5) * (.9 - 2. * size);
    float disc = smoothstep(size, size * (.9 - .75 * blur), length(d));
    vec3 hue = r < .4 ? c1 : r < .7 ? c2 : c3;
    c += hue * disc * step(.45, hash(k + 2.)) * smoothstep(.95, .25, p.y) * (.5 + .4 * sin(time * .4 * s + r * 40.) * .4) * (1.75 - .95 * blur);
  }
  return c;
}
// Drops that sit still: offset from the middle, and how much of a drop is here.
vec3 beads(vec2 p, float n) {
  vec2 g = p * n, k = floor(g);
  float r = hash(k), s = hash(k + 7.3), life = fract(time * .035 * (.4 + s) + r);
  vec2 d = fract(g) - .5 - (vec2(r, s) - .5) * .5;
  float size = (.07 + .17 * s * s) * smoothstep(0., .08, life) * smoothstep(1., .85, life) * step(.35, hash(k + 3.));
  float m = smoothstep(size + .001, size * .7, length(d));
  return vec3(d / (size + .001) * m, m);
}
// Drops that run down in fits and starts; w is the clear trail above them.
vec4 runs(vec2 p, float s) {
  vec2 g = vec2(5.5, 1.15) * s;
  float col = floor(p.x * g.x), r = hash(vec2(col, 3.7 * s));
  float y = p.y * g.y + time * (.04 + .06 * r) + r * 9.;
  float h = hash(vec2(col, floor(y)) + s);
  float k = fract(time * .07 * (.6 + h) + h), here = smoothstep(0., .06, k) * smoothstep(1., .9, k) * step(.25, h);
  float at = .92 - .84 * (k - sin(k * 18.85) / 18.85 * .9);
  float x = (h - .5) * .5 + .07 * sin(p.y * 17. + h * 30.) * sin(p.y * 7. + h * 9.);
  vec2 d = vec2(fract(p.x * g.x) - .5 - x, fract(y) - at) / g;
  float size = .021 * (.6 + .6 * h) / s * here + 1e-4;
  float m = smoothstep(size, size * .75, length(d * vec2(1., d.y > 0. ? .62 : 1.)));
  float above = step(0., d.y) * smoothstep(1. - at, 0., d.y * g.y);
  return vec4(d / size * m, m, smoothstep(size * .8, size * .45, abs(d.x)) * above * here);
}
void main() {
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec4 a = runs(p, 1.), b = runs(p + 3.7, 1.7);
  float wiped = texture(mist, uv).x;
  float dry = 1. - max(wiped, max(a.w, b.w)) * .9;
  vec3 e = beads(p, 15.) * dry, f = beads(p + 5.1, 31.) * dry;
  vec3 drop = a.z > .01 ? a.xyz : b.z > .01 ? b.xyz : e.z > .01 ? e : f;
  float clear = max(wiped, max(max(a.w, b.w) * .8, drop.z));
  // A drop is a lens: it shows the lights upside down.
  vec3 c = city(p - drop.xy * .16, mix(1., .12, clear));
  vec3 haze = mix(c1, c2, uv.x) * .16 + c0 * .5;
  c = mix(c * .62 + haze, c, clear);
  float rim = dot(drop.xy, drop.xy);
  c *= 1. - .5 * rim * drop.z;
  c += drop.z * (smoothstep(.35, .1, length(drop.xy - vec2(-.35, .45))) * .35 + max(-drop.y, 0.) * rim * .12) * mix(c3, vec3(1.), .6);
  o = vec4(dither(c), 1.);
}`;

function rain(g: Painter, aspect: number): Sim {
  const mist = new Pair(g, Math.round(300 * aspect), 300);
  return {
    step(dt, _t, p) {
      mist.run(WIPE, {
        dt,
        at: [p.x / aspect, p.y],
        from: [(p.x - p.dx) / aspect, p.y - p.dy],
        wipe: p.inside && Math.hypot(p.dx, p.dy) > 0.0005 ? 1 : 0,
        poke: p.hit ? 1 : 0,
      });
    },
    draw: () => g.pass(RAIN, { mist: mist.now }),
  };
}

const SCENES: Record<LiveName, (g: Painter, aspect: number, colors: number[][]) => Sim> = {
  smoke,
  jelly,
  lava,
  silk,
  aurora,
  ink,
  rain,
};
/** Widest picture worth drawing: these are soft shapes, stretched by the browser without a visible loss. */
const WIDEST: Record<LiveName, number> = {
  smoke: 1280,
  jelly: 1600,
  lava: 1600,
  silk: 1440,
  aurora: 1440,
  ink: 1280,
  rain: 1920,
};

export interface Tune {
  /** 1 is as designed. */
  speed: number;
  pull: number;
  /** Go easy while unplugged. */
  save: boolean;
}
/** Asked once per page. Null where the browser does not tell. */
let battery: Promise<{ charging: boolean } | null> | undefined;
const power = () => {
  const n = navigator as Navigator & { getBattery?: () => Promise<{ charging: boolean }> };
  battery ??= n.getBattery?.().catch(() => null) ?? Promise.resolve(null);
  return battery;
};

/**
 * Plays a scene on `canvas` until it leaves the page. With `still`, draws one settled frame only.
 * Returns false when the computer cannot do it; the colours behind the canvas then remain.
 */
export function play(
  canvas: HTMLCanvasElement,
  name: LiveName,
  colors: string[],
  still: boolean,
  tune: () => Tune,
): boolean {
  const options = { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' } as const;
  const gl = canvas.getContext('webgl2', options) as GL | null;
  // Without a graphics card the processor would do all of this: one small picture is enough then.
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const driver = String((info && gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) || '');
  const weak = /swiftshader|basic render|llvmpipe|software/i.test(driver);
  if (!gl?.getExtension('EXT_color_buffer_float') && !gl?.getExtension('EXT_color_buffer_half_float'))
    return false;
  const palette = colors.map(rgb);
  let quality = weak ? 0.4 : 1;
  /** Drawing a smaller picture because the computer is unplugged. */
  let light = false;
  let aspect = 1;
  let time = 40;
  let sim: Sim;
  let g: Painter;
  const pointer: Pointer = { x: 0, y: 0, dx: 0, dy: 0, inside: false, hit: false };

  const fit = () => {
    const w =
      Math.min(WIDEST[name], canvas.clientWidth * Math.min(devicePixelRatio, 1.5)) *
      quality *
      (light ? 0.75 : 1);
    canvas.width = Math.max(2, Math.round(w));
    canvas.height = Math.max(2, Math.round((w * canvas.clientHeight) / Math.max(1, canvas.clientWidth)));
  };
  const build = () => {
    fit();
    aspect = canvas.width / canvas.height;
    g = new Painter(gl, () => ({
      aspect,
      time,
      c0: palette[0] as number[],
      c1: palette[1] as number[],
      c2: palette[2] as number[],
      c3: palette[3] as number[],
    }));
    sim = SCENES[name](g, aspect, palette);
    // Start in the middle of things, not from a standstill.
    for (let i = 0; i < (name === 'lava' ? 400 : weak ? 4 : 40); i++) {
      time += 1 / 60;
      sim.step(1 / 60, time, pointer);
    }
    sim.draw(time, pointer);
  };
  build();

  let raf = 0;
  let last = 0;
  let moved = performance.now();
  let slow = 0;
  let tooSlow = false;
  const stop = new AbortController();
  let plug: { charging: boolean } | null = null;
  void power().then((b) => {
    plug = b;
  });
  const frame = (now: number) => {
    raf = 0;
    if (!canvas.isConnected) {
      stop.abort();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return;
    }
    const idle = now - moved;
    // Left alone for a minute and a half: rest until the pointer comes back.
    if (document.hidden || tooSlow || idle > 90_000) return;
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    const { speed, pull, save } = tune();
    const saving = save && plug?.charging === false;
    if (saving !== light) {
      light = saving;
      fit();
    }
    const half = idle > 4000 || saving;
    if (half && gap < 30) return;
    last = now;
    // Frames left out on purpose say nothing about the graphics card, unless they are late even so.
    slow = slow * 0.96 + (half && gap < 45 ? 0 : Math.min(gap, 250)) * 0.04;
    if (slow > 27 && quality > 0.4) {
      quality *= 0.7;
      slow = 0;
      fit();
    }
    // As small as it gets and still under twenty frames a second: a still picture is kinder.
    tooSlow = slow > 50;
    pointer.dx *= pull;
    pointer.dy *= pull;
    if (!pull) pointer.inside = pointer.hit = false;
    // Springs and fluids need short steps: go through a fast frame in several.
    const whole = Math.min(gap / 1000, 1 / 30) * speed;
    const parts = Math.ceil(whole * 30 - 1e-6);
    for (let i = 0; i < parts; i++) {
      time += whole / parts;
      sim.step(whole / parts, time, pointer);
      pointer.dx = pointer.dy = 0;
      pointer.hit = false;
    }
    sim.draw(time, pointer);
  };
  const wake = () => {
    if (!raf && !tooSlow && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  };
  const on = { signal: stop.signal, passive: true };
  if (!still && !weak) {
    addEventListener(
      'pointermove',
      (e) => {
        const r = canvas.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * aspect;
        const y = 1 - (e.clientY - r.top) / r.height;
        if (pointer.inside) {
          pointer.dx += x - pointer.x;
          pointer.dy += y - pointer.y;
        }
        pointer.x = x;
        pointer.y = y;
        pointer.inside = true;
        moved = performance.now();
        wake();
      },
      on,
    );
    addEventListener(
      'pointerdown',
      (e) => {
        if (!(e.target as Element).closest('button, a, input, dialog, .settings, .palette, .menu'))
          pointer.hit = true;
      },
      on,
    );
    document.documentElement.addEventListener(
      'pointerleave',
      () => {
        pointer.inside = false;
      },
      on,
    );
    document.addEventListener('visibilitychange', wake, on);
    wake();
  }
  let resized = 0;
  addEventListener(
    'resize',
    () => {
      clearTimeout(resized);
      resized = window.setTimeout(() => canvas.isConnected && build(), 180);
    },
    on,
  );
  // The graphics driver can restart; begin again when it is back.
  canvas.addEventListener('webglcontextlost', (e) => canvas.isConnected && e.preventDefault(), on);
  canvas.addEventListener('webglcontextrestored', build, on);
  return true;
}
