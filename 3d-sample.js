"use strict";
/* Footballtea True 3D Sample — raw WebGL, no dependencies, works offline.
   Low-poly procedural players (not realistic PES-style models). Kit colour
   and formation position identify players; jersey numbers are not drawn in
   this sample. */
(function () {

/* ---------- formations & pure math (exposed for tests) ---------- */
/* Pitch coordinates: x = length (-52.5..52.5), z = width (-34..34), y = up.
   Footballtea attacks +x. */
var FORM_433 = [
  [-48, 0],
  [-34, -20], [-36, -7], [-36, 7], [-34, 20],
  [-18, 0], [-9, -12], [-9, 12],
  [12, -24], [18, 0], [12, 24]
];
/* Ordered by the same player index as FORM_433: LB pushes to the left lane,
   RB tucks in as right centre-back, DM+LCM become the double pivot, and
   LW/RCM play inside either side of the striker. */
var FORM_325 = [
  [-48, 0],
  [14, -26], [-36, -16], [-38, 0], [-36, 16],
  [-20, -8], [-20, 8], [18, 13],
  [18, -13], [22, 0], [14, 26]
];
var FORM_442 = [
  [48, 0],
  [34, 20], [36, 7], [36, -7], [34, -20],
  [16, 24], [14, 8], [14, -8], [16, -24],
  [0, -8], [0, 8]
];
var FORM_442_SHIFT = FORM_442.map(function (p, i) {
  return [p[0] - (i === 0 ? 0 : 5), p[1] * 0.92];
});
var FORMATIONS = {
  homeStart: FORM_433, homeEnd: FORM_325,
  awayStart: FORM_442, awayEnd: FORM_442_SHIFT
};

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function smooth(t) { return t * t * (3 - 2 * t); }

function playerPositionAt(team, index, t) {
  var start = team === "home" ? FORM_433[index] : FORM_442[index];
  var end = team === "home" ? FORM_325[index] : FORM_442_SHIFT[index];
  var stagger = index * 0.012;
  var local = clamp((clamp(t, 0, 1) - stagger) / (1 - stagger * 2), 0, 1);
  var e = easeInOut(local);
  return [lerp(start[0], end[0], e), lerp(start[1], end[1], e)];
}

/* Ball: holding midfielder -> other pivot -> back -> left winger (five lanes). */
var BALL_KEYS = [
  { t: 0.00, p: [-20, -8] },
  { t: 0.38, p: [-20, 8] },
  { t: 0.68, p: [-20, -8] },
  { t: 1.00, p: [14, -26] }
];
function ballPositionAt(t) {
  t = clamp(t, 0, 1);
  for (var i = 0; i < BALL_KEYS.length - 1; i++) {
    var a = BALL_KEYS[i], b = BALL_KEYS[i + 1];
    if (t <= b.t || i === BALL_KEYS.length - 2) {
      var local = clamp((t - a.t) / (b.t - a.t), 0, 1);
      var e = smooth(local);
      return {
        x: lerp(a.p[0], b.p[0], e),
        z: lerp(a.p[1], b.p[1], e),
        y: 0.22 + Math.sin(local * Math.PI) * 0.35,
        segment: i, local: local
      };
    }
  }
  return { x: 14, z: -26, y: 0.22, segment: 2, local: 1 };
}

var CAM_LIMITS = { azimuth: 2.6, elevationMin: 0.12, elevationMax: 1.45, distanceMin: 45, distanceMax: 140 };
function clampCamera(cam) {
  cam.azimuth = clamp(cam.azimuth, -CAM_LIMITS.azimuth, CAM_LIMITS.azimuth);
  cam.elevation = clamp(cam.elevation, CAM_LIMITS.elevationMin, CAM_LIMITS.elevationMax);
  cam.distance = clamp(cam.distance, CAM_LIMITS.distanceMin, CAM_LIMITS.distanceMax);
  return cam;
}
var CAM_PRESETS = {
  broadcast: { azimuth: 0, elevation: 0.52, distance: 86 },
  top: { azimuth: 0, elevation: 1.35, distance: 108 },
  behind: { azimuth: -1.57, elevation: 0.34, distance: 82 }
};

window.__FT3D__ = {
  version: 1,
  formations: FORMATIONS,
  ballKeys: BALL_KEYS,
  clamp: clamp, lerp: lerp, easeInOut: easeInOut,
  playerPositionAt: playerPositionAt,
  ballPositionAt: ballPositionAt,
  clampCamera: clampCamera,
  camLimits: CAM_LIMITS,
  camPresets: CAM_PRESETS
};

/* ---------- page wiring ---------- */
var canvas = document.getElementById("glcanvas");
var fallback = document.getElementById("fallback");
var btnPlay = document.getElementById("btnPlay");
var btnResetCam = document.getElementById("btnResetCam");
var scrub = document.getElementById("scrub");
var speedSel = document.getElementById("speed");
var loopChk = document.getElementById("loop");
var camBtns = Array.prototype.slice.call(document.querySelectorAll(".cam-btn"));

var gl = null;
try {
  gl = canvas.getContext("webgl", { antialias: true, alpha: false }) ||
       canvas.getContext("experimental-webgl", { antialias: true, alpha: false });
} catch (e) { gl = null; }

if (!gl) {
  fallback.classList.add("show");
  btnPlay.disabled = true;
  btnResetCam.disabled = true;
  camBtns.forEach(function (b) { b.disabled = true; });
  return;
}

/* ---------- shaders ---------- */
var VERT = [
  "attribute vec3 aPos;",
  "attribute vec3 aNormal;",
  "attribute vec4 aColor;",
  "uniform mat4 uMVP;",
  "varying vec4 vColor;",
  "varying vec3 vNormal;",
  "void main() {",
  "  vColor = aColor;",
  "  vNormal = aNormal;",
  "  gl_Position = uMVP * vec4(aPos, 1.0);",
  "}"
].join("\n");
var FRAG = [
  "precision mediump float;",
  "varying vec4 vColor;",
  "varying vec3 vNormal;",
  "void main() {",
  "  vec3 n = normalize(vNormal);",
  "  vec3 lightDir = normalize(vec3(0.4, 0.85, 0.35));",
  "  float diffuse = max(dot(n, lightDir), 0.0);",
  "  float light = 0.62 + 0.55 * diffuse;",
  "  gl_FragColor = vec4(vColor.rgb * light, vColor.a);",
  "}"
].join("\n");

function compile(type, src) {
  var sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || "shader compile failed");
  }
  return sh;
}
var program;
try {
  program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("program link failed");
} catch (e) {
  fallback.classList.add("show");
  btnPlay.disabled = true;
  return;
}
gl.useProgram(program);
var aPos = gl.getAttribLocation(program, "aPos");
var aNormal = gl.getAttribLocation(program, "aNormal");
var aColor = gl.getAttribLocation(program, "aColor");
var uMVP = gl.getUniformLocation(program, "uMVP");
var buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.enableVertexAttribArray(aPos);
gl.enableVertexAttribArray(aNormal);
gl.enableVertexAttribArray(aColor);
gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 40, 0);
gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 40, 12);
gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 40, 24);
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
gl.clearColor(0.04, 0.16, 0.09, 1);

