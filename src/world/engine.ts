import type { Member } from '../members/types.ts';
import { CAPACITY, slotForId } from '../members/layout.ts';
import { move, type Box } from './collision.ts';
import { chain, place, rotX, rotZ, translate, type Mat4, type V3 } from './math.ts';
import { buildScenery, emptySlot, stele } from './models.ts';
import { LEN, traveller } from './character.ts';
import { FLOOR, heightAt, GARDEN } from './layout.ts';
import { LOGO_SITES } from './palace.ts';
import { MONUMENT_LOGOS } from './monument.ts';
import { createRenderer, type BeamDraw, type Env, type Label, type Mesh, type Part, type Quality, type WaterDraw } from './renderer.ts';
import type { Poi, Prop } from './scene.ts';

export interface Controls { x: number; y: number; run: boolean; yaw: number; pitch: number; travel?: [number, number, number?]; dusk?: boolean; cam?: [V3, V3] }
export interface Mix { water: number; garden: number; wind: number; birds: number }
export interface Callbacks { onNear: (m: Member | null) => void; onPoi: (p: Poi | null, auto: boolean) => void; onMix?: (m: Mix) => void }

const norm = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
const DAY: Env = { sun: norm([0.35, 0.85, 0.4]), sunCol: [1, 0.92, 0.74], hemiT: [0.62, 0.56, 0.47], hemiB: [0.38, 0.40, 0.47], fog: [0.70, 0.81, 0.90], fogR: [90, 300],
  skyTop: [0.38, 0.60, 0.88], skyHor: [0.70, 0.81, 0.90], glow: 0.3, night: 0, sunI: 1 };
const DUSK: Env = { sun: norm([-0.7, 0.3, 0.45]), sunCol: [1, 0.58, 0.30], hemiT: [0.50, 0.37, 0.38], hemiB: [0.22, 0.20, 0.32], fog: [0.62, 0.42, 0.45], fogR: [70, 280],
  skyTop: [0.13, 0.17, 0.38], skyHor: [0.95, 0.55, 0.38], glow: 1.35, night: 1, sunI: 0.7 };
const mixV = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function mixEnv(t: number): Env {
  return { sun: norm(mixV(DAY.sun, DUSK.sun, t)), sunCol: mixV(DAY.sunCol, DUSK.sunCol, t), hemiT: mixV(DAY.hemiT, DUSK.hemiT, t), hemiB: mixV(DAY.hemiB, DUSK.hemiB, t),
    fog: mixV(DAY.fog, DUSK.fog, t), fogR: [DAY.fogR[0] + (DUSK.fogR[0] - DAY.fogR[0]) * t, DAY.fogR[1] + (DUSK.fogR[1] - DAY.fogR[1]) * t], skyTop: mixV(DAY.skyTop, DUSK.skyTop, t),
    skyHor: mixV(DAY.skyHor, DUSK.skyHor, t), glow: DAY.glow + (DUSK.glow - DAY.glow) * t, night: t, sunI: 1 + (DUSK.sunI - 1) * t };
}

function plaque(m: Member) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.textAlign = 'center'; g.fillStyle = '#2b2118'; g.direction = 'rtl';
  g.font = '64px Nastaliq, serif'; g.fillText(m.name, 128, 92, 250);                       // artistic name line only
  g.font = '800 60px Vazirmatn, Vazir, sans-serif'; g.fillText(m.id.toLocaleString('fa-IR', { useGrouping: false }), 128, 178);
  g.direction = 'ltr'; g.font = '700 28px Manrope, Vazirmatn, Vazir, sans-serif'; g.fillText(m.username, 128, 222, 236);
  return c;
}

/** Group instance lists into spatial cells so each cell can be culled and LOD-switched on its own. */
function cells(inst: number[], size: number) {
  const map = new Map<string, number[]>();
  for (let i = 0; i < inst.length; i += 5) {
    const k = `${Math.floor(inst[i] / size)},${Math.floor(inst[i + 2] / size)}`;
    (map.get(k) ?? map.set(k, []).get(k)!).push(inst[i], inst[i + 1], inst[i + 2], inst[i + 3], inst[i + 4]);
  }
  return [...map.values()];
}
const BEAM_COL: Record<string, V3> = { up: [0.35, 1, 0.95], spot: [1, 0.85, 0.5], logoSpot: [1, 0.85, 0.5], sky: [1, 0.93, 0.75] };

