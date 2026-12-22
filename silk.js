
import * as THREE from "three";

/* =====================================================================
   CONFIG — every count, speed and size for the silk engine lives here.
   ===================================================================== */
const CONFIG = {
  calendly: "https://calendly.com/alochef-support/30min",
  grid: innerWidth < 700 ? { along: 400, across: 170 } : innerWidth < 1100 ? { along: 540, across: 220 } : { along: 680, across: 275 },
  maxPixelRatio: innerWidth < 700 ? 1.5 : 2,
  camera: { fov: 35, z: 10 },
  sheet: {
    lengthOverView: 1.45,   // sheet length relative to the visible width
    widthOverView: 0.78,    // sheet breadth relative to the visible height (broad hero sheet)
    pointSize: 2.5,         // CSS px at the reference depth
  },
  motion: {
    flow: 0.11,             // how fast noise drifts along the sheet
    waveSpeed: 0.9,         // travelling wave speed
    waveAmp: 0.11,
    noiseAmp: 0.34,
    twistDrift: 0.16,
    shimmer: 0.28,          // per-point alpha flicker
    stillTime: 14.0,        // the frozen frame used for prefers-reduced-motion
  },
  pointer: { radius: 1.35, lift: 0.85, follow: 0.12, decay: 0.94, gain: 0.018 },
  ripple: { speed: 3.2, wavelength: 0.55, amp: 0.32, life: 2.6 },
  intro: { duration: 1.8 },
  mask: { strength: 0.86, feather: 0.06 },  // how much the silk fades behind text blocks
  // second state: the broad sheet narrows into a thin thread behind "How it works"
  thread: {
    breadth: 0.07,          // ribbon breadth relative to the visible height
    timeScale: 0.5,         // the whole field runs at this fraction of hero speed once threaded
    alpha: 0.55,            // the thread packs every point into a thin band, so each point dims
    size: 0.8,              // and shrinks a little
    ease: 3.2,              // how quickly the blend follows the scroll (per second)
  },
};

/* The stylesheet owns day and night page tokens. These only restyle the silk. */
const PRESETS = [
  { name: "Day", theme: "#FAF6EE", silk: { shadow: "#55514A", base: "#A29D93", highlight: "#FFFFFF", sheen: "#C9F158", sheenAmt: 0.95, alpha: 0.9, additive: false, mask: 0.92 } },
  { name: "Night", theme: "#101711", silk: { shadow: "#1D2C16", base: "#6E8C3A", highlight: "#DCEFA8", sheen: "#C9F158", sheenAmt: 0.72, alpha: 0.58, additive: true, mask: 0.985 } },
];

const params = new URLSearchParams(location.search);
if (params.has("embed")) document.documentElement.classList.add("embed");
const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = reduceMQ.matches;

/* Auto day/night is set in the head before paint. No storage, no preset link. */
let presetIndex = document.documentElement.dataset.theme === "dark" ? 1 : 0;

const card = document.getElementById("callCard");

/* ---------------- Phone tilt toward the pointer (desktop only, ~3deg) ---------------- */
const canTilt = matchMedia("(hover: hover) and (pointer: fine)").matches;
const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
function tickTilt() {
  tilt.x += (tilt.tx - tilt.x) * 0.08;
  tilt.y += (tilt.ty - tilt.y) * 0.08;
  card.style.transform = `rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`;
}

/* ---------------- "See a sample call": bring the phone into view and play from the top ---------------- */
document.querySelectorAll("[data-scroll]").forEach((a) => a.addEventListener("click", (e) => {
  e.preventDefault();
  const b = card.getBoundingClientRect();
  const visible = b.top >= 60 && b.bottom <= innerHeight;
  if (!visible) card.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  window.__phone?.restart();
}));

/* =====================================================================
   SILK ENGINE
   ===================================================================== */
const canvas = document.getElementById("silk");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
} catch (err) {
  renderer = null; // no WebGL: the page still reads perfectly without the silk
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, CONFIG.camera.z);