/* ---------- geometry buffers (reused every frame) ---------- */
var STRIDE = 10; /* x y z nx ny nz r g b a */
var opaque = new Float32Array(900000);
var transparent = new Float32Array(120000);
var opaqueCount = 0, transparentCount = 0; /* vertex counts */

function pushVertex(arr, count, x, y, z, nx, ny, nz, c) {
  var o = count * STRIDE;
  arr[o] = x; arr[o + 1] = y; arr[o + 2] = z;
  arr[o + 3] = nx; arr[o + 4] = ny; arr[o + 5] = nz;
  arr[o + 6] = c[0]; arr[o + 7] = c[1]; arr[o + 8] = c[2]; arr[o + 9] = c[3];
  return count + 1;
}
function quad(arr, count, a, b, c, d, color) {
  var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  var vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= len; ny /= len; nz /= len;
  count = pushVertex(arr, count, a[0], a[1], a[2], nx, ny, nz, color);
  count = pushVertex(arr, count, b[0], b[1], b[2], nx, ny, nz, color);
  count = pushVertex(arr, count, c[0], c[1], c[2], nx, ny, nz, color);
  count = pushVertex(arr, count, a[0], a[1], a[2], nx, ny, nz, color);
  count = pushVertex(arr, count, c[0], c[1], c[2], nx, ny, nz, color);
  count = pushVertex(arr, count, d[0], d[1], d[2], nx, ny, nz, color);
  return count;
}
function flatQuad(x1, z1, x2, z2, y, color) {
  opaqueCount = quad(opaque, opaqueCount,
    [x1, y, z1], [x1, y, z2], [x2, y, z2], [x2, y, z1], color);
}
function lineQuad(x1, z1, x2, z2, width, y, color) {
  var dx = x2 - x1, dz = z2 - z1;
  var len = Math.sqrt(dx * dx + dz * dz) || 1;
  var px = -dz / len * width / 2, pz = dx / len * width / 2;
  opaqueCount = quad(opaque, opaqueCount,
    [x1 - px, y, z1 - pz], [x1 + px, y, z1 + pz],
    [x2 + px, y, z2 + pz], [x2 - px, y, z2 - pz], color);
}
function disc(cx, cy, cz, rx, rz, color, transparentPass) {
  var arr = transparentPass ? transparent : opaque;
  var count = transparentPass ? transparentCount : opaqueCount;
  var seg = 18;
  for (var i = 0; i < seg; i++) {
    var a1 = i / seg * Math.PI * 2, a2 = (i + 1) / seg * Math.PI * 2;
    count = quad(arr, count,
      [cx, cy, cz],
      [cx + Math.cos(a1) * rx, cy, cz + Math.sin(a1) * rz],
      [cx + Math.cos(a2) * rx, cy, cz + Math.sin(a2) * rz],
      [cx, cy, cz], color);
  }
  if (transparentPass) transparentCount = count; else opaqueCount = count;
}
/* Oriented box: centre + three axes + half extents. */
function orientedBox(cx, cy, cz, ax, ay, az, hx, hy, hz, color) {
  var corners = [];
  for (var i = 0; i < 8; i++) {
    var sx = (i & 1) ? 1 : -1, sy = (i & 2) ? 1 : -1, sz = (i & 4) ? 1 : -1;
    corners.push([
      cx + ax[0] * hx * sx + ay[0] * hy * sy + az[0] * hz * sz,
      cy + ax[1] * hx * sx + ay[1] * hy * sy + az[1] * hz * sz,
      cz + ax[2] * hx * sx + ay[2] * hy * sy + az[2] * hz * sz
    ]);
  }
  var faces = [
    [0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1],
    [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]
  ];
  for (var f = 0; f < faces.length; f++) {
    var q = faces[f];
    opaqueCount = quad(opaque, opaqueCount,
      corners[q[0]], corners[q[1]], corners[q[2]], corners[q[3]], color);
  }
}
function box(cx, cy, cz, hx, hy, hz, color) {
  orientedBox(cx, cy, cz, [1, 0, 0], [0, 1, 0], [0, 0, 1], hx, hy, hz, color);
}
/* Tapered box (torso/shorts): bottom and top half extents differ. */
function frustum(cx, cy, cz, ax, ay, az, hb, ht, hy, color) {
  var corners = [];
  for (var i = 0; i < 8; i++) {
    var top = i & 2, sx = (i & 1) ? 1 : -1, sz = (i & 4) ? 1 : -1;
    var h = top ? ht : hb, sy = top ? 1 : -1;
    corners.push([
      cx + ax[0] * h[0] * sx + ay[0] * hy * sy + az[0] * h[1] * sz,
      cy + ax[1] * h[0] * sx + ay[1] * hy * sy + az[1] * h[1] * sz,
      cz + ax[2] * h[0] * sx + ay[2] * hy * sy + az[2] * h[1] * sz
    ]);
  }
  var faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  for (var f = 0; f < faces.length; f++) {
    var q = faces[f];
    opaqueCount = quad(opaque, opaqueCount,
      corners[q[0]], corners[q[1]], corners[q[2]], corners[q[3]], color);
  }
}
function normalize3(v) {
  var len = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}
