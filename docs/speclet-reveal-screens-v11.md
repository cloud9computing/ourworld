# Speclet: reveal screens and explore globe layout (v11)

Revises the layout and copy of the reveal screens and the explore globe. Replaces the conflicting parts of:
- v3 R3: the Act 1 "Been there together?" flow and the discovery moment
- the PRD's F9–F12 reveal layouts
- v6 section 2: the explore globe header and bottom

Unchanged: the reveal logic and outcomes (match, same region, different), place states and markers (v7), and spin behaviour (v6 section 4).

Reference mocks are in `docs/mocks/`, with sample data and stand-in fonts:
- `15a-decide.png`
- `15b-discovered.png`
- `15c-happiest.png`
- `15d-explore.png`

## 1. Rules for every reveal screen

- **One voice:** the app speaks to the couple as "you". Never "us", "we", "them" or "they" for the couple. The partners are named where it matters.
- **One hero per screen.** Only one element uses hero type (large pink italic serif with glow). Everything else is clearly smaller.
- **Name each place once on a screen**, on its card. No headline or sentence repeats a place name already on a card, except the decision question in section 2.
- **Type roles:**
  - Italic serif: the question, place names, and the screen's moment.
  - Sans: prompts, helper text and buttons.
  - Small spaced monospace: labels only (card labels, footer, legend). Never for anything longer than a few words.
- **The question** sits at the top in italic serif, about 26 px, sentence case, on up to two lines. No spaced capitals.
- **Place names** use their common English form without diacritics. Use the city index's ASCII or English name: "Kodaikanal", not "Kodaikānāl".
- **Colours:** pink, cream and dim grey only. Remove the gold used for discovery text and card borders.
- **No "Take your time. Tap when you're ready."** line. Next already waits for a tap.
- **Navigation:** "Back" (dim) on the left, "Next →" on the right. "Next →" is hidden until the screen needs no more input.

## 2. Act 1 reveal: one screen in two steps

This replaces the separate "Been there together?" screen and the "New to [name]" screen. For "Just met", there's no decision (v3 R1), so the screen starts at step 2 with the discovery state.

### Step 1: the decision

From top to bottom:

1. **Question:** *The childhood holiday you'd relive*
2. **Card,** about 250 × 250 px, centred:
   - map crop
   - label "FROM RAM'S WORLD" (pink monospace)
   - place in italic serif
   - country in sans
3. **The ask,** in italic serif, about 24 px, centred, addressed to the partner who didn't give the answer: **"Sam, have you been to Kodaikanal with Ram?"**
4. **Two equal buttons,** side by side, both outlined, same size and weight: **Yes, together** and **Not yet**. Neither is filled or highlighted.
5. **Navigation:** Back only.

### Step 2: after the tap, in place

The page doesn't change. The buttons fade out, and the following appears under the card.

**After "Not yet" (a discovery):**
- The card's border turns pink and glows, with two soft pink rings expanding behind it, and the phone gives a light vibration.
- **Hero line:** *New to Sam*, in large pink italic serif with glow.
- **Under it:** "Added to your places to explore".
- **Then the prompt card** (section 4): "ASK RAM" / "Who was there with you?"
- **Next →** appears.

**After "Yes, together":**
- No glow.
- **The line** *A place you already share*, in italic serif, cream, not hero size.
- **Then the prompt card and Next →.**

**Changing the answer:** tapping Back returns to step 1 with the previous answer cleared.

## 3. Questions about each other ("Where you saw each other happiest", and so on)

From top to bottom:

1. **Question:** *Where you saw each other happiest*
2. **Two cards side by side,** about 162 × 232 px each, labelled by **who the answer is about**, not who gave it:
   - "SAM, HAPPIEST IN" / "Portland" / "USA · Ram's answer"
   - "RAM, HAPPIEST IN" / "Nairobi" / "Sam's answer"
3. **One shared prompt card:** "ASK EACH OTHER" / "Did you notice it at the time?"
4. **Navigation.**

Rules:
- **No connecting fact** (distance, time difference) on questions about each other. Keep facts for place-against-place comparisons.
- **No sentences** like "Ram says Sam was happiest in Portland". The cards say it.
- **If both answers are the same place,** use the match celebration with one card labelled "BOTH OF YOU, HAPPIEST IN".
- **Prompt wording:** each such question needs a shared prompt phrased as "Ask each other: ...", added to `question-sets-by-tenure.md` next to the existing two prompts.

## 4. Prompt card (all reveal screens)

- A rounded card (about 16 px corners), with a faint cream fill and border, up to 300 px wide, centred.
- **Label:** "ASK [NAME]" or "ASK EACH OTHER", in small pink monospace.
- **Prompt text:** sans, about 18 px, cream, without the "Ask [name]:" prefix. The label says who to ask.

## 5. Footer: the world preview

- **Fewer than 3 places revealed:** only the label "YOUR WORLD IS FORMING", in small dim monospace. No globe.
- **3 or more:** the label "YOUR WORLD: 10 PLACES", with the small blurred preview of the combined world beneath it, kept clear of Back and Next.
- The word "shape" no longer appears anywhere in the app's copy.

## 6. Card map crop

- The map inside each card uses the same projection and land data as the poster (the fitted view from v8), centred on the place, zoomed to show its surrounding region.
- The place's state marker (◉ or ○) sits at the centre.
- The crop must show enough land to recognise the region. Never a crop that is mostly empty ocean.

## 7. Explore globe layout (replaces v6 section 2's header and bottom)

From top to bottom:

1. **Top bar:**
   - "← Our world" on the left (returns to the poster screen).
   - "List" on the right, dim.
   - Nothing else on this row.
2. **Title block,** centred, below the bar:
   - the number in pink italic serif with glow (about 64 px)
   - under it, "PLACES YOU'RE YET TO EXPLORE / IN EACH OTHER'S WORLDS" in small monospace on two lines, matching the poster screen
3. **Globe:** as large as the space allows. It opens facing the rings and zoomed so every ring fits inside, with about 12% margin (v8 rules). Overlapping rings are nudged apart as on the poster (v8 section 3).
4. **Legend,** small: "◉ TO SHOW EACH OTHER · ○ SOMEDAY"
5. **Hint,** sans, dim, small: "Tap a ring to see where it came from". It disappears after the first ring is tapped.
6. **Button:** "Spin the globe", full width, pink.

## 8. Legend wording everywhere

| Marker | Label |
|---|---|
| ★ | Been together |
| ◉ | To show each other |
| ○ | Someday |

These replace "One of you/us" and "Neither yet/Dreams" on the poster, the explore globe and anywhere else.

## 9. Acceptance

- No reveal screen shows the same place name twice, except the decision ask in step 1.
- The decision buttons are visually identical, and Next is hidden until one is tapped.
- "Not yet" shows the glowing card, the "New to [partner]" hero line, the prompt card and Next, all on the same screen, with no page change.
- Questions about each other label cards by who the answer is about, show one shared prompt, and no connecting fact.
- No gold anywhere. No "Take your time" line. No "shape" in copy. No spaced capitals for questions.
- Place names never show diacritics.
- The footer shows only "Your world is forming" below 3 places.
- The explore globe opens fitted to its rings, with no ring cut off by the edge. The header shows the back link and List on one row and the title block below.
- Legend labels match section 8 on every screen.
