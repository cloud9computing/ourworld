# Speclet: the globe as the reveal's stage (v19)

**Built in PR #40.** Decisions 1–3 in section 5 were all confirmed. Notes from building it are at the end.

Today the reveal happens on small flat cards. Each card has its own dotted map crop, and the globe is a 92 px thumbnail in the "colouring in" tray. The couple's world only appears as a whole at the end. By the middle of the 16 or so steps, every step looks the same: flip, answer, Next.

This speclet puts the big globe behind every step. Each answer lands on it, so the couple watches their world build card by card. The reveal ends on the same globe the ending starts from.

**Changes:**
- the v15 "Our World, so far" opening: it becomes the stage's first state
- the v15 "colouring in" tray: replaced
- the v11 reveal cards: lose their map crop and become compact name cards
- the v16 ending: does not repeat the colouring wave after a reveal

**Unchanged:**
- the step order and what each step shows (`revealSteps`)
- every line of reveal copy, the prompts and the outcomes
- the three beats per step (flip, decide, Next). No taps are added or removed.
- the "Been together?" decision and how it colours a place
- the colouring rules (`paintAt`), hearts and the story pack
- the ending after the colouring wave, sharing and explore mode

## 1. Layout (390 × 844)

```
┌──────────────────────────────┐
│ A place you'd go back to …  ♡│  question (as now), over the top of the globe
│                              │
│        ( the globe )         │  stage: about 44% of the height, full width;
│            ◉ Chennai         │  the globe may run past the sides
│  ▬▬▬▬▬▬▬▬▬▬▬░░░░  4 of 19    │  progress: a slim bar and the count
├──────────────────────────────┤
│  [ card ]  or  [card][card]  │  name cards (no map crop): label, city, country
│  Sam, have you been …?       │  decision / outcome line
│  ┌ Ask Ravi ──────────────┐  │  the prompt card (as now)
│  └────────────────────────┘  │
│ Back                  Next → │
└──────────────────────────────┘
```

- **Stage:** one globe instance for the whole reveal. It is not remounted per step, so it never jumps.
  - It uses the v18 fit for the couple's world (world, region or close view) as its **home view**.
  - Land is faded under the cards with a soft gradient, so the cards stay readable.
- **Name cards:** the flip cards keep their size for the tap target, but drop the map crop. Where the place is now shows on the globe, not on the card.
  - A card is about 96 px tall, so two fit side by side with room for the outcome and the prompt card.
- **Progress:** the tray's "N of 19 places coloured in" becomes a slim bar under the globe, with the count.
  - The "+1 to show each other" chip moves onto the globe as a small label beside the pin it changed, for about 2 s.
- **Short screens** (height under 700): the stage shrinks to 36% of the height.
  - The prompt card must be fully visible without scrolling on a 360 × 640 screen. If it can't fit, the stage shrinks further. The prompt card never gets cut off.

## 2. What the globe does on each beat

**The rule:** the globe never gives away an answer before its card is flipped. Before the flip, it rests on the home view with every unrevealed place as a grey pin, exactly as on "Our World, so far". Grey pins don't say whose they are or which question they answer.

### Act 1 cards (one card, "have you been there together?")
1. **Flip:** the globe turns to the place, about 700 ms.
   - It zooms in a little: to the region view, or 1.6× the home view in a world view, at most.
   - The grey pin lifts and pulses once.
2. **Decide:**
   - **Yes, together:** the pin becomes ★ with a burst.
   - **Not yet:** the pin becomes ◉ and its halo pulses twice, the "discovered" moment that is on the card today. The light vibration stays.
3. **Next:** the globe eases back towards the home view while the next card comes in.

### Both answered (two cards)
1. **First flip:** the globe turns to that place, as above.
2. **Second flip:**
   - **Different places:** the globe pulls back to fit both. A thin dotted arc is drawn between them (in pink, as on the poster), and the connecting fact sits under the cards as today.
   - **The same place:** the two cards merge as today. At the same moment, the one pin glows into its final marker (★, or a big ○ for a shared dream) with the match burst.
