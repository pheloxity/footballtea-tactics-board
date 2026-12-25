(function () {
"use strict";

/* Footballtea Tactics Board
   Vanilla JS. Pitch coordinates are internal: x 0-100 (own goal to opponent
   goal), y 0-64 (touchline to touchline). Rendering maps those coordinates
   to landscape 16:9 or portrait 9:16, so every feature works in both. */

var STORAGE_KEY = "footballtea-tactics-board-v1";
var SVG_NS = "http://www.w3.org/2000/svg";

/* Formation presets: [x, y, number, label] for a team attacking left to right.
   The opponent is mirrored automatically. */
var FORMATIONS = {
  "4-3-3": [
    [8, 32, 1, "GK"], [22, 7, 3, "LB"], [17, 23, 4, "LCB"], [17, 41, 5, "RCB"],
    [22, 57, 2, "RB"], [34, 32, 6, "DM"], [43, 19, 8, "LCM"], [43, 45, 10, "RCM"],
    [58, 8, 11, "LW"], [62, 32, 9, "ST"], [58, 56, 7, "RW"]
  ],
  "4-2-3-1": [
    [8, 32, 1, "GK"], [22, 7, 3, "LB"], [17, 23, 4, "LCB"], [17, 41, 5, "RCB"],
    [22, 57, 2, "RB"], [33, 24, 6, "LDM"], [33, 40, 8, "RDM"], [50, 11, 11, "LAM"],
    [52, 32, 10, "CAM"], [50, 53, 7, "RAM"], [63, 32, 9, "ST"]
  ],
  "4-4-2": [
    [8, 32, 1, "GK"], [22, 7, 3, "LB"], [17, 23, 4, "LCB"], [17, 41, 5, "RCB"],
    [22, 57, 2, "RB"], [40, 8, 11, "LM"], [36, 24, 8, "LCM"], [36, 40, 6, "RCM"],
    [40, 56, 7, "RM"], [60, 24, 9, "LST"], [60, 40, 10, "RST"]
  ],
  "3-5-2": [
    [8, 32, 1, "GK"], [17, 16, 4, "LCB"], [15, 32, 5, "CB"], [17, 48, 3, "RCB"],
    [34, 6, 11, "LWB"], [34, 22, 6, "LDM"], [44, 32, 10, "CAM"], [34, 42, 8, "RDM"],
    [34, 58, 7, "RWB"], [60, 24, 9, "LST"], [60, 40, 10, "RST"]
  ],
  "3-2-5": [
    [10, 32, 1, "GK"], [24, 15, 4, "LCB"], [21, 32, 5, "CB"], [24, 49, 3, "RCB"],
    [38, 23, 6, "LDM"], [38, 41, 8, "RDM"], [60, 6, 11, "LW"], [56, 19, 10, "LAM"],
    [63, 32, 9, "ST"], [56, 45, 7, "RAM"], [60, 58, 2, "RW"]
  ],
  "5-3-2": [
    [8, 32, 1, "GK"], [24, 6, 3, "LWB"], [17, 18, 4, "LCB"], [15, 32, 5, "CB"],
    [17, 46, 2, "RCB"], [24, 58, 7, "RWB"], [38, 18, 8, "LCM"], [35, 32, 6, "DM"],
    [38, 46, 10, "RCM"], [60, 24, 9, "LST"], [60, 40, 11, "RST"]
  ]
};

function uid() {
  return "id-" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

function makeTeam(formationName, mirrored) {
  var preset = FORMATIONS[formationName];
  return {
    formation: formationName,
    players: preset.map(function (p) {
      return {
        id: uid(),
        x: mirrored ? 100 - p[0] : p[0],
        y: p[1],
        number: String(p[2]),
        label: p[3],
        highlight: false
      };
    })
  };
}

function captureFrame(state, name) {
  return {
    id: uid(),
    name: name,
    home: state.teams.home.players.map(function (p) { return { x: p.x, y: p.y }; }),
    away: state.teams.away.players.map(function (p) { return { x: p.x, y: p.y }; }),
    ball: { x: state.ball.x, y: state.ball.y }
  };
}

function demoState() {
  var state = {
    title: "Why the 4-3-3 becomes a 3-2-5",
    subtitle: "In possession: five lanes filled, two holding midfielders",
    orientation: "landscape",
    showGuides: true,
    teams: { home: makeTeam("4-3-3", false), away: makeTeam("4-4-2", true) },
    ball: { x: 36, y: 30 },
    drawings: [],
    frames: [],
    speed: 1,
    loop: true
  };
  state.frames.push(captureFrame(state, "Frame 1 - 4-3-3 shape"));
  /* Second frame: home morphs to 3-2-5, opponent drops a little, ball advances. */
  var shape = FORMATIONS["3-2-5"];
  state.teams.home.players.forEach(function (p, i) { p.x = shape[i][0]; p.y = shape[i][1]; });
  state.teams.away.players.forEach(function (p) { p.x = clamp(p.x + 3, 2, 98); });
  state.ball = { x: 54, y: 30 };
  state.frames.push(captureFrame(state, "Frame 2 - 3-2-5 in possession"));
  /* Start the board back at frame 1. */
  applyFramePositions(state, state.frames[0]);
  return state;
}

function applyFramePositions(state, frame) {
  frame.home.forEach(function (pos, i) {
    if (state.teams.home.players[i]) { state.teams.home.players[i].x = pos.x; state.teams.home.players[i].y = pos.y; }
  });
  frame.away.forEach(function (pos, i) {
    if (state.teams.away.players[i]) { state.teams.away.players[i].x = pos.x; state.teams.away.players[i].y = pos.y; }
  });
  state.ball.x = frame.ball.x;
  state.ball.y = frame.ball.y;
}

function isValidState(s) {
  if (!s || typeof s !== "object") return false;
  if (!s.teams || !s.teams.home || !s.teams.away) return false;
  var okTeam = function (t) {
    return t && Array.isArray(t.players) && t.players.length === 11 &&
      t.players.every(function (p) { return p && isFinite(p.x) && isFinite(p.y); });
  };
  if (!okTeam(s.teams.home) || !okTeam(s.teams.away)) return false;
  if (!s.ball || !isFinite(s.ball.x) || !isFinite(s.ball.y)) return false;
  if (!Array.isArray(s.drawings) || !Array.isArray(s.frames)) return false;
  return true;
}

function normaliseState(s) {
  var d = demoState();
  var out = {
    title: typeof s.title === "string" ? s.title.slice(0, 60) : d.title,
    subtitle: typeof s.subtitle === "string" ? s.subtitle.slice(0, 80) : d.subtitle,
    orientation: s.orientation === "portrait" ? "portrait" : "landscape",
    showGuides: !!s.showGuides,
    teams: s.teams,
    ball: { x: clamp(+s.ball.x, 0, 100), y: clamp(+s.ball.y, 0, 64) },
    drawings: s.drawings.filter(function (dr) {
      return dr && (dr.type === "run" || dr.type === "pass" || dr.type === "zone");
    }),
    frames: s.frames.filter(function (f) {
      return f && Array.isArray(f.home) && Array.isArray(f.away) && f.ball;
    }),
    speed: clamp(isFinite(+s.speed) ? +s.speed : 1, 0.4, 2.4),
    loop: !!s.loop
  };
  ["home", "away"].forEach(function (key) {
    if (!FORMATIONS[out.teams[key].formation]) out.teams[key].formation = key === "home" ? "4-3-3" : "4-4-2";
    out.teams[key].players.forEach(function (p) {
      p.id = p.id || uid();
      p.x = clamp(+p.x, 0, 100);
      p.y = clamp(+p.y, 0, 64);
      p.number = String(p.number == null ? "" : p.number).slice(0, 3);
      p.label = String(p.label == null ? "" : p.label).slice(0, 14);
      p.highlight = !!p.highlight;
    });
  });
  out.frames.forEach(function (f, i) { f.id = f.id || uid(); f.name = String(f.name || ("Frame " + (i + 1))).slice(0, 60); });
  out.drawings.forEach(function (dr) { dr.id = dr.id || uid(); });
  if (out.frames.length === 0) out.frames.push(captureFrame(out, "Frame 1"));
  return out;
}

/* ---------- App state ---------- */

var state;
try {
  var saved = window.localStorage.getItem(STORAGE_KEY);
  var parsed = saved ? JSON.parse(saved) : null;
  state = isValidState(parsed) ? normaliseState(parsed) : demoState();
} catch (e) {
  state = demoState();
}

var tool = "move";
var selected = null; /* {team, id} */
var undoHistory = []; /* not "history": window.history is read-only in browsers and strict mode would throw */
var drag = null; /* {kind:'player'|'ball'|'draw', ...} */
var previewDrawing = null;
var activeFrameIndex = 0;

var anim = { playing: false, raf: null, startedAt: 0, offset: 0, currentElapsed: 0, lastStep: 0 };

/* View preferences: 2.5D "3D players" renderer (default for new users) and
   camera follow. Stored separately from the board/manager saves so share
   links and templates never reset how a user likes to watch. A future true
   WebGL/Three.js phase can replace drawFigure3d() without touching state. */
var VIEW_PREFS_KEY = "footballtea-view-prefs-v1";
var viewPrefs = { playerStyle: "3d", cameraFollow: false };
try {
  var savedPrefs = JSON.parse(window.localStorage.getItem(VIEW_PREFS_KEY) || "null");
  if (savedPrefs && typeof savedPrefs === "object") {
    if (savedPrefs.playerStyle === "classic" || savedPrefs.playerStyle === "3d") {
      viewPrefs.playerStyle = savedPrefs.playerStyle;
    }
    viewPrefs.cameraFollow = !!savedPrefs.cameraFollow;
  }
} catch (e) { /* defaults: 3D players, camera off */ }
function saveViewPrefs() {
  try { window.localStorage.setItem(VIEW_PREFS_KEY, JSON.stringify(viewPrefs)); } catch (e) {}
}
var REDUCED_MOTION = !!(window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/* Per-player motion derived during playback/scrubbing: velocity, facing,
   run-cycle phase. Keyed "team:id". Ball spin/trail tracked alongside. */
var motionState = {};
var prevScreenPos = {};
var ballMotion = { spin: 0, speed: 0, trail: [] };
var cameraState = { scale: 1, cx: 0, cy: 0 };
function motionFor(teamKey, player) {
  var key = teamKey + ":" + player.id;
  if (!motionState[key]) motionState[key] = { speed: 0, facing: teamKey === "home" ? 1 : -1, phase: 0, moving: false };
  return motionState[key];
}
function resetMotion() {
  motionState = {};
  prevScreenPos = {};
  ballMotion = { spin: 0, speed: 0, trail: [] };
  cameraState = { scale: 1, cx: 0, cy: 0 };
}

var svg = document.getElementById("board");
var stage = document.getElementById("stage");
var statusEl = document.getElementById("status");

function setStatus(msg) { statusEl.textContent = msg; }

function save() {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
}

function pushHistory() {
  undoHistory.push(JSON.stringify(state));
  if (undoHistory.length > 60) undoHistory.shift();
}

/* ---------- Geometry ---------- */

function geom() {
  if (state.orientation === "portrait") {
    return { W: 720, H: 1280, pitch: { x: 52, y: 200, w: 616, h: 1004 }, playerR: 26 };
  }
  return { W: 1280, H: 720, pitch: { x: 56, y: 134, w: 1168, h: 528 }, playerR: 27 };
}

function toScreen(x, y) {
  var g = geom(), p = g.pitch;
  if (state.orientation === "portrait") {
    return { x: p.x + (y / 64) * p.w, y: p.y + p.h - (x / 100) * p.h };
  }
  return { x: p.x + (x / 100) * p.w, y: p.y + (y / 64) * p.h };
}

function fromScreen(sx, sy) {
  var g = geom(), p = g.pitch, x, y;
  if (state.orientation === "portrait") {
    y = ((sx - p.x) / p.w) * 64;
    x = ((p.y + p.h - sy) / p.h) * 100;
  } else {
    x = ((sx - p.x) / p.w) * 100;
    y = ((sy - p.y) / p.h) * 64;
  }
  return { x: clamp(x, 0, 100), y: clamp(y, 0, 64) };
}

function pointerToPitch(evt) {
  var rect = svg.getBoundingClientRect();
  var g = geom(), p = g.pitch;
  var sx = ((evt.clientX - rect.left) / rect.width) * g.W;
  var sy = ((evt.clientY - rect.top) / rect.height) * g.H;
  if (cameraState.scale !== 1) {
    /* Undo the camera-follow transform so dragging stays accurate. */
    var tx = p.x + p.w / 2, ty = p.y + p.h / 2;
    sx = cameraState.cx + (sx - tx) / cameraState.scale;
    sy = cameraState.cy + (sy - ty) / cameraState.scale;
  }
  return fromScreen(sx, sy);
}

/* ---------- SVG helpers ---------- */

function el(name, attrs, parent) {
  var node = document.createElementNS(SVG_NS, name);
  if (attrs) {
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
  }
  if (parent) parent.appendChild(node);
  return node;
}

function textEl(parent, x, y, str, attrs) {
  var t = el("text", attrs || {}, parent);
  t.setAttribute("x", x);
  t.setAttribute("y", y);
  t.textContent = str;
  return t;
}

function lineInternal(parent, x1, y1, x2, y2, attrs) {
  var a = toScreen(x1, y1), b = toScreen(x2, y2);
  var l = el("line", attrs || {}, parent);
  l.setAttribute("x1", a.x); l.setAttribute("y1", a.y);
  l.setAttribute("x2", b.x); l.setAttribute("y2", b.y);
  return l;
}

function rectInternal(parent, x, y, w, h, attrs) {
  var a = toScreen(x, y), b = toScreen(x + w, y + h);
  var r = el("rect", attrs || {}, parent);
  r.setAttribute("x", Math.min(a.x, b.x));
  r.setAttribute("y", Math.min(a.y, b.y));
  r.setAttribute("width", Math.abs(b.x - a.x));
  r.setAttribute("height", Math.abs(b.y - a.y));
  return r;
}

function fitFontSize(str, base, maxWidth) {
  if (!str) return base;
  var est = str.length * base * 0.58;
  return est > maxWidth ? Math.max(20, Math.floor(base * maxWidth / est)) : base;
}

/* ---------- Rendering ---------- */

function updateCamera(pitch) {
  var wantFollow = viewPrefs.cameraFollow && anim.playing && !REDUCED_MOTION;
  if (!wantFollow) {
    if (!anim.playing) cameraState = { scale: 1, cx: 0, cy: 0 };
    return;
  }
  var bs = toScreen(state.ball.x, state.ball.y);
  var targetScale = 1.18;
  if (cameraState.scale === 1) { cameraState.cx = bs.x; cameraState.cy = bs.y; }
  cameraState.scale += (targetScale - cameraState.scale) * 0.06;
  cameraState.cx += (bs.x - cameraState.cx) * 0.08;
  cameraState.cy += (bs.y - cameraState.cy) * 0.08;
  /* Keep the zoomed view mostly over the pitch. */
  var halfW = pitch.w / (2 * cameraState.scale), halfH = pitch.h / (2 * cameraState.scale);
  cameraState.cx = clamp(cameraState.cx, pitch.x + halfW * 0.55, pitch.x + pitch.w - halfW * 0.55);
  cameraState.cy = clamp(cameraState.cy, pitch.y + halfH * 0.55, pitch.y + pitch.h - halfH * 0.55);
}

function render() {
  var g = geom(), p = g.pitch;
  var portrait = state.orientation === "portrait";
  svg.setAttribute("viewBox", "0 0 " + g.W + " " + g.H);
  svg.setAttribute("class", (tool === "move" ? "" : "drawing"));
  while (svg.firstChild) svg.removeChild(svg.firstChild);

  var defs = el("defs", null, svg);
  var grad = el("linearGradient", { id: "bgGrad", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
  el("stop", { offset: "0%", "stop-color": "#0b2440" }, grad);
  el("stop", { offset: "100%", "stop-color": "#07182b" }, grad);
  [["arrowRun", "#b6f09c"], ["arrowPass", "#ffffff"]].forEach(function (m) {
    var marker = el("marker", {
      id: m[0], viewBox: "0 0 10 10", refX: "8", refY: "5",
      markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse"
    }, defs);
    el("path", { d: "M 0 0 L 10 5 L 0 10 z", fill: m[1] }, marker);
  });

  el("rect", { x: 0, y: 0, width: g.W, height: g.H, fill: "url(#bgGrad)" }, svg);

  /* Header: title, subtitle, watermark */
  var margin = p.x;
  var titleSize = fitFontSize(state.title, portrait ? 46 : 48, g.W - margin * 2 - (portrait ? 0 : 230));
  textEl(svg, margin, portrait ? 78 : 64, state.title || "Footballtea Tactics Board", {
    fill: "#f4f8fb", "font-size": titleSize, "font-weight": "800",
    "font-family": "'Segoe UI', system-ui, Arial, sans-serif"
  });
  var subSize = fitFontSize(state.subtitle, 26, g.W - margin * 2);
  if (state.subtitle) {
    textEl(svg, margin, portrait ? 124 : 104, state.subtitle, {
      fill: "#a9bfd3", "font-size": subSize,
      "font-family": "'Segoe UI', system-ui, Arial, sans-serif"
    });
  }
  var wmX = g.W - margin;
  var wmY = portrait ? 168 : 58;
  var wm = textEl(svg, wmX, wmY, "Footballtea", {
    fill: "#b6f09c", "font-size": portrait ? 30 : 32, "font-weight": "800", "text-anchor": "end",
    "font-family": "'Segoe UI', system-ui, Arial, sans-serif"
  });
  wm.setAttribute("opacity", "0.95");
  textEl(svg, wmX, wmY + 30, "Tactics, served hot", {
    fill: "#a9bfd3", "font-size": 19, "text-anchor": "end",
    "font-family": "'Segoe UI', system-ui, Arial, sans-serif"
  });

  /* Pitch (camera-follow transform is applied to this layer only) */
  var pitchGroup = el("g", { "class": "camera-layer" }, svg);
  updateCamera(p);
  if (cameraState.scale !== 1) {
    var camTx = p.x + p.w / 2, camTy = p.y + p.h / 2;
    pitchGroup.setAttribute("transform",
      "translate(" + camTx + " " + camTy + ") scale(" + cameraState.scale.toFixed(3) +
      ") translate(" + (-cameraState.cx) + " " + (-cameraState.cy) + ")");
  }
  pitchGroup.setAttribute("data-camera-scale", cameraState.scale.toFixed(3));
  el("rect", {
    x: p.x, y: p.y, width: p.w, height: p.h, rx: 18,
    fill: "#0b2f4a", stroke: "#b6f09c", "stroke-width": 3
  }, pitchGroup);
  var clipId = "pitchClip";
  var clip = el("clipPath", { id: clipId }, defs);
  el("rect", { x: p.x, y: p.y, width: p.w, height: p.h, rx: 18 }, clip);
  var inner = el("g", { "clip-path": "url(#" + clipId + ")" }, pitchGroup);

  for (var i = 0; i < 10; i += 2) {
    rectInternal(inner, i * 10, 0, 10, 64, { fill: "rgba(182,240,156,0.07)" });
  }

  if (state.showGuides) {
    [12.8, 25.6, 38.4, 51.2].forEach(function (y) {
      lineInternal(inner, 0, y, 100, y, {
        stroke: "#b6f09c", "stroke-width": 1.6, "stroke-dasharray": "7 8", opacity: 0.45
      });
    });
    [33.33, 66.67].forEach(function (x) {
      lineInternal(inner, x, 0, x, 64, {
        stroke: "#ffd166", "stroke-width": 1.6, "stroke-dasharray": "7 8", opacity: 0.5
      });
    });
  }

  var lineAttrs = { stroke: "rgba(244,248,251,0.88)", "stroke-width": 2.6, fill: "none" };
  lineInternal(inner, 50, 0, 50, 64, lineAttrs);
  rectInternal(inner, 0, 11.85, 16.5, 40.3, lineAttrs);
  rectInternal(inner, 83.5, 11.85, 16.5, 40.3, lineAttrs);
  rectInternal(inner, 0, 22.85, 5.5, 18.3, lineAttrs);
  rectInternal(inner, 94.5, 22.85, 5.5, 18.3, lineAttrs);
  var centre = toScreen(50, 32);
  var rxC = portrait ? (9.15 / 64) * p.w : (9.15 / 100) * p.w;
  var ryC = portrait ? (9.15 / 100) * p.h : (9.15 / 64) * p.h;
  el("ellipse", {
    cx: centre.x, cy: centre.y, rx: rxC, ry: ryC,
    stroke: "rgba(244,248,251,0.88)", "stroke-width": 2.6, fill: "none"
  }, inner);
  [[50, 32], [11, 32], [89, 32]].forEach(function (pt) {
    var s = toScreen(pt[0], pt[1]);
    el("circle", { cx: s.x, cy: s.y, r: 4.5, fill: "rgba(244,248,251,0.9)" }, inner);
  });

  /* Drawings: zones first, then arrows */
  var allDrawings = state.drawings.concat(previewDrawing ? [previewDrawing] : []);
  allDrawings.filter(function (d) { return d.type === "zone"; }).forEach(function (d) {
    drawZone(inner, d);
  });
  allDrawings.filter(function (d) { return d.type !== "zone"; }).forEach(function (d) {
    drawArrow(inner, d);
  });

  /* Players sorted by screen depth so nearer figures overlap farther ones */
  drawPlayers(inner);

  /* Ball trail (fading ghosts of recent positions while it rolls) */
  ballMotion.trail.forEach(function (pt, i) {
    var ts = toScreen(pt.x, pt.y);
    el("circle", {
      cx: ts.x, cy: ts.y, r: 5 + i * 0.8, fill: "#ffffff",
      opacity: (0.05 + i * 0.025).toFixed(3), "class": "ball-trail"
    }, inner);
  });

  /* Ball: ground shadow, spinning panels, highlight */
  var bs = toScreen(state.ball.x, state.ball.y);
  var ballG = el("g", {
    "class": "ball", "data-kind": "ball",
    "data-spin": Math.round(ballMotion.spin),
    "data-speed": ballMotion.speed.toFixed(2)
  }, inner);
  el("ellipse", {
    cx: bs.x, cy: bs.y + 13, rx: 13 + Math.min(ballMotion.speed * 1.6, 12), ry: 5,
    fill: "rgba(0,0,0,0.38)", "class": "figure-shadow"
  }, ballG);
  el("circle", { cx: bs.x, cy: bs.y, r: 14, fill: "#ffffff", stroke: "#07182b", "stroke-width": 2.5 }, ballG);
  var panels = el("g", {
    transform: "rotate(" + ballMotion.spin.toFixed(1) + " " + bs.x + " " + bs.y + ")",
    "class": "ball-panels"
  }, ballG);
  el("circle", { cx: bs.x, cy: bs.y, r: 4.6, fill: "#07182b" }, panels);
  [[-8, -6], [8, -6], [-8, 7], [8, 7], [0, -11], [0, 11]].forEach(function (o) {
    el("circle", { cx: bs.x + o[0], cy: bs.y + o[1], r: 2.4, fill: "#07182b" }, panels);
  });
  el("ellipse", {
    cx: bs.x - 5, cy: bs.y - 6, rx: 5, ry: 3.2, fill: "rgba(255,255,255,0.85)",
    transform: "rotate(-30 " + (bs.x - 5) + " " + (bs.y - 6) + ")"
  }, ballG);

  /* Remember where everything was drawn so the next animation/scrub step
     can derive velocity, facing and run-cycle speed from real movement. */
  ["home", "away"].forEach(function (teamKey) {
    state.teams[teamKey].players.forEach(function (player) {
      prevScreenPos[teamKey + ":" + player.id] = toScreen(player.x, player.y);
    });
  });
  prevScreenPos.ball = toScreen(state.ball.x, state.ball.y);

  renderFrameList();
  if (typeof updateExtras === "function") updateExtras();
}

function drawZone(parent, d) {
  var g = geom(), p = g.pitch, portrait = state.orientation === "portrait";
  var c = toScreen(d.cx, d.cy);
  var rx = portrait ? (d.ry / 64) * p.w : (d.rx / 100) * p.w;
  var ry = portrait ? (d.rx / 100) * p.h : (d.ry / 64) * p.h;
  el("ellipse", {
    cx: c.x, cy: c.y, rx: Math.max(rx, 6), ry: Math.max(ry, 6),
    fill: "rgba(255,209,102,0.28)", stroke: "#ffd166", "stroke-width": 3,
    "stroke-dasharray": "10 7",
    "class": tool === "erase" ? "drawing-erasable" : "",
    "data-kind": "drawing", "data-id": d.id || ""
  }, parent);
}

function drawArrow(parent, d) {
  var isPass = d.type === "pass";
  var l = lineInternal(parent, d.x1, d.y1, d.x2, d.y2, {
    stroke: isPass ? "#ffffff" : "#b6f09c",
    "stroke-width": 5,
    "stroke-linecap": "round",
    "marker-end": isPass ? "url(#arrowPass)" : "url(#arrowRun)",
    "class": tool === "erase" ? "drawing-erasable" : "",
    "data-kind": "drawing", "data-id": d.id || ""
  });
  if (isPass) l.setAttribute("stroke-dasharray", "12 9");
  /* Wide invisible hit line so erase clicks are easy, especially on touch. */
  lineInternal(parent, d.x1, d.y1, d.x2, d.y2, {
    stroke: "rgba(0,0,0,0)", "stroke-width": 26, "stroke-linecap": "round",
    "class": tool === "erase" ? "drawing-erasable" : "",
    "data-kind": "drawing", "data-id": d.id || ""
  });
}

var SKIN_TONES = ["#f2c79b", "#e0ac7e", "#c68642", "#8d5524", "#6b3f22", "#ffdbac"];
var HAIR_COLOURS = ["#1c1c22", "#3a2a1a", "#0e0e12", "#5a4028", "#222831", "#111111"];

function depthScale(screenY) {
  var p = geom().pitch;
  var t = clamp((screenY - p.y) / p.h, 0, 1);
  return 0.82 + t * 0.36; /* far side smaller, near side larger */
}

function drawPlayers(parent) {
  var list = [];
  ["away", "home"].forEach(function (teamKey) {
    state.teams[teamKey].players.forEach(function (player, i) {
      list.push({ teamKey: teamKey, player: player, index: i, s: toScreen(player.x, player.y) });
    });
  });
  if (viewPrefs.playerStyle === "3d") {
    list.sort(function (a, b) { return a.s.y - b.s.y; });
  }
  list.forEach(function (item) {
    if (viewPrefs.playerStyle === "3d") drawFigure3d(parent, item);
    else drawTokenClassic(parent, item);
  });
}

function playerGroup(parent, item, extraClass) {
  var motion = motionFor(item.teamKey, item.player);
  var grp = el("g", {
    "class": "player " + extraClass + (motion.moving ? " moving" : ""),
    "data-kind": "player", "data-team": item.teamKey, "data-id": item.player.id,
    "data-facing": motion.facing,
    "data-moving": motion.moving ? "true" : "false",
    "data-depth": depthScale(item.s.y).toFixed(3)
  }, parent);
  return grp;
}

function drawTokenClassic(parent, item) {
  var g = geom(), s = item.s, player = item.player, isHome = item.teamKey === "home";
  var grp = playerGroup(parent, item, "player-classic");
  el("ellipse", {
    cx: s.x, cy: s.y + g.playerR * 0.82, rx: g.playerR * 0.85, ry: g.playerR * 0.3,
    fill: "rgba(0,0,0,0.35)", "class": "figure-shadow"
  }, grp);
  if (player.highlight) {
    el("circle", { cx: s.x, cy: s.y, r: g.playerR + 7, fill: "none", stroke: "#ffffff", "stroke-width": 3, opacity: 0.85 }, grp);
    el("circle", { cx: s.x, cy: s.y, r: g.playerR + 7, "class": "pulse-ring" }, grp);
  }
  if (selected && selected.team === item.teamKey && selected.id === player.id) {
    el("circle", { cx: s.x, cy: s.y, r: g.playerR + 5, fill: "none", stroke: "#ffd166", "stroke-width": 3.5, "stroke-dasharray": "7 6" }, grp);
  }
  el("circle", {
    cx: s.x, cy: s.y, r: g.playerR,
    fill: isHome ? "#b6f09c" : "#ff7a66",
    stroke: isHome ? "#07182b" : "#ffffff", "stroke-width": 3
  }, grp);
  textEl(grp, s.x, s.y + 9, player.number, {
    fill: "#07182b", "font-size": 26, "font-weight": "800", "text-anchor": "middle",
    "font-family": "'Segoe UI', system-ui, Arial, sans-serif", "pointer-events": "none",
    "class": "player-number"
  });
  if (player.label) {
    textEl(grp, s.x, s.y + g.playerR + 22, player.label, {
      fill: "#f4f8fb", "font-size": 19, "font-weight": "700", "text-anchor": "middle",
      stroke: "#07182b", "stroke-width": 4, "paint-order": "stroke",
      "font-family": "'Segoe UI', system-ui, Arial, sans-serif", "pointer-events": "none",
      "class": "player-label"
    });
  }
}

/* 2.5D upright figure: shadow, swinging legs/arms, shorts, jersey with
   number, head/hair. Facing flips the body; the number stays readable.
   This is the renderer a future WebGL phase would replace. */
function drawFigure3d(parent, item) {
  var s = item.s, player = item.player, isHome = item.teamKey === "home";
  var motion = motionFor(item.teamKey, item.player);
  var scale = depthScale(s.y);
  var grp = playerGroup(parent, item, "player-3d");
  var kit = isHome ? "#8ee06a" : "#ff7a66";
  var kitDark = isHome ? "#5da843" : "#d94f3d";
  var trim = isHome ? "#07182b" : "#ffffff";
  var shorts = isHome ? "#07182b" : "#f4f8fb";
  var skin = SKIN_TONES[item.index % SKIN_TONES.length];
  var hair = HAIR_COLOURS[(item.index + (isHome ? 0 : 3)) % HAIR_COLOURS.length];
  var amp = REDUCED_MOTION ? 0.25 : 1;
  var swing = motion.moving ? Math.sin(motion.phase) * 26 * amp : 0;
  var bob = motion.moving ? Math.abs(Math.sin(motion.phase)) * -3.2 * amp : 0;
  var stretch = Math.min(motion.speed * 2.2, 14);

  var fig = el("g", {
    "class": "player-figure",
    transform: "translate(" + s.x + " " + (s.y + 16 * scale) + ") scale(" + scale.toFixed(3) + ")"
  }, grp);

  /* Ground shadow stretches with speed */
  el("ellipse", {
    cx: motion.facing * stretch * 0.35, cy: 3, rx: 23 + stretch, ry: 6.5,
    fill: "rgba(0,0,0,0.42)", "class": "figure-shadow"
  }, fig);

  if (player.highlight) {
    el("ellipse", { cx: 0, cy: 3, rx: 30, ry: 9, fill: "none", stroke: "#ffffff", "stroke-width": 2.6, opacity: 0.9 }, fig);
    el("ellipse", { cx: 0, cy: 3, rx: 30, ry: 9, "class": "pulse-ring" }, fig);
  }
  if (selected && selected.team === item.teamKey && selected.id === player.id) {
    el("ellipse", {
      cx: 0, cy: 3, rx: 27, ry: 8.5, fill: "none",
      stroke: "#ffd166", "stroke-width": 3, "stroke-dasharray": "6 5"
    }, fig);
  }

  var body = el("g", {
    "class": "figure-body",
    transform: "translate(0 " + bob.toFixed(2) + ") scale(" + motion.facing + " 1)"
  }, fig);

  /* Legs with run swing (rotate around the hip), socks and boots */
  [-7, 7].forEach(function (hipX, leg) {
    var angle = leg === 0 ? swing : -swing;
    var legG = el("g", {
      "class": "figure-leg",
      transform: "rotate(" + angle.toFixed(1) + " " + hipX + " -2)"
    }, body);
    el("line", { x1: hipX, y1: -3, x2: hipX + (leg === 0 ? -2 : 2), y2: 9, stroke: skin, "stroke-width": 7, "stroke-linecap": "round" }, legG);
    el("line", { x1: hipX + (leg === 0 ? -2 : 2), y1: 8, x2: hipX + (leg === 0 ? -2 : 2), y2: 16, stroke: kit, "stroke-width": 6.4, "stroke-linecap": "round" }, legG);
    el("path", {
      d: "M " + (hipX - 5) + " 16 L " + (hipX + 8) + " 16 L " + (hipX + 9) + " 20 L " + (hipX - 5) + " 20 Z",
      fill: "#101820", "class": "figure-boot"
    }, legG);
  });

  /* Shorts */
  el("path", {
    d: "M -14 -14 L 14 -14 L 16 0 L 4 0 L 0 -7 L -4 0 L -16 0 Z",
    fill: shorts, stroke: "rgba(7,24,43,0.55)", "stroke-width": 1.4, "class": "figure-shorts"
  }, body);

  /* Arms swing opposite to the same-side leg */
  [-15, 15].forEach(function (shX, arm) {
    var angle = arm === 0 ? -swing * 0.75 : swing * 0.75;
    var armG = el("g", {
      "class": "figure-arm",
      transform: "rotate(" + angle.toFixed(1) + " " + shX + " -34)"
    }, body);
    el("line", { x1: shX, y1: -34, x2: shX + (arm === 0 ? -5 : 5), y2: -25, stroke: kitDark, "stroke-width": 8.5, "stroke-linecap": "round" }, armG);
    el("line", { x1: shX + (arm === 0 ? -5 : 5), y1: -25, x2: shX + (arm === 0 ? -7 : 7), y2: -13, stroke: skin, "stroke-width": 6, "stroke-linecap": "round" }, armG);
  });

  /* Jersey with side shading for a 3D feel */
  el("path", {
    d: "M -15 -40 Q 0 -45 15 -40 L 13 -13 L -13 -13 Z",
    fill: kit, stroke: "rgba(7,24,43,0.55)", "stroke-width": 1.4, "class": "figure-jersey"
  }, body);
  el("path", {
    d: "M 4 -42 Q 12 -41 15 -40 L 13 -13 L 4 -13 Z",
    fill: kitDark, opacity: 0.55, "class": "figure-jersey-shade"
  }, body);
  el("path", { d: "M -15 -40 L -20 -29 L -13 -26 L -12 -36 Z", fill: kitDark, "class": "figure-sleeve" }, body);
  el("path", { d: "M 15 -40 L 20 -29 L 13 -26 L 12 -36 Z", fill: kitDark, "class": "figure-sleeve" }, body);
  el("rect", { x: -13, y: -16.5, width: 26, height: 3.4, fill: trim, opacity: 0.9 }, body);

  /* Head, hair, simple face looking toward facing direction */
  el("circle", { cx: 0, cy: -51, r: 10.5, fill: skin, stroke: "rgba(7,24,43,0.4)", "stroke-width": 1.2, "class": "figure-head" }, body);
  el("path", {
    d: "M -10.5 -52 A 10.5 10.5 0 0 1 10.5 -52 L 10.5 -55 A 10.5 10.5 0 0 0 -10.5 -55 Z",
    fill: hair, "class": "figure-hair"
  }, body);
  el("circle", { cx: 3.4, cy: -50, r: 1.25, fill: "#14202e" }, body);
  el("circle", { cx: 7.6, cy: -50, r: 1.25, fill: "#14202e" }, body);

  /* Number outside the flipped body so it never mirrors */
  textEl(fig, 0, -21 + bob, player.number, {
    fill: trim, "font-size": 16, "font-weight": "900", "text-anchor": "middle",
    "font-family": "'Segoe UI', system-ui, Arial, sans-serif", "pointer-events": "none",
    "class": "player-number"
  });

  /* Generous invisible hit area for touch dragging */
  el("circle", { cx: 0, cy: -24, r: 36, "class": "hit-area" }, fig);

  if (player.label) {
    textEl(fig, 0, 34, player.label, {
      fill: "#f4f8fb", "font-size": 16, "font-weight": "700", "text-anchor": "middle",
      stroke: "#07182b", "stroke-width": 4, "paint-order": "stroke",
      "font-family": "'Segoe UI', system-ui, Arial, sans-serif", "pointer-events": "none",
      "class": "player-label"
    });
  }
}

/* ---------- Frame list UI ---------- */

function renderFrameList() {
  var list = document.getElementById("frameList");
  list.innerHTML = "";
  state.frames.forEach(function (frame, i) {
    var item = document.createElement("div");
    item.className = "frame-item" + (i === activeFrameIndex ? " active" : "");
    var load = document.createElement("button");
    load.type = "button";
    load.className = "frame-load";
    load.textContent = frame.name;
    var small = document.createElement("small");
    small.textContent = "Tap to load these positions";
    load.appendChild(small);
    load.addEventListener("click", function () {
      stopAnimation(false);
      pushHistory();
      applyFramePositions(state, frame);
      activeFrameIndex = i;
      render(); save();
      setStatus("Loaded " + frame.name + ".");
    });
    var del = document.createElement("button");
    del.type = "button";
    del.className = "frame-delete";
    del.textContent = "Delete";
    del.setAttribute("aria-label", "Delete " + frame.name);
    del.addEventListener("click", function () {
      if (state.frames.length <= 1) { setStatus("Keep at least one frame. Add another frame before deleting this one."); return; }
      stopAnimation(false);
      pushHistory();
      state.frames.splice(i, 1);
      activeFrameIndex = clamp(activeFrameIndex, 0, state.frames.length - 1);
      render(); save();
      setStatus("Frame deleted.");
    });
    item.appendChild(load);
    item.appendChild(del);
    list.appendChild(item);
  });
  if (typeof updateScrub === "function") updateScrub(anim.currentElapsed || 0);
}

/* ---------- Controls sync ---------- */

var els = {};
["inputTitle", "inputSubtitle", "btnLandscape", "btnPortrait", "chkGuides",
 "selHomeFormation", "selAwayFormation", "btnUndo", "btnClearDrawings",
 "selectedInfo", "inputPlayerNumber", "inputPlayerLabel", "chkHighlight",
 "btnAddFrame", "btnPlay", "btnStop", "btnPlayTop", "rangeSpeed", "speedValue",
 "chkLoop", "btnExportPng", "btnExportPngTop", "btnExportJson", "inputImport", "btnReset",
 "btnClassicPlayers", "btn3dPlayers", "playerViewHint", "rangeScrub", "scrubLabel", "chkCameraFollow"
].forEach(function (id) { els[id] = document.getElementById(id); });

function selectedPlayer() {
  if (!selected) return null;
  var found = null;
  state.teams[selected.team].players.forEach(function (p) { if (p.id === selected.id) found = p; });
  return found;
}

function syncPlayerEditor() {
  var p = selectedPlayer();
  var disabled = !p;
  els.inputPlayerNumber.disabled = disabled;
  els.inputPlayerLabel.disabled = disabled;
  els.chkHighlight.disabled = disabled;
  if (p) {
    els.selectedInfo.textContent = (selected.team === "home" ? "Footballtea team" : "Opponent") +
      " player " + (p.number || "-") + (p.label ? " (" + p.label + ")" : "");
    if (document.activeElement !== els.inputPlayerNumber) els.inputPlayerNumber.value = p.number;
    if (document.activeElement !== els.inputPlayerLabel) els.inputPlayerLabel.value = p.label;
    els.chkHighlight.checked = !!p.highlight;
  } else {
    els.selectedInfo.textContent = "Click any player on the pitch to edit them.";
    els.inputPlayerNumber.value = "";
    els.inputPlayerLabel.value = "";
    els.chkHighlight.checked = false;
  }
}

function syncControls() {
  els.inputTitle.value = state.title;
  els.inputSubtitle.value = state.subtitle;
  els.chkGuides.checked = state.showGuides;
  els.selHomeFormation.value = state.teams.home.formation;
  els.selAwayFormation.value = state.teams.away.formation;
  els.rangeSpeed.value = state.speed;
  els.speedValue.textContent = "(" + Number(state.speed).toFixed(1) + "x)";
  els.chkLoop.checked = state.loop;
  stage.className = "stage " + state.orientation;
  els.btnLandscape.classList.toggle("active", state.orientation === "landscape");
  els.btnPortrait.classList.toggle("active", state.orientation === "portrait");
  document.querySelectorAll(".tool").forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-tool") === tool);
  });
  if (els.btn3dPlayers) els.btn3dPlayers.classList.toggle("active", viewPrefs.playerStyle === "3d");
  if (els.btnClassicPlayers) els.btnClassicPlayers.classList.toggle("active", viewPrefs.playerStyle === "classic");
  if (els.playerViewHint) {
    els.playerViewHint.textContent = viewPrefs.playerStyle === "3d"
      ? "3D players: upright figures with shadows and running animation, like a manager game."
      : "Classic: simple round tokens, best for clean tactic diagrams.";
  }
  if (els.chkCameraFollow) els.chkCameraFollow.checked = !!viewPrefs.cameraFollow;
  syncPlayerEditor();
}

function updatePlayButtons() {
  var label = anim.playing ? "Pause" : "Play";
  els.btnPlay.textContent = label;
  els.btnPlayTop.textContent = anim.playing ? "Pause animation" : "Play animation";
}

/* ---------- Animation ---------- */

function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

function animTiming() {
  var move = 1700 / state.speed;
  var hold = 450 / state.speed;
  var total = Math.max(0, (state.frames.length - 1) * (move + hold) + hold);
  return { move: move, hold: hold, total: total };
}

function decayMotion() {
  Object.keys(motionState).forEach(function (key) {
    var m = motionState[key];
    m.speed *= 0.55;
    m.moving = m.speed > 0.35;
  });
  ballMotion.speed *= 0.55;
  if (ballMotion.trail.length) ballMotion.trail.shift();
  prevScreenPos = {};
}

function updateMotion(dtMs) {
  var dt = clamp(dtMs || 16, 4, 250);
  ["home", "away"].forEach(function (teamKey) {
    state.teams[teamKey].players.forEach(function (player) {
      var key = teamKey + ":" + player.id;
      var now = toScreen(player.x, player.y);
      var prev = prevScreenPos[key];
      var m = motionFor(teamKey, player);
      if (prev) {
        var dx = now.x - prev.x, dy = now.y - prev.y;
        var dist = Math.hypot(dx, dy);
        m.speed = clamp(dist * (16 / dt), 0, 14);
        m.moving = m.speed > 0.35;
        if (Math.abs(dx) > 0.6) m.facing = dx > 0 ? 1 : -1;
        if (m.moving) m.phase += 0.32 + m.speed * 0.16;
      }
      prevScreenPos[key] = now;
    });
  });
  var bs = toScreen(state.ball.x, state.ball.y);
  var bp = prevScreenPos.ball;
  if (bp) {
    var bdx = bs.x - bp.x, bdy = bs.y - bp.y;
    var bdist = Math.hypot(bdx, bdy);
    ballMotion.speed = clamp(bdist * (16 / dt), 0, 16);
    if (bdist > 0.4) ballMotion.spin += (bdx !== 0 ? bdx : bdy) * 1.5;
    if (ballMotion.speed > 0.6) {
      var last = ballMotion.trail[ballMotion.trail.length - 1];
      if (!last || Math.hypot(state.ball.x - last.x, state.ball.y - last.y) > 1.4) {
        ballMotion.trail.push({ x: state.ball.x, y: state.ball.y });
        if (ballMotion.trail.length > 9) ballMotion.trail.shift();
      }
    } else if (ballMotion.trail.length) {
      ballMotion.trail.shift();
    }
  }
  prevScreenPos.ball = bs;
}

function updateScrub(elapsed) {
  if (!els.rangeScrub) return;
  var t = animTiming();
  els.rangeScrub.disabled = state.frames.length < 2;
  if (document.activeElement !== els.rangeScrub) {
    els.rangeScrub.value = t.total > 0 ? Math.round(clamp(elapsed / t.total, 0, 1) * 1000) : 0;
  }
  if (els.scrubLabel) {
    els.scrubLabel.textContent = state.frames.length < 2
      ? "(add a frame to animate)"
      : "Frame " + (activeFrameIndex + 1) + " of " + state.frames.length +
        " · " + Math.round(t.total > 0 ? clamp(elapsed / t.total, 0, 1) * 100 : 0) + "%";
  }
}

function applyAnimationAt(elapsed, dtMs) {
  var frames = state.frames;
  anim.currentElapsed = elapsed;
  if (frames.length === 0) { updateScrub(0); return; }
  if (frames.length === 1) {
    applyFramePositions(state, frames[0]);
    activeFrameIndex = 0;
    decayMotion();
    updateScrub(0);
    return;
  }
  var t = animTiming();
  if (elapsed >= t.total) {
    applyFramePositions(state, frames[frames.length - 1]);
    activeFrameIndex = frames.length - 1;
    decayMotion();
    updateScrub(t.total);
    return;
  }
  var segLen = t.move + t.hold;
  var seg = Math.min(Math.floor(elapsed / segLen), frames.length - 2);
  var local = elapsed - seg * segLen;
  var from = frames[seg], to = frames[seg + 1];
  if (local >= t.move) {
    applyFramePositions(state, to);
    activeFrameIndex = seg + 1;
    decayMotion();
    updateScrub(elapsed);
    return;
  }
  /* Smooth ease with a slight per-player stagger, like a team moving in
     waves instead of every figure starting on the same tick. */
  var raw = local / t.move;
  var maxStagger = 0.16;
  ["home", "away"].forEach(function (key, teamIdx) {
    state.teams[key].players.forEach(function (pl, i) {
      var offset = ((i % 11) / 10) * 0.11 + teamIdx * 0.05;
      var p = clamp((raw - offset) / (1 - maxStagger), 0, 1);
      var k = easeInOut(p);
      pl.x = from[key][i].x + (to[key][i].x - from[key][i].x) * k;
      pl.y = from[key][i].y + (to[key][i].y - from[key][i].y) * k;
    });
  });
  var ballP = clamp((raw - 0.04) / 0.96, 0, 1);
  var bk = easeInOut(ballP);
  state.ball.x = from.ball.x + (to.ball.x - from.ball.x) * bk;
  state.ball.y = from.ball.y + (to.ball.y - from.ball.y) * bk;
  activeFrameIndex = raw < 0.5 ? seg : seg + 1;
  updateMotion(dtMs);
  updateScrub(elapsed);
}

function animStep(now) {
  if (!anim.playing) return;
  var dt = anim.lastStep ? now - anim.lastStep : 16;
  anim.lastStep = now;
  var elapsed = anim.offset + (now - anim.startedAt);
  var t = animTiming();
  if (elapsed >= t.total) {
    if (state.loop) {
      anim.offset = 0;
      anim.startedAt = now;
      prevScreenPos = {};
      ballMotion.trail = [];
      applyAnimationAt(0, dt);
      render();
      anim.raf = window.requestAnimationFrame(animStep);
      return;
    }
    applyAnimationAt(t.total, dt);
    anim.playing = false;
    anim.offset = t.total;
    cameraState = { scale: 1, cx: 0, cy: 0 };
    render(); save(); updatePlayButtons();
    setStatus("Animation finished. Press Play to run it again.");
    return;
  }
  applyAnimationAt(elapsed, dt);
  render();
  anim.raf = window.requestAnimationFrame(animStep);
}

function togglePlay() {
  if (state.frames.length < 2) {
    setStatus("Add at least one more frame, then press Play.");
    return;
  }
  if (anim.playing) {
    anim.offset += performance.now() - anim.startedAt;
    anim.playing = false;
    if (anim.raf) window.cancelAnimationFrame(anim.raf);
    decayMotion();
    render();
    save(); updatePlayButtons();
    setStatus("Animation paused.");
    return;
  }
  var t = animTiming();
  if (anim.offset >= t.total) anim.offset = 0;
  anim.playing = true;
  markProgress("play");
  anim.startedAt = performance.now();
  anim.lastStep = 0;
  prevScreenPos = {};
  updatePlayButtons();
  setStatus("Playing " + state.frames.length + " frames. Press Pause to hold a shape.");
  anim.raf = window.requestAnimationFrame(animStep);
}

function stopAnimation(resetToFirst) {
  if (anim.raf) window.cancelAnimationFrame(anim.raf);
  anim.playing = false;
  anim.offset = 0;
  anim.lastStep = 0;
  cameraState = { scale: 1, cx: 0, cy: 0 };
  decayMotion();
  if (resetToFirst && state.frames.length) {
    applyFramePositions(state, state.frames[0]);
    activeFrameIndex = 0;
    anim.currentElapsed = 0;
    resetMotion();
    updateScrub(0);
  }
  updatePlayButtons();
}

/* ---------- Pointer interaction ---------- */

svg.addEventListener("pointerdown", function (evt) {
  evt.preventDefault();
  var pos = pointerToPitch(evt);
  var target = evt.target.closest ? evt.target.closest("[data-kind]") : null;
  var kind = target ? target.getAttribute("data-kind") : null;

  if (tool === "erase") {
    if (kind === "drawing") {
      var id = target.getAttribute("data-id");
      var before = state.drawings.length;
      pushHistory();
      state.drawings = state.drawings.filter(function (d) { return d.id !== id; });
      if (state.drawings.length === before) undoHistory.pop();
      render(); save();
      setStatus(state.drawings.length < before ? "Drawing erased." : "Tap directly on an arrow or zone to erase it.");
    } else {
      setStatus("Erase tool: tap an arrow or zone to remove it.");
    }
    return;
  }

  if (tool === "run" || tool === "pass" || tool === "zone") {
    pushHistory();
    drag = { kind: "draw", type: tool, start: pos, moved: false };
    previewDrawing = makeDrawing(tool, pos, pos);
    svg.setPointerCapture(evt.pointerId);
    render();
    return;
  }

  /* Move tool */
  if (kind === "player") {
    stopAnimation(false);
    selected = { team: target.getAttribute("data-team"), id: target.getAttribute("data-id") };
    pushHistory();
    drag = { kind: "player", team: selected.team, id: selected.id, moved: false };
    svg.setPointerCapture(evt.pointerId);
    syncPlayerEditor();
    render();
  } else if (kind === "ball") {
    stopAnimation(false);
    pushHistory();
    drag = { kind: "ball", moved: false };
    svg.setPointerCapture(evt.pointerId);
  }
});

function makeDrawing(type, a, b) {
  if (type === "zone") {
    return {
      id: uid(), type: "zone",
      cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2,
      rx: Math.max(Math.abs(b.x - a.x) / 2, 1.5),
      ry: Math.max(Math.abs(b.y - a.y) / 2, 1.5)
    };
  }
  return { id: uid(), type: type, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
}

svg.addEventListener("pointermove", function (evt) {
  if (!drag) return;
  var pos = pointerToPitch(evt);
  drag.moved = true;
  if (drag.kind === "player") {
    state.teams[drag.team].players.forEach(function (p) {
      if (p.id === drag.id) {
        var m = motionFor(drag.team, p);
        var before = toScreen(p.x, p.y), after = toScreen(pos.x, pos.y);
        if (Math.abs(after.x - before.x) > 0.6) m.facing = after.x > before.x ? 1 : -1;
        m.speed = clamp(Math.hypot(after.x - before.x, after.y - before.y) * 0.4, 0, 10);
        m.moving = m.speed > 0.35;
        if (m.moving) m.phase += 0.45;
        p.x = pos.x; p.y = pos.y;
      }
    });
    render();
  } else if (drag.kind === "ball") {
    var bBefore = toScreen(state.ball.x, state.ball.y);
    state.ball.x = pos.x; state.ball.y = pos.y;
    var bAfter = toScreen(pos.x, pos.y);
    ballMotion.spin += (bAfter.x - bBefore.x) * 1.5;
    ballMotion.speed = clamp(Math.hypot(bAfter.x - bBefore.x, bAfter.y - bBefore.y) * 0.4, 0, 12);
    render();
  } else if (drag.kind === "draw") {
    var id = previewDrawing ? previewDrawing.id : uid();
    previewDrawing = makeDrawing(drag.type, drag.start, pos);
    previewDrawing.id = id;
    render();
  }
});

function endDrag() {
  if (!drag) return;
  if (drag.kind === "draw") {
    var d = previewDrawing;
    var bigEnough = false;
    if (d && d.type === "zone") bigEnough = d.rx > 2 && d.ry > 2;
    if (d && d.type !== "zone") {
      bigEnough = Math.hypot(d.x2 - d.x1, (d.y2 - d.y1) * 1.5) > 3;
    }
    if (bigEnough) {
      state.drawings.push(d);
      markProgress("draw");
      setStatus(d.type === "zone" ? "Highlight zone added." : (d.type === "pass" ? "Pass arrow added." : "Run arrow added."));
    } else {
      undoHistory.pop();
      setStatus("Drag a little further on the pitch to draw.");
    }
    previewDrawing = null;
  }
  if ((drag.kind === "player" || drag.kind === "ball") && !drag.moved) undoHistory.pop();
  if (drag.kind === "player" && drag.moved) markProgress("move");
  decayMotion();
  drag = null;
  render(); save();
}
svg.addEventListener("pointerup", endDrag);
svg.addEventListener("pointercancel", endDrag);

/* ---------- Control events ---------- */

els.inputTitle.addEventListener("input", function () {
  state.title = els.inputTitle.value.slice(0, 60);
  render(); save();
});
els.inputSubtitle.addEventListener("input", function () {
  state.subtitle = els.inputSubtitle.value.slice(0, 80);
  render(); save();
});

function setOrientation(o) {
  if (state.orientation === o) return;
  state.orientation = o;
  syncControls(); render(); save();
  setStatus(o === "portrait"
    ? "Portrait 9:16 for Shorts. Players, arrows and frames kept their positions."
    : "Landscape 16:9 for long videos.");
}
els.btnLandscape.addEventListener("click", function () { setOrientation("landscape"); });
els.btnPortrait.addEventListener("click", function () { setOrientation("portrait"); });

els.chkGuides.addEventListener("change", function () {
  state.showGuides = els.chkGuides.checked;
  render(); save();
});

function applyFormation(teamKey, formationName) {
  stopAnimation(false);
  pushHistory();
  var mirrored = teamKey === "away";
  var fresh = makeTeam(formationName, mirrored);
  /* Keep existing player ids and highlights so selection and frames stay sane. */
  fresh.players.forEach(function (p, i) {
    p.id = state.teams[teamKey].players[i].id;
    p.highlight = state.teams[teamKey].players[i].highlight;
  });
  state.teams[teamKey] = fresh;
  markProgress("formation");
  render(); save(); syncPlayerEditor();
  setStatus((teamKey === "home" ? "Footballtea team" : "Opponent") + " set to " + formationName + ".");
}
els.selHomeFormation.addEventListener("change", function () { applyFormation("home", els.selHomeFormation.value); });
els.selAwayFormation.addEventListener("change", function () { applyFormation("away", els.selAwayFormation.value); });

document.querySelectorAll(".tool").forEach(function (btn) {
  btn.addEventListener("click", function () {
    tool = btn.getAttribute("data-tool");
    syncControls(); render();
    var hints = {
      move: "Move tool: drag players and the ball.",
      run: "Run arrow: drag on the pitch in the direction of the run.",
      pass: "Pass arrow: drag from the passer to the receiver.",
      zone: "Highlight zone: drag a box around the space you want to show.",
      erase: "Erase tool: tap an arrow or zone to remove it."
    };
    setStatus(hints[tool]);
  });
});

els.btnUndo.addEventListener("click", function () {
  if (undoHistory.length === 0) { setStatus("Nothing to undo yet."); return; }
  stopAnimation(false);
  var prev = undoHistory.pop();
  try {
    var parsed = JSON.parse(prev);
    if (isValidState(parsed)) state = normaliseState(parsed);
  } catch (e) { /* keep current state */ }
  if (!selectedPlayer()) selected = null;
  activeFrameIndex = clamp(activeFrameIndex, 0, state.frames.length - 1);
  syncControls(); render(); save();
  setStatus("Undone.");
});

els.btnClearDrawings.addEventListener("click", function () {
  if (state.drawings.length === 0) { setStatus("No drawings to clear."); return; }
  pushHistory();
  state.drawings = [];
  render(); save();
  setStatus("All arrows and zones cleared.");
});

els.inputPlayerNumber.addEventListener("input", function () {
  var p = selectedPlayer();
  if (!p) return;
  p.number = els.inputPlayerNumber.value.slice(0, 3);
  render(); save(); syncPlayerEditor();
});
els.inputPlayerLabel.addEventListener("input", function () {
  var p = selectedPlayer();
  if (!p) return;
  p.label = els.inputPlayerLabel.value.slice(0, 14);
  render(); save(); syncPlayerEditor();
});
els.chkHighlight.addEventListener("change", function () {
  var p = selectedPlayer();
  if (!p) return;
  p.highlight = els.chkHighlight.checked;
  render(); save();
  setStatus(p.highlight ? "Pulse highlight on for player " + p.number + "." : "Pulse highlight off.");
});

els.btnAddFrame.addEventListener("click", function () {
  stopAnimation(false);
  pushHistory();
  var frame = captureFrame(state, "Frame " + (state.frames.length + 1));
  state.frames.push(frame);
  markProgress("frame");
  activeFrameIndex = state.frames.length - 1;
  render(); save();
  setStatus(frame.name + " added. Move players, add another frame, then press Play.");
});
els.btnPlay.addEventListener("click", togglePlay);
els.btnPlayTop.addEventListener("click", togglePlay);
els.btnStop.addEventListener("click", function () {
  stopAnimation(true);
  render(); save();
  setStatus("Back to Frame 1.");
});

function setPlayerStyle(style) {
  viewPrefs.playerStyle = style === "classic" ? "classic" : "3d";
  saveViewPrefs();
  syncControls();
  render();
  setStatus(viewPrefs.playerStyle === "3d"
    ? "3D players on: upright figures with shadows and running animation."
    : "Classic players on: simple round tokens.");
}
if (els.btn3dPlayers) els.btn3dPlayers.addEventListener("click", function () { setPlayerStyle("3d"); });
if (els.btnClassicPlayers) els.btnClassicPlayers.addEventListener("click", function () { setPlayerStyle("classic"); });

if (els.chkCameraFollow) {
  els.chkCameraFollow.addEventListener("change", function () {
    viewPrefs.cameraFollow = !!els.chkCameraFollow.checked;
    saveViewPrefs();
    if (!viewPrefs.cameraFollow) cameraState = { scale: 1, cx: 0, cy: 0 };
    render();
    setStatus(viewPrefs.cameraFollow
      ? (REDUCED_MOTION
        ? "Camera follow saved. Your device prefers reduced motion, so the camera stays still."
        : "Camera follow on: the view gently zooms toward the ball while playing.")
      : "Camera follow off: full pitch view.");
  });
}

if (els.rangeScrub) {
  els.rangeScrub.addEventListener("input", function () {
    if (state.frames.length < 2) return;
    if (anim.playing) {
      anim.playing = false;
      if (anim.raf) window.cancelAnimationFrame(anim.raf);
      updatePlayButtons();
    }
    var t = animTiming();
    var elapsed = (Number(els.rangeScrub.value) / 1000) * t.total;
    anim.offset = elapsed;
    ballMotion.trail = [];
    applyAnimationAt(elapsed, 90);
    render();
    save();
  });
  els.rangeScrub.addEventListener("change", function () {
    setStatus("Timeline: " + (els.scrubLabel ? els.scrubLabel.textContent : "") +
      ". Press Play to run from here.");
  });
}

els.rangeSpeed.addEventListener("input", function () {
  var oldSpeed = state.speed;
  var newSpeed = clamp(parseFloat(els.rangeSpeed.value) || 1, 0.4, 2.4);
  if (anim.playing) {
    var elapsed = anim.offset + (performance.now() - anim.startedAt);
    anim.offset = elapsed * (oldSpeed / newSpeed);
    anim.startedAt = performance.now();
  } else if (anim.offset > 0) {
    anim.offset = anim.offset * (oldSpeed / newSpeed);
  }
  state.speed = newSpeed;
  els.speedValue.textContent = "(" + newSpeed.toFixed(1) + "x)";
  save();
});
els.chkLoop.addEventListener("change", function () {
  state.loop = els.chkLoop.checked;
  save();
});

/* ---------- Export / import / reset ---------- */

function downloadBlob(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
}

function exportPng() {
  var g = geom();
  var cloneSvg = svg.cloneNode(true);
  cloneSvg.setAttribute("xmlns", SVG_NS);
  cloneSvg.setAttribute("width", g.W * 2);
  cloneSvg.setAttribute("height", g.H * 2);
  cloneSvg.removeAttribute("class");
  var xml = new XMLSerializer().serializeToString(cloneSvg);
  var svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  var url = URL.createObjectURL(svgBlob);
  var img = new Image();
  img.onload = function () {
    var canvas = document.createElement("canvas");
    canvas.width = g.W * 2;
    canvas.height = g.H * 2;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#07182b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (blob) {
          downloadBlob(blob, "footballtea-tactics-board.png");
          setStatus("PNG exported (" + canvas.width + " x " + canvas.height + "). Ready for a thumbnail, post or video frame.");
        } else {
          setStatus("PNG export failed in this browser. Try Export project JSON instead.");
        }
      }, "image/png");
    } else {
      setStatus("PNG export is not supported in this browser.");
    }
  };
  img.onerror = function () {
    URL.revokeObjectURL(url);
    setStatus("PNG export failed in this browser. Try a different browser or Export project JSON.");
  };
  img.src = url;
}
els.btnExportPng.addEventListener("click", exportPng);
els.btnExportPngTop.addEventListener("click", exportPng);

els.btnExportJson.addEventListener("click", function () {
  var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  downloadBlob(blob, "footballtea-tactics-board.json");
  setStatus("Project JSON exported. Import it later to restore this exact board.");
});

els.inputImport.addEventListener("change", function () {
  var file = els.inputImport.files && els.inputImport.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function () {
    try {
      var parsed = JSON.parse(String(reader.result));
      if (!isValidState(parsed)) throw new Error("invalid");
      stopAnimation(false);
      pushHistory();
      state = normaliseState(parsed);
      selected = null;
      activeFrameIndex = 0;
      syncControls(); render(); save();
      setStatus("Project imported: " + state.title);
    } catch (e) {
      setStatus("That file is not a valid Footballtea tactics board project.");
    }
    els.inputImport.value = "";
  };
  reader.onerror = function () {
    setStatus("Could not read that file.");
    els.inputImport.value = "";
  };
  reader.readAsText(file);
});

els.btnReset.addEventListener("click", function () {
  if (!window.confirm("Reset to the demo board? Your current board will be replaced. Export JSON first if you want to keep it.")) return;
  stopAnimation(false);
  pushHistory();
  state = demoState();
  selected = null;
  activeFrameIndex = 0;
  tool = "move";
  syncControls(); render(); save();
  setStatus("Demo reset: 4-3-3 to 3-2-5. Press Play.");
});


/* ---------- Manager game, beginner guide, challenges, community ---------- */

var LIVE_URL = "https://pheloxity.github.io/footballtea-tactics-board/";
var MANAGER_KEY = "footballtea-manager-v1";
var MANAGER_BACKUP_KEY = "footballtea-manager-backup-v2";
var STYLES = {
  "High Press": { desc: "Win the ball high up the pitch. Exciting, but tiring.", best: ["4-3-3", "4-2-3-1"] },
  "Possession": { desc: "Keep the ball, control the game, wait for the gap.", best: ["4-3-3", "3-2-5"] },
  "Counter-Attack": { desc: "Defend deep, then break fast when you win it.", best: ["4-4-2", "3-5-2"] },
  "Park the Bus": { desc: "Everyone back. Hard to beat, hard to score.", best: ["5-3-2", "4-4-2"] }
};
var BADGE_COLOURS = ["#b6f09c", "#ffd166", "#ff7a66", "#6ec6ff", "#ffffff", "#c39bff"];
var SQUAD_BASE = [
  ["A. Rivers", "GK", 74, 42, 68, 76], ["J. Okafor", "LB", 72, 81, 70, 73],
  ["M. Doyle", "LCB", 75, 58, 66, 80], ["T. Mensah", "RCB", 74, 62, 64, 79],
  ["L. Hart", "RB", 71, 83, 69, 70], ["S. Adeyemi", "DM", 76, 66, 78, 77],
  ["R. Collins", "LCM", 75, 72, 82, 68], ["K. Boateng", "RCM", 74, 78, 76, 66],
  ["D. Silva-Rey", "LW", 77, 88, 79, 48], ["E. Novak", "ST", 78, 80, 70, 45],
  ["N. Fraser", "RW", 76, 87, 77, 50]
];
var TRAINING = {
  "Finishing": { desc: "+ attack: better chances to score next match.", short: "Score more" },
  "Pressing": { desc: "+ press: more chances, opponent rushed. Extra fatigue.", short: "Win it high" },
  "Defending": { desc: "+ defence: opponent creates less next match.", short: "Harder to beat" },
  "Recovery": { desc: "Rest: fatigue drops a lot. Best when players are Tired.", short: "Fresh legs" }
};
var MARKET_POOL = [
  ["P. Alvarez", "GK"], ["D. Osei", "GK"], ["F. Lindqvist", "LB"], ["C. Barlow", "LB"],
  ["H. Novak", "LCB"], ["I. Petrov", "RCB"], ["G. Santos", "RCB"], ["B. Whitaker", "RB"],
  ["Y. Tanaka", "RB"], ["O. Farrell", "DM"], ["V. Costa", "DM"], ["A. Diallo", "LCM"],
  ["E. Bergstrom", "RCM"], ["J. Mwangi", "LCM"], ["S. Ricci", "RCM"], ["L. Moreau", "LW"],
  ["K. Ade", "LW"], ["R. Vasquez", "ST"], ["T. Eriksen-Lund", "ST"], ["M. Onyema", "ST"],
  ["N. Petrovic", "RW"], ["W. Clarke", "RW"], ["Z. Haddad", "LW"], ["C. Iwu", "RW"]
];
var CPU_CLUBS = [
  ["Northgate United", "CPU Manager Rex", 76, "High Press", "4-3-3"],
  ["Harbour City", "CPU Manager Mina", 74, "Possession", "4-2-3-1"],
  ["Ironfield Rovers", "CPU Manager Bruno", 73, "Park the Bus", "5-3-2"],
  ["Velocity FC", "CPU Manager Zara", 75, "Counter-Attack", "3-5-2"],
  ["Kingsway Athletic", "CPU Manager Otto", 72, "Possession", "4-4-2"],
  ["Redbridge Town", "CPU Manager Lena", 74, "High Press", "4-2-3-1"],
  ["Stonewall FC", "CPU Manager Gus", 71, "Park the Bus", "4-4-2"]
];

function defaultManager() {
  return {
    profile: null, coins: 100, upgrades: {}, tacticLevels: {}, unlockedStyles: [],
    season: null, leaderboard: [], best: {}, progress: {}, mode: "beginner",
    displayName: "", wizardTouched: {},
    xp: 0, seasonNumber: 1, objectivesClaimed: {}, achievements: {},
    trainingFocus: null, squadOverrides: {}, playerCondition: {},
    market: [], marketRefreshes: 0, resultsHistory: [], lastReward: "", schemaVersion: 2, updatedAt: 0
  };
}
var managerState = defaultManager();
try {
  var savedManager = window.localStorage.getItem(MANAGER_KEY);
  var backupManager = window.localStorage.getItem(MANAGER_BACKUP_KEY);
  var parsedManager = savedManager ? JSON.parse(savedManager) : null;
  var parsedBackup = backupManager ? JSON.parse(backupManager) : null;
  if (parsedManager && typeof parsedManager === "object") {
    Object.keys(managerState).forEach(function (k) {
      if (parsedManager[k] !== undefined) managerState[k] = parsedManager[k];
    });
  }
  /* If an older cached script overwrote the save and stripped newer
     progression fields, restore them from the backup copy. Coins, season
     and profile stay from the primary save, which may be newer. */
  if (parsedBackup && typeof parsedBackup === "object" && parsedBackup.schemaVersion >= 2) {
    if (isFinite(parsedBackup.xp) && parsedBackup.xp > (managerState.xp || 0)) managerState.xp = parsedBackup.xp;
    ["achievements", "objectivesClaimed"].forEach(function (k) {
      var merged = {};
      [parsedBackup[k], managerState[k]].forEach(function (src) {
        if (src && typeof src === "object") Object.keys(src).forEach(function (key) { merged[key] = src[key]; });
      });
      managerState[k] = merged;
    });
    if (Array.isArray(parsedBackup.resultsHistory) &&
        parsedBackup.resultsHistory.length > (managerState.resultsHistory || []).length) {
      managerState.resultsHistory = parsedBackup.resultsHistory;
    }
    if (parsedBackup.squadOverrides && Object.keys(parsedBackup.squadOverrides).length &&
        !Object.keys(managerState.squadOverrides || {}).length) {
      managerState.squadOverrides = parsedBackup.squadOverrides;
    }
    if (!managerState.profile && parsedBackup.profile) managerState.profile = parsedBackup.profile;
    if (!managerState.season && parsedBackup.season) managerState.season = parsedBackup.season;
  }
  managerState.schemaVersion = 2;
} catch (e) { /* fresh manager state */ }
normalizeManagerState();

function normalizeManagerState() {
  var d = defaultManager();
  Object.keys(d).forEach(function (k) {
    if (managerState[k] === undefined || managerState[k] === null && d[k] !== null && k !== "profile" && k !== "season" && k !== "trainingFocus") {
      managerState[k] = d[k];
    }
  });
  if (!isFinite(managerState.coins)) managerState.coins = 100;
  if (!isFinite(managerState.xp) || managerState.xp < 0) managerState.xp = 0;
  if (!isFinite(managerState.seasonNumber) || managerState.seasonNumber < 1) managerState.seasonNumber = 1;
  ["upgrades", "tacticLevels", "best", "progress", "wizardTouched", "objectivesClaimed",
   "achievements", "squadOverrides", "playerCondition"].forEach(function (k) {
    if (!managerState[k] || typeof managerState[k] !== "object" || Array.isArray(managerState[k])) managerState[k] = {};
  });
  ["unlockedStyles", "leaderboard", "market", "resultsHistory"].forEach(function (k) {
    if (!Array.isArray(managerState[k])) managerState[k] = [];
  });
  if (!TRAINING[managerState.trainingFocus]) managerState.trainingFocus = null;
  for (var i = 0; i < 11; i++) {
    var c = managerState.playerCondition[i];
    if (!c || typeof c !== "object") c = { morale: 60, fatigue: 15 };
    c.morale = clamp(isFinite(c.morale) ? c.morale : 60, 0, 100);
    c.fatigue = clamp(isFinite(c.fatigue) ? c.fatigue : 15, 0, 100);
    managerState.playerCondition[i] = c;
    var o = managerState.squadOverrides[i];
    if (o && (!o.name || !o.role || !isFinite(o.rating))) delete managerState.squadOverrides[i];
  }
  managerState.market = managerState.market.filter(function (m) {
    return m && m.id && m.name && m.role && isFinite(m.rating) && isFinite(m.price);
  });
  if (!managerState.market.length) managerState.market = generateMarket();
  managerState.resultsHistory = managerState.resultsHistory.filter(function (r) {
    return r && r.opponent && isFinite(r.homeGoals) && isFinite(r.awayGoals);
  }).slice(-50);
}
function adoptStoredManager(stored) {
  var fresh = defaultManager();
  Object.keys(fresh).forEach(function (k) {
    managerState[k] = stored[k] !== undefined ? stored[k] : fresh[k];
  });
  normalizeManagerState();
}
function saveManager() {
  managerState.schemaVersion = 2;
  try {
    /* Multi-tab guard: if another tab saved a newer game, adopt it instead
       of overwriting it with this tab's stale state. */
    var storedRaw = window.localStorage.getItem(MANAGER_KEY);
    if (storedRaw) {
      var stored = JSON.parse(storedRaw);
      if (stored && isFinite(stored.updatedAt) && stored.updatedAt > (managerState.updatedAt || 0)) {
        adoptStoredManager(stored);
        var coinEl0 = document.getElementById("coinBalance");
        if (coinEl0) coinEl0.textContent = "Coins: " + managerState.coins;
        return;
      }
    }
    managerState.updatedAt = Date.now();
    var serialized = JSON.stringify(managerState);
    window.localStorage.setItem(MANAGER_KEY, serialized);
    window.localStorage.setItem(MANAGER_BACKUP_KEY, serialized);
  } catch (e) {}
  var coinEl = document.getElementById("coinBalance");
  if (coinEl) coinEl.textContent = "Coins: " + managerState.coins;
}
window.addEventListener("storage", function (event) {
  if (event.key !== MANAGER_KEY || !event.newValue) return;
  try {
    var stored = JSON.parse(event.newValue);
    if (stored && isFinite(stored.updatedAt) && stored.updatedAt > (managerState.updatedAt || 0)) {
      adoptStoredManager(stored);
      if (typeof renderClub === "function") renderClub();
      if (typeof renderMatchday === "function") renderMatchday();
      if (typeof renderLeague === "function") renderLeague();
      if (typeof renderDashboard === "function") renderDashboard();
    }
  } catch (e) {}
});
function markProgress(key) {
  if (!managerState.progress[key]) { managerState.progress[key] = true; saveManager(); }
  updateGuide();
}
function esc(str) {
  return String(str == null ? "" : str).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function encodePayload(obj) {
  var json = JSON.stringify(obj);
  var b64 = window.btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decodePayload(str) {
  var b64 = String(str).trim().replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4) b64 += "=";
  return JSON.parse(decodeURIComponent(escape(window.atob(b64))));
}
function copyText(text, textarea, message) {
  if (textarea) { textarea.value = text; }
  function done() { setStatus(message); markProgress("play"); }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(function () {
      if (textarea) { textarea.focus(); textarea.select(); }
      setStatus(message + " If it did not copy, select the text in the box and copy it.");
      markProgress("play");
    });
  } else {
    if (textarea) { textarea.focus(); textarea.select(); try { document.execCommand("copy"); } catch (e) {} }
    done();
  }
}
function baseUrl() {
  if (window.location.protocol.indexOf("http") === 0) {
    return window.location.origin + window.location.pathname;
  }
  return LIVE_URL;
}
function shareBoardLink() { return baseUrl() + "#board=" + encodePayload(state); }

/* ----- Views and mode ----- */
function setView(name) {
  document.body.setAttribute("data-view", name);
  document.querySelectorAll(".nav-tab").forEach(function (tab) {
    tab.classList.toggle("active", tab.getAttribute("data-view") === name);
  });
  ["club", "matchday", "tactics", "challenges", "community", "league"].forEach(function (v) {
    var elx = document.getElementById("view-" + v);
    if (elx) elx.classList.toggle("active", v === name);
  });
}
function setMode(mode) {
  managerState.mode = mode === "pro" ? "pro" : "beginner";
  document.body.classList.toggle("beginner", managerState.mode === "beginner");
  var b = document.getElementById("btnBeginner"), p = document.getElementById("btnPro");
  if (b) b.classList.toggle("active", managerState.mode === "beginner");
  if (p) p.classList.toggle("active", managerState.mode === "pro");
  saveManager();
}

/* ----- Beginner guide ----- */
var GUIDE = [
  ["formation", "Pick a formation", "Next step: tap a formation under Formations, or tap a one-tap tactic."],
  ["move", "Move a player", "Next step: drag any lime player to a new spot on the pitch."],
  ["draw", "Draw a run or pass", "Next step: tap Run arrow or Pass arrow, then drag on the pitch."],
  ["frame", "Add a frame", "Next step: tap Add frame from current positions, then move players again."],
  ["play", "Play or share", "Next step: press Play to watch it move, or copy a share link for a friend."]
];
function updateGuide() {
  var list = document.getElementById("guideSteps");
  if (!list) return;
  if (state.drawings.length) managerState.progress.draw = true;
  var next = null;
  GUIDE.forEach(function (g) {
    var li = list.querySelector('[data-guide="' + g[0] + '"]');
    var done = !!managerState.progress[g[0]];
    if (li) {
      li.classList.toggle("done", done);
      li.classList.toggle("current", !done && !next);
    }
    if (!done && !next) next = g;
  });
  var hint = document.getElementById("nextStepHint");
  if (hint) hint.textContent = next ? next[2] : "Guide complete. Now try a challenge or play a match in Matchday.";
}

/* ----- Board builders for templates and challenges ----- */
function buildBoard(opts) {
  var s = {
    title: opts.title, subtitle: opts.subtitle || "",
    orientation: "landscape", showGuides: true,
    teams: { home: makeTeam(opts.home, false), away: makeTeam(opts.away, true) },
    ball: opts.ball || { x: 38, y: 32 },
    drawings: opts.drawings || [], frames: [], speed: 1, loop: true
  };
  if (opts.highlight != null && s.teams.home.players[opts.highlight]) {
    s.teams.home.players[opts.highlight].highlight = true;
  }
  if (opts.shift) {
    s.frames.push(captureFrame(s, "Frame 1 - Starting shape"));
    opts.shift.forEach(function (mv) {
      var pl = s.teams.home.players[mv[0]];
      if (pl) { pl.x = clamp(pl.x + mv[1], 2, 98); pl.y = clamp(pl.y + mv[2], 2, 62); }
    });
    if (opts.ball2) s.ball = opts.ball2;
    s.frames.push(captureFrame(s, "Frame 2 - The move"));
    applyFramePositions(s, s.frames[0]);
  } else {
    s.frames.push(captureFrame(s, "Frame 1 - Starting shape"));
  }
  return s;
}
function loadBoard(newState, message) {
  stopAnimation(false);
  resetMotion();
  pushHistory();
  state = normaliseState(clone(newState));
  selected = null;
  activeFrameIndex = 0;
  tool = "move";
  syncControls(); render(); save();
  if (message) setStatus(message);
}
var TEMPLATES = [
  { id: "pressing-trap", name: "Pressing Trap", desc: "Force them wide, then jump together.",
    build: function () { return buildBoard({ title: "The Pressing Trap", subtitle: "Show them wide, then win it together",
      home: "4-3-3", away: "4-4-2", ball: { x: 68, y: 10 }, highlight: 8,
      drawings: [ { id: uid(), type: "run", x1: 58, y1: 10, x2: 70, y2: 8 },
                  { id: uid(), type: "zone", cx: 74, cy: 12, rx: 10, ry: 9 } ],
      shift: [[8, 10, -2], [9, 6, -8], [6, 8, -6]], ball2: { x: 74, y: 10 } }); } },
  { id: "false-9", name: "False 9", desc: "The striker drops deep and drags a defender out.",
    build: function () { return buildBoard({ title: "The False 9", subtitle: "The striker who is not there",
      home: "4-3-3", away: "4-4-2", ball: { x: 48, y: 32 }, highlight: 9,
      drawings: [ { id: uid(), type: "run", x1: 62, y1: 32, x2: 50, y2: 32 },
                  { id: uid(), type: "pass", x1: 43, y1: 19, x2: 52, y2: 30 } ],
      shift: [[9, -12, 0], [8, 8, 6], [10, 8, -6]], ball2: { x: 52, y: 31 } }); } },
  { id: "overlap", name: "Overlap Overload", desc: "Two vs one out wide. The full-back flies past.",
    build: function () { return buildBoard({ title: "Overlap Overload", subtitle: "Two vs one on the wing",
      home: "4-2-3-1", away: "4-4-2", ball: { x: 56, y: 12 }, highlight: 1,
      drawings: [ { id: uid(), type: "run", x1: 30, y1: 8, x2: 66, y2: 6 },
                  { id: uid(), type: "zone", cx: 62, cy: 12, rx: 12, ry: 10 } ],
      shift: [[1, 30, -2], [8, 6, 8]], ball2: { x: 64, y: 9 } }); } },
  { id: "counter", name: "Counter-Attack", desc: "Win it, then three passes and you are in.",
    build: function () { return buildBoard({ title: "Counter-Attack", subtitle: "Win it and go, fast",
      home: "4-4-2", away: "4-3-3", ball: { x: 34, y: 36 }, highlight: 10,
      drawings: [ { id: uid(), type: "pass", x1: 36, y1: 36, x2: 52, y2: 30 },
                  { id: uid(), type: "run", x1: 60, y1: 40, x2: 80, y2: 34 } ],
      shift: [[8, 14, 4], [9, 16, -2], [10, 18, -4]], ball2: { x: 66, y: 33 } }); } },
  { id: "bus", name: "Park the Bus", desc: "Five at the back. Nothing gets through.",
    build: function () { return buildBoard({ title: "Park the Bus", subtitle: "Low block, no way through",
      home: "5-3-2", away: "4-3-3", ball: { x: 58, y: 32 }, highlight: 3,
      drawings: [ { id: uid(), type: "zone", cx: 24, cy: 32, rx: 16, ry: 22 } ],
      shift: [[7, -4, 4], [8, -4, -4], [6, -3, 0]], ball2: { x: 52, y: 30 } }); } }
];

/* ----- Challenges ----- */
function countDrawings(type) {
  return state.drawings.filter(function (d) { return d.type === type; }).length;
}
function anyHighlight() {
  return state.teams.home.players.some(function (p) { return p.highlight; }) ||
         state.teams.away.players.some(function (p) { return p.highlight; });
}
function req(label, points, test) { return { label: label, points: points, test: test }; }
var CHALLENGES = [
  { id: "break-press", name: "Break the Press", difficulty: "Easy",
    brief: "They are pressing high. Play out calmly: use a 4-3-3, show two passes, one run into space, and animate it.",
    start: function () { return buildBoard({ title: "Break the Press", subtitle: "Your turn: play out from the back", home: "4-4-2", away: "4-3-3", ball: { x: 20, y: 32 } }); },
    requirements: [
      req("Your team in a 4-3-3", 20, function () { return state.teams.home.formation === "4-3-3"; }),
      req("At least 2 pass arrows", 25, function () { return countDrawings("pass") >= 2; }),
      req("At least 1 run arrow", 20, function () { return countDrawings("run") >= 1; }),
      req("At least 2 animation frames", 20, function () { return state.frames.length >= 2; }),
      req("Highlight the free player", 15, anyHighlight)
    ] },
  { id: "false-9-dilemma", name: "False 9 Dilemma", difficulty: "Medium",
    brief: "Drag a centre-back out of position. Use a 4-3-3, drop your striker deep, and show the run in behind.",
    start: function () { return buildBoard({ title: "False 9 Dilemma", subtitle: "Your turn: drag the defender out", home: "4-3-3", away: "4-4-2", ball: { x: 46, y: 32 } }); },
    requirements: [
      req("Your team in a 4-3-3", 15, function () { return state.teams.home.formation === "4-3-3"; }),
      req("Striker (No.9) dropped into midfield (left of halfway)", 25, function () {
        var st = state.teams.home.players.filter(function (p) { return p.number === "9"; })[0];
        return !!st && st.x < 50;
      }),
      req("At least 1 run arrow in behind", 20, function () { return countDrawings("run") >= 1; }),
      req("At least 1 pass arrow", 15, function () { return countDrawings("pass") >= 1; }),
      req("At least 2 animation frames", 15, function () { return state.frames.length >= 2; }),
      req("Give your board a custom title", 10, function () { return state.title.trim().length > 3 && state.title !== "False 9 Dilemma"; })
    ] },
  { id: "overlap-overload", name: "Overlap Overload", difficulty: "Easy",
    brief: "Create a 2 vs 1 on the wing. Show the overlap run and highlight the wide zone.",
    start: function () { return buildBoard({ title: "Overlap Overload", subtitle: "Your turn: two vs one out wide", home: "4-2-3-1", away: "4-4-2", ball: { x: 54, y: 14 } }); },
    requirements: [
      req("At least 1 run arrow (the overlap)", 25, function () { return countDrawings("run") >= 1; }),
      req("Highlight zone out wide", 25, function () { return countDrawings("zone") >= 1; }),
      req("At least 1 pass arrow", 20, function () { return countDrawings("pass") >= 1; }),
      req("At least 2 animation frames", 20, function () { return state.frames.length >= 2; }),
      req("Highlight a player", 10, anyHighlight)
    ] },
  { id: "counter-3", name: "Counter in 3 Passes", difficulty: "Medium",
    brief: "Win it deep and score fast. Three passes, two runners, ball finishing in the final third.",
    start: function () { return buildBoard({ title: "Counter in 3 Passes", subtitle: "Your turn: three passes and in", home: "4-4-2", away: "4-3-3", ball: { x: 30, y: 36 } }); },
    requirements: [
      req("At least 3 pass arrows", 30, function () { return countDrawings("pass") >= 3; }),
      req("At least 2 run arrows", 25, function () { return countDrawings("run") >= 2; }),
      req("Ball in the final third", 20, function () { return state.ball.x >= 67; }),
      req("At least 2 animation frames", 15, function () { return state.frames.length >= 2; }),
      req("Highlight a player", 10, anyHighlight)
    ] },
  { id: "park-bus", name: "Park the Bus", difficulty: "Easy",
    brief: "Protect a 1-0 lead. Five at the back, a compact zone, and no gaps.",
    start: function () { return buildBoard({ title: "Park the Bus", subtitle: "Your turn: protect the lead", home: "4-4-2", away: "4-3-3", ball: { x: 56, y: 32 } }); },
    requirements: [
      req("Your team in a 5-3-2", 30, function () { return state.teams.home.formation === "5-3-2"; }),
      req("Highlight zone protecting your box", 25, function () { return countDrawings("zone") >= 1; }),
      req("At least 8 of your players in your own half", 25, function () {
        return state.teams.home.players.filter(function (p) { return p.x < 50; }).length >= 8;
      }),
      req("At least 2 animation frames", 20, function () { return state.frames.length >= 2; })
    ] },
  { id: "box-midfield", name: "Box Midfield", difficulty: "Hard",
    brief: "Build a 3-2-5 in possession with a box midfield. Control the centre, fill five lanes.",
    start: function () { return buildBoard({ title: "Box Midfield", subtitle: "Your turn: build the 3-2-5", home: "4-3-3", away: "4-4-2", ball: { x: 40, y: 32 } }); },
    requirements: [
      req("Your team in a 3-2-5", 30, function () { return state.teams.home.formation === "3-2-5"; }),
      req("At least 2 pass arrows", 20, function () { return countDrawings("pass") >= 2; }),
      req("At least 1 run arrow", 15, function () { return countDrawings("run") >= 1; }),
      req("Highlight zone in midfield", 15, function () { return countDrawings("zone") >= 1; }),
      req("At least 3 animation frames", 20, function () { return state.frames.length >= 3; })
    ] }
];
function challengeById(id) {
  return CHALLENGES.filter(function (c) { return c.id === id; })[0] || null;
}
function scoreChallenge(ch) {
  var total = 0, max = 0;
  var rows = ch.requirements.map(function (r) {
    var met = false;
    try { met = !!r.test(); } catch (e) { met = false; }
    max += r.points;
    if (met) total += r.points;
    return { label: r.label, points: r.points, met: met };
  });
  return { score: max ? Math.round((total / max) * 100) : 0, rows: rows };
}
function badgeFor(score) {
  if (score >= 85) return "Gold";
  if (score >= 70) return "Silver";
  if (score >= 50) return "Bronze";
  return "No badge yet";
}
var currentChallenge = null;
var challengeStartedAt = 0;
function elapsedSec() {
  return challengeStartedAt ? Math.floor((Date.now() - challengeStartedAt) / 1000) : 0;
}
function fmtTime(sec) {
  var m = Math.floor(sec / 60), s = sec % 60;
  return m + ":" + (s < 10 ? "0" : "") + s;
}
function renderChallengeList() {
  var box = document.getElementById("challengeList");
  if (!box) return;
  box.innerHTML = "";
  CHALLENGES.forEach(function (ch) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn challenge-btn" + (currentChallenge && currentChallenge.id === ch.id ? " active" : "");
    btn.setAttribute("data-challenge", ch.id);
    var best = managerState.best[ch.id];
    btn.innerHTML = esc(ch.name) + " · " + esc(ch.difficulty) +
      "<small>" + esc(ch.brief) + (best != null ? " Best score: " + best + " (" + badgeFor(best) + ")." : "") + "</small>";
    btn.addEventListener("click", function () { startChallenge(ch.id); });
    box.appendChild(btn);
  });
}
function startChallenge(id) {
  var ch = challengeById(id);
  if (!ch) return;
  currentChallenge = ch;
  challengeStartedAt = Date.now();
  loadBoard(ch.start(), "Challenge started: " + ch.name + ". Build the tactic, then submit your score.");
  setView("challenges");
  renderChallengeList();
  updateChallengePanel();
}
function updateChallengePanel() {
  var detail = document.getElementById("challengeDetail");
  var banner = document.getElementById("challengeBanner");
  if (!currentChallenge) {
    if (detail) detail.hidden = true;
    if (banner) banner.hidden = true;
    return;
  }
  var result = scoreChallenge(currentChallenge);
  if (detail) detail.hidden = false;
  var title = document.getElementById("challengeTitle");
  if (title) title.textContent = currentChallenge.name + " (" + currentChallenge.difficulty + ")";
  var brief = document.getElementById("challengeBrief");
  if (brief) brief.textContent = currentChallenge.brief;
  var scoreEl = document.getElementById("challengeScore");
  if (scoreEl) scoreEl.textContent = result.score;
  var badgeEl = document.getElementById("challengeBadge");
  if (badgeEl) badgeEl.textContent = badgeFor(result.score);
  var list = document.getElementById("challengeChecklist");
  if (list) {
    list.innerHTML = result.rows.map(function (r) {
      return '<li class="' + (r.met ? "met" : "") + '">' + (r.met ? "✓ " : "○ ") +
        esc(r.label) + '<span class="pts">' + r.points + " pts</span></li>";
    }).join("");
  }
  if (banner) {
    banner.hidden = false;
    banner.textContent = "Challenge: " + currentChallenge.name + " — live score " + result.score +
      "/100 (" + badgeFor(result.score) + "). Tick off the checklist in Challenges, then submit.";
  }
}
function renderLeaderboard() {
  var box = document.getElementById("leaderboardBox");
  if (!box) return;
  var entries = managerState.leaderboard.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 20);
  if (!entries.length) {
    box.innerHTML = '<p class="note">No scores yet. Complete a challenge or import a rival score code.</p>';
    return;
  }
  box.innerHTML = '<table class="board-table"><thead><tr><th>Player</th><th>Challenge</th><th>Score</th><th>Badge</th></tr></thead><tbody>' +
    entries.map(function (e) {
      return "<tr><td>" + esc(e.name) + (e.rival ? ' <span class="tag">Rival</span>' : "") + "</td><td>" +
        esc(e.challenge) + "</td><td>" + e.score + "</td><td>" + esc(e.badge) + "</td></tr>";
    }).join("") + "</tbody></table>" +
    '<p class="note">Saved on this device only. Share score codes to compete with friends.</p>';
}
function resultText(name, ch, score) {
  return "I scored " + score + "/100 (" + badgeFor(score) + ") on the Footballtea \"" + ch.name +
    "\" tactics challenge. Think you can beat it? Play free: " + LIVE_URL + " #challenge=" + ch.id;
}
function submitScore() {
  if (!currentChallenge) { setStatus("Pick a challenge first."); return; }
  var nameInput = document.getElementById("inputDisplayName");
  var name = (nameInput && nameInput.value.trim()) || managerState.displayName ||
    (managerState.profile && managerState.profile.manager) || "Manager";
  managerState.displayName = name;
  var score = scoreChallenge(currentChallenge).score;
  var entry = {
    name: name, challengeId: currentChallenge.id, challenge: currentChallenge.name,
    score: score, badge: badgeFor(score), timeSec: elapsedSec(),
    date: new Date().toISOString().slice(0, 10), rival: false
  };
  managerState.leaderboard.push(entry);
  var prevBest = managerState.best[currentChallenge.id];
  var coins = 0;
  if (prevBest == null || score > prevBest) {
    managerState.best[currentChallenge.id] = score;
    coins = Math.max(10, Math.round(score / 2));
    managerState.coins += coins;
  }
  saveManager();
  var code = "FT-SCORE-" + encodePayload(entry);
  var codeOut = document.getElementById("scoreCodeOut");
  if (codeOut) codeOut.value = code;
  var textOut = document.getElementById("resultTextOut");
  if (textOut) textOut.value = resultText(name, currentChallenge, score);
  var rewards = checkProgression();
  renderLeaderboard();
  renderChallengeList();
  renderDashboard();
  renderRecords();
  markProgress("play");
  setStatus("Score submitted: " + score + "/100 (" + entry.badge + ")" +
    (coins ? ". New best, +" + coins + " coins." : ". Beat your best to earn more coins.") +
    " Copy your score code and challenge a friend." +
    (rewards.length ? " " + rewards.join(" · ") : ""));
}

