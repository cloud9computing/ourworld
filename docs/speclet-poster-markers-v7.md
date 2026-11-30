# Speclet: poster markers, legend and one shape (v7)

Changes how places and shapes are drawn on the poster's three globes. Replaces the conflicting parts of speclet v4 (section 2.1 "Show the places still to explore", 2.3 labels) and v3 R5. Everything else on the poster stays as it is: names, hero number, caption, stats line, dream line, footer, formats, and the tap-to-explore behaviour from v6.

## 1. Place states

Every place in the game has exactly one state. The state decides its marker everywhere.

| State | Marker | A place is in this state when... |
|---|---|---|
| **Been together** | ★ solid four-point star | It is an Act 2 answer (shared memories, even if only one partner named it); or the other partner tapped "We've been together" on it in the reveal; or it came from the "places we've been" list; or both partners named it as a place they've been. |
| **One of you** | ◉ pink ring with a solid dot in the centre | It comes from one partner's past (Act 1, or the "places you love" list in "Just met") and the other partner tapped "Not yet". In "Just met", every place from one partner's world that the other didn't also name. |
| **Neither yet** | ○ empty pink ring | It is a dream (Act 3) and neither partner has been there. A dream that one partner has been to is **One of you** instead. |

- If a place qualifies for more than one state, the most explored one wins: Been together, then One of you, then Neither yet.
- Places within about 50 km of each other merge into one marker, taking the most explored state.

## 2. The hero number

- The hero number = the count of **One of you** places + **Neither yet** places, which is the number of rings on the large globe.
- This replaces any other count definition. It must always equal the ring count on the large globe, and the size of the explore list (v3 R4, v6).
- **Zero rings:** the v4 edge case still applies ("Every place, explored together").

## 3. One shape per globe, including dreams

Each globe has exactly one shape, joining every place in that world, dreams included. The joining rule is unchanged: one closed loop in the order places sit around the pole, with great-circle edges.

- **Small globe, "Unnati's world":** every place Unnati named (her past places, places shared with Surya, and her own dreams). Silver line, as now.
- **Small globe, "Surya's world":** the same for Surya.
- **Large globe:** every place in either world (the union of both). Pink line with glow and soft fill, as now.

**Remove:**
- the dashed ghost outline
- the dotted lines from rings to the shape
- any line or shape other than the one loop per globe

Because the large globe's places include every place from both small globes, its shape always contains both smaller ones.

## 4. Same markers on every globe

- The three markers (★ ◉ ○) are used on all three globes with the same shapes and the same meaning.
- On a small globe, a place's marker shows its state for the couple. A place Unnati and Surya have been to together is a star on both small globes and on the large one.
- **Colours:**
  - Stars: white with a pink glow.
  - Rings: pink.
  - Shape lines: silver on the small globes, pink on the large one.
- **Sizes:** markers on the small globes are scaled down in proportion to the globe, never below 6 px across on the 1080 px-wide poster.
- **Remove** the earlier "small pink ring around a silver dot" treatment on the small globes (v4 2.1).

## 5. Legend

- One line under the large globe, centred, in small spaced monospace, cream at about 70% opacity, using the real marker drawings in place of the characters:
  - ★ BEEN TOGETHER · ◉ ONE OF YOU · ○ NEITHER YET
- It is part of the exported poster image and appears in every format.
- It is placed between the large globe and the couple's names, with enough space that it doesn't crowd either.

## 6. Labels

- Label at most one place on the large globe: a **Been together** star, the one named in the most answers (ties: the earliest answer). No label if there are no stars.
- The label must not overlap any marker or other text. If no clear spot fits next to that star, show no label.
- No labels on the small globes.
- "Hide place names" removes the label (unchanged).

## 7. Dream-line wording

The dream line uses each question's origin phrase, which must read warmly, never as an absence. For example:

- "Unnati's best trip without Surya" → "where Unnati had her best trip"

Check every origin phrase in `question-sets-by-tenure.md` against this rule.

## 8. Explore globe (v6) follow-through

The explore globe keeps showing only the places still to explore, now drawn with their state markers: ◉ for One of you and ○ for Neither yet. The place card's origin line and the Spin weighting are unchanged.

## 9. Acceptance

- Every place has exactly one state, following the rules and priority in section 1.
- On every poster, the hero number equals the number of ◉ plus ○ markers on the large globe.
- Each globe draws exactly one closed shape; no dashed or dotted lines remain anywhere on the poster.
- The large globe's shape contains every place on both small globes.
- The same place shows the same marker on every globe it appears on.
- The legend appears in the exported image in every format.
- At most one label, and it never overlaps a marker or text.
- Tests with fixed data cover:
  - an Act 2 place named by only one partner (shows as a star)
  - a dream one partner has been to (shows as ◉)
  - two places within 50 km in different states (merge to the more explored one)
  - zero rings
  - a "Just met" game
