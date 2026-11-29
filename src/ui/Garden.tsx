import { useEffect, useRef } from 'react';
import type { Member } from '../members/types.ts';
import { HALLS, PER_HALL, PER_SECTION, SECTIONS, slotForId } from '../members/layout.ts';
import { fa } from './App.tsx';

export function GardenMap({ members, hall, found, onHall }:
  { members: Member[]; hall: number; found: number | null; onHall: (h: number) => void }) {
  const taken = new Set(members.map(m => m.id));
  const mark = found ? slotForId(found) : null;
  return (
    <svg className="map" viewBox="-34 -74 68 148" role="img" aria-label="نقشه باغ اعضا">
      <path d="M0-72V72M-32 0H32" className="path" />
      {Array.from({ length: HALLS }, (_, h) => {
        const a = slotForId(h * PER_HALL + 1);
        return <rect key={h} x={a.x - 23.6} y={a.z - 2} width={25.6} height={64.8} rx={1.5}
          className={h === hall ? 'hall on' : 'hall'} onClick={() => onHall(h)} />;
      })}
      {Array.from({ length: HALLS * PER_HALL }, (_, i) => {
        const s = slotForId(i + 1);
        return <circle key={i} cx={s.x} cy={s.z} r={taken.has(i + 1) ? 0.8 : 0.35}
          className={taken.has(i + 1) ? 'dot taken' : 'dot'} />;
      })}
      {mark && <circle cx={mark.x} cy={mark.z} r={3} className="mark" />}
    </svg>
  );
}

export function HallView({ members, hall, found, onSelect }:
  { members: Member[]; hall: number; found: number | null; onSelect: (m: Member) => void }) {
  const byId = new Map(members.map(m => [m.id, m]));
  const target = useRef<HTMLButtonElement>(null);
  useEffect(() => { target.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [found, hall]);
  return (
    <div>
      {Array.from({ length: SECTIONS }, (_, s) => {
        const first = hall * PER_HALL + s * PER_SECTION + 1;
        const here = Array.from({ length: PER_SECTION }, (_, i) => byId.get(first + i)).filter(Boolean) as Member[];
        return (
          <section key={s} className="bay">
            <h2>تالار {fa(hall + 1)}، بخش {fa(s + 1)}<small>{fa(here.length)} از {fa(PER_SECTION)}</small></h2>
            {here.length === 0 ? <p className="empty">جایگاه‌های این بخش هنوز خالی است.</p> : (
              <div className="plaques">
                {here.map(m => (
                  <button key={m.id} ref={m.id === found ? target : undefined}
                    className={m.id === found ? 'plaque found' : 'plaque'} onClick={() => onSelect(m)}>
                    <span className="nastaliq">{m.name}</span>
                    <bdi dir="ltr">{m.username}</bdi>
                    <b>{fa(m.id)}</b>
                  </button>
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
