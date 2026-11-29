export type Mat4 = Float32Array;
export type V3 = [number, number, number];

export function mul(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
export function perspective(fovy: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovy / 2), o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1; o[14] = 2 * far * near / (near - far);
  return o;
}
export function ortho(h: number, near: number, far: number): Mat4 {
  const o = new Float32Array(16);
  o[0] = 1 / h; o[5] = 1 / h; o[10] = -2 / (far - near); o[14] = -(far + near) / (far - near); o[15] = 1;
  return o;
}
const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function lookAt(eye: V3, at: V3): Mat4 {
  const z = norm([eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}
/** translate * rotateY * rotateX */
export function place(x: number, y: number, z: number, ry = 0, rx = 0): Mat4 {
  const c = Math.cos(ry), s = Math.sin(ry), a = Math.cos(rx), b = Math.sin(rx);
  return new Float32Array([c, 0, -s, 0, s * b, a, c * b, 0, s * a, -b, c * a, 0, x, y, z, 1]);
}

export const ident = (): Mat4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
export const translate = (x: number, y: number, z: number): Mat4 => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
export const scale = (x: number, y = x, z = x): Mat4 => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
export const rotX = (a: number): Mat4 => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
export const rotY = (a: number): Mat4 => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
export const rotZ = (a: number): Mat4 => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
/** Chain matrices left to right: chain(a, b, c) = a * b * c. */
export const chain = (...m: Mat4[]): Mat4 => m.reduce((a, b) => mul(a, b));

/** Six normalised clip planes of a view-projection matrix (Gribb/Hartmann). */
export function frustumPlanes(m: Mat4): Float32Array {
  const o = new Float32Array(24), row = (i: number) => [m[i], m[4 + i], m[8 + i], m[12 + i]];
  const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
  const sets = [[1, r0], [-1, r0], [1, r1], [-1, r1], [1, r2], [-1, r2]] as const;
  sets.forEach(([sg, r], i) => {
    const p = [r3[0] + sg * r[0], r3[1] + sg * r[1], r3[2] + sg * r[2], r3[3] + sg * r[3]];
    const l = Math.hypot(p[0], p[1], p[2]) || 1;
    o.set([p[0] / l, p[1] / l, p[2] / l, p[3] / l], i * 4);
  });
  return o;
}
export function sphereVisible(planes: Float32Array, x: number, y: number, z: number, r: number): boolean {
  for (let i = 0; i < 24; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return false;
  return true;
}
