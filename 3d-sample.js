"use strict";
/* Footballtea True 3D Sample — raw WebGL, no dependencies, works offline.
   Low-poly procedural players (not realistic PES-style models) with kit
   details, back numbers, a small stadium, ad boards and floodlights.
   All textures are generated on canvas at runtime; no external assets. */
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

var CAM_LIMITS = { azimuth: 2.6, elevationMin: 0.10, elevationMax: 1.45, distanceMin: 38, distanceMax: 140 };
function clampCamera(cam) {
  cam.azimuth = clamp(cam.azimuth, -CAM_LIMITS.azimuth, CAM_LIMITS.azimuth);
  cam.elevation = clamp(cam.elevation, CAM_LIMITS.elevationMin, CAM_LIMITS.elevationMax);
  cam.distance = clamp(cam.distance, CAM_LIMITS.distanceMin, CAM_LIMITS.distanceMax);
  return cam;
}
var CAM_PRESETS = {
  broadcast: { azimuth: 0, elevation: 0.46, distance: 78 },
  top: { azimuth: 0, elevation: 1.35, distance: 108 },
  behind: { azimuth: -1.57, elevation: 0.30, distance: 68 }
};

window.__FT3D__ = {
  version: 2,
  vertexBudget: { opaque: 110000, transparent: 20000, drawCalls: 2 },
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
var qualitySel = document.getElementById("quality");

/* Graphics quality: remembered; Low by default on small screens or when
   the device asks for reduced motion, High otherwise. */
var QUALITY_KEY = "footballtea-3d-quality";
function defaultQuality() {
  try {
    var saved = window.localStorage.getItem(QUALITY_KEY);
    if (saved === "high" || saved === "low") return saved;
  } catch (e) {}
  var reduced = false;
  try {
    reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch (e) {}
  return (reduced || (window.innerWidth && window.innerWidth < 700)) ? "low" : "high";
}
var quality = defaultQuality();
function setQuality(q, save) {
  quality = q === "low" ? "low" : "high";
  if (qualitySel) qualitySel.value = quality;
  if (save !== false) {
    try { window.localStorage.setItem(QUALITY_KEY, quality); } catch (e) {}
  }
  return quality;
}
setQuality(quality, false);
if (qualitySel) {
  qualitySel.addEventListener("change", function () { setQuality(qualitySel.value, true); });
}
window.__FT3D__.getQuality = function () { return quality; };
window.__FT3D__.setQuality = function (q) { return setQuality(q, true); };
window.__FT3D__.qualityKey = QUALITY_KEY;
window.__FT3D__.lastFrameStats = null;

var gl = null;
try {
  gl = canvas.getContext("webgl", { antialias: true, alpha: true }) ||
       canvas.getContext("experimental-webgl", { antialias: true, alpha: true });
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
  "attribute vec2 aUV;",
  "attribute float aTex;",
  "uniform mat4 uMVP;",
  "varying vec4 vColor;",
  "varying vec3 vNormal;",
  "varying vec3 vWorld;",
  "varying vec2 vUV;",
  "varying float vTex;",
  "void main() {",
  "  vColor = aColor;",
  "  vNormal = aNormal;",
  "  vWorld = aPos;",
  "  vUV = aUV;",
  "  vTex = aTex;",
  "  gl_Position = uMVP * vec4(aPos, 1.0);",
  "}"
].join("\n");
var FRAG = [
  "precision mediump float;",
  "varying vec4 vColor;",
  "varying vec3 vNormal;",
  "varying vec3 vWorld;",
  "varying vec2 vUV;",
  "varying float vTex;",
  "uniform sampler2D uAtlas;",
  "uniform sampler2D uCrowd;",
  "uniform vec3 uCamPos;",
  "void main() {",
  "  vec4 base = vColor;",
  "  if (vTex > 1.5) { base = texture2D(uCrowd, vUV) * vColor; }",
  "  else if (vTex > 0.5) { base = texture2D(uAtlas, vUV) * vColor; }",
  "  vec3 n = normalize(vNormal);",
  "  vec3 lightDir = normalize(vec3(0.45, 0.82, 0.38));",
  "  float diffuse = max(dot(n, lightDir), 0.0);",
  "  vec3 viewDir = normalize(uCamPos - vWorld);",
  "  float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0) * 0.18;",
  "  vec3 warm = vec3(1.06, 0.99, 0.88);",
  "  vec3 rgb = base.rgb * (0.58 + 0.58 * diffuse) * warm + rim * vec3(0.75, 0.9, 1.0);",
  "  float dist = length(uCamPos - vWorld);",
  "  float fog = smoothstep(105.0, 230.0, dist) * 0.55;",
  "  rgb = mix(rgb, vec3(0.78, 0.88, 0.96), fog);",
  "  gl_FragColor = vec4(rgb, base.a);",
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
var aUV = gl.getAttribLocation(program, "aUV");
var aTex = gl.getAttribLocation(program, "aTex");
var uMVP = gl.getUniformLocation(program, "uMVP");
var uCamPos = gl.getUniformLocation(program, "uCamPos");
var uAtlas = gl.getUniformLocation(program, "uAtlas");
var uCrowd = gl.getUniformLocation(program, "uCrowd");
var buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.enableVertexAttribArray(aPos);
gl.enableVertexAttribArray(aNormal);
gl.enableVertexAttribArray(aColor);
gl.enableVertexAttribArray(aUV);
gl.enableVertexAttribArray(aTex);
gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 52, 0);
gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 52, 12);
gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 52, 24);
gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 52, 40);
gl.vertexAttribPointer(aTex, 1, gl.FLOAT, false, 52, 48);
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
gl.clearColor(0, 0, 0, 0); /* CSS sky gradient shows through */

