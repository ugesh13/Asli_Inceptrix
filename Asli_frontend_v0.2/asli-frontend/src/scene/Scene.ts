import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CAMERA, COLORS, MOTION, NOTE, ROSETTE, TIERS, clamp01, damp, smooth, span } from "./config";
import type { SceneState, Tier } from "./config";
import type { Outcome } from "../api/types";
import { CLAIMS, GLYPH_X, makeGlyphs, makePrints, toLocal, type Glyph } from "./prints";
import { lightInStudio } from "./studio";

export interface SceneOptions { tier: Exclude<Tier, "C">; onTierDrop: (to: Tier) => void; onFirstFrame: () => void; }

type StageName = "hero" | "how" | "final" | "result";
/** What the scene should look like right now. Damped every frame, except where scroll drives it directly. */
interface Pose { x: number; y: number; scale: number; rx: number; ry: number; rz: number; open: number; note: number; seal: number; rosette: number; }
const HIDDEN: Pose = { x: 0, y: 0, scale: 0.5, rx: 0, ry: 0, rz: 0, open: 0, note: 0, seal: 0, rosette: 0 };

/** The page behind everything: lilac paper, a soft light, and the dark band of "how it works". Shared by two shaders. */
const PAGE_GLSL = `
  uniform vec3 uDay, uDayGlow, uUv, uUvGlow; uniform vec2 uBand, uSpot; uniform float uAspect, uGlow;
  float dark(vec2 at){ return step(uBand.x, at.y) * step(at.y, uBand.y); }
  vec3 page(vec2 at){
    vec2 d = (at - uSpot) * vec2(uAspect, 1.0);
    float g = exp(-dot(d, d) * 5.0) * uGlow;
    return mix(mix(uDay, uDayGlow, g), mix(uUv, uUvGlow, g * .8), dark(at));
  }`;

const easeOutBack = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

/**
 * "Hold it up to the light": a tip and its record printed on two laminated sheets of glass. Scrolling through the
 * how-it-works section puts it under UV light and pulls the sheets apart. Plain three.js, no React.
 * It draws only while one of its stages is on screen, so the rest of the page costs no GPU time.
 */
