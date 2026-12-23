import { useEffect, useMemo, useRef } from 'react';
import type { WorldModel } from '../lib/shape/world';
import { Globe, type GlobeHandle, type GlobePin } from './Globe';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * One person's world so far, on the same globe the couple gets at the end (it replaces the old flat chart with its
 * outline): places they've been as ◉, places they dream of as ○. When a place was just added, the globe turns to it
 * and its halo pulses.
 */
export function MyGlobe({ model, land, newest, label }: { model: WorldModel; land: ArrayLike<number>; newest?: number; label: string }) {
  const globe = useRef<GlobeHandle>(null);
  const pins = useMemo<GlobePin[]>(() => [
    ...model.dots.map(d => ({ id: d.id, lat: d.lat, lon: d.lon, name: d.name, big: false, state: 'one' as const })),
    ...model.dreams.map(d => ({ id: d.id, lat: d.lat, lon: d.lon, name: d.name, big: false, state: 'neither' as const })),
  ], [model]);
  // the newest answer may have been merged into a nearby place's marker
  const focus = useMemo(() => {
    if (newest === undefined) return undefined;
    return [...model.dots, ...model.dreams].find(d => d.id === newest || d.members.some(m => m.id === newest))?.id;
  }, [model, newest]);
  useEffect(() => {
    if (focus === undefined) return;
    globe.current?.flyTo(focus, 900);
    if (reduceMotion()) return;
    const t = window.setTimeout(() => globe.current?.burst(focus), 900);
    return () => window.clearTimeout(t);
  }, [focus]);
  return (
    <div className="my-globe">
      <Globe ref={globe} land={land} pins={pins} selected={focus} intro="still" mini={0.7} locked whole zoomRange={[1, 1]}
        onPick={() => { /* a glance only */ }} onTapEmpty={() => { /* a glance only */ }} label={label} />
    </div>
  );
}
