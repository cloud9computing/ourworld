# Speclet: poster layout, voice and in-app screen (v10)

Changes the layout and copy of the poster in two versions: the **shared image** (what gets posted) and the **in-app poster screen** (what the couple sees). Replaces the conflicting parts of v4 (2.2 text hierarchy), v7 (5 legend, 6 labels), v8 (section 4 outline rule) and v9 (section 2 buttons).

Unchanged:
- place states and markers (v7 sections 1–4)
- the fitted view, lens and nudging (v8 sections 1–3)
- the poster build sequence and explore globe (v9 sections 1 and 3)

Video export is out of scope and will be specified separately.

Reference mocks: `docs/mocks/14-poster-image.png` (shared image) and `docs/mocks/14-poster-screen.png` (in-app screen). Both use sample data and stand-in fonts.

## 1. Voice rule (applies to all copy, not just the poster)

| Where | Who is speaking | Pronouns | Example |
|---|---|---|---|
| App screens (onboarding, quiz, reveal, poster screen, explore globe) | The app, to the couple | you, your, you both | "Places you're yet to explore in each other's worlds" |
| Shared images and videos | The couple, to their friends | we, us, our | "Places still waiting for us" |
| Ask-your-partner prompts | The app, to one partner | Ask [name]: ... | "Ask Kabir: what did you notice that day?" |

- **Names are labels, not pronouns**, so "Aanya's world" works in both voices.
- **The footer of shared images**, "What's waiting in yours?", is the couple asking their friends, which fits the "we" voice.
- **Exception:** the landing headline, "Our world is bigger than we think", is deliberately in the couple's voice, because it's the line one partner says to the other.
- **Never use "them" or "they"** for the couple.

## 2. Layout, top to bottom (both versions)

All important content sits inside **y = 250 to 1670** on the 1080 × 1920 canvas. The top and bottom 250 px are covered by Instagram's interface, so they hold only background.

| # | Element | Notes |
|---|---|---|
| 1 | **Names** | "Aanya & Kabir", italic serif, about 92 px, pink ampersand. Shrinks to fit one line for long names. |
| 2 | **Two small globes** | About 200 px across each (about 60% of the earlier size), labelled "Aanya's world" and "Kabir's world" in dim italic serif, with a dim "+" between them. |
| 3 | **Large globe** | About 540 px across, with tick marks. Unchanged otherwise. |
| 4 | **Legend** | Directly under the large globe, small and faint (about 14 px monospace, 50% opacity), as a key to the picture. See section 4. |
| 5 | **Hero number** | Large pink italic serif with glow, about 150 px. |
| 6 | **Caption** | Two lines of spaced monospace, under the number. Wording differs by version (section 3). |
| 7 | **Highlight line** | Italic serif, one line. See section 5. |
| 8 | **Bottom** | Different per version (section 3). |

**Removed** from both versions:
- the stats line ("17 places between you · 12 countries")
- the separate "Ravi & Robin's world" title
- any text between the large globe and the number other than the legend

## 3. The two versions

### Shared image (Story 1080 × 1920; Post 1080 × 1350 drops the small globes)

- **Caption:** "PLACES STILL WAITING FOR US"
- **Highlight line:** in the "we" voice (section 5)
- **Bottom:** one quiet line: "What's waiting in yours?" in italic serif, followed by the link in small pink monospace. No pill border.
- **Nothing tappable or interactive** appears in the image.

### In-app poster screen

- **Caption:** "PLACES YOU'RE YET TO EXPLORE / IN EACH OTHER'S WORLDS" (two lines)
- **Number card:** the number and caption sit inside a softly outlined card (pink outline at about 35% opacity, very faint pink fill, rounded corners).
  - Inside the card, under the caption, is a pill button: **"Where to first? →"** (pink outline, pink text). It opens the explore globe (v9 section 3).
  - The whole card is tappable and does the same.
  - The card and the pill replace the separate "Where to first?" button from v9.