export class Scene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
  private tier: Exclude<Tier, "C">;
  private trash: { dispose(): void }[] = [];

  private backdrop!: THREE.ShaderMaterial;
  private rosette!: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private note = new THREE.Group();
  private sheets: THREE.Group[] = [];
  private glass: { mat: THREE.MeshStandardMaterial; studio: { value: number } }[] = [];
  private prints!: Record<"message" | "boxes" | "record" | "mismatch" | "phoneBox", THREE.MeshBasicMaterial>;
  private links: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; a: [number, number]; b: [number, number] }[] = [];
  private scan!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private fibres!: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private seal = new THREE.Group();
  private sealMat!: THREE.MeshStandardMaterial;
  private glyph!: THREE.Texture;
  private key = new THREE.DirectionalLight(0xffffff, 2.2);

  private state: SceneState = "idle";
  private outcomes: Outcome[] = [];
  private pose: Pose = { ...HIDDEN };
  private stage: StageName | null = null;
  private stageAt = 0;
  private pointer = new THREE.Vector2();
  private ptr = new THREE.Vector2();
  private t0 = 0;
  private last = 0;
  private sealSpin = 0;
  private idleDrawn = false;
  private running = false;
  private disposed = false;
  private first = true;
  private guard: number[] = [];
  private seen = 0;
  private slow = 0;
  private ready = false;
  private c1 = new THREE.Color(); private c2 = new THREE.Color();
  private va = new THREE.Vector3(); private vb = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0);

  constructor(private canvas: HTMLCanvasElement, private opts: SceneOptions) {
    this.tier = opts.tier;
    const cfg = TIERS[this.tier];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: cfg.antialias, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cfg.dprCap));
    this.renderer.transmissionResolutionScale = 0.6;
    this.camera.position.z = CAMERA.z;

    this.key.position.set(-4, 6, 7);
    this.scene.add(this.key, new THREE.HemisphereLight(0xffffff, 0xb7a8ff, 1.1));

    void this.build().catch(() => { if (!this.disposed) this.opts.onTierDrop("C"); });
  }

  /** Set-up in short steps with a pause after each, so clicks and scrolling keep working meanwhile. */
  private async build() {
    const pause = () => new Promise<void>((ok) => setTimeout(ok, 16));
    await pause(); if (this.disposed) return;
    this.backdrop = this.makeBackdrop();
    this.rosette = this.makeRosette();
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const tex = makePrints(aniso);
    this.trash.push(...Object.values(tex));
    for (const x of Object.values(tex)) { await pause(); if (this.disposed) return; this.renderer.initTexture(x); }
    const pm = (map: THREE.Texture) => this.keep(new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0 }));
    this.prints = { message: pm(tex.message), boxes: pm(tex.boxes), record: pm(tex.record), mismatch: pm(tex.mismatch), phoneBox: pm(tex.phoneBox) };
    await pause(); if (this.disposed) return;
    this.buildNote();
    this.scan = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(NOTE.w * 1.08, 0.05)),
      this.keep(new THREE.MeshBasicMaterial({ color: COLORS.lime, transparent: true, opacity: 0, depthWrite: false })));
    this.scan.renderOrder = 20;
    this.note.add(this.scan);
    this.fibres = this.makeFibres();
    this.glyph = makeGlyphs();
    this.trash.push(this.glyph);
    await pause(); if (this.disposed) return;
    this.sealMat = this.buildSeal();
    this.scene.add(this.note, this.seal);
    await pause(); if (this.disposed) return;

    this.resize();
    addEventListener("resize", this.resize);
    addEventListener("pointermove", this.onPointer, { passive: true });
    document.addEventListener("visibilitychange", this.onVisibility);
    this.layout(performance.now(), 1000);
    // Build the shaders off the main thread first, so the page never freezes on the first frame.
    await this.renderer.compileAsync(this.scene, this.camera).catch(() => {});
    if (this.disposed) return;
    this.ready = true;
    this.t0 = performance.now();
    this.start();
  }

  // ---------- public API ----------
  setState(s: SceneState, outcomes: Outcome[] = []) { this.state = s; this.outcomes = outcomes; }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    removeEventListener("resize", this.resize);
    removeEventListener("pointermove", this.onPointer);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.trash.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  // ---------- building ----------
  private keep<T extends { dispose(): void }>(d: T): T { this.trash.push(d); return d; }

  /** Page colour. The how-it-works band is painted here too, so the glass can refract its edge. */
  private makeBackdrop() {
    const mat = this.keep(new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        uDay: { value: new THREE.Color(COLORS.day) }, uDayGlow: { value: new THREE.Color(COLORS.dayGlow) },
        uUv: { value: new THREE.Color(COLORS.uv) }, uUvGlow: { value: new THREE.Color(COLORS.uvGlow) },
        uBand: { value: new THREE.Vector2(-9, -9) }, uSpot: { value: new THREE.Vector2(0.7, 0.55) }, uAspect: { value: 1.6 }, uGlow: { value: 0 },
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }",
      fragmentShader: `
        varying vec2 vUv; ${PAGE_GLSL}
        void main(){
          gl_FragColor = vec4(page(vUv), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    const quad = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(2, 2)), mat);
    quad.frustumCulled = false; quad.renderOrder = -10;
    this.scene.add(quad);
    return mat;
  }

  /** Guilloché: the interlaced line-work on banknotes, here as a slowly breathing 3D surface. */
  private makeRosette() {
    const { rings, seg } = ROSETTE[this.tier];
    const pos = new Float32Array(rings * seg * 3);
    const idx = new Uint32Array(rings * seg * 2);
    for (let r = 0, i = 0; r < rings; r++) for (let s = 0; s < seg; s++, i++) {
      pos[i * 3] = (s / seg) * Math.PI * 2; pos[i * 3 + 1] = r / (rings - 1);
      idx[i * 2] = i; idx[i * 2 + 1] = r * seg + ((s + 1) % seg);
    }
    const geo = this.keep(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = this.keep(new THREE.ShaderMaterial({
      uniforms: {
        ...this.backdrop.uniforms, // the same objects, so both shaders always agree on the page behind
        uT: { value: 0 }, uShow: { value: 0 }, uFade: { value: new THREE.Vector3(-9, -8, 1) },
        uA: { value: new THREE.Color(COLORS.magenta) }, uB: { value: new THREE.Color(COLORS.violet) }, uC: { value: new THREE.Color(COLORS.gold) },
        uA2: { value: new THREE.Color(COLORS.lime) }, uB2: { value: new THREE.Color(COLORS.aqua) }, uC2: { value: new THREE.Color(0xff4fd8) },
      },
      vertexShader: `
        uniform float uT; varying float vR; varying float vA; varying vec2 vAt;
        void main(){
          float a = position.x, r = position.y;
          float w = sin(a * 12.0 + r * 9.0 + uT * .35) * .20 + sin(a * 7.0 - r * 14.0 - uT * .22) * .13;
          float rad = .55 + r * 1.75 + w * (.35 + r * .9);
          vec3 p = vec3(cos(a) * rad, sin(a) * rad, sin(a * 5.0 + r * 8.0 + uT * .5) * .22 * r);
          vR = r; vA = a;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          vAt = gl_Position.xy / gl_Position.w * .5 + .5;
        }`,
      fragmentShader: `
        uniform float uShow; uniform vec3 uFade, uA, uB, uC, uA2, uB2, uC2; varying float vR; varying float vA; varying vec2 vAt; ${PAGE_GLSL}
        void main(){
          float k = .5 + .5 * sin(vA * 2.0 + vR * 3.0);
          vec3 day = mix(mix(uA, uB, k), uC, smoothstep(.62, 1.0, vR) * (1.0 - k));
          vec3 uv = mix(mix(uA2, uB2, k), uC2, smoothstep(.45, 1.0, vR) * (1.0 - k));
          float edge = 1.0 - smoothstep(.72, 1.0, vR);
          // opaque on purpose: only opaque things show up, bent, inside the glass
          float clear = mix(uFade.z, 1.0, clamp((vAt.x - uFade.x) / (uFade.y - uFade.x), 0.0, 1.0));
          gl_FragColor = vec4(mix(page(vAt), mix(day, uv, dark(vAt)), uShow * (.18 + .55 * edge) * clear), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    const mesh = new THREE.LineSegments(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  private buildNote() {
    const A = this.tier === "A";
    const box = this.keep(new RoundedBoxGeometry(NOTE.w, NOTE.h, NOTE.d, A ? 5 : 3, NOTE.d / 2 - 0.002));
    const face = this.keep(new THREE.PlaneGeometry(NOTE.w, NOTE.h));
    const on: (keyof Scene["prints"])[][] = [["record", "mismatch"], ["boxes", "phoneBox", "message"]];
    on.forEach((names, i) => {
      const g = new THREE.Group();
      const mat = A
        ? this.keep(new THREE.MeshPhysicalMaterial({
            color: 0xffffff, roughness: 0.06, transmission: 1, thickness: 0.55, ior: 1.32, dispersion: 2.5,
            iridescence: 0.75, iridescenceIOR: 1.3, iridescenceThicknessMinimum: 140, iridescenceThicknessMaximum: 420, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false,
          }))
        : this.keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.3, depthWrite: false }));
      const m = new THREE.Mesh(box, mat);
      m.renderOrder = i;
      g.add(m);
      names.forEach((n, k) => {
        const p = new THREE.Mesh(face, this.prints[n]);
        p.position.z = NOTE.d / 2 + 0.004 + k * 0.002;
        p.renderOrder = 10 + i;
        g.add(p);
      });
      this.glass.push({ mat, studio: lightInStudio(mat, 0) });
      this.sheets.push(g);
      this.note.add(g);
    });
    // one thread of light per claim, from the message sheet back to its field on the record sheet
    const rod = this.keep(new THREE.CylinderGeometry(0.011, 0.011, 1, 6));
    CLAIMS.forEach((c) => {
      const mat = this.keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      const mesh = new THREE.Mesh(rod, mat);
      mesh.renderOrder = 9;
      this.note.add(mesh);
      this.links.push({ mesh, mat, a: toLocal(c.msg, NOTE.w, NOTE.h, 1), b: toLocal(c.rec, NOTE.w, NOTE.h, 0) });
    });
  }

  /** Security fibres: invisible in daylight, glowing under UV. */
  private makeFibres() {
    const n = 70, p = new Float32Array(n * 6), col = new Float32Array(n * 6);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pal = [COLORS.lime, COLORS.aqua, 0xff4fd8].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) {
      const x = (rnd() - 0.5) * NOTE.w * 0.94, y = (rnd() - 0.5) * NOTE.h * 0.9, a = rnd() * 6.28, l = 0.03 + rnd() * 0.05, c = pal[i % 3];
      p.set([x, y, 0, x + Math.cos(a) * l, y + Math.sin(a) * l, 0], i * 6);
      col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
    }
    const g = this.keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const l = new THREE.LineSegments(g, this.keep(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false })));
    l.position.z = NOTE.d / 2 + 0.003; l.renderOrder = 12;
    this.sheets[1].add(l);
    return l;
  }

  /** A scalloped foil seal. Gold with a question mark until something has been checked. */
  private buildSeal() {
    const shape = new THREE.Shape();
    const N = 180, teeth = 22;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, r = 0.5 + Math.cos(a * teeth) * 0.022;
      if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const mat = this.keep(new THREE.MeshStandardMaterial({ color: COLORS.foil, metalness: 0.78, roughness: 0.3 }));
    lightInStudio(mat, 1.05);
    const body = new THREE.Mesh(this.keep(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 3, curveSegments: 6 })), mat);
    const ring = new THREE.Mesh(this.keep(new THREE.TorusGeometry(0.385, 0.014, 8, 72)), mat);
    ring.position.z = 0.1;
    const dark = this.keep(new THREE.MeshStandardMaterial({ color: COLORS.ink, roughness: 0.55, metalness: 0.2 }));
    lightInStudio(dark, 0.25);
    const dish = new THREE.Mesh(this.keep(new THREE.CircleGeometry(0.375, 48)), dark);
    dish.position.z = 0.096;
    const g = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(0.46, 0.46)), this.keep(new THREE.MeshBasicMaterial({ map: this.glyph, transparent: true, depthWrite: false })));
    g.position.z = 0.105; g.renderOrder = 30;
    this.seal.add(body, ring, dish, g);
    return mat;
  }

  // ---------- events ----------
  private resize = () => {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.backdrop.uniforms.uAspect.value = w / h;
    this.idleDrawn = false;
  };
  private onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "touch") this.pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  };
  private onVisibility = () => { if (document.hidden) this.stop(); else this.start(); };
  private start() {
    if (this.running || this.disposed || !this.ready) return;
    this.running = true;
    this.last = performance.now();
    this.renderer.setAnimationLoop(this.loop);
  }
  private stop() { this.running = false; this.renderer.setAnimationLoop(null); }

  // ---------- frame loop ----------
  private loop = () => {
    const now = performance.now(), dt = now - this.last;
    this.last = now;
    const active = this.layout(now, dt);
    if (!active && this.idleDrawn) return; // nothing of ours on screen: the last plain frame stays up
    this.renderer.render(this.scene, this.camera);
    this.idleDrawn = !active;
    if (this.first) { this.first = false; this.opts.onFirstFrame(); }
    if (active) this.runGuard(dt);
  };

  private runGuard(dt: number) {
    const G = TIERS.guard;
    // Far too slow for this device: go straight to the still picture instead of measuring for longer.
    if (this.seen > 2 && this.seen < G.warmup && dt > G.hopelessMs) { if (++this.slow >= 4) { this.opts.onTierDrop("C"); return; } }
    if (++this.seen < G.warmup || this.guard.length >= G.sampleFrames) return;
    this.guard.push(dt);
    if (this.guard.length < G.sampleFrames) return;
    const mid = [...this.guard].sort((a, b) => a - b)[G.sampleFrames >> 1];
    if (mid > (this.tier === "A" ? G.downgradeAms : G.downgradeBms)) this.opts.onTierDrop(this.tier === "A" ? "B" : "C");
  }

  /** Finds the stage on screen, works out the pose from its rectangle and the scroll, applies it. */
  private layout(now: number, dt: number): boolean {
    const vh = innerHeight, vw = innerWidth;
    let best: StageName | null = null, bestVis = 0, rect: DOMRect | null = null;
    document.querySelectorAll<HTMLElement>("[data-stage]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const vis = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      if (r.width > 0 && vis > bestVis) { bestVis = vis; best = el.dataset.stage as StageName; rect = r; }
    });
    const how = document.getElementById("how")?.getBoundingClientRect();
    const bandOn = !!how && how.top < vh && how.bottom > 0;
    (this.backdrop.uniforms.uBand.value as THREE.Vector2).set(bandOn ? 1 - how!.bottom / vh : -9, bandOn ? 1 - how!.top / vh : -9);
    if (!best || !rect) { this.stage = null; this.note.visible = this.seal.visible = this.rosette.visible = false; this.backdrop.uniforms.uGlow.value = 0; return bandOn; }

    const r = rect as DOMRect, stage = best as StageName;
    const uv = stage === "how" ? 1 : 0;
    const howP = how ? clamp01(-how.top / Math.max(1, how.height - vh)) : 0;
    const perPx = (2 * CAMERA.z * Math.tan(THREE.MathUtils.degToRad(CAMERA.fov / 2))) / vh;
    const wide = vw >= 1024;
    const fit = Math.min(r.width / NOTE.w, r.height / (NOTE.h * 1.25)) * perPx;
    const cx = (r.left + r.width / 2 - vw / 2) * perPx, cy = (vh / 2 - (r.top + r.height / 2)) * perPx;
    const t = now / 1000;
    const out = clamp01(-r.top / vh); // how far the hero has scrolled away
    const want: Pose = { ...HIDDEN, x: cx, y: cy };
    if (stage === "hero") {
      Object.assign(want, { scale: fit * 0.86, rx: -0.12 - out * 0.5, ry: -0.42 + out * 0.9, rz: 0.07, open: 0.05 + out * 0.3, note: 1, seal: 1, rosette: 1 });
    } else if (stage === "how") {
      const open = span(howP, 0.12, 0.5);
      Object.assign(want, { scale: fit * (0.92 - open * (wide ? 0.2 : 0.08)), rx: 0.1 + open * 0.16, ry: -0.12 - open * 0.62 + span(howP, 0.8, 1) * 0.2, rz: 0, open, note: 1, seal: span(howP, 0.7, 0.82), rosette: 0.4 });
      if (!wide) want.y += span(howP, 0.7, 0.82) * fit * NOTE.h * 0.19; // makes room for the seal above the words
    } else if (stage === "final") {
      Object.assign(want, { scale: fit * 0.84, rx: -0.1, ry: 0.4, rz: -0.06, open: 0.02, note: 1, seal: 1, rosette: 1 });
    } else {
      Object.assign(want, { scale: Math.min(r.width, r.height) * perPx * 0.86, seal: 1 });
    }

    // new stage: jump there, then ease; same stage: follow scroll at once, ease only the turning
    if (this.stage !== stage) { this.stage = stage; this.stageAt = now; this.pose = { ...want }; this.sealSpin = stage === "result" ? Math.PI * 2 : this.sealSpin; }
    const k = damp(MOTION.poseF, dt), P = this.pose;
    for (const key of ["rx", "ry", "rz", "open", "scale", "seal", "note", "rosette"] as const) P[key] += (want[key] - P[key]) * k;
    P.x = want.x; P.y = want.y;
    this.ptr.lerp(this.pointer, damp(MOTION.pointer.f, dt));
    const intro = stage === "hero" && this.t0 ? easeOutBack(clamp01((now - this.t0) / MOTION.introMs)) : 1;
    const introSpin = stage === "hero" && this.t0 ? Math.pow(1 - clamp01((now - this.t0) / MOTION.introMs), 3) * 1.6 : 0;

    // ---- note ----
    this.note.visible = P.note > 0.02;
    this.note.position.set(P.x, P.y + Math.sin(t * 0.9) * 0.035, 0);
    this.note.rotation.set(P.rx + this.ptr.y * MOTION.pointer.rx, P.ry + this.ptr.x * MOTION.pointer.ry + introSpin + Math.sin(t * 0.5) * 0.03, P.rz);
    this.note.scale.setScalar(Math.max(0.001, P.scale * P.note * (0.7 + 0.3 * intro)));
    const gap = NOTE.gapClosed + (NOTE.gapOpen - NOTE.gapClosed) * P.open;
    this.sheets.forEach((s, i) => { s.position.z = (i ? 1 : -1) * gap; });

    const read = stage === "how" ? span(howP, 0.0, 0.1) : 0;
    const link = stage === "how" ? span(howP, 0.42, 0.64) : 0;
    const bad = stage === "how" ? span(howP, 0.66, 0.76) : 0;
    const far = smooth((P.open - 0.35) / 0.4); // back sheets are only legible once they have moved apart
    this.c1.set(uv ? COLORS.uvInk : COLORS.ink);
    this.prints.message.color.copy(this.c1); this.prints.message.opacity = uv ? 0.95 : 0.92;
    this.prints.record.color.copy(this.c1); this.prints.record.opacity = far * 0.95;
    this.prints.boxes.color.set(uv ? COLORS.lime : COLORS.violet); this.prints.boxes.opacity = read * uv;
    this.prints.phoneBox.color.set(COLORS.lime).lerp(this.c2.set(COLORS.hot), bad); this.prints.phoneBox.opacity = this.prints.boxes.opacity;
    this.prints.mismatch.color.set(COLORS.uvInk).lerp(this.c2.set(COLORS.hot), bad); this.prints.mismatch.opacity = far;
    this.fibres.material.opacity = uv * 0.9;
    this.glass.forEach(({ mat, studio }) => { studio.value = uv ? 0.22 : this.tier === "A" ? 0.55 : 0.9; mat.color.set(uv ? 0xcfc4ff : 0xffffff); if (this.tier === "B") mat.opacity = uv ? 0.1 : 0.34; });
    this.key.intensity = uv ? 0.5 : 2.2;

    this.links.forEach((l, i) => {
      const p = clamp01(link * 1.5 - i * 0.25);
      l.mesh.visible = p > 0.001;
      if (!l.mesh.visible) return;
      this.va.set(l.a[0], l.a[1], gap + NOTE.d); this.vb.set(l.b[0], l.b[1], -gap + NOTE.d);
      this.vb.lerpVectors(this.va, this.vb, p);
      const len = this.va.distanceTo(this.vb);
      l.mesh.position.lerpVectors(this.va, this.vb, 0.5);
      l.mesh.scale.set(1, Math.max(0.001, len), 1);
      l.mesh.quaternion.setFromUnitVectors(this.up, this.vb.sub(this.va).normalize());
      l.mat.opacity = 0.95;
      l.mat.color.set(COLORS.lime); if (i === 2) l.mat.color.lerp(this.c2.set(COLORS.hot), bad);
    });

    const scanning = this.state === "loading" || (stage === "how" && howP > 0.005 && howP < 0.14);
    const sp = this.state === "loading" ? (now % MOTION.scanMs) / MOTION.scanMs : clamp01(howP / 0.13);
    this.scan.position.set(0, NOTE.h * (0.5 - sp), gap + 0.08);
    this.scan.material.opacity += ((scanning ? 0.85 : 0) - this.scan.material.opacity) * damp(0.2, dt);

    // ---- seal ----
    const worst: Glyph = this.outcomes.includes("warning") ? "warning" : this.outcomes.length && !this.outcomes.includes("cant_confirm") ? "match" : "unknown";
    const g: Glyph = stage === "how" ? "warning" : this.state === "result" || stage === "result" ? worst : "unknown";
    this.glyph.offset.x = GLYPH_X[g];
    const tone = stage === "how" ? COLORS.hot : stage === "result" ? COLORS[g] : COLORS.foil;
    this.sealMat.color.set(tone);
    this.seal.visible = P.seal > 0.02;
    this.sealSpin += ((this.state === "loading" ? this.sealSpin + 1 : 0) - this.sealSpin) * damp(0.07, dt);
    if (stage === "result") {
      const s = easeOutBack(clamp01((now - this.stageAt) / 700));
      this.seal.position.set(P.x, P.y, 0.4);
      this.seal.scale.setScalar(Math.max(0.001, P.scale * s));
      this.seal.rotation.set(this.ptr.y * 0.3, this.ptr.x * 0.5 + this.sealSpin + Math.sin(t * 0.8) * 0.18, 0);
    } else {
      this.va.set(NOTE.w * 0.4, -NOTE.h * 0.4, gap + 0.16).applyEuler(this.note.rotation).multiplyScalar(this.note.scale.x).add(this.note.position);
      this.seal.position.copy(this.va);
      this.seal.rotation.set(this.note.rotation.x, this.note.rotation.y + this.sealSpin + Math.sin(t * 0.7) * 0.12, 0.12);
      this.seal.scale.setScalar(Math.max(0.001, this.note.scale.x * (1.02 + (1 - P.seal) * 1.4) * P.seal));
    }

    // ---- rosette and light ----
    const u = this.rosette.material.uniforms;
    this.rosette.visible = P.rosette > 0.02;
    u.uT.value = t; u.uShow.value = P.rosette * clamp01(intro);
    // keep the lines faint where they pass behind words, so those stay easy to read (0 = left edge, 1 = right edge)
    const f = u.uFade.value as THREE.Vector3;
    if (wide && stage === "hero") f.set(0.51, 0.65, 0.3); else if (wide && stage === "final") f.set(0.52, 0.4, 0.3); else f.set(8, 9, stage === "how" || wide ? 1 : 0.38);
    this.rosette.position.set(P.x, P.y, -1.6 - P.open * 1.6);
    this.rosette.rotation.set(this.ptr.y * 0.12, this.ptr.x * 0.16, t * 0.03 + (stage === "how" ? howP * 1.4 : out));
    this.rosette.scale.setScalar(Math.max(0.001, fit * 1.02));
    (this.backdrop.uniforms.uSpot.value as THREE.Vector2).set((r.left + r.width / 2) / vw, 1 - (r.top + r.height / 2) / vh);
    this.backdrop.uniforms.uGlow.value = P.rosette;
    return true;
  }
}
