# Speclet: zoom to Our World, and explore mode (v18)

This speclet covers two things that share the same globe:
1. **Zoom to Our World.** The globe fits itself to how spread out the couple's places are, so a couple whose places are all in one country gets a world that fills the frame, not a small cluster on an empty planet.
2. **Explore mode.** A full-screen globe the couple can spin, zoom and tap, where each place opens a card with a question they haven't asked yet.

**Changes:**
- v16 section 3: the choreography gets a zoom-in
- v17 section 1: the landing frame uses the zoom levels here
- v17 section 4: the video motion for zoomed-in worlds
- the v11 and v12 explore-globe screens: replaced by explore mode

**Brings back** the fitted view from v8 (centre, lens, nudging) for the 3D globe.

**Unchanged:**
- the ending layout and copy (v16 and v17)
- the next-stop rules and the heart
- sharing (v17 section 5)
- the reveal cards
- persistence (PRD F17)

## Part A: Zoom to Our World

### A1. How spread out are the places

Measure the **spread**: the largest great-circle distance from the fitted centre (v8 section 1) to any place, including dreams.

| Spread | View | What it looks like |
|---|---|---|
| Over 3,000 km | **World** | The whole globe, as now (v17). |
| 800–3,000 km | **Region** | The globe zooms in until the places fill about 85% of the frame. The edge of the globe may extend past the frame. |
| Under 800 km | **Close** | A nearly flat view. The places fill about 85% of the frame, with coastlines and finer land dots. |

**Far-off dreams:** a single far-off place shouldn't shrink everyone else's world.
- Leave a place out of the spread if all of these are true:
  - it is a ○ (Someday)
  - it is more than 3 times farther from the centre than the next farthest place
  - it isn't the next stop
- Leave out at most 2 such places.
- They are shown in the World view and in explore mode, and **always count** in the totals.

### A2. Lens and spacing (from v8, now on the 3D globe)

- **Lens:** use the v8 lens, `f(x) = (1 + k)x / (1 + kx)`, applied around the centre of the frame.
  - Choose `k` from 0, 0.5, 1, 1.5 or 2: the smallest value where no two markers are closer than 24 px (in app pixels at 390 width). The cap is 2.
  - The land dots use the same lens, so places and land stay aligned.
- **Nudging:** as in v8 section 3.
  - The heart needs about twice the usual space around it, so no other marker touches its glow.
- **Merged places:**
  - Places within about 50 km still merge into one marker.
  - A merged marker shows a small pink count badge, for example **Goa ×3**.
  - The marker takes the most important state in the group, in the order ★ > ◉ > ○.
- **Land dots:**
  - World view: 1.6° grid
  - Region view: about 0.33°
  - Close view: about 0.1°, plus a thin coastline
  - Fade the dots towards the edge of the frame.

### A3. Labels

- **Up to 8 place names** in the Region and Close views. None in the World view, apart from the heart's label.
- **Who gets a name, in order:**
  1. the next stop (always, as its pill label)
  2. merged places
  3. places both partners named
  4. the rest, farthest from the centre first
- **No overlaps:** a label goes on whichever side of its marker has room. If it would touch another marker or label, it is left out. Never shrink the text to make it fit.
- **Style:** about 10 px sans, cream at 85%.

### A4. In the ending's choreography (changes v16 section 3)

| Time | What happens |
|---|---|
| 0–0.5 s | The title and byline fade in. The globe shows the whole planet, with the places as grey pins. |
| 0.5–1.5 s | For the Region and Close views only: the globe **dives** into Our World, zooming and turning to the fitted view. |
| 1.5–3 s | The pins light up, and the legend fades in. |
| then | As in v16: the count-up, "The globe is picking our next stop…", landing on the heart. |

**Spin:** in the Region and Close views, the spin becomes a slow drift across the region (about 20° either side) that settles on the heart. A full spin of the planet would leave the region.

**Skip and reduced motion:** as in v16.

### A5. In the shared video (changes v17 section 4)

- **World view:** one full turn of the globe, as in v17.
- **Region and Close views:** no full turn.
  - The globe drifts slowly across the region in a loop, about 15° west, then east, then back, with a slight tilt.
  - The first and last frames are the landing frame, with the heart visible.
  - Labels stay on screen the whole time.
- Safe area, sizes and copy are as in v17.

## Part B: Explore mode

### B1. The way in and out

**In:**
- Tap the globe on "This is Our World", or the expand icon at its lower right (a 34 px round button).
- The globe grows to fill the screen, and everything else on the ending screen fades out:
  - title
  - legend
  - hero
  - next stop
  - Share
  - footer
- About 400 ms.

**Out:** the × button at top left, or Android's back gesture or browser back. The ending screen comes back exactly as it was, without the choreography.

**Not available** until the choreography has landed (or been skipped).

### B2. The screen

- **The globe:**
  - about 1.3 times the screen width, centred
  - its edges may run off the screen
  - opens on the same view as the ending (the World, Region or Close view)
- **Gestures:**
  - drag to turn the globe
  - pinch to zoom, from about 0.6 times to 4 times the opening view
  - double-tap a spot to zoom in on it
- **Markers:** the same as on the ending, including the heart, ×N badges and labels.
  - As you zoom in, more labels appear, using the A3 rules again at each zoom level.