// One vertex per point. position = (u, v, random) — the real shape is built in the vertex shader.
const { along, across } = CONFIG.grid;
const COUNT = along * across;
const uvr = new Float32Array(COUNT * 3);
for (let j = 0, k = 0; j < across; j++) {
  for (let i = 0; i < along; i++, k += 3) {
    // a touch of jitter keeps the grid from moiréing
    uvr[k] = (i + Math.random() * 0.6) / (along - 1);
    uvr[k + 1] = (j + Math.random() * 0.6) / (across - 1);
    uvr[k + 2] = Math.random();
  }
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", new THREE.BufferAttribute(uvr, 3));

const uniforms = {
  uTime: { value: 0 },
  uIntro: { value: 0 },
  uPR: { value: 1 },
  uSize: { value: CONFIG.sheet.pointSize },
  uView: { value: new THREE.Vector2(1, 1) },         // visible world width/height at z = 0
  uPointer: { value: new THREE.Vector3(99, 99, 0) },
  uWind: { value: 0 },
  uRipple: { value: new THREE.Vector4(0, 0, -100, 0) }, // x, y, start time, amplitude
  uMaskA: { value: new THREE.Vector4(2, 2, 2, 2) },  // NDC rect x0, y0, x1, y1
  uMaskB: { value: new THREE.Vector4(2, 2, 2, 2) },
  uMaskC: { value: new THREE.Vector4(2, 2, 2, 2) },  // the phone
  uMaskD: { value: new THREE.Vector4(2, 2, 2, 2) },  // how it works: headline
  uMaskE: { value: new THREE.Vector4(2, 2, 2, 2) },  // how it works: stage visual
  uMaskF: { value: new THREE.Vector4(2, 2, 2, 2) },  // how it works: steps
  uMaskG: { value: new THREE.Vector4(2, 2, 2, 2) },  // demo: headline
  uMaskH: { value: new THREE.Vector4(2, 2, 2, 2) },  // demo: panel
  uMaskI: { value: new THREE.Vector4(2, 2, 2, 2) },  // calculator: headline
  uMaskJ: { value: new THREE.Vector4(2, 2, 2, 2) },  // calculator: result panel
  uMaskK: { value: new THREE.Vector4(2, 2, 2, 2) },  // pricing: headline
  uMaskL: { value: new THREE.Vector4(2, 2, 2, 2) },  // pricing: Starter card
  uMaskM: { value: new THREE.Vector4(2, 2, 2, 2) },  // pricing: Pro card
  uMaskN: { value: new THREE.Vector4(2, 2, 2, 2) },  // final CTA: headline + buttons
  uMaskO: { value: new THREE.Vector4(2, 2, 2, 2) },  // footer: brand + columns
  uMaskP: { value: new THREE.Vector4(2, 2, 2, 2) },  // restaurants we serve
  uMorph: { value: 0 },                              // 0 = hero sheet, 1 = thread
  uKnot: { value: 0 },                               // 0 = thread, 1 = trefoil knot at the final CTA
  uLoop: { value: 0 },                               // 0 = knot/thread, 1 = calm U loop at the footer
  uThread: { value: new THREE.Vector3(CONFIG.thread.breadth, CONFIG.thread.alpha, CONFIG.thread.size) },
  uMaskStrength: { value: CONFIG.mask.strength },
  uShadow: { value: new THREE.Color() },
  uBase: { value: new THREE.Color() },
  uHighlight: { value: new THREE.Color() },
  uSheen: { value: new THREE.Color() },
  uSheenAmt: { value: 1 },
  uAlpha: { value: 0.6 },
  uFlow: { value: CONFIG.motion.flow },
  uWaveSpeed: { value: CONFIG.motion.waveSpeed },
  uWaveAmp: { value: CONFIG.motion.waveAmp },
  uNoiseAmp: { value: CONFIG.motion.noiseAmp },
  uTwistDrift: { value: CONFIG.motion.twistDrift },
  uShimmer: { value: CONFIG.motion.shimmer },
  uLayout: { value: new THREE.Vector4(CONFIG.sheet.lengthOverView, CONFIG.sheet.widthOverView, 0, 0) }, // length, breadth, portrait flag, -
  uPointerR: { value: CONFIG.pointer.radius },
  uPointerLift: { value: CONFIG.pointer.lift },
  uRippleK: { value: new THREE.Vector3(CONFIG.ripple.speed, CONFIG.ripple.wavelength, CONFIG.ripple.life) },
};

const vertexShader = /* glsl */ `
  uniform float uTime, uIntro, uPR, uSize, uWind, uMaskStrength, uSheenAmt, uAlpha;
  uniform float uFlow, uWaveSpeed, uWaveAmp, uNoiseAmp, uTwistDrift, uShimmer, uPointerR, uPointerLift;
  uniform vec2 uView;
  uniform vec3 uPointer, uRippleK;
  uniform vec4 uRipple, uMaskA, uMaskB, uMaskC, uMaskD, uMaskE, uMaskF, uMaskG, uMaskH, uMaskI, uMaskJ, uMaskK, uMaskL, uMaskM, uMaskN, uMaskO, uMaskP, uLayout;
  uniform float uMorph;
  uniform float uKnot, uLoop;
  uniform vec3 uThread;
  uniform vec3 uShadow, uBase, uHighlight, uSheen;
  varying vec3 vColor;
  varying float vAlpha;

  // ---- 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT) ----
  vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
  vec4 permute(vec4 x){ return mod289(((x*34.0)+10.0)*x); }
  vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v){
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
  }

  // Layered, curl-style field: the sample point is advected by a rotated noise gradient proxy
  // (two decorrelated noise channels swapped and negated = a divergence-free-looking swirl),
  // then two further octaves are layered on top.
  float silkField(vec2 uv, float t){
    vec3 p = vec3(uv.x * 2.6 - t * uFlow, uv.y * 1.5, t * 0.06);
    float a = snoise(p * 0.7 + vec3(0.0, 0.0, 3.1));
    float b = snoise(p * 0.7 + vec3(5.2, 1.3, 0.0));
    p.xy += vec2(b, -a) * 0.55;                     // curl-style swirl
    float n = snoise(p) * 0.62;
    n += snoise(p * 2.13 + vec3(1.7, 9.2, t * 0.09)) * 0.26;
    n += a * 0.12;
    return n;
  }

  // state 1: the broad hero sheet
  vec3 sheet(vec2 uv, float t, float n){
    float L = uView.x * uLayout.x;
    float B = uView.y * uLayout.y;
    float portrait = uLayout.z;

    // centre line: a long S that rises from lower left to upper right
    float s = uv.x;
    vec3 c;
    c.x = (s - 0.5) * L;
    c.y = mix(-0.30, 0.22, smoothstep(0.1, 0.9, s)) * uView.y
        + sin(s * 3.6 + 0.6 + t * 0.12) * 0.09 * uView.y;
    c.z = sin(s * 2.4 + t * 0.09) * 0.9 - 0.6;
    // portrait screens: keep the silk lower and flatter so the headline sits in calm air
    c.y = mix(c.y, -0.18 * uView.y + sin(s * 4.0 + t * 0.12) * 0.08 * uView.y, portrait);

    // twisting cross-section: the sheet rolls over itself along its length
    float tw = -0.15 + s * 2.1 + sin(t * uTwistDrift + s * 2.8) * 0.45;
    vec3 across = vec3(0.18, cos(tw), sin(tw));
    vec3 perp = normalize(vec3(0.0, -sin(tw), cos(tw)));
    float w = (uv.y - 0.5) * B * (0.78 + 0.22 * sin(s * 3.14159));
    vec3 p = c + across * w;

    // layered noise + travelling waves along the length
    float wave = sin(s * 15.0 - t * uWaveSpeed + uv.y * 2.2) * uWaveAmp
               + sin(s * 6.0 - t * uWaveSpeed * 0.55 + 1.3) * uWaveAmp * 0.8;
    p += perp * (n * uNoiseAmp + wave);
    p.y += n * 0.08;
    return p;
  }

  // state 2: a thin ribbon threading diagonally, lower left to upper right, slowly rolling
  vec3 thread(vec2 uv, float t, float n){
    float s = uv.x;
    vec2 span = vec2(uView.x * 1.3, uView.y * 0.95);
    vec3 c = vec3((s - 0.5) * span.x, (s - 0.5) * span.y, 0.0);
    vec3 dir = normalize(vec3(span, 0.0));
    vec3 side = vec3(-dir.y, dir.x, 0.0);
    c += side * (sin(s * 4.2 + t * 0.2) * 0.06 + n * 0.05) * uView.y;
    c.z = sin(s * 3.1 + t * 0.15) * 0.6 - 0.5;
    float tw = s * 6.5 + t * 0.22 + n * 0.6;
    vec3 across = side * cos(tw) + vec3(0.0, 0.0, 1.0) * sin(tw);
    float w = (uv.y - 0.5) * uView.y * uThread.x * (0.55 + 0.45 * sin(s * 3.14159));
    vec3 normal = cross(dir, across);
    return c + across * w + normal * sin(s * 11.0 - t * 0.5 + uv.y * 1.5) * 0.03;
  }

  // state 3: the thread gathers into a trefoil knot behind the final CTA
  vec3 knot(vec2 uv, float t, float n){
    float s = uv.x;
    float a = s * 6.283185307;
    vec2 c = vec2(sin(a) + 2.0 * sin(2.0 * a), cos(a) - 2.0 * cos(2.0 * a));
    vec2 d = vec2(cos(a) + 4.0 * cos(2.0 * a), -sin(a) + 4.0 * sin(2.0 * a));
    float R = min(uView.x, uView.y) * 0.115;
    vec3 centre = vec3(c * R, sin(3.0 * a + t * 0.2) * 0.5);
    centre.y += 0.02 * uView.y;
    vec3 dir = normalize(vec3(d, 0.0));
    vec3 side = vec3(-dir.y, dir.x, 0.0);
    float tw = s * 6.5 + t * 0.22 + n * 0.6;
    vec3 across = side * cos(tw) + vec3(0.0, 0.0, 1.0) * sin(tw);
    float w = (uv.y - 0.5) * uView.y * uThread.x * (0.55 + 0.45 * sin(s * 3.14159));
    vec3 normal = cross(dir, across);
    return centre + across * w + normal * sin(s * 11.0 - t * 0.5 + uv.y * 1.5) * 0.03;
  }

  // state 4: a large calm U loop behind the footer
  vec3 loop(vec2 uv, float t, float n){
    float s = uv.x;
    float x = (s - 0.5) * 1.15 * uView.x;
    float y = -0.20 * uView.y + pow(abs(s - 0.5) * 2.0, 2.0) * 0.52 * uView.y;
    vec3 c = vec3(x, y, sin(s * 3.1 + t * 0.15) * 0.4);
    vec3 dir = normalize(vec3(1.15 * uView.x, 4.0 * (s - 0.5) * uView.y, 0.0));
    vec3 side = vec3(-dir.y, dir.x, 0.0);
    float tw = s * 6.5 + t * 0.22 + n * 0.6;
    vec3 across = side * cos(tw) + vec3(0.0, 0.0, 1.0) * sin(tw);
    float w = (uv.y - 0.5) * uView.y * uThread.x * (0.55 + 0.45 * sin(s * 3.14159));
    vec3 normal = cross(dir, across);
    return c + across * w + normal * sin(s * 11.0 - t * 0.5 + uv.y * 1.5) * 0.03;
  }

  vec3 surf(vec2 uv, float t){
    float n = silkField(uv, t);
    vec3 p = sheet(uv, t, n);
    if (uMorph > 0.0) p = mix(p, thread(uv, t, n), uMorph);
    if (uKnot > 0.0) p = mix(p, knot(uv, t, n), uKnot);
    if (uLoop > 0.0) p = mix(p, loop(uv, t, n), uLoop);
    float hero = 1.0 - uMorph;   // pointer wind and ripples belong to the hero only
    float s = uv.x;

    // pointer: the silk lifts like wind under the cursor
    float d = distance(p.xy, uPointer.xy);
    float lift = uWind * hero * exp(-(d * d) / (uPointerR * uPointerR));
    p.z += lift * uPointerLift;
    p.y += lift * 0.22 * (0.6 + 0.4 * sin(t * 3.0 + s * 20.0));

    // click: one ripple ring travelling outward
    float age = t - uRipple.z;
    if (age > 0.0 && age < uRippleK.z) {
      float dr = distance(p.xy, uRipple.xy);
      float front = dr - age * uRippleK.x;
      float ring = sin(front / uRippleK.y * 6.2831) * exp(-front * front * 2.2) * (1.0 - age / uRippleK.z);
      p.z += ring * uRipple.w * hero;
    }
    return p;
  }

  float rectMask(vec2 ndc, vec4 r){
    float f = 0.06;
    float mx = smoothstep(r.x - f, r.x + f, ndc.x) * (1.0 - smoothstep(r.z - f, r.z + f, ndc.x));
    float my = smoothstep(r.y - f, r.y + f, ndc.y) * (1.0 - smoothstep(r.w - f, r.w + f, ndc.y));
    return mx * my;
  }

  void main(){
    vec2 uv = position.xy;
    float rnd = position.z;
    float t = uTime;

    // finite-difference normals from the displaced surface
    vec3 p  = surf(uv, t);
    vec3 pu = surf(uv + vec2(0.0025, 0.0), t);
    vec3 pv = surf(uv + vec2(0.0, 0.006), t);
    vec3 N = normalize(cross(pu - p, pv - p));

    // intro: the sheet settles in from slightly behind
    p.z -= (1.0 - uIntro) * 1.2;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * mix(1.0, uThread.z, uMorph) * uPR * (${CONFIG.camera.z.toFixed(1)} / -mv.z);

    // shading (world space; the mesh has no transform)
    vec3 V = normalize(cameraPosition - p);
    if (dot(N, V) < 0.0) N = -N;                    // two-sided silk
    vec3 Ldir = normalize(vec3(-0.45, 0.75, 0.6));
    float diff = max(dot(N, Ldir), 0.0);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float spec = pow(max(dot(reflect(-Ldir, N), V), 0.0), 28.0);
    float graze = pow(1.0 - ndv, 2.6);              // grazing-angle term

    vec3 col = mix(uShadow, uBase, smoothstep(0.0, 1.0, diff));
    col = mix(col, uHighlight, clamp(spec * 0.9 + diff * diff * 0.25, 0.0, 1.0));
    col = mix(col, uSheen, smoothstep(0.25, 0.9, graze) * uSheenAmt);
    vColor = col;

    // alpha: shimmer, edge fade, text masks, intro
    float shimmer = 1.0 - uShimmer + uShimmer * (0.5 + 0.5 * sin(t * (1.5 + rnd * 2.5) + rnd * 60.0));
    float edge = smoothstep(0.0, 0.08, uv.y) * smoothstep(1.0, 0.92, uv.y) * smoothstep(0.0, 0.05, uv.x) * smoothstep(1.0, 0.95, uv.x);
    vec2 ndc = gl_Position.xy / gl_Position.w;
    float m = max(max(rectMask(ndc, uMaskA), rectMask(ndc, uMaskB)), rectMask(ndc, uMaskC));
    m = max(m, max(max(rectMask(ndc, uMaskD), rectMask(ndc, uMaskE)), rectMask(ndc, uMaskF)));
    m = max(m, max(rectMask(ndc, uMaskG), rectMask(ndc, uMaskH)));
    m = max(m, max(rectMask(ndc, uMaskI), rectMask(ndc, uMaskJ)));
    m = max(m, max(max(rectMask(ndc, uMaskK), rectMask(ndc, uMaskL)), rectMask(ndc, uMaskM)));
    m = max(m, max(rectMask(ndc, uMaskN), rectMask(ndc, uMaskO)));
    m = max(m, rectMask(ndc, uMaskP));
    // the thread stacks every point into a thin band, so behind text it needs a deeper fade than the open sheet
    float maskK = mix(uMaskStrength, max(uMaskStrength, 0.985), uMorph);
    vAlpha = uAlpha * mix(1.0, uThread.y, uMorph) * shimmer * edge * (1.0 - maskK * m) * uIntro * (0.55 + 0.45 * ndv + graze * 0.6);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main(){
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float a = vAlpha * smoothstep(0.25, 0.06, d);
    gl_FragColor = vec4(vColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const material = new THREE.ShaderMaterial({
  uniforms, vertexShader, fragmentShader,
  transparent: true, depthWrite: false, depthTest: false,
});
const silk = new THREE.Points(geometry, material);
silk.frustumCulled = false; // the real bounds only exist in the vertex shader
scene.add(silk);

/* ---------------- Preset application ---------------- */
function applyPreset(i) {
  presetIndex = i;
  const p = PRESETS[i];
  document.querySelector('meta[name="theme-color"]').content = p.theme;
  uniforms.uShadow.value.set(p.silk.shadow);
  uniforms.uBase.value.set(p.silk.base);
  uniforms.uHighlight.value.set(p.silk.highlight);
  uniforms.uSheen.value.set(p.silk.sheen);
  uniforms.uSheenAmt.value = p.silk.sheenAmt;
  uniforms.uAlpha.value = p.silk.alpha;
  uniforms.uMaskStrength.value = p.silk.mask ?? CONFIG.mask.strength;
  const blending = p.silk.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
  if (material.blending !== blending) { material.blending = blending; material.needsUpdate = true; }
  requestRender();
}

/* ---------------- Layout: size, view extents, text masks ---------------- */
const maskCopy = document.querySelector(".hero-copy"), maskStats = document.querySelector(".stats");
const maskHowHead = document.querySelector(".how-head"), maskHowStage = document.querySelector(".how-stage"), maskHowSteps = document.querySelector(".steps");
const maskDemoHead = document.querySelector(".demo-head"), maskDemoPanel = document.querySelector(".demo-panel");
const maskCalcHead = document.querySelector(".calc-head"), maskCalcResult = document.querySelector(".calc-result");
const maskPriceHead = document.querySelector(".pricing-head"), maskPriceA = document.querySelector(".p-grid"), maskPriceB = document.querySelector(".integrations");
const maskServe = document.querySelector(".serve-inner");
const maskFinalHead = document.querySelector(".final-head"), maskFoot = document.querySelector(".foot-inner");
function rectToNDC(el, out) {
  const b = el?.getBoundingClientRect();
  if (!b || !b.width || !b.height) { out.set(2, 2, 2, 2); return; }   // hidden (e.g. stage on mobile): no mask
  const pad = 18;
  out.set(
    ((b.left - pad) / innerWidth) * 2 - 1,
    1 - ((b.bottom + pad) / innerHeight) * 2,
    ((b.right + pad) / innerWidth) * 2 - 1,
    1 - ((b.top - pad) / innerHeight) * 2,
  );
}
function updateMasks() {
  rectToNDC(maskCopy, uniforms.uMaskA.value);
  rectToNDC(maskStats, uniforms.uMaskB.value);
  rectToNDC(card, uniforms.uMaskC.value);
  rectToNDC(maskHowHead, uniforms.uMaskD.value);
  rectToNDC(maskHowStage, uniforms.uMaskE.value);
  rectToNDC(maskHowSteps, uniforms.uMaskF.value);
  rectToNDC(maskDemoHead, uniforms.uMaskG.value);
  rectToNDC(maskDemoPanel, uniforms.uMaskH.value);
  rectToNDC(maskCalcHead, uniforms.uMaskI.value);
  rectToNDC(maskCalcResult, uniforms.uMaskJ.value);
  rectToNDC(maskPriceHead, uniforms.uMaskK.value);
  rectToNDC(maskPriceA, uniforms.uMaskL.value);
  rectToNDC(maskPriceB, uniforms.uMaskM.value);
  rectToNDC(maskFinalHead, uniforms.uMaskN.value);
  rectToNDC(maskFoot, uniforms.uMaskO.value);
  rectToNDC(maskServe, uniforms.uMaskP.value);
}

/* ---------------- Scroll morph: hero sheet -> thread ----------------
   0 at the very top (hero untouched), 1 once "How it works" reaches the top of the viewport. */
const howEl = document.getElementById("how");
const finalEl = document.getElementById("final");
const footEl = document.getElementById("footer");
let morph = 0, morphTarget = 0;
let knot = 0, knotTarget = 0, loop = 0, loopTarget = 0;
function sstep(a, b, x) { const k = Math.min(1, Math.max(0, (x - a) / Math.max(1, b - a))); return k * k * (3 - 2 * k); }
function readMorph() {
  if (!howEl) return;
  const top = howEl.getBoundingClientRect().top + scrollY;
  const k = Math.min(1, Math.max(0, scrollY / Math.max(1, top)));
  morphTarget = k * k * (3 - 2 * k);
  if (finalEl && footEl) {
    const fTop = finalEl.getBoundingClientRect().top + scrollY;
    const ftTop = footEl.getBoundingClientRect().top + scrollY;
    const vh = innerHeight;
    knotTarget = sstep(fTop - vh * 0.85, fTop - vh * 0.25, scrollY) * (1 - sstep(ftTop - vh * 0.9, ftTop - vh * 0.55, scrollY));
    loopTarget = 1 - sstep(vh * 0.45, vh * 0.95, ftTop - scrollY);   // footer top rising into the viewport gathers the loop
  }
}
let scrollQueued = false;
function onScroll() {
  if (scrollQueued) return;   // one layout read per frame, not one per scroll event
  scrollQueued = true;
  requestAnimationFrame(() => { scrollQueued = false; updateMasks(); readMorph(); requestRender(); });
}
function resize() {
  const w = innerWidth, h = innerHeight;
  const pr = Math.min(devicePixelRatio || 1, CONFIG.maxPixelRatio);
  if (renderer) { renderer.setPixelRatio(pr); renderer.setSize(w, h, false); }
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const viewH = 2 * CONFIG.camera.z * Math.tan(THREE.MathUtils.degToRad(CONFIG.camera.fov / 2));
  uniforms.uView.value.set(viewH * camera.aspect, viewH);
  uniforms.uPR.value = pr;
  const portrait = w / h < 0.85 ? 1 : 0;
  uniforms.uLayout.value.z = portrait;
  uniforms.uLayout.value.x = portrait ? 2.1 : CONFIG.sheet.lengthOverView; // narrow screens need a longer sheet to cross the view
  uniforms.uSize.value = CONFIG.sheet.pointSize * (w < 640 ? 0.85 : 1);
  updateMasks();
  readMorph();
  requestRender();
}

/* ---------------- Pointer: wind + ripple ---------------- */
const ndcPt = new THREE.Vector2();
const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const hit = new THREE.Vector3();
const pointerTarget = new THREE.Vector3(99, 99, 0);
let wind = 0, windTarget = 0;
let lastX = null, lastY = null;
const hero = document.querySelector(".hero");

function toWorld(x, y, out) {
  ndcPt.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndcPt, camera);
  return ray.ray.intersectPlane(plane, out);
}
addEventListener("pointermove", (e) => {
  if (canTilt && !reduced) {
    const b = card.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    tilt.ty = THREE.MathUtils.clamp((e.clientX - cx) / innerWidth, -0.5, 0.5) * 6;   // up to ~3deg
    tilt.tx = THREE.MathUtils.clamp(-(e.clientY - cy) / innerHeight, -0.5, 0.5) * 6;
  }
  if (reduced || e.clientY > hero.getBoundingClientRect().bottom) return;
  if (toWorld(e.clientX, e.clientY, hit)) pointerTarget.copy(hit);
  if (lastX !== null) {
    const v = Math.hypot(e.clientX - lastX, e.clientY - lastY);
    windTarget = Math.min(1, windTarget + v * CONFIG.pointer.gain);
  }
  lastX = e.clientX; lastY = e.clientY;
}, { passive: true });
document.addEventListener("pointerleave", () => { tilt.tx = tilt.ty = 0; lastX = lastY = null; });

hero.addEventListener("pointerdown", (e) => {
  if (reduced || e.target.closest("a, button, .phone")) return;
  if (toWorld(e.clientX, e.clientY, hit)) {
    uniforms.uRipple.value.set(hit.x, hit.y, uniforms.uTime.value, CONFIG.ripple.amp);
  }
});

/* ---------------- Loop ---------------- */
const timer = new THREE.Timer();
timer.connect(document);
let introT = 0;
let running = false;
let renderQueued = false;

function frame() {
  timer.update();
  const dt = Math.min(timer.getDelta(), 1 / 20);
  morph += (morphTarget - morph) * (1 - Math.exp(-dt * CONFIG.thread.ease));
  if (Math.abs(morphTarget - morph) < 1e-4) morph = morphTarget;
  uniforms.uMorph.value = morph;
  knot += (knotTarget - knot) * (1 - Math.exp(-dt * CONFIG.thread.ease));
  if (Math.abs(knotTarget - knot) < 1e-4) knot = knotTarget;
  uniforms.uKnot.value = knot;
  loop += (loopTarget - loop) * (1 - Math.exp(-dt * CONFIG.thread.ease));
  if (Math.abs(loopTarget - loop) < 1e-4) loop = loopTarget;
  uniforms.uLoop.value = loop;
  uniforms.uTime.value += dt * (1 - (1 - CONFIG.thread.timeScale) * morph);   // calmer and slower once threaded
  introT = Math.min(1, introT + dt / CONFIG.intro.duration);
  uniforms.uIntro.value = 1 - Math.pow(2, -10 * introT);

  uniforms.uPointer.value.lerp(pointerTarget, CONFIG.pointer.follow);
  windTarget *= CONFIG.pointer.decay;
  wind += (windTarget - wind) * 0.08;
  uniforms.uWind.value = wind;

  if (canTilt) tickTilt();
  if (renderer) renderer.render(scene, camera);
}

function start() {
  if (running || reduced || document.hidden) return;
  running = true;
  if (renderer) renderer.setAnimationLoop(frame);
  else { const loop = () => { if (!running) return; frame(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
function stop() {
  running = false;
  if (renderer) renderer.setAnimationLoop(null);
}
// Reduced motion: one gentle still frame, redrawn only when layout or theme changes.
function requestRender() {
  if (!reduced || renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    uniforms.uTime.value = CONFIG.motion.stillTime;
    uniforms.uIntro.value = 1;
    uniforms.uWind.value = 0;
    uniforms.uMorph.value = morphTarget > 0.5 ? 1 : 0;   // reduced motion: two still states, no blend
    uniforms.uKnot.value = knotTarget > 0.5 ? 1 : 0;
    uniforms.uLoop.value = loopTarget > 0.5 ? 1 : 0;
    if (renderer) renderer.render(scene, camera);
  });
}
function setReduced(v) {
  reduced = v;
  if (reduced) { stop(); card.style.transform = ""; requestRender(); }
  else start();
  window.__phone?.onReducedChange();
}

document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); stop(); canvas.style.display = "none"; }); // GPU reset: page stays, silk goes
reduceMQ.addEventListener("change", (e) => setReduced(e.matches));
addEventListener("resize", resize);
addEventListener("scroll", onScroll, { passive: true });

/* ---------------- ?tour: auto-scroll through every section, once ---------------- */
if (params.has("tour") && !reduced) {
  const stops = ["#how", "#serve", "#demo", "#calculator", "#integrations", "#pricing", "#final", "#footer"];   // tour starts at How it works; the visitor is already at the top
  let ti = 0, touring = true, tourTimer = null;
  const stopTour = () => { touring = false; if (tourTimer) clearTimeout(tourTimer); };
  addEventListener("pointerdown", stopTour, { once: true });
  addEventListener("wheel", stopTour, { once: true, passive: true });
  const stepTour = () => {
    if (!touring || ti >= stops.length) return;
    document.querySelector(stops[ti])?.scrollIntoView({ behavior: "smooth", block: "start" });
    ti++;
    tourTimer = setTimeout(stepTour, 2600);
  };
  setTimeout(stepTour, 1200);
}

applyPreset(presetIndex);
addEventListener("alochef-theme", (e) => applyPreset(e.detail.dark ? 1 : 0));
resize();
morph = morphTarget;   // a reload part-way down the page starts in the right state
window.__silk = { state: () => ({ morph, morphTarget, knot, knotTarget, loop, loopTarget, time: uniforms.uTime.value }), refreshMasks: () => { updateMasks(); requestRender(); } };   // for testing from the console
document.fonts?.ready.then(updateMasks);
if (reduced) requestRender(); else start();