/* ----- Manager club, squad, season ----- */
function conditionFor(index) {
  var c = managerState.playerCondition[index] || { morale: 60, fatigue: 15 };
  return { morale: clamp(c.morale, 0, 100), fatigue: clamp(c.fatigue, 0, 100) };
}
function fatigueLabel(f) { return f >= 65 ? "Tired" : f >= 40 ? "OK" : "Fresh"; }
function moraleLabel(m) { return m >= 70 ? "Happy" : m >= 45 ? "OK" : "Low"; }
function squadPlayers() {
  return SQUAD_BASE.map(function (p, i) {
    var o = managerState.squadOverrides[i];
    var base = o ? [o.name, o.role, o.rating, o.pace, o.passing, o.defending] : p;
    var up = managerState.upgrades[i] || 0;
    var cond = conditionFor(i);
    return { index: i, name: base[0], role: base[1], rating: Math.min(95, base[2] + up),
      pace: Math.min(99, base[3] + up), passing: Math.min(99, base[4] + up),
      defending: Math.min(99, base[5] + up), upgrades: up, bought: !!o,
      morale: cond.morale, fatigue: cond.fatigue,
      moraleLabel: moraleLabel(cond.morale), fatigueLabel: fatigueLabel(cond.fatigue) };
  });
}
function squadConditionAverages() {
  var squad = squadPlayers();
  var morale = squad.reduce(function (a, p) { return a + p.morale; }, 0) / squad.length;
  var fatigue = squad.reduce(function (a, p) { return a + p.fatigue; }, 0) / squad.length;
  var effectiveFatigue = managerState.trainingFocus === "Recovery"
    ? Math.max(0, fatigue - 25) : fatigue;
  return { morale: morale, fatigue: fatigue, effectiveFatigue: effectiveFatigue };
}
function styleSynergy(style, formation) {
  var s = STYLES[style];
  return s && s.best.indexOf(formation) !== -1 ? 2 : 0;
}
function bestChallengeAvg() {
  var vals = Object.keys(managerState.best).map(function (k) { return managerState.best[k]; });
  if (!vals.length) return 0;
  return vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
}
function teamRatingBreakdown() {
  if (!managerState.profile) return { total: 0, squad: 0, fit: 0, tactic: 0, board: 0, morale: 0, fatigue: 0, training: 0 };
  var squad = squadPlayers();
  var avg = squad.reduce(function (a, p) { return a + p.rating; }, 0) / squad.length;
  var cond = squadConditionAverages();
  var parts = {
    squad: avg,
    fit: styleSynergy(managerState.profile.style, managerState.profile.formation),
    tactic: managerState.tacticLevels[managerState.profile.style] || 0,
    board: Math.round((bestChallengeAvg() / 100) * 3),
    morale: Math.round(clamp((cond.morale - 60) / 20, -2, 2)),
    fatigue: -Math.round(clamp(cond.effectiveFatigue / 25, 0, 3)),
    training: managerState.trainingFocus && managerState.trainingFocus !== "Recovery" ? 1 : 0
  };
  parts.total = Math.round(parts.squad + parts.fit + parts.tactic + parts.board +
    parts.morale + parts.fatigue + parts.training);
  return parts;
}
function teamRating() { return teamRatingBreakdown().total; }
function blankStats() { return { P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0 }; }
function makeLeagueTeam(id, name, manager, kind, rating, style, formation, colour) {
  var t = { id: id, name: name, manager: manager, kind: kind, rating: rating,
    style: style, formation: formation, colour: colour || "#b6f09c" };
  Object.assign(t, blankStats());
  return t;
}
function ensureSeason() {
  if (managerState.season && managerState.season.teams && managerState.season.teams.length) return;
  var teams = CPU_CLUBS.map(function (c, i) {
    return makeLeagueTeam("cpu-" + i, c[0], c[1], "cpu", c[2], c[3], c[4], BADGE_COLOURS[i % BADGE_COLOURS.length]);
  });
  if (managerState.profile) {
    teams.unshift(makeLeagueTeam("you", managerState.profile.club, managerState.profile.manager,
      "you", teamRating(), managerState.profile.style, managerState.profile.formation, managerState.profile.colour));
  }
  managerState.season = {
    teams: teams,
    queue: teams.filter(function (t) { return t.kind !== "you"; }).map(function (t) { return t.id; }),
    form: [], finished: false, lastResult: ""
  };
  saveManager();
}
function syncUserTeam() {
  if (!managerState.profile) return;
  ensureSeason();
  var you = managerState.season.teams.filter(function (t) { return t.kind === "you"; })[0];
  if (!you) {
    you = makeLeagueTeam("you", managerState.profile.club, managerState.profile.manager, "you",
      teamRating(), managerState.profile.style, managerState.profile.formation, managerState.profile.colour);
    managerState.season.teams.unshift(you);
  }
  you.name = managerState.profile.club;
  you.manager = managerState.profile.manager;
  you.rating = teamRating();
  you.style = managerState.profile.style;
  you.formation = managerState.profile.formation;
  you.colour = managerState.profile.colour;
}
function sortedLeague() {
  ensureSeason();
  return managerState.season.teams.slice().sort(function (a, b) {
    return b.Pts - a.Pts || (b.GF - b.GA) - (a.GF - a.GA) || b.GF - a.GF || a.name.localeCompare(b.name);
  });
}
function formationEdge(a, b) {
  var beats = { "4-3-3>4-4-2": 0.22, "4-4-2>3-5-2": 0.18, "3-5-2>4-3-3": 0.18,
    "4-2-3-1>4-4-2": 0.2, "5-3-2>4-3-3": 0.12, "3-2-5>4-4-2": 0.25, "4-3-3>5-3-2": -0.1 };
  return beats[a + ">" + b] || 0;
}
function styleEdge(a, b) {
  var beats = { "High Press>Possession": 0.25, "Counter-Attack>High Press": 0.3,
    "Possession>Park the Bus": 0.22, "Park the Bus>Counter-Attack": 0.12,
    "High Press>Park the Bus": 0.1, "Possession>Counter-Attack": 0.08 };
  return beats[a + ">" + b] || 0;
}
function poisson(lambda) {
  var L = Math.exp(-lambda), k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L && k < 8);
  return k - 1;
}
function trainingModifiers() {
  var t = managerState.trainingFocus;
  if (t === "Finishing") return { homeXg: 0.22, awayXg: 0, fatigue: 3 };
  if (t === "Pressing") return { homeXg: 0.14, awayXg: -0.12, fatigue: 7 };
  if (t === "Defending") return { homeXg: -0.05, awayXg: -0.22, fatigue: 3 };
  if (t === "Recovery") return { homeXg: 0.05, awayXg: 0, fatigue: -22 };
  return { homeXg: 0, awayXg: 0, fatigue: 0 };
}
function expectedGoals(home, away, userIsHome, extra) {
  extra = extra || {};
  var ratingDiff = (home.rating - away.rating) * 0.09;
  var boardBonus = userIsHome ? (bestChallengeAvg() / 100) * 0.35 : 0;
  var train = userIsHome ? trainingModifiers() : { homeXg: 0, awayXg: 0 };
  var homeXg = 1.35 + ratingDiff + formationEdge(home.formation, away.formation) +
    styleEdge(home.style, away.style) + boardBonus + 0.18 + train.homeXg + (extra.homeXg || 0);
  var awayXg = 1.15 - ratingDiff + formationEdge(away.formation, home.formation) +
    styleEdge(away.style, home.style) + train.awayXg + (extra.awayXg || 0);
  if (home.style === "Park the Bus") { homeXg -= 0.35; awayXg -= 0.3; }
  if (away.style === "Park the Bus") { awayXg -= 0.35; homeXg -= 0.3; }
  return { homeXg: clamp(homeXg, 0.2, 3.6), awayXg: clamp(awayXg, 0.2, 3.4) };
}
function simulateMatch(home, away, userIsHome) {
  var xg = expectedGoals(home, away, userIsHome);
  return { homeGoals: poisson(xg.homeXg), awayGoals: poisson(xg.awayXg), homeXg: xg.homeXg, awayXg: xg.awayXg };
}
function scorerPool(team) {
  if (team.kind === "you") return squadPlayers().slice(5).map(function (p) { return p.name; });
  if (team.squadNames && team.squadNames.length) return team.squadNames.slice(5);
  return ["No. 9", "No. 10", "No. 11", "No. 7", "No. 8"];
}
function pickScorers(team, goals, minutes) {
  var names = scorerPool(team);
  var out = [];
  for (var i = 0; i < goals; i++) {
    out.push({ name: names[Math.floor(Math.random() * names.length)],
      minute: minutes && minutes[i] != null ? minutes[i] : 5 + Math.floor(Math.random() * 85) });
  }
  return out.sort(function (a, b) { return a.minute - b.minute; });
}
function scorerText(list) {
  return list.map(function (g) { return g.name + " " + g.minute + "'"; }).join(", ");
}
function scorersFor(team, goals) {
  var names;
  if (team.kind === "you") {
    names = squadPlayers().slice(6).map(function (p) { return p.name; });
  } else if (team.squadNames && team.squadNames.length) {
    names = team.squadNames.slice(6);
  } else {
    names = ["No. 9", "No. 10", "No. 11", "No. 7", "No. 8"];
  }
  var out = [];
  for (var i = 0; i < goals; i++) {
    out.push(names[Math.floor(Math.random() * names.length)] + " " + (5 + Math.floor(Math.random() * 85)) + "'");
  }
  return out;
}
function applyResult(home, away, hg, ag) {
  home.P++; away.P++;
  home.GF += hg; home.GA += ag; away.GF += ag; away.GA += hg;
  if (hg > ag) { home.W++; away.L++; home.Pts += 3; }
  else if (hg < ag) { away.W++; home.L++; away.Pts += 3; }
  else { home.D++; away.D++; home.Pts++; away.Pts++; }
}
function nextOpponent() {
  ensureSeason();
  var id = managerState.season.queue[0];
  return managerState.season.teams.filter(function (t) { return t.id === id; })[0] || null;
}
/* ----- XP, objectives, achievements ----- */
function managerLevel() { return Math.floor(managerState.xp / 100) + 1; }
function xpInLevel() { return managerState.xp % 100; }
function seasonResults() {
  return managerState.resultsHistory.filter(function (r) {
    return r.seasonNumber === managerState.seasonNumber && r.isLeague;
  });
}
function leaguePosition() {
  if (!managerState.profile) return null;
  var table = sortedLeague();
  for (var i = 0; i < table.length; i++) if (table[i].kind === "you") return i + 1;
  return null;
}
var OBJECTIVES = [
  { id: "win-3", name: "Win 3 league matches", target: 3, coins: 80, xp: 40, seasonal: true,
    progress: function () { return seasonResults().filter(function (r) { return r.outcome === "W"; }).length; } },
  { id: "score-10", name: "Score 10 league goals", target: 10, coins: 80, xp: 40, seasonal: true,
    progress: function () { return seasonResults().reduce(function (a, r) { return a + r.homeGoals; }, 0); } },
  { id: "clean-2", name: "Keep 2 clean sheets", target: 2, coins: 60, xp: 30, seasonal: true,
    progress: function () { return seasonResults().filter(function (r) { return r.awayGoals === 0; }).length; } },
  { id: "challenge-70", name: "Reach a 70 challenge score", target: 70, coins: 60, xp: 30, seasonal: false,
    progress: function () {
      var vals = Object.keys(managerState.best).map(function (k) { return managerState.best[k]; });
      return vals.length ? Math.max.apply(null, vals) : 0;
    } },
  { id: "top-3", name: "Finish the season in the top 3", target: 1, coins: 150, xp: 80, seasonal: true,
    progress: function () {
      if (!managerState.season || !managerState.season.finished) return 0;
      var pos = leaguePosition();
      return pos && pos <= 3 ? 1 : 0;
    },
    detail: function () {
      var pos = leaguePosition();
      if (!pos) return "Create a club to start.";
      return managerState.season && managerState.season.finished
        ? "Finished " + pos + "."
        : "Currently " + pos + ". Reward pays at full time of the final match.";
    } }
];
function objectiveKey(obj) {
  return obj.seasonal ? managerState.seasonNumber + ":" + obj.id : obj.id;
}
var ACHIEVEMENTS = [
  { id: "first-win", name: "First Win", desc: "Win your first match.", test: function () {
      return managerState.resultsHistory.some(function (r) { return r.outcome === "W"; }); } },
  { id: "three-row", name: "On Fire", desc: "Win 3 matches in a row.", test: function () {
      var streak = 0, best = 0;
      managerState.resultsHistory.forEach(function (r) {
        streak = r.outcome === "W" ? streak + 1 : 0;
        if (streak > best) best = streak;
      });
      return best >= 3; } },
  { id: "gold-challenge", name: "Gold Tactician", desc: "Score 85+ in a challenge.", test: function () {
      return Object.keys(managerState.best).some(function (k) { return managerState.best[k] >= 85; }); } },
  { id: "bought-player", name: "First Signing", desc: "Buy a player in the transfer market.", test: function () {
      return Object.keys(managerState.squadOverrides).length > 0; } },
  { id: "level-3", name: "Rising Manager", desc: "Reach manager level 3.", test: function () { return managerLevel() >= 3; } },
  { id: "level-5", name: "Top Manager", desc: "Reach manager level 5.", test: function () { return managerLevel() >= 5; } },
  { id: "promoted", name: "Promoted", desc: "Finish a season in the top 2.", test: function () {
      return !!(managerState.season && managerState.season.finished && leaguePosition() <= 2); } },
  { id: "champion", name: "Champions", desc: "Win the league.", test: function () {
      return !!(managerState.season && managerState.season.finished && leaguePosition() === 1); } }
];
function checkProgression() {
  var messages = [];
  for (var round = 0; round < 4; round++) {
    var changed = false;
    if (managerState.profile) {
      OBJECTIVES.forEach(function (obj) {
        var key = objectiveKey(obj);
        if (managerState.objectivesClaimed[key]) return;
        var value = 0;
        try { value = obj.progress(); } catch (e) { value = 0; }
        if (value >= obj.target) {
          managerState.objectivesClaimed[key] = true;
          managerState.coins += obj.coins;
          managerState.xp += obj.xp;
          messages.push("Objective complete: " + obj.name + " (+" + obj.coins + " coins, +" + obj.xp + " XP)");
          changed = true;
        }
      });
    }
    ACHIEVEMENTS.forEach(function (ach) {
      if (managerState.achievements[ach.id]) return;
      var done = false;
      try { done = !!ach.test(); } catch (e) { done = false; }
      if (done) {
        managerState.achievements[ach.id] = new Date().toISOString().slice(0, 10);
        managerState.xp += 15;
        messages.push("Trophy unlocked: " + ach.name + " (+15 XP)");
        changed = true;
      }
    });
    if (!changed) break;
  }
  if (messages.length) managerState.lastReward = messages.join(" · ");
  saveManager();
  return messages;
}

