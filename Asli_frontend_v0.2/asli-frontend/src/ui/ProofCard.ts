import type { CheckResponse } from "../api/types";
import { CLAIM_TYPE, OUTCOME_WORD, fmtDate } from "../views/labels";

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number): number {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lineH;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, cy);
    cy += lineH;
  }
  return cy;
}

/** Generate a shareable PNG Proof Card so a user can forward verification + limits before paying. */
export function downloadProofCard(data: CheckResponse) {
  const W = 1200;
  const H = 820;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return;

  // Navy 60-30-10 background
  ctx.fillStyle = "#0a1424";
  ctx.fillRect(0, 0, W, H);

  // Glass-style card frame
  ctx.fillStyle = "#0e2238";
  ctx.strokeStyle = "#2a5680";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(40, 40, W - 80, H - 80, 16);
  ctx.fill();
  ctx.stroke();

  // Header
  ctx.fillStyle = "#e6eef7";
  ctx.font = "800 32px system-ui, -apple-system, sans-serif";
  ctx.fillText("Asli — Verification Proof Card", 76, 100);

  const nowStr = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  ctx.fillStyle = "#9cb3ca";
  ctx.font = "500 20px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Checked: ${nowStr}`, 76, 134);

  if (data.data_notice) {
    ctx.fillStyle = "#f5b63a";
    ctx.font = "700 18px system-ui, -apple-system, sans-serif";
    ctx.fillText("SAMPLE DATA IN USE — NOT OFFICIAL RECORDS", 690, 100);
  }

  // Verdict badge
  const vColor = data.verdict === "warning_sign" ? "#ff5c6c" : data.verdict === "records_match" ? "#5ce1f5" : "#f5b63a";
  ctx.fillStyle = vColor;
  ctx.font = "800 44px system-ui, -apple-system, sans-serif";
  ctx.fillText(data.verdict_label, 76, 200);

  ctx.fillStyle = "#e6eef7";
  ctx.font = "400 22px system-ui, -apple-system, sans-serif";
  let y = wrap(ctx, data.summary, 76, 238, W - 152, 30);

  if (data.verdict === "records_match") {
    ctx.fillStyle = "#f5b63a";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.fillText("Records match is NOT a safety guarantee. Verify contact details on SEBI's site before paying.", 76, y + 6);
    y += 36;
  }

  // Divider
  y += 12;
  ctx.strokeStyle = "#2a5680";
  ctx.beginPath();
  ctx.moveTo(76, y);
  ctx.lineTo(W - 76, y);
  ctx.stroke();
  y += 32;

  // Claims (up to 4)
  for (const r of data.results.slice(0, 4)) {
    const oc = r.outcome === "warning" ? "#ff5c6c" : r.outcome === "match" ? "#5ce1f5" : "#f5b63a";
    ctx.fillStyle = oc;
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    const srcText = r.evidence ? ` · ${r.evidence.source} (${fmtDate(r.evidence.dataset_as_of)}${r.evidence.is_sample_data ? ", sample" : ""})` : "";
    ctx.fillText(`${OUTCOME_WORD[r.outcome]} — ${CLAIM_TYPE[r.claim_type] ?? r.claim_type}${srcText}`, 76, y);
    y += 28;
    ctx.fillStyle = "#e6eef7";
    ctx.font = "600 18px system-ui, -apple-system, sans-serif";
    y = wrap(ctx, `${r.claimed}: ${r.explanation}`, 92, y, W - 168, 24);
    ctx.fillStyle = "#9cb3ca";
    ctx.font = "400 16px system-ui, -apple-system, sans-serif";
    y = wrap(ctx, `Does not prove: ${r.limits}`, 92, y + 2, W - 168, 22);
    y += 12;
    if (y > H - 150) break;
  }

  // Footer limits
  ctx.fillStyle = "#9cb3ca";
  ctx.font = "400 16px system-ui, -apple-system, sans-serif";
  wrap(ctx, data.disclaimer, 76, H - 108, W - 152, 22);

  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = `asli-proof-card-${data.verdict}.png`;
  a.click();
}
