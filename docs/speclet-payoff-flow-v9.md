# Speclet: payoff flow (v9)

Simplifies everything after the last reveal card into one payoff screen and one optional next step. Replaces the entry rules in v6 section 1 (the tappable number as the only way in) and the separate "This is our world" and "See poster" screens. The poster's content and drawing rules (v4, v7, v8) and the explore globe itself (v6 sections 2–4) are unchanged.

## Current flow (to remove)

1. Reveal ends → "This is our world" screen
2. "See poster" button → poster screen with Story and Post options
3. Hidden tap on the big number → explore globe with Spin

## New flow

1. **Last reveal card** → the screen dims → **"This is our world"** → the poster builds in place. There is no separate screen and no button in between.
2. **Poster screen** with two labelled buttons: **Share** and **Where to first? →**
3. **Explore globe** (optional), ready to spin.

## 1. The poster reveal (replaces the "This is our world" screen and "See poster")

After the partner taps past the last reveal card, the sequence plays by itself:

| Time | What happens |
|---|---|
| 0–0.8 s | The screen dims to the night background. |
| 0.8–2.6 s | "This is our world" fades in, centred, in large italic serif, holds, then fades out. |
| 2.6–3.6 s | The two small globes ("Unnati's world", "Surya's world") fade in at the top with their silver shapes and markers. |
| 3.6–5.6 s | The large globe fades in, the two small shapes appear to slide down into it, and the pink combined outline draws itself. Markers appear as their part of the outline draws. |
| 5.6–6.6 s | The names appear, then the hero number counts up from 0. |
| 6.6–7.4 s | The caption, legend, stats line and dream line fade in, followed by the two buttons. |

- **Skip:** a tap anywhere during the sequence jumps straight to the finished poster.
- **Reduced motion:** with the phone's reduce-motion setting on, show "This is our world" for one second, then fade straight to the finished poster.
- **Reopening a finished game** shows the finished poster with no sequence.

## 2. Poster screen

The poster itself is unchanged. Below it, two full-width buttons, stacked:

1. **Share** (pink, primary)
   - Opens a small bottom sheet with two choices: **Story** (1080 × 1920, selected by default) and **Post** (1080 × 1350), with a thumbnail of each.
   - One tap on **Share now** opens the phone's share sheet with the chosen image. "Save image" sits in the same sheet as a secondary option.
   - The hide-names option moves into this sheet, as a toggle.
2. **Where to first? →** (outlined, secondary)
   - Opens the explore globe.

**The hero number** stays tappable as a shortcut to the globe, with no hint text. Remove the "Tap to explore" hint from v6.

**Remove** the Story and Post options that currently sit on the poster screen itself.

**"Play again"** moves to a small text link at the very bottom of the screen.

**Nothing left to explore:** if the explore list is empty, hide "Where to first?" and the number is not tappable.

## 3. Explore globe, ready to play

Opened from "Where to first?" or the number:

- **Transition** (from v6): the large poster globe lifts into the 3D globe.
- **Rings pulse** as soon as it opens. **Spin** is the one primary button: "Spin to pick our next place".
- **Header:** back arrow, labelled "Our world", returns to the poster screen without replaying the build sequence.

**After a spin**, the place card shows "Luck says:" above the place, the usual card content (v6 section 3), and three buttons:

1. **Spin again**
2. **Share "Next stop"** (the image from v6 section 4)
3. **Back to our world**

Tapping a ring without spinning opens the same card with only previous and next arrows. Spin stays at the bottom of the screen.

## 4. Acceptance

- After the last reveal card, the poster builds with no extra tap, and no "See poster" button exists anywhere.
- The finished poster screen shows exactly two main buttons, "Share" and "Where to first? →", plus the "Play again" link.
- Share opens the format sheet with Story selected; one more tap opens the phone's share sheet.
- "Where to first?" opens the explore globe with Spin as the primary button.
- A tap during the build sequence skips to the finished poster. Reduced-motion users get the short version.
- Back from the globe returns to the finished poster without replaying the sequence.
- With an empty explore list, "Where to first?" is hidden and the number is not tappable.