/* ----- Transfer market ----- */
function roleGroup(role) {
  if (role === "GK") return "GK";
  if (["LB", "LCB", "RCB", "RB"].indexOf(role) !== -1) return "DEF";
  if (["DM", "LCM", "RCM"].indexOf(role) !== -1) return "MID";
  return "FWD";
}
function generateMarket() {
  var taken = {};
  SQUAD_BASE.forEach(function (p) { taken[p[0]] = true; });
  Object.keys(managerState.squadOverrides || {}).forEach(function (k) {
    taken[managerState.squadOverrides[k].name] = true;
  });
  var pool = MARKET_POOL.filter(function (p) { return !taken[p[0]]; }).slice();
  for (var i = pool.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
  }
  var wanted = ["GK", "LB", "RCB", "DM", "LCM", "ST", "RW", "LW", "RB", "RCM"];
  var picked = [];
  wanted.forEach(function (role) {
    if (picked.length >= 6) return;
    var found = pool.filter(function (p) {
      return p[1] === role && !picked.some(function (x) { return x[0] === p[0]; });
    })[0];
    if (found) picked.push(found);
  });
  pool.forEach(function (p) {
    if (picked.length < 6 && !picked.some(function (x) { return x[0] === p[0]; })) picked.push(p);
  });
  return picked.slice(0, 6).map(function (p, idx) {
    var rating = 73 + Math.floor(Math.random() * 10); /* 73-82 */
    if (p[1] === "ST" || p[1] === "LW" || p[1] === "RW") rating += 1;
    rating = Math.min(84, rating);
    var pace = clamp(rating + Math.floor(Math.random() * 17) - 6, 40, 95);
    var passing = clamp(rating + Math.floor(Math.random() * 15) - 7, 40, 95);
    var defending = p[1] === "GK" || roleGroup(p[1]) === "DEF"
      ? clamp(rating + Math.floor(Math.random() * 11) - 3, 40, 95)
      : clamp(rating - 18 + Math.floor(Math.random() * 15), 30, 80);
    var price = Math.max(70, 60 + (rating - 72) * 30 + Math.floor(Math.random() * 21) - 10);
    return { id: "m" + Date.now() + "-" + idx + "-" + Math.floor(Math.random() * 100000),
      name: p[0], role: p[1], rating: rating, pace: pace, passing: passing,
      defending: defending, price: price };
  });
}
function replacementFor(listing) {
  var squad = squadPlayers();
  var sameRole = squad.filter(function (p) { return p.role === listing.role; });
  var candidates = sameRole.length ? sameRole
    : squad.filter(function (p) { return roleGroup(p.role) === roleGroup(listing.role); });
  return candidates.slice().sort(function (a, b) { return a.rating - b.rating; })[0] || squad[0];
}
function tradeInValue(player) { return 35 + Math.max(0, player.rating - 70) * 5; }
function marketNetPrice(listing) {
  return Math.max(25, listing.price - tradeInValue(replacementFor(listing)));
}
var pendingMarketId = null;
function buyMarketPlayer(id) {
  if (liveMatch && !liveMatch.recorded) {
    setStatus("Transfers are locked during a live match. Finish the match first.");
    return false;
  }
  var listing = managerState.market.filter(function (m) { return m.id === id; })[0];
  if (!listing) { setStatus("That player is no longer on the market."); return false; }
  var replaced = replacementFor(listing);
  var net = marketNetPrice(listing);
  if (managerState.coins < net) {
    setStatus("Not enough coins for " + listing.name + ". You need " + net +
      " coins after trade-in and have " + managerState.coins + ". Win matches or challenges first.");
    return false;
  }
  managerState.coins -= net;
  managerState.squadOverrides[replaced.index] = {
    name: listing.name, role: listing.role, rating: listing.rating,
    pace: listing.pace, passing: listing.passing, defending: listing.defending
  };
  managerState.upgrades[replaced.index] = 0;
  managerState.playerCondition[replaced.index] = { morale: 70, fatigue: 10 };
  managerState.market = managerState.market.filter(function (m) { return m.id !== id; });
  pendingMarketId = null;
  managerState.xp += 10;
  var rewards = checkProgression();
  saveManager();
  renderClub(); renderMatchday();
  setStatus("Signed " + listing.name + " (" + listing.rating + ") for " + net + " coins after trade-in. " +
    replaced.name + " leaves, squad stays at 11. Team rating " + teamRating() + "." +
    (rewards.length ? " " + rewards.join(" · ") : ""));
  return true;
}
function refreshMarket() {
  if (managerState.coins < 10) {
    setStatus("Not enough coins to refresh the market. It refreshes free after your next match.");
    return;
  }
  managerState.coins -= 10;
  managerState.marketRefreshes++;
  managerState.market = generateMarket();
  pendingMarketId = null;
  saveManager(); renderClub();
  setStatus("Transfer market refreshed for 10 coins. New fictional players are listed.");
}

