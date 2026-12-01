# Speclet: the final payoff (v12)

Defines everything after the last reveal card: the "This is our world" moment, the "Where to first?" secret picks, the reveal of the picks, the tie-break spin, and the poster.

**What it replaces:**
- v9 (payoff flow) in full
- v6 sections 1 and 4: entry to the explore globe, and spinning across all rings
- the voice rules in v10 section 1 and v11 section 1
- any "you" copy in v10 and v11 that conflicts with section 1 below

**What stays:** place states and markers (v7), the fitted view and nudging (v8), and the poster layout (v10 sections 2–7, with the copy changes below).

Reference mocks in `docs/mocks/`, with sample data and stand-in fonts:
- `17-world-two-parts.png`: "This is our world". Its title should read "This is our world" and its caption "places still waiting for us".
- `16b-pick.png`: secret pick
- `16c-handover.png`: handover
- `16d-match.png`: same pick
- `16e-different.png`: different picks
- `16f-decided.png`: the globe decides

The "you" wording in these mocks is outdated. Use the copy in this speclet.

## 1. Voice (applies to the whole app)

- **One voice:** the couple speaking together, as **we / us / our**. Every line should read as something the two of them would say.
- **Name a partner** when an instruction is for one person: "Sam, have you been to Kodaikanal with Ram?", "Ram, look away", "Ask Sam: …".
- **Never** "you / your" for the couple, except:
  - inside ask-your-partner prompts, which are questions one partner asks the other
  - the shared image footer, "What's waiting in yours?", which is the couple asking their friends
- **Never** "them / they" for the couple.

Lines to change wherever they appear:

| Old | New |
|---|---|
| This is your world | This is our world |
| Places you're yet to explore in each other's worlds | Places still waiting for us |
| Your world is forming / Your world: N places | Our world is forming / Our world: N places |
| Added to your places to explore | Added to our places to explore |
| You both dream of [place] | We both dream of [place] |
| A place you already share | A place we already share |

## 2. The sequence

1. Last reveal card → **the opening** (section 3, plays by itself)
2. **This is our world** (section 4), where the couple can explore and share
3. "Where to first?" → **first secret pick** → **handover** → **second secret pick** (section 5)
4. **Reveal of the picks** (section 6):
   - **same place:** match celebration
   - **different places:** "Two good ideas", then they choose one, or **the globe decides**
5. "Make our poster" → **poster screen** with "Next stop: [place]" (section 7)

## 3. The opening (replaces the v9 build sequence)

Plays automatically after the last reveal card. About 9 seconds.

| Time | What happens |
|---|---|
| 0–0.8 s | The screen dims to the night background. |
| 0.8–2.4 s | "This is our world" fades in, centred, in large italic serif, holds, then moves to its place at the top of the screen. |
| 2.4–4.0 s | Two small silver globes ("Ram's world", "Sam's world") appear, then slide together and merge into the large 3D globe. |
| 4.0–7.5 s | **The tour:** the globe turns once, slowly. Each marker lights up as it comes into view (★, ◉, ○), and the number counts up by one for each ◉ or ○. |
| 7.5–9.0 s | The globe settles facing the couple's world, fitted so every marker is visible (v8). The legend and the card (section 4) fade in. |

- A tap anywhere skips to the settled screen.
- With reduce-motion on, skip straight to the settled screen after a one-second fade.
- Reopening a finished game shows the settled screen, with no opening.

## 4. "This is our world" screen

The screen has two parts. See `17-world-two-parts.png`.

### Part 1: what we have
- **Header row:**
  - "This is our world" in italic serif, about 30 px, on the left
  - a round **share** button (the standard share symbol) on the right, on the same line (section 8)
- **The globe:**
  - 3D, as large as the space allows
  - shows **every** place with its state marker: ★ Been together, ◉ To show each other, ○ Someday
  - no outline shape on the globe
  - drag to rotate and pinch to zoom; it opens fitted to all markers
- **Tapping any marker** flies to it and opens the place card (v6 section 3): place, country, where it came from, its prompt, and previous and next arrows.
- **Legend**, directly under the globe: ★ BEEN TOGETHER · ◉ TO SHOW EACH OTHER · ○ SOMEDAY

### Part 2: what's next
- **A card** with a soft pink outline (about 35% opacity) and a faint pink fill, containing:
  - the number (◉ + ○ count), in large pink italic serif with glow
  - "PLACES STILL WAITING FOR US", in small spaced monospace
  - **Where to first?**: full-width pink button inside the card. It is the only primary button on the screen.

### States of the card
- **Before a decision:** as above.
- **After a decision** (section 6), for the rest of the session:
  - The card shows "Next stop: Kyoto" under the caption.
  - The button becomes **Make our poster**.
  - A small text link "Pick again" restarts the secret picks.
- **One place left:** the button reads **That's our next stop**. Tapping it skips the picks and goes straight to section 6's result with that place.
- **Nothing left to explore:** no card. Show "Every place, explored together" under the legend, and **Make our poster** as the button.

## 5. Secret picks

### Order
The partner who started the game picks second, so the invited partner gets the first pick.

### Pick screen (one per partner)
- **Top row:**
  - "SAM'S PICK" in small pink monospace, on the left
  - "RAM, LOOK AWAY" in small dim monospace, on the right
