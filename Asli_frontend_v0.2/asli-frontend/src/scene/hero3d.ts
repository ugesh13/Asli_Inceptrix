import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { COLORS } from "./config";
import type { Tier } from "./config";

/**
 * v3 hero set-piece: a glass orb with a glowing core, two tilted orbit rings, three orbiting
 * "evidence cards" and a field of drifting dust. Plain three.js, no React. See DESIGN.md section 12.
 */

const VIOLET = 0x8b7cff;

function softDot(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,.45)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

type Glyph = "tick" | "bang" | "q";

/** An evidence card drawn on a canvas: icon chip, claim, outcome word and two skeleton lines. */
function cardTexture(color: string, glyph: Glyph, claim: string, word: string): THREE.CanvasTexture {
  const W = 640, H = 340;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  };
  rr(6, 6, W - 12, H - 12, 36);
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "rgba(30,62,98,.94)"); bg.addColorStop(1, "rgba(12,28,48,.94)");
  g.fillStyle = bg; g.fill();
  g.lineWidth = 3; g.strokeStyle = "rgba(160,190,220,.38)"; g.stroke();
  // top sheen
  const sh = g.createLinearGradient(0, 0, 0, 120);
  sh.addColorStop(0, "rgba(255,255,255,.16)"); sh.addColorStop(1, "rgba(255,255,255,0)");
  rr(6, 6, W - 12, 120, 36); g.fillStyle = sh; g.fill();
  // icon chip
  g.beginPath(); g.arc(98, 112, 46, 0, Math.PI * 2);
  g.fillStyle = color + "33"; g.fill(); g.lineWidth = 5; g.strokeStyle = color; g.stroke();
  g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = color; g.fillStyle = color;
  if (glyph === "tick") { g.beginPath(); g.moveTo(78, 114); g.lineTo(94, 130); g.lineTo(122, 94); g.stroke(); }
  if (glyph === "bang") { g.beginPath(); g.moveTo(98, 88); g.lineTo(98, 118); g.stroke(); g.beginPath(); g.arc(98, 137, 5, 0, Math.PI * 2); g.fill(); }
  if (glyph === "q") { g.font = "800 62px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", 98, 116); }
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = "rgba(160,185,210,.95)"; g.font = "600 30px 'Schibsted Grotesk Variable', system-ui, sans-serif";
  g.fillText(claim, 170, 100);
  g.fillStyle = color; g.font = "800 50px 'Schibsted Grotesk Variable', system-ui, sans-serif";
  g.fillText(word, 170, 152);
  g.fillStyle = "rgba(120,160,200,.3)";
  rr(48, 214, 400, 20, 10); g.fill();
  rr(48, 254, 300, 20, 10); g.fill();
  rr(W - 190, 232, 142, 44, 22); g.fillStyle = color + "26"; g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const CARD_DEFS: { color: string; glyph: Glyph; claim: string; word: string }[] = [
  { color: "#5CE1F5", glyph: "tick", claim: "SEBI registration no.", word: "Records match" },
  { color: "#FF5C6C", glyph: "bang", claim: "Phone number", word: "Warning sign" },
  { color: "#F5B63A", glyph: "q", claim: "Share named in tip", word: "Can't confirm" },
];

