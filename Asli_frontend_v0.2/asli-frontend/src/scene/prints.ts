import * as THREE from "three";

/**
 * What is printed on the two glass sheets. Drawn in white on transparent, then tinted by the
 * material so the same artwork works in daylight and under UV. The text is the "warning" example from
 * views/labels.ts and the matching row of the made-up SEBI sample list, so the picture is true.
 */
const W = 1280, H = 768;
const FONT = "'Anek Latin', system-ui, sans-serif";

/** Canvas-pixel position of each claim on the message sheet and of its field on the record sheet. */
export const CLAIMS = [
  { id: "name", msg: [92, 196, 660], rec: [660, 226, 520] },
  { id: "reg", msg: [92, 292, 420], rec: [660, 354, 520] },
  { id: "phone", msg: [92, 580, 470], rec: [660, 482, 520] },
] as const;
const BOX_H = 74;

/** A point on a claim box in note-local units; `at` runs from its left edge (0) to its right edge (1). */
export const toLocal = (box: readonly [number, number, number], w: number, h: number, at: number): [number, number] =>
  [((box[0] + box[2] * at) / W - 0.5) * w, (0.5 - (box[1] + BOX_H / 2) / H) * h];

function sheet(draw: (g: CanvasRenderingContext2D) => void, maxAniso: number) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = g.strokeStyle = "#fff";
  g.textBaseline = "middle";
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, maxAniso);
  return t;
}
const text = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, weight = 600, alpha = 1) => {
  g.globalAlpha = alpha; g.font = `${weight} ${size}px ${FONT}`; g.fillText(s, x, y); g.globalAlpha = 1;
};
/** Engraved border: two sine waves out of phase, the way banknote edges are cut. */
function engraved(g: CanvasRenderingContext2D, alpha: number) {
  g.globalAlpha = alpha; g.lineWidth = 1.6;
  for (const y0 of [40, H - 40]) for (let k = 0; k < 5; k++) {
    g.beginPath();
    for (let x = 40; x <= W - 40; x += 6) g.lineTo(x, y0 + Math.sin(x / 26 + k * 1.25) * 13);
    g.stroke();
  }
  g.globalAlpha = 1;
}

export function makePrints(aniso: number) {
  const message = sheet((g) => {
    engraved(g, 0.55);
    text(g, "Forwarded message, sample", 92, 124, 34, 500, 0.75);
    text(g, "Kiran Mehta Research", 110, 233, 62, 800);
    text(g, "INH990000201", 110, 329, 56, 700);
    text(g, "Buy NSE: SMPLPOWER today.", 110, 430, 52, 600);
    text(g, "Guaranteed 40% returns.", 110, 508, 52, 600);
    text(g, "Call 98765 43210", 110, 617, 56, 700);
  }, aniso);
  const boxes = sheet((g) => {
    CLAIMS.forEach((c, i) => {
      if (i === 2) return;
      g.globalAlpha = 0.22; g.beginPath(); g.roundRect(c.msg[0], c.msg[1], c.msg[2], BOX_H, 16); g.fill();
      g.globalAlpha = 1; g.lineWidth = 5; g.stroke();
    });
  }, aniso);
  const record = sheet((g) => {
    engraved(g, 0.4);
    text(g, "SEBI register, sample row", 660, 150, 34, 500, 0.75);
    text(g, "Kiran Mehta Research", 680, 263, 52, 700);
    text(g, "INH990000201", 680, 391, 52, 700);
    g.lineWidth = 2; g.globalAlpha = 0.4;
    for (const y of [322, 450, 578]) { g.beginPath(); g.moveTo(660, y); g.lineTo(1180, y); g.stroke(); }
    g.globalAlpha = 1;
  }, aniso);
  const mismatch = sheet((g) => {
    const [x, y, w] = CLAIMS[2].rec;
    g.globalAlpha = 0.2; g.beginPath(); g.roundRect(x, y, w, BOX_H, 16); g.fill();
    g.globalAlpha = 1; g.lineWidth = 6; g.stroke();
    text(g, "99900 00201", x + 20, y + BOX_H / 2, 52, 800);
  }, aniso);
  const phoneBox = sheet((g) => {
    const [x, y, w] = CLAIMS[2].msg;
    g.globalAlpha = 0.2; g.beginPath(); g.roundRect(x, y, w, BOX_H, 16); g.fill();
    g.globalAlpha = 1; g.lineWidth = 6; g.stroke();
  }, aniso);
  return { message, boxes, record, mismatch, phoneBox };
}

export type Glyph = "match" | "warning" | "unknown";
/** Three symbols side by side; the seal picks one by shifting the texture. */
export function makeGlyphs(): THREE.CanvasTexture {
  const S = 256, c = document.createElement("canvas");
  c.width = S * 3; c.height = S;
  const g = c.getContext("2d")!;
  g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 30; g.lineCap = g.lineJoin = "round";
  g.beginPath(); g.moveTo(66, 134); g.lineTo(110, 178); g.lineTo(192, 84); g.stroke();
  g.beginPath(); g.moveTo(S + 128, 56); g.lineTo(S + 128, 144); g.stroke();
  g.beginPath(); g.arc(S + 128, 198, 18, 0, 7); g.fill();
  g.font = `800 220px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", S * 2 + 128, 142);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / 3, 1);
  return t;
}
export const GLYPH_X: Record<Glyph, number> = { match: 0, warning: 1 / 3, unknown: 2 / 3 };
