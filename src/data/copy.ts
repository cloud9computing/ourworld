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
  takeYourTime: 'Take your time. Tap when you’re ready.',
  askEachOther: 'Ask each other',
  beenTogether: 'We’ve been together',
  notYet: 'Not yet',
  alreadyShare: 'A place you already share',
  newTo: (who: string, place: string) => `New to ${who}: ${place}. Added to your places to explore.`,
  guessed: (guesser: string, guess: string) => `${guesser} guessed ${guess}.`,
  guessedRight: (guesser: string, place: string) => `${guesser} guessed it: ${place}.`,
  nowYouKnow: 'Now you know',
  andMore: 'And there’s more.',
  bothWant: (city: string) => `You both want ${city}`,
  tapToSee: (viewer: string, owner: string) => `${viewer}, tap to see ${owner}’s`,
  same: (city: string) => `You both said ${city}.`,
  sameSub: 'It becomes a bright star in your shape.',
  sameRegion: (country: string) => `Different cities, same corner of ${country}`,
  sameRegionNear: 'Different cities, close neighbours',
  twoGood: (noun: string) => `Two good ${noun}`,
  onlyOne: (who: string, city: string) => `${who} remembered this one: ${city}`,
  beforeUs: (who: string, city: string) => `${who}, before us: ${city}`,
  beforeUsNone: (who: string) => `${who} skipped this one`,
  theirWorld: (who: string, city: string) => `${who}’s world: ${city}`,
  sameDreamSub: 'Added to your places to explore.',
  twoDreams: 'Two places to go next',
  onlyDream: (who: string, city: string) => `${who} would go to ${city}`,
  bothListed: (cities: string) => `You both listed ${cities}`,
  onlyKept: (who: string, city: string) => `A memory only ${who} kept: ${city}`,
  onlyKeptSub: 'It’s in your shape too.',
  moreOfWorld: (who: string, cities: string) => `More of ${who}’s world: ${cities}`,
  yourShape: (n: number) => `Your shape: ${plural(n, 'place')}`,
  thisIsYourWorld: 'This is your world',

  yourWorld: (name: string) => `${name}’s world`,
  ourWorld: 'Our world',
  mine: 'Mine',
  yours: 'Yours',
  toExplore: 'places still to explore in each other’s worlds',
  exploredAll: 'You’ve explored each other’s worlds. Time for new ones.',
  nextLine: (place: string, origin: string) => `Next: ${place}, ${origin}`,
  nextSomewhere: 'Next: somewhere new',
  yourPlacesToExplore: 'Your places to explore',
  weWent: 'We went',
  posterCta: 'What’s waiting in yours?',
  /** Every place either of you has been (not only the ★ ones), so it doesn't read as the legend's "Been together". */
  placesBetween: (places: number, countries: number) =>
    `${places} ${places === 1 ? 'place' : 'places'} between you · ${countries} ${countries === 1 ? 'country' : 'countries'}`,
  exploredTogether: 'Every place, explored together',
  legendTogether: 'Been together',
  legendOne: 'One of you',
  legendNeither: 'Neither yet',
  altText: (places: number, toExplore: number) =>
    `A glowing pink shape joining ${places} places on a faded world map, with each partner's own world in silver, and ${toExplore} places still to explore`,
};
