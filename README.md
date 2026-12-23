# Night Market Ring Toss · 100-Level H5 Game

A portrait H5 ring-toss game inspired by night-market stalls. **One prize per booth, three rings per level,
100 levels across 10 chapters.** Difficulty rises with every level: the prize sits farther away, starts
moving and swaying, the table gets slippery (your ring skids after landing), and wind pushes the ring sideways.

The whole game ships as a **single self-contained `index.html`** (≈185 KB, no dependencies, works offline).
It is **CrazyGames-ready**: optional SDK adapter (`src/portal.js`), direct-to-gameplay landing, portal mute
sync, progress/context reporting, in-game privacy notice, and cover art generated for submission.
Rings launch from the foreground at the bottom of the screen and arc up and away to the prize, so there is plenty
of room to aim. Each of the 10 chapters has its own full colour theme (sky, tablecloth, awning, lanterns, string
lights, bunting, ring and HUD accent).
All UI text is English, fonts are an embedded Latin subset (Baloo 2 + Lilita One), and every prize icon is
drawn with Canvas vector art (no emoji fonts required).

## Play now

- Workspace preview: `http://localhost:8080/index.html` (or open `index.html` directly)
- Artifact: `index.html` (single file, offline-capable)
- QA shortcuts: `index.html?unlock=all&level=85` unlocks all levels and jumps to a level.
- CrazyGames local mode (uses the SDK local environment): `index.html?portal=crazygames&useLocalSdk=true`
- CrazyGames submission assets: `submission/crazygames/` and the full checklist in `CRAZYGAMES.md`.

## How to play

1. **Drag to aim** — press and drag anywhere. Drag farther to throw farther; lean left/right to steer.
   The dotted arc previews the flight, the bright golden ring shows where your ring will come to rest.
2. **One target per booth** — each level has exactly one glowing `TARGET` with a dashed catch zone.
   If the ring comes to rest inside that zone, you win.
3. **Slippery tables (Chapter 5+)** — the ring skids after landing. Two markers appear while aiming:
   `LAND` (hollow, dashed) is where it touches down; `REST` (solid, bright) is where it stops.
   Aim short and let it slide on, or it slides right off the prize (`SLIPPED!`).
4. **Moving targets (Chapter 3+)** — prizes slide left and right (blue dashed zone). From Chapter 9, even
   levels also sway front-to-back (depth). From Chapter 7, some levels have wind (HUD shows direction and strength).
5. **Three rings per level** — clear with ring 1 for **3 stars**, ring 2 for **2 stars**, ring 3 for **1 star**.
   Run out of rings and the level fails; progress is saved in `localStorage` (`ring_toss_save_v1`).

> **Difficulty ramps from Level 3.** Levels 1–2 are static tutorials. From Level 3 every prize already moves
> sideways and the catch zone shrinks fast; the table starts skidding at Level 11, prizes sway front-to-back
> from Level 21, and wind joins from Level 31. Only 3 rings per level, so misses hurt.

## Difficulty curve (levels 1 → 100)

| Feature | Starts | Scaling |
| --- | --- | --- |
| Target distance | Level 1 | depth 0.40 → 0.92, fast ramp from Level 3 (0.46 at L3, 0.54 at L10, 0.73 at L41) |
| Lateral offset | Level 1 | ±0.10 → ±0.54 of table width |
| Catch tolerance | Level 1 | 1.22× → 0.60×; drops sharply right after the Level 1–2 tutorial |
| Moving target (left/right) | **Level 3 (every level)** | amplitude 0.05 → 0.27, speed 0.80 → 2.55 |
| Slippery table (skid) | **Level 11 (Chapter 2)** | slip 0 → 100%, friction k 18 → 2.0 (long skids) |
| Depth sway (front/back) | **Level 21 (Chapter 3, every level)** | amplitude 0.030 → 0.062, speed 0.65 → 1.05 |
| Wind (some levels) | **Level 31 (Chapter 4)** | up to 0.24, ~72–92% of levels by chapter |
| Ring count | all levels | **3 rings**: 1 ring = 3★, 2 rings = 2★, 3 rings = 1★ |

Level 90's target is the **Trophy**; level 100 is **Night Market King** with the **Crown** on an extremely
slippery, windy table where the target both sweeps sideways and sways in depth.

## Content

- **10 chapters × 10 levels** — Night Market Basics, Skewer Street, Fruit Stand, Toy Kingdom, Bubble Tea,
  General Store, Goldfish Booth, Trendy Market, Master's Booth, Night Market King. 100 unique level names.
- **31 prizes**, each level uses a unique target within its chapter: Milk Tea, Cola, Lemon Tea, Skewer,
  Tanghulu, Ice Cream, Lollipop, Watermelon, Strawberry, Popcorn, Donut, Cupcake, Chick, Duck, Frog, Bunny,
  Bear, Panda, Balloon, Soccer Ball, Goldfish, Robot, Toy Car, Dragon, Unicorn, Diamond, Trophy, Game Console,
  Phone, Red Packet, Crown.