/* ----- Training and condition ----- */
function chooseTraining(focus) {
  if (!TRAINING[focus]) return;
  if (liveMatch && !liveMatch.recorded) {
    setStatus("Training is locked during a live match. Finish the match first.");
    return;
  }
  managerState.trainingFocus = focus;
  saveManager();
  renderMatchday(); renderDashboard();
  setStatus("Training set: " + focus + ". " + TRAINING[focus].desc + " It applies to your next match.");
}
function updateConditionAfterMatch(outcome, homeScorers, extraFatigue) {
  var train = trainingModifiers();
  var base = 18 + train.fatigue + (extraFatigue || 0) +
    (managerState.profile && managerState.profile.style === "High Press" ? 4 : 0);
  var scorerNames = {};
  homeScorers.forEach(function (g) { scorerNames[g.name] = true; });
  squadPlayers().forEach(function (p) {
    var c = conditionFor(p.index);
    var moraleChange = outcome === "W" ? 8 : outcome === "D" ? 2 : -6;
    if (scorerNames[p.name]) moraleChange += 3;
    managerState.playerCondition[p.index] = {
      morale: clamp(c.morale + moraleChange, 0, 100),
      fatigue: clamp(c.fatigue + base, 0, 100)
    };
  });
}

/* ----- Recording a finished match (instant or live, exactly once) ----- */
function recordMatchResult(opp, hg, ag, homeScorers, awayScorers, isLeague, extraFatigue, sourceLabel) {
  syncUserTeam();
  var season = managerState.season;
  var you = season.teams.filter(function (t) { return t.kind === "you"; })[0];
  var outcome = hg > ag ? "W" : (hg < ag ? "L" : "D");
  var coins = outcome === "W" ? 60 : (outcome === "D" ? 25 : 10);
  var xp = outcome === "W" ? 40 : (outcome === "D" ? 25 : 15);
  managerState.coins += coins;
  managerState.xp += xp;
  if (isLeague) {
    applyResult(you, opp, hg, ag);
    season.queue = season.queue.filter(function (id) { return id !== opp.id; });
    season.form.push(outcome);
    if (season.form.length > 5) season.form.shift();
    var others = season.teams.filter(function (t) { return t.id !== you.id && t.id !== opp.id; });
    for (var i = 0; i + 1 < others.length; i += 2) {
      var s2 = simulateMatch(others[i], others[i + 1], false);
      applyResult(others[i], others[i + 1], s2.homeGoals, s2.awayGoals);
    }
    if (!season.queue.length) season.finished = true;
  }
  updateConditionAfterMatch(outcome, homeScorers, extraFatigue);
  managerState.resultsHistory.push({
    date: new Date().toISOString().slice(0, 10),
    seasonNumber: managerState.seasonNumber,
    opponent: opp.name, opponentKind: opp.kind, isLeague: !!isLeague,
    homeGoals: hg, awayGoals: ag, outcome: outcome,
    scorers: homeScorers, oppScorers: awayScorers, source: sourceLabel || "Instant"
  });
  managerState.resultsHistory = managerState.resultsHistory.slice(-50);
  var usedTraining = managerState.trainingFocus;
  managerState.trainingFocus = null;
  managerState.market = generateMarket(); /* free refresh after every match */
  pendingMarketId = null;
  var rewards = checkProgression();
  var resultHtml = '<div class="match-score">' + esc(you.name) + " " + hg + " - " + ag + " " + esc(opp.name) + "</div>" +
    "<div>" + (outcome === "W" ? "Win" : outcome === "D" ? "Draw" : "Loss") +
    " · +" + coins + " coins · +" + xp + " XP" +
    (isLeague ? " · League match" : " · Friendly head-to-head") +
    (usedTraining ? " · Training: " + esc(usedTraining) : "") + "</div>" +
    "<div>Scorers: " + esc(scorerText(homeScorers) || "none") + " | " +
    esc(scorerText(awayScorers) || "none") + "</div>" +
    "<div>Team rating " + you.rating + " vs " + opp.rating + " · " + esc(you.style) + " vs " + esc(opp.style) +
    " · " + esc(you.formation) + " vs " + esc(opp.formation) + "</div>" +
    (rewards.length ? '<div class="reward-line">' + esc(rewards.join(" · ")) + "</div>" : "");
  if (season.finished && isLeague) {
    var table = sortedLeague();
    var pos = leaguePosition();
    resultHtml += "<div><strong>Season over.</strong> Champions: " + esc(table[0].name) +
      ". You finished " + pos + (pos === 1 ? "st — champions, promotion party." :
      pos === 2 ? "nd — promoted." : pos === 3 ? "rd — so close." : "th. Upgrade the squad and go again.") + "</div>";
  }
  season.lastResult = resultHtml;
  saveManager();
  renderClub(); renderMatchday(); renderLeague(); renderRivals();
  setView("matchday");
  setStatus("Full time: " + you.name + " " + hg + " - " + ag + " " + opp.name +
    ". +" + coins + " coins, +" + xp + " XP." +
    (rewards.length ? " " + rewards.join(" · ") : ""));
  return { outcome: outcome, coins: coins, xp: xp, rewards: rewards };
}
function playMatch(opponentId) {
  if (liveMatch && !liveMatch.recorded) {
    setStatus("Your live match is still playing. Finish it or skip to full time first.");
    setView("matchday");
    return;
  }
  if (!managerState.profile) {
    setStatus("Create your club first, then play your first match.");
    setView("club");
    return;
  }
  syncUserTeam();
  var season = managerState.season;
  var you = season.teams.filter(function (t) { return t.kind === "you"; })[0];
  var opp = opponentId
    ? season.teams.filter(function (t) { return t.id === opponentId; })[0]
    : nextOpponent();
  if (!opp) {
    setStatus("Season finished. Reset the season to play again.");
    renderMatchday(); renderLeague();
    return;
  }
  var isLeague = season.queue.indexOf(opp.id) !== -1;
  var sim = simulateMatch(you, opp, true);
  recordMatchResult(opp, sim.homeGoals, sim.awayGoals,
    pickScorers(you, sim.homeGoals), pickScorers(opp, sim.awayGoals),
    isLeague, 0, "Instant");
}

