import * as THREE from "three";
import { COLORS, WALL } from "./config";
import type { Tier } from "./config";

/** Procedural "line of record" face: no downloaded texture (prompt section 3). */
export function makeTileTexture(): THREE.CanvasTexture {
  const { w, h } = WALL.texture;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#13304F"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#4A7BAA"; g.fillRect(0, 0, 4, h);
  g.fillStyle = "#2A5680";
  [0.7, 0.52, 0.38].forEach((f, i) => g.fillRect(20, 40 + i * 34, (w - 40) * f, 10));
  g.strokeStyle = "rgba(147,169,192,0.25)"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Seeded random so the wall looks the same on every load. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TileBase { x: number; y: number; z: number; ry: number; rz: number; row: number; col: number; }

export function makeWall(tier: Exclude<Tier, "C">, texture: THREE.Texture) {
  const { cols, rows } = WALL.grid[tier];
  const geo = new THREE.BoxGeometry(WALL.tile.w, WALL.tile.h, WALL.tile.d);
  const mat = new THREE.MeshStandardMaterial({ map: texture, color: 0xffffff, roughness: 0.62, metalness: 0.08 });
  const mesh = new THREE.InstancedMesh(geo, mat, cols * rows);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const rnd = mulberry32(WALL.jitter.seed);
  const R = WALL.cylinder.radius;
  const cz = WALL.cylinder.center[2];
  const tiles: TileBase[] = [];
  const white = new THREE.Color(1, 1, 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const theta = ((c - (cols - 1) / 2) * WALL.spacing.x) / R;
      const tilt = (WALL.jitter.tiltDeg * Math.PI) / 180;
      tiles.push({
        x: R * Math.sin(theta),
        y: (r - (rows - 1) / 2) * WALL.spacing.y,
        z: cz - R * Math.cos(theta) + (rnd() * 2 - 1) * WALL.jitter.z,
        ry: -theta + (rnd() * 2 - 1) * tilt,
        rz: (rnd() * 2 - 1) * tilt,
        row: r, col: c,
      });
      mesh.setColorAt(tiles.length - 1, white);
    }
  }
  mesh.frustumCulled = false;
  return { mesh, tiles, geo, mat };
}

export const TILE_TINT = new THREE.Color(COLORS.text);
