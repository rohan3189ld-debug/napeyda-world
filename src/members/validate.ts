import type { LoadResult, Member } from './types.ts';
import { CAPACITY } from './layout.ts';

const USERNAME = /^[A-Za-z0-9._]{1,30}$/;

/** Invalid rows are skipped and reported; they never move anyone else's place. */
export function parseMembers(input: unknown): LoadResult {
  if (!Array.isArray(input)) return { members: [], errors: ['فایل اعضا باید یک آرایه JSON باشد.'] };
  const errors: string[] = [];
  const idCount = new Map<unknown, number>();
  for (const r of input) idCount.set(r?.id, (idCount.get(r?.id) ?? 0) + 1);
  const seenUser = new Set<string>();
  const members: Member[] = [];
  input.forEach((r, i) => {
    const at = `ردیف ${i + 1}`;
    const id = r?.id;
    if (!Number.isInteger(id) || id < 1 || id > CAPACITY) return errors.push(`${at}: شناسه باید عدد صحیح ۱ تا ${CAPACITY} باشد.`);
    if (idCount.get(id)! > 1) return errors.push(`${at}: شناسه ${id} تکراری است؛ هیچ‌کدام نمایش داده نمی‌شود.`);
    const name = typeof r.name === 'string' ? r.name.trim() : '';
    if (!name) return errors.push(`${at}: نام خالی است.`);
    const user = typeof r.username === 'string' ? r.username.trim().replace(/^@/, '') : '';
    if (!USERNAME.test(user)) return errors.push(`${at}: آیدی اینستاگرام معتبر نیست.`);
    if (seenUser.has(user.toLowerCase())) return errors.push(`${at}: آیدی @${user} تکراری است.`);
    seenUser.add(user.toLowerCase());
    members.push({ id, name, username: `@${user}` });
  });
  members.sort((a, b) => a.id - b.id);
  return { members, errors };
}
