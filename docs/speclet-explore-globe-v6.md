# Speclet: explore globe and spin (v6)

Adds one new screen, reached from the poster. Builds on the PRD changes v3 (places to explore, R4), the question sets and speclets v4 and v5. Nothing else changes.

No logins, no server and no saved data: this screen works from the game already on the phone, as the rest of the app does.

## Flow

1. **Poster:** the big number ("11") is tappable.
2. **Explore globe:** a globe showing only the places still to explore.
3. **Place card:** tapping a ring opens the card for that place.
4. **Spin:** a button spins the globe and lets luck pick a place to visit next.

## 1. Entry from the poster

- The hero number on the poster screen is a button. A faint hint under the caption reads "Tap to explore".
- The hint is on screen only. It does not appear in the exported poster image.
- **Transition:** the flat chart on the poster tilts and becomes the globe, keeping the same view from above the North Pole, then eases into a slow spin. About one second.
- **When there's nothing to explore:** the number is not tappable and there is no hint.

## 2. Explore globe

- **Background:** full screen, the same dark night look as the poster.
- **The globe:** the faded dot map of the world on a 3D globe.
  - Drag to rotate, with inertia.
  - Pinch to zoom.
  - Slow idle spin until the first touch.
  - The original prototype is the reference for the feel of rotation and pulses: https://claude.ai/artifact/Y8W5CJjsevVpR2h3q7fqJA (use the Our World colours, not its gold).
- **Pins:**
  - Only places in the explore list are shown.
  - Each is a **hollow pink ring** that pulses gently. Places both partners dream of are slightly larger and brighter.
  - No visited places, no shape and no lines.
- **Header:**
  - The number and "places still to explore in each other's worlds", small, at the top.
  - Back arrow to the poster.
- **Bottom:** the **Spin** button (pink, full width): "Let luck pick our next place".
- **Far-south places** (outside the poster's map) appear normally on the globe.

## 3. Place card

Tapping a ring flies the globe to centre that place and slides up a card from the bottom.

- **Content:**
  - Place name, large italic serif.
  - Country, small spaced monospace.
  - Where it came from, from the question that produced it: "Where Ravi was happiest as a kid", "On Tara's wishlist", "You both dream of it". This needs a short origin phrase for each question in `question-sets-by-tenure.md`, written in the same plain style.
  - The ask-your-partner prompt for that question ("Ask Ravi: what did a perfect day there look like?"), using the same prompt the reveal showed.
  - Distance from the nearest place the couple has been together: "2,100 km from Goa".
- **Controls:**
  - Previous and next arrows step through the places in explore-list order (R4 in v3), flying the globe to each.
  - Swipe down or tap the globe to close.
- The card never shows the number of places either partner contributed, and never compares the partners.

## 4. Spin

- **Start:** tapping Spin closes any open card and spins the globe fast. It slows over about four seconds and settles with one ring centred.
- **Choosing the place:** pick evenly at random from the explore list. A place both partners dream of gets double weight.
- **Landing:**
  - The chosen ring pulses large, with the same pink ring burst and vibration as a match in the reveal.
  - The card opens with "Luck says:" above the place name.
- **Card buttons after a spin:**
  - **Spin again**: always available, unlimited.
  - **Share**: shares an image card.
- **Shared image:**
  - 1080 × 1350.
  - The globe centred on the place with its ring.
  - "Next stop: Kyoto", then the origin line ("You both dream of it").
  - The couple's names unless they chose to hide names on the poster.
  - The link and "What's waiting in yours?" at the bottom.
  - Never the prompt text.
- **One place in the list:** Spin still plays and lands on it.
- **Reduced motion:** with the phone's reduce-motion setting on, the spin becomes a short fade straight to the chosen place.

## 5. Acceptance

- Tapping the poster's number opens the explore globe; back returns to the poster.
- The globe shows exactly one ring per place in the explore list and nothing else.
- Every ring opens a card with place, country, origin line, prompt and distance. Previous and next follow the explore-list order.
- Spin always lands on a place in the list, gives dream-both places double weight, and can be repeated.
- The shared "Next stop" image never contains prompt text, and hides names when the poster's hide-names option is on.
- Holds at least 30 frames per second on a mid-range phone with 30 rings.
- Works offline; nothing is sent to a server.

## Not in this version

- Ticking places off ("We went").
- Saving the list for later, sync between phones, logins.
- Showing visited places on the globe.
- Tap-anywhere on the globe to name a place.
