import * as THREE from "three";
import { CAMERA, COLORS, FOG, LENS, LIGHT, MOTION, TIERS, WALL, damp } from "./config";
import type { SceneState, Tier } from "./config";
import type { Outcome } from "../api/types";
import { makeTileTexture, makeWall, TILE_TINT } from "./wall";
import { makeLens } from "./lens";
import { makeScan } from "./scan";
import { makeHero } from "./hero3d";

const OUTCOME_COLOR: Record<Outcome, number> = { match: COLORS.match, warning: COLORS.warning, cant_confirm: COLORS.unknown };
const DEMO: Outcome[] = ["match", "warning", "cant_confirm"];
// Slots for lifted tiles, in screen space (NDC), in the right third of the view (prompt 5.3).
const SLOTS: [number, number][] = [[0.58, 0.42], [0.82, 0.42], [0.58, 0.08], [0.82, 0.08], [0.58, -0.26], [0.82, -0.26]];
const LIFT_DIST = CAMERA.pos[2] - MOTION.M6_result.liftZ; // distance from camera to the lifted plane
const LENS_Z = -7.2;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const easeOutBack = (t: number, s: number) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

interface Lifted { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; index: number; start: number; from: THREE.Vector3; slot: number; outcome: Outcome; }

export interface SceneOptions { tier: Exclude<Tier, "C">; onTierDrop: (to: Tier) => void; onFirstFrame: () => void; onFrame?: (t: number) => void; }

