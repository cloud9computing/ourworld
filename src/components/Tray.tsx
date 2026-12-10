import { useEffect, useMemo, useRef } from 'react';
import { copy } from '../data/copy';
import type { MergedPlace } from '../lib/explore';
import type { Chip, Paint } from '../lib/colouring';
import { Globe, type GlobeHandle } from './Globe';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * v15 section 3: "Our world, colouring in". A mini globe with every place (grey until coloured), turned to this
 * card's place, which shows its new marker with a pink halo that pulses twice; a chip for what the card changed;
 * and how many places are coloured in so far.
 */
export function Tray({ finals, paint, chips, focus, coloured, land }: {
  finals: MergedPlace[]; paint: Paint; chips: Chip[]; focus?: number; coloured: number; land: ArrayLike<number>;
}) {
  const globe = useRef<GlobeHandle>(null);
  const pins = useMemo(() => finals.map(f => ({
    id: f.place.id, lat: f.place.lat, lon: f.place.lon, name: f.place.name, big: false, state: paint.get(f.place.id) ?? ('grey' as const),
  })), [finals, paint]);
  useEffect(() => {
    if (focus === undefined) return;
    globe.current?.flyTo(focus, 600);
    if (reduceMotion()) return;
    // the halo pulses twice
    const t1 = window.setTimeout(() => globe.current?.burst(focus), 600);
    const t2 = window.setTimeout(() => globe.current?.burst(focus), 1300);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [focus, chips.length]);
  const total = finals.length;
  return (
    <aside className="tray" aria-live="polite">
      <div className="tray-globe">
        <Globe ref={globe} land={land} pins={pins} selected={focus} intro="still" mini={0.45} onPick={() => { /* a glance only */ }} onTapEmpty={() => { /* a glance only */ }}
          label={copy.colouredIn(coloured, total)} />
      </div>
      <div className="tray-text">
        <span className="tray-label">{copy.trayLabel}</span>
        <div className="tray-chips">
          {chips.map(c => <span key={`${c.text}${c.state}`} className={`chip-tally ${c.state}`}>{c.text === 'new' ? copy.chipNew(c.state, c.n) : copy.chipNow(c.state)}</span>)}
        </div>
        <div className="tray-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={coloured}>
          <span style={{ width: `${total ? (100 * coloured) / total : 0}%` }} />
        </div>
        <span className="tray-count">{copy.colouredIn(coloured, total)}</span>
      </div>
    </aside>
  );
}
