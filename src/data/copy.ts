// Every line of user-facing reveal and poster copy (PRD v2). tests/copy.test.ts checks it:
// no scoring, no "wrong", "mismatch" or "disagree", no exclamation marks, no counts of matches.
// Names are used instead of guessed pronouns.

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const copy = {
  brand: 'Our World',
  landingEyebrow: 'A game for two · 10 minutes',
  landingTitle: 'Our world is bigger than we think.',
  // the landing's heading: the brand as a wordmark, then the rest of the sentence on its own line, smaller
  landingBrand: 'Our World',
  landingTagline: 'is bigger than we think',
  landingLine: 'Answer 12 questions in secret, then swap and see what’s still waiting to be explored.',
  shareLine: 'No sign-up, nothing to install.',
  /** The link preview image's line (the share landing has the privacy note in its small print already). */
  ogLine: 'No sign-up. Fully private.',
  joinRule3: 'Swap codes and discover what’s waiting in each other’s worlds.',
  landingStart: 'Find out together',
  haveInvite: 'Got a code? Scan it.',
  /** Link preview title (index.html carries the same text, since link previews don't run scripts). */
  previewTitle: 'Our world is bigger than we think.',
  previewDescription: 'Answer in secret, swap, and see how much is still waiting to be explored.',
  setupHelper: 'This picks the questions most likely to surprise us.',
  /** "Send link instead": the share sheet puts the link after this. */
  inviteShare: 'Our world is bigger than we think. Let’s find out.',
  inviteLine: (p: string) => `Have ${p} scan this with a phone camera. We’ll both get the same 12 questions.`,
  partnerIn: (p: string) => `${p}’s in. Start`,
  invited: (from: string) => `${from} asked you on a date`,

  progress: (n: number) => `${plural(n, 'place')} so far`,
  somewhereNew: 'Somewhere new?',
  partnerToo: (p: string) => `${p} is answering this one too.`,
  skip: 'Skip this one',
  tapToContinue: 'Tap to continue',

  // hold to seal (no browser popup)
  holdToSeal: 'Hold to seal my answers',
  keepHolding: 'Keep holding…',
  sealedLabel: 'Sealed',
  sealMine: 'Seal my answers',
  sealHint: 'Sealed answers can’t be changed, and stay hidden until the reveal.',
  sealConfirm: 'Seal my answers?',
  sealButton: 'Seal',
  keepEditing: 'Keep editing',
  sealedCounts: (places: number, dreams: number) => `${plural(places, 'place')} · ${plural(dreams, 'dream')}`,
  sealedHint: (p: string) => `Don’t show ${p} yet. When ${p} is done, swap codes.`,
  gotAnswers: (p: string) => `${p}’s answers are in.`,
  showYours: (p: string) => `If ${p} hasn’t scanned this code yet, show it now. One scan each.`,

  revealReady: 'Ready? Hold one phone between us.',
  askEachOther: 'Ask each other',
  // v11 Act 1: one screen in two steps
  haveYouBeen: (who: string, place: string, owner: string) => `${who}, have you been to ${place} with ${owner}?`,
  beenTogether: 'Yes, together',
  notYet: 'Not yet',
  alreadyShare: 'A place we already share',
  newTo: (who: string) => `New to ${who}`,
  addedToExplore: 'Added to our places to explore',
  guessedRight: (guesser: string) => `${guesser} guessed it`,
  nowYouKnow: 'Now we know',
  andMore: 'And there’s more.',
  bothWant: 'We both want to go',
  tapToSee: (viewer: string, owner: string) => `${viewer}, tap to see ${owner}’s`,
  same: 'We both said it',
  sameSub: 'It becomes a bright star on our map.',
  sameRegion: (country: string) => `Different places, same corner of ${country}`,
  /** v20: one of us said a state, the other a city in it. */
  isIn: (city: string, region: string) => `${city} is in ${region}`,
  sameRegionNear: 'Different places, close neighbours',
  twoGood: (noun: string) => `Two good ${noun}`,
  onlyOne: (who: string) => `Only ${who} remembered this one`,
  sameDreamSub: 'Added to our places to explore.',
  twoDreams: 'Two places to go next',
  onlyDream: (who: string) => `Only ${who} picked one`,
  bothListed: (cities: string) => `We both listed ${cities}`,
  onlyKept: (who: string, city: string) => `A memory only ${who} kept: ${city}`,
  onlyKeptSub: 'It’s in our world too.',
  moreOfWorld: (who: string, cities: string) => `More of ${who}’s world: ${cities}`,
  // v11 reveal cards and footer
  fromWorld: (who: string) => `From ${who}’s world`,
  answerOf: (who: string) => `${who}’s answer`,
  guessOf: (who: string) => `${who}’s guess`,
  bothOfYou: 'Both of us',
  askLabel: (who: string) => `Ask ${who}`,
  worldForming: 'Our world is forming',
  worldPlaces: (n: number) => `Our world: ${plural(n, 'place')}`,
  thisIsOurWorld: 'This is Our World',

  yourWorld: (name: string) => `${name}’s world`,
  ourWorld: 'Our world',
  mine: 'Mine',
  yours: 'Yours',
  // v15: the ◉ + ○ places are always "still to explore together"
  toExplore: 'places still to explore together',
  toExploreCount: (n: number) => `${n === 1 ? 'place' : 'places'} still to explore together`,
  oneOf: (n: number) => `1 of ${n} ${n === 1 ? 'place' : 'places'} still to explore together`,
  listSubtitle: (n: number) => `${n} ${n === 1 ? 'place' : 'places'} still to explore together`,
  exploredAllList: 'Every place on our list, explored together',
  exploredAll: 'We’ve explored each other’s worlds. Time for new ones.',
  // v10: the poster speaks in the couple's voice, the same on the shared image and the in-app screen
  // v10 highlight line (replaces "Next:")
  bothDream: (place: string) => `We both dream of ${place}`,
  nextStopLine: (place: string) => `Next stop: ${place}`,
  yourPlacesToExplore: 'Our places to explore',
  weWent: 'We went',
  posterCta: 'What’s waiting in yours?',
  /** Every place either of you has been (not only the ★ ones), so it doesn't read as the legend's "Been together". */
  placesBetween: (places: number, countries: number) =>
    `${places} ${places === 1 ? 'place' : 'places'} between us · ${countries} ${countries === 1 ? 'country' : 'countries'}`,
  exploredTogether: 'Every place, explored together',
  // speclet v9: the payoff flow
  share: 'Share',
  // v12: the final payoff
  // v13: no in-app poster; sharing the next stop opens the share sheet directly
  shareOurWorld: 'Share Our World',
  ourList: 'Our list',
  // the shared image once there's a decision (v13 section 4): "Next stop: Marrakesh" leads, then how it was decided
  nextStopSomewhere: 'Next stop: somewhere new',
  // v14: the shared post, for friends who have never played
  postHeadline: 'This is Our World',
  postTogether: (n: number) => (n === 1 ? '1 place together' : `${n} together`),
  postToShowCount: (n: number) => `${n} to show each other`,
  postSomeday: (n: number) => `${n} someday`,
  save: 'Save',
  // v15 section 2: the opening
  soFarTitle: 'Our World, so far',
  soFarLine: (n: number) => (n === 1 ? 'place between us. Let’s find out what it means to us.' : 'places between us. Let’s find out what each one means to us.'),
  startReveal: 'Start the reveal',
  // v15 section 3: the colouring-in tray
  trayLabel: 'Our World, colouring in',
  chipNew: (state: 'together' | 'one' | 'neither', n = 1) => `+${n} ${state === 'together' ? 'together' : state === 'one' ? 'to show each other' : 'for someday'}`,
  chipNow: (state: 'together' | 'one' | 'neither') => `Now ${state === 'together' ? '★ together' : state === 'one' ? '◉ to show each other' : '○ for someday'}`,
  colouredIn: (x: number, n: number) => `${x} of ${n} ${n === 1 ? 'place' : 'places'} coloured in`,
  heartCard: 'Keep this card for our story',
  // v15 section 6: spin the globe
  // v15 section 7: the story pack
  playAgain: 'Play again',
  // v16: the self-playing ending
  ourNextStop: 'Our next stop',
  globePicking: 'The globe is picking our next stop…',
  wrappingUp: 'Wrapping up Our World…',
  dreamWeShare: 'A dream we share',
  toShowOther: (who: string, other: string) => `${who}’s to show ${other}`,
  onSomeday: (who: string) => `On ${who}’s someday list`,
  // v17: the shared post's origin line (lowercase), with names hidden too, its signature and the share's caption
  postDreamShare: 'a dream we share',
  postToShow: (who: string, other: string) => `${who}’s to show ${other}`,
  postOnSomeday: (who: string) => `on ${who}’s someday list`,
  postShowingHidden: 'one of us is showing the other',
  postSomedayHidden: 'on one of our someday lists',
  captionNext: (place: string, origin: string, url: string) => `This is our world 💖 Next stop: ${place}, ${origin}.\nMake yours: ${url}`,
  captionPlain: (url: string) => `This is our world 💖 Make yours: ${url}`,
  postNext: (place: string) => `Next stop: ${place}`,
  seeOurWorld: 'See Our World',
  nextStop: 'Next stop:',
  kmFrom: (km: number, place: string) => `${(Math.round(km / 10) * 10).toLocaleString('en-US')} km from ${place}`,
  /** The prompt for a place from the "places you love" list, which has no question of its own. */
  lovedPrompt: 'What do you love about it?',
  // v18: explore mode
  exploreOpen: 'Explore Our World',
  exploreClose: 'Back to Our World',
  takeUsSomewhere: 'Take us somewhere',
  exploreHint: 'Spin, zoom, and tap a place to hear its story',
  exploreLegend: 'What the markers mean',
  unasked: 'A question we haven’t asked yet',
  alsoFrom: (q: string) => `Also: ${q}`,
  placesHere: (name: string, n: number) => `${name} · ${n} places`,
  placeWeveBeen: 'A place we’ve been together',
  placeLoves: (who: string) => `A place ${who} loves`,
  heartStory: 'Keep this place for our story',
  legendTogether: 'Been together',
  legendOne: 'To show each other',
  legendNeither: 'Someday',
  altText: (places: number, toExplore: number) =>
    `A glowing pink outline joining ${places} places on a faded world map, with each partner's own world in silver, and ${toExplore} places still to explore`,
};
