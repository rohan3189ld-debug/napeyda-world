// Custom WebGL2 renderer (kept from stage 3, extended): instanced props with per-instance yaw/scale, shadow map,
// planar water reflection, animated water and flag shaders, GPU particle jets/flames, light volumes, sky,
// frustum culling, LOD switching, and full GPU-resource cleanup.
import { chain, frustumPlanes, lookAt, mul, ortho, perspective, place, scale, sphereVisible, translate, type Mat4, type V3 } from './math.ts';
import { bounds } from './geometry.ts';

export type Quality = 'low' | 'medium' | 'high';
export const QUALITY = {
  low:    { ratio: 0.75, shadow: 0,    refl: 0,   jets: 0.3, beams: false, texMax: 512,  aniso: 1, drawFar: 0.7 },
  medium: { ratio: 1.25, shadow: 1024, refl: 384, jets: 0.65, beams: true, texMax: 1024, aniso: 4, drawFar: 0.9 },
  high:   { ratio: 2,    shadow: 2048, refl: 768, jets: 1,   beams: true, texMax: 2048, aniso: 8, drawFar: 1 },
} as const;

export interface Mesh { vao: WebGLVertexArrayObject; count: number; instances: number; c: V3; r: number }
export interface Part { mesh: Mesh; lo?: Mesh; loDist: number; far: number; shadow: boolean; reflect: boolean; kind?: 'flag' }
export interface Label { tex: WebGLTexture; x: number; y: number; z: number; w: number; h: number; yaw?: number }
export interface Env {
  sun: V3; sunCol: V3; hemiT: V3; hemiB: V3; fog: V3; fogR: [number, number]; skyTop: V3; skyHor: V3; glow: number; night: number; sunI: number;
}
export interface WaterDraw { mesh: Mesh; reflective: boolean; tint: V3 }
export interface JetDraw { x: number; y: number; z: number; height: number; spread: number; n: number }
export interface BeamDraw { mesh: Mesh; strength: number; dusk: number; col: V3 }
export interface Sprite { x: number; y: number; z: number; size: number; col: V3 }
export interface Frame {
  eye: V3; target: V3; focus: V3; time: number; env: Env; parts: Part[]; dyn: [Mesh, Mat4][]; labels: Label[];
  water: WaterDraw[]; waterY: number; reflect: boolean; ripples: Float32Array; jets: JetDraw[]; flames: Sprite[]; halos: Sprite[]; beams: BeamDraw[];
}

const VS = (def: string) => `#version 300 es
${def}
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec4 io; layout(location=4) in float isc;
uniform mat4 model, vp, light; uniform float time; out vec3 vn, vc, vw; out vec4 vl;
void main(){
  float cy = cos(io.w), sy = sin(io.w); vec3 q = p*isc;
  #ifdef FLAG
  float ph = io.x*.7 + io.z*.5, k = q.x/(2.6*isc);
  q.z += (sin(q.x*2.4/isc - time*3.2 + ph)*.16 + sin(q.x*5./isc - time*5. + ph*2.)*.04)*k*isc;
  q.y += sin(q.x*2./isc - time*2.5 + ph)*.05*k*isc;
  #endif
  vec3 r = vec3(q.x*cy + q.z*sy, q.y, -q.x*sy + q.z*cy), nn = vec3(n.x*cy + n.z*sy, n.y, -n.x*sy + n.z*cy);
  vec4 w = model*vec4(r,1.); w.xyz += io.xyz; vw = w.xyz; vn = mat3(model)*nn; vc = c; vl = light*w; gl_Position = vp*w;
}`;
const FS = (def: string) => `#version 300 es
${def}
precision highp float; in vec3 vn, vc, vw; in vec4 vl; uniform sampler2D shadow;
uniform float useShadow, clipY, glow; uniform vec3 eye, sun, sunCol, hemiT, hemiB, fogCol; uniform vec2 fogR; out vec4 o;
float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
void main(){
  if(vw.y < clipY) discard;
  vec3 n = normalize(vn);
  #ifdef FLAG
  if(dot(n, eye - vw) < 0.) n = -n;
  #endif
  float d = max(dot(n,sun),0.), lit = 1.;
  vec3 q = vl.xyz/vl.w*.5+.5;
  if(useShadow>0. && all(greaterThan(q,vec3(0.))) && all(lessThan(q,vec3(1.)))){
    float sum=0.; vec2 t = 1./vec2(textureSize(shadow,0));
    for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) sum += step(q.z-.0025, texture(shadow,q.xy+vec2(i,j)*t).r);
    lit = sum/9.;
  }
  vec3 base = min(vc, vec3(1.)), emis = max(vc - 1., vec3(0.));
  vec3 col = base*(.975+.05*hash(floor(vw*14.)));
  col *= mix(hemiB, hemiT, n.y*.5+.5) + sunCol*d*lit*.75;
  col += emis*glow;
  float fog = smoothstep(fogR.x, fogR.y, distance(eye,vw));
  o = vec4(mix(col, fogCol, fog), 1.);
}`;
const DEPTH_FS = `#version 300 es
precision highp float; void main(){}`;
const LABEL_VS = `#version 300 es
uniform mat4 vp; uniform vec3 at; uniform vec2 size; uniform float yaw; out vec2 uv;
void main(){ vec2 q = vec2(gl_VertexID&1, gl_VertexID>>1); uv=vec2(q.x,1.-q.y);
  float x=(q.x-.5)*size.x; vec3 o = vec3(x*cos(yaw), q.y*size.y, -x*sin(yaw));
  gl_Position = vp*vec4(at + o, 1.); }`;