/* ---------- geometry buffers (reused every frame) ---------- */
var STRIDE = 13; /* x y z nx ny nz r g b a u v tex */
var opaque = new Float32Array(1800000);
var transparent = new Float32Array(300000);
var texturesReady = false;
var opaqueCount = 0, transparentCount = 0; /* vertex counts */

function pushVertex(arr, count, x, y, z, nx, ny, nz, c, u, v, tex) {
  if ((count + 1) * STRIDE > arr.length) return count; /* never corrupt */
  var o = count * STRIDE;
  arr[o] = x; arr[o + 1] = y; arr[o + 2] = z;
  arr[o + 3] = nx; arr[o + 4] = ny; arr[o + 5] = nz;
  arr[o + 6] = c[0]; arr[o + 7] = c[1]; arr[o + 8] = c[2]; arr[o + 9] = c[3];
  arr[o + 10] = u || 0; arr[o + 11] = v || 0;
  arr[o + 12] = texturesReady ? (tex || 0) : 0;
  return count + 1;
}
function tri(arr, count, a, b, c, ca, cb, cc) {
  var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= len; ny /= len; nz /= len;
  count = pushVertex(arr, count, a[0], a[1], a[2], nx, ny, nz, ca);
  count = pushVertex(arr, count, b[0], b[1], b[2], nx, ny, nz, cb || ca);
  count = pushVertex(arr, count, c[0], c[1], c[2], nx, ny, nz, cc || ca);
  return count;
}
/* Textured quad: corners a,b,c,d with matching uv rect [u0,v0,u1,v1].
   tex 1 = atlas (boards/numbers/glow), tex 2 = repeating crowd tile. */
