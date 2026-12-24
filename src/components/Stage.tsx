import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { copy } from '../data/copy';
import type { LandMask } from '../lib/landMask';
import { worldFit } from '../lib/shape/worldFit';
import { aimKey, stageView, type Aim } from '../lib/shape/stageView';
import { Globe, type GlobeHandle, type GlobePin } from './Globe';

const D = Math.PI / 180;
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export { aimKey, type Aim };

/** Pink rings on places: each id in turn, `gap` ms apart; `twice` rings each one again 700 ms later. */
export type Pulse = { key: string; ids: number[]; gap?: number; twice?: boolean };


/**
 * v19: the reveal's stage. One globe for the whole reveal, from "Our World, so far" to the last card: it rests on
 * the couple's world (the v18 fit) with every place still to reveal as a grey pin, and turns to each answer only
 * once its card is turned over. Under it, how much of our world is coloured in.
 */
export function Stage({ land, mask, pins, aim, arc, tag, pulse, big, coloured, total, dropIn, label, children }: {
  land: ArrayLike<number>; mask?: LandMask; pins: GlobePin[]; aim: Aim; arc?: [number, number];
  tag?: { id: number; text: string; at: number }; pulse?: Pulse; big: boolean; coloured: number; total: number;
  dropIn?: boolean; label: string; children?: ReactNode;
}) {
  const globe = useRef<GlobeHandle>(null);
  // the couple's world: fitted once, from where the places are (their colours change, their places don't)
  const where = pins.map(p => `${p.id}`).join(',');
  const fit = useMemo(() => worldFit(pins.map(p => ({ id: p.id, lat: p.lat, lon: p.lon, state: p.state === 'grey' ? 'neither' : p.state ?? 'neither' }))),
    [where]); // eslint-disable-line react-hooks/exhaustive-deps
  const home = fit.view;

  const viewOf = (a: Aim) => stageView(a, pins, fit);

  // a new aim: ease there from wherever the globe is now (a tap mid-turn just starts the next move from there)
  const key = aimKey(aim);
  const first = useRef(true);
  useEffect(() => {
    const to = viewOf(aim);
    if (first.current) { first.current = false; globe.current?.face(to); return; }
    const ms = aim.kind === 'place' ? 700 : aim.kind === 'world' ? 900 : aim.kind === 'fit' ? 800 : 600;
    void globe.current?.dive(to, ms);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!pulse || reduceMotion()) return;
    const timers: number[] = [];
    pulse.ids.forEach((id, i) => {
      const t = i * (pulse.gap ?? 0);
      timers.push(window.setTimeout(() => globe.current?.burst(id), t));
      if (pulse.twice) timers.push(window.setTimeout(() => globe.current?.burst(id), t + 700));
    });
    return () => timers.forEach(t => window.clearTimeout(t));
  }, [pulse?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`stage ${big ? 'big' : ''}`} data-aim={key} data-grey={pins.filter(p => p.state === 'grey').length} data-home={`${(home.lat / D).toFixed(2)},${(home.lon / D).toFixed(2)},${home.zoom.toFixed(3)}`}>
      <div className="stage-globe">
        <Globe ref={globe} land={land} mask={fit.mode === 'world' ? undefined : mask} pins={pins} intro="still" calm locked pinList={false}
          fit={{ mode: fit.mode, k: fit.k, zoom: home.zoom }} scale={0.5} zoomRange={[0.5, 80]} dropIn={dropIn}
          selected={aim.kind === 'place' ? aim.id : undefined} arc={arc} tag={tag}
          onPick={() => { /* the cards are the content */ }} onTapEmpty={() => { /* the cards are the content */ }} label={label} />
      </div>
      <div className="stage-top">{children}</div>
      <div className={`stage-progress ${big ? 'off' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={coloured}
        aria-label={copy.colouredIn(coloured, total)}>
        <span className="stage-bar"><span style={{ width: `${total ? (100 * coloured) / total : 0}%` }} /></span>
        <span className="stage-count">{copy.colouredIn(coloured, total)}</span>
      </div>
    </div>
  );
}
