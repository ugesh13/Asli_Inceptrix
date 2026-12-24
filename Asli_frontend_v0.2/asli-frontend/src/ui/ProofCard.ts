import type { CheckResponse } from "../api/types";
import { inLang } from "../api/hindi";
import { STRINGS, type Lang } from "../i18n";
import { saveBlob } from "../views/download";
import { TONE, fmtDate, headTone, headline, type Tone } from "../views/labels";
import { listsUsed } from "../views/share";

const W = 1080, EDGE = 40, PAD = 96, INNER = W - PAD * 2;
const INK = "#1d1447", MUTED = "#51487a", HAIR = "#cfc7ea";
const COLOR: Record<Tone, string> = { match: "#005a78", warning: "#b0102f", unknown: "#7d4700" };
/** The same shapes as ui/Icon.tsx, on a 20-unit grid. */
const SHAPE: Record<Tone, string> = {
  match: "M18 10a8 8 0 11-16 0 8 8 0 0116 0zM6.5 10.2l2.4 2.4 4.8-5",
  warning: "M10 2.5l8 14H2zM10 8v4M10 14.4v.1",
  unknown: "M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7.8 7.6a2.3 2.3 0 114 1.6c-.9.6-1.8 1.1-1.8 2.3M10 14.2v.1",
};

/** Draws the card from top to bottom and returns where it ends. Called once to measure and once to paint. */
function draw(g: CanvasRenderingContext2D, res: CheckResponse, lang: Lang, at: string): number {
  const S = STRINGS[lang], say = (s: string) => inLang(s, lang);
  let y = EDGE + 92;
  const text = (s: string, size: number, weight = 400, color = INK, lead = 1.4, x = PAD, width = INNER) => {
    g.font = `${weight} ${size}px "Anek Latin", "Nirmala UI", "Noto Sans Devanagari", "Kohinoor Devanagari", system-ui, sans-serif`;
    g.fillStyle = color;
    let line = "";
    const flush = () => { if (line) { y += size * lead; g.fillText(line, x, y - size * (lead - 1) * 0.5); line = ""; } };
    for (const word of s.split(/\s+/)) {
      if (g.measureText(line ? `${line} ${word}` : word).width <= width) { line = line ? `${line} ${word}` : word; continue; }
      flush();
      for (const ch of word) { if (g.measureText(line + ch).width > width) flush(); line += ch; } // a single word wider than the card
    }
    flush();
  };
  const icon = (tone: Tone, x: number, top: number, size: number, color = COLOR[tone]) => {
    g.save(); g.translate(x, top); g.scale(size / 20, size / 20);
    g.strokeStyle = color; g.lineWidth = 1.7; g.lineCap = g.lineJoin = "round";
    g.stroke(new Path2D(SHAPE[tone])); g.restore();
  };
  const rule = (gap: number) => { y += gap; g.fillStyle = HAIR; g.fillRect(PAD, y, INNER, 2); y += gap; };

  text(S.shareHead(fmtDate(at, lang)), 30, 600, MUTED);
  y += 26;
  const worded = !!res.wording?.length, tone = headTone(res.verdict, worded);
  icon(tone, PAD, y + 8, 84);
  text(headline(res.verdict, worded, S), 84, 800, COLOR[tone], 1.15, PAD + 108, INNER - 108);
  y += 14;
  text(say(res.summary), 36, 500);
  for (const c of res.contradictions ?? []) { y += 8; text(say(c), 32, 600, COLOR.warning); }
  if (!worded && res.results.some((r) => r.outcome === "match")) { y += 10; text(S.safetyLine, 32, 700); }

  for (const r of res.results) {
    rule(30);
    const t = TONE[r.outcome], color = worded && t === "match" ? INK : COLOR[t]; // no match colour beside a warning
    icon(t, PAD, y + 4, 40, color);
    text(`${S.outcomeWord[r.outcome]}: ${S.claimType[r.claim_type]}`, 34, 700, color, 1.4, PAD + 56, INNER - 56);
    // Contact details in the message are the sender's: we don't help to pass them on.
    if (r.claim_type !== "contact_details") text(r.claimed, 34, 700, INK, 1.4, PAD + 56, INNER - 56);
    text(say(r.explanation), 30, 400, INK, 1.4, PAD + 56, INNER - 56);
    text(`${S.doesNotProve} ${say(r.limits)}`, 27, 400, MUTED, 1.4, PAD + 56, INNER - 56);
  }

  if (res.wording?.length) {
    rule(30);
    icon("warning", PAD, y + 4, 40);
    text(S.wordingTitle(res.wording.length), 34, 700, COLOR.warning, 1.4, PAD + 56, INNER - 56);
    for (const w of res.wording) { y += 6; text(say(w.reason), 30, 400, INK, 1.4, PAD + 56, INNER - 56); }
  }

  rule(34);
  const lists = listsUsed(res, lang);
  if (lists.length) text(`${S.shareLists}: ${lists.join("; ")}`, 28, 600, res.data_notice ? COLOR.unknown : INK);
  if (res.data_notice) { y += 6; text(say(res.data_notice), 27, 400, COLOR.unknown); }
  y += 10;
  text(say(res.disclaimer), 26, 400, MUTED);
  y += 18;
  text(`${S.shareYours} ${location.host}`, 30, 700);
  return y + 64 + EDGE;
}

/** Lilac paper and one printed sheet with the engraved band the site uses. */
function paper(g: CanvasRenderingContext2D, height: number) {
  g.fillStyle = "#dad5f0"; g.fillRect(0, 0, W, height);
  g.fillStyle = "#fbfaff"; g.strokeStyle = HAIR; g.lineWidth = 2;
  g.beginPath(); g.roundRect(EDGE, EDGE, W - EDGE * 2, height - EDGE * 2, 16); g.fill(); g.stroke();
  g.strokeStyle = "#b3a9db"; g.lineWidth = 1.6;
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    for (let x = PAD; x <= W - PAD; x += 4) g.lineTo(x, EDGE + 48 + Math.sin((x / 104) * Math.PI * 2 + k * 1.25) * 15);
    g.stroke();
  }
}

/** Saves the result as a picture people can forward. Throws when the browser can't make one. */
export async function saveProofCard(res: CheckResponse, lang: Lang, at: string) {
  await document.fonts?.load("800 84px 'Anek Latin'");
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  const height = Math.ceil(draw(g, res, lang, at));
  canvas.width = W; canvas.height = height; // this also wipes the measuring pass
  paper(g, height);
  draw(g, res, lang, at);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
  if (!blob) throw new Error("no image");
  saveBlob(blob, `asli-${res.wording?.length ? "warning-signs" : res.verdict.replace(/_/g, "-")}.png`);
}