function quadUV(arr, count, a, b, c, d, uv, tex, tint) {
  var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  var vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= len; ny /= len; nz /= len;
  var colr = tint || [1, 1, 1, 1];
  count = pushVertex(arr, count, a[0], a[1], a[2], nx, ny, nz, colr, uv[0], uv[1], tex);
  count = pushVertex(arr, count, b[0], b[1], b[2], nx, ny, nz, colr, uv[2], uv[1], tex);
  count = pushVertex(arr, count, c[0], c[1], c[2], nx, ny, nz, colr, uv[2], uv[3], tex);
  count = pushVertex(arr, count, a[0], a[1], a[2], nx, ny, nz, colr, uv[0], uv[1], tex);
  count = pushVertex(arr, count, c[0], c[1], c[2], nx, ny, nz, colr, uv[2], uv[3], tex);
  count = pushVertex(arr, count, d[0], d[1], d[2], nx, ny, nz, colr, uv[0], uv[3], tex);
  return count;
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
/* ---------- generated textures (ad boards, numbers, crowd, glow) ---------- */
var HOME_NUMBERS = [1, 3, 5, 6, 2, 4, 8, 10, 11, 9, 7];
var AWAY_NUMBERS = [1, 2, 5, 6, 3, 4, 8, 10, 7, 9, 11];
function atlasUV(x, y, w, h) {
  return [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024];
}
var UV_AD = [atlasUV(0, 0, 1024, 128), atlasUV(0, 128, 1024, 128), atlasUV(0, 256, 1024, 128)];
var UV_GLOW = atlasUV(768, 384, 256, 256);
function numberUV(team, index) {
  return atlasUV(index * 64, team === "home" ? 384 : 448, 64, 64);
}
window.__FT3D__.homeNumbers = HOME_NUMBERS;
window.__FT3D__.awayNumbers = AWAY_NUMBERS;
window.__FT3D__.numberUV = numberUV;
window.__FT3D__.atlasUV = atlasUV;

function makeAtlasCanvas() {
  var c = document.createElement("canvas");
  c.width = 1024; c.height = 1024;
  var x = c.getContext && c.getContext("2d");
  if (!x) return null;
  function board(y, bg, fg, text, sub) {
    x.fillStyle = bg; x.fillRect(0, y, 1024, 128);
    x.fillStyle = fg;
    x.font = "900 64px system-ui, Arial, sans-serif";
    x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText(text, 512, y + (sub ? 46 : 64));
    if (sub) {
      x.font = "700 30px system-ui, Arial, sans-serif";
      x.fillText(sub, 512, y + 96);
    }
    x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(4, y + 4, 1016, 120);
  }
  board(0, "#07182b", "#b6f09c", "FOOTBALLTEA", "TACTICS, SERVED HOT");
  board(128, "#b6f09c", "#07182b", "TACTICS SERVED HOT", "FOOTBALL / SOCCER, EXPLAINED");
  board(256, "#ff6a55", "#ffffff", "FOOTBALLTEA MANAGER", "BUILD YOUR CLUB. BEAT YOUR FRIENDS.");
  /* jersey number panels: home row then away row, 64px cells */
  [["home", HOME_NUMBERS, "#12365a", "#b6f09c"], ["away", AWAY_NUMBERS, "#7a1f14", "#ff6a55"]]
    .forEach(function (row, r) {
      row[1].forEach(function (num, i) {
        var px = i * 64, py = 384 + r * 64;
        x.fillStyle = "#ffffff"; x.fillRect(px, py, 64, 64);
        x.strokeStyle = row[3]; x.lineWidth = 7; x.strokeRect(px + 3, py + 3, 58, 58);
        x.fillStyle = row[2];
        x.font = "900 36px system-ui, Arial, sans-serif";
        x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(String(num), px + 32, py + 34);
      });
    });
  /* floodlight glow sprite */
  var g = x.createRadialGradient(896, 512, 4, 896, 512, 126);
  g.addColorStop(0, "rgba(255,250,215,0.95)");
  g.addColorStop(0.35, "rgba(255,240,180,0.45)");
  g.addColorStop(1, "rgba(255,240,180,0)");
  x.fillStyle = g; x.fillRect(768, 384, 256, 256);
  return c;
}
function makeCrowdCanvas() {
  var c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  var x = c.getContext && c.getContext("2d");
  if (!x) return null;
  x.fillStyle = "#16283f"; x.fillRect(0, 0, 256, 256);
  var palette = ["#b6f09c", "#ffffff", "#ffd166", "#ff8a75", "#7ec8ff", "#e8e8e8", "#2e5f8a", "#f2c49b"];
  var seed = 1234567;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  for (var row = 0; row < 16; row++) {
    x.fillStyle = row % 2 ? "#1b3350" : "#14263c";
    x.fillRect(0, row * 16, 256, 16);
    for (var i = 0; i < 32; i++) {
      var px = i * 8 + rnd() * 3, py = row * 16 + 3 + rnd() * 4;
      x.fillStyle = palette[Math.floor(rnd() * palette.length)];
      x.fillRect(px, py + 4, 5, 7);           /* body */
      x.fillStyle = ["#f2c49b", "#c98d5f", "#8a5a3b", "#5f3d26"][Math.floor(rnd() * 4)];
      x.beginPath(); x.arc(px + 2.5, py + 2.5, 2.4, 0, Math.PI * 2); x.fill(); /* head */
    }
  }
  return c;
}
(function initTextures() {
  try {
    var atlas = makeAtlasCanvas(), crowd = makeCrowdCanvas();
    if (!atlas || !crowd || !gl.createTexture) return;
    function upload(canvasEl, unit, repeat) {
      var tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvasEl);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    }
    upload(atlas, 0, false);
    upload(crowd, 1, true);
    if (uAtlas) gl.uniform1i(uAtlas, 0);
    if (uCrowd) gl.uniform1i(uCrowd, 1);
    texturesReady = true;
  } catch (e) { texturesReady = false; }
  window.__FT3D__.texturesReady = texturesReady;
})();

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
/* Soft shadow: concentric rings fading to transparent (High quality). */
function softDisc(cx, cy, cz, rx, rz, baseAlpha) {
  if (quality === "low") {
    disc(cx, cy, cz, rx, rz, [0, 0, 0, baseAlpha * 0.8], true);
    return;
  }
  var rings = [[0, baseAlpha], [0.55, baseAlpha * 0.55], [1, 0]];
  var seg = 20;
  for (var r = 0; r < rings.length - 1; r++) {
    var r1 = rings[r][0], r2 = rings[r + 1][0];
    var c1 = [0, 0, 0, rings[r][1]], c2 = [0, 0, 0, rings[r + 1][1]];
    for (var i = 0; i < seg; i++) {
      var a1 = i / seg * Math.PI * 2, a2 = (i + 1) / seg * Math.PI * 2;
      var p1 = [cx + Math.cos(a1) * rx * r1, cy, cz + Math.sin(a1) * rz * r1];
      var p2 = [cx + Math.cos(a1) * rx * r2, cy, cz + Math.sin(a1) * rz * r2];
      var p3 = [cx + Math.cos(a2) * rx * r2, cy, cz + Math.sin(a2) * rz * r2];
      var p4 = [cx + Math.cos(a2) * rx * r1, cy, cz + Math.sin(a2) * rz * r1];
      transparentCount = tri(transparent, transparentCount, p1, p2, p3, c1, c2, c2);
      transparentCount = tri(transparent, transparentCount, p1, p3, p4, c1, c2, c1);
    }
  }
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
/* Tapered limb segment: width1 at p1, width2 at p2. */
function taperedLimb(p1, p2, width1, width2, color) {
  var axis = normalize3([p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]]);
  var len = Math.sqrt(Math.pow(p2[0] - p1[0], 2) + Math.pow(p2[1] - p1[1], 2) + Math.pow(p2[2] - p1[2], 2));
  var helper = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  var side = normalize3(cross3(axis, helper));
  var up = cross3(side, axis);
  frustum((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2,
    side, axis, up, [width1, width1], [width2, width2], len / 2, color);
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
function sphere(cx, cy, cz, rx, ry, rz, color, darkPattern, spin, detail) {
  var latSeg = detail === "low" ? 5 : (quality === "low" ? 6 : 8);
  var lonSeg = detail === "low" ? 8 : (quality === "low" ? 10 : 12);
  if (darkPattern && quality === "high") { latSeg = 10; lonSeg = 16; } /* ball */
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
      if (darkPattern) {
        /* pentagon-style patches: dark cells in two bands + polar caps */
        var jj = (j + (spin || 0)) % lonSeg;
        var band = (i === 2 || i === latSeg - 3) && jj % 4 === 0;
        var mid = i === Math.floor(latSeg / 2) && jj % 5 === 2;
        if (band || mid || i === 0 || i === latSeg - 1) c = darkPattern;
      }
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
  post: col(250, 250, 250), net: col(235, 245, 235, 0.07),
  shadow: col(0, 0, 0, 0.28),
  homeKit: col(195, 255, 85), homeShorts: col(10, 35, 60), homeSocks: col(195, 255, 85),
  awayKit: col(255, 85, 65), awayShorts: col(250, 250, 250), awaySocks: col(255, 85, 65),
  boots: col(25, 25, 30), ball: col(252, 252, 252), ballDark: col(24, 28, 38),
  homeAccent: col(10, 35, 60), awayAccent: col(255, 255, 255),
  fascia: col(9, 32, 56), fasciaStripe: col(182, 240, 156),
  roof: col(13, 42, 72), pylon: col(70, 82, 96), lamp: col(255, 250, 220),
  boardBack: col(10, 35, 60), worn: col(196, 178, 120, 0.13),
  standBase: col(24, 44, 66)
};
var SKIN = [col(255, 214, 178), col(224, 172, 128), col(180, 124, 84), col(128, 82, 54), col(92, 58, 38)];
var HAIR = [col(35, 28, 22), col(70, 48, 28), col(15, 15, 18), col(120, 88, 50)];


/* ---------- stadium: stands, ad boards, floodlights ---------- */
var camRight = [1, 0, 0], camUp = [0, 1, 0];
function standPoint(side, u, dist, h) {
  if (side === "north") return [u, h, -dist];
  if (side === "south") return [-u, h, dist];
  if (side === "west") return [-dist, h, -u];
  return [dist, h, u]; /* east */
}
function drawStand(side, halfLen, innerDist) {
  var tiers = 3, tierDepth = 5.6, tierRise = 4.0, baseH = 2.4;
  var crowdRepeat = (halfLen * 2) / (quality === "low" ? 15 : 7.5);
  /* front fascia + lime stripe */
  opaqueCount = quad(opaque, opaqueCount,
    standPoint(side, -halfLen, innerDist, 0), standPoint(side, halfLen, innerDist, 0),
    standPoint(side, halfLen, innerDist, baseH), standPoint(side, -halfLen, innerDist, baseH),
    C.fascia);
  opaqueCount = quad(opaque, opaqueCount,
    standPoint(side, -halfLen, innerDist - 0.05, baseH), standPoint(side, halfLen, innerDist - 0.05, baseH),
    standPoint(side, halfLen, innerDist - 0.05, baseH + 0.45), standPoint(side, -halfLen, innerDist - 0.05, baseH + 0.45),
    C.fasciaStripe);
  for (var tier = 0; tier < tiers; tier++) {
    var d1 = innerDist + tier * tierDepth, d2 = d1 + tierDepth;
    var h1 = baseH + tier * tierRise, h2 = h1 + tierRise;
    opaqueCount = quadUV(opaque, opaqueCount,
      standPoint(side, -halfLen, d1, h1), standPoint(side, halfLen, d1, h1),
      standPoint(side, halfLen, d2, h2), standPoint(side, -halfLen, d2, h2),
      [0, 0, crowdRepeat, 1], 2, [1, 1, 1, 1]);
    /* walkway strip between tiers */
    opaqueCount = quad(opaque, opaqueCount,
      standPoint(side, -halfLen, d2, h2), standPoint(side, halfLen, d2, h2),
      standPoint(side, halfLen, d2 + 0.8, h2), standPoint(side, -halfLen, d2 + 0.8, h2),
      C.standBase);
  }
  /* roof slab + supports */
  var roofDist = innerDist + tiers * tierDepth + 2.5;
  var roofH = baseH + tiers * tierRise + 4.6;
  var c1 = standPoint(side, 0, roofDist, roofH);
  if (side === "north" || side === "south") box(c1[0], c1[1], c1[2], halfLen + 3, 0.28, 7.5, C.roof);
  else box(c1[0], c1[1], c1[2], 7.5, 0.28, halfLen + 3, C.roof);
  for (var i = -2; i <= 2; i++) {
    var u = i * halfLen / 2.4;
    var top = standPoint(side, u, roofDist + 5.5, roofH - 0.2);
    var bot = standPoint(side, u, roofDist + 5.5, 0);
    cylinder(bot, top, 0.32, C.pylon);
  }
}
function drawAdBoards() {
  var segW = 13, h = 1.15, idx = 0;
  var x, z;
  for (x = -52; x < 52; x += segW, idx++) {
    /* north boards face the pitch and the broadcast camera */
    opaqueCount = quadUV(opaque, opaqueCount,
      [x, 0, -39.5], [x + segW, 0, -39.5], [x + segW, h, -39.5], [x, h, -39.5],
      UV_AD[idx % 3], 1, [1, 1, 1, 1]);
    box(x + segW / 2, h / 2, -39.85, segW / 2, h / 2, 0.18, C.boardBack);
    /* south boards face the pitch; broadcast sees the navy back */
    opaqueCount = quadUV(opaque, opaqueCount,
      [x + segW, 0, 39.5], [x, 0, 39.5], [x, h, 39.5], [x + segW, h, 39.5],
      UV_AD[(idx + 1) % 3], 1, [1, 1, 1, 1]);
    box(x + segW / 2, h / 2, 39.85, segW / 2, h / 2, 0.18, C.boardBack);
  }
  idx = 0;
  for (z = -32.5; z < 32.5; z += segW, idx++) {
    opaqueCount = quadUV(opaque, opaqueCount,
      [58.5, 0, z], [58.5, 0, z + segW], [58.5, h, z + segW], [58.5, h, z],
      UV_AD[idx % 3], 1, [1, 1, 1, 1]);
    box(58.85, h / 2, z + segW / 2, 0.18, h / 2, segW / 2, C.boardBack);
    opaqueCount = quadUV(opaque, opaqueCount,
      [-58.5, 0, z + segW], [-58.5, 0, z], [-58.5, h, z], [-58.5, h, z + segW],
      UV_AD[(idx + 2) % 3], 1, [1, 1, 1, 1]);
    box(-58.85, h / 2, z + segW / 2, 0.18, h / 2, segW / 2, C.boardBack);
  }
}
function drawFloodlight(x, z) {
  cylinder([x, 0, z], [x, 23, z], 0.42, C.pylon);
  box(x, 24.2, z, 3.4, 1.5, 0.5, C.fascia);
  for (var r = 0; r < 2; r++) {
    for (var i = 0; i < 4; i++) {
      box(x - 2.4 + i * 1.6, 23.6 + r * 1.2, z + (z > 0 ? -0.55 : 0.55),
        0.55, 0.42, 0.12, C.lamp);
    }
  }
  /* camera-facing glow billboard */
  var cx = x, cy = 24.2, cz = z, r = quality === "low" ? 7 : 9;
  function bp(sx, sy) {
    return [cx + camRight[0] * sx * r + camUp[0] * sy * r,
            cy + camRight[1] * sx * r + camUp[1] * sy * r,
            cz + camRight[2] * sx * r + camUp[2] * sy * r];
  }
  transparentCount = quadUV(transparent, transparentCount,
    bp(-1, -1), bp(1, -1), bp(1, 1), bp(-1, 1), UV_GLOW, 1, [1, 1, 1, 0.85]);
}
function drawStadium() {
  drawStand("north", 64, 45);
  drawStand("south", 64, 45);
  drawStand("west", 44, 64);
  drawStand("east", 44, 64);
  drawAdBoards();
  drawFloodlight(-63, -45);
  drawFloodlight(63, -45);
  drawFloodlight(-63, 45);
  drawFloodlight(63, 45);
}

/* ---------- pitch & goals ---------- */
function drawPitch() {
  flatQuad(-88, -68, 88, 68, -0.02, C.surround);
  /* checker mowing: length stripes crossed by width bands, slight noise */
  var stripes = 14, bands = quality === "low" ? 4 : 6;
  var w = 105 / stripes, d = 68 / bands;
  for (var i = 0; i < stripes; i++) {
    for (var j = 0; j < bands; j++) {
      var base = (i + j) % 2 ? C.stripeB : C.stripeA;
      var shade = 0.96 + ((i * 7 + j * 13) % 5) * 0.02;
      flatQuad(-52.5 + i * w, -34 + j * d, -52.5 + (i + 1) * w, -34 + (j + 1) * d, 0,
        [base[0] * shade, base[1] * shade, base[2] * shade, 1]);
    }
  }
  /* worn grass hints at centre and in the boxes */
  disc(0, 0.015, 0, 7, 5, C.worn, true);
  disc(-46, 0.015, 0, 6, 8, C.worn, true);
  disc(46, 0.015, 0, 6, 8, C.worn, true);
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
  cylinder([gx, 0, -halfW], [gx, height, -halfW], 0.12, C.post);
  cylinder([gx, 0, halfW], [gx, height, halfW], 0.12, C.post);
  cylinder([gx, height, -halfW], [gx, height, halfW], 0.12, C.post);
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
  /* net grid lines over the sheet */
  var step = quality === "low" ? 0.9 : 0.55;
  var netCol = col(240, 248, 240);
  var zz, yy;
  for (zz = -halfW; zz <= halfW + 0.01; zz += step) {
    cylinder([backX, 0, zz], [backX, height * 0.72, zz], 0.016, netCol);
  }
  for (yy = step; yy < height * 0.72; yy += step) {
    cylinder([backX, yy, -halfW], [backX, yy, halfW], 0.016, netCol);
  }
  [-halfW, halfW].forEach(function (sideZ) {
    for (var k = 0; k <= 3; k++) {
      var fx = gx + dir * depth * k / 3;
      var topY = height - (height - height * 0.72) * k / 3;
      cylinder([fx, 0, sideZ], [fx, topY, sideZ], 0.016, netCol);
    }
    cylinder([gx, height * 0.45, sideZ], [backX, height * 0.38, sideZ], 0.016, netCol);
  });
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
  var accent = team === "home" ? C.homeAccent : C.awayAccent;
  var shorts = team === "home" ? C.homeShorts : C.awayShorts;
  var socks = team === "home" ? C.homeSocks : C.awaySocks;
  var skin = SKIN[(index + (team === "away" ? 2 : 0)) % SKIN.length];
  var hair = HAIR[(index * 2 + (team === "away" ? 1 : 0)) % HAIR.length];
  var fwd = [cosF, 0, sinF], up = [0, 1, 0], side = [-sinF, 0, cosF];

  softDisc(pos[0], 0.025, pos[1], 1.15, 1.15, 0.34);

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
    function mixPt(a, b, tt) {
      return [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt, a[2] + (b[2] - a[2]) * tt];
    }
    /* thick tapered thigh: shorts leg, then skin; calf in socks + band */
    taperedLimb(hip, mixPt(hip, knee, 0.48), 0.24, 0.20, shorts);
    taperedLimb(mixPt(hip, knee, 0.48), knee, 0.20, 0.155, skin);
    taperedLimb(knee, mixPt(knee, foot, 0.20), 0.165, 0.155, accent);
    taperedLimb(mixPt(knee, foot, 0.20), foot, 0.155, 0.105, socks);
    var boot = [foot[0] + fwd[0] * 0.15, 0.09, foot[2] + fwd[2] * 0.15];
    orientedBox(boot[0], boot[1], boot[2], fwd, up, side, 0.27, 0.09, 0.14, C.boots);
  });

  /* shorts + broader tapered torso with kit details */
  frustum(pos[0], (0.98 + bob) * S, pos[1], fwd, up, side, [0.34, 0.52], [0.31, 0.48], 0.26, shorts);
  frustum(pos[0], (1.28 + bob) * S, pos[1], fwd, up, side, [0.33, 0.47], [0.28, 0.59], 0.46, kit);
  /* chest band + collar */
  frustum(pos[0], (1.33 + bob) * S, pos[1], fwd, up, side, [0.355, 0.545], [0.345, 0.565], 0.10, accent);
  frustum(pos[0], (1.565 + bob) * S, pos[1], fwd, up, side, [0.27, 0.42], [0.24, 0.38], 0.075, accent);
  /* side stripes on torso and shorts */
  [-1, 1].forEach(function (sd) {
    var tc = local(0, 1.28 + bob, sd * 0.335);
    orientedBox(tc[0], tc[1], tc[2], fwd, up, side, 0.30, 0.42, 0.035, accent);
    var sc = local(0, 0.98 + bob, sd * 0.325);
    orientedBox(sc[0], sc[1], sc[2], fwd, up, side, 0.31, 0.24, 0.035, accent);
  });
  /* back number panel (texture atlas; readable, never mirrored) */
  opaqueCount = quadUV(opaque, opaqueCount,
    local(-0.225, 1.02 + bob, -0.20), local(-0.225, 1.02 + bob, 0.20),
    local(-0.225, 1.50 + bob, 0.20), local(-0.225, 1.50 + bob, -0.20),
    numberUV(team, index), 1, [1, 1, 1, 1]);

  /* arms: shoulder -> elbow -> hand, swing opposite to same-side leg */
  [-1, 1].forEach(function (s) {
    var armSwing = (s < 0 ? -swing : swing) * 0.8;
    var shoulder = local(0, 1.48 + bob, s * 0.38);
    var elbow = local(Math.sin(armSwing) * 0.30, 1.48 + bob - Math.cos(armSwing) * 0.30, s * 0.42);
    var hand = local(
      Math.sin(armSwing) * 0.30 + Math.sin(armSwing - 0.5) * 0.28,
      1.48 + bob - Math.cos(armSwing) * 0.30 - Math.cos(armSwing - 0.5) * 0.28,
      s * 0.44);
    function mixPt2(a, b, tt) {
      return [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt, a[2] + (b[2] - a[2]) * tt];
    }
    sphere(shoulder[0], shoulder[1], shoulder[2], 0.25, 0.25, 0.25, kit, null, 0, "low");
    taperedLimb(shoulder, mixPt2(shoulder, elbow, 0.68), 0.20, 0.165, kit);
    taperedLimb(mixPt2(shoulder, elbow, 0.68), elbow, 0.17, 0.15, accent); /* sleeve cuff */
    taperedLimb(elbow, hand, 0.135, 0.10, skin);
  });

  /* head, varied hair, simple eyes on High graphics */
  var head = local(0.02, 1.72 + bob, 0);
  sphere(head[0], head[1], head[2], 0.34, 0.37, 0.34, skin, null);
  var hairStyle = (index + (team === "away" ? 1 : 0)) % 4;
  if (hairStyle === 0) { /* cap */
    var hairC = local(-0.03, 1.84 + bob, 0);
    sphere(hairC[0], hairC[1], hairC[2], 0.36, 0.23, 0.36, hair, null, 0, "low");
  } else if (hairStyle === 1) { /* mohawk strip */
    var moh = local(-0.01, 1.96 + bob, 0);
    orientedBox(moh[0], moh[1], moh[2], fwd, up, side, 0.30, 0.17, 0.075, hair);
    var mohBase = local(-0.03, 1.86 + bob, 0);
    sphere(mohBase[0], mohBase[1], mohBase[2], 0.35, 0.16, 0.35, hair, null, 0, "low");
  } else if (hairStyle === 2) { /* bald shine */
    var shine = local(0.06, 1.90 + bob, 0);
    sphere(shine[0], shine[1], shine[2], 0.20, 0.10, 0.20,
      [Math.min(1, skin[0] * 1.12), Math.min(1, skin[1] * 1.12), Math.min(1, skin[2] * 1.12), 1], null, 0, "low");
  } else { /* bun */
    var bunBase = local(-0.03, 1.86 + bob, 0);
    sphere(bunBase[0], bunBase[1], bunBase[2], 0.35, 0.17, 0.35, hair, null, 0, "low");
    var bun = local(-0.22, 1.90 + bob, 0);
    sphere(bun[0], bun[1], bun[2], 0.17, 0.17, 0.17, hair, null, 0, "low");
  }
  if (quality === "high") {
    [-1, 1].forEach(function (sd) {
      var eye = local(0.205, 1.74 + bob, sd * 0.078);
      orientedBox(eye[0], eye[1], eye[2], fwd, up, side, 0.03, 0.045, 0.03, C.ballDark);
    });
  }
}

