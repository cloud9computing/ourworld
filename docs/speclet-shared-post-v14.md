# Speclet: the shared post (v14)

Redesigns what the couple shares to social media: a short looping video, with a still image as a fallback. It replaces section 4 of v13, the payoff polish speclet (the shared image), and every earlier spec of the shared poster's layout and copy.

Unchanged:
- the in-app "This is our world" screen, with its big number, "places still waiting for us" and "Where to first?"
- the share sheet's switches and buttons (v13 section 5), except where noted here

Who this is for: friends and strangers who have never played. Every line must make sense to them at a glance.

## 1. Content, top to bottom (video and image)

| # | Element | Copy | Style |
|---|---|---|---|
| 1 | Headline | **This is our world** | Large italic serif, cream, about 96 px on 1080 × 1920 |
| 2 | Byline | *Ravi & Tara* | Italic serif, about 44 px, dim cream, pink ampersand |
| 3 | Globe | (section 3) | As large as the space allows, about 760 px across |
| 4 | Stats line | **18 places together · 5 to show each other · 4 for someday** | Sans, about 30 px, cream; each number slightly brighter |
| 5 | Highlight | **Next stop: Marrakesh · we both picked it** (after a decision) or **We both dream of Victoria, Canada** (before) | Italic serif, about 40 px, pink |
| 6 | Call to action | **Make yours · a 10-minute game for two** | Sans, about 26 px, cream |
| 7 | Link | ourworld.cloud9trt.workers.dev | Monospace, about 24 px, pink. Smaller than the highlight line, but easy to read. |

**Removed from the shared post:**
- the big hero number
- "places still waiting for us"
- the legend
- "What's waiting in yours?"
- the two small globes

## 2. Copy rules

### Stats line
- Uses the three place states: Been together, To show each other, Someday.
- Always in this order, separated by " · ".
- **Leave out any part whose count is 0.** For example, "18 places together · 4 for someday".
- **Singular forms:** "1 place together"; "1 to show each other" and "1 for someday" stay as they are.
- **All three counts 0** (fewer than one place in total): leave the line out.
- **Wraps to two lines** on narrow formats if needed, breaking only at a " · ".
- The couple's wording ("5 more to show each other and 4 to visit together someday") can be tested as an alternative. Ship the shorter form above first.

### Highlight line
- **After a decision:**
  - same pick: "Next stop: [place] · we both picked it"
  - chosen together: "Next stop: [place] · we chose it together"
  - globe decided: "Next stop: [place] · the globe decided"
- **Before a decision:**
  - a shared dream: "We both dream of [place]"
  - otherwise, the first explore-list place: "Next on our list: [place]"
- **Nothing left to explore:** leave the line out.
- **Country names:** add ", [Country]" after the place whenever the name is ambiguous. That means the city index has another city over 100,000 people with the same name, or the name is also a country, state or region (Victoria, Georgia, Granada). Otherwise, the place name alone.
- **"Show place names" off:**
  - after a decision: "Next stop: somewhere new"
  - before a decision: "Somewhere we both dream of"

### Voice
- The couple speaking (we / us / our). The call to action is the couple inviting their friends.

## 3. Globe

- **Land data must cover the whole planet,** both hemispheres. Every marker must sit on or near visible land, never floating on an empty ocean where a continent should be. This is a bug fix and blocks sharing until done.
- **Markers:**
  - ★ Been together, ◉ To show each other, ○ Someday, as in-app (v7)
  - no outline shape, no legend
- **One label only:** the place named in the highlight line (the next stop, or the dream), placed beside its marker.
  - That marker is slightly larger and glows.
  - With "Show place names" off: no label; the marker still glows.
  - The label must not overlap other markers or text.
- **Dense clusters:** where five or more stars sit within about 40 px of each other, reduce their glow by half, so they read as separate stars rather than one blob.
- **Framing:** the globe faces the middle of the couple's places, zoomed so they all fit with a margin (v8). In the video, this is the frame the loop starts and ends on.

## 4. Video (the default share format)

- **Format:** MP4 (H.264), made on the phone from a canvas animation with the browser's video encoder. It must not screen-record and must not send anything to a server.
- **Size:** Story 1080 × 1920; Post 1080 × 1350.
- **Length and loop:** 8 seconds, looping seamlessly.
  - 0–8 s: the globe makes one slow, full turn and returns exactly to its starting frame, so the loop has no visible jump.
  - Markers stay fixed to the globe as it turns.
  - The labelled marker's glow pulses gently, about once every 2 seconds.
  - All text is fixed and visible from the first frame. No text animates in, because people often see a story only for a moment.
- **No sound.**
- **Frame rate:** 30 fps.
- **Fallback:** if the phone can't make video, the share sheet offers only Image, with no error message.

## 5. Still image (the alternative)

- Same layout and copy as the video's first frame.
- Used for "Save image", and for "Share now" when Image is selected or video isn't available.

## 6. Share sheet changes

- **Format choice:** add a **Video / Image** choice above the Story / Post choice. Video is selected by default when supported.
- **Previews:** the Video preview plays the loop, muted.
- **Buttons:**
  - **Share now** shares the selected format.
  - **Save image** becomes **Save** and saves the selected format.
- **"Show our names" off:** the byline is removed.

## 7. Safe area and sizes

- **Story:** all content between y = 250 and y = 1670.
- **Post:** same order, globe about 560 px across, margins of at least 60 px.
- **Text size:** no text smaller than 22 px on the 1080-wide canvas.

## 8. Acceptance

- **Content:** the shared post shows, in order:
  1. "This is our world"
  2. the byline
  3. the globe
  4. the stats line
  5. the highlight line
  6. "Make yours · a 10-minute game for two"
  7. the link
  
  No big number, legend, "places still waiting for us" or "What's waiting in yours?".
- **Stats line:** drops zero counts, and uses "1 place together" for a single place.
- **Highlight line:** matches the cases in section 2. Ambiguous names get their country ("Victoria, Canada").
- **Globe:**
  - draws land for the whole planet, with no marker on an empty sea where land should be
  - exactly one label, on the highlight place
  - dense clusters stay readable as separate stars
- **Video:**
  - 8-second MP4 that loops without a visible jump
  - made entirely on the phone
  - plays in Instagram Stories and WhatsApp
- **Share sheet:** offers Video and Image; Video is the default where supported; the image fallback works without errors.
- **Sizes:** all text at least 22 px and inside the safe area.