function cross3(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
/* Limb segment between two points as a tapered box. */
function limb(p1, p2, width, color) {
  var axis = normalize3([p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]]);
  var len = Math.sqrt(Math.pow(p2[0] - p1[0], 2) + Math.pow(p2[1] - p1[1], 2) + Math.pow(p2[2] - p1[2], 2));
  var helper = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  var side = normalize3(cross3(axis, helper));
  var up = cross3(side, axis);
  orientedBox(
    (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2,
    axis, up, side, len / 2, width, width, color);
}
function cylinder(p1, p2, radius, color) {
  var axis = normalize3([p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]]);
  var helper = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  var side = normalize3(cross3(axis, helper));
  var up = cross3(side, axis);
  var seg = 8;
  for (var i = 0; i < seg; i++) {
    var a1 = i / seg * Math.PI * 2, a2 = (i + 1) / seg * Math.PI * 2;
    function pt(p, a) {
      return [
        p[0] + (side[0] * Math.cos(a) + up[0] * Math.sin(a)) * radius,
        p[1] + (side[1] * Math.cos(a) + up[1] * Math.sin(a)) * radius,
        p[2] + (side[2] * Math.cos(a) + up[2] * Math.sin(a)) * radius
      ];
    }
    opaqueCount = quad(opaque, opaqueCount, pt(p1, a1), pt(p2, a1), pt(p2, a2), pt(p1, a2), color);
  }
}
function sphere(cx, cy, cz, rx, ry, rz, color, darkPattern, spin) {
  var latSeg = 8, lonSeg = 12;
  for (var i = 0; i < latSeg; i++) {
    var phi1 = i / latSeg * Math.PI, phi2 = (i + 1) / latSeg * Math.PI;
    for (var j = 0; j < lonSeg; j++) {
      var th1 = j / lonSeg * Math.PI * 2, th2 = (j + 1) / lonSeg * Math.PI * 2;
      function pt(phi, th) {
        return [
          cx + rx * Math.sin(phi) * Math.cos(th),
          cy + ry * Math.cos(phi),
          cz + rz * Math.sin(phi) * Math.sin(th)
        ];
      }
      var c = color;
      if (darkPattern && ((i + j + (spin || 0)) % 3 === 0)) c = darkPattern;
      opaqueCount = quad(opaque, opaqueCount,
        pt(phi1, th1), pt(phi2, th1), pt(phi2, th2), pt(phi1, th2), c);
    }
  }
}

