# Speclet: colouring in our world (v15)

This speclet changes four things in the reveal and the ending:
- The reveal now **opens on grey pins** and **colours in** one card at a time.
- **Spinning the globe** becomes the default way to pick the next place.
- Cards are **collected automatically** into a story pack at the end.
- The **share video is made in the background**, so sharing never waits.

It also standardises the "explore together" copy.

It replaces:
- v12 and v13: the reveal opening, the "This is our world" hero copy, and "Where to first?"
- v14 section 2: the highlight line, for spin results only.

**Unchanged:**
- the order of the acts (Act 1, Act 2, Act 3)
- the card layouts and the "Ask [partner]" prompts
- the marker states ★ / ◉ / ○
- the shared post layout (v14), apart from resolution (section 8)
- the voice rule (we / us / our)

## 1. The copy: "still to explore together"

The ◉ + ○ count is now always described as places **still to explore together**. Never "waiting", "left" or "to go".

| Where | Copy |
|---|---|
| "This is our world" hero (below the number) | **places still to explore together** (shown as "11 / places still to explore together") |
| Hero, exactly 1 | **place still to explore together** |
| Hero, 0 | Hide the number. Show **Every place on our list, explored together** and Play again. Hide Spin. |
| Spin landing card, small line | **1 of 11 places still to explore together** |
| Our list, subtitle | **11 places still to explore together** |
| Reveal card, when a place becomes ◉ or ○ | **Added to our places to explore** (already live) |
| Spin, after every place has been turned down | **That's every place still to explore together. Pick from the last three?** |

**Rules:**
- Search all screens for "waiting", "still waiting", "left to explore" and "to go" when used about places, and replace each one with the wording above.
- The v14 shared post is not affected: it uses the three-part stats line, not this phrase.

## 2. Opening: "Our world, so far"

This new screen comes after the swap and before the first reveal card.

**Content:**
- **Title:** "Our world, so far"
- **Globe:** every place from both partners' answers, each shown as a **grey pin**.
  - No labels, no colours.
  - Framed as in v8.
- **Number:** the count of different places across both sets of answers. A place both partners named counts once.
- **Line:** "places between us. Let's find out what each one means to us."
  - With 1 place: "place between us. Let's find out what it means to us."
- **Button:** **Start the reveal**

**Motion:** the pins drop in one by one, about 1 second in total. The globe then rests.

## 3. Reveal cards: "colouring in" feedback

Each reveal card gets a feedback tray at the bottom of the screen.

**Tray contents:**
- **Label:** "Our world, colouring in"
- **Mini globe:**
  - Same pins as the opening globe, with the colours set so far.
  - It turns to face this card's place.
  - The place shows its new marker, with a pink halo that pulses twice.
- **Tally chip,** shown when this card sets or upgrades a place's state:
  - becomes ★: **+1 together**
  - becomes ◉: **+1 to show each other**
  - becomes ○: **+1 for someday**
  - moves to a different state on a later card: **Now ★ together** (or ◉ / ○)
  - card sets no state: no chip
- **Progress bar:** "**12 of 27 places coloured in**"
  - "Coloured in" means the place has been given its final state.
  - The bar fills to match.

**Behaviour:**
- **Back:** the tray goes back to how it was before that card.
- **On the last card:** the bar reaches 27 of 27. The next screen is "This is our world".
- **Short screens** (under 700 px high): the tray becomes one row, about 72 px tall, holding the mini globe, the chip and the progress text.
  - The card and the prompt must never be pushed below the fold.
- **Reduced motion:** no pulse, no spin. The marker changes instantly.

## 4. Hearts and the story nuggets

- **The heart:** each reveal card has a heart in its top-right corner. Tap it to keep the card for the story pack. Tap again to remove it.
- **Automatic collection:** the app also picks story nuggets with no tapping needed (section 7). The heart only adds a card on top of those.
- **Nothing is required:** if the couple hearts nothing, the story pack still works.

## 5. "This is our world" (the ending)

From top to bottom:
1. Title "This is our world", with the share icon at top right
2. The globe, fully coloured in
3. The legend with counts: "16 Been together · 6 To show each other · 5 Someday"
4. A card holding:
   - the number, then **places still to explore together**
   - **Spin the globe** (primary button)
   - **Or pick in secret** (text link)
5. **Our list · Play again** (quiet, below the card)

**Transition from the last card:** the mini globe grows into the full globe. It shows the moment the colouring is finished; it is not a new screen loading.

## 6. Spin the globe (the new default pick)

**Tapping Spin the globe:**
- The globe spins for about 2.5 seconds, slows down and lands on one ◉ or ○ place.
- Weighting:
  - **Places both partners dream of count twice.**
  - A place already turned down this session is never picked again.

**The landing card shows:**
- the place
- where it came from: "From Tara's world", "From Ram's world" or "We both dream of it"
- the small line "1 of 11 places still to explore together"
- a prompt, from the place's question prompts
- two buttons: **Hell yes** (primary) and **Spin again**

**After three spins:** a text link appears: **Can't decide? Pick from the last three.** Tapping it shows the last three places as cards. Tap one to choose it.

**Hell yes:**
- sets the next stop
- the place glows on the globe
- the story pack opens (section 7)

