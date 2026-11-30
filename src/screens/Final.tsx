import { useEffect, useMemo, useState } from 'react';
import { copy } from '../data/copy';
import { buildWorld } from '../lib/shape/world';
import type { Place } from '../lib/shape/polygon';
import { Chart } from '../components/Chart';
import type { Person } from '../state/people';

/** F13: dim, "This is your world", the two silver shapes slide together, then the pink shape draws itself. */
export function Final({ a, b, land, continentOf, toExplore, states, onPoster }: {
  a: Person; b: Person; land: ArrayLike<number>; continentOf: (cc: string) => string; toExplore: number;
  states: { members: Place[]; state: 'together' | 'one' | 'neither' }[]; onPoster: () => void;
}) {
  // the same places, states and shapes as the poster
  const model = useMemo(() => buildWorld(a.places, b.places, { continentOf, states }), [a, b, continentOf, states]);
  const [phase, setPhase] = useState<'dim' | 'title' | 'merge' | 'draw' | 'done'>('dim');
  // the pink shape draws itself with a CSS animation (3 s), so the chart is only built once
  useEffect(() => {
    const t = [[1000, 'title'], [2000, 'merge'], [3400, 'draw'], [6600, 'done']] as const;
    const timers = t.map(([ms, p]) => window.setTimeout(() => setPhase(p), ms));
    return () => { timers.forEach(window.clearTimeout); };
  }, []);

  return (
    <main className={`screen final ${phase}`}>
      <h2 className="display center final-title">{copy.thisIsYourWorld}</h2>
      <div className="final-stage">
        <Chart className="final-a" model={model} land={land} mode="a" view={model.view} dreams={false} label={copy.yourWorld(a.name)} />
        <Chart className="final-b" model={model} land={land} mode="b" view={model.view} dreams={false} label={copy.yourWorld(b.name)} />
        {(phase === 'draw' || phase === 'done') && (
          <Chart className="final-ours" model={model} land={land} mode="ours" view={model.view} drawIn dreams={false} label={copy.altText(model.counts.places, toExplore)} />
        )}
      </div>
      <div className="final-counts center">
        {toExplore > 0
          ? <><p className="final-share">{toExplore}</p><p className="meta">{copy.toExplore}</p></>
          : <><p className="final-share">{model.counts.places}</p><p className="meta">{copy.exploredTogether}</p></>}
        <p className="hint">{copy.placesTogether(model.counts.places, model.counts.countries)}</p>
      </div>
      <button className="primary final-cta" onClick={onPoster} disabled={phase !== 'done'}>See your poster</button>
    </main>
  );
}
