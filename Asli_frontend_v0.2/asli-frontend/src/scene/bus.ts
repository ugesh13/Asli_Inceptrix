import type { SceneState } from "./config";
import type { Outcome } from "../api/types";

/** Tiny pub/sub between the React UI and the plain three.js scene. */
export interface SceneSignal { state: SceneState; outcomes: Outcome[]; }
type Listener = (s: SceneSignal) => void;
const listeners = new Set<Listener>();
let current: SceneSignal = { state: "intro", outcomes: [] };

export const sceneBus = {
  get: () => current,
  set(patch: Partial<SceneSignal>) { current = { ...current, ...patch }; listeners.forEach((l) => l(current)); },
  subscribe(l: Listener) { listeners.add(l); return () => { listeners.delete(l); }; },
};
