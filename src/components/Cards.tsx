import { useMemo } from 'react';
import { copy } from '../data/copy';
import type { City } from '../lib/places/index';
import { cardCropSvg } from '../lib/shape/chart';

/** v11 section 4: "ASK RAM" / "Who was there with you?" — the label says who to ask, so the prompt has no prefix. */
export function PromptCard({ ask, text, lead }: { ask: string; text: string; lead?: string }) {
  return (<div className="prompt-card">
    <span className="prompt-label">{lead ? `${lead} · ` : ''}{copy.askLabel(ask)}</span>
    <p className="prompt-text">{text}</p>
  </div>);
}

/** A place card: the map around the place with its state marker, a small label, the place and its country. */
export function PlaceCard({ label, city, sub, land, state, cls = '' }: {
  label: string; city?: City; sub?: string; land: ArrayLike<number>; state?: 'together' | 'one' | 'neither'; cls?: string;
}) {
  const crop = useMemo(() => (city ? cardCropSvg(city, land, state ?? 'one') : ''), [city, land, state]);
  return (
    <div className={`card ${cls}`}>
      <div className="crop" dangerouslySetInnerHTML={{ __html: crop }} />
      <span className="who">{label}</span>
      {city
        ? <><span className="city">{city.name}</span><span className="country">{city.country}{sub && <span className="whose"> · {sub}</span>}</span></>
        : <span className="country">Skipped</span>}
    </div>
  );
}

export const vibrate = () => { try { navigator.vibrate?.(30); } catch { /* not supported */ } };
