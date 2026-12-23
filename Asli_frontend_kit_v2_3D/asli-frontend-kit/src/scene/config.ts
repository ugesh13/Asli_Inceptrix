// Every motion, scene and tier number for the Asli 3D page lives here, and nowhere else.
// Source: ASLI_3D_FRONTEND_PROMPT.md sections 4, 6 and 8. Change a value here, not in the scene code.

export type Tier = "A" | "B" | "C";
export type SceneState = "intro" | "idle" | "typing" | "loading" | "result" | "error";

export const COLORS = {
  bg: 0x0a1424,
  raised: 0x13304f,
  rule: 0x2a5680,
  controlEdge: 0x4a7baa,
  text: 0xe6eef7,
  match: 0x5ce1f5,
  warning: 0xff5c6c,
  unknown: 0xf5b63a,
} as const;

export const CAMERA = { fov: 35, near: 0.1, far: 40, pos: [0, 0, 8], lookAt: [0, 0, -8] } as const;
export const FOG = { near: 9, far: 22 } as const;

export const WALL = {
  tile: { w: 0.92, h: 0.56, d: 0.03 },
  spacing: { x: 1.0, y: 0.66 },
  cylinder: { radius: 14, center: [0, 0, 6] },
  jitter: { z: 0.12, tiltDeg: 1.5, seed: 7 },
  grid: { A: { cols: 40, rows: 30 }, B: { cols: 20, rows: 15 } },
  texture: { w: 256, h: 160 },
} as const;

export const LENS = {
  ringRadius: 1.6, ringTube: 0.035, discRadius: 1.57,
  magnifyRadius: 1.7, magnifyLift: 0.28, magnifyTint: 0.35, moveEpsilon: 0.002,
  physical: { transmission: 1, thickness: 0.6, roughness: 0.08, ior: 1.45, attenuationDistance: 3 },
  basicOpacity: 0.06, rimOpacity: 0.25,
} as const;

export const LIGHT = { key: { intensity: 1.15, pos: [-4, 6, 5] }, hemi: { intensity: 0.35 } } as const;

export const TIERS = {
  A: { dprCap: 1.75, fps: 60, antialias: true, transmission: true },
  B: { dprCap: 1.0, fps: 30, antialias: false, transmission: false },
  guard: { sampleFrames: 120, downgradeAms: 22, downgradeBms: 40 },
  detect: { minMemoryGB: 2, lightMemoryGB: 4, minCores: 2, lightBelowWidth: 1024 },
} as const;

export const DT_CLAMP_MS = 50;
/** Frame-rate-independent damping factor. f is tuned at 60fps; dt in ms. */
export const damp = (f: number, dt: number): number =>
  1 - Math.pow(1 - f, Math.min(dt, DT_CLAMP_MS) / 16.67);

export const MOTION = {
  M1_intro: { tileMs: 900, staggerMs: 6, maxSpreadMs: 700, startZ: -4, lensDelayMs: 400, lensMs: 500, camFromZ: 9.5, camMs: 1400 },
  M2_pointer: { camX: 0.35, camY: 0.2, camF: 0.06, lensF: 0.1 },
  M3_drift: { idleAfterMs: 3000, ax: 2.2, ay: 1.1, wx: 0.00021, wy: 0.00033, phase: 1.2, typingScale: 0.5 },
  M4_dom: { pressScale: 0.97, pressMs: 120, focusMs: 160 },
  M5_scan: { sweepMs: 1400, alpha: 0.55, lensF: 0.12, slowNoticeMs: 8000 },
  M6_result: { maxClaims: 6, liftZ: -2.2, ms: 700, backOvershoot: 1.2, staggerMs: 90, tint: 0.7, dimOthers: 0.55, sheetRisePx: 8, sheetMs: 240, resetMs: 400 },
  M7_how: {
    stops: [
      { p: 0, cam: [-2.5, 0.6, 3.2] },
      { p: 0.5, cam: [0, 0, 8], scanAlpha: 0.35 },
      { p: 1, cam: [2.2, -0.4, 5.5] },
    ],
    f: 0.08,
  },
  M8_lenis: { lerp: 0.1, anchorOffset: -88 },
  M9_preloader: { capMs: 900, fadeMs: 240, sceneFadeInMs: 600 },
  error: { dimTo: 0.5, ms: 400 },
} as const;
