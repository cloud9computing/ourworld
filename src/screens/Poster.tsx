import { useMemo, useState } from 'react';
import { copy } from '../data/copy';
import { buildWorld } from '../lib/shape/world';
import { posterSvg } from '../lib/shape/poster';
import { mentions, type Person } from '../state/people';
import { exploreCount, highlightLine, type ExploreEntry, type MergedPlace } from '../lib/explore';
import type { Decision } from '../lib/picks';
import { ShareSheet } from '../components/ShareSheet';

/**
 * The poster screen (speclet v12, section 7), opened by "Make our poster": the v10 poster, with the decision as its
 * highlight line ("Next stop: Kyoto · we both picked it"). Share, "← Our world", and Play again.
 */
export function Poster({ a, b, land, continentOf, explore, states, decision, update, onShared, onPlayAgain, onBack }: {
  a: Person; b: Person; land: ArrayLike<number>; continentOf: (cc: string) => string; explore: ExploreEntry[];
  /** Every place with its state (v7): the markers and the one shape per globe. */
  states: MergedPlace[];
  /** Where to go first, once decided (this session only). */
  decision?: Decision;
  /** Shared already this session, before the decision: the button offers the update (v12 section 8). */
  update?: boolean;
  onShared: () => void;
  /** Starts a new game, which replaces this one. (Clearing the game without playing again is on the start screen.) */
  onPlayAgain: () => void; onBack: () => void;
}) {
  const [sheet, setSheet] = useState(false);
  const model = useMemo(() => buildWorld(a.places, b.places, { continentOf, mentions: mentions(a, b), states }), [a, b, continentOf, states]);
  const names: [string, string] = [a.name, b.name];
  const count = exploreCount(explore);
  const highlight = useMemo(() => highlightLine(explore, { showPlace: true, decision }), [explore, decision]);
  // what the couple sees: the shared poster, cropped tight, without its footer
  const preview = useMemo(() => posterSvg(model, {
    format: 'story', variant: 'screen', names, showNames: true, showPlace: true, explore: { count }, highlight, land, link: `${location.origin}/s`,
  }), [model, count, highlight, land]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="screen poster">
      <div className="topbar"><button className="link" onClick={onBack}>← {copy.ourWorldBack}</button><span /></div>
      <div className="poster-preview story in-app">
        <div role="img" aria-label={copy.altText(model.counts.places, count)}
          dangerouslySetInnerHTML={{ __html: preview.replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto" ') }} />
      </div>
      <div className="poster-actions">
        <button className="primary" onClick={() => setSheet(true)}>{update ? copy.shareUpdate : copy.share}</button>
      </div>
      <div className="row foot-links">
        <button className="link" onClick={onPlayAgain}>{copy.playAgain}</button>
      </div>
      {sheet && <ShareSheet model={model} names={names} explore={explore} count={count} decision={decision} land={land}
        onClose={() => setSheet(false)} onShared={onShared} />}
    </main>
  );
}