- **Controls, and only these, floating over the globe:**
  - **×** at top left: a 40 px round button
  - **Take us somewhere** at top right: a pill with a small spin icon (B4)
  - **i** at bottom right: a 34 px round button that shows the legend as a small overlay. Tap anywhere to hide it.
- **First-visit hint:** a pill near the bottom reading **"Spin, zoom, and tap a place to hear its story"**.
  - It shows on the first visit only.
  - It fades after the first tap on a marker, or after 6 seconds.
- **Not in explore mode:** Share, counts, the next-stop block, or any other button.

### B3. Places you haven't opened

- Every place you haven't opened yet shows **two small glints** beside its marker, the same "+" style as the heart's sparkle, twinkling at staggered times.
- Opening a place's card removes its glints.
- **Saved with the game** (F17): coming back another day shows what's still unopened.
- **No counters** and no "8 of 21". The glints are the only nudge.
- **Reduced motion:** the glints stay still.

### B4. Take us somewhere

- **On tap:**
  - The globe turns for about 1.2 seconds (in the Region and Close views it drifts instead of spinning).
  - It flies to **a random place you haven't opened yet**, preferring ◉ and ○ places.
  - That place's card opens.
- **Never picks** a place you've already opened in this game.
- **When every place has been opened,** the button disappears.

### B5. The place card

Tapping a marker, or Take us somewhere, flies the globe so the place sits in the upper third of the screen, with a soft ring around it. A sheet slides up from the bottom, covering about 40% of the screen.

**From top to bottom:**
1. **The question** that brought the place up, in small pink monospace caps, for example "THE CHILDHOOD HOLIDAY WE'D RELIVE". Use the couple's voice (we / our).
2. **The place,** in italic serif about 36 px, plus the country when the name is ambiguous.
3. **The origin line,** from the place's state:
   - ★: **Been together**
   - ◉: **Sam's to show Ram**
   - ○ both partners dream of: **A dream we share**
   - ○ one partner named: **On Sam's someday list**
4. **A question we haven't asked yet,** in a prompt card (the v11 section 4 style):
   - **Label:** "A QUESTION WE HAVEN'T ASKED YET · ASK SAM" (or "· ASK EACH OTHER")
   - **Text:** the prompt the reveal didn't use. Prompt 2 after a first game, Prompt 1 after a replay (v3 R2).
   - For questions about each other, use the shared "Ask each other" prompt if the reveal used a personal one, and the other way round.
5. **Heart,** at top right: adds the place to the story pack (v15 section 4). It is filled when on. It is the same heart as on the reveal cards and stays in sync with it.
6. **Navigation:**
   - "← [previous place]" and "[next place] →" at the bottom, with small dots between them
   - swipe the sheet sideways to move to the next or previous place
   - the globe flies along with each move
   - the order is west to east across the frame

**Special cases:**
- **A place from more than one question:** show the first question as the label and the line "Also: [second question]" under the origin line. Use the first question's unused prompt.
- **Merged places (×N):** tapping one opens a short list sheet ("Goa · 3 places") with each place's question. Tap one to open its card. Each place counts as opened on its own.
- **The next stop:** same card, plus a line **"Our next stop"** with the sparkling heart above the question label.

**Closing the card:** swipe it down, or tap the globe. Then you're back to the globe alone.

### B6. Performance and fallback

- **Frame rate:** keep at least 50 fps on a mid-range Android phone while dragging. Draw the land dots once per zoom band and reuse them while the globe turns.
- **Without WebGL, or on a very slow phone:** explore mode opens with the globe fixed in its fitted view. Markers can still be tapped and the cards work. Only drag and pinch are turned off.

## C. Acceptance

**Zoom**
- **All in one country** (e.g. India): opens in the Region view, with the places filling about 85% of the frame. On a 390-wide screen, no two markers are closer than 20 px.
- **All within about 800 km** (e.g. Kerala): opens in the Close view, with coastlines.
- **Across continents:** opens in the World view, unchanged from v17.
- **One far-off dream** (e.g. India plus Reykjavik): the view stays Region. Reykjavik is still counted, and shown in the World view and in explore mode.
- **Merged places:** show a ×N badge.
- **Labels:** never overlap a marker or another label. There are never more than 8 in the Region and Close views.
- **Choreography:** the dive happens only in the Region and Close views. The video drifts instead of turning there.

**Explore mode**
- **Getting in and out:** tapping the globe or the expand icon after landing opens explore mode. × or back returns to the ending without replaying the choreography.
- **Controls:** only ×, Take us somewhere and i are visible. Share and the counts are not.
- **Glints:** every unopened place has them, and opening a card removes them. The state is kept when the game is reopened.
- **Take us somewhere:** never picks an opened place, and disappears when all are opened.
- **The card:**
  - shows the question, place, origin line and the unused prompt
  - the heart stays in sync with the story pack
  - swiping moves through the places in order, with the globe flying along
- **Merged places:** open a list. The next stop's card shows "Our next stop".
- **Hint:** shown only on the first visit.
- **Speed:** at least 50 fps while dragging on the test phone. The fallback works without WebGL.

**Test data** (fixed)
- all-India
- all-Kerala
- India plus one far-off dream
- three continents
- a couple with only 3 places
- a merged group of 3