/* ---------- colours ---------- */
function col(r, g, b, a) { return [r / 255, g / 255, b / 255, a === undefined ? 1 : a]; }
var C = {
  stripeA: col(38, 139, 62), stripeB: col(30, 118, 52),
  surround: col(16, 74, 38), line: col(245, 255, 245),
  post: col(250, 250, 250), net: col(230, 240, 230, 0.16),
  shadow: col(0, 0, 0, 0.28),
  homeKit: col(195, 255, 85), homeShorts: col(10, 35, 60), homeSocks: col(195, 255, 85),
  awayKit: col(255, 85, 65), awayShorts: col(250, 250, 250), awaySocks: col(255, 85, 65),
  boots: col(25, 25, 30), ball: col(250, 250, 250), ballDark: col(30, 35, 45)
};
var SKIN = [col(255, 214, 178), col(224, 172, 128), col(180, 124, 84), col(128, 82, 54), col(92, 58, 38)];
var HAIR = [col(35, 28, 22), col(70, 48, 28), col(15, 15, 18), col(120, 88, 50)];

/* ---------- pitch & goals ---------- */
function drawPitch() {
  flatQuad(-70, -48, 70, 48, -0.02, C.surround);
  var stripes = 14, w = 105 / stripes;
  for (var i = 0; i < stripes; i++) {
    flatQuad(-52.5 + i * w, -34, -52.5 + (i + 1) * w, 34, 0, i % 2 ? C.stripeB : C.stripeA);
  }
  var y = 0.03, lw = 0.28;
  /* boundary + halfway */
  lineQuad(-52.5, -34, 52.5, -34, lw, y, C.line);
  lineQuad(-52.5, 34, 52.5, 34, lw, y, C.line);
  lineQuad(-52.5, -34, -52.5, 34, lw, y, C.line);
  lineQuad(52.5, -34, 52.5, 34, lw, y, C.line);
  lineQuad(0, -34, 0, 34, lw, y, C.line);
  disc(0, y, 0, 0.45, 0.45, C.line, false);
  /* centre circle */
  var seg = 40;
  for (var s = 0; s < seg; s++) {
    var a1 = s / seg * Math.PI * 2, a2 = (s + 1) / seg * Math.PI * 2;
    lineQuad(Math.cos(a1) * 9.15, Math.sin(a1) * 9.15,
             Math.cos(a2) * 9.15, Math.sin(a2) * 9.15, lw, y, C.line);
  }
  /* boxes both ends */
  [-1, 1].forEach(function (dir) {
    var gx = dir * 52.5;
    var penX = gx - dir * 16.5, sixX = gx - dir * 5.5;
    lineQuad(penX, -20.16, penX, 20.16, lw, y, C.line);
    lineQuad(gx, -20.16, penX, -20.16, lw, y, C.line);
    lineQuad(gx, 20.16, penX, 20.16, lw, y, C.line);
    lineQuad(sixX, -9.16, sixX, 9.16, lw, y, C.line);
    lineQuad(gx, -9.16, sixX, -9.16, lw, y, C.line);
    lineQuad(gx, 9.16, sixX, 9.16, lw, y, C.line);
    disc(gx - dir * 11, y, 0, 0.4, 0.4, C.line, false);
  });
  drawGoal(-52.5, -1);
  drawGoal(52.5, 1);
}
function drawGoal(gx, dir) {
  var halfW = 3.66, height = 2.44, depth = 1.6;
  var backX = gx + dir * depth;
  cylinder([gx, 0, -halfW], [gx, height, -halfW], 0.09, C.post);
  cylinder([gx, 0, halfW], [gx, height, halfW], 0.09, C.post);
  cylinder([gx, height, -halfW], [gx, height, halfW], 0.09, C.post);
  cylinder([gx, height, -halfW], [backX, height * 0.72, -halfW], 0.05, C.post);
  cylinder([gx, height, halfW], [backX, height * 0.72, halfW], 0.05, C.post);
  /* net hint: translucent back, roof and sides */
  transparentCount = quad(transparent, transparentCount,
    [backX, 0, -halfW], [backX, height * 0.72, -halfW],
    [backX, height * 0.72, halfW], [backX, 0, halfW], C.net);
  transparentCount = quad(transparent, transparentCount,
    [gx, height, -halfW], [backX, height * 0.72, -halfW],
    [backX, height * 0.72, halfW], [gx, height, halfW], C.net);
  transparentCount = quad(transparent, transparentCount,
    [gx, 0, -halfW], [gx, height, -halfW],
    [backX, height * 0.72, -halfW], [backX, 0, -halfW], C.net);
  transparentCount = quad(transparent, transparentCount,
    [gx, 0, halfW], [backX, 0, halfW],
    [backX, height * 0.72, halfW], [gx, height, halfW], C.net);
}