function drawBall(t) {
  var b = ballPositionAt(t);
  softDisc(b.x, 0.03, b.z, 0.72, 0.72, 0.34);
  sphere(b.x, Math.max(b.y, 0.42), b.z, 0.42, 0.42, 0.42, C.ball, C.ballDark, Math.floor(t * 24));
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
var camera = { azimuth: 0, elevation: 0.46, distance: 78 };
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
  var dpr = Math.min(window.devicePixelRatio || 1, quality === "low" ? 1 : 2);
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
  var aspect = canvas.width / Math.max(1, canvas.height);
  var proj = perspective(0.9, aspect, 0.5, 500);
  var ce = Math.cos(camera.elevation);
  var eye = [
    Math.sin(camera.azimuth) * ce * camera.distance,
    Math.sin(camera.elevation) * camera.distance,
    Math.cos(camera.azimuth) * ce * camera.distance
  ];
  var view = lookAt(eye, [0, 0.8, 0], [0, 1, 0]);
  /* camera basis for floodlight glow billboards */
  camRight = normalize3(cross3([0, 1, 0], normalize3([eye[0], eye[1] - 0.8, eye[2]])));
  camUp = cross3(normalize3([eye[0], eye[1] - 0.8, eye[2]]), camRight);

  opaqueCount = 0;
  transparentCount = 0;
  drawStadium();
  drawPitch();
  var i;
  for (i = 0; i < 11; i++) drawPlayer("away", i, animT, dt);
  for (i = 0; i < 11; i++) drawPlayer("home", i, animT, dt);
  drawBall(animT);

  gl.uniformMatrix4fv(uMVP, false, multiply(proj, view));
  if (uCamPos) gl.uniform3f(uCamPos, eye[0], eye[1], eye[2]);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.depthMask(true);
  drawBuffer(opaque, opaqueCount);
  gl.depthMask(false);
  drawBuffer(transparent, transparentCount);
  gl.depthMask(true);
  window.__FT3D__.lastFrameStats = {
    opaqueVertices: opaqueCount,
    transparentVertices: transparentCount,
    drawCalls: 2,
    quality: quality,
    texturesReady: texturesReady
  };
}
setCameraPreset("broadcast");
requestAnimationFrame(frame);

})();
