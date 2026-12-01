# Speclet: payoff polish (v13)

Refines the final payoff after reviewing the live build. Builds on v12, the final payoff speclet, and wins where they conflict. Everything not mentioned here stays as built.

## 1. "This is our world": counts in the legend

- The legend shows a count for each kind of place:
  **★ 7 Been together · ◉ 6 To show each other · ○ 5 Someday**
  - Each count is the number of places in that state (v7 rules), after merging nearby places.
  - Counts use the legend's small monospace, slightly brighter than the label text.
- **Each legend item is a filter.**
  - Tapping one highlights only those markers on the globe, at full opacity, and dims the rest to about 25%. The tapped item gets a soft pink underline.
  - Tapping it again, or tapping another item, clears or switches the filter.
  - Only one filter at a time.
  - The filter is not kept when leaving the screen.
- **The hero card is unchanged:** the big number is ◉ + ○ (the "To show each other" and "Someday" counts added together), with "places still waiting for us" and the **Where to first?** button.
- **No other stats** are added to this screen.

## 2. Remove the in-app poster screen

- Delete the poster screen that "Make our poster" currently opens: names, small globes, globe, legend, number, next stop, Share, Play again.
- Replace "Make our poster" everywhere with **Share our next stop**. It opens the share sheet directly (section 5).
- **On the result screens** (same pick, chosen together, globe decided):
  - primary button: **Share our next stop**
  - secondary text link: "Back to our world"
- **On "This is our world" after a decision:** the card shows "Next stop: Marrakesh" under the caption, and its button becomes **Share our next stop**. "Pick again" stays as a small link.
- **The share icon** on "This is our world" opens the same share sheet.
- **"Play again"** stays in the footer of "This is our world", next to "Our list".

## 3. Match screen fixes

- **Card label:** "BOTH OF US PICKED" becomes **"OUR NEXT STOP"**.
- **Hero line:** unchanged, **We both picked Marrakesh**.
- **Subline:** "Our next stop. Without a word to each other." becomes **"Without a word to each other."**
- **The pink rings** sit only behind the card. They must not cross any text.
- **Globe behind the card:**
  - The 3D globe from "This is our world" sits behind the card, faded to about 40%.
  - As the screen opens, it turns and zooms in until the chosen place is centred behind the card, and the place's marker pulses.
  - About 1.5 seconds.
  - With reduce-motion on, show it already centred.
- **The same globe treatment** applies to the "chosen together" and "globe decided" result screens.

## 4. Shared image

### Before a decision (shared from the share icon)

Same as the current image, with these changes:
- **Remove the two small globes** and their labels. The merge is told in the app's opening animation.
- **The large globe grows** into the space they leave.
- **Order, top to bottom:**
  1. names
  2. globe
  3. legend with counts
  4. **11**
  5. "places still waiting for us"
  6. the highlight line ("We both dream of Kyoto"), if there is one
  7. footer

### After a decision: the next stop leads

Order, top to bottom:
1. **Names:** "Ravi & Tara", italic serif.
2. **Hero:** **Next stop: Marrakesh**, in large pink italic serif with glow. This is the biggest text on the image.
3. **Subline, by how it was decided:**
   - same pick: "We both picked it. Without a word."
   - chosen together: "We chose it together."
   - globe decided: "The globe decided."
4. **The globe,** turned so the chosen place is near the centre. That place's marker is larger and glows.
5. **Legend with counts,** small.
6. **Secondary line:** "11 places still waiting for us", in small monospace.
7. **Footer:** "What's waiting in yours?" and the link.

### Both versions

- **No outline shape on the globe** in the shared image, the same as the in-app globe. Markers only.
- **Fit the globe to the couple's places:** face the middle of all the places and zoom so every marker fits, with a margin (v8). No marker may sit on the edge of the globe.
- **One label only,** and only when "Show place names" is on: the chosen place after a decision, or the shared-star rule before one (v7). It must not overlap a marker or any other text.
- **The link** in the footer must be at least 22 px tall on the 1080 × 1920 image.
- **Everything important** stays inside y = 250 to 1670 on the story image.
- **Post format** (1080 × 1350): same content and order, with the globe smaller.

## 5. Share sheet

- **Unchanged:**
  - Story and Post previews, with Story selected by default
  - "Show our names" and "Show place names" switches
  - **Share now** and **Save image**
- **Previews** update straight away when a switch changes.
- **"Show place names" off:**
  - The hero becomes **"Next stop: somewhere new"**.
  - The highlight line before a decision becomes "Places still waiting for us", with no place named.
- **Not asking twice:** if the couple has already shared in this session and the image has changed since (for example, a decision was made), the share icon shows a small pink dot, and the sheet title reads "Share the update".

## 6. Optional copy (only if testing supports it)

After a decision, the secondary line can read "10 more after Marrakesh" in place of "11 places still waiting for us". Ship with "11 places still waiting for us" unless testing shows couples prefer the other.

## 7. Acceptance

- **Legend counts:** shown on "This is our world", and they add up correctly. ◉ + ○ always equals the hero number.
- **Filters:** tapping a legend item shows only those markers, tapping again shows all, and only one filter is active at a time.
- **No poster screen:**
  - no in-app poster screen remains
  - "Share our next stop" opens the share sheet directly from every result screen and from "This is our world"
- **Match screen:**
  - label "OUR NEXT STOP" and subline "Without a word to each other."
  - the rings never cross text
  - the globe turns to the chosen place behind the card
- **Shared image:**
  - no small globes and no outline
  - every marker fully inside the globe
  - at most one label, never overlapping
  - after a decision, "Next stop: [place]" is the largest text
  - before a decision, the number is
- **Share sheet:** turning off place names gives "Next stop: somewhere new".
- **Copy review:** no screen says "Make our poster", and no line repeats what the line above it just said.