/* ---------- players ---------- */
var runPhase = [];
for (var rp = 0; rp < 22; rp++) runPhase.push(rp * 0.7);

function drawPlayer(team, index, t, dt) {
  var pos = playerPositionAt(team, index, t);
  var ahead = playerPositionAt(team, index, clamp(t + 0.01, 0, 1));
  var behind = playerPositionAt(team, index, clamp(t - 0.01, 0, 1));
  var vx = ahead[0] - behind[0], vz = ahead[1] - behind[1];
  var speed = Math.sqrt(vx * vx + vz * vz) / 0.02; /* pitch units per full morph */
  var moving = speed > 2;
  var facing = moving ? Math.atan2(vz * direction, vx * direction) : (team === "home" ? 0 : Math.PI);
  var phaseIndex = team === "home" ? index : index + 11;
  if (playing && dt > 0) runPhase[phaseIndex] += dt * (2 + speed * 0.55);
  var phase = runPhase[phaseIndex];
  var runAmt = clamp(speed / 26, 0, 1);
  var bob = moving ? Math.abs(Math.sin(phase)) * 0.09 * runAmt : Math.sin(phase * 0.4) * 0.012;
  var swing = Math.sin(phase) * 0.62 * runAmt;

  var cosF = Math.cos(facing), sinF = Math.sin(facing);
  var S = 1.65; /* exaggerated scale: readable at broadcast distance */
  function local(lx, ly, lz) {
    return [pos[0] + (lx * cosF - lz * sinF) * S, ly * S, pos[1] + (lx * sinF + lz * cosF) * S];
  }
  var kit = team === "home" ? C.homeKit : C.awayKit;
  var shorts = team === "home" ? C.homeShorts : C.awayShorts;
  var socks = team === "home" ? C.homeSocks : C.awaySocks;
  var skin = SKIN[(index + (team === "away" ? 2 : 0)) % SKIN.length];
  var hair = HAIR[(index * 2 + (team === "away" ? 1 : 0)) % HAIR.length];
  var fwd = [cosF, 0, sinF], up = [0, 1, 0], side = [-sinF, 0, cosF];

  disc(pos[0], 0.025, pos[1], 1.0, 1.0, C.shadow, true);

  /* legs: hip -> knee -> foot, opposite swing */
  [-1, 1].forEach(function (s) {
    var legSwing = s < 0 ? swing : -swing;
    var hip = local(0, 0.94 + bob, s * 0.17);
    var knee = local(Math.sin(legSwing) * 0.44, 0.94 + bob - Math.cos(legSwing) * 0.44, s * 0.18);
    var shinAngle = legSwing - Math.max(0, Math.sin(phase + (s < 0 ? 0.6 : Math.PI + 0.6))) * 0.7 * runAmt;
    var foot = local(
      Math.sin(legSwing) * 0.44 + Math.sin(shinAngle) * 0.44,
      Math.max(0.07, 0.94 + bob - Math.cos(legSwing) * 0.44 - Math.cos(shinAngle) * 0.44),
      s * 0.19);
    limb(hip, knee, 0.17, skin);
    limb(knee, foot, 0.13, socks);
    var boot = [foot[0] + fwd[0] * 0.15, 0.09, foot[2] + fwd[2] * 0.15];
    orientedBox(boot[0], boot[1], boot[2], fwd, up, side, 0.27, 0.09, 0.14, C.boots);
  });

  /* shorts + torso */
  frustum(pos[0], (0.98 + bob) * S, pos[1], fwd, up, side, [0.32, 0.48], [0.29, 0.44], 0.24, shorts);
  frustum(pos[0], (1.28 + bob) * S, pos[1], fwd, up, side, [0.31, 0.44], [0.26, 0.54], 0.44, kit);

  /* arms: shoulder -> elbow -> hand, swing opposite to same-side leg */
  [-1, 1].forEach(function (s) {
    var armSwing = (s < 0 ? -swing : swing) * 0.8;
    var shoulder = local(0, 1.48 + bob, s * 0.36);
    var elbow = local(Math.sin(armSwing) * 0.30, 1.48 + bob - Math.cos(armSwing) * 0.30, s * 0.42);
    var hand = local(
      Math.sin(armSwing) * 0.30 + Math.sin(armSwing - 0.5) * 0.28,
      1.48 + bob - Math.cos(armSwing) * 0.30 - Math.cos(armSwing - 0.5) * 0.28,
      s * 0.44);
    limb(shoulder, elbow, 0.14, kit);
    limb(elbow, hand, 0.11, skin);
  });

  /* head + hair cap */
  var head = local(0.02, 1.72 + bob, 0);
  sphere(head[0], head[1], head[2], 0.34, 0.37, 0.34, skin, null);
  var hairC = local(-0.03, 1.84 + bob, 0);
  sphere(hairC[0], hairC[1], hairC[2], 0.36, 0.23, 0.36, hair, null);
}

