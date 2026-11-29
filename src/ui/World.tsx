import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Member } from '../members/types.ts';
import { startWorld, type Controls, type Mix } from '../world/engine.ts';
import type { Quality } from '../world/renderer.ts';
import type { Poi } from '../world/scene.ts';
import { startAudio, type AudioHandle } from '../world/audio.ts';
import { MemberCard } from './MemberCard.tsx';
import { PoiCard } from './PoiCard.tsx';

const store = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export function World({ members, startAt, onExit }: { members: Member[]; startAt?: number; onExit: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const c = useRef<Controls>({ x: 0, y: 0, run: false, yaw: 0, pitch: 0.25 });
  const drag = useRef(new Map<number, { x: number; y: number; stick: boolean }>());
  const [near, setNear] = useState<Member | null>(null);
  const [card, setCard] = useState<Member | null>(null);
  const [nearPoi, setNearPoi] = useState<Poi | null>(null);
  const [poiCard, setPoiCard] = useState<Poi | null>(null);
  const [quality, setQuality] = useState<Quality>(() => (store('napida.quality', '') as Quality) || (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high'));
  const [error, setError] = useState(false);
  const [dusk, setDusk] = useState(false);
  const [music, setMusic] = useState(() => store('napida.music', '1') === '1');
  const [sound, setSound] = useState(() => store('napida.sound', '1') === '1');
  const nearRef = useRef<Member | null>(null), poiRef = useRef<Poi | null>(null);
  nearRef.current = near; poiRef.current = nearPoi;
  const audio = useRef<AudioHandle | null>(null), mix = useRef<Mix>({ water: 0, garden: 0, wind: 0.5, birds: 0.2 });
  const flags = useRef({ music, sound });
  flags.current = { music, sound };

  useEffect(() => {
    let stop: (() => void) | undefined, gone = false;
    const el = canvas.current!;
    Promise.all(['40px Nastaliq', '700 20px Vazirmatn', '800 20px Vazirmatn', '700 20px Manrope'].map(f => document.fonts.load(f, 'نام Aa').catch(() => []))).finally(() => {
      if (gone) return;
      try {
        const w = startWorld(el, members, c.current, quality, {
          onNear: setNear,
          onPoi: (p, auto) => { setNearPoi(p); if (auto && p) setPoiCard(p); if (!p) setPoiCard(prev => (prev?.auto ? null : prev)); },
          onMix: m => { mix.current = m; audio.current?.setMix(m); },
        }, startAt);
        stop = w.stop;
        if (new URLSearchParams(location.search).has('debug')) (window as unknown as { __napida: unknown }).__napida = { controls: c.current, ...w.debug, audio: () => audio.current };
      } catch (e) { console.error(e); setError(true); }
    });
    return () => { gone = true; stop?.(); };
  }, [members, quality, startAt]);

  // audio starts from the user's click that entered the world (autoplay rules), and is closed on exit
  useEffect(() => {
    const a = startAudio(); audio.current = a;
    if (a) { a.setMix(mix.current); a.setMusic(flags.current.music); a.setMuted(!flags.current.sound); }
    const resume = () => a?.resume();
    addEventListener('pointerdown', resume, { once: true });
    return () => { a?.close(); audio.current = null; removeEventListener('pointerdown', resume); };
  }, []);
  useEffect(() => { audio.current?.setMusic(music); save('napida.music', music ? '1' : '0'); }, [music]);
  useEffect(() => { audio.current?.setMuted(!sound); save('napida.sound', sound ? '1' : '0'); }, [sound]);
  useEffect(() => { c.current.dusk = dusk; }, [dusk]);
  useEffect(() => save('napida.quality', quality), [quality]);

  useEffect(() => {
    const keys = new Set<string>();
    const sync = () => {
      const has = (k: string) => (keys.has(k) ? 1 : 0);
      c.current.x = has('KeyD') - has('KeyA'); c.current.y = has('KeyW') - has('KeyS');
      c.current.run = keys.has('ShiftLeft') || keys.has('ShiftRight');
    };
    const down = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.code === 'KeyE') { keys.clear(); sync(); if (nearRef.current) setCard(nearRef.current); else if (poiRef.current) setPoiCard(poiRef.current); return; }
      if (e.code === 'Escape') { if (poiCard) { setPoiCard(null); return; } onExit(); return; }
      keys.add(e.code); sync();
    };
    const up = (e: KeyboardEvent) => { keys.delete(e.code); sync(); };
    const blur = () => { keys.clear(); sync(); };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); };
  }, [onExit, poiCard]);

  // left third of the screen on touch = joystick; anywhere else = camera
  const start = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current.set(e.pointerId, { x: e.clientX, y: e.clientY, stick: e.pointerType === 'touch' && e.clientX < innerWidth / 3 });
  };
  const moveP = (e: PointerEvent) => {
    const d = drag.current.get(e.pointerId);
    if (!d) return;
    if (d.stick) {
      c.current.x = Math.max(-1, Math.min(1, (e.clientX - d.x) / 45));
      c.current.y = Math.max(-1, Math.min(1, (d.y - e.clientY) / 45));
    } else {
      c.current.yaw -= (e.clientX - d.x) * 0.006;
      c.current.pitch = Math.max(0.02, Math.min(1.2, c.current.pitch + (e.clientY - d.y) * 0.004));
      d.x = e.clientX; d.y = e.clientY;
    }
  };
  const end = (e: PointerEvent) => {
    if (drag.current.get(e.pointerId)?.stick) c.current.x = c.current.y = 0;
    drag.current.delete(e.pointerId);
  };
  const go = (x: number, z: number, yaw = 0) => { c.current.travel = [x, z, yaw]; };

  return (
    <div className="world">
      <canvas ref={canvas} onPointerDown={start} onPointerMove={moveP} onPointerUp={end} onPointerCancel={end} />
      <div className="top">
        <button onClick={onExit}>فهرست و نقشه</button>
        <button onClick={() => go(0, -68)}>کاخ</button>
        <button onClick={() => go(56, 0, -Math.PI / 2)}>باغ</button>
        <button onClick={() => go(-66, 0, Math.PI / 2)}>سازه برند</button>
      </div>
      <div className="top second">
        <button aria-pressed={dusk} onClick={() => setDusk(d => !d)}>{dusk ? 'روز' : 'غروب'}</button>
        <button aria-pressed={sound} onClick={() => setSound(s => !s)} aria-label="صدای محیط">{sound ? 'صدا روشن' : 'صدا خاموش'}</button>
        <button aria-pressed={music} onClick={() => setMusic(m => !m)} aria-label="موسیقی">{music ? 'موسیقی روشن' : 'موسیقی خاموش'}</button>
        <select value={quality} onChange={e => setQuality(e.target.value as Quality)} aria-label="کیفیت گرافیک">
          <option value="low">کیفیت کم</option><option value="medium">کیفیت متوسط</option><option value="high">کیفیت زیاد</option>
        </select>
      </div>
      {error && <p className="notice">این دستگاه یا مرورگر نمایش سه‌بعدی (WebGL2) را اجرا نکرد.</p>}
      <p className="help">WASD حرکت، Shift دویدن، کشیدن ماوس دوربین، E تعامل<br />لمسی: سمت چپ حرکت، باقی صفحه دوربین</p>
      <div className="actions">
        <button aria-label="دویدن" onPointerDown={() => (c.current.run = true)} onPointerUp={() => (c.current.run = false)}
          onPointerLeave={() => (c.current.run = false)} onPointerCancel={() => (c.current.run = false)}>دویدن</button>
        {near && <button onClick={() => setCard(near)}>دیدن لوح (E)</button>}
        {!near && nearPoi && !poiCard && <button onClick={() => setPoiCard(nearPoi)}>{nearPoi.title} (E)</button>}
      </div>
      {poiCard && <PoiCard poi={poiCard} onClose={() => setPoiCard(null)} />}
      {card && <MemberCard member={card} onClose={() => setCard(null)} closeLabel="بستن" />}
    </div>
  );
}
