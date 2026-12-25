import { copy } from '../data/copy';
import { LandingLoop } from '../components/LandingLoop';

export type GameStatus = 'none' | 'playing' | 'finished';

/** The landing page; `share` is the share landing that a poster's link opens (/s), shorter and to the point. */
export function Landing({ land, status, share, onStart, onScanInvite, onContinue, onPoster, onClear }: {
  land: ArrayLike<number> | null; status: GameStatus; share?: boolean;
  onStart: () => void; onScanInvite: () => void; onContinue: () => void; onPoster: () => void; onClear: () => void;
}) {
  return (
    <main className="screen landing">
      <p className="eyebrow center">{copy.landingEyebrow}</p>
      <h1 className="display center landing-title">
        <span className="lt-brand">{copy.landingBrand}</span> <span className="lt-tagline">{copy.landingTagline}</span>
      </h1>
      <div className="loop">{land && <LandingLoop land={land} />}</div>
      {(share || status === 'none') && <p className="lede center">{share ? copy.shareLine : copy.landingLine}</p>}
      {status === 'none' && <button className="primary" onClick={onStart}>{copy.landingStart}</button>}
      {status === 'playing' && <>
        <button className="primary" onClick={onContinue}>Continue our game</button>
        <button className="secondary" onClick={onStart}>Play again</button>
      </>}
      {status === 'finished' && <>
        <button className="primary" onClick={onPoster}>{copy.seeOurWorld}</button>
        <button className="secondary" onClick={onStart}>Play again</button>
      </>}
      <button className="link center" onClick={onScanInvite}>{copy.haveInvite}</button>
      {status !== 'none' && <button className="link center" onClick={onClear}>Clear this game</button>}
      <p className="fine center">Your answers stay on your phones. Nothing is sent to us. Place data from GeoNames (CC BY 4.0), map from Natural Earth.</p>
    </main>
  );
}
