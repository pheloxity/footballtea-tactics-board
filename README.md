# Footballtea Manager — Tactics Board

A football / soccer manager game and animated tactics board by **Footballtea**
(@FootballteaTactics).

*Tactics, served hot.*

Create your club, pick a playing style, build tactics on the board, complete
challenges, play a league season against CPU managers, and compete with real
friends through share links, score codes and team codes.

Live demo: https://pheloxity.github.io/footballtea-tactics-board/

## Start here (beginners)

1. **My Club** — your manager home: level and XP, coins, league position,
   form, next fixture, one clear next best action, and season objectives with
   automatic coin/XP rewards. Name your manager and club, pick a badge
   colour, a playing style (High Press, Possession, Counter-Attack or Park
   the Bus) and a formation. The setup steps show exactly what to tap next.
2. **Matchday** — choose training, then play live minute by minute on the
   animated mini pitch (22 figures move with momentum, the ball attacks the
   right end on chances, and goals flash the scorer's name) with commentary
   and tactical decisions at half-time and around 65' (Push Forward, Sit
   Back, Fresh Legs, Keep Shape), or take the instant result. Results use your team rating, formation matchup, playing style
   matchup, training, decisions and your best challenge score, plus luck.
3. **Tactics** — the board. Follow the 5-step beginner guide, or tap a
   one-tap tactic (Pressing Trap, False 9, Overlap Overload, Counter-Attack,
   Park the Bus) and make it yours. Beginner mode hides advanced controls;
   Pro mode shows everything.
4. **Challenges** — six tactics challenges with a live 0–100 score and a
   checklist that ticks off as you build. Bronze 50+, Silver 70+, Gold 85+.
5. **Community** — compete with real friends (see below).
6. **League Table** — played, won, drawn, lost, goals and points for every
   club, including imported friends.

## Your squad, training and coins

- 11 fictional players with role, rating, pace, passing and defending, plus
  simple morale (Happy/OK/Low) and fatigue (Fresh/OK/Tired) labels.
- Team rating = squad average + style/formation fit + tactic level +
  challenge bonus + morale + fatigue + training. The breakdown is shown in
  My Club, so there are no hidden numbers.
- Before each match pick one training focus: Finishing, Pressing, Defending
  or Recovery. Matches raise fatigue and move morale; Recovery freshens a
  tired squad.
- Earn coins and manager XP from matches, objectives, trophies and new
  challenge best scores. Spend coins to upgrade players (+1 rating),
  unlock/upgrade playing styles, or sign transfers.
- **Transfer market:** six fictional targets with role, rating, stats and
  price. A signing replaces the weakest player in that role and their
  trade-in value lowers the price, so the squad always stays at 11. You
  cannot sell a player on their own. The market refreshes free after every
  match, or for 10 coins any time.
- **Records:** results history with scorers, your top scorers, and a
  trophies cabinet (first win, three wins in a row, gold challenge,
  champion/promoted, first signing, manager levels).
- No real money, no purchases, no gambling.

## Compete with other users

This is a static web app, so real multiplayer works through links and codes:

- **Share board link** — copies a link that opens your exact board.
- **Challenge invite link** — a friend opens straight into the challenge you
  picked.
- **Score codes** — after submitting a challenge score, copy your code and
  send it to a rival. They paste it in Community to see the head-to-head.
- **Team codes** — copy your club code or invite link. A friend imports your
  club, you join their league table, and they can play you head-to-head.
- **Result text** — ready to paste into YouTube comments to invite people to
  beat your score.

CPU managers are computer teams and are clearly labelled. There are no fake
online users or fake global scores. **Phase 2** (needs a backend server):
global accounts, online leagues and a public board gallery.

## Install it as an app

The board is an installable web app (PWA):

1. Open the live demo in Chrome or Edge on your phone or computer.
2. Tap **Install app** on the board, or use the browser menu's
   **Install app** / **Add to Home screen** option.
3. Footballtea gets its own icon and opens full-screen like a normal app.

After the first load it also works offline. Updates arrive automatically
when a new version is published to GitHub Pages.

## 3D players and animation

