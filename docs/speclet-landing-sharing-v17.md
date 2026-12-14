# Speclet: landing and sharing polish (v17)

This speclet makes the following changes:
- In the app, the globe lands on the heart.
- The video is reframed so its first frame is its best.
- Markers in the video are larger.
- The shared post fills Instagram's safe area.
- The shared post speaks about the couple, not the product.
- Sharing carries the link for WhatsApp and X, with a link-sticker treatment for Instagram.

It changes v16 sections 2, 3 and 6, and v14 sections 1, 3, 6 and 7.

**Unchanged:**
- the order of the screens
- the choreography timings
- the rules for choosing the next stop
- the brand rule
- the story pack contents
- making the video in advance

## 1. The globe lands on the next stop (app)

**Landing frame:** at the end of the spin (v16 section 3), the globe must settle with the **heart fully visible**:
- at least 25% of the radius in from the edge
- in the upper two-thirds of the globe where possible

**Distant next stops** (for example, Auckland with the couple's places in India):
- Choose a centre point between the heart and the middle of the couple's other places, so that both the heart and most of the cluster are visible.
- Tilt the globe's axis as needed. Southern places must not sit on the lower edge.

**Label:** the place label sits beside the heart, on the side towards the globe's centre. It never goes past the globe's edge.

**Bug:** the current build ends facing India, with the next stop shown as an ordinary ◉ on the edge. **The next stop must always be drawn as the heart.** This applies:
- after the landing
- on every later visit to the screen
- in the list

## 2. Hero copy style (app)

- "places still to explore together": use **sentence case, regular sans, about 16 px**.
- Don't use spaced capitals.
- Keep it vertically centred against the number (v16).

**Marker consistency:** draw the ◉ marker the same way on the globe and in the legend: a pink ring with a **white** centre dot.

## 3. Shared post: content

### Highlight (replaces v16 section 6)

**Line 1:** sparkling heart + **Next stop: [place]**, in italic serif, pink.

**Line 2:** the **origin line**, the same wording as the app, in lowercase italic serif and cream:
- ○ that both partners dream of: **a dream we share**
- ◉: **Tara's to show Ravi**
- ○ that only one partner named: **on Tara's someday list**

**"Show our names" off:** line 2 for ◉ becomes **one of us is showing the other**, and for a one-partner ○ it becomes **on one of our someday lists**.

**"picked by Our World" is removed.**

### Footer (replaces the call to action and link)

- **Removed:** "Make yours · a 10-minute game for two".
- **New signature, centred at the bottom of the safe area:**
  - **Our World** in small italic serif, cream at 80% opacity
  - the link under it, in small monospace, pink at 85% opacity
- **Size:** at least 22 px at 1080 width, the v14 minimum. It should still read as a quiet signature, not an ad.

### Short domain (dependency)

- **Register a short domain** (for example, ourworld.love) and print that in the post.
- The link in a video can't be tapped, so it must be easy to read and type.
- Until the domain exists, print the current URL in the same signature style.

## 4. Shared post: the video

### Framing and loop

- **The first and last frame is the landing frame from section 1:** heart and cluster visible, heart above the lower third.
  - The loop starts and ends on this frame.
  - The 8-second loop is still one full turn.
- **Slow down near the heart:** the globe turns more slowly for about 1.5 seconds around the landing frame (ease out, then ease in), so the heart and its label are on screen for about 3 seconds of the 8.
- **Fixed label while the heart is hidden:** while the heart is behind the globe, show a small fixed "♥ [place]" note beside the globe, in the label style. It fades in and out with the heart's visibility.
- **Thumbnail:** the first frame must work as a still. It is what appears in WhatsApp previews and story thumbnails.

### Layout: fill the safe area (at 1080 × 1920; scale proportionally at 720)

**Safe area:** y = 250 to y = 1670.
- Instagram's own interface covers the bands above and below it.
- Those bands hold only the background and stars. No content goes there.
- **The content must fill the whole safe area.** The title starts at the top edge and the signature ends at the bottom edge.

**From top to bottom:**

| Element | Position (y) | Size |
|---|---|---|
| Title "This is Our World" | starts at 250 | about 100 px italic serif |
| Byline | directly below the title | about 47 px |
| Globe | starts about 200 px below the top of the safe area | **about 76% of the canvas width (about 820 px across)** |
| Stats line | about 22 px below the globe | about 35 px, bold, one line, each count led by its marker |
| Highlight | about 30 px below the stats line | line 1 about 66 px, line 2 about 47 px |
| Signature | its bottom edge at 1670 | "Our World" about 39 px, link about 30 px |

**Why the globe is 76% of the width, not 85%:** at 85% the stats line, highlight and signature no longer fit inside the safe area. 76% is the largest size that fits.

**Marker sizes,** about 1.5–2 times their in-app size relative to the globe:
- ✦ about 26 px across
- ◉ and ○ rings about 22 px
- the heart about 40 px with its glow

**Gaps:** spread any leftover space evenly between the globe, the stats and highlight group, and the signature. Never leave it all as one gap at the bottom.

## 5. Sharing: carrying the link

The web share sheet can't tell which app the couple will pick, so every share does all of the following:

**1. Send a caption with the video.** Call the Web Share API with the video file and this text:
```
This is our world 💖 Next stop: Auckland, a dream we share.
Make yours: https://ourworld.love
```
- The next stop and origin line follow the same rules as the post.
- With "Show place names" off, use: `This is our world 💖 Make yours: https://ourworld.love`
- WhatsApp (Android) and X use this as the post text or caption, with a tappable link. Instagram ignores it.

**2. Copy the link to the clipboard.**
- Write the link to the clipboard in the same tap, **before** calling the share sheet.
- If the clipboard isn't available, skip this step without any message.

**3. Instagram hint.** The share sheet shows this line under the buttons:
> The link is copied when you share. On Instagram, paste it as a link sticker.

**4. Copy link button.**
- A secondary **Copy link** button sits under **Share Our World**.
- On tap, it briefly changes to **Copied**.

**Where the link goes:**
- to the landing page ("Our world is bigger than we think" and Start)
- no tracking parameters that identify the couple
- no names in the URL

**Testing:**
- **WhatsApp:** check the caption on Android and on iPhone.
- **X:** check that the text fills in.
- **If a target drops the caption,** don't add a workaround. Rely on the clipboard and the printed link.

## 6. Acceptance

- **App landing:** the globe always settles with the next stop's heart fully visible and away from the edge. Distant places such as Auckland are framed together with the main cluster.
- **Heart, never ◉:** the next stop is never drawn as an ordinary ◉, on any visit.
- **Hero copy:** reads "places still to explore together" in sentence case.
- **◉ markers:** match between the globe and the legend.
- **Shared post copy:**
  - the highlight is "♥ Next stop: [place]" plus the origin line
  - no "picked by Our World"
  - no "Make yours · a 10-minute game for two"
  - ends with the Our World signature and link
- **Safe area:**
  - all content sits between y = 250 and y = 1670
  - the title starts at the top edge and the signature ends at the bottom edge
  - there is no empty band larger than about 120 px inside the safe area
- **Video framing:**
  - the first and last frame show the heart above the lower third, with the cluster visible
  - the heart and label are visible for about 3 of the 8 seconds
  - a fixed "♥ [place]" note shows while the heart is hidden
- **Video sizes:**
  - the globe is about 76% of the width
  - markers, stats and highlight meet section 4
- **Caption:** WhatsApp (Android) and X receive the caption with a tappable link.
- **Clipboard:** every share copies the link, and Copy link works on its own.
- **Instagram hint:** the share sheet shows the link-sticker hint.
- **Privacy:** the link contains no names or identifiers.
