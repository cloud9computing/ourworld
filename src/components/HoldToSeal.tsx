import { useEffect, useRef, useState } from 'react';
import { copy } from '../data/copy';

/** How long to hold: long enough to be deliberate, short enough not to feel slow. */
export const HOLD_MS = 900;

/**
 * Hold to seal: the hold is the confirmation, so there's no popup. Pink fills the button while it's held and drains
 * if it's let go early. Keyboard and screen reader presses (a click with no pointer behind it) get an in-app
 * confirm card instead.
 */
export function HoldToSeal({ onHeld }: { onHeld: () => void }) {
  const [phase, setPhase] = useState<'rest' | 'holding' | 'nudge' | 'done'>('rest');
  const [confirming, setConfirming] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const hold = useRef<{ t0: number; raf: number } | null>(null);
  const nudge = useRef<number>();
  useEffect(() => () => { if (hold.current) cancelAnimationFrame(hold.current.raf); window.clearTimeout(nudge.current); }, []);

  const setFill = (p: number, drain = false) => {
    const el = btn.current;
    if (!el) return;
    el.style.setProperty('--hold', `${(p * 100).toFixed(1)}%`);
    el.classList.toggle('draining', drain);
  };
  const finish = () => {
    hold.current = null;
    setFill(1);
    setPhase('done');
    navigator.vibrate?.(30);
    onHeld();
  };
  const start = (e: React.PointerEvent) => {
    if (phase === 'done' || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    window.clearTimeout(nudge.current);
    setPhase('holding');
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / HOLD_MS);
      setFill(p);
      if (p >= 1) finish();
      else if (hold.current) hold.current.raf = requestAnimationFrame(tick);
    };
    hold.current = { t0, raf: requestAnimationFrame(tick) };
  };
  const stop = () => {
    const h = hold.current;
    if (!h) return;
    cancelAnimationFrame(h.raf);
    hold.current = null;
    // let go early: the fill drains back; a quick tap leaves "Keep holding…" up a moment, so the hold is learned
    setFill(0, true);
    setPhase('nudge');
    nudge.current = window.setTimeout(() => setPhase(p => (p === 'nudge' ? 'rest' : p)), 1200);
  };

  const label = phase === 'rest' ? copy.holdToSeal : copy.keepHolding;
  return (
    <>
      <button ref={btn} className={`primary hold-seal ${phase}`} aria-label={copy.sealMine}
        onPointerDown={start} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
        onContextMenu={e => e.preventDefault()}
        // a keyboard or screen reader press: no pointer to hold, so ask in the app instead
        onClick={e => { if (e.detail === 0 && phase !== 'done') setConfirming(true); }}>
        {phase === 'done'
          ? <svg className="seal-heart" viewBox="0 0 24 24" width="26" height="26" aria-hidden><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.2 4.5c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.6 0 5.8 3.5 4.5 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" /></svg>
          : <span aria-hidden>{label}</span>}
      </button>
      {confirming && (
        <div className="seal-confirm" role="dialog" aria-modal="true" aria-labelledby="seal-confirm-title">
          <div className="seal-confirm-card">
            <h3 id="seal-confirm-title">{copy.sealConfirm}</h3>
            <p>{copy.sealHint}</p>
            <button className="primary" autoFocus onClick={() => { setConfirming(false); finish(); }}>{copy.sealButton}</button>
            <button className="secondary" onClick={() => setConfirming(false)}>{copy.keepEditing}</button>
          </div>
        </div>
      )}
    </>
  );
}
