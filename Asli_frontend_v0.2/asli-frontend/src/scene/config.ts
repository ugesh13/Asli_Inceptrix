// Every scene, motion and tier number for the 3D page lives here. Reasons: DESIGN.md section 1.

export type Tier = "A" | "B" | "C";
export type SceneState = "intro" | "idle" | "typing" | "loading" | "result" | "error";

export const COLORS = {
  day: 0xdad5f0, dayGlow: 0xf6f3ff,
  uv: 0x160a3a, uvGlow: 0x3a1a8c,
  ink: 0x1d1447, uvInk: 0xd9d2ff,
  gold: 0xffb000, magenta: 0xc2187a, violet: 0x4a2bc4,
  lime: 0xc8ff4d, aqua: 0x4de8ff, hot: 0xff5a7a,
  match: 0x0a6d92, warning: 0xc4183c, unknown: 0xd98a00,
} as const;

export const CAMERA = { fov: 30, near: 0.1, far: 60, z: 10 } as const;
export const NOTE = { w: 3.2, h: 1.92, d: 0.07, r: 0.13, gapClosed: 0.085, gapOpen: 1.15 } as const;
export const ROSETTE = { A: { rings: 64, seg: 420 }, B: { rings: 34, seg: 260 } } as const;

export const TIERS = {
  A: { dprCap: 1.5, antialias: true, transmission: true },
  B: { dprCap: 1.25, antialias: true, transmission: false },
  guard: { warmup: 30, sampleFrames: 90, downgradeAms: 24, downgradeBms: 45, hopelessMs: 140 },
  detect: { minMemoryGB: 2, lightMemoryGB: 4, minCores: 2, lightBelowWidth: 1024 },
} as const;

export const MOTION = {
  introMs: 1500, scanMs: 1300,
  pointer: { rx: 0.1, ry: 0.2, f: 0.07 },
  poseF: 0.12,
  lenis: { lerp: 0.12 },
} as const;

export const DT_CLAMP_MS = 50;
/** Frame-rate-independent damping factor. f is tuned at 60fps; dt in ms. */
export const damp = (f: number, dt: number): number => 1 - Math.pow(1 - f, Math.min(dt, DT_CLAMP_MS) / 16.67);
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (t: number) => { const k = clamp01(t); return k * k * (3 - 2 * k); };
/** Progress of p through [a, b], eased. */
export const span = (p: number, a: number, b: number) => smooth((p - a) / (b - a));
