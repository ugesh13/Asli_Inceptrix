import type { Tier } from "./config";
import { TIERS } from "./config";

/** Picks the scene tier once (DESIGN.md section 6). `?tier=a|b|c` overrides for testing. */
export function pickTier(motionOn: boolean): Tier {
  const forced = new URLSearchParams(location.search).get("tier")?.toUpperCase();
  if (forced === "A" || forced === "B" || forced === "C") return forced;
  if (!motionOn) return "C";
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "C";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    // no real graphics chip: the processor would have to draw every pixel, which freezes the page
    if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return "C";
  } catch { return "C"; }
  if (nav.connection?.saveData) return "C";
  const mem = nav.deviceMemory; // undefined in Safari/Firefox: unknown, not low
  const cores = nav.hardwareConcurrency;
  if (mem !== undefined && mem <= TIERS.detect.minMemoryGB) return "C";
  if (cores !== undefined && cores > 0 && cores <= TIERS.detect.minCores) return "C";
  const coarse = matchMedia("(pointer: coarse)").matches;
  if (coarse || innerWidth < TIERS.detect.lightBelowWidth) return "B";
  if (mem !== undefined && mem <= TIERS.detect.lightMemoryGB) return "B";
  return "A";
}