export function makeHero(tier: Exclude<Tier, "C">, renderer: THREE.WebGLRenderer) {
  const A = tier === "A";
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(d: T): T => { disposables.push(d); return d; };

  // procedural environment so glass and metal have something to reflect (only used by the orb materials)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  const envRT = pmrem.fromScene(envScene, 0.04);
  track(envRT); track(pmrem);
  envScene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  const env = envRT.texture;

  // glowing core (seen through the glass shell)
  const coreGeo = track(new THREE.IcosahedronGeometry(0.62, 2));
  const coreMat = track(new THREE.MeshBasicMaterial({ color: COLORS.match }));
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  // glass shell
  const shellGeo = track(new THREE.IcosahedronGeometry(1.18, A ? 5 : 3));
  const shellMat: THREE.Material = A
    ? track(new THREE.MeshPhysicalMaterial({
        color: 0xbfeeff, metalness: 0, roughness: 0.04, transmission: 1, thickness: 1.4, ior: 1.45,
        iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 720,
        clearcoat: 1, clearcoatRoughness: 0.05, envMap: env, envMapIntensity: 1.5, attenuationColor: new THREE.Color(0x9fe0ff), attenuationDistance: 6,
      }))
    : track(new THREE.MeshStandardMaterial({ color: 0x9fe4ff, metalness: 0.55, roughness: 0.12, transparent: true, opacity: 0.42, envMap: env, envMapIntensity: 1.4 }));
  const shell = new THREE.Mesh(shellGeo, shellMat);
  group.add(shell);

  // wireframe cage
  const wireGeo = track(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.62, 1)));
  const wireMat = track(new THREE.LineBasicMaterial({ color: COLORS.match, transparent: true, opacity: 0.28 }));
  const wire = new THREE.LineSegments(wireGeo, wireMat);
  group.add(wire);

  // two orbit rings with a bright bead riding each
  const rings: { pivot: THREE.Group; speed: number; bead: THREE.Mesh }[] = [];
  const ringMats: THREE.MeshBasicMaterial[] = [];
  [{ r: 2.05, tilt: [1.15, 0.25], speed: 0.45, col: COLORS.match }, { r: 2.5, tilt: [-0.55, 0.6], speed: -0.3, col: VIOLET }].forEach((d) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(d.tilt[0], d.tilt[1], 0);
    const rg = track(new THREE.TorusGeometry(d.r, 0.011, 8, 160));
    const rm = track(new THREE.MeshBasicMaterial({ color: d.col, transparent: true, opacity: 0.55 }));
    ringMats.push(rm);
    pivot.add(new THREE.Mesh(rg, rm));
    const bg = track(new THREE.SphereGeometry(0.06, 16, 16));
    const bm = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const bead = new THREE.Mesh(bg, bm);
    pivot.add(bead);
    group.add(pivot);
    rings.push({ pivot, speed: d.speed, bead });
    (bead.userData as { r: number }).r = d.r;
  });

  // coloured lights so the shell picks up cyan and violet
  const l1 = new THREE.PointLight(COLORS.match, A ? 26 : 14, 12, 1.6); l1.position.set(-2.4, 1.6, 2.2);
  const l2 = new THREE.PointLight(VIOLET, A ? 22 : 12, 12, 1.6); l2.position.set(2.6, -1.4, 1.8);
  group.add(l1, l2);

  // evidence cards, orbiting
  const cards: { mesh: THREE.Mesh; glow: THREE.Mesh; a0: number; speed: number; bob: number }[] = [];
  const dot = track(softDot());
  CARD_DEFS.forEach((d, i) => {
    const tex = track(cardTexture(d.color, d.glyph, d.claim, d.word));
    const geo = track(new THREE.PlaneGeometry(1.7, 0.9));
    const mat = track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, depthWrite: false }));
    const mesh = new THREE.Mesh(geo, mat);
    const gg = track(new THREE.PlaneGeometry(2.7, 1.9));
    const gm = track(new THREE.MeshBasicMaterial({ map: dot, color: d.color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    const glow = new THREE.Mesh(gg, gm);
    group.add(glow, mesh);
    cards.push({ mesh, glow, a0: (i / CARD_DEFS.length) * Math.PI * 2 + 0.6, speed: 0.22 + i * 0.03, bob: i * 1.7 });
  });

  // dust
  const N = A ? 700 : 260;
  const pos = new Float32Array(N * 3);
  let s = 11;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N; i++) { pos[i * 3] = (rnd() - 0.5) * 30; pos[i * 3 + 1] = (rnd() - 0.5) * 18; pos[i * 3 + 2] = -14 + rnd() * 20; }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dustMat = track(new THREE.PointsMaterial({ map: dot, color: 0x7fa8d0, size: 0.16, sizeAttenuation: true, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending }));
  const dust = new THREE.Points(dustGeo, dustMat);

  const tint = new THREE.Color(COLORS.match);
  const tintTarget = new THREE.Color(COLORS.match);
  let boost = 1, boostTarget = 1;

  return {
    group, dust,
    setMood(hex: number, spin: number) { tintTarget.setHex(hex); boostTarget = spin; },
    update(timeMs: number, dtMs: number, ptr: THREE.Vector2, cam: THREE.Camera) {
      const k = 1 - Math.pow(0.001, dtMs / 1000);
      boost += (boostTarget - boost) * k * 0.6;
      tint.lerp(tintTarget, k * 0.5);
      const t = timeMs * 0.001;
      const sp = dtMs * 0.001 * boost;
      core.rotation.y += sp * 0.5; core.rotation.x += sp * 0.3;
      core.scale.setScalar(1 + Math.sin(t * 1.6) * 0.05);
      coreMat.color.copy(tint);
      shell.rotation.y -= sp * 0.12; shell.rotation.z += sp * 0.05;
      wire.rotation.y += sp * 0.18; wire.rotation.x -= sp * 0.09;
      ringMats[0].color.copy(tint);
      l1.color.copy(tint); wireMat.color.copy(tint);
      rings.forEach((r, i) => {
        r.pivot.rotation.z += r.speed * sp;
        const ang = t * (0.9 + i * 0.4) * boost + i * 2;
        r.bead.position.set(Math.cos(ang) * (r.bead.userData as { r: number }).r, Math.sin(ang) * (r.bead.userData as { r: number }).r, 0);
      });
      cards.forEach((c, i) => {
        const a = c.a0 + t * c.speed * boost;
        const R = 2.2 + i * 0.1;
        c.mesh.position.set(Math.cos(a) * R, Math.sin(a * 1.3 + c.bob) * 0.55, Math.sin(a) * R * 0.75);
        c.mesh.quaternion.copy(cam.quaternion);
        c.mesh.rotateY(ptr.x * 0.15); c.mesh.rotateX(-ptr.y * 0.1);
        c.glow.position.copy(c.mesh.position); c.glow.position.z -= 0.05;
        c.glow.quaternion.copy(c.mesh.quaternion);
        // cards behind the orb are a little smaller and dimmer (cheap depth cue)
        const front = (Math.sin(a) + 1) / 2;
        const sc = 0.72 + 0.38 * front;
        c.mesh.scale.setScalar(sc); c.glow.scale.setScalar(sc);
        (c.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.45 * front;
        c.mesh.renderOrder = front > 0.5 ? 3 : 0;
      });
      dust.rotation.y = t * 0.012 + ptr.x * 0.04;
      dust.rotation.x = ptr.y * 0.02;
      dust.position.y = Math.sin(t * 0.2) * 0.2;
    },
    dispose() { disposables.forEach((d) => d.dispose()); },
  };
}