**Or pick in secret** (the existing secret-pick flow) stays as the alternative. Its highlight-line cases from v14 don't change.

**New highlight case for v14 section 2:**
- Chosen by spin: **Next stop: [place] · the globe picked it, we said hell yes**
- This replaces "the globe decided".

## 7. Story pack

Shown after a decision, or from the share icon at any time.

**Contents:** up to five story cards, each 1080 × 1920, each with its own switch.

| # | Card | Default |
|---|---|---|
| 1 | Our world (the v14 video or image) | On |
| 2 | A match: a place or answer we both gave | On |
| 3 | A discovery: a hearted card, or the most surprising "New to [name]" place | **Off** (personal) |
| 4 | The happiest mirror: our matching answers to an Act 3 question | **Off** (personal) |
| 5 | Next stop (only after a decision) | On |

**Picking cards 2–4:**
- A hearted card takes priority.
- Otherwise, the first suitable one in reveal order.
- If there is no suitable card, leave the card out.

**Rules:**
- **Copy:** same voice and copy rules as v14.
- **Sharing:**
  - **Share all** shares the cards that are switched on, in order.
  - Each card can also be shared or saved on its own.

## 8. Making the video in the background

**Goal:** by the time the couple opens the share sheet, the video is already made. Sharing never waits on it.

**Stage 1: a complete pre-decision video**
- **Starts:** as soon as every place has its final state (after the last card that sets a state), while the couple is still on the cards.
- **Produces:** a finished, shareable MP4 with everything on it. The highlight line uses the pre-decision case: "We both dream of…" or "Next on our list…".
- **Keeps:** the rendered globe frames without a highlight, so stage 2 can reuse them.
- **Result:** sharing before a decision is always instant once stage 1 is done.

**Stage 2: the next-stop video**
- **Starts early.** It starts as soon as a place is shown, not when the couple confirms it:
  - when the spin lands on a place
  - when a secret pick is revealed
  
  The couple's time on the landing card covers the encoding.
- **Adds** to the stored frames:
  - the next-stop highlight line
  - the label on the chosen place's marker, and its glow
  
  Then it encodes the MP4.
- **Spin again:** cancel the job in progress and start a new one for the new place. Only one stage-2 job runs at a time.
- **Pick from the last three:** start the job when a place is tapped.
- **Hell yes:** keep the job that is running, or use its finished video.
- **Target:** ready by the time the share sheet opens, or within 3 seconds of "Hell yes" at the latest.

**Resolution**
- **Before building:** time an 8-second encode on a mid-range Android phone (one around ₹15–20k) and on an older iPhone.
- **1080 × 1920:** use it if an encode takes 4 seconds or less on both phones.
- **720 × 1280:** use it otherwise, for every video. Instagram Stories and WhatsApp re-compress videos anyway, so the loss is small.
- **Text sizes:** scale them with the canvas. The v14 minimum of 22 px applies to the 1080 canvas.

**Interruptions**
- **Locked phone or switched app:** video making pauses and picks up where it left off when the app comes back. Nothing restarts from the beginning unless the content changed.
- **Content changed:** if the couple goes back and changes a card, restart stage 1. A finished video that is out of date is never shared.

**Never blocks sharing**
- **Image:** the still image is always ready.
- **Video not ready yet:** the Video option shows **Video (getting ready…)**, and the couple can share the image straight away.
- **Video becomes ready while the sheet is open:** the option switches to Video and the preview starts playing. It doesn't share on its own.

**Privacy:** everything happens on the phone. Nothing is uploaded.

## 9. Time

- Reveal with the tray: about 15–17 minutes
- Spin and story pack: about 4–5 minutes
- **About 20–23 minutes after the swap, and about 25–30 minutes for the whole date**

## 10. Acceptance

- **Copy:** no screen describes the ◉ + ○ places as "waiting". The ending reads "11 places still to explore together", and singular and zero cases follow section 1.
- **Opening:** after the swap, the reveal opens on "Our world, so far", with every place as a grey pin and the count of distinct places.
- **Feedback tray:** every state-setting card turns its pin from grey to its marker and shows the right chip. The "X of N places coloured in" count rises by one when a place is finally coloured.
- **Back:** going back undoes the tray state.
- **Short screens:** under 700 px high, the tray collapses to one row and the card stays fully visible.
- **Hearts:** a hearted card shows up as the discovery card in the story pack.
- **Spin:**
  - never repeats a place that was turned down
  - places both partners dream of are picked about twice as often
  - "Pick from the last three" appears after the third spin
- **Spin highlight:** "Hell yes" produces "Next stop: [place] · the globe picked it, we said hell yes".
- **Story pack:** cards 3 and 4 are off by default. Missing cards are left out without errors.
- **Video:**
  - Pre-decision video: finished before the couple reaches "This is our world" in a normal session, so sharing before deciding is instant.
  - Next-stop video: starts when the spin lands. "Spin again" cancels it.
  - After "Hell yes": the video is ready when the share sheet opens, or within 3 seconds at the latest.
  - Locking the phone or switching apps pauses video making and resumes it, without starting over.
  - Resolution: chosen from the measured encode time. 720 × 1280 is the fallback.
  - The image can always be shared immediately.
