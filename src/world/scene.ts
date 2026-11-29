// Data produced by the procedural world builders and consumed by the engine/renderer.
import { Builder } from './geometry.ts';
import type { Box } from './collision.ts';
import type { V3 } from './math.ts';

/** One shape drawn many times: 5 floats per instance (x, y, z, yaw, scale). */
export interface Prop { key: string; hi: Float32Array; lo?: Float32Array; inst: number[]; cell?: number; kind?: 'flag'; far?: number; shadow?: boolean; reflect?: boolean }
export interface StaticPart { key: string; data: Float32Array; shadow?: boolean; reflect?: boolean; far?: number }
export interface WaterBody { x0: number; z0: number; x1: number; z1: number; y: number; data: Float32Array; tint: V3; reflective: boolean }
export interface Jet { x: number; y: number; z: number; height: number; spread: number; n: number }
export interface Flame { x: number; y: number; z: number; scale: number }
export interface Beam { key: string; data: Float32Array; strength: number; dusk: number }
export interface Light { x: number; y: number; z: number; size: number; col: V3 }
export interface Poi { id: string; x: number; z: number; r: number; title: string; en?: string; text: string; kind: 'garden' | 'palace' | 'brand'; auto?: boolean }

export class Scene {
  solids: Box[] = [];
  parts: StaticPart[] = [];
  props: Prop[] = [];
  water: WaterBody[] = [];
  jets: Jet[] = [];
  flames: Flame[] = [];
  beams: Beam[] = [];
  lights: Light[] = [];
  pois: Poi[] = [];
  private propMap = new Map<string, Prop>();
  private builders = new Map<string, Builder>();
  /** Named static mesh (one culling unit). Everything drawn into it is culled together. */
  part(key: string, opts: { shadow?: boolean; reflect?: boolean; far?: number } = {}): Builder {
    let b = this.builders.get(key);
    if (!b) { b = new Builder(); this.builders.set(key, b); (b as Builder & { _opts?: object })._opts = opts; }
    return b;
  }
  /** Register a prop type once, then add placements. */
  prop(key: string, make: () => Float32Array, makeLo?: () => Float32Array, opts: { kind?: 'flag'; far?: number; shadow?: boolean; reflect?: boolean } = {}): Prop {
    let p = this.propMap.get(key);
    if (!p) { p = { key, hi: make(), lo: makeLo?.(), inst: [], ...opts }; this.propMap.set(key, p); this.props.push(p); }
    return p;
  }
  place(key: string, x: number, y: number, z: number, yaw = 0, s = 1) { this.propMap.get(key)!.inst.push(x, y, z, yaw, s); }
  /** Finish: turn builders into parts. */
  seal() {
    for (const [key, b] of this.builders) {
      const o = (b as Builder & { _opts?: { shadow?: boolean; reflect?: boolean; far?: number } })._opts ?? {};
      if (b.data.length) this.parts.push({ key, data: b.array(), shadow: o.shadow ?? true, reflect: o.reflect ?? true, far: o.far });
    }
    this.builders.clear();
    return this;
  }
  /** All static triangles in one array (used by tests and diagnostics). */
  get mesh(): Float32Array {
    const n = this.parts.reduce((a, p) => a + p.data.length, 0), o = new Float32Array(n);
    let i = 0; for (const p of this.parts) { o.set(p.data, i); i += p.data.length; }
    return o;
  }
}
