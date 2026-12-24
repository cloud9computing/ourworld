import { copy } from '../data/copy';
import type { City } from '../lib/places/index';

/** v11 section 4: "ASK RAM" / "Who was there with you?" — the label says who to ask, so the prompt has no prefix. */
export function PromptCard({ ask, text, lead }: { ask: string; text: string; lead?: string }) {
  return (<div className="prompt-card">
    <span className="prompt-label">{lead ? `${lead} · ` : ''}{copy.askLabel(ask)}</span>
    <p className="prompt-text">{text}</p>
  </div>);
}

/**
 * A place card (v19): a small label, the place and its country. Where it is shows on the reveal's globe, so the
 * card carries no map of its own.
 */
export function PlaceCard({ label, city, sub, cls = '' }: { label: string; city?: City; sub?: string; cls?: string }) {
  return (
    <div className={`card name-card ${cls}`}>
      <span className="who">{label}</span>
      {city
        ? <><span className="city">{city.name}</span><span className="country">{city.country}{sub && <span className="whose"> · {sub}</span>}</span></>
        : <span className="country">Skipped</span>}
    </div>
  );
}

export const vibrate = () => { try { navigator.vibrate?.(30); } catch { /* not supported */ } };