/* ----- Live matchday ----- */
var liveMatch = null;
var LIVE_DECISIONS = {
  push: { label: "Push Forward", homeXg: 0.35, awayXg: 0.15, fatigue: 4,
    text: "You push forward. More space at both ends now." },
  sit: { label: "Sit Back", homeXg: -0.2, awayXg: -0.3, fatigue: -2,
    text: "You sit back and protect the box. Fewer chances now." },
  fresh: { label: "Fresh Legs", homeXg: 0.15, awayXg: -0.05, fatigue: -10,
    text: "Fresh legs come on. Your team looks sharper and less tired." },
  keep: { label: "Keep Shape", homeXg: 0, awayXg: 0, fatigue: 0,
    text: "You keep the shape. No change." }
};
function liveCommentary(text) {
  liveMatch.commentary.unshift(text);
  renderLiveMatch();
}
function livePitchPositions() {
  var homeFormation = (liveMatch && liveMatch.youFormation) || "4-3-3";
  var awayFormation = (liveMatch && liveMatch.oppFormation) || "4-4-2";
  var minute = liveMatch ? liveMatch.minute : 0;
  var momentum = liveMatch ? liveMatch.momentum : 0;
  var event = liveMatch ? liveMatch.lastEvent : null;
  var out = [];
  FORMATIONS[homeFormation].forEach(function (pos, i) {
    var shift = momentum * 0.055 + (event && event.team === "home" ? 5 : 0);
    out.push({
      team: "home", number: pos[2],
      x: clamp(pos[0] * 0.82 + 4 + shift + Math.sin(minute * 0.65 + i * 1.7) * 1.6, 3, 97),
      y: clamp(pos[1] + Math.cos(minute * 0.5 + i * 2.1) * 2.2, 4, 60)
    });
  });
  FORMATIONS[awayFormation].forEach(function (pos, i) {
    var shift = momentum * 0.055 - (event && event.team === "away" ? 5 : 0);
    out.push({
      team: "away", number: pos[2],
      x: clamp(96 - pos[0] * 0.82 + shift + Math.cos(minute * 0.6 + i * 1.9) * 1.6, 3, 97),
      y: clamp(pos[1] + Math.sin(minute * 0.55 + i * 2.3) * 2.2, 4, 60)
    });
  });
  return out;
}