3. **Next:** both pins keep their colours, and the globe eases home.

### Guesses
- As for two cards: the guess's place, then the real answer's place.
- When the guess is right, it behaves like a match.

### "The places in between" (the lists)
- On arrival, the globe visits each listed place in turn: about 600 ms each, at most 6 places, then it fits them all.
- Each place colours in as the globe reaches it. Its line in the list lights up at the same time.

### "And there's more"
- The globe pulls out to the whole world view.
- Every ○ and ◉ pin pulses once, in a wave from west to east, while the number counts up.

### Taps never wait for the globe
- A tap during a turn finishes the turn at once and goes on.
- Back reverses the colouring as today, and the globe turns back to the previous card's place.

## 3. Start and end

- **Start:** "Our World, so far" is the stage at full size.
  - On **Start the reveal**, the globe slides up and shrinks into the stage position (about 500 ms). The count and button fade, and the first card rises in.
  - The pins don't redraw.
- **End:** on **See Our World →**, the cards and progress bar fade down. The globe grows back to full size and becomes the ending's globe.
  - Every place is already coloured, so the ending **skips the colouring wave** and starts from the legend and the count, then "The globe is picking our next stop…".
  - The ending still plays the wave when opened any other way, such as after a reload or from the landing's See Our World.

## 4. Motion, performance, accessibility

- **Reduced motion:**
  - no turns or zooms: the globe cuts to the place with a 150 ms crossfade
  - no bursts or arcs drawing in: the arc just appears
  - no stage slide at the start and end
- **Performance (mid-range Android):**
  - The globe draws frames only while it moves or a pin animates. Resting, it is a still canvas.
  - The flip animation and the globe turn must stay at or above 45 fps with 4× CPU throttling in Chromium.
  - Use the coarse land for world views; the v18 mask only for region and close views.
- **Screen readers:**
  - The cards stay the content. The globe's label describes where it is, for example "Our World: Chennai, 4 of 19 places coloured in".
  - Pins on the stage aren't focusable during the reveal.
- **Reload mid-reveal:** opens on that step's card face down, with the globe at the home view and the colours as of the step before.

## 5. Decisions to confirm

1. **Skip the ending's wave after a reveal** (section 3). Recommended: the wave would only repeat what the couple just watched happen.
2. **Drop the map crop from the cards** (section 1). Recommended: two maps of the same place compete, and the crop is what makes the cards tall.
3. **The arc between two different places** (section 2). Recommended: it makes the connecting fact ("4,212 km apart") visible. Without it, the two pins can sit far apart with nothing joining them.

## Acceptance

- No answer's place is shown, highlighted or turned to before its card is flipped. This is checked in e2e by reading the globe's view before each flip.
- One globe instance for the whole reveal, from "so far" to the last card (no remount).
- Every step still has exactly the beats it has today (e2e-single passes with the same taps).
- On 390 × 844 and 360 × 640, the prompt card is fully on screen without scrolling at every step.
- The reveal's step count, copy and colouring results are unchanged (the existing reveal and colouring tests pass as is).
- At 4× CPU throttle: at least 45 fps while the globe turns, and no dropped taps.
- Reduced motion: no animated turns. e2e-single REDUCED passes.

## Notes from building it

- **The hand-off to the ending.** The ending is its own screen with its own globe, so the reveal's globe can't carry over as the same instance. The reveal ends with the cards fading down and its globe growing back to full size. The ending then opens on the same world, already coloured in, with no wave.
- **Two places far apart** are faced from the middle of the arc between them and zoomed out until both are in the clear band between the question and the cards. Nearly opposite places (about 19,000 km apart) get a small whole globe.
- **Performance.** The stage draws at 1.5× pixel density at most, and no frames while it rests. At 4× CPU throttling in Chromium, a card's flip with the globe turning measured 44–60 fps.