- **Small globe** showing only the ◉ and ○ places. The currently selected one is highlighted with rings.
- **Question:** *Where should we go first?*, in italic serif.
- **Scrolling list** of every place still waiting, in explore-list order (v3 R4). Each row shows:
  - a radio button
  - the place, in italic serif
  - the country, small
  - where it came from, small and dim, for example "We both dream of it" or "Where Ram was happiest as a kid"
- **Choosing:** tapping a ring on the globe also selects that place.
- **Button:** **Lock in Kyoto**. It's disabled until a place is chosen, and its label always names the chosen place.
- The second partner's screen must not show or hint at the first partner's pick.

### Handover screen (between the two picks)
- A tick mark, then "Sam's pick is locked" in italic serif.
- "Pass the phone to Ram. No peeking."
- **Button:** **I'm Ram, my turn**.

### Changing a pick
A pick can be changed until "Lock in" is tapped. After that, the only way back is "Pick again" from section 4, which restarts both picks.

## 6. Reveal of the picks

A short beat first: "Ready?" with a button **Show our picks**, so both look at the screen together.

### Same place: the hero match
- A single card glows, with expanding pink rings and a vibration. Its label reads "BOTH OF US PICKED".
- Hero line: **We both picked Kyoto**, in large pink italic serif with glow.
- Under it: "Our next stop. Without a word to each other."
- Prompt card: "ASK EACH OTHER" / "What's the first thing we'll do there?"
- **Button:** **Make our poster**.

### Different places
- Title: *Two good ideas*.
- Two cards side by side, labelled "SAM'S PICK" and "RAM'S PICK". Each card has a small text action, "Go with this one".
- Prompt card: "ASK EACH OTHER" / "Why that one first?"
- Line: "Can't agree? Let the globe settle it."
- **Button:** **Let the globe decide**.
- Tapping "Go with this one" on a card decides directly. The result screen then says "Next stop: Lisbon", with "We chose Sam's pick", and no spin.

### The globe decides
- The globe shows only the two picked places.
- It spins and slows over about 4 seconds, with the highlight moving between the two rings, and lands on one with the ring burst and vibration. The choice is 50/50.
- Eyebrow: "THE GLOBE HAS SPOKEN".
- Hero: **Next stop: Lisbon**.
- Under it: "Sam's pick. Kyoto can be the one after."
- **Button:** **Make our poster**.
- No re-spin from this screen. "Pick again" (section 4) is the way to redo it.

## 7. Poster screen

- Opened by **Make our poster**. It uses the v10 layout, in the "us" voice:
  - caption "PLACES STILL WAITING FOR US"
  - legend as in section 4
- **The highlight line** (replaces v10 section 5) becomes the decision:
  - same pick: "Next stop: Kyoto · we both picked it"
  - chosen together: "Next stop: Lisbon · we chose it together"
  - globe decided: "Next stop: Lisbon · the globe decided"
  - no decision yet (sharing from section 4 before picking): "We both dream of Kyoto", or "Waiting for us: [first explore-list place], [origin phrase]"
- **Controls:**
  - **Share** (primary): the format sheet (Story or Post image)
  - "← Our world" back link, top left
  - "Play again" as a small link
- Video sharing stays out of scope for now.

## 8. Share icon on "This is our world"

- Opens the same format sheet as the poster screen's Share button.
- Shares the poster image as it stands at that moment: with "Next stop" if a decision exists, otherwise with the highlight line.
- **Not asking twice:** if the couple has already shared in this session and then makes a decision, the poster screen's Share button reads **Share the update**.

## 9. What's removed

- The separate "This is our world" title screen, and "See poster".
- The explore globe as a separate destination behind "Where to first?". Its globe, marker cards and fitting rules now live on the "This is our world" screen.
- Spinning across all rings (v6 section 4). Spinning now happens only as the tie-break between two picks.
- The "Tap to explore" hint and the tappable number. "Where to first?" is the only way into the picks.

## 10. Nothing is saved

- Picks, decisions and "Next stop" last for the session only.
- Reopening a finished game shows "This is our world" before a decision.

## 11. Acceptance

- After the last reveal card, the opening plays: merge, then tour, then the number counting up. It settles on "This is our world" with no extra taps. A tap skips it, and reduce-motion shortens it.
- **"This is our world" screen:**
  - shows every place with the correct marker, and no outline
  - tapping any marker opens its card
  - the share button sits on the title row
  - "Where to first?" is the only primary button
- **Secret picks:**
  - the invited partner picks first
  - the second pick screen gives no hint of the first pick
  - "Lock in" names the chosen place
- **Reveal of the picks:**
  - same picks show the match celebration
  - different picks show both cards, "Go with this one" and "Let the globe decide"
  - the spin is 50/50 between the two picks only
- **Card states:** after a decision, the card shows "Next stop" and "Make our poster", and "Pick again" restarts both picks.
- **Poster highlight line:** matches one of the four cases in section 7.
- **Edge cases:**
  - one place left: no picks
  - nothing left: no card
  - "Just met": the flow works the same
- **Copy review:** no "you / your" for the couple outside prompts and the shared footer. No "them / they" for the couple.
