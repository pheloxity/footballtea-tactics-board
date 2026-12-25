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

var anim = { playing: false, raf: null, startedAt: 0, offset: 0 };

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
  var g = geom();
  var sx = ((evt.clientX - rect.left) / rect.width) * g.W;
  var sy = ((evt.clientY - rect.top) / rect.height) * g.H;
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

  /* Pitch */
  var pitchGroup = el("g", null, svg);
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

  /* Players: opponent first, then home team */
  drawTeam(inner, "away");
  drawTeam(inner, "home");

  /* Ball */
  var bs = toScreen(state.ball.x, state.ball.y);
  var ballG = el("g", { "class": "ball", "data-kind": "ball" }, inner);
  el("circle", { cx: bs.x, cy: bs.y + 3, r: 14, fill: "rgba(0,0,0,0.35)" }, ballG);
  el("circle", { cx: bs.x, cy: bs.y, r: 14, fill: "#ffffff", stroke: "#07182b", "stroke-width": 2.5 }, ballG);
  el("circle", { cx: bs.x, cy: bs.y, r: 4.6, fill: "#07182b" }, ballG);
  [[-8, -6], [8, -6], [-8, 7], [8, 7]].forEach(function (o) {
    el("circle", { cx: bs.x + o[0], cy: bs.y + o[1], r: 2.4, fill: "#07182b" }, ballG);
  });

  renderFrameList();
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

function drawTeam(parent, teamKey) {
  var g = geom();
  var isHome = teamKey === "home";
  state.teams[teamKey].players.forEach(function (player) {
    var s = toScreen(player.x, player.y);
    var grp = el("g", {
      "class": "player", "data-kind": "player",
      "data-team": teamKey, "data-id": player.id
    }, parent);
    el("ellipse", {
      cx: s.x, cy: s.y + g.playerR * 0.82, rx: g.playerR * 0.85, ry: g.playerR * 0.3,
      fill: "rgba(0,0,0,0.35)"
    }, grp);
    if (player.highlight) {
      el("circle", {
        cx: s.x, cy: s.y, r: g.playerR + 7, fill: "none",
        stroke: "#ffffff", "stroke-width": 3, opacity: 0.85
      }, grp);
      el("circle", { cx: s.x, cy: s.y, r: g.playerR + 7, "class": "pulse-ring" }, grp);
    }
    if (selected && selected.team === teamKey && selected.id === player.id) {
      el("circle", {
        cx: s.x, cy: s.y, r: g.playerR + 5, fill: "none",
        stroke: "#ffd166", "stroke-width": 3.5, "stroke-dasharray": "7 6"
      }, grp);
    }
    el("circle", {
      cx: s.x, cy: s.y, r: g.playerR,
      fill: isHome ? "#b6f09c" : "#ff7a66",
      stroke: isHome ? "#07182b" : "#ffffff", "stroke-width": 3
    }, grp);
    textEl(grp, s.x, s.y + 9, player.number, {
      fill: "#07182b", "font-size": 26, "font-weight": "800", "text-anchor": "middle",
      "font-family": "'Segoe UI', system-ui, Arial, sans-serif", "pointer-events": "none"
    });
    if (player.label) {
      textEl(grp, s.x, s.y + g.playerR + 22, player.label, {
        fill: "#f4f8fb", "font-size": 19, "font-weight": "700", "text-anchor": "middle",
        stroke: "#07182b", "stroke-width": 4, "paint-order": "stroke",
        "font-family": "'Segoe UI', system-ui, Arial, sans-serif", "pointer-events": "none"
      });
    }
  });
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
}

/* ---------- Controls sync ---------- */

var els = {};
["inputTitle", "inputSubtitle", "btnLandscape", "btnPortrait", "chkGuides",
 "selHomeFormation", "selAwayFormation", "btnUndo", "btnClearDrawings",
 "selectedInfo", "inputPlayerNumber", "inputPlayerLabel", "chkHighlight",
 "btnAddFrame", "btnPlay", "btnStop", "btnPlayTop", "rangeSpeed", "speedValue",
 "chkLoop", "btnExportPng", "btnExportPngTop", "btnExportJson", "inputImport", "btnReset"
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

function applyAnimationAt(elapsed) {
  var frames = state.frames;
  if (frames.length === 0) return;
  if (frames.length === 1) { applyFramePositions(state, frames[0]); activeFrameIndex = 0; return; }
  var t = animTiming();
  if (elapsed >= t.total) {
    applyFramePositions(state, frames[frames.length - 1]);
    activeFrameIndex = frames.length - 1;
    return;
  }
  var segLen = t.move + t.hold;
  var seg = Math.min(Math.floor(elapsed / segLen), frames.length - 2);
  var local = elapsed - seg * segLen;
  var from = frames[seg], to = frames[seg + 1];
  if (local >= t.move) {
    applyFramePositions(state, to);
    activeFrameIndex = seg + 1;
    return;
  }
  var k = easeInOut(local / t.move);
  ["home", "away"].forEach(function (key) {
    state.teams[key].players.forEach(function (p, i) {
      p.x = from[key][i].x + (to[key][i].x - from[key][i].x) * k;
      p.y = from[key][i].y + (to[key][i].y - from[key][i].y) * k;
    });
  });
  state.ball.x = from.ball.x + (to.ball.x - from.ball.x) * k;
  state.ball.y = from.ball.y + (to.ball.y - from.ball.y) * k;
  activeFrameIndex = k < 0.5 ? seg : seg + 1;
}

function animStep(now) {
  if (!anim.playing) return;
  var elapsed = anim.offset + (now - anim.startedAt);
  var t = animTiming();
  if (elapsed >= t.total) {
    if (state.loop) {
      anim.offset = 0;
      anim.startedAt = now;
      applyAnimationAt(0);
      render();
      anim.raf = window.requestAnimationFrame(animStep);
      return;
    }
    applyAnimationAt(t.total);
    anim.playing = false;
    anim.offset = t.total;
    render(); save(); updatePlayButtons();
    setStatus("Animation finished. Press Play to run it again.");
    return;
  }
  applyAnimationAt(elapsed);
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
    save(); updatePlayButtons();
    setStatus("Animation paused.");
    return;
  }
  var t = animTiming();
  if (anim.offset >= t.total) anim.offset = 0;
  anim.playing = true;
  anim.startedAt = performance.now();
  updatePlayButtons();
  setStatus("Playing " + state.frames.length + " frames. Press Pause to hold a shape.");
  anim.raf = window.requestAnimationFrame(animStep);
}

function stopAnimation(resetToFirst) {
  if (anim.raf) window.cancelAnimationFrame(anim.raf);
  anim.playing = false;
  anim.offset = 0;
  if (resetToFirst && state.frames.length) {
    applyFramePositions(state, state.frames[0]);
    activeFrameIndex = 0;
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
      if (p.id === drag.id) { p.x = pos.x; p.y = pos.y; }
    });
    render();
  } else if (drag.kind === "ball") {
    state.ball.x = pos.x; state.ball.y = pos.y;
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
      setStatus(d.type === "zone" ? "Highlight zone added." : (d.type === "pass" ? "Pass arrow added." : "Run arrow added."));
    } else {
      undoHistory.pop();
      setStatus("Drag a little further on the pitch to draw.");
    }
    previewDrawing = null;
  }
  if ((drag.kind === "player" || drag.kind === "ball") && !drag.moved) undoHistory.pop();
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
