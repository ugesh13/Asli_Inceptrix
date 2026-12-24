import type * as THREE from "three";

/**
 * The room that the glass and the foil reflect: a pale ceiling, a dark floor, a lamp overhead and a window on each
 * side. No lamp stands behind the viewer: it would wash out the gold. The shader works the room out for each pixel.
 * three.js would compute a reflection map instead, and building that map froze the page for a third of a second on
 * a phone.
 */
const ROOM = `
  uniform float uStudio;
  float lamp(vec3 d, vec3 at, float sharp){ return exp(sharp * (dot(d, normalize(at)) - 1.0)); }
  vec3 room(vec3 d, float rough){
    float sharp = mix(70.0, 2.5, sqrt(rough)); // a rough surface smears every lamp into a wide, dim glow
    float power = 0.35 + 0.65 * sharp / 70.0;
    vec3 walls = mix(vec3(0.2, 0.17, 0.26), vec3(1.0, 0.98, 0.95), smoothstep(-0.4, 0.95, d.y));
    float lamps = 6.0 * lamp(d, vec3(0.0, 0.85, 0.5), sharp) + 10.0 * lamp(d, vec3(-0.85, 0.45, 0.15), sharp) + 12.0 * lamp(d, vec3(0.85, 0.4, -0.35), sharp);
    return (walls + lamps * power) * uStudio;
  }
  // the camera never turns, so directions seen from it are also directions in the room
  vec3 mirrored(vec3 view, vec3 n, float rough){ return room(normalize(mix(reflect(-view, n), n, rough * rough * rough * rough)), rough); }`;
const ROOM_LIGHT = `
  iblIrradiance += PI * room(geometryNormal, 1.0);
  radiance += mirrored(geometryViewDir, geometryNormal, material.roughness);
  #ifdef USE_CLEARCOAT
    clearcoatRadiance += mirrored(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness);
  #endif`;

/** Puts a material into the room. Returns the brightness of the room, as this material sees it. */
export function lightInStudio(mat: THREE.MeshStandardMaterial, brightness: number): { value: number } {
  const uStudio = { value: brightness };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uStudio = uStudio;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <envmap_physical_pars_fragment>", ROOM)
      .replace("#include <lights_fragment_maps>", ROOM_LIGHT);
  };
  return uStudio;
}
