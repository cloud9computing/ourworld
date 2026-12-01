// Every line of user-facing reveal and poster copy (PRD v2). tests/copy.test.ts checks it:
// no scoring, no "wrong", "mismatch" or "disagree", no exclamation marks, no counts of matches.
// Names are used instead of guessed pronouns.

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const copy = {
  brand: 'Our World',
  landingEyebrow: 'A game for two · 10 minutes',
  landingTitle: 'Our world is bigger than we think.',
  landingLine: 'Twelve questions each, answered in secret. Then swap and see how much is still waiting to be explored.',
  shareLine: 'A 10-minute game for two. No sign-up.',
  joinRule3: 'Swap codes and discover what’s waiting in each other’s worlds.',
  landingStart: 'Find out together',
  haveInvite: 'Got a code? Scan it.',
  /** Link preview title (index.html carries the same text, since link previews don't run scripts). */
  previewTitle: 'Our world is bigger than we think.',
  previewDescription: 'A 10-minute game for two. Answer in secret, swap, and see how much is still waiting to be explored.',
  setupHelper: 'We use this to pick questions that are more likely to surprise you.',
  /** "Send link instead": the share sheet puts the link after this. */
  inviteShare: 'Our world is bigger than we think. Let’s find out.',
  inviteLine: (p: string) => `Have ${p} scan this with a phone camera. You’ll both get the same 12 questions.`,
  partnerIn: (p: string) => `${p}’s in. Start`,
  invited: (from: string) => `${from} asked you on a date`,

  progress: (n: number) => `${plural(n, 'place')} so far`,
  somewhereNew: 'Somewhere new?',
  partnerToo: (p: string) => `${p} is answering this one too.`,
  skip: 'Skip, we’ll draw without it',
  tapToContinue: 'Tap to continue',

  sealedCounts: (places: number, dreams: number) => `${plural(places, 'place')} · ${plural(dreams, 'dream')}`,
  sealedHint: (p: string) => `Don’t show ${p} yet. When ${p} is done, swap codes.`,
  gotAnswers: (p: string) => `${p}’s answers are in.`,
  showYours: (p: string) => `If ${p} hasn’t scanned your code yet, show it now. One scan each.`,

  revealReady: 'Ready? Hold one phone between you.',
  askEachOther: 'Ask each other',
  // v11 Act 1: one screen in two steps
  haveYouBeen: (who: string, place: string, owner: string) => `${who}, have you been to ${place} with ${owner}?`,
  beenTogether: 'Yes, together',
  notYet: 'Not yet',
  alreadyShare: 'A place you already share',
  newTo: (who: string) => `New to ${who}`,
  addedToExplore: 'Added to your places to explore',
  guessedRight: (guesser: string) => `${guesser} guessed it`,
  nowYouKnow: 'Now you know',
  andMore: 'And there’s more.',
  bothWant: 'You both want to go',
  tapToSee: (viewer: string, owner: string) => `${viewer}, tap to see ${owner}’s`,
  same: 'You both said it',
  sameSub: 'It becomes a bright star on your map.',
  sameRegion: (country: string) => `Different cities, same corner of ${country}`,
  sameRegionNear: 'Different cities, close neighbours',
  twoGood: (noun: string) => `Two good ${noun}`,
  onlyOne: (who: string) => `Only ${who} remembered this one`,
  sameDreamSub: 'Added to your places to explore.',
  twoDreams: 'Two places to go next',
  onlyDream: (who: string) => `Only ${who} picked one`,
  bothListed: (cities: string) => `You both listed ${cities}`,
  onlyKept: (who: string, city: string) => `A memory only ${who} kept: ${city}`,
  onlyKeptSub: 'It’s in your world too.',
  moreOfWorld: (who: string, cities: string) => `More of ${who}’s world: ${cities}`,
  // v11 reveal cards and footer
  fromWorld: (who: string) => `From ${who}’s world`,
  answerOf: (who: string) => `${who}’s answer`,
  guessOf: (who: string) => `${who}’s guess`,
  bothOfYou: 'Both of you',
  askLabel: (who: string) => `Ask ${who}`,
  worldForming: 'Your world is forming',
  worldPlaces: (n: number) => `Your world: ${plural(n, 'place')}`,
  thisIsOurWorld: 'This is our world',

  yourWorld: (name: string) => `${name}’s world`,
  ourWorld: 'Our world',
  mine: 'Mine',
  yours: 'Yours',
  toExplore: 'places still to explore in each other’s worlds',
  exploredAll: 'You’ve explored each other’s worlds. Time for new ones.',
  // v10: the poster speaks in the couple's voice, the same on the shared image and the in-app screen
  posterCaption: 'Places still waiting for us',
  // v10 highlight line (replaces "Next:")
  bothDream: (place: string) => `We both dream of ${place}`,
  waitingFor: (place: string, origin: string) => `Waiting for us: ${place}, ${origin}`,
  placesWaiting: 'We have places waiting',
  nextStopLine: (place: string) => `Next stop: ${place}`,
  yourPlacesToExplore: 'Your places to explore',
  weWent: 'We went',
  posterCta: 'What’s waiting in yours?',
  /** Every place either of you has been (not only the ★ ones), so it doesn't read as the legend's "Been together". */
  placesBetween: (places: number, countries: number) =>
    `${places} ${places === 1 ? 'place' : 'places'} between you · ${countries} ${countries === 1 ? 'country' : 'countries'}`,
  exploredTogether: 'Every place, explored together',
  // speclet v9: the payoff flow
  share: 'Share',
  whereFirst: 'Where to first? →',
  shareNow: 'Share now',
  saveImage: 'Save image',
  playAgain: 'Play again',
  backToOurWorld: 'Back to our world',
  ourWorldBack: 'Our world',
  shareNextStop: 'Share “Next stop”',
  spinButton: 'Spin the globe',
  tapRingHint: 'Tap a ring to see where it came from',
  globeCaption: ['Places you’re yet to explore', 'in each other’s worlds'] as const,
  luckSays: 'Luck says:',
  spinAgain: 'Spin again',
  nextStop: 'Next stop:',
  kmFrom: (km: number, place: string) => `${(Math.round(km / 10) * 10).toLocaleString('en-US')} km from ${place}`,
  /** The prompt for a place from the "places you love" list, which has no question of its own. */
  lovedPrompt: 'What do you love about it?',
  legendTogether: 'Been together',
  legendOne: 'To show each other',
  legendNeither: 'Someday',
  altText: (places: number, toExplore: number) =>
    `A glowing pink outline joining ${places} places on a faded world map, with each partner's own world in silver, and ${toExplore} places still to explore`,
};
