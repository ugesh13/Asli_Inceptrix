import type { SceneState } from "./config";
import type { Outcome } from "../api/types";

/** Tiny pub/sub between the React UI and the plain three.js scene. No library needed. */
export interface SceneSignal {
  state: SceneState;
  outcomes: Outcome[];
  /** 0..1 progress through the how-it-works section, or -1 when it is off screen. */
  howProgress: number;
  /** 0..1 opacity of the whole canvas (lower on reading pages). */
  dim: number;
}

type Listener = (s: SceneSignal) => void;
const listeners = new Set<Listener>();
let current: SceneSignal = { state: "intro", outcomes: [], howProgress: -1, dim: 1 };

export const sceneBus = {
  get: () => current,
  set(patch: Partial<SceneSignal>) {
    current = { ...current, ...patch };
    listeners.forEach((l) => l(current));
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
};
