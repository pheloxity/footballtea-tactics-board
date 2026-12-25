# Footballtea Tactics Board

An animated football / soccer tactics board by **Footballtea** (@FootballteaTactics).

*Tactics, served hot.*

Built for planning Footballtea breakdowns: drag players into shape, draw the
run or the pass, save keyframes, then press Play and watch the move happen.
Works in landscape 16:9 for long videos and portrait 9:16 for Shorts.

## Run it

No build step and no dependencies. Either:

- Open `index.html` in a browser, or
- Serve the folder with any static host, for example GitHub Pages:
  repository **Settings → Pages → Deploy from a branch**, then pick the
  branch and the root folder.

## Features

- Editable board title and subtitle, Footballtea navy/lime pitch with stripes,
  full pitch markings and watermark.
- Two teams of 11 draggable players (mouse and touch) plus a draggable ball.
- Formation presets for each team: 4-3-3, 4-2-3-1, 4-4-2, 3-5-2, 3-2-5 and
  5-3-2. The opponent is mirrored automatically.
- Click a player to edit their number and short label, and toggle a pulse
  highlight to draw the viewer's eye.
- Drawing tools: run arrows, dashed pass arrows, highlight zones, erase,
  undo and clear drawings.
- Toggleable five-lanes and thirds guides.
- Landscape 16:9 and portrait 9:16 orientation toggle. Players, ball,
  arrows, zones and keyframes keep their positions in both.
- Animation keyframes with smooth eased movement between frames, play/pause,
  stop, speed control and loop toggle. A demo is preloaded: a 4-3-3 morphing
  into a 3-2-5 in possession.
- Export the board as a PNG (2560×1440 landscape, 1440×2560 portrait) for
  thumbnails, posts or video frames.
- Export and import the whole project as JSON. The board also autosaves in
  the browser via `localStorage`.
- Responsive layout for phone and desktop.

## How to make an animated breakdown

1. Set the title and pick formations for both teams.
2. Drag players and the ball into the starting shape.
3. Click **Add frame from current positions**.
4. Move players into the next shape (or apply a new formation) and add
   another frame. Repeat for each step of the move.
5. Draw run/pass arrows and highlight zones to explain the space.
6. Press **Play**. Adjust speed, loop it, switch to portrait for a Short,
   then export a PNG of any frame you want to keep.

## Files

- `index.html` — page structure and controls
- `styles.css` — layout and Footballtea styling
- `app.js` — board rendering, dragging, drawing, animation and export
  (vanilla JavaScript, no external dependencies)

## Notes

- Player labels are short role tags such as `DM`, `LW` or `ST`. Edit them to
  names if you are breaking down a real team.
- Exported PNGs include the title, subtitle, pitch, drawings and watermark,
  so they are ready to drop into a video or post.
- Project JSON files can be shared and re-imported on another device.

Footballtea branding and code in this repository belong to the Footballtea
channel. Please ask before reusing the branding.