- **Player view** (Tactics tab): **3D players** is the default for new
  users — upright manager-game style figures with head, jersey and number,
  shorts, swinging legs and arms, ground shadows, and depth scaling
  (players on the far side look smaller, near side bigger). **Classic**
  switches back to simple round tokens. Your choice is remembered.
- Playback uses smooth easing with a slight per-player stagger, figures
  face their running direction with a leg-swing/body-bob run cycle, and
  the ball rolls with spin and a subtle trail. Shadows stretch with speed.
- **Timeline** slider scrubs the animation frame by frame; press Play to
  run from wherever you scrubbed to. **Camera follow ball** gently zooms
  and pans toward the ball while playing (dragging stays accurate, and
  stopping returns to the full pitch).
- Devices set to reduced motion get calmer bobbing and no camera movement.
- Honest note: the board view above is a polished 2.5D style built for a
  lightweight offline app, not true PES-quality realistic 3D models.

### True 3D sample

- Tap **Open True 3D sample** in the Tactics tab (or open `3d-sample.html`).
  This is genuine 3D: a raw WebGL scene with a perspective camera you can
  orbit by dragging, pinch/scroll zoom, and Broadcast / Top / Behind Goal
  camera presets.
- 22 low-poly 3D players (lime Footballtea vs coral opponents) with thicker
  tapered arms and legs, broader shoulders, chest band, collar, sleeve
  cuffs, side stripes, sock bands, varied hair (cap, mohawk, bald, bun),
  simple eyes on High graphics, and readable back numbers run a procedural
  run cycle while the 4-3-3 morphs into a 3-2-5 and the ball moves between
  the two holding midfielders, then out to the winger. Play/pause, speed,
  loop and a timeline scrubber are included.
- Stadium atmosphere: gradient sky, tiered stands with crowd speckle, roofs,
  FOOTBALLTEA / TACTICS SERVED HOT ad boards, floodlight pylons with glow,
  checker-mown grass with worn patches, net-grid goals, a larger patched
  ball, warm lighting, rim light, distance fog and soft fading shadows.
- **Graphics: High/Low** toggle (remembered). Low is the default on small
  screens or reduced-motion devices and lowers pixel ratio, crowd/shadow/
  sphere detail for smoother phone performance.
- No downloads or libraries: the 3D engine is hand-written in
  `3d-sample.js` and every texture (boards, numbers, crowd, glow) is
  generated on canvas at runtime, so the sample also works offline in the
  installed app.
- Honest note: these are low-poly procedural players, not PES-realistic
  models. If the sample feels good, the same engine can grow into the live
  match view without changing boards, saves or the manager game.

## Board features

- Two teams of 11 draggable players (mouse and touch) plus a draggable ball.
- Formation presets: 4-3-3, 4-2-3-1, 4-4-2, 3-5-2, 3-2-5, 5-3-2.
- Run arrows, dashed pass arrows, highlight zones, erase, undo, clear.
- Five-lanes and thirds guides toggle.
- Landscape 16:9 for long videos, portrait 9:16 for Shorts. Players, arrows,
  zones and frames keep their positions in both.
- Animation keyframes with eased, staggered movement, play/pause, stop,
  speed, loop, timeline scrubbing and optional camera follow.
  Demo preloaded: a 4-3-3 morphing into a 3-2-5.
- Click a player (Pro mode) to edit number, label and pulse highlight.
- Export PNG (2560×1440 landscape, 1440×2560 portrait), export/import
  project JSON, autosave in the browser.

## Run it locally

No build step and no dependencies. Open `index.html` in a browser, or serve
the folder with any static host, for example GitHub Pages:
repository **Settings → Pages → Deploy from a branch**, then pick the branch
and the root folder.

## Files

- `index.html` — page structure and controls
- `styles.css` — layout and Footballtea styling
- `app.js` — board, manager game, challenges and community codes
  (vanilla JavaScript, no external dependencies)
- `3d-sample.html` + `3d-sample.js` — true 3D WebGL sample (raw WebGL,
  procedural low-poly players, orbit camera)
- `manifest.webmanifest` and `service-worker.js` — installable app and
  offline support
- `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` — app icons

Footballtea branding and code in this repository belong to the Footballtea
channel. Please ask before reusing the branding.
