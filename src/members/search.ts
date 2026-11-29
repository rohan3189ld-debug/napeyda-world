import type { Member } from './types.ts';

/** Unifies Arabic/Persian letter forms, digits, ZWNJ, spaces and diacritics. */
export function normalize(s: string): string {
  return s.normalize('NFKC')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه')
    .replace(/[۰-۹]/g, d => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[ً-ٟـ‌‏‎\s@]/g, '')
    .toLowerCase();
}

export function searchMembers(members: Member[], query: string): Member[] {
  const q = normalize(query);
  if (!q) return [];
  const num = /^#?\d+$/.test(q) ? Number(q.replace('#', '')) : null;
  return members.filter(m => m.id === num || normalize(m.name).includes(q) || normalize(m.username).includes(q));
}
