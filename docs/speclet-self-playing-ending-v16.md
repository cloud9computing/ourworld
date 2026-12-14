# Speclet: the self-playing ending (v16)

This speclet turns "This is Our World" into a reveal that plays by itself and needs no decisions. The next stop is chosen in advance, so the share video is ready before the couple gets there. It also:
- simplifies the screen to one action
- gives the next stop a heart marker
- makes "Our World" the brand name across the copy
- puts the markers into the shared post's stats line

**Supersedes:**
- **v15:**
  - section 5 ("This is our world")
  - section 6 (Spin the globe)
  - section 8 (making the video in two stages)
  - the spin-related rows in section 1
- **v14:**
  - the title and stats line in section 1
  - the highlight-line cases in section 2
  - the single label in section 3

**Unchanged:**
- v15 sections 2–4: the grey-pin opening, the colouring-in tray and hearts on cards
- v15 section 7: the story pack, except where card 5 is mentioned here
- v14 video format, sizes and safe areas
- the voice rule (we / us / our)

**Removed from the product:**
- Spin the globe, Spin again, Hell yes, "Can't decide? Pick from the last three"
- **Pick in secret** (the whole flow)
- the share icon at the top right of "This is Our World"
- "Share our next stop" and "Share more"
- "The video is nearly ready. Sharing now sends the image." and any other message about the video's status

## 1. Choosing the next stop (done in advance, not shown)

- **When:** once the swap is complete, choose the next stop from the combined answers. Choose it again only if a later card changes the state of the chosen place.
- **Which places can be picked, in order of priority:**
  1. ○ places **both partners** dream of
  2. ◉ places (one partner has been and wants to show the other)
  3. ○ places only one partner named
- **Rules:**
  - Pick at random from the highest tier that has any places.
  - Never pick ★.
- **None at all** (no ◉ or ○ places): there is no next stop. Use the zero state in section 3.
- **Same pick on both phones:** the result is stored with the session. Seed it from the swap payload, so both phones would choose the same place.

## 2. "This is Our World": the layout

Everything is centred. From top to bottom:

| # | Element | Copy and style |
|---|---|---|
| 1 | Title | **This is Our World**. Italic serif, about 30 px, centred. |
| 2 | Byline | *Ravi & Tara*. Italic serif, about 16 px, dim cream, pink ampersand. Always shown in the app. |
| 3 | Globe | Coloured-in globe, framed as in v8. The next stop has the heart marker and a name label (section 4). |
| 4 | Legend | ✦ 16 BEEN TOGETHER · ◉ 7 TO SHOW EACH OTHER · ○ 5 SOMEDAY. Monospace, small caps, directly under the globe. |
| 5 | Hero | **12** (big pink serif) next to **places still to / explore together** (two lines). The text block is centred vertically against the number, and the pair is centred on the screen. |
| 6 | Divider | A thin line, about 1 px at 12% cream, with 40 px margins. |
| 7 | Next stop | See the next-stop block below. |
| 8 | Primary action | **Share Our World** (full-width pink button). It stays pinned to the bottom if the page scrolls. |
| 9 | Footer | **Our list · Play again**, in quiet links |

**Next-stop block (row 7):**
- **Label:** sparkling heart + **OUR NEXT STOP**, in pink monospace, small caps
- **Place:** **Edinburgh**, in italic serif about 34 px, followed by "**, Scotland**" in smaller, dim type. Add the country whenever the place name is ambiguous, using the v14 rule.
- **Origin line:** small dim sans, written from the place's state:
  - ○ that both partners dream of: **A dream we share**
  - ◉ from Tara's answers: **Tara's to show Ravi** (and the other way round)
  - ○ that only one partner named: **On Tara's someday list**

**Zero state** (no ◉ or ○ places):
- The hero becomes **Every place on our list, explored together**.
- Hide the next-stop block.
- The primary action is still **Share Our World**.

## 3. Choreography (plays once)

| Time | What happens |
|---|---|
| 0–0.5 s | The title and byline fade in. |
| 0.5–2.5 s | Pins light up from grey to their markers in a quick wave, from west to east. The legend fades in as they do. |
| 2.5–3.5 s | The hero number counts up from 0 to 12, and the phrase fades in. |
| 3.5–7 s | The next-stop block shows **The globe is picking our next stop…**, and the globe spins with an ease-in-out, about 1.5 turns. |
| about 7 s | The globe settles with the next stop facing the viewer, a little above centre. The marker turns from ◉ or ○ into the heart, with one heartbeat pulse. The name label appears. The next-stop block crossfades to the place and origin line. |
| about 7.5 s | **Share Our World** and the footer fade in. |

**Rules:**
- **Skip:** tapping anywhere skips to the final state.
- **Play only once:** the choreography plays the first time per session. Coming back from Our list shows the final state straight away.
- **Reduced motion:** show the final state with a 300 ms fade, with no spin and no count-up.
- **Before landing:** the share button does not appear until the globe lands.

## 4. The next-stop heart