function liveBallPosition() {
  var event = liveMatch ? liveMatch.lastEvent : null;
  var minute = liveMatch ? liveMatch.minute : 0;
  var momentum = liveMatch ? liveMatch.momentum : 0;
  if (event && event.type === "goal" && event.team === "home") return { x: 95, y: 32 };
  if (event && event.type === "goal" && event.team === "away") return { x: 5, y: 32 };
  if (event && event.type === "chance" && event.team === "home") return { x: 84, y: 24 + (minute % 5) * 4 };
  if (event && event.type === "chance" && event.team === "away") return { x: 16, y: 40 - (minute % 5) * 4 };
  return {
    x: clamp(50 + momentum * 0.24 + Math.sin(minute * 0.8) * 7, 10, 90),
    y: clamp(32 + Math.cos(minute * 0.7) * 13, 8, 56)
  };
}

function renderLivePitch() {
  var pitch = document.getElementById("livePitch");
  if (!pitch) return;
  while (pitch.firstChild) pitch.removeChild(pitch.firstChild);
  var W = 640, H = 360;
  function lx(x) { return 24 + (x / 100) * (W - 48); }
  function ly(y) { return 20 + (y / 64) * (H - 40); }
  el("rect", { x: 0, y: 0, width: W, height: H, fill: "#0b2f4a" }, pitch);
  for (var i = 0; i < 10; i += 2) {
    el("rect", { x: lx(i * 10), y: ly(0), width: lx(10) - lx(0), height: ly(64) - ly(0), fill: "rgba(182,240,156,0.07)" }, pitch);
  }
  var line = { stroke: "rgba(244,248,251,0.85)", "stroke-width": 2, fill: "none" };
  el("rect", { x: lx(0), y: ly(0), width: lx(100) - lx(0), height: ly(64) - ly(0), rx: 10, stroke: "#b6f09c", "stroke-width": 2.5, fill: "none" }, pitch);
  el("line", { x1: lx(50), y1: ly(0), x2: lx(50), y2: ly(64), stroke: line.stroke, "stroke-width": 2 }, pitch);
  el("ellipse", { cx: lx(50), cy: ly(32), rx: 52, ry: 46, stroke: line.stroke, "stroke-width": 2, fill: "none" }, pitch);
  el("rect", { x: lx(0), y: ly(14), width: lx(14) - lx(0), height: ly(50) - ly(14), stroke: line.stroke, "stroke-width": 2, fill: "none" }, pitch);
  el("rect", { x: lx(86), y: ly(14), width: lx(100) - lx(86), height: ly(50) - ly(14), stroke: line.stroke, "stroke-width": 2, fill: "none" }, pitch);

  var players = livePitchPositions().sort(function (a, b) { return a.y - b.y; });
  players.forEach(function (pl) {
    var cx = lx(pl.x), cy = ly(pl.y);
    var depth = 0.8 + clamp((cy - ly(0)) / (ly(64) - ly(0)), 0, 1) * 0.4;
    var isHome = pl.team === "home";
    var grp = el("g", {
      "class": "live-player live-player-" + pl.team,
      "data-team": pl.team,
      transform: "translate(" + cx.toFixed(1) + " " + cy.toFixed(1) + ") scale(" + depth.toFixed(2) + ")"
    }, pitch);
    el("ellipse", { cx: 0, cy: 13, rx: 11, ry: 3.6, fill: "rgba(0,0,0,0.42)" }, grp);
    el("line", { x1: -4, y1: 2, x2: -5, y2: 12, stroke: "#101820", "stroke-width": 4, "stroke-linecap": "round" }, grp);
    el("line", { x1: 4, y1: 2, x2: 5, y2: 12, stroke: "#101820", "stroke-width": 4, "stroke-linecap": "round" }, grp);
    el("path", {
      d: "M -8 -12 Q 0 -15 8 -12 L 7 3 L -7 3 Z",
      fill: isHome ? "#8ee06a" : "#ff7a66",
      stroke: "rgba(7,24,43,0.55)", "stroke-width": 1.2
    }, grp);
    el("circle", { cx: 0, cy: -19, r: 5.6, fill: SKIN_TONES[pl.number % SKIN_TONES.length] }, grp);
    textEl(grp, 0, -1, String(pl.number), {
      fill: isHome ? "#07182b" : "#ffffff", "font-size": 9, "font-weight": "900",
      "text-anchor": "middle", "font-family": "'Segoe UI', system-ui, Arial, sans-serif",
      "pointer-events": "none"
    });
  });

  var bp = liveBallPosition();
  var ball = el("g", {
    "class": "live-ball",
    transform: "translate(" + lx(bp.x).toFixed(1) + " " + ly(bp.y).toFixed(1) + ")"
  }, pitch);
  el("ellipse", { cx: 0, cy: 7, rx: 8, ry: 3, fill: "rgba(0,0,0,0.4)" }, ball);
  el("circle", { cx: 0, cy: 0, r: 7.5, fill: "#ffffff", stroke: "#07182b", "stroke-width": 1.8 }, ball);
  el("circle", { cx: 0, cy: 0, r: 2.6, fill: "#07182b" }, ball);

  var flash = document.getElementById("goalFlash");
  if (flash) {
    var gf = liveMatch && liveMatch.goalFlash;
    if (gf) {
      flash.hidden = false;
      flash.className = "goal-flash" + (gf.team === "away" ? " away" : "");
      flash.textContent = "GOAL! " + gf.scorer;
    } else {
      flash.hidden = true;
      flash.textContent = "";
    }
  }
}

function renderLiveMatch() {
  var box = document.getElementById("liveBox");
  if (!box) return;
  if (!liveMatch) { box.hidden = true; return; }
  box.hidden = false;
  var minute = document.getElementById("liveMinute");
  if (minute) minute.textContent = liveMatch.minute + "'";
  var score = document.getElementById("liveScore");
  if (score) score.textContent = liveMatch.youName + " " + liveMatch.homeGoals +
    " - " + liveMatch.awayGoals + " " + liveMatch.oppName;
  var chances = document.getElementById("liveChances");
  if (chances) chances.textContent = "Chances " + liveMatch.homeChances + " - " + liveMatch.awayChances;
  var bar = document.getElementById("momentumBar");
  if (bar) {
    var pct = clamp(50 + liveMatch.momentum / 2, 4, 96);
    bar.style.width = pct + "%";
  }
  var decision = document.getElementById("decisionBox");
  if (decision) decision.hidden = !liveMatch.awaitingDecision;
  var feed = document.getElementById("commentaryBox");
  if (feed) {
    feed.innerHTML = liveMatch.commentary.slice(0, 30).map(function (line) {
      return "<p>" + esc(line) + "</p>";
    }).join("");
  }
  var skip = document.getElementById("btnSkipLive");
  if (skip) skip.disabled = liveMatch.recorded;
  renderLivePitch();
}
function startLiveMatch() {
  if (liveMatch && !liveMatch.recorded) {
    setStatus("Your live match is already playing.");
    setView("matchday");
    return;
  }
  if (!managerState.profile) {
    setStatus("Create your club first, then play your first match.");
    setView("club");
    return;
  }
  syncUserTeam();
  var you = managerState.season.teams.filter(function (t) { return t.kind === "you"; })[0];
  var opp = nextOpponent();
  if (!opp) {
    setStatus("Season finished. Reset the season to play again.");
    renderMatchday(); renderLeague();
    return;
  }
  liveMatch = {
    oppId: opp.id, youName: you.name, oppName: opp.name,
    isLeague: managerState.season.queue.indexOf(opp.id) !== -1,
    minute: 0, homeGoals: 0, awayGoals: 0, homeChances: 0, awayChances: 0,
    momentum: 0, commentary: [], homeScorers: [], awayScorers: [],
    modifiers: { homeXg: 0, awayXg: 0 }, extraFatigue: 0,
    decisionsMade: [], awaitingDecision: false, decisionPoints: [45, 65],
    youFormation: FORMATIONS[you.formation] ? you.formation : "4-3-3",
    oppFormation: FORMATIONS[opp.formation] ? opp.formation : "4-4-2",
    lastEvent: null, goalFlash: null,
    recorded: false, timer: null
  };
  setView("matchday");
  liveCommentary("0' Kick-off. " + you.name + " vs " + opp.name + ". " +
    (managerState.trainingFocus ? "Training focus: " + managerState.trainingFocus + ". " : "") +
    "Good luck, manager.");
  setStatus("Live match started. Watch the momentum and make your tactical calls.");
  liveMatch.timer = window.setInterval(tickLiveMinute, 80);
  renderMatchday();
}
function tickLiveMinute() {
  if (!liveMatch || liveMatch.recorded || liveMatch.awaitingDecision) return;
  advanceLiveMinute();
  if (liveMatch && !liveMatch.recorded && !liveMatch.awaitingDecision && liveMatch.minute < 90) {
    renderLiveMatch();
  }
}
function advanceLiveMinute() {
  if (!liveMatch || liveMatch.recorded) return;
  liveMatch.minute++;
  if (liveMatch.goalFlash && liveMatch.minute > liveMatch.goalFlash.minute + 2) {
    liveMatch.goalFlash = null;
  }
  liveMatch.lastEvent = null;
  var you = managerState.season.teams.filter(function (t) { return t.kind === "you"; })[0];
  var opp = managerState.season.teams.filter(function (t) { return t.id === liveMatch.oppId; })[0];
  var xg = expectedGoals(you, opp, true, liveMatch.modifiers);
  var homeChanceP = clamp((xg.homeXg * 2.6) / 90, 0.005, 0.16);
  var awayChanceP = clamp((xg.awayXg * 2.6) / 90, 0.005, 0.16);
  liveMatch.momentum = clamp(liveMatch.momentum * 0.94, -100, 100);
  if (Math.random() < homeChanceP) {
    liveMatch.homeChances++;
    liveMatch.momentum = clamp(liveMatch.momentum + 14, -100, 100);
    if (Math.random() < 0.38) {
      liveMatch.homeGoals++;
      var scorer = pickScorers(you, 1, [liveMatch.minute])[0];
      liveMatch.homeScorers.push(scorer);
      liveMatch.momentum = clamp(liveMatch.momentum + 25, -100, 100);
      liveMatch.commentary.unshift(liveMatch.minute + "' GOAL! " + scorer.name +
        " scores for " + liveMatch.youName + ". " + liveMatch.homeGoals + " - " + liveMatch.awayGoals + ".");
      liveMatch.lastEvent = { type: "goal", team: "home", minute: liveMatch.minute };
      liveMatch.goalFlash = { team: "home", scorer: scorer.name, minute: liveMatch.minute };
    } else {
      liveMatch.lastEvent = { type: "chance", team: "home", minute: liveMatch.minute };
      liveMatch.commentary.unshift(liveMatch.minute + "' Chance for " + liveMatch.youName +
        ", but it goes wide. The crowd groans.");
    }
  } else if (Math.random() < awayChanceP) {
    liveMatch.awayChances++;
    liveMatch.momentum = clamp(liveMatch.momentum - 14, -100, 100);
    if (Math.random() < 0.38) {
      liveMatch.awayGoals++;
      var oppScorer = pickScorers(opp, 1, [liveMatch.minute])[0];
      liveMatch.awayScorers.push(oppScorer);
      liveMatch.momentum = clamp(liveMatch.momentum - 25, -100, 100);
      liveMatch.commentary.unshift(liveMatch.minute + "' Goal for " + liveMatch.oppName +
        ". " + oppScorer.name + " makes it " + liveMatch.homeGoals + " - " + liveMatch.awayGoals + ".");
      liveMatch.lastEvent = { type: "goal", team: "away", minute: liveMatch.minute };
      liveMatch.goalFlash = { team: "away", scorer: oppScorer.name, minute: liveMatch.minute };
    } else {
      liveMatch.lastEvent = { type: "chance", team: "away", minute: liveMatch.minute };
      liveMatch.commentary.unshift(liveMatch.minute + "' Chance for " + liveMatch.oppName +
        ", saved. Your keeper keeps you in it.");
    }
  } else if (liveMatch.minute % 15 === 0 && liveMatch.minute < 90) {
    liveMatch.commentary.unshift(liveMatch.minute + "' " +
      (liveMatch.momentum > 18 ? liveMatch.youName + " are on top. Keep pushing." :
       liveMatch.momentum < -18 ? liveMatch.oppName + " are building pressure. Stay calm." :
       "Even game. One moment could decide it."));
  }
  if (liveMatch.decisionPoints.indexOf(liveMatch.minute) !== -1 && liveMatch.minute < 90) {
    liveMatch.awaitingDecision = true;
    liveMatch.commentary.unshift(liveMatch.minute + "' " +
      (liveMatch.minute === 45 ? "Half-time." : "Time for a change?") +
      " Score is " + liveMatch.homeGoals + " - " + liveMatch.awayGoals +
      ". Make your tactical decision.");
    renderLiveMatch();
    return;
  }
  if (liveMatch.minute >= 90) finishLiveMatch();
}
function applyLiveDecision(key) {
  if (!liveMatch || !liveMatch.awaitingDecision || !LIVE_DECISIONS[key]) return;
  var decision = LIVE_DECISIONS[key];
  liveMatch.modifiers.homeXg += decision.homeXg;
  liveMatch.modifiers.awayXg += decision.awayXg;
  liveMatch.extraFatigue += decision.fatigue;
  liveMatch.decisionsMade.push(key);
  liveMatch.awaitingDecision = false;
  liveMatch.commentary.unshift(liveMatch.minute + "' Decision: " + decision.label + ". " + decision.text);
  renderLiveMatch();
}
function finishLiveMatch() {
  if (!liveMatch || liveMatch.recorded) return;
  liveMatch.recorded = true;
  liveMatch.awaitingDecision = false;
  if (liveMatch.timer) window.clearInterval(liveMatch.timer);
  var opp = managerState.season.teams.filter(function (t) { return t.id === liveMatch.oppId; })[0];
  liveMatch.commentary.unshift("90' Full time. " + liveMatch.youName + " " + liveMatch.homeGoals +
    " - " + liveMatch.awayGoals + " " + liveMatch.oppName + ".");
  renderLiveMatch();
  recordMatchResult(opp, liveMatch.homeGoals, liveMatch.awayGoals,
    liveMatch.homeScorers, liveMatch.awayScorers, liveMatch.isLeague,
    liveMatch.extraFatigue, "Live");
  renderLiveMatch();
}
function skipLiveMatch() {
  if (!liveMatch || liveMatch.recorded) return;
  if (liveMatch.timer) window.clearInterval(liveMatch.timer);
  var guard = 0;
  while (liveMatch && !liveMatch.recorded && liveMatch.minute < 90 && guard < 200) {
    guard++;
    if (liveMatch.awaitingDecision) {
      /* Skipping means keep shape at any decision you pass. */
      liveMatch.awaitingDecision = false;
      liveMatch.decisionsMade.push("keep");
      liveMatch.commentary.unshift(liveMatch.minute + "' Decision: Keep Shape (skipped).");
    }
    advanceLiveMinute();
  }
  if (liveMatch && !liveMatch.recorded) finishLiveMatch();
}
function resetSeason() {
  if (liveMatch && !liveMatch.recorded) {
    setStatus("Finish your live match before resetting the season.");
    setView("matchday");
    return;
  }
  var friends = managerState.season
    ? managerState.season.teams.filter(function (t) { return t.kind === "friend"; })
    : [];
  managerState.season = null;
  managerState.seasonNumber++;
  managerState.trainingFocus = null;
  ensureSeason();
  friends.forEach(function (f) {
    var fresh = makeLeagueTeam(f.id, f.name, f.manager, "friend", f.rating, f.style, f.formation, f.colour);
    fresh.squadNames = f.squadNames; fresh.squadRatings = f.squadRatings;
    managerState.season.teams.push(fresh);
    managerState.season.queue.push(fresh.id);
  });
  syncUserTeam();
  saveManager();
  renderMatchday(); renderLeague(); renderRivals();
  setStatus("New season started. First fixture is ready in Matchday.");
}

