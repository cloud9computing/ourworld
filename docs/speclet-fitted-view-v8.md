# Speclet: fitted view, lens, nudging and outer outlines (v8)

Changes how the poster's three globes are framed and how each world's shape is drawn, so couples whose places cluster in one region (for example most places in India) get a readable poster. Replaces the projection and shape-joining rules in the PRD (section 8), v3 R5 and v7 section 3. The place states, markers, legend, labels, hero number and all text from v7 stay as they are.

Reference mock: `docs/mocks/12-poster-fit.png` (an India-heavy sample couple; made-up data, stand-in fonts).

## 1. Centre the view on the couple's world

- Use an **azimuthal equidistant** projection: a flat circular map, where distance and direction from the centre are true.
- **Centre point:** the visited place (Been together or One of you) with the smallest total great-circle distance to all the other visited places. Dreams are not used to choose the centre.
- North is up. The centre point sits at the middle of the globe frame.
- **All three globes** (the two small ones and the large one) use the same centre, lens strength and scale relative to their size, so they stay comparable.
- The "Seen from the North Pole" idea is retired. Nothing in the copy refers to the pole.

## 2. Zoom to fit, with a lens when needed

Let `ρ` be a place's angular distance from the centre, and `ρmax` the largest `ρ` among all places (dreams included), times 1.04 for margin. Each place is drawn at radius:

`r = 0.9 × R × f(ρ / ρmax)`, where `f(x) = (1 + k) × x / (1 + k × x)` and `R` is the globe's frame radius.

- `k = 0` is a plain zoom-to-fit. Larger `k` magnifies the middle and compresses the edges, like a lens. Every place stays inside the frame for any `k`.
- **Choosing k:**
  - Try `k` = 0, 0.5, 1, 1.5, 2, 2.5, 3 in turn.
  - Use the first value where no two markers on the large globe (1080 px poster) are closer than **26 px** centre to centre.
  - If none achieves it, use `k = 3`, the cap. A stronger lens makes the world map hard to recognise.
- **Land map:**
  - The faded land dots use the same projection and lens, so places and land stay aligned.
  - Use land data covering the whole globe, both hemispheres.
  - Fade the land toward the frame edge, as now.
- **Arcs:** the shape's edges between two places are great-circle arcs, sampled at about 12 points and passed through the same projection and lens.

## 3. Nudge overlapping markers

After the lens, push any markers closer than the minimum spacing apart:

- **Minimum spacing:** 26 px on the large globe; scaled in proportion on the small globes.
- **Method:** repeatedly push each overlapping pair apart along the line between them, up to 80 rounds, or until nothing overlaps.
- **Cap:** no marker moves more than 70% of the minimum spacing (about 18 px on the large globe) from its true position. Leftover overlap is accepted.
- **Shape follows:** the shape's corners use the nudged positions, so lines meet the markers.
- The existing rule still applies first: places within about 50 km merge into one marker.

## 4. Each world's shape is its outer outline (replaces the loop-around-the-pole rule)

- Each globe's shape is the **outer outline** of its places: the smallest convex shape that contains every place, like a rubber band around them. It's worked out from the places' nudged positions on that globe.
- Places inside the outline are not corners of the shape. They show only as markers.
- **Edges** between corners are great-circle arcs (section 2).
- **What each globe includes** (unchanged from v7):
  - small globes: that partner's places, dreams included
  - large globe: every place from both
- Because the large globe contains every place from both small globes, its outline always contains both smaller outlines.
- **Two places:** draw a line between them. **One place:** draw only its marker.
- **Styling** is unchanged: silver lines on the small globes, pink line with glow and soft fill on the large one.

## 5. Explore globe (v6)

- The 3D explore globe opens turned to face the same centre point, zoomed so all its rings fit.
- No lens is applied on the 3D globe. People can drag and pinch from there.

## 6. Acceptance

- **Centre:** the centre is the visited place with the smallest total distance to the others; dreams never move it.
- **Shared view:** all three globes share the same centre and lens.
- **Spacing:** on the sample India-heavy couple (`12-poster-fit`), every marker on the large globe is at least 20 px from every other, and no marker moves more than 18 px from its true position.
- **Fit:** every place, including far-off dreams such as Reykjavik and Bali, sits inside the frame.
- **Lens:** `k` never exceeds 3; a couple with well-spread places gets `k = 0`.
- **Outlines:** each shape is convex, and the large outline contains both small outlines.
- **Alignment:** land dots and markers line up; the same place is in the same relative spot on all three globes.
- **Tests with fixed data:**
  - an India-heavy couple
  - a couple spread across three continents
  - a single region (all places in one country)
  - one partner with only one place
  - a dream on the far side of the world from the centre
