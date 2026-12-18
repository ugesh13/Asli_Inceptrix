import * as THREE from "three";
import { COLORS } from "./config";

const vertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const fragment = /* glsl */ `
uniform float uAlpha; uniform vec3 uColor; varying vec2 vUv;
void main() {
  float core = smoothstep(0.5, 0.0, abs(vUv.y - 0.5));
  float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
  gl_FragColor = vec4(uColor, core * ends * uAlpha);
}`;

export function makeScan() {
  const geo = new THREE.PlaneGeometry(16, 0.08);
  const mat = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { uAlpha: { value: 0 }, uColor: { value: new THREE.Color(COLORS.match) } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = -7.4;
  return { mesh, mat, dispose: () => { geo.dispose(); mat.dispose(); } };
}