export function startWorld(canvas: HTMLCanvasElement, members: Member[], controls: Controls, quality: Quality, cb: Callbacks, startAt?: number) {
  const r = createRenderer(canvas, quality);
  const scene = buildScenery();
  const byId = new Map(members.map(m => [m.id, m]));
  const solids: Box[] = [...scene.solids];
  const parts: Part[] = [];
  for (const s of scene.parts) parts.push({ mesh: r.mesh(s.data), loDist: 1e9, far: s.far ?? 360, shadow: s.shadow !== false, reflect: s.reflect !== false });
  const addProp = (p: Prop, cell: number) => {
    for (const inst of cells(p.inst, cell)) parts.push({ mesh: r.mesh(p.hi, inst), lo: p.lo && r.mesh(p.lo, inst), loDist: p.key.startsWith('plane') ? 60 : p.key.includes('ol') ? 30 : 45, far: p.far ?? 300,
      shadow: p.shadow !== false, reflect: p.reflect !== false, kind: p.kind });
  };
  for (const p of scene.props) if (p.inst.length) addProp(p, p.key.includes('ol') ? 10 : p.key.startsWith('fig') || p.key === 'bush' || p.key.startsWith('bed') ? 24 : 36);

  const takenByHall: number[][] = [[], [], [], []], freeByHall: number[][] = [[], [], [], []];
  for (let id = 1; id <= CAPACITY; id++) {
    const s = slotForId(id), t = byId.has(id);
    (t ? takenByHall : freeByHall)[s.hall].push(s.x, 0, s.z, 0, 1);
    if (t) solids.push({ x: s.x, z: s.z, hw: 0.7, hd: 0.25 });
  }
  const stl = stele(), slot = emptySlot();
  for (const h of [0, 1, 2, 3]) {
    if (takenByHall[h].length) parts.push({ mesh: r.mesh(stl, takenByHall[h]), loDist: 1e9, far: 200, shadow: true, reflect: false });
    if (freeByHall[h].length) parts.push({ mesh: r.mesh(slot, freeByHall[h]), loDist: 1e9, far: 120, shadow: false, reflect: false });
  }
  const water: WaterDraw[] = scene.water.map(w => ({ mesh: r.mesh(w.data), reflective: w.reflective, tint: w.tint }));
  const beams: BeamDraw[] = scene.beams.map(b => ({ mesh: r.mesh(b.data), strength: b.strength, dusk: b.dusk, col: BEAM_COL[b.key] ?? [1, 1, 1] }));
  const model = traveller();
  const M: Record<keyof typeof model, Mesh> = { torso: r.mesh(model.torso), head: r.mesh(model.head), thigh: r.mesh(model.thigh), shin: r.mesh(model.shin), upper: r.mesh(model.upper), fore: r.mesh(model.fore) };

  const logos: Label[] = [];
  const image = new Image(); // the official file, drawn unmodified at its own aspect ratio
  image.onload = () => {
    if (stopped) return;
    const tex = r.texture(image), ar = image.naturalHeight / image.naturalWidth;
    for (const s of LOGO_SITES) logos.push({ tex, x: s.x, y: s.y, z: s.z, w: s.w, h: s.w * ar });
    for (const s of MONUMENT_LOGOS) logos.push({ tex, x: s.x, y: s.y - s.w * ar / 2, z: s.z, w: s.w, h: s.w * ar, yaw: s.yaw });
  };
  image.src = './brand/napida-logo.png';
  let stopped = false;

  let px = 0, pz = 110, py = 0, facing = Math.PI, phase = 0, speed = 0, near: number | null = null, roll = 0;
  let activePoi: string | null = null, autoSeen = new Set<string>(), envT = controls.dusk ? 1 : 0, time = 0, mixAt = 0;
  const goTo = (id: number) => { const s = slotForId(id); px = s.x + 0.8; pz = s.z + 1.9; facing = Math.PI; controls.yaw = 0; controls.pitch = 0.55; };
  if (startAt) goTo(startAt);

  const labels = new Map<number, Label>();
  const halos = scene.lights.map(l => ({ x: l.x, y: l.y, z: l.z, size: l.size, col: l.col }));
  const flames = scene.flames.map(f => ({ x: f.x, y: f.y, z: f.z, size: f.scale, col: [1, 0.7, 0.2] as V3 }));
  const ripple = new Float32Array(36);
  let frame = 0, last = performance.now(), placed = false;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
    const len = Math.max(1, Math.hypot(controls.x, controls.y));
    const spd = (controls.run ? 11 : 4.5) * dt / len;
    const sin = Math.sin(controls.yaw), cos = Math.cos(controls.yaw);
    const dx = (controls.x * cos - controls.y * sin) * spd, dz = (-controls.x * sin - controls.y * cos) * spd;
    if (controls.travel) { const [tx, tz, ty] = controls.travel; px = tx; pz = tz; controls.travel = undefined; controls.yaw = ty ?? 0; facing = controls.yaw + Math.PI; placed = false; }
    const ox = px, oz = pz;
    [px, pz] = move(px, pz, dx, dz, solids);
    const travelled = Math.hypot(px - ox, pz - oz);
    if (dx || dz) { const want = Math.atan2(dx, dz); let d = want - facing; d = Math.atan2(Math.sin(d), Math.cos(d)); facing += d * Math.min(1, dt * 12); roll += (-d * 0.12 - roll) * Math.min(1, dt * 8); } else roll *= 0.9;
    const v = travelled / Math.max(dt, 1e-3); speed += (v - speed) * Math.min(1, dt * 10);
    const run = Math.max(0, Math.min(1, (speed - 5) / 4)), mv = Math.min(1, speed / 3);
    phase += travelled * (3.1 - run * 0.5);

    const ground = heightAt(px, pz);
    if (!placed) { py = ground; placed = true; } else py += (ground - py) * Math.min(1, dt * 14);
    // pose: hips swing, knees bend as the leg comes forward, arms counter-swing with bent elbows
    const m = (0.55 + run * 0.45) * mv, bobH = Math.abs(Math.sin(phase)) * (0.035 + run * 0.045) * mv;
    const hip = (k: number) => Math.sin(phase + k) * m, knee = (k: number) => Math.max(0, -Math.cos(phase + k)) * (0.55 + run * 0.7) * mv + run * 0.15 * mv;
    const idle = Math.sin(time * 1.6) * 0.02 * (1 - mv);
    const root = chain(place(px, py + bobH, pz, facing)),
      bodyM = chain(root, translate(0, 0.9, 0), rotX(0.04 + run * 0.16 * mv), rotZ(roll), translate(0, -0.9, 0));
    const legs = ([-1, 1] as const).flatMap((s, i) => {
      const k = i * Math.PI, t = chain(root, translate(s * 0.11, 0.9, 0), rotX(hip(k)));
      return [[M.thigh, t], [M.shin, chain(t, translate(0, -LEN.thigh, 0), rotX(knee(k)))]] as [Mesh, Mat4][];
    });
    const arms = ([-1, 1] as const).flatMap((s, i) => {
      const k = i * Math.PI, sh = -hip(k) * 0.9 + idle, t = chain(bodyM, translate(s * 0.31, 1.45, 0), rotX(sh), rotZ(s * 0.07));
      return [[M.upper, t], [M.fore, chain(t, translate(0, -LEN.upper, 0), rotX(-(0.18 + run * 0.95 * mv + Math.max(0, -sh) * 0.5)))]] as [Mesh, Mat4][];
    });
    const dyn: [Mesh, Mat4][] = [[M.torso, bodyM], [M.head, chain(bodyM, translate(0, 1.54, 0), rotX(-0.03 - idle))], ...legs, ...arms];

    // plaques near the player (textures are freed again once the traveller walks away)
    let best: number | null = null, bd = 2.2;
    const visible: Label[] = [...logos];
    for (const mem of members) {
      const s = slotForId(mem.id), d = Math.hypot(s.x - px, s.z - pz);
      if (d < bd) { bd = d; best = mem.id; }
      if (d < 22) {
        let l = labels.get(mem.id);
        if (!l) { l = { tex: r.texture(plaque(mem), 256), x: s.x, y: 0.38, z: s.z + 0.125, w: 1.18, h: 1.18 }; labels.set(mem.id, l); }
        visible.push(l);
      } else if (d > 40 && labels.has(mem.id)) { r.freeTexture(labels.get(mem.id)!.tex); labels.delete(mem.id); }
    }
    if (best !== near) { near = best; cb.onNear(best ? byId.get(best)! : null); }

    // points of interest: the brand monument opens its card on approach; garden objects offer a card on E
    let nearestPoi: Poi | null = null, nd = 1e9;
    for (const p of scene.pois) { const d = Math.hypot(p.x - px, p.z - pz); if (d < p.r && d < nd) { nd = d; nearestPoi = p; } }
    const id = nearestPoi?.id ?? null;
    if (id !== activePoi) {
      activePoi = id;
      if (nearestPoi?.auto) { if (!autoSeen.has(nearestPoi.id)) { autoSeen.add(nearestPoi.id); cb.onPoi(nearestPoi, true); } else cb.onPoi(nearestPoi, false); }
      else cb.onPoi(nearestPoi, false);
    }
    for (const p of scene.pois) if (p.auto && autoSeen.has(p.id) && Math.hypot(p.x - px, p.z - pz) > p.r + 10) autoSeen.delete(p.id);

    // day / dusk blend
    envT += ((controls.dusk ? 1 : 0) - envT) * Math.min(1, dt * 1.6);
    const env = mixEnv(envT);

    // camera
    const dist = 6;
    const eye: V3 = [px + sin * Math.cos(controls.pitch) * dist, py + 1.6 + Math.sin(controls.pitch) * dist, pz + cos * Math.cos(controls.pitch) * dist];
    const head0 = py + 1.6;
    for (let t = 0.1; t <= 1; t += 0.04) {   // pull the camera in when a solid is between it and the player
      const x = px + (eye[0] - px) * t, z = pz + (eye[2] - pz) * t, y = head0 + (eye[1] - head0) * t;
      if (y < 60 && solids.some(b => !b.low && Math.max(b.hw, b.hd) > 1 && Math.abs(x - b.x) < b.hw && Math.abs(z - b.z) < b.hd)) {
        const k = Math.max(0.15, t - 0.08);
        eye[0] = px + (eye[0] - px) * k; eye[1] = head0 + (eye[1] - head0) * k; eye[2] = pz + (eye[2] - pz) * k;
        break;
      }
    }
    eye[1] = Math.max(eye[1], heightAt(eye[0], eye[2]) + 0.4);

    // water ripples around the nearest jets; reflection only when the garden is close and the eye is above the water
    const nearJets = scene.jets.map(j => ({ j, d: Math.hypot(j.x - eye[0], j.z - eye[2]) })).sort((a, b) => a.d - b.d).slice(0, 12);
    ripple.fill(0); nearJets.forEach((n, i) => ripple.set([n.j.x, n.j.z, Math.min(1, n.j.height / 2.5)], i * 3));
    const gd = Math.hypot(px - GARDEN.x, pz - GARDEN.z), inGarden = gd < 78 && eye[1] > GARDEN.waterY;
    const camOv = controls.cam;   // debug / photo mode: free camera
    r.render({ eye: camOv ? camOv[0] : eye, target: camOv ? camOv[1] : [px, py + 1.7, pz], focus: [px, py, pz], time, env, parts, dyn, labels: visible, water, waterY: GARDEN.waterY + 0.0, reflect: inGarden, ripples: ripple,
      jets: scene.jets, flames, halos, beams });

    if (cb.onMix && now - mixAt > 250) {
      mixAt = now;
      const dj = nearJets[0]?.d ?? 99, inHall = Math.abs(px) < 21 && pz < -92 && pz > -130 && py > FLOOR - 0.5;
      const g = Math.max(0, Math.min(1, 1 - (gd - 30) / 55));
      cb.onMix({ water: Math.max(0, Math.min(1, 1 - (Math.min(dj, Math.hypot(px, pz + 106) + 12) - 3) / 38)) * (inHall ? 0.25 : 1), garden: g, wind: inHall ? 0.15 : 0.55 - g * 0.15, birds: inHall ? 0.05 : 0.25 + g * 0.75 });
    }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  const stop = () => {
    stopped = true; cancelAnimationFrame(frame);
    for (const l of labels.values()) r.freeTexture(l.tex);
    r.dispose();
  };
  return {
    stop,
    debug: { trace: () => { r.stats.trace = {}; return new Promise(res => requestAnimationFrame(() => requestAnimationFrame(() => { const t = r.stats.trace; r.stats.trace = null; res(t); }))); }, pos: () => ({ x: px, y: py, z: pz, facing }), stats: () => ({ ...r.stats, ...r.resourceCount(), parts: parts.length }), pois: scene.pois, solids,
      triangles: () => parts.reduce((a, p) => a + p.mesh.count / 3 * p.mesh.instances, 0) },
  };
}