- **Scene** — Canvas-drawn night market: stars, moon, skyline, string lights, lanterns, bunting flags, striped
  awning with a `RING TOSS` sign, perspective table with cloth, trim and a `RING IT TO WIN THE PRIZE` skirt.
  Each chapter has a distinct palette — crimson & gold, ember orange, tropical teal, candy pink, milk-tea caramel,
  market blue, ocean aqua, neon violet, master emerald, royal purple — applied to the scene, ring, HUD and select cards.
- **Feedback** — particle bursts, floating `FIRST TRY! / RINGED! / SLIPPED! / MISS`, screen shake, WebAudio
  synth SFX (mutable), confetti and animated stars on the result card, level select with 300 collectible stars.
- **Mobile-first** — 540×960 logical stage scaled to any viewport; touch, mouse and pointer events supported.

## Project layout

```
index.html                 # built single-file game (open / share / deploy as-is)
build.mjs                  # inlines styles, embedded fonts, levels, icons and engine into index.html
src/
  index.html               # page template (home, HUD, level select, pause/result/help modals)
  style.css                # English UI styles and animations
  levels.js                # 100-level single-target generator, difficulty curves, prize catalog, chapter themes
  portal.js                # CrazyGames SDK adapter (gameplay events, mute setting, progress, context)
  art.js                   # 31 Canvas vector prize icons
  game.js                  # rendering, aiming, flight + skid physics, state, HUD, save, audio
tests/
  levels.test.mjs          # data validation: one target, curves, bounds, physics reachability
  game.test.mjs            # full loop integration test in Node with DOM/Canvas stubs
  demo-inject.js           # local QA helper (auto-aim for screenshots; not in the build)
scripts/fetch-fonts.mjs    # downloads ASCII font subsets (Baloo 2, Lilita One)
scripts/make-covers.py     # generates CrazyGames covers (16:9, 2:3, 1:1) + 512 icon with ImageMagick
submission/crazygames/     # upload zip, covers, icon
CRAZYGAMES.md              # submission metadata, requirements mapping, QA & Full Launch steps
THIRD_PARTY_NOTICES.md     # SIL OFL 1.1 licenses for embedded fonts
assets/fonts/              # baloo2.woff2, lilita-one.woff2 (embedded at build time)
```

## Development

```bash
node build.mjs                # rebuild index.html from src/
npm run pack                  # refresh submission/crazygames/ring-toss-crazygames.zip
npm test                      # level data + portal adapter + game integration tests
node scripts/fetch-fonts.mjs  # re-download the English font subsets
python3 scripts/make-covers.py # regenerate CrazyGames covers + icon
python3 -m http.server 8080   # local preview
```

### Test coverage

- **Level data** (~3100 assertions): 100 sequential levels, 10 chapters, unique English names, exactly one
  target per level, 3 rings, 1/2-ring star thresholds, English goal text, table bounds, movement/sway amplitudes
  and speeds, feature gates (moving 21+, slip 41+, wind 61+, sway 81+), monotonic difficulty from Chapter 1 to 10,
  10 distinct prizes per chapter, 10 chapter colour themes, Trophy at 90 / Crown at 100, and physics reachability of every target
  (including wind shift and skid offset) so each level is clearable with one ring. Deterministic generation.
- **Portal adapter** (28 assertions): mocked CrazyGames SDK verifies init, loading/gameplay events, `muteAudio`
  + settings listener, progress clamping, game context and graceful fallback on non-CrazyGames hosts.
- **Game loop** (~2030 assertions): loads the real `levels.js + art.js + portal.js + game.js` with DOM/Canvas stubs and
  drives actual pointer events frame by frame. Automatically clears all **100 levels on the first ring
  (300/300 stars)**, and verifies star ratings (2★ / 1★), 3-miss failure, result buttons, the Level 3/11/21/31 difficulty schedule, `SLIPPED!` skid-off
  physics on a slippery level, landing vs rest positions, moving/swaying target prediction, wind, pause/resume/
  retry, level select + save restore + URL params, and English-only UI strings.
- UI text is ≥ 24 px logical so it stays ≥ 11 px in CrazyGames' smallest 800×450 iframe. Browser QA covered the home
screen, level select, gameplay HUD, aim preview, result modal, help/privacy modals, CrazyGames direct-landing mode
and `?muteAudio=true` portal sync.
  level 100 with all modifiers, result modals, help and pause panels.

## Save data

`localStorage` key `ring_toss_save_v1`: `{ unlocked, lastLevel, best: { [level]: { stars } }, muted }`.
Clear site data to reset progress.