/* ----- Manager rendering ----- */
/* ----- Dashboard, objectives, market, records rendering ----- */
function nextBestAction() {
  if (!managerState.profile) {
    return { id: "create", label: "Create your club", hint: "Start here: name your club and pick a style. It takes under a minute." };
  }
  var cond = squadConditionAverages();
  var opp = nextOpponent();
  if (opp && cond.fatigue >= 65 && managerState.trainingFocus !== "Recovery") {
    return { id: "train-recovery", label: "Choose Recovery training",
      hint: "Your squad is Tired (fatigue " + Math.round(cond.fatigue) + "). Recovery training will freshen them before the next match." };
  }
  if (opp && !managerState.trainingFocus) {
    return { id: "train", label: "Choose training for the next match",
      hint: "Pick Finishing, Pressing, Defending or Recovery in Matchday. Small boost, big difference." };
  }
  if (opp) {
    return { id: "play-live", label: "Play live vs " + opp.name,
      hint: "Training is set (" + managerState.trainingFocus + "). Play minute by minute and make the tactical calls." };
  }
  var bestVals = Object.keys(managerState.best).map(function (k) { return managerState.best[k]; });
  var best = bestVals.length ? Math.max.apply(null, bestVals) : 0;
  if (best < 70) {
    return { id: "challenge", label: "Do a tactics challenge",
      hint: "Season finished. Reach a 70 challenge score to boost your team rating and earn coins." };
  }
  return { id: "reset", label: "Start a new season",
    hint: "Season finished. Reset in Matchday and chase the title again with your stronger squad." };
}
function runNextAction() {
  var action = nextBestAction();
  if (action.id === "create") {
    setView("club");
    var input = document.getElementById("inputManagerName");
    if (input) input.focus();
  } else if (action.id === "train-recovery") {
    chooseTraining("Recovery");
    setView("matchday");
  } else if (action.id === "train") {
    setView("matchday");
  } else if (action.id === "play-live") {
    startLiveMatch();
  } else if (action.id === "challenge") {
    setView("challenges");
  } else if (action.id === "reset") {
    setView("matchday");
  }
}
function renderDashboard() {
  var box = document.getElementById("dashboardBox");
  var btn = document.getElementById("btnNextAction");
  var objectives = document.getElementById("objectivesBox");
  if (!box) return;
  var action = nextBestAction();
  if (btn) btn.textContent = action.label;
  if (!managerState.profile) {
    box.innerHTML = "<p><strong>Welcome, manager.</strong> Create a club, train your squad, " +
      "play live matches, sign players and chase trophies.</p>" +
      '<div class="stat-grid"><div class="stat-box"><b>1</b><span>Manager level</span></div>' +
      '<div class="stat-box"><b>' + managerState.coins + '</b><span>Coins</span></div>' +
      '<div class="stat-box"><b>0/100</b><span>XP to level 2</span></div></div>' +
      '<p class="next-step">' + esc(action.hint) + "</p>";
  } else {
    syncUserTeam();
    var pos = leaguePosition();
    var opp = nextOpponent();
    var cond = squadConditionAverages();
    var form = managerState.season && managerState.season.form.length
      ? managerState.season.form.join(" ") : "—";
    box.innerHTML =
      '<div class="club-head"><div class="club-badge" style="background:' + esc(managerState.profile.colour) + '">' +
      esc(managerState.profile.club.split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase()) +
      "</div><div><h3>" + esc(managerState.profile.club) + "</h3><p>Manager " +
      esc(managerState.profile.manager) + " · Level " + managerLevel() + " · " +
      esc(managerState.profile.style) + " · " + esc(managerState.profile.formation) + "</p></div></div>" +
      '<div class="stat-grid">' +
      '<div class="stat-box"><b>' + managerState.coins + '</b><span>Coins</span></div>' +
      '<div class="stat-box"><b>' + (pos || "—") + '</b><span>League position</span></div>' +
      '<div class="stat-box"><b>' + teamRating() + '</b><span>Team rating</span></div></div>' +
      '<p class="field-label">Manager XP: level ' + managerLevel() + " (" + xpInLevel() + "/100 to next level)</p>" +
      '<div class="progress-track"><div class="progress-fill" style="width:' + xpInLevel() + '%"></div></div>' +
      "<p>Form: <span class=\"form-dots\">" + esc(form) + "</span> · Squad: " +
      fatigueLabel(cond.fatigue) + " (" + Math.round(cond.fatigue) + " fatigue) · Morale " +
      moraleLabel(cond.morale) + " (" + Math.round(cond.morale) + ")</p>" +
      "<p><strong>Next fixture:</strong> " + (opp
        ? esc(managerState.profile.club) + " vs " + esc(opp.name) + " (" +
          (opp.kind === "cpu" ? "CPU manager" : "Friend") + ", rating " + opp.rating + ")"
        : "Season finished. Reset the season in Matchday.") + "</p>" +
      '<p class="next-step">Next best action: ' + esc(action.hint) + "</p>" +
      (managerState.lastReward ? '<p class="reward-line">' + esc(managerState.lastReward) + "</p>" : "");
  }
  if (objectives) {
    objectives.innerHTML = OBJECTIVES.map(function (obj) {
      var claimed = !!managerState.objectivesClaimed[objectiveKey(obj)];
      var value = 0;
      try { value = obj.progress(); } catch (e) { value = 0; }
      var pct = clamp(Math.round((Math.min(value, obj.target) / obj.target) * 100), 0, 100);
      var detail = obj.detail ? obj.detail() : Math.min(value, obj.target) + " / " + obj.target;
      return '<div class="objective' + (claimed ? " claimed" : "") + '">' +
        "<strong>" + (claimed ? "✓ " : "") + esc(obj.name) + "</strong>" +
        "<small>" + esc(detail) + " · Reward " + obj.coins + " coins + " + obj.xp + " XP" +
        (claimed ? " · Claimed" : "") + "</small>" +
        '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>';
    }).join("");
  }
}
function renderMarket() {
  var box = document.getElementById("marketBox");
  var confirm = document.getElementById("marketConfirm");
  if (!box) return;
  if (!managerState.profile) {
    box.innerHTML = '<p class="note">Create your club to see transfer targets.</p>';
    if (confirm) confirm.innerHTML = "";
    return;
  }
  box.innerHTML = managerState.market.map(function (m) {
    var replaced = replacementFor(m);
    var net = marketNetPrice(m);
    var gain = m.rating - replaced.rating;
    return '<div class="market-card"><span class="rating">' + m.rating + '</span>' +
      '<span class="role">' + esc(m.role) + "</span><strong>" + esc(m.name) + "</strong>" +
      "<small>Pace " + m.pace + " · Passing " + m.passing + " · Defending " + m.defending + "</small>" +
      "<small>Price " + m.price + " coins − trade-in " + tradeInValue(replaced) +
      " = <strong>" + net + " coins</strong></small>" +
      "<small>Replaces " + esc(replaced.name) + " (" + esc(replaced.role) + " " + replaced.rating + ") · " +
      (gain > 0 ? "+" + gain + " rating" : gain === 0 ? "same rating" : gain + " rating") + "</small>" +
      '<button type="button" class="btn" data-market="' + esc(m.id) + '">Sign ' + esc(m.name) +
      " · " + net + " coins</button></div>";
  }).join("") || '<p class="note">Market is empty. Refresh it or play a match.</p>';
  box.querySelectorAll("[data-market]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      pendingMarketId = btn.getAttribute("data-market");
      renderMarket();
    });
  });
  if (confirm) {
    var listing = managerState.market.filter(function (m) { return m.id === pendingMarketId; })[0];
    if (!listing) { confirm.innerHTML = ""; return; }
    var replaced2 = replacementFor(listing);
    var net2 = marketNetPrice(listing);
    confirm.innerHTML = "<p><strong>Confirm signing?</strong> " + esc(listing.name) + " (" +
      esc(listing.role) + " " + listing.rating + ") replaces " + esc(replaced2.name) + " (" +
      esc(replaced2.role) + " " + replaced2.rating + "). You pay " + net2 +
      " coins after trade-in. Squad stays at 11.</p>" +
      '<div class="row"><button type="button" id="btnConfirmBuy" class="btn btn-primary">Confirm signing · ' +
      net2 + ' coins</button><button type="button" id="btnCancelBuy" class="btn">Cancel</button></div>';
    var yes = document.getElementById("btnConfirmBuy");
    if (yes) yes.addEventListener("click", function () { buyMarketPlayer(listing.id); });
    var no = document.getElementById("btnCancelBuy");
    if (no) no.addEventListener("click", function () { pendingMarketId = null; renderMarket(); });
  }
}
function renderRecords() {
  var scorersBox = document.getElementById("topScorersBox");
  var resultsBox = document.getElementById("resultsBox");
  var trophiesBox = document.getElementById("achievementsBox");
  if (scorersBox) {
    var counts = {};
    managerState.resultsHistory.forEach(function (r) {
      (r.scorers || []).forEach(function (g) { counts[g.name] = (counts[g.name] || 0) + 1; });
    });
    var top = Object.keys(counts).map(function (name) {
      return { name: name, goals: counts[name] };
    }).sort(function (a, b) { return b.goals - a.goals; }).slice(0, 8);
    scorersBox.innerHTML = top.length
      ? '<table class="board-table"><thead><tr><th>Player</th><th>Goals</th></tr></thead><tbody>' +
        top.map(function (t) {
          return "<tr><td>" + esc(t.name) + "</td><td><strong>" + t.goals + "</strong></td></tr>";
        }).join("") + "</tbody></table>"
      : '<p class="note">No goals yet. Play a match and your scorers will appear here.</p>';
  }
  if (resultsBox) {
    var recent = managerState.resultsHistory.slice(-10).reverse();
    resultsBox.innerHTML = recent.length
      ? recent.map(function (r) {
          return '<div class="result-row"><strong>' + esc(managerState.profile ? managerState.profile.club : "Your club") +
            " " + r.homeGoals + " - " + r.awayGoals + " " + esc(r.opponent) + "</strong> " +
            '<span class="tag">' + esc(r.outcome) + "</span> " +
            '<span class="tag">' + (r.isLeague ? "League" : "Friendly") + "</span>" +
            "<small>" + esc(r.date) + " · Scorers: " + esc(scorerText(r.scorers || []) || "none") +
            " | " + esc(scorerText(r.oppScorers || []) || "none") + "</small></div>";
        }).join("")
      : '<p class="note">No results yet. Your match history will build here.</p>';
  }
  if (trophiesBox) {
    trophiesBox.innerHTML = ACHIEVEMENTS.map(function (ach) {
      var unlocked = !!managerState.achievements[ach.id];
      return '<div class="trophy' + (unlocked ? " unlocked" : " locked") + '">' +
        "<strong>" + (unlocked ? "★ " : "☆ ") + esc(ach.name) + "</strong>" +
        "<small>" + esc(ach.desc) + (unlocked ? " Unlocked " + esc(managerState.achievements[ach.id]) + "." : " Locked.") +
        "</small></div>";
    }).join("");
  }
}
function renderTraining() {
  var box = document.getElementById("trainingBox");
  if (!box) return;
  if (!managerState.profile) {
    box.innerHTML = '<p class="note">Create your club first, then choose training.</p>';
    return;
  }
  var cond = squadConditionAverages();
  box.innerHTML = Object.keys(TRAINING).map(function (focus) {
    var active = managerState.trainingFocus === focus;
    return '<button type="button" class="btn training-btn' + (active ? " active" : "") +
      '" data-training="' + esc(focus) + '">' + esc(focus) +
      "<small>" + esc(TRAINING[focus].desc) + "</small></button>";
  }).join("") +
    '<p class="note">Squad now: ' + fatigueLabel(cond.fatigue) + " (" + Math.round(cond.fatigue) +
    " fatigue) · Morale " + moraleLabel(cond.morale) + " (" + Math.round(cond.morale) + "). " +
    (managerState.trainingFocus
      ? "Selected for next match: " + esc(managerState.trainingFocus) + "."
      : "No training selected yet.") + "</p>";
  box.querySelectorAll("[data-training]").forEach(function (btn) {
    btn.addEventListener("click", function () { chooseTraining(btn.getAttribute("data-training")); });
  });
}

var selectedColour = BADGE_COLOURS[0];
function renderWizard() {
  var manager = document.getElementById("inputManagerName");
  var club = document.getElementById("inputClubName");
  var namesDone = !!(manager && manager.value.trim() && club && club.value.trim());
  var steps = document.querySelectorAll("#wizardSteps li");
  var current = !namesDone ? 1 : (!managerState.wizardTouched.style ? 2 :
    (!managerState.wizardTouched.formation ? 3 : 4));
  steps.forEach(function (li) {
    var n = Number(li.getAttribute("data-step"));
    li.classList.toggle("done", n < current || (n === 1 && namesDone));
    li.classList.toggle("current", n === current);
  });
  var hint = document.getElementById("clubSetupHint");
  if (hint && !managerState.profile) {
    hint.textContent = current === 1 ? "Step 1 of 4: give your manager and club a name." :
      current === 2 ? "Step 2 of 4: pick how your team plays." :
      current === 3 ? "Step 3 of 4: pick your formation." :
      "Step 4 of 4: tap Create my club, then play your first match.";
  }
}
function renderClub() {
  /* Rendering must never save: a stale tab re-rendering would overwrite a
     newer save from another tab. Saves happen on real actions only. */
  var setup = document.getElementById("clubSetupCard");
  var card = document.getElementById("clubCard");
  var squadCard = document.getElementById("squadCard");
  var transferCard = document.getElementById("transferCard");
  var recordsCard = document.getElementById("recordsCard");
  if (!setup) return;
  var has = !!managerState.profile;
  setup.hidden = has;
  card.hidden = !has;
  squadCard.hidden = !has;
  if (transferCard) transferCard.hidden = !has;
  if (recordsCard) recordsCard.hidden = !has;
  renderDashboard();
  if (!has) { renderWizard(); renderRecords(); return; }
  syncUserTeam();
  var p = managerState.profile;
  var initials = p.club.split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase();
  var summary = document.getElementById("clubSummary");
  if (summary) {
    summary.innerHTML =
      '<div class="club-head"><div class="club-badge" style="background:' + esc(p.colour) + '">' + esc(initials) + "</div>" +
      "<div><h3>" + esc(p.club) + "</h3><p>Manager: " + esc(p.manager) + " · " + esc(p.style) + " · " + esc(p.formation) + "</p></div></div>" +
      '<div class="stat-grid"><div class="stat-box"><b>' + teamRating() + '</b><span>Team rating</span></div>' +
      '<div class="stat-box"><b>' + managerState.coins + '</b><span>Coins</span></div>' +
      '<div class="stat-box"><b>' + Math.round(bestChallengeAvg()) + '</b><span>Best tactics avg</span></div></div>' +
      '<p class="note">Team rating = squad ' + Math.round(teamRatingBreakdown().squad) +
      " + fit " + teamRatingBreakdown().fit + " + tactic " + teamRatingBreakdown().tactic +
      " + challenge " + teamRatingBreakdown().board + " + morale " + teamRatingBreakdown().morale +
      " + fatigue " + teamRatingBreakdown().fatigue + " + training " + teamRatingBreakdown().training +
      ". Rest tired players and keep morale happy.</p>";
  }
  var styleChange = document.getElementById("selStyleChange");
  if (styleChange) {
    styleChange.innerHTML = Object.keys(STYLES).map(function (s) {
      var locked = managerState.unlockedStyles.indexOf(s) === -1;
      return '<option value="' + esc(s) + '"' + (s === p.style ? " selected" : "") + ">" +
        esc(s) + (locked ? " (locked, 80 coins)" : "") + "</option>";
    }).join("");
  }
  var styleHint = document.getElementById("styleHint");
  if (styleHint) styleHint.textContent = STYLES[p.style].desc + " Best with " + STYLES[p.style].best.join(" or ") + ".";
  var upgrades = document.getElementById("tacticUpgrades");
  if (upgrades) {
    upgrades.innerHTML = "<p class=\"field-label\">Tactics</p>" + Object.keys(STYLES).map(function (s) {
      var level = managerState.tacticLevels[s] || 0;
      var locked = managerState.unlockedStyles.indexOf(s) === -1;
      var cost = locked ? 80 : 60 + level * 40;
      return '<div class="row"><button type="button" class="btn" data-tactic="' + esc(s) + '">' +
        (locked ? "Unlock " : "Upgrade ") + esc(s) + " (level " + level + ") · " + cost + " coins</button></div>";
    }).join("");
    upgrades.querySelectorAll("[data-tactic]").forEach(function (btn) {
      btn.addEventListener("click", function () { buyTactic(btn.getAttribute("data-tactic")); });
    });
  }
  var squadBox = document.getElementById("squadList");
  if (squadBox) {
    squadBox.innerHTML = squadPlayers().map(function (pl) {
      var cost = 50 + pl.upgrades * 25;
      return '<div class="player-card"><span class="rating">' + pl.rating + '</span>' +
        '<span class="role">' + esc(pl.role) + "</span><strong>" + esc(pl.name) + "</strong>" +
        "<small>Pace " + pl.pace + " · Passing " + pl.passing + " · Defending " + pl.defending + "</small>" +
        '<small><span class="tag">' + pl.fatigueLabel + " " + Math.round(pl.fatigue) + '</span> ' +
        '<span class="tag">Morale ' + pl.moraleLabel + " " + Math.round(pl.morale) + "</span>" +
        (pl.bought ? ' <span class="tag">Signing</span>' : "") + "</small>" +
        '<button type="button" class="btn" data-upgrade="' + pl.index + '">Upgrade +1 · ' + cost + " coins</button>" +
        '<button type="button" class="btn" data-sell="' + pl.index + '">Sell player</button></div>';
    }).join("");
    squadBox.querySelectorAll("[data-upgrade]").forEach(function (btn) {
      btn.addEventListener("click", function () { upgradePlayer(Number(btn.getAttribute("data-upgrade"))); });
    });
    squadBox.querySelectorAll("[data-sell]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pl = squadPlayers()[Number(btn.getAttribute("data-sell"))];
        setStatus("You cannot sell " + pl.name + " on their own, because your squad must stay at 11. " +
          "Buy a replacement in the transfer market and you will get a " + tradeInValue(pl) + " coin trade-in instead.");
      });
    });
  }
  renderDashboard();
  renderMarket();
  renderRecords();
}
function buyTactic(style) {
  var locked = managerState.unlockedStyles.indexOf(style) === -1;
  var level = managerState.tacticLevels[style] || 0;
  var cost = locked ? 80 : 60 + level * 40;
  if (managerState.coins < cost) { setStatus("Not enough coins. Win a match or beat a challenge best score."); return; }
  managerState.coins -= cost;
  if (locked) managerState.unlockedStyles.push(style);
  managerState.tacticLevels[style] = level + 1;
  saveManager(); renderClub();
  setStatus(style + (locked ? " unlocked" : " upgraded") + " to level " + (level + 1) + ". Team rating " + teamRating() + ".");
}
function upgradePlayer(index) {
  var cost = 50 + (managerState.upgrades[index] || 0) * 25;
  if (managerState.coins < cost) { setStatus("Not enough coins. Win a match or beat a challenge best score."); return; }
  managerState.coins -= cost;
  managerState.upgrades[index] = (managerState.upgrades[index] || 0) + 1;
  saveManager(); renderClub();
  setStatus(squadPlayers()[index].name + " upgraded. Team rating " + teamRating() + ".");
}
function createClub() {
  var manager = document.getElementById("inputManagerName").value.trim();
  var club = document.getElementById("inputClubName").value.trim();
  if (!manager || !club) {
    setStatus("Give your manager and club a name first.");
    renderWizard();
    return;
  }
  var style = document.getElementById("selStyle").value;
  var formation = document.getElementById("selClubFormation").value;
  managerState.profile = { manager: manager, club: club, colour: selectedColour, style: style, formation: formation };
  if (managerState.unlockedStyles.indexOf(style) === -1) managerState.unlockedStyles.push(style);
  managerState.displayName = manager;
  var nameInput = document.getElementById("inputDisplayName");
  if (nameInput && !nameInput.value) nameInput.value = manager;
  ensureSeason();
  syncUserTeam();
  managerState.xp += 20;
  checkProgression();
  saveManager();
  renderClub(); renderMatchday(); renderLeague();
  setStatus(club + " created. Team rating " + teamRating() + ". Step 4: go to Matchday and play your first match.");
}
function renderMatchday() {
  var box = document.getElementById("fixtureBox");
  var seasonBox = document.getElementById("seasonBox");
  if (!box) return;
  if (!managerState.profile) {
    box.innerHTML = '<p class="note">Create your club in My Club first. It takes under a minute.</p>';
    if (seasonBox) seasonBox.innerHTML = "";
    renderTraining();
    renderLiveMatch();
    return;
  }
  syncUserTeam();
  var opp = nextOpponent();
  var season = managerState.season;
  var total = season.teams.length - 1;
  var played = total - season.queue.length;
  box.innerHTML = opp
    ? "<p><strong>Next fixture:</strong> " + esc(managerState.profile.club) + " vs " + esc(opp.name) +
      ' <span class="tag">' + (opp.kind === "cpu" ? "CPU manager" : "Friend") + "</span></p>" +
      "<p class=\"note\">" + esc(opp.manager) + " · Rating " + opp.rating + " · " + esc(opp.style) + " · " + esc(opp.formation) + "</p>"
    : "<p><strong>Season finished.</strong> Check the League Table, then reset the season to play again.</p>";
  var result = document.getElementById("matchResult");
  if (result && season.lastResult) result.innerHTML = season.lastResult;
  if (seasonBox) {
    seasonBox.innerHTML = "<p>Season progress: " + played + " of " + total + " league matches played.</p>" +
      "<p>Form: <span class=\"form-dots\">" + esc(season.form.join(" ") || "—") + "</span></p>" +
      "<p class=\"note\">Coins: " + managerState.coins + " · Team rating: " + teamRating() +
      " · Manager level " + managerLevel() + " (" + xpInLevel() + "/100 XP)</p>";
  }
  renderTraining();
  renderLiveMatch();
  var liveActive = !!(liveMatch && !liveMatch.recorded);
  var btnInstant = document.getElementById("btnPlayMatch");
  var btnLive = document.getElementById("btnPlayLive");
  if (btnInstant) btnInstant.disabled = liveActive;
  if (btnLive) btnLive.disabled = liveActive;
}
function renderLeague() {
  var box = document.getElementById("leagueBox");
  if (!box) return;
  if (!managerState.profile) {
    box.innerHTML = '<p class="note">Create your club to join the league.</p>';
    return;
  }
  syncUserTeam();
  var rows = sortedLeague().map(function (t, i) {
    return '<tr class="' + (t.kind === "you" ? "you" : "") + '"><td>' + (i + 1) + "</td><td>" + esc(t.name) +
      ' <span class="tag">' + (t.kind === "you" ? "You" : t.kind === "friend" ? "Friend" : "CPU") + "</span></td><td>" +
      t.P + "</td><td>" + t.W + "</td><td>" + t.D + "</td><td>" + t.L + "</td><td>" + t.GF + "</td><td>" +
      t.GA + "</td><td><strong>" + t.Pts + "</strong></td></tr>";
  }).join("");
  box.innerHTML = '<table class="league"><thead><tr><th>#</th><th>Club</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>Pts</th></tr></thead><tbody>' +
    rows + "</tbody></table>";
}
function renderRivals() {
  var box = document.getElementById("rivalBox");
  if (!box) return;
  ensureSeason();
  var rivals = managerState.season.teams.filter(function (t) { return t.kind === "friend"; });
  if (!rivals.length) {
    box.innerHTML = '<p class="note">No rival clubs imported yet. Ask a friend for their team code.</p>';
    return;
  }
  box.innerHTML = "<p class=\"field-label\">Rival clubs in your league</p>" + rivals.map(function (t) {
    return '<div class="row"><button type="button" class="btn" data-rival="' + esc(t.id) + '">Play ' +
      esc(t.name) + " (rating " + t.rating + ") head-to-head</button></div>";
  }).join("");
  box.querySelectorAll("[data-rival]").forEach(function (btn) {
    btn.addEventListener("click", function () { playMatch(btn.getAttribute("data-rival")); });
  });
}