const LABEL_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D tex; out vec4 o;
void main(){ o = texture(tex,uv); if(o.a<.1) discard; }`;
const SKY_VS = `#version 300 es
out vec2 uv; void main(){ vec2 q = vec2((gl_VertexID<<1)&2, gl_VertexID&2); uv = q*2.-1.; gl_Position = vec4(uv, 1., 1.); }`;
const SKY_FS = `#version 300 es
precision highp float; in vec2 uv; uniform vec3 right, up, fwd, top, hor, sun, sunCol; uniform vec2 tanf; out vec4 o;
void main(){
  vec3 r = normalize(fwd + right*uv.x*tanf.x + up*uv.y*tanf.y);
  float h = clamp(r.y, 0., 1.);
  vec3 c = mix(hor, top, pow(h, .55));
  float s = max(dot(r, sun), 0.);
  c += sunCol*(pow(s, 600.)*2. + pow(s, 12.)*.22);
  o = vec4(c, 1.);
}`;
const WATER_VS = `#version 300 es
layout(location=0) in vec3 p; uniform mat4 vp; uniform float time; out vec3 vw;
float wave(vec2 x){ return sin(x.x*1.7 + time*1.3)*.012 + sin(x.y*2.3 - time*1.7)*.01 + sin((x.x+x.y)*3.1 + time*2.1)*.006; }
void main(){ vec3 w = p; w.y += wave(w.xz); vw = w; gl_Position = vp*vec4(w,1.); }`;
const WATER_FS = `#version 300 es
precision highp float; in vec3 vw;
uniform float time, uRefl; uniform vec3 eye, sun, sunCol, tint, fogCol, skyTop, skyHor; uniform vec2 fogR, res; uniform sampler2D refl; uniform vec3 rip[12]; out vec4 o;
void main(){
  vec2 x = vw.xz;
  float gx = cos(x.x*1.7 + time*1.3)*.012*1.7 + cos((x.x+x.y)*3.1 + time*2.1)*.006*3.1 + cos(x.x*7.+time*2.)*.004*7.*.5;
  float gz = cos(x.y*2.3 - time*1.7)*.01*2.3 + cos((x.x+x.y)*3.1 + time*2.1)*.006*3.1 + cos(x.y*8.-time*2.4)*.004*8.*.5;
  for(int i=0;i<12;i++){ vec3 r = rip[i]; if(r.z>0.){ vec2 d = x - r.xy; float L = length(d)+1e-3; float f = cos(L*14. - time*4.)*exp(-L*.45)*.03*r.z*smoothstep(.0,.6,L); gx += f*d.x/L; gz += f*d.y/L; } }
  vec3 n = normalize(vec3(-gx*3., 1., -gz*3.)), v = normalize(eye - vw);
  float fr = .06 + .94*pow(1. - max(dot(n,v),0.), 4.);
  vec3 rd = reflect(-v, n);
  vec3 sky = mix(skyHor, skyTop, pow(clamp(rd.y,0.,1.), .55));
  vec3 rc = sky;
  if(uRefl > .5){ vec4 t = texture(refl, gl_FragCoord.xy/res + n.xz*.025); rc = mix(sky, t.rgb, t.a); }
  float depthMix = .55 + .25*sin(x.x*.8)*sin(x.y*.8);
  vec3 body = tint*(.55 + .45*max(dot(n,sun),0.)*sunCol) * depthMix;
  vec3 col = mix(body, rc, clamp(fr*.9, 0., .85));
  col += sunCol*pow(max(dot(rd, sun), 0.), 140.)*1.6;
  col += vec3(.02,.05,.05)*smoothstep(.55, 1., sin(x.x*4. + time)*sin(x.y*4. - time*1.3)+.2);
  float fog = smoothstep(fogR.x, fogR.y, distance(eye,vw));
  o = vec4(mix(col, fogCol, fog), 1.);
}`;
const PT_VS = `#version 300 es
layout(location=0) in vec4 a; uniform mat4 vp; uniform vec3 uO; uniform float time, uVy, uSp, uG, uLife, uRate, uSize, uPx, uKill, uFade, uJit; out float vA, vT;
void main(){
  float t01 = fract(time*uRate + a.w), t = t01*uLife, ang = a.x*6.2831853, sp = uSp*(.3 + .7*a.y);
  vec3 v = vec3(cos(ang)*sp, uVy*(.88 + .24*a.z), sin(ang)*sp);
  vec3 pos = uO + v*t + vec3(0., -.5*uG*t*t, 0.) + (uJit>0. ? vec3(a.x-.5, a.y-.5, a.z-.5)*uJit : vec3(0.));
  float alive = step(uKill, pos.y - uO.y);
  vA = alive*(uFade>0. ? smoothstep(0.,.08,t01)*(1.-smoothstep(.55,1.,t01)) : 1.); vT = t01;
  gl_Position = vp*vec4(pos,1.); gl_PointSize = max(1., uSize*(.6 + .8*a.z)*uPx/gl_Position.w);
}`;
const PT_FS = `#version 300 es
precision highp float; in float vA, vT; uniform vec3 uCol, uCol2; uniform float uAlpha; out vec4 o;
void main(){ float d = length(gl_PointCoord-.5)*2.; float s = smoothstep(1., .1, d); o = vec4(mix(uCol,uCol2,vT), s*vA*uAlpha); if(o.a < .01) discard; }`;
const FX_FS = `#version 300 es
precision highp float; in vec3 vn, vc, vw; in vec4 vl; uniform vec3 eye, uCol, fogCol; uniform vec2 fogR; uniform float uStr; out vec4 o;
void main(){
  float a = vc.r*uStr*pow(abs(dot(normalize(vn), normalize(eye - vw))), .9);
  float fog = smoothstep(fogR.x, fogR.y, distance(eye,vw));
  o = vec4(uCol, a*(1.-fog));
}`;

export function createRenderer(canvas: HTMLCanvasElement, quality: Quality) {
  const Q = QUALITY[quality];
  const found = canvas.getContext('webgl2', { antialias: quality !== 'low' });
  if (!found) throw new Error('WebGL2');
  const gl: WebGL2RenderingContext = found;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const bufs: WebGLBuffer[] = [], vaos: WebGLVertexArrayObject[] = [], texs: WebGLTexture[] = [], progs: WebGLProgram[] = [];
  const fbos: WebGLFramebuffer[] = [], rbs: WebGLRenderbuffer[] = [];
  const stats = { calls: 0, tris: 0, parts: 0, culled: 0, trace: null as null | Record<string, number> };

  const program = (vs: string, fs: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)!);
      gl.attachShader(p, s); gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)!);
    progs.push(p); return p;
  };
  const uni = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const U = (p: WebGLProgram, n: string) => {
    let m = uni.get(p); if (!m) uni.set(p, m = new Map());
    if (!m.has(n)) m.set(n, gl.getUniformLocation(p, n));
    return m.get(n)!;
  };
  const main = program(VS(''), FS('')), flagP = program(VS('#define FLAG'), FS('#define FLAG')), depth = program(VS(''), DEPTH_FS);
  const label = program(LABEL_VS, LABEL_FS), sky = program(SKY_VS, SKY_FS), water = program(WATER_VS, WATER_FS);
  const pts = program(PT_VS, PT_FS), fx = program(VS(''), FX_FS);

  // shadow map
  const size = Q.shadow || 4;
  const shadowTex = gl.createTexture()!; texs.push(shadowTex);
  gl.bindTexture(gl.TEXTURE_2D, shadowTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer()!; fbos.push(fbo);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
  const blank = gl.createTexture()!; texs.push(blank); // bound while writing depth, avoids a feedback loop
  gl.bindTexture(gl.TEXTURE_2D, blank);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  // planar reflection target
  const RS = Q.refl || 4;
  const reflTex = gl.createTexture()!; texs.push(reflTex);
  gl.bindTexture(gl.TEXTURE_2D, reflTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, RS, RS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  const reflFbo = gl.createFramebuffer()!; fbos.push(reflFbo);
  const reflDepth = gl.createRenderbuffer()!; rbs.push(reflDepth);
  gl.bindRenderbuffer(gl.RENDERBUFFER, reflDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, RS, RS);
  gl.bindFramebuffer(gl.FRAMEBUFFER, reflFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, reflTex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, reflDepth);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.vertexAttrib4f(3, 0, 0, 0, 0); gl.vertexAttrib1f(4, 1);   // defaults for non-instanced meshes

  // particle seeds shared by every jet / flame / halo
  const PN = 600, seeds = new Float32Array(PN * 4);
  for (let i = 0; i < PN; i++) { const r = (k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; seeds.set([r(1), r(2), r(3), i / PN], i * 4); }
  const ptVao = gl.createVertexArray()!; vaos.push(ptVao); gl.bindVertexArray(ptVao);
  const ptBuf = gl.createBuffer()!; bufs.push(ptBuf); gl.bindBuffer(gl.ARRAY_BUFFER, ptBuf); gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  const emptyVao = gl.createVertexArray()!; vaos.push(emptyVao);

  /** inst: 5 floats per instance (x, y, z, yaw, scale). */
  function mesh(data: Float32Array, inst?: number[]): Mesh {
    const vao = gl.createVertexArray()!; vaos.push(vao); gl.bindVertexArray(vao);
    const vb = gl.createBuffer()!; bufs.push(vb); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    const bd = bounds(data); let { c, r } = bd;
    if (inst?.length) {
      const ib = gl.createBuffer()!; bufs.push(ib); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(inst), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(3, 1);
      gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(4, 1);
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; let smax = 1;
      for (let i = 0; i < inst.length; i += 5) { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], inst[i + k]); hi[k] = Math.max(hi[k], inst[i + k]); } smax = Math.max(smax, inst[i + 4]); }
      const cc: V3 = [(lo[0] + hi[0]) / 2 + c[0] * 0, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
      const rr = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + (r + Math.hypot(...c)) * smax;
      c = cc; r = rr;
    }
    gl.bindVertexArray(null);
    return { vao, count: data.length / 9, instances: inst ? inst.length / 5 : 1, c, r };
  }

  function texture(source: HTMLCanvasElement | HTMLImageElement | ImageBitmap, maxSize: number = Q.texMax) {
    let src: TexImageSource = source;
    const w = (source as HTMLImageElement).naturalWidth || source.width, h = (source as HTMLImageElement).naturalHeight || source.height;
    if (Math.max(w, h) > maxSize) {                       // GPU copy only; the source file is never altered
      const k = maxSize / Math.max(w, h), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(source, 0, 0, c.width, c.height); src = c;
    }
    const t = gl.createTexture()!; texs.push(t); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(Q.aniso, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  const freeTexture = (t: WebGLTexture) => { gl.deleteTexture(t); const i = texs.indexOf(t); if (i >= 0) texs.splice(i, 1); };

  const identity = place(0, 0, 0);
  const setEnv = (p: WebGLProgram, f: Frame) => {
    const e = f.env;
    gl.uniform3fv(U(p, 'sun'), e.sun); gl.uniform3fv(U(p, 'sunCol'), e.sunCol); gl.uniform3fv(U(p, 'hemiT'), e.hemiT);
    gl.uniform3fv(U(p, 'hemiB'), e.hemiB); gl.uniform3fv(U(p, 'fogCol'), e.fog); gl.uniform2fv(U(p, 'fogR'), e.fogR);
    gl.uniform3fv(U(p, 'eye'), f.eye); gl.uniform1f(U(p, 'glow'), e.glow); gl.uniform1f(U(p, 'time'), f.time);
  };

  type Cull = { planes: Float32Array; eye: V3; lodScale: number; forceLo?: boolean; reflectOnly?: boolean; shadowOnly?: boolean; maxDist?: number };
  function drawParts(prog: WebGLProgram, flagProg: WebGLProgram | null, parts: Part[], vp: Mat4, light: Mat4, f: Frame, c: Cull) {
    for (const kindFlag of [false, true]) {
      const p = kindFlag ? flagProg : prog; if (!p) continue;
      gl.useProgram(p);
      gl.uniformMatrix4fv(U(p, 'vp'), false, vp); gl.uniformMatrix4fv(U(p, 'light'), false, light); gl.uniformMatrix4fv(U(p, 'model'), false, identity);
      if (p !== depth) { setEnv(p, f); gl.uniform1f(U(p, 'useShadow'), (p === main || p === flagP) && Q.shadow && !c.reflectOnly && !c.shadowOnly ? 1 : 0); gl.uniform1f(U(p, 'clipY'), c.reflectOnly ? f.waterY - 0.05 : -1e4); }
      for (const part of parts) {
        if (!!part.kind !== kindFlag) continue;
        if (c.shadowOnly && !part.shadow) continue;
        if (c.reflectOnly && !part.reflect) continue;
        const m = part.mesh, d = Math.hypot(m.c[0] - c.eye[0], m.c[1] - c.eye[1], m.c[2] - c.eye[2]);
        if (!c.shadowOnly && d - m.r > part.far * c.lodScale) { stats.culled++; continue; }
        if (c.maxDist && d - m.r > c.maxDist) { stats.culled++; continue; }
        if (!sphereVisible(c.planes, m.c[0], m.c[1], m.c[2], m.r)) { stats.culled++; continue; }
        const useLo = part.lo && (c.forceLo || d - m.r > part.loDist) ? part.lo : m;
        gl.bindVertexArray(useLo.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, useLo.count, useLo.instances);
        stats.calls++; stats.tris += useLo.count / 3 * useLo.instances; stats.parts++;
        if (stats.trace) { const k = `${c.shadowOnly ? 'shadow' : c.reflectOnly ? 'refl' : 'main'}:${useLo.count}x${useLo.instances}`; stats.trace[k] = (stats.trace[k] ?? 0) + useLo.count / 3 * useLo.instances; }
      }
    }
  }
  function drawDyn(prog: WebGLProgram, items: [Mesh, Mat4][]) {
    gl.useProgram(prog);
    for (const [m, mat] of items) { gl.uniformMatrix4fv(U(prog, 'model'), false, mat); gl.bindVertexArray(m.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, m.count, 1); stats.calls++; stats.tris += m.count / 3; }
    gl.uniformMatrix4fv(U(prog, 'model'), false, identity);
  }

  function drawPoints(f: Frame, vp: Mat4, px: number) {
    gl.useProgram(pts); gl.bindVertexArray(ptVao);
    gl.uniformMatrix4fv(U(pts, 'vp'), false, vp); gl.uniform1f(U(pts, 'time'), f.time); gl.uniform1f(U(pts, 'uPx'), px);
    gl.depthMask(false); gl.enable(gl.BLEND);
    const set = (o: V3, vy: number, sp: number, g: number, life: number, rate: number, size: number, kill: number, fade: number, jit: number, col: V3, col2: V3, alpha: number) => {
      gl.uniform3fv(U(pts, 'uO'), o); gl.uniform1f(U(pts, 'uVy'), vy); gl.uniform1f(U(pts, 'uSp'), sp); gl.uniform1f(U(pts, 'uG'), g); gl.uniform1f(U(pts, 'uLife'), life);
      gl.uniform1f(U(pts, 'uRate'), rate); gl.uniform1f(U(pts, 'uSize'), size); gl.uniform1f(U(pts, 'uKill'), kill); gl.uniform1f(U(pts, 'uFade'), fade); gl.uniform1f(U(pts, 'uJit'), jit);
      gl.uniform3fv(U(pts, 'uCol'), col); gl.uniform3fv(U(pts, 'uCol2'), col2); gl.uniform1f(U(pts, 'uAlpha'), alpha);
    };
    const near = (x: number, z: number) => Math.hypot(x - f.eye[0], z - f.eye[2]) < 140;
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    const g = 9.8;
    for (const j of f.jets) {
      if (!near(j.x, j.z)) continue;
      const n = Math.max(8, Math.min(PN, Math.floor(j.n * Q.jets))), vy = Math.sqrt(2 * g * j.height), T = 2 * vy / g;
      set([j.x, j.y, j.z], vy, j.spread * vy * 0.3, g, T, 0.55, 0.11, 0, 0, 0, [0.85, 0.95, 1], [0.7, 0.9, 1], 0.62);
      // note: uFade 0 keeps the jet continuous; alpha instead tapers via the shader's kill plane at water level
      gl.drawArrays(gl.POINTS, 0, n); stats.calls++;
      set([j.x, j.y, j.z], 1.8 + j.height * 0.3, 1.3 + j.height * 0.25, 9.8, 0.7, 0.9, 0.08, 0, 1, 0, [0.9, 0.97, 1], [0.8, 0.93, 1], 0.5);
      gl.drawArrays(gl.POINTS, 0, Math.max(6, Math.floor(n * 0.4))); stats.calls++;
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    for (const fl of f.flames) {
      if (!near(fl.x, fl.z)) continue;
      set([fl.x, fl.y, fl.z], 1.4 * fl.size, 0.18 * fl.size, -2.2, 0.9, 1.3, 0.55 * fl.size, -1, 1, 0, [1.0, 0.75, 0.25], [0.9, 0.12, 0.02], 0.9);
      gl.drawArrays(gl.POINTS, 0, Math.max(10, Math.floor(70 * Q.jets))); stats.calls++;
    }
    for (const h of f.halos) {
      if (!near(h.x, h.z)) continue;
      const flick = 0.85 + 0.15 * Math.sin(f.time * 7 + h.x * 3 + h.z);
      set([h.x, h.y, h.z], 0, 0, 0, 1, 0, h.size * 5 * flick, -1, 0, 0, h.col.map(v => Math.min(1, v * 0.5)) as V3, h.col.map(v => Math.min(1, v * 0.4)) as V3, 0.35 * f.env.glow + 0.08);
      gl.drawArrays(gl.POINTS, 0, 1); stats.calls++;
    }
    gl.disable(gl.BLEND); gl.depthMask(true);
  }

  function render(f: Frame) {
    stats.calls = 0; stats.tris = 0; stats.parts = 0; stats.culled = 0; if (stats.trace) stats.trace = {};
    const ratio = Math.min(devicePixelRatio, Q.ratio);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.enable(gl.DEPTH_TEST);
    const e = f.env, sunV = e.sun;
    const light = mul(ortho(45, 1, 170), lookAt([f.focus[0] + sunV[0] * 80, f.focus[1] + sunV[1] * 80, f.focus[2] + sunV[2] * 80], f.focus));
    const fov = 1.05, vp = mul(perspective(fov, w / h, 0.2, 700), lookAt(f.eye, f.target));
    const planes = frustumPlanes(vp), lodScale = Q.drawFar;
    const flagsOn = true;
    if (Q.shadow) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, size, size); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, blank);
      drawParts(depth, null, f.parts, light, light, f, { planes: frustumPlanes(light), eye: f.focus, lodScale: 1, forceLo: true, shadowOnly: true, maxDist: 85 });
      drawDyn(depth, f.dyn);
    }
    // planar reflection of the garden water
    if (Q.refl && f.reflect) {
      const L = f.waterY, M = chain(translate(0, L, 0), scale(1, -1, 1), translate(0, -L, 0)), vpM = mul(vp, M);
      gl.bindFramebuffer(gl.FRAMEBUFFER, reflFbo); gl.viewport(0, 0, RS, RS);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, blank);
      drawParts(main, flagsOn ? flagP : null, f.parts, vpM, light, f, { planes: frustumPlanes(vpM), eye: f.eye, lodScale: 0.5, forceLo: true, reflectOnly: true, maxDist: 110 });
      gl.useProgram(main); gl.uniformMatrix4fv(U(main, 'vp'), false, vpM); gl.uniform1f(U(main, 'clipY'), L - 0.05); gl.uniform1f(U(main, 'useShadow'), 0);
      drawDyn(main, f.dyn);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    // sky
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const fwd = norm3([f.target[0] - f.eye[0], f.target[1] - f.eye[1], f.target[2] - f.eye[2]]), right = norm3(cross3(fwd, [0, 1, 0])), up = cross3(right, fwd);
    gl.disable(gl.DEPTH_TEST); gl.useProgram(sky); gl.bindVertexArray(emptyVao);
    for (const [n, v] of [['right', right], ['up', up], ['fwd', fwd], ['top', e.skyTop], ['hor', e.skyHor], ['sun', e.sun], ['sunCol', e.sunCol]] as const) gl.uniform3fv(U(sky, n), v);
    gl.uniform2f(U(sky, 'tanf'), Math.tan(fov / 2) * w / h, Math.tan(fov / 2)); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    // world
    gl.bindTexture(gl.TEXTURE_2D, Q.shadow ? shadowTex : blank);
    drawParts(main, flagP, f.parts, vp, light, f, { planes, eye: f.eye, lodScale });
    gl.useProgram(main); gl.uniform1f(U(main, 'useShadow'), Q.shadow ? 1 : 0); gl.uniform1f(U(main, 'clipY'), -1e4);
    drawDyn(main, f.dyn);
    // labels (member plaques and the official logo, drawn unmodified at their own aspect ratio)
    gl.useProgram(label); gl.bindVertexArray(null);
    gl.uniformMatrix4fv(U(label, 'vp'), false, vp);
    gl.enable(gl.CULL_FACE);
    for (const l of f.labels) {
      if (!sphereVisible(planes, l.x, l.y + l.h / 2, l.z, Math.max(l.w, l.h))) continue;
      gl.bindTexture(gl.TEXTURE_2D, l.tex);
      gl.uniform3f(U(label, 'at'), l.x, l.y, l.z); gl.uniform2f(U(label, 'size'), l.w, l.h); gl.uniform1f(U(label, 'yaw'), l.yaw ?? 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); stats.calls++;
    }
    gl.disable(gl.CULL_FACE);
    // water
    if (f.water.length) {
      gl.useProgram(water);
      gl.uniformMatrix4fv(U(water, 'vp'), false, vp); gl.uniform1f(U(water, 'time'), f.time);
      for (const [n, v] of [['eye', f.eye], ['sun', e.sun], ['sunCol', e.sunCol], ['fogCol', e.fog], ['skyTop', e.skyTop], ['skyHor', e.skyHor]] as const) gl.uniform3fv(U(water, n), v);
      gl.uniform2fv(U(water, 'fogR'), e.fogR); gl.uniform2f(U(water, 'res'), w, h); gl.uniform3fv(U(water, 'rip[0]'), f.ripples);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, reflTex); gl.uniform1i(U(water, 'refl'), 1); gl.activeTexture(gl.TEXTURE0);
      for (const wd of f.water) {
        const m = wd.mesh; if (!sphereVisible(planes, m.c[0], m.c[1], m.c[2], m.r)) continue;
        gl.uniform1f(U(water, 'uRefl'), Q.refl && f.reflect && wd.reflective ? 1 : 0); gl.uniform3fv(U(water, 'tint'), wd.tint);
        gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.count); stats.calls++; stats.tris += m.count / 3;
      }
    }
    // light volumes and particles (additive / alpha), no depth writes
    if (Q.beams && f.beams.length) {
      gl.useProgram(fx); setEnv(fx, f);
      gl.uniformMatrix4fv(U(fx, 'vp'), false, vp); gl.uniformMatrix4fv(U(fx, 'light'), false, light); gl.uniformMatrix4fv(U(fx, 'model'), false, identity);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      for (const b of f.beams) {
        const m = b.mesh; if (!sphereVisible(planes, m.c[0], m.c[1], m.c[2], m.r)) continue;
        const str = b.dusk < 0.5 ? b.strength * e.sunI * (1 - e.night * 0.85) : b.strength * (0.2 + 0.8 * e.night);
        gl.uniform3fv(U(fx, 'uCol'), b.col); gl.uniform1f(U(fx, 'uStr'), str * 0.22);
        gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.count); stats.calls++;
      }
      gl.disable(gl.BLEND); gl.depthMask(true);
    }
    drawPoints(f, vp, h / (2 * Math.tan(fov / 2)));
    gl.bindVertexArray(null);
  }

  const dispose = () => {
    for (const b of bufs) gl.deleteBuffer(b); for (const v of vaos) gl.deleteVertexArray(v); for (const t of texs) gl.deleteTexture(t);
    for (const p of progs) gl.deleteProgram(p); for (const x of fbos) gl.deleteFramebuffer(x); for (const x of rbs) gl.deleteRenderbuffer(x);
    bufs.length = vaos.length = texs.length = progs.length = fbos.length = rbs.length = 0;
  };
  return { mesh, texture, freeTexture, render, dispose, stats: stats as typeof stats, resourceCount: () => ({ buffers: bufs.length, vaos: vaos.length, textures: texs.length }) };
}
const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
