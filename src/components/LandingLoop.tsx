// The landing page's loop: the whole game in ten seconds, on the same globe the couple gets at the end.
//   0-3 s   two small globes side by side, each with its own grey pins: our answers, given in secret
//   3-5 s   they slide together into one globe, and a wave lights the pins up as ✦ ◉ ○
//   5-10 s  the globe turns to our next stop: the heart lands, labelled "Our next stop", then it all fades and repeats
// The CSS animation sets the stage (positions, fades); each time it starts over, the globes are reset to match.
// With reduced motion: just the last frame, one globe with its markers and the heart.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, fitView, type GlobeHandle, type GlobePin } from './Globe';
import { copy } from '../data/copy';
import { SAMPLE_NEXT, SAMPLE_WORLD } from '../data/sample';
import { landingView } from '../lib/shape/landing';

export const LOOP_MS = 10_000;
/** When, in each loop, the pins light up and the heart lands. */
const WAVE_AT = 4300, HEART_AT = 6700;
const D = Math.PI / 180;
const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const pin = (p: (typeof SAMPLE_WORLD)[number], grey: boolean): GlobePin =>
  ({ id: p.id, lat: p.lat, lon: p.lon, name: p.name, big: false, state: grey ? 'grey' : p.state });
const back = (v: { lat: number; lon: number; zoom: number }, deg: number) => ({ ...v, lon: v.lon - deg * D });
const noop = () => undefined;

export function LandingLoop({ land }: { land: ArrayLike<number> }) {
  const still = useMemo(reduceMotion, []);
  const pinsA = useMemo(() => SAMPLE_WORLD.filter(p => p.a).map(p => pin(p, true)), []);
  const pinsB = useMemo(() => SAMPLE_WORLD.filter(p => p.b).map(p => pin(p, true)), []);
  const pinsOurs = useMemo(() => SAMPLE_WORLD.map(p => pin(p, false)), []);
  const views = useMemo(() => {
    const next = SAMPLE_WORLD.find(p => p.id === SAMPLE_NEXT)!;
    return {
      a: fitView(undefined, pinsA), b: fitView(undefined, pinsB),
      ours: landingView(next, SAMPLE_WORLD.filter(p => p.id !== SAMPLE_NEXT)),
    };
  }, [pinsA, pinsB]);
  const a = useRef<GlobeHandle>(null), b = useRef<GlobeHandle>(null), ours = useRef<GlobeHandle>(null);
  const [wave, setWave] = useState<number>();
  const [heart, setHeart] = useState<{ id: number; label: string; at: number }>();
  const timers = useRef<number[]>([]);

  // one loop: put every globe back where it starts, then turn them slowly into place
  const run = () => {
    timers.current.forEach(clearTimeout);
    const t0 = performance.now();
    setHeart(undefined);
    a.current?.face(back(views.a, 30)); a.current?.turn(views.a, 4200);
    b.current?.face(back(views.b, -30)); b.current?.turn(views.b, 4200);
    ours.current?.face(back(views.ours, 50));
    setWave(t0 + WAVE_AT);
    timers.current = [
      window.setTimeout(() => ours.current?.turn(views.ours, HEART_AT - 3300), 3300),
      window.setTimeout(() => setHeart({ id: SAMPLE_NEXT, label: copy.ourNextStop, at: performance.now() }), HEART_AT),
    ];
  };
  useEffect(() => {
    if (still) {
      ours.current?.face(views.ours);
      setHeart({ id: SAMPLE_NEXT, label: copy.ourNextStop, at: 0 });
      return;
    }
    run();
    return () => timers.current.forEach(clearTimeout);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const label = 'Two small globes, each with its own places, come together into one globe; the places light up and a heart marks our next stop';
  if (still) return (
    <div className="landing-loop still" role="img" aria-label={label}>
      <div className="ll-ours"><Globe ref={ours} land={land} pins={pinsOurs} heart={heart} intro="still" locked onPick={noop} onTapEmpty={noop} label="" /></div>
    </div>
  );
  return (
    <div className="landing-loop" role="img" aria-label={label}>
      <div className="ll-a"><Globe ref={a} land={land} pins={pinsA} intro="still" locked mini={1.4} onPick={noop} onTapEmpty={noop} label="" /></div>
      <div className="ll-b"><Globe ref={b} land={land} pins={pinsB} intro="still" locked mini={1.4} onPick={noop} onTapEmpty={noop} label="" /></div>
      {/* the stage's clock: every time this fade starts over, so does the loop */}
      <div className="ll-ours" onAnimationIteration={run}>
        <Globe ref={ours} land={land} pins={pinsOurs} wave={wave} heart={heart} intro="still" locked onPick={noop} onTapEmpty={noop} label="" />
      </div>
    </div>
  );
}