/* ----- Community codes ----- */
function teamPayload() {
  if (!managerState.profile) return null;
  var squad = squadPlayers();
  return {
    v: 1, club: managerState.profile.club, manager: managerState.profile.manager,
    colour: managerState.profile.colour, style: managerState.profile.style,
    formation: managerState.profile.formation, rating: teamRating(),
    squadRatings: squad.map(function (p) { return p.rating; }),
    squadNames: squad.map(function (p) { return p.name; })
  };
}
function importTeamPayload(payload) {
  if (!payload || typeof payload.club !== "string" || typeof payload.manager !== "string" ||
      !STYLES[payload.style] || !FORMATIONS[payload.formation] ||
      !Array.isArray(payload.squadRatings) || payload.squadRatings.length !== 11) {
    throw new Error("invalid team");
  }
  ensureSeason();
  var id = "friend-" + payload.club.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24);
  var existing = managerState.season.teams.filter(function (t) { return t.id === id; })[0];
  var rating = clamp(Math.round(Number(payload.rating) || 72), 50, 99);
  if (existing) {
    existing.name = payload.club.slice(0, 28);
    existing.manager = payload.manager.slice(0, 24);
    existing.rating = rating;
    existing.style = payload.style;
    existing.formation = payload.formation;
    existing.squadNames = payload.squadNames;
    existing.squadRatings = payload.squadRatings;
  } else {
    var team = makeLeagueTeam(id, payload.club.slice(0, 28), payload.manager.slice(0, 24),
      "friend", rating, payload.style, payload.formation,
      BADGE_COLOURS.indexOf(payload.colour) !== -1 ? payload.colour : "#6ec6ff");
    team.squadNames = Array.isArray(payload.squadNames) ? payload.squadNames.slice(0, 11) : null;
    team.squadRatings = payload.squadRatings;
    managerState.season.teams.push(team);
    if (managerState.profile) managerState.season.queue.push(id);
  }
  saveManager();
  renderRivals(); renderLeague(); renderMatchday();
  return id;
}
function importScoreCode(code) {
  var raw = String(code || "").trim();
  if (raw.indexOf("FT-SCORE-") === 0) raw = raw.slice(9);
  var entry = decodePayload(raw);
  if (!entry || typeof entry.name !== "string" || !challengeById(entry.challengeId) ||
      !isFinite(entry.score)) throw new Error("invalid score");
  entry.score = clamp(Math.round(entry.score), 0, 100);
  entry.challenge = challengeById(entry.challengeId).name;
  entry.badge = badgeFor(entry.score);
  entry.rival = true;
  managerState.leaderboard.push(entry);
  saveManager();
  renderLeaderboard();
  var mine = managerState.best[entry.challengeId];
  var box = document.getElementById("headToHeadBox");
  if (box) {
    box.innerHTML = "<div class=\"match-score\">Head-to-head: " + esc(entry.challenge) + "</div>" +
      "<div>" + esc(entry.name) + ": " + entry.score + "/100 (" + entry.badge + ")</div>" +
      "<div>You: " + (mine == null ? "no score yet — play this challenge to answer." :
        mine + "/100 (" + badgeFor(mine) + ")") + "</div>" +
      (mine == null ? "" : "<div><strong>" + (mine > entry.score ? "You are winning." :
        mine < entry.score ? esc(entry.name) + " is winning. Beat it." : "Dead level.") + "</strong></div>");
  }
  return entry;
}

/* ----- Extras init and wiring ----- */
var extrasReady = false;
function updateExtras() {
  if (!extrasReady) return;
  updateGuide();
  updateChallengePanel();
}
function parseHash() {
  var hash = window.location.hash || "";
  if (!hash || hash.length < 3) return false;
  try {
    if (hash.indexOf("#board=") === 0) {
      var board = decodePayload(hash.slice(7));
      if (!isValidState(board)) throw new Error("invalid board");
      loadBoard(board, "Shared board loaded: " + (board.title || "Untitled tactic") + ". Make it yours.");
      setView("tactics");
      markProgress("play");
      return true;
    }
    if (hash.indexOf("#challenge=") === 0) {
      var id = decodeURIComponent(hash.slice(11));
      if (!challengeById(id)) throw new Error("invalid challenge");
      startChallenge(id);
      setStatus("Friend challenge loaded: " + challengeById(id).name + ". Beat their score.");
      return true;
    }
    if (hash.indexOf("#team=") === 0) {
      var payload = decodePayload(hash.slice(6));
      importTeamPayload(payload);
      setView("community");
      setStatus("Rival club imported: " + payload.club + ". They are in your league. Play them head-to-head.");
      return true;
    }
  } catch (e) {
    setStatus("That share link could not be read. Your current board is safe.");
    setView("tactics");
    return true;
  }
  return false;
}
function initExtras() {
  document.querySelectorAll(".nav-tab").forEach(function (tab) {
    tab.addEventListener("click", function () { setView(tab.getAttribute("data-view")); });
  });
  var btnBeginner = document.getElementById("btnBeginner");
  var btnPro = document.getElementById("btnPro");
  if (btnBeginner) btnBeginner.addEventListener("click", function () { setMode("beginner"); setStatus("Beginner mode: only the essentials. Follow the guide steps."); });
  if (btnPro) btnPro.addEventListener("click", function () { setMode("pro"); setStatus("Pro mode: every control is showing."); });

  var styleSel = document.getElementById("selStyle");
  if (styleSel) {
    styleSel.innerHTML = Object.keys(STYLES).map(function (s) {
      return '<option value="' + esc(s) + '">' + esc(s) + " — " + esc(STYLES[s].desc) + "</option>";
    }).join("");
    styleSel.addEventListener("change", function () { managerState.wizardTouched.style = true; saveManager(); renderWizard(); });
  }
  var clubFormation = document.getElementById("selClubFormation");
  if (clubFormation) {
    clubFormation.innerHTML = Object.keys(FORMATIONS).map(function (f) {
      return '<option value="' + f + '">' + f + "</option>";
    }).join("");
    clubFormation.addEventListener("change", function () { managerState.wizardTouched.formation = true; saveManager(); renderWizard(); });
  }
  ["inputManagerName", "inputClubName"].forEach(function (id) {
    var input = document.getElementById(id);
    if (input) input.addEventListener("input", renderWizard);
  });
  var colours = document.getElementById("badgeColours");
  if (colours) {
    colours.innerHTML = BADGE_COLOURS.map(function (c) {
      return '<button type="button" class="colour-dot' + (c === selectedColour ? " active" : "") +
        '" data-colour="' + c + '" style="background:' + c + '" aria-label="Badge colour ' + c + '"></button>';
    }).join("");
    colours.querySelectorAll("[data-colour]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectedColour = btn.getAttribute("data-colour");
        colours.querySelectorAll(".colour-dot").forEach(function (d) {
          d.classList.toggle("active", d.getAttribute("data-colour") === selectedColour);
        });
      });
    });
  }
  var btnCreate = document.getElementById("btnCreateClub");
  if (btnCreate) btnCreate.addEventListener("click", createClub);
  var goMatch = document.getElementById("btnGoMatchday");
  if (goMatch) goMatch.addEventListener("click", function () { setView("matchday"); });
  var goTactics = document.getElementById("btnGoTactics");
  if (goTactics) goTactics.addEventListener("click", function () { setView("tactics"); });
  var styleChange = document.getElementById("selStyleChange");
  if (styleChange) styleChange.addEventListener("change", function () {
    var style = styleChange.value;
    if (managerState.unlockedStyles.indexOf(style) === -1) {
      setStatus(style + " is locked. Unlock it below for 80 coins.");
      renderClub();
      return;
    }
    managerState.profile.style = style;
    saveManager(); renderClub(); renderMatchday();
    setStatus("Playing style changed to " + style + ". Team rating " + teamRating() + ".");
  });
  var btnPlayMatch = document.getElementById("btnPlayMatch");
  if (btnPlayMatch) btnPlayMatch.addEventListener("click", function () { playMatch(); });
  var btnPlayLive = document.getElementById("btnPlayLive");
  if (btnPlayLive) btnPlayLive.addEventListener("click", startLiveMatch);
  var btnSkipLive = document.getElementById("btnSkipLive");
  if (btnSkipLive) btnSkipLive.addEventListener("click", skipLiveMatch);
  document.querySelectorAll("[data-decision]").forEach(function (btn) {
    btn.addEventListener("click", function () { applyLiveDecision(btn.getAttribute("data-decision")); });
  });
  var btnNextAction = document.getElementById("btnNextAction");
  if (btnNextAction) btnNextAction.addEventListener("click", runNextAction);
  var btnRefreshMarket = document.getElementById("btnRefreshMarket");
  if (btnRefreshMarket) btnRefreshMarket.addEventListener("click", refreshMarket);
  var btnResetSeason = document.getElementById("btnResetSeason");
  if (btnResetSeason) btnResetSeason.addEventListener("click", resetSeason);
  var btnLeagueMatchday = document.getElementById("btnLeagueMatchday");
  if (btnLeagueMatchday) btnLeagueMatchday.addEventListener("click", function () { setView("matchday"); });

  var templateList = document.getElementById("templateList");
  if (templateList) {
    templateList.innerHTML = "";
    TEMPLATES.forEach(function (t) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn template-btn";
      btn.setAttribute("data-template", t.id);
      btn.innerHTML = esc(t.name) + "<small>" + esc(t.desc) + "</small>";
      btn.addEventListener("click", function () {
        loadBoard(t.build(), "Template loaded: " + t.name + ". Drag players to make it yours.");
        markProgress("formation");
        markProgress("draw");
        setView("tactics");
      });
      templateList.appendChild(btn);
    });
  }

  var inviteSel = document.getElementById("selInviteChallenge");
  if (inviteSel) {
    inviteSel.innerHTML = CHALLENGES.map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name) + " (" + esc(c.difficulty) + ")</option>";
    }).join("");
  }
  function shareBoard(textareaId) {
    copyText(shareBoardLink(), document.getElementById(textareaId),
      "Share link copied. Anyone opening it sees this exact board.");
  }
  var btnShare = document.getElementById("btnShareBoard");
  if (btnShare) btnShare.addEventListener("click", function () { shareBoard("shareLinkOut"); });
  var btnShare2 = document.getElementById("btnShareBoard2");
  if (btnShare2) btnShare2.addEventListener("click", function () { shareBoard("shareLinkOut2"); });

  var btnSubmit = document.getElementById("btnSubmitScore");
  if (btnSubmit) btnSubmit.addEventListener("click", submitScore);
  var btnEdit = document.getElementById("btnGoEditBoard");
  if (btnEdit) btnEdit.addEventListener("click", function () { setView("tactics"); });
  var btnCopyCode = document.getElementById("btnCopyScoreCode");
  if (btnCopyCode) btnCopyCode.addEventListener("click", function () {
    var out = document.getElementById("scoreCodeOut");
    if (!out.value) { setStatus("Submit your score first, then copy the score code."); return; }
    copyText(out.value, out, "Score code copied. Send it to a rival.");
  });
  var btnCopyText = document.getElementById("btnCopyResultText");
  if (btnCopyText) btnCopyText.addEventListener("click", function () {
    var out = document.getElementById("resultTextOut");
    if (!out.value) { setStatus("Submit your score first, then copy the result text."); return; }
    copyText(out.value, out, "Result text copied. Paste it in the YouTube comments.");
  });
  var btnInvite = document.getElementById("btnCopyInvite");
  if (btnInvite) btnInvite.addEventListener("click", function () {
    var id = inviteSel ? inviteSel.value : CHALLENGES[0].id;
    copyText(baseUrl() + "#challenge=" + id, document.getElementById("inviteLinkOut"),
      "Invite link copied. Your friend opens straight into the challenge.");
  });
  var btnImportScore = document.getElementById("btnImportScore");
  if (btnImportScore) btnImportScore.addEventListener("click", function () {
    try {
      var entry = importScoreCode(document.getElementById("scoreCodeIn").value);
      setStatus("Rival score imported: " + entry.name + " scored " + entry.score + " on " + entry.challenge + ".");
    } catch (e) {
      setStatus("That score code could not be read. Check you pasted the whole code.");
    }
  });
  var btnTeamCode = document.getElementById("btnCopyTeamCode");
  if (btnTeamCode) btnTeamCode.addEventListener("click", function () {
    var payload = teamPayload();
    if (!payload) { setStatus("Create your club first, then copy your team code."); setView("club"); return; }
    copyText("FT-TEAM-" + encodePayload(payload), document.getElementById("teamCodeOut"),
      "Team code copied. A friend can import your club and play you.");
  });
  var btnTeamLink = document.getElementById("btnCopyTeamLink");
  if (btnTeamLink) btnTeamLink.addEventListener("click", function () {
    var payload = teamPayload();
    if (!payload) { setStatus("Create your club first, then copy your team invite link."); setView("club"); return; }
    copyText(baseUrl() + "#team=" + encodePayload(payload), document.getElementById("teamCodeOut"),
      "Team invite link copied. Opening it imports your club as a rival.");
  });
  var btnImportTeam = document.getElementById("btnImportTeam");
  if (btnImportTeam) btnImportTeam.addEventListener("click", function () {
    try {
      var raw = document.getElementById("teamCodeIn").value.trim();
      if (raw.indexOf("FT-TEAM-") === 0) raw = raw.slice(8);
      var payload = decodePayload(raw);
      importTeamPayload(payload);
      setStatus("Rival club imported: " + payload.club + " (rating " + payload.rating + "). They are in your league table.");
    } catch (e) {
      setStatus("That team code could not be read. Check you pasted the whole code.");
    }
  });

  var displayName = document.getElementById("inputDisplayName");
  if (displayName) {
    displayName.value = managerState.displayName ||
      (managerState.profile ? managerState.profile.manager : "");
    displayName.addEventListener("input", function () {
      managerState.displayName = displayName.value.trim();
      saveManager();
    });
  }

  setMode(managerState.mode || "beginner");
  checkProgression();
  renderChallengeList();
  renderLeaderboard();
  renderClub();
  renderMatchday();
  renderLeague();
  renderRivals();
  updateGuide();
  extrasReady = true;
  updateChallengePanel();
  window.setInterval(function () {
    var timer = document.getElementById("challengeTimer");
    if (timer && currentChallenge) timer.textContent = fmtTime(elapsedSec());
  }, 1000);
  if (!parseHash()) {
    setView(managerState.profile ? "tactics" : "club");
    if (!managerState.profile) {
      setStatus("Welcome, manager. Create your club to start your season.");
    }
  }
  saveManager();
}

/* ---------- Init ---------- */

Object.keys(FORMATIONS).forEach(function (name) {
  [els.selHomeFormation, els.selAwayFormation].forEach(function (sel) {
    var opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    sel.appendChild(opt);
  });
});

syncControls();
render();
save();
updatePlayButtons();
setStatus("Demo ready: press Play to watch the 4-3-3 become a 3-2-5.");
initExtras();

/* ---------- Installable app (PWA) ---------- */

var installPrompt = null;
var btnInstall = document.getElementById("btnInstall");

/* Always show Install app so people can find it; if the browser has not
   offered its install prompt yet, the button explains the menu route.
   Hide it only when already running as the installed app. */
if (btnInstall && window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) {
  btnInstall.hidden = true;
}

window.addEventListener("beforeinstallprompt", function (event) {
  event.preventDefault();
  installPrompt = event;
  if (btnInstall) btnInstall.hidden = false;
});

if (btnInstall) {
  btnInstall.addEventListener("click", function () {
    if (!installPrompt) {
      setStatus("To install: open your browser menu and choose Install app or Add to Home screen.");
      return;
    }
    installPrompt.prompt();
    installPrompt.userChoice.then(function (choice) {
      if (choice && choice.outcome === "accepted") {
        btnInstall.hidden = true;
        setStatus("Footballtea app installed. Open it from your home screen or desktop.");
      } else {
        setStatus("Install cancelled. The board still works in your browser.");
      }
      installPrompt = null;
    });
  });
}

window.addEventListener("appinstalled", function () {
  installPrompt = null;
  if (btnInstall) btnInstall.hidden = true;
  setStatus("Footballtea app installed. Tactics, served hot.");
});

if ("serviceWorker" in navigator && window.location.protocol.indexOf("http") === 0) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("service-worker.js").catch(function () {
      /* Offline support is a bonus; the board still works without it. */
    });
  });
}
})();
