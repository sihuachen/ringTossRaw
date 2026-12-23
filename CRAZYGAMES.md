# CrazyGames Submission Guide — Night Market Ring Toss

Target: **CrazyGames Basic Launch** first (no SDK required, no ads in Basic), then upgrade to **Full Launch**
(SDK ads + monetization) once accepted. The game is already prepared for the Basic Launch upload.

## 1. Upload package

| Item | Path | Notes |
| --- | --- | --- |
| Game zip (root has `index.html`) | `submission/crazygames/ring-toss-crazygames.zip` | Single self-contained HTML, ~185 KB |
| Landscape cover 1920×1080 | `submission/crazygames/cover-landscape-1920x1080.png` | Required size |
| Portrait cover 800×1200 | `submission/crazygames/cover-portrait-800x1200.png` | Required size |
| Square cover 800×800 | `submission/crazygames/cover-square-800x800.png` | Required size |
| App icon 512×512 | `submission/crazygames/icon-512.png` | Optional / portal icon |
| Font licenses | `THIRD_PARTY_NOTICES.md`, `assets/fonts/OFL-*.txt` | SIL OFL 1.1 |
| Privacy notice | In-game `PRIVACY` button on home / pause / help | No accounts, no personal data |

### Submission metadata (copy-paste)

- **Title:** Night Market Ring Toss
- **Short description:** One prize, three rings — land the ring and make it stay in this 100-level night market ring toss challenge!
- **Long description:** Step up to 10 colourful night-market booths across 100 handcrafted levels. Each booth has a single glowing prize and only three rings: land your ring on the prize and keep it inside the dashed zone to win. Every level pushes the prize farther away — from Level 3 the prizes move, from Level 11 the table skids (watch the dashed landing ring and the solid resting ring), from Level 21 the prizes sway front-to-back and from Level 31 the wind pushes your throw. Clear a level with your first ring for 3 stars, second for 2 stars, third for 1 star. 10 chapters, 31 prizes, 300 stars to collect — and a slippery, windy Crown showdown at Level 100.
- **Categories:** Casual, Skill (optionally Arcade)
- **Tags / keywords:** ring toss, night market, casual, skill, precision, physics, 100 levels, stars, one target, mobile
- **Controls (desktop):** Mouse — click and drag anywhere to aim, release to throw; Esc = pause.
- **Controls (mobile):** Touch — drag anywhere to aim, release to throw; pause button top-left.
- **Supported devices:** Desktop (Chrome/Edge/Safari), mobile (portrait recommended), tablet. Mouse + touch.
- **Orientation:** Portrait (desktop shows the portrait stage centered with background around it).
- **Language:** English.
- **Age rating:** All ages / PEGI 12 compliant (no violence, no external links, no ads).
- **Third-party content:** None besides embedded OFL fonts.

## 2. CrazyGames requirements covered

| Requirement | Status |
| --- | --- |
| Total size ≤ 250 MB, file count ≤ 1500, initial ≤ 50 MB (≤ 20 MB for mobile home) | ✅ 1 file, ~185 KB, no external assets besides the CrazyGames SDK script |
| Relative paths only | ✅ Everything is inlined |
| Chrome / Edge / Safari, 4 GB Chromebook | ✅ Canvas 2D + DOM, lightweight |
| Mouse, keyboard and touch | ✅ Pointer events cover mouse + touch, Esc pauses |
| Portrait game allowed | ✅ 540×960 logical stage scales to any iframe, centered |
| Readable text at 800×450 iframe | ✅ UI text is ≥ 24 px logical (≈ 11.3 px at 800×450 scale 0.469); canvas labels replaced with icons/24 px text |
| Consistent physics across refresh rates | ✅ Fixed-timestep-independent physics with `dt` clamped to 0.05 s |
| English localization | ✅ All UI, levels, prizes, privacy in English |
| No custom fullscreen button | ✅ Portal provides fullscreen |
| No cross-promotion / external links | ✅ None |
| Privacy notice | ✅ In-game PRIVACY modal (local storage only; no accounts/personal data) |
| SDK basic integration | ✅ Loads `crazygames-sdk-v3.js`; calls `SDK.init()`, `loadingStart/Stop`, `gameplayStart/Stop`, respects `muteAudio` + settings listener |
| Full Launch: land in gameplay, ≤1 click | ✅ On `*.crazygames.com` the game skips the home menu and starts directly in the last played level (new players → Level 1). `?menu=1` forces the menu for debugging |
| Full Launch extras | ✅ `reportGameCompletedPercentage` (% cleared), `setGameContext/clearGameContext`, `happytime()` on Level 100. ⏳ Ads (midgame + rewarded) still to be added before Full Launch — intentionally absent in the Basic Launch build |