- **Marker:** a pink heart (drawn, not an emoji) with a thin white outline and a small white shine. It sits inside the usual highlight glow rings.
- **Sparkle:**
  - three thin "+" glints and two small dots around the heart, in pale pink (#FFD1E3)
  - **never 4-point stars**, so they can't be mistaken for ✦ markers
- **Motion:** the glints twinkle on staggered timings, about every 2 seconds. With reduced motion, they stay still.
- **Label:** one pill-shaped label with the place name, beside the heart. It must not overlap other markers.
- **Repeated in text:** the same sparkling heart, smaller, starts the **OUR NEXT STOP** label in the app and the highlight line in the shared post.
- **Counts:** the heart doesn't change any count. The place still counts under its own state (◉ or ○), and there is no legend entry for the heart.

## 5. Brand: "Our World"

Capitalise **Our World** when it means the product or the couple's map as a whole. Leave "our" lowercase where it just means "ours".

**Branded:**
- This is Our World
- Our World, so far
- Our World, colouring in
- picked by Our World
- Share Our World
- Wrapping up Our World…

**Plain "our":**
- our next stop
- Our list
- our places to explore
- places still to explore together

**Exception:** "From Ram's world" and "From Tara's world" on the reveal cards stay lowercase, because they mean each partner's own world.

## 6. Shared post changes (v14)

**Title:** **This is Our World**

**Stats line, which now doubles as the legend:**
- Each count is led by its marker, drawn as on the globe: **✦ 16 together  ◉ 7 to show each other  ○ 5 someday**
- The markers replace the " · " separators.
- Leave out any count of zero.
- For a single place together, write "✦ 1 place together".
- Wrap only between items.

**Highlight, on two lines:**
- Line 1: sparkling heart + **Next stop: Edinburgh**, in italic serif, pink. Add the country when the name is ambiguous.
- Line 2: **picked by Our World**, in smaller italic serif, pink.
- With no next stop: leave the highlight out.
- With "Show place names" off: **Next stop: somewhere new** / **picked by Our World**.

**Globe:** the heart marker with sparkle and the name label replace the v14 glowing marker. In the video, the glints twinkle in time with the glow pulse.

**Unchanged:** the call to action, the link, the sizes and the 8-second loop.

## 7. Video: made in advance, never waited for

Because the next stop is known from the swap onwards, the shared video is made in **a single stage**:

- **Start:** as soon as every place has its final state (the last state-setting card).
- **Output:** the complete v14 MP4, including the heart and "Next stop · picked by Our World".
- **Resolution:** use 1080 × 1920 if an encode takes 4 seconds or less on the test phones (v15 measurement); otherwise 720 × 1280.
- **Locked phone or switched app:** pause, and pick up where it left off.
- **A card changes a state:** if the next stop changes as a result, restart. Otherwise restart only if the counts changed. A video that is out of date is never shared.
- **Expected result:** the video is ready long before the couple reaches "This is Our World". There are about 15 minutes of reveal cards before it.

**If it isn't ready when the couple taps Share Our World** (rare, for example on very slow phones):
- The button fills from left to right as a progress bar, labelled **Wrapping up Our World…**.
- When the video is done, the label changes to **Share Our World**, and a second tap opens the share sheet. The second tap is needed because browsers only allow sharing shortly after a tap.
- After 10 seconds, share the still image instead, **without any message**.
- Never show text about the video's status anywhere else.

## 8. Story pack (v15 section 7)

- **Share Our World** opens the story pack sheet. It is the only way into it from this screen.
- **Card 1 (Our World):** the video, or the image when the video isn't ready (section 7).
- **Card 5 (Next stop):** always present when there is a next stop. It uses the heart and **picked by Our World**.
- **Everything else** is as in v15.

## 9. Time

- The ending takes about 1 minute instead of 4–5: about 8 seconds of choreography, then sharing.
- **About 17–19 minutes after the swap, and about 22–26 minutes for the whole date.**

## 10. Acceptance

- **Layout:** "This is Our World" is centred with the byline under it, and there is no share icon. The order is: globe, legend, "12 places still to explore together", divider, next stop, **Share Our World**, "Our list · Play again".
- **No decisions:** the screen has no Spin, Spin again, Hell yes, Pick from the last three, Pick in secret, "Share our next stop" or "Share more".
- **Picking the next stop:**
  - chosen once the swap is complete
  - follows the priority order in section 1
  - never ★
  - stays the same across replays of the screen
- **Choreography:**
  - plays in the order and timing of section 3
  - a tap skips it
  - plays only once per session
  - reduced motion shows the final state
- **Next stop:**
  - shown with a sparkling heart (glints, not stars) and one name label
  - the same heart starts "OUR NEXT STOP"
  - the origin line matches the place's state
- **Brand:** "Our World" is capitalised exactly as in section 5.
- **Shared post:**
  - the title is "This is Our World"
  - the stats line shows a marker before each count
  - the highlight is "♥ Next stop: [place]" / "picked by Our World"
- **Video:**
  - in a normal session, ready before the ending
  - if not ready, Share Our World shows a filling "Wrapping up Our World…" button, then needs a second tap
  - after 10 seconds, the image is shared without any message
  - no text about video status appears anywhere
- **Zero state:** with nothing left to explore, there is no next-stop block and the hero reads "Every place on our list, explored together".
