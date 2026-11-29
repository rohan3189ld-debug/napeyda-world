import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LoadResult, Member } from '../members/types.ts';
import { parseMembers } from '../members/validate.ts';
import { searchMembers } from '../members/search.ts';
import { CAPACITY, HALLS, PER_HALL, slotForId } from '../members/layout.ts';
import { GardenMap, HallView } from './Garden.tsx';
import { World } from './World.tsx';
import { MemberCard } from './MemberCard.tsx';

export const fa = (n: number) => n.toLocaleString('fa-IR', { useGrouping: false });

export function App() {
  const [data, setData] = useState<LoadResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [hall, setHall] = useState(0);
  const [selected, setSelected] = useState<Member | null>(null);
  const [found, setFound] = useState<number | null>(null);

  const [world, setWorld] = useState<{ at?: number } | null>(null);
  const exit = useCallback(() => setWorld(null), []);

  const load = () => {
    setFailed(false);
    fetch('./data/members.json', { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(j => setData(parseMembers(j)))
      .catch(() => setFailed(true));
  };
  useEffect(load, []);
  useEffect(() => { data?.errors.forEach(e => console.warn('[members.json]', e)); }, [data]);

  const members = data?.members ?? [];
  const results = useMemo(() => searchMembers(members, query), [members, query]);

  const locate = (m: Member) => {
    setHall(slotForId(m.id).hall);
    setFound(m.id);
    setSelected(m);
  };

  if (world && data) return <World members={data.members} startAt={world.at} onExit={exit} />;

  return (
    <main>
      <header>
        <img src="./brand/napida-logo.png" alt="ناپیدا" />
        <div>
          <h1>باغ یادبود اعضا</h1>
          <p>ناپیدا | هوش مصنوعی و تکنولوژی</p>
        </div>
      </header>

      {failed && <div className="notice">فهرست اعضا بارگذاری نشد. <button onClick={load}>تلاش دوباره</button></div>}
      {!failed && !data && <div className="notice">در حال بارگذاری…</div>}
      {data && (
        <>
          <p className="count">{fa(members.length)} عضو از {fa(CAPACITY)} جایگاه</p>
          {data.errors.length > 0 && <div className="notice">{fa(data.errors.length)} ردیف فایل اعضا خطا دارد (جزئیات در کنسول مرورگر).</div>}

          <button className="enter" onClick={() => setWorld({})}>ورود به جهان سه‌بعدی</button>
          {found && <button className="enter" onClick={() => setWorld({ at: found })}>رفتن به لوح عضو {fa(found)}</button>}

          <section className="search">
            <input type="search" value={query} onChange={e => setQuery(e.target.value)}
              placeholder="نام، آیدی اینستاگرام یا شماره عضویت" aria-label="جست‌وجوی اعضا" />
            {query.trim() && (
              <ul>
                {results.length === 0 && <li className="empty">عضوی پیدا نشد.</li>}
                {results.slice(0, 20).map(m => (
                  <li key={m.id}><button onClick={() => { locate(m); setQuery(''); }}>
                    <span>{m.name}</span><bdi dir="ltr">{m.username}</bdi><b>{fa(m.id)}</b>
                  </button></li>
                ))}
                {results.length > 20 && <li className="empty">{fa(results.length - 20)} نتیجه دیگر؛ دقیق‌تر جست‌وجو کنید.</li>}
              </ul>
            )}
          </section>

          <GardenMap members={members} hall={hall} found={found} onHall={setHall} />
          <nav>
            {Array.from({ length: HALLS }, (_, h) => (
              <button key={h} aria-pressed={h === hall} onClick={() => setHall(h)}>
                تالار {fa(h + 1)}<small>{fa(h * PER_HALL + 1)} تا {fa((h + 1) * PER_HALL)}</small>
              </button>
            ))}
          </nav>
          <HallView members={members} hall={hall} found={found} onSelect={locate} />
        </>
      )}
      {selected && <MemberCard member={selected} onClose={() => setSelected(null)} />}
    </main>
  );
}