/** Plain three.js scene: "the lens over the records". No React inside. */
export class Scene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private wall; private lens; private scan; private texture: THREE.CanvasTexture;
  private hero;
  private ctaEl: HTMLElement | null = null;
  private heroEl: HTMLElement | null = null;
  private lights: THREE.Light[] = [];
  private tier: Exclude<Tier, "C">;
  private opts: SceneOptions;
  private state: SceneState = "intro";
  private outcomes: Outcome[] = [];
  private howP = -1;
  private pointer = new THREE.Vector2(0, 0);
  private pointerActive = false;
  private lastPointerMove = 0;
  private lensPos = new THREE.Vector3(-4, -2.5, LENS_Z);
  private lensTarget = new THREE.Vector3();
  private lensOpacity = 0;
  private camPos = new THREE.Vector3(0, 0, MOTION.M1_intro.camFromZ);
  private camTarget = new THREE.Vector3();
  private look = new THREE.Vector3(0, 0, -8);
  private lookTarget = new THREE.Vector3();
  private dim = 1; private dimTarget = 1;
  private scanAlpha = 0; private scanStart = 0;
  private errorUntil = 0;
  private t0 = performance.now();
  private last = performance.now();
  private skip = false;
  private guard: number[] = [];
  private guardDone = false;
  private introDone = false;
  private first = true;
  private lifted: Lifted[] = [];
  private liftKey = "";
  private liftGeo: THREE.BoxGeometry;
  private running = false;
  private disposed = false;
  // reused objects: no allocations in the frame loop
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler();
  private v = new THREE.Vector3(); private s = new THREE.Vector3(); private c = new THREE.Color();

  constructor(canvas: HTMLCanvasElement, opts: SceneOptions) {
    this.opts = opts;
    this.tier = opts.tier;
    const t = TIERS[this.tier];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: t.antialias, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, t.dprCap));
    this.renderer.setClearColor(COLORS.bg, 1);
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
    this.scene.background = new THREE.Color(COLORS.bg);
    this.scene.fog = new THREE.Fog(COLORS.bg, FOG.near, FOG.far);

    const key = new THREE.DirectionalLight(COLORS.text, LIGHT.key.intensity);
    key.position.set(LIGHT.key.pos[0], LIGHT.key.pos[1], LIGHT.key.pos[2]);
    const hemi = new THREE.HemisphereLight(COLORS.text, COLORS.bg, LIGHT.hemi.intensity);
    this.lights.push(key, hemi);
    this.scene.add(key, hemi);

    this.texture = makeTileTexture();
    this.wall = makeWall(this.tier, this.texture);
    this.scene.add(this.wall.mesh);
    this.lens = makeLens(t.transmission);
    this.lens.group.position.copy(this.lensPos);
    this.scene.add(this.lens.group);
    this.scan = makeScan();
    this.scene.add(this.scan.mesh);
    this.liftGeo = new THREE.BoxGeometry(WALL.tile.w, WALL.tile.h, WALL.tile.d);
    this.hero = makeHero(this.tier, this.renderer);
    this.hero.group.scale.setScalar(0.001);
    this.scene.add(this.hero.group, this.hero.dust);

    this.resize();
    addEventListener("resize", this.resize);
    addEventListener("pointermove", this.onPointer, { passive: true });
    document.addEventListener("visibilitychange", this.onVisibility);
    this.start();
  }

  // ---------- public API ----------
  setState(s: SceneState, outcomes: Outcome[] = []) {
    if (s === "error") this.errorUntil = performance.now() + MOTION.error.ms;
    if (s === "loading" && this.state !== "loading") this.scanStart = performance.now();
    this.state = s === "intro" && this.introDone ? "idle" : s;
    this.outcomes = outcomes.slice(0, MOTION.M6_result.maxClaims);
  }
  setHowProgress(p: number) { this.howP = p; }
  setDim(d: number) { this.dimTarget = d; }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    removeEventListener("resize", this.resize);
    removeEventListener("pointermove", this.onPointer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.lifted.forEach((l) => { l.mat.dispose(); this.scene.remove(l.mesh); });
    this.liftGeo.dispose();
    this.wall.geo.dispose(); this.wall.mat.dispose(); this.wall.mesh.dispose();
    this.lens.dispose(); this.scan.dispose(); this.texture.dispose();
    this.scene.remove(this.hero.group, this.hero.dust); this.hero.dispose();
    this.lights.forEach((l) => l.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
  memory() { return { ...this.renderer.info.memory }; }

  // ---------- events ----------
  private resize = () => {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };
  private onPointer = (e: PointerEvent) => {
    if (e.pointerType === "touch") return; // touch devices use the idle drift (M3)
    this.pointer.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    this.pointerActive = true;
    this.lastPointerMove = performance.now();
  };
  private onVisibility = () => { if (document.hidden) this.stop(); else this.start(); };
  private start() {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = performance.now();
    this.renderer.setAnimationLoop(this.loop);
  }
  private stop() { this.running = false; this.renderer.setAnimationLoop(null); }

  // ---------- helpers ----------
  /** World point on a plane `dist` in front of the camera (looking down -z) for an NDC position. */
  private ndcToWorld(nx: number, ny: number, dist: number, out: THREE.Vector3, base = this.camera.position) {
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2));
    return out.set(base.x + nx * halfH * this.camera.aspect, base.y + ny * halfH, base.z - dist);
  }

  // ---------- frame loop ----------
  private loop = (time: number) => {
    const now = performance.now();
    const dt = Math.min(now - this.last, 50);
    this.last = now;
    this.opts.onFrame?.(time);
    if (this.tier === "B") { this.skip = !this.skip; if (this.skip) return; } // 30fps on tier B
    this.update(now, this.tier === "B" ? dt * 2 : dt);
    this.renderer.render(this.scene, this.camera);
    if (this.first) { this.first = false; this.opts.onFirstFrame(); }
    this.runGuard(dt);
  };

  private runGuard(dt: number) {
    if (this.guardDone || !this.introDone) return;
    this.guard.push(dt);
    if (this.guard.length < TIERS.guard.sampleFrames) return;
    this.guardDone = true;
    const avg = this.guard.reduce((a, b) => a + b, 0) / this.guard.length;
    const limit = this.tier === "A" ? TIERS.guard.downgradeAms : TIERS.guard.downgradeBms;
    if (import.meta.env.DEV) console.info(`[asli scene] tier ${this.tier}, avg frame ${avg.toFixed(1)}ms`);
    if (avg > limit) this.opts.onTierDrop(this.tier === "A" ? "B" : "C");
  }

  private update(now: number, dt: number) {
    const el = now - this.t0;
    const M1 = MOTION.M1_intro;
    const intro = this.state === "intro" || !this.introDone;
    if (intro && el > M1.camMs + M1.maxSpreadMs) { this.introDone = true; if (this.state === "intro") this.state = "idle"; }

    // ---- camera (M1 dolly, M2 parallax, M7 how-it-works stops) ----
    let cx = 0, cy = 0, cz: number = CAMERA.pos[2];
    if (this.howP >= 0) {
      const stops = MOTION.M7_how.stops;
      const p = clamp01(this.howP);
      const a = p < 0.5 ? stops[0] : stops[1];
      const b = p < 0.5 ? stops[1] : stops[2];
      const k = smooth(p < 0.5 ? p / 0.5 : (p - 0.5) / 0.5);
      cx = a.cam[0] + (b.cam[0] - a.cam[0]) * k;
      cy = a.cam[1] + (b.cam[1] - a.cam[1]) * k;
      cz = a.cam[2] + (b.cam[2] - a.cam[2]) * k;
    }
    const px = this.pointerActive ? this.pointer.x : 0;
    const py = this.pointerActive ? this.pointer.y : 0;
    this.camTarget.set(cx + px * MOTION.M2_pointer.camX, cy + py * MOTION.M2_pointer.camY, cz);
    if (!this.introDone) {
      const k = easeOutQuart(clamp01(el / M1.camMs));
      this.camTarget.z = M1.camFromZ + (cz - M1.camFromZ) * k;
      this.camPos.z = this.camTarget.z;
    }
    const camF = this.howP >= 0 ? MOTION.M7_how.f : MOTION.M2_pointer.camF;
    this.camPos.lerp(this.camTarget, damp(camF, dt));
    this.camera.position.copy(this.camPos);
    this.lookTarget.set(cx * 0.9, cy * 0.9, -8);
    this.look.lerp(this.lookTarget, damp(camF, dt));
    this.camera.lookAt(this.look);

    // ---- lens (M2 follow, M3 drift, M5 scan, typing rest) ----
    const restNdcX = innerWidth >= 1024 ? -0.62 : 0.55;
    const restNdcY = innerWidth >= 1024 ? -0.93 : -0.55;
    const lensDist = this.camPos.z - LENS_Z;
    const idleFor = now - this.lastPointerMove;
    const D = MOTION.M3_drift;
    let lensF: number = MOTION.M2_pointer.lensF;
    if (this.state === "loading") {
      const t = ((now - this.scanStart) % MOTION.M5_scan.sweepMs) / MOTION.M5_scan.sweepMs;
      const y = 4.2 - 8.4 * easeInOutSine(t);
      this.scan.mesh.position.set(this.camPos.x, y, -7.4);
      this.lensTarget.set(this.camPos.x + Math.sin(now * 0.0009) * 3.2, y, LENS_Z);
      lensF = MOTION.M5_scan.lensF;
    } else if (this.pointerActive && idleFor < D.idleAfterMs && this.state !== "typing" && this.state !== "result") {
      const nx = innerWidth >= 1024 && this.howP < 0 ? Math.min(this.pointer.x, -0.05) : this.pointer.x;
      this.ndcToWorld(nx, this.pointer.y, lensDist, this.lensTarget, this.camPos);
      this.lensTarget.z = LENS_Z;
    } else {
      const amp = this.state === "typing" ? D.typingScale : 1;
      this.ndcToWorld(restNdcX, restNdcY, lensDist, this.lensTarget, this.camPos);
      this.lensTarget.x += D.ax * amp * Math.sin(now * D.wx);
      this.lensTarget.y += D.ay * amp * Math.sin(now * D.wy + D.phase);
      this.lensTarget.z = LENS_Z;
    }
    this.lensPos.lerp(this.lensTarget, damp(lensF, dt));
    this.lens.group.position.copy(this.lensPos);
    this.lens.group.rotation.set(this.pointer.y * 0.12, -this.pointer.x * 0.18, 0);
    const lensIn = !this.introDone ? clamp01((el - M1.lensDelayMs) / M1.lensMs) : 1;
    const lensErr = now < this.errorUntil ? MOTION.error.dimTo : 1;
    this.lensOpacity += (lensIn * lensErr - this.lensOpacity) * damp(0.15, dt);
    this.lens.setOpacity(this.lensOpacity);

    // ---- hero orb (v3): scroll-driven set-piece, back for the final call to action ----
    {
      const vh = innerHeight, sY = scrollY, sH = sY / vh;
      const wideScr = innerWidth >= 1024;
      // the orb returns to sit behind the bottom edge of the final call-to-action card
      if (!this.ctaEl || !this.ctaEl.isConnected) this.ctaEl = document.querySelector<HTMLElement>(".final-card");
      const cr = this.ctaEl ? this.ctaEl.getBoundingClientRect() : null;
      const ctaP = cr ? clamp01((vh * 0.9 - cr.top) / (vh * 0.5)) : 0;
      let wgt: number, nx: number, ny: number, sc: number;
      if (cr && ctaP > 0.02 && sH > 1.2) {
        wgt = smooth(ctaP); nx = ((cr.left + cr.width / 2) / innerWidth) * 2 - 1; ny = -(((cr.bottom - 6) / vh) * 2 - 1); sc = wideScr ? 0.68 : 0.5;
      } else {
        // normal case: sit in the hero's empty visual column, so the orb never goes behind text
        if (!this.heroEl || !this.heroEl.isConnected) this.heroEl = document.querySelector<HTMLElement>(".hero-visual");
        const hr = this.heroEl ? this.heroEl.getBoundingClientRect() : null;
        if (hr && hr.width > 0) {
          const dist = this.camPos.z - 0.5;
          const worldPerPx = (2 * dist * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2))) / vh;
          nx = ((hr.left + hr.width / 2) / innerWidth) * 2 - 1;
          ny = -(((hr.top + hr.height / 2) / vh) * 2 - 1) + sH * 0.35;
          sc = Math.min(0.72, Math.max(0.3, (Math.min(hr.width, hr.height) * worldPerPx) / 5.4));
          wgt = clamp01(1.3 - sH);
        } else { wgt = 0; nx = 0; ny = 0; sc = 0.5; }
      }
      const pop = !this.introDone ? easeOutBack(clamp01((el - 250) / 1000), 1.4) : 1;
      const g = this.hero.group;
      const fin = Math.max(0.001, sc * wgt * pop);
      g.visible = fin > 0.01;
      if (g.visible) {
        this.ndcToWorld(nx, ny, this.camPos.z - 0.5, this.v, this.camPos);
        g.position.copy(this.v);
        g.scale.setScalar(fin);
        g.rotation.set(-this.pointer.y * 0.22, this.pointer.x * 0.32, 0);
        const worst = this.outcomes.includes("warning") ? COLORS.warning : this.outcomes.includes("cant_confirm") ? COLORS.unknown : COLORS.match;
        this.hero.setMood(this.state === "result" ? worst : COLORS.match, this.state === "loading" ? 4 : this.state === "typing" ? 1.6 : 1);
        this.hero.update(now, dt, this.pointer, this.camera);
      }
    }

    // ---- scan line alpha ----
    const scanTarget = this.state === "loading" ? MOTION.M5_scan.alpha
      : this.howP > 0.25 && this.howP < 0.75 ? (MOTION.M7_how.stops[1].scanAlpha ?? 0) : 0;
    if (scanTarget > 0 && this.state !== "loading") {
      const t = (now % MOTION.M5_scan.sweepMs * 2) / (MOTION.M5_scan.sweepMs * 2);
      this.scan.mesh.position.set(this.camPos.x, 4.2 - 8.4 * easeInOutSine(t), -7.4);
    }
    this.scanAlpha += (scanTarget - this.scanAlpha) * damp(0.12, dt);
    this.scan.mat.uniforms.uAlpha.value = this.scanAlpha;

    // ---- lifted tiles (M6) ----
    const wantOutcomes = this.state === "result" ? this.outcomes : this.howP > 0.66 ? DEMO : [];
    this.syncLifted(wantOutcomes, now);
    this.dimTarget = wantOutcomes.length ? MOTION.M6_result.dimOthers : 1;
    this.dim += (this.dimTarget - this.dim) * damp(0.08, dt);

    // ---- wall instances (M1 intro, magnify) ----
    const tiles = this.wall.tiles;
    const mesh = this.wall.mesh;
    const hidden = new Set(this.lifted.map((l) => l.index));
    for (let i = 0; i < tiles.length; i++) {
      const tb = tiles[i];
      let z = tb.z, sc = 1;
      if (!this.introDone) {
        const delay = Math.min((tb.row + tb.col) * M1.staggerMs, M1.maxSpreadMs);
        const k = easeOutCubic(clamp01((el - delay) / M1.tileMs));
        z += M1.startZ * (1 - k);
        sc = 0.6 + 0.4 * k;
      }
      const dx = tb.x - this.lensPos.x, dy = tb.y - this.lensPos.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const m = d < LENS.magnifyRadius ? Math.pow(1 - d / LENS.magnifyRadius, 2) * this.lensOpacity : 0;
      z += LENS.magnifyLift * m;
      if (hidden.has(i)) sc = 0;
      this.e.set(0, tb.ry, tb.rz);
      this.q.setFromEuler(this.e);
      this.v.set(tb.x, tb.y, z);
      this.s.set(sc, sc, sc);
      this.m4.compose(this.v, this.q, this.s);
      mesh.setMatrixAt(i, this.m4);
      this.c.setRGB(this.dim, this.dim, this.dim).lerp(TILE_TINT, LENS.magnifyTint * m);
      mesh.setColorAt(i, this.c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    // move lifted tiles toward their slots, relative to the camera so they stay in view
    const R = MOTION.M6_result;
    for (const l of this.lifted) {
      const k = clamp01((now - l.start) / R.ms);
      const kk = easeOutBack(k, R.backOvershoot);
      const [sx, sy] = SLOTS[l.slot];
      this.ndcToWorld(sx, sy, LIFT_DIST, this.v, this.camPos);
      l.mesh.position.lerpVectors(l.from, this.v, kk);
      l.mesh.rotation.set(0, -0.18 * (1 - k) + this.pointer.x * 0.06, 0);
      l.mat.emissiveIntensity = 0.22 * smooth(k);
      l.mat.color.setRGB(1, 1, 1).lerp(this.c.setHex(OUTCOME_COLOR[l.outcome]), R.tint * smooth(k));
    }
  }

  private syncLifted(outcomes: Outcome[], now: number) {
    const key = outcomes.join(",");
    if (key === this.liftKey) return;
    this.liftKey = key;
    this.lifted.forEach((l) => { this.scene.remove(l.mesh); l.mat.dispose(); });
    this.lifted = [];
    const used = new Set<number>();
    outcomes.forEach((o, slot) => {
      // pick the wall tile nearest the slot, as seen from the resting camera
      this.ndcToWorld(SLOTS[slot][0], SLOTS[slot][1], CAMERA.pos[2] + 8, this.v, this.camPos);
      let best = -1, bestD = Infinity;
      this.wall.tiles.forEach((t, i) => {
        if (used.has(i)) return;
        const d = (t.x - this.v.x) ** 2 + (t.y - this.v.y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      });
      used.add(best);
      const tb = this.wall.tiles[best];
      const mat = new THREE.MeshStandardMaterial({ map: this.texture, color: 0xffffff, roughness: 0.5, metalness: 0.1,
        emissive: OUTCOME_COLOR[o], emissiveIntensity: 0 });
      const mesh = new THREE.Mesh(this.liftGeo, mat);
      mesh.position.set(tb.x, tb.y, tb.z);
      this.scene.add(mesh);
      this.lifted.push({ mesh, mat, index: best, start: now + slot * MOTION.M6_result.staggerMs, from: new THREE.Vector3(tb.x, tb.y, tb.z), slot, outcome: o });
    });
  }
}
