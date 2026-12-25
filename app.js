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
  markProgress("play");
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
    displayName: "", wizardTouched: {}
  };
}
var managerState = defaultManager();
try {
  var savedManager = window.localStorage.getItem(MANAGER_KEY);
  if (savedManager) {
    var parsedManager = JSON.parse(savedManager);
    if (parsedManager && typeof parsedManager === "object") {
      Object.keys(managerState).forEach(function (k) {
        if (parsedManager[k] !== undefined) managerState[k] = parsedManager[k];
      });
    }
  }
} catch (e) { /* fresh manager state */ }

function saveManager() {
  try { window.localStorage.setItem(MANAGER_KEY, JSON.stringify(managerState)); } catch (e) {}
  var coinEl = document.getElementById("coinBalance");
  if (coinEl) coinEl.textContent = "Coins: " + managerState.coins;
}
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
  renderLeaderboard();
  renderChallengeList();
  markProgress("play");
  setStatus("Score submitted: " + score + "/100 (" + entry.badge + ")" +
    (coins ? ". New best, +" + coins + " coins." : ". Beat your best to earn more coins.") +
    " Copy your score code and challenge a friend.");
}

/* ----- Manager club, squad, season ----- */
function squadPlayers() {
  return SQUAD_BASE.map(function (p, i) {
    var up = managerState.upgrades[i] || 0;
    return { index: i, name: p[0], role: p[1], rating: Math.min(95, p[2] + up),
      pace: Math.min(99, p[3] + up), passing: Math.min(99, p[4] + up),
      defending: Math.min(99, p[5] + up), upgrades: up };
  });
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
function teamRating() {
  if (!managerState.profile) return 0;
  var squad = squadPlayers();
  var avg = squad.reduce(function (a, p) { return a + p.rating; }, 0) / squad.length;
  var tactic = managerState.tacticLevels[managerState.profile.style] || 0;
  var boardBonus = Math.round((bestChallengeAvg() / 100) * 3);
  return Math.round(avg + styleSynergy(managerState.profile.style, managerState.profile.formation) + tactic + boardBonus);
}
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
function simulateMatch(home, away, userIsHome) {
  var ratingDiff = (home.rating - away.rating) * 0.09;
  var boardBonus = userIsHome ? (bestChallengeAvg() / 100) * 0.35 : 0;
  var homeXg = 1.35 + ratingDiff + formationEdge(home.formation, away.formation) +
    styleEdge(home.style, away.style) + boardBonus + 0.18;
  var awayXg = 1.15 - ratingDiff + formationEdge(away.formation, home.formation) +
    styleEdge(away.style, home.style);
  if (home.style === "Park the Bus") { homeXg -= 0.35; awayXg -= 0.3; }
  if (away.style === "Park the Bus") { awayXg -= 0.35; homeXg -= 0.3; }
  homeXg = clamp(homeXg, 0.25, 3.4);
  awayXg = clamp(awayXg, 0.25, 3.2);
  return { homeGoals: poisson(homeXg), awayGoals: poisson(awayXg), homeXg: homeXg, awayXg: awayXg };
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
function playMatch(opponentId) {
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
  var hg = sim.homeGoals, ag = sim.awayGoals;
  var outcome = hg > ag ? "W" : (hg < ag ? "L" : "D");
  var coins = outcome === "W" ? 60 : (outcome === "D" ? 25 : 10);
  managerState.coins += coins;
  if (isLeague) {
    applyResult(you, opp, hg, ag);
    season.queue = season.queue.filter(function (id) { return id !== opp.id; });
    season.form.push(outcome);
    if (season.form.length > 5) season.form.shift();
    /* Other clubs play each other so the table keeps moving. */
    var others = season.teams.filter(function (t) { return t.id !== you.id && t.id !== opp.id; });
    for (var i = 0; i + 1 < others.length; i += 2) {
      var s2 = simulateMatch(others[i], others[i + 1], false);
      applyResult(others[i], others[i + 1], s2.homeGoals, s2.awayGoals);
    }
    if (!season.queue.length) season.finished = true;
  }
  var resultHtml = '<div class="match-score">' + esc(you.name) + " " + hg + " - " + ag + " " + esc(opp.name) + "</div>" +
    "<div>" + (outcome === "W" ? "Win" : outcome === "D" ? "Draw" : "Loss") + " · +" + coins + " coins" +
    (isLeague ? " · League match" : " · Friendly head-to-head") + "</div>" +
    "<div>Scorers: " + esc(scorersFor(you, hg).join(", ") || "none") + " | " +
    esc(scorersFor(opp, ag).join(", ") || "none") + "</div>" +
    "<div>Team rating " + you.rating + " vs " + opp.rating + " · " + esc(you.style) + " vs " + esc(opp.style) +
    " · " + esc(you.formation) + " vs " + esc(opp.formation) + "</div>";
  if (season.finished) {
    var table = sortedLeague();
    var pos = table.map(function (t) { return t.id; }).indexOf("you") + 1;
    resultHtml += "<div><strong>Season over.</strong> Champions: " + esc(table[0].name) +
      ". You finished " + pos + (pos === 1 ? "st — champions, promotion party." :
      pos === 2 ? "nd — promoted." : pos === 3 ? "rd — so close." : "th. Upgrade the squad and go again.") + "</div>";
  }
  season.lastResult = resultHtml;
  saveManager();
  renderClub(); renderMatchday(); renderLeague(); renderRivals();
  setView("matchday");
  setStatus("Full time: " + you.name + " " + hg + " - " + ag + " " + opp.name + ". +" + coins + " coins.");
}
function resetSeason() {
  var friends = managerState.season
    ? managerState.season.teams.filter(function (t) { return t.kind === "friend"; })
    : [];
  managerState.season = null;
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
  saveManager();
  var setup = document.getElementById("clubSetupCard");
  var card = document.getElementById("clubCard");
  var squadCard = document.getElementById("squadCard");
  if (!setup) return;
  var has = !!managerState.profile;
  setup.hidden = has;
  card.hidden = !has;
  squadCard.hidden = !has;
  if (!has) { renderWizard(); return; }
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
      '<p class="note">Team rating = squad average + style/formation fit + tactic level + challenge bonus. Win challenges and matches to earn coins.</p>';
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
        '<button type="button" class="btn" data-upgrade="' + pl.index + '">Upgrade +1 · ' + cost + " coins</button></div>";
    }).join("");
    squadBox.querySelectorAll("[data-upgrade]").forEach(function (btn) {
      btn.addEventListener("click", function () { upgradePlayer(Number(btn.getAttribute("data-upgrade"))); });
    });
  }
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
  setStatus(SQUAD_BASE[index][0] + " upgraded. Team rating " + teamRating() + ".");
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
      "<p class=\"note\">Coins: " + managerState.coins + " · Team rating: " + teamRating() + "</p>";
  }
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
