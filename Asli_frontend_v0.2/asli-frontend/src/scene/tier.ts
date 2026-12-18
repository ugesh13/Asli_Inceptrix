import type { Tier } from "./config";
import { TIERS } from "./config";

/** Picks the scene tier once (prompt section 8). `?tier=a|b|c` overrides for testing. */
export function pickTier(motionOn: boolean): Tier {
  const forced = new URLSearchParams(location.search).get("tier")?.toUpperCase();
  if (forced === "A" || forced === "B" || forced === "C") return forced;
  if (!motionOn) return "C";
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  let gl2 = false;
  try { gl2 = !!document.createElement("canvas").getContext("webgl2"); } catch { gl2 = false; }
  if (!gl2) return "C";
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
