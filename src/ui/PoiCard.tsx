import type { Poi } from '../world/scene.ts';

/** Non-modal info card (a bottom sheet) so the traveller can keep walking while it is open. */
export function PoiCard({ poi, onClose }: { poi: Poi; onClose: () => void }) {
  const brand = poi.kind === 'brand';
  return (
    <aside className={brand ? 'poi brand' : 'poi'} role="dialog" aria-label={poi.title}>
      <button className="x" onClick={onClose} aria-label="بستن">×</button>
      {brand && <img src="./brand/napida-logo.png" alt="لوگوی ناپیدا" className="poi-logo" />}
      <h2>{poi.title}</h2>
      {poi.en && <p className="en" lang="en" dir="ltr">{poi.en}</p>}
      {brand && <p className="tag">چیزهایی فراتر از آنچه می‌بینی</p>}
      <p>{poi.text}</p>
    </aside>
  );
}
