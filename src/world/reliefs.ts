// Places procession reliefs on any wall: a framed register of instanced stone figures walking along it.
import type { Scene } from './scene.ts';
import type { Builder } from './geometry.ts';
import { Builder as B, rng } from './geometry.ts';
import { chain, rotY, translate } from './math.ts';
import { figure, FIGURE_KINDS, FIGURE_WIDTH, reliefFrame, reliefMatrix, type FigureKind } from './figures.ts';

const key = (k: FigureKind, dir: number) => `fig_${k}_${dir > 0 ? 'r' : 'l'}`;
export function registerFigures(scene: Scene) {
  for (const k of FIGURE_KINDS) for (const dir of [1, -1] as const)
    scene.prop(key(k, dir), () => new B().stamp(figure(k), reliefMatrix(dir)).array(), undefined, { far: 90, shadow: false });
}

export interface Wall {
  origin: [number, number];        // world point on the wall where t = 0
  tangent: [number, number];       // unit vector along the wall (direction of increasing t)
  normal: [number, number];        // unit vector out of the wall face
  t0: number; t1: number;          // extent along the wall
  y: number;                       // floor of the register
  walk: (centre: number) => 1 | -1; // which way along the tangent a figure at `centre` walks
}
const SEQ: FigureKind[] = ['courtier', 'guard', 'bearer', 'courtier', 'shepherd', 'bearer', 'guard', 'courtier', 'bearer', 'shepherd'];

export function procession(scene: Scene, b: Builder, w: Wall, seed = 1, s = 1) {
  const yaw = Math.atan2(w.normal[0], w.normal[1]), fwd: [number, number] = [Math.cos(yaw), -Math.sin(yaw)], r = rng(seed);
  const at = (t: number) => [w.origin[0] + w.tangent[0] * t + w.normal[0] * 0.14, w.origin[1] + w.tangent[1] * t + w.normal[1] * 0.14] as const;
  const mid = (w.t0 + w.t1) / 2, [cx, cz] = at(mid);
  b.with(chain(translate(cx, w.y, cz), rotY(yaw)), () => reliefFrame(b, -(w.t1 - w.t0) / 2, (w.t1 - w.t0) / 2, -0.05, 0.0, 2.1 * s + 0.2));
  let t = w.t0 + 0.7, i = Math.floor(r() * SEQ.length);
  for (;;) {
    const kind = SEQ[i++ % SEQ.length], need = FIGURE_WIDTH[kind] * s;
    if (t + need > w.t1 - 0.2) break;
    const centre = t + need / 2, walk = w.walk(centre), [x, z] = at(centre);
    const dir = (fwd[0] * w.tangent[0] + fwd[1] * w.tangent[1]) * walk > 0 ? 1 : -1;
    // a figure's origin sits at its feet; shepherds are longer so their origin is shifted back along the walk
    const shift = kind === 'shepherd' ? -0.45 * walk * s : 0;
    scene.place(key(kind, dir), x + w.tangent[0] * shift, w.y + 0.05, z + w.tangent[1] * shift, yaw, s);
    t += need;
  }
}