### SDK / portal behaviour

- Activated only on `*.crazygames.com` or with `?portal=crazygames` (local testing).
- `muteAudio` from the portal settings has priority over the in-game sound toggle (the game shows `SOUND: OFF` and ignores toggling while the portal mutes).
- Audio resumes after iOS interruptions on the next `touchend`/`click`.
- If the SDK is missing/blocked, the adapter fails silently and the game keeps working.

Local test URLs (preview server `http://localhost:8080`):

- Normal / itch / GitHub Pages mode: `http://localhost:8080/index.html`
- CrazyGames mode with local SDK: `http://localhost:8080/index.html?portal=crazygames&useLocalSdk=true`
- Forced mute + menu: `http://localhost:8080/index.html?portal=crazygames&useLocalSdk=true&muteAudio=true&menu=1`
- Dev shortcuts: `?unlock=all`, `&level=85`

## 3. Preview video (still to record)

CrazyGames requires a 15–20 s gameplay preview (<50 MB, no sound, 1080p landscape 16:9 **and** portrait 2:3,
starting from the static cover, no black bars/cursor/promotional text). This needs a real screen recording —
suggested shot list:

1. 0–2 s: cover art (landscape/portrait) fading into Level 1 gameplay.
2. 2–8 s: Level 3 moving prize — drag aim arc, release, first-ring 3★ result.
3. 8–12 s: Level 25/41 — moving + slippery table (LAND vs REST rings), ring slides onto target.
4. 12–17 s: Level 75/100 — wind + sway + slippery crown, big result / confetti.
5. 17–20 s: level-select grid scroll (100 levels, stars) → end on cover.

Record at 1080p in both orientations, mute audio, trim to ≤20 s. (Can be done with QuickTime/iMovie or any screen
recorder; ffmpeg is not installed in this workspace.)

## 4. How to submit

1. Open https://developer.crazygames.com/ and create a new game.
2. Upload `submission/crazygames/ring-toss-crazygames.zip` (or the `index.html` inside).
3. Fill in the metadata from section 1, pick **Casual** + **Skill**, portrait orientation, English.
4. Upload the three covers and icon (and preview video once recorded).
5. Use the portal **Preview tool** to play the game inside a real CrazyGames iframe; check desktop 800×450,
   907×510 and mobile sizes, the pause menu, and the result modal.
6. Submit for review — request **Basic Launch** first. Ads are disabled during Basic Launch and no ad UI is shown.
7. After acceptance and playtime data, implement SDK ads for **Full Launch**:
   - Midgame ad: call `SDK.ad.requestAd('midgame', {adStarted, adFinished, adError})` when transitioning to the next
     level after every 3rd cleared level (game already paused in the result modal; block buttons until callback).
   - Rewarded ad (optional): on "out of rings" offer a clearly optional, equal-weight "WATCH AD · +1 RING" button;
     grant a ring only on `adFinished`; on `adError` keep the retry flow and never reward. Mute audio in
     `adStarted`, unmute on finish/error.

## 5. Rebuild & retest

```bash
node build.mjs                     # rebuilds index.html from src/
python3 scripts/make-covers.py     # regenerates covers + icon (needs ImageMagick)
npm test                           # levels + portal adapter + game integration tests
```