- **Highlight line:** in the "you" voice (section 5).
- **Bottom:**
  - One full-width pink **Share** button. It opens the format sheet from v9.
  - "Play again" stays as a small text link below it, inside the safe area.
- **No footer, no link, no "What's waiting in yours?"** on the in-app screen.
- **Nothing left to explore:** no card outline and no pill (the v4 "Every place, explored together" state).

## 4. Legend labels

| Marker | Shared image | In-app screen |
|---|---|---|
| ★ | BEEN TOGETHER | BEEN TOGETHER |
| ◉ | ONE OF US | ONE OF YOU |
| ○ | DREAMS | DREAMS |

"Dreams" replaces "Neither yet" everywhere, including the explore globe.

## 5. Highlight line (replaces the "Next:" dream line)

Before the couple has spun, the line is a highlight, not a decision, so it doesn't conflict with "Where to first?".

**Before a spin**
- **Shared dream** (a dream both named; the first in question order): "We both dream of Kyoto" on the image, "You both dream of Kyoto" in the app.
- **Otherwise**, the first place in the explore list (v3 R4 order) with its origin phrase: "Waiting for us: Chennai, where Kabir was happiest as a kid" on the image, "Waiting for you: ..." in the app.
- **Nothing left to explore:** leave the line out.

**After a spin** (in the explore globe), for the rest of the session:
- The line becomes "Next stop: Bali" in both versions. Images shared after the spin carry it.
- Each new spin replaces it. Nothing is saved: reopening the game shows the "before a spin" line again.

**Hide place names:** the line becomes "We have places waiting" on the image, or "You have places waiting" in the app, with no place named.

**Origin phrases:**
- Each question in `question-sets-by-tenure.md` needs one, written in both voices, and they still need to be added to that file.
- They must read warmly, never as an absence: "where Aanya had her best trip", not "Aanya's best trip without Kabir".

## 6. Label on the large globe

- At most one label, on a Been together star (rules in v7 section 6).
- The label sits right next to its star, joined by a short leader line (about 22 px). If no clear spot fits within 60 px, show no label.
- No labels on the small globes.

## 7. Outline shape (replaces v8 section 4)

Each world's shape **hugs its places**, curving inward between distant clusters, instead of a plain rubber band around them.

1. **Start** with the outer outline (convex hull) of the places' nudged positions.
2. **Dig in:** repeatedly take the longest edge. Find the inside place whose farther distance to the edge's two ends is smallest. If the edge length divided by that distance is at least **1.5**, insert the place into the outline between those two ends, as long as the two new edges don't cross any existing edge.
3. **Stop** when no edge qualifies.

Other rules:
- With 3 or fewer places, use the plain outline.
- Edges are still great-circle arcs, through the same projection and lens.
- Containment is no longer guaranteed: the large outline may not fully contain both small outlines. That's accepted.
- The 1.5 threshold should be tuned with real couples: lower hugs tighter, higher is smoother.

## 8. Acceptance

- Nothing important sits in the top or bottom 250 px of the 1080 × 1920 image or screen.
- Order on both versions: names, small globes, large globe, legend, number, caption, highlight line, bottom.
- **Shared image:**
  - has the "we" caption and legend
  - has the one-line footer with the link
  - has no card, pill or button
- **In-app screen:**
  - has the "you" caption and legend
  - has the number card with the "Where to first? →" pill, and tapping either opens the explore globe
  - has one Share button
  - has no footer or link
- **Copy review:**
  - no app screen uses "we/us" outside the landing headline
  - no shared image uses "you" outside the footer question
  - "them/they" never refers to the couple
  - "Neither yet" appears nowhere
- **Highlight line:**
  - shows the shared-dream form when there is one
  - becomes "Next stop: [place]" after a spin
  - goes back to the highlight when the game is reopened
- **Outlines:**
  - hug their places by the section 7 rule and never self-intersect
  - tests cover the India-heavy sample, a three-continent couple and a three-place world
