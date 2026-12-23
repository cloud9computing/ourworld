import { useEffect, useRef, useState } from 'react';
import { byId, questionText } from '../data/bank';
import { copy } from '../data/copy';
import { HoldToSeal } from '../components/HoldToSeal';
import type { CityIndex } from '../lib/places/index';
import type { Game } from '../state/game';

/** The sealing moment, from the hold filling to the Sealed screen. */
export const SEALING_MS = 1300;

export function Review({ g, index, onEdit, onEditList, onSeal }: {
  g: Game; index: CityIndex | null; onEdit: (i: number) => void; onEditList: (which: 'together' | 'lived') => void; onSeal: () => void;
}) {
  const label = (qid: number) => {
    const a = g.answers[qid];
    if (!a || a.status === 'skipped') return 'Skipped';
    const c = a.place ? index?.byId.get(a.place) : undefined;
    return c ? `${c.name}, ${c.country}` : '…';
  };
  // the sealing moment: the answers slide into the button, it closes into a round seal, then the Sealed screen
  const [sealing, setSealing] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const sealed = () => {
    const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    setSealing(true);
    timer.current = window.setTimeout(onSeal, still ? 0 : SEALING_MS);
  };
  const rows = g.questions.length + 2;
  return (
    <main className={`screen review-screen ${sealing ? 'sealing' : ''}`}>
      <p className="eyebrow">Last look</p>
      <h2 className="question">Happy with these?</h2>
      <ul className="review">
        {g.questions.map((qid, i) => (
          <li key={qid} style={{ '--i': rows - 1 - i } as React.CSSProperties}><button onClick={() => onEdit(i)}><span className="q">{questionText(byId.get(qid)!, g.partnerName)}</span><span className="a">{label(qid)}</span></button></li>
        ))}
        <li style={{ '--i': 1 } as React.CSSProperties}><button onClick={() => onEditList('together')}><span className="q">Other places together</span><span className="a">{g.together.length || '—'}</span></button></li>
        <li style={{ '--i': 0 } as React.CSSProperties}><button onClick={() => onEditList('lived')}><span className="q">Cities lived in together</span><span className="a">{g.lived.length || '—'}</span></button></li>
      </ul>
      <p className="hint">{copy.sealHint}</p>
      <div className="seal-slot">
        <p className="seal-word" aria-live="polite">{sealing ? copy.sealedLabel : ''}</p>
        <HoldToSeal onHeld={sealed} />
      </div>
    </main>
  );
}
