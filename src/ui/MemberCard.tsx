import { useEffect, useRef, useState } from 'react';
import type { Member } from '../members/types.ts';
import { slotForId } from '../members/layout.ts';
import { fa } from './App.tsx';

export function MemberCard({ member, onClose, closeLabel = 'بستن و دیدن روی نقشه' }: { member: Member; onClose: () => void; closeLabel?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState('');
  const s = slotForId(member.id);
  useEffect(() => { ref.current?.showModal(); setStatus(''); }, [member.id]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(String(member.id)); setStatus('شماره عضویت کپی شد.'); }
    catch { setStatus('کپی خودکار ممکن نشد؛ شماره را دستی انتخاب کنید.'); }
  };

  return (
    <dialog ref={ref} onClose={onClose}>
      <h2 className="nastaliq">{member.name}</h2>
      <a dir="ltr" href={`https://www.instagram.com/${member.username.slice(1)}/`} target="_blank" rel="noopener noreferrer">{member.username}</a>
      <p>شماره عضویت</p>
      <b className="number">{fa(member.id)}</b>
      <p>تالار {fa(s.hall + 1)}، بخش {fa(s.section + 1)}، ردیف {fa(s.row + 1)}، جایگاه {fa(s.col + 1)}</p>
      <button onClick={copy}>کپی شماره عضویت</button>
      <button onClick={() => ref.current?.close()}>{closeLabel}</button>
      <p role="status">{status}</p>
    </dialog>
  );
}
