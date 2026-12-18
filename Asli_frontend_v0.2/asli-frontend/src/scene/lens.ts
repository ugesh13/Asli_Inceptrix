import * as THREE from "three";
import { COLORS, LENS } from "./config";

/** The lens: a metal ring plus a glass disc (transmission on tier A, a faint tint on tier B). */
export function makeLens(transmission: boolean) {
  const group = new THREE.Group();
  const disposables: { dispose(): void }[] = [];

  const ringGeo = new THREE.TorusGeometry(LENS.ringRadius, LENS.ringTube, 12, 96);
  const ringMat = new THREE.MeshStandardMaterial({ color: COLORS.controlEdge, metalness: 0.6, roughness: 0.3, transparent: true });
  group.add(new THREE.Mesh(ringGeo, ringMat));
  disposables.push(ringGeo, ringMat);

  const rimGeo = new THREE.TorusGeometry(LENS.ringRadius * 1.006, LENS.ringTube * 0.6, 8, 96);
  const rimMat = new THREE.MeshBasicMaterial({ color: COLORS.match, transparent: true, opacity: LENS.rimOpacity,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.position.z = 0.02;
  group.add(rim);
  disposables.push(rimGeo, rimMat);

  const discGeo = new THREE.CircleGeometry(LENS.discRadius, 64);
  const discMat: THREE.Material = transmission
    ? new THREE.MeshPhysicalMaterial({ ...LENS.physical, color: COLORS.text, attenuationColor: COLORS.match, transparent: true })
    : new THREE.MeshBasicMaterial({ color: COLORS.match, transparent: true, opacity: LENS.basicOpacity, depthWrite: false });
  group.add(new THREE.Mesh(discGeo, discMat));
  disposables.push(discGeo, discMat);

  const setOpacity = (o: number) => {
    ringMat.opacity = o;
    rimMat.opacity = LENS.rimOpacity * o;
    discMat.opacity = transmission ? o : LENS.basicOpacity * o;
  };
  return { group, setOpacity, dispose: () => disposables.forEach((d) => d.dispose()) };
}