function drawBall(t) {
  var b = ballPositionAt(t);
  disc(b.x, 0.03, b.z, 0.52, 0.52, C.shadow, true);
  sphere(b.x, Math.max(b.y, 0.34), b.z, 0.34, 0.34, 0.34, C.ball, C.ballDark, Math.floor(t * 24));
}

/* ---------- matrices ---------- */
function perspective(fovy, aspect, near, far) {
  var f = 1 / Math.tan(fovy / 2);
  var nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0
  ]);
}
function lookAt(eye, target, up) {
  var z = normalize3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  var x = normalize3(cross3(up, z));
  var y = cross3(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
    -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
    -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]), 1
  ]);
}
function multiply(a, b) {
  var out = new Float32Array(16);
  for (var c = 0; c < 4; c++) {
    for (var r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

/* ---------- state & controls ---------- */
var camera = { azimuth: 0, elevation: 0.52, distance: 86 };
var playing = false;
var direction = 1;
var animT = 0;
var DURATION = 6; /* seconds at 1x */
var lastTime = 0;

function setCameraPreset(name) {
  var p = CAM_PRESETS[name] || CAM_PRESETS.broadcast;
  camera.azimuth = p.azimuth;
  camera.elevation = p.elevation;
  camera.distance = p.distance;
  clampCamera(camera);
  camBtns.forEach(function (b) {
    b.classList.toggle("active", b.getAttribute("data-cam") === name);
  });
}
camBtns.forEach(function (b) {
  b.addEventListener("click", function () { setCameraPreset(b.getAttribute("data-cam")); });
});
btnResetCam.addEventListener("click", function () { setCameraPreset("broadcast"); });
btnPlay.addEventListener("click", function () {
  playing = !playing;
  if (playing && animT >= 1) { animT = 0; direction = 1; }
  btnPlay.textContent = playing ? "Pause" : "Play";
});
scrub.addEventListener("input", function () {
  animT = Number(scrub.value) / 1000;
  direction = 1;
});

/* orbit: drag + pinch + wheel */
var pointers = {};
var lastPinch = 0;
canvas.addEventListener("pointerdown", function (e) {
  pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
  if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", function (e) {
  var prev = pointers[e.pointerId];
  if (!prev) return;
  var dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
  var ids = Object.keys(pointers);
  if (ids.length === 2) {
    var p1 = pointers[ids[0]], p2 = pointers[ids[1]];
    var dist = Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
    if (lastPinch > 0 && dist > 0) camera.distance *= lastPinch / dist;
    lastPinch = dist;
  } else if (ids.length === 1) {
    camera.azimuth -= dx * 0.005;
    camera.elevation += dy * 0.005;
  }
  clampCamera(camera);
});
function endPointer(e) {
  delete pointers[e.pointerId];
  if (Object.keys(pointers).length < 2) lastPinch = 0;
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
canvas.addEventListener("wheel", function (e) {
  e.preventDefault();
  camera.distance *= e.deltaY > 0 ? 1.09 : 0.92;
  clampCamera(camera);
}, { passive: false });

/* ---------- render loop ---------- */
function resize() {
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
  var h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  gl.viewport(0, 0, canvas.width, canvas.height);
}
function drawBuffer(arr, count) {
  if (!count) return;
  gl.bufferData(gl.ARRAY_BUFFER, arr.subarray(0, count * STRIDE), gl.DYNAMIC_DRAW);
  gl.drawArrays(gl.TRIANGLES, 0, count);
}
function frame(now) {
  requestAnimationFrame(frame);
  var dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0;
  lastTime = now;
  if (playing) {
    var speed = Number(speedSel.value) || 1;
    animT += direction * dt * speed / DURATION;
    if (animT >= 1) {
      animT = 1;
      if (loopChk.checked) direction = -1;
      else { playing = false; btnPlay.textContent = "Play"; }
    } else if (animT <= 0) {
      animT = 0;
      if (loopChk.checked) direction = 1;
      else { playing = false; btnPlay.textContent = "Play"; }
    }
    scrub.value = String(Math.round(animT * 1000));
  }
  resize();
  opaqueCount = 0;
  transparentCount = 0;
  drawPitch();
  var i;
  for (i = 0; i < 11; i++) drawPlayer("away", i, animT, dt);
  for (i = 0; i < 11; i++) drawPlayer("home", i, animT, dt);
  drawBall(animT);

  var aspect = canvas.width / Math.max(1, canvas.height);
  var proj = perspective(0.9, aspect, 0.5, 400);
  var ce = Math.cos(camera.elevation);
  var eye = [
    Math.sin(camera.azimuth) * ce * camera.distance,
    Math.sin(camera.elevation) * camera.distance,
    Math.cos(camera.azimuth) * ce * camera.distance
  ];
  var view = lookAt(eye, [0, 0.8, 0], [0, 1, 0]);
  gl.uniformMatrix4fv(uMVP, false, multiply(proj, view));
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.depthMask(true);
  drawBuffer(opaque, opaqueCount);
  gl.depthMask(false);
  drawBuffer(transparent, transparentCount);
  gl.depthMask(true);
}
setCameraPreset("broadcast");
requestAnimationFrame(frame);

})();
