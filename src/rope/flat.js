// The wall and the letters are flat, so a shadow on them needs no shadow map: it is the shape itself, slid along the sunlight until it lies on the
// plane. That is exact at any size, and it costs a fraction of looking every pixel of the screen up in a map. Only rope lying on rope still does that.
//
// One picture is drawn in this order: the bare wall (the background colour), shadows on the wall, chalk, letters, shadows on the letters, rope.
// The stencil remembers what is where, so shadows never add up and a shadow meant for the letters stays on the letters.
import {
  AlwaysStencilFunc,
  Color,
  DoubleSide,
  EqualStencilFunc,
  KeepStencilOp,
  ReplaceStencilOp,
  ShaderMaterial,
  Vector3,
} from 'three';

export const WALL = -4.6; // how far behind the letters the wall is, in rope radii
export const FACE = 0.35; // the front of the letters
export const SUN = new Vector3(-0.44, -0.5, 1).normalize(); // towards the light
export const ORDER = { onWall: 0, chalk: 1, letters: 2, onLetters: 3, rope: 4 };
export const COLOUR = { wall: '#2447a3', shade: '#0a1330', letter: '#f4efe4', letterShade: '#a3b1e2' };
const DARK = 1,
  LETTER = 2;

const slide = `const vec2 SLOPE = vec2(${(SUN.x / SUN.z).toFixed(5)}, ${(SUN.y / SUN.z).toFixed(5)});
vec4 onto(vec4 p, float plane) { p.xy -= SLOPE * (p.z - plane); p.z = plane; return p; }`;
const end = 'gl_Position = projectionMatrix * viewMatrix * p; }';
const plain = 'uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk, 1.);\n#include <colorspace_fragment>\n}';
const flat = { depthTest: false, depthWrite: false, side: DoubleSide, stencilWrite: true };

// `place` is GLSL that declares `vec3 place()`: where a point of the shape is, before the model matrix. `uniforms` are the shape's own.
export const shadowOnWall = (place, uniforms) =>
  new ShaderMaterial({
    ...flat,
    uniforms: { ...uniforms, uInk: { value: new Color(COLOUR.shade) } },
    vertexShader: `${place}\n${slide}\nvoid main() { vec4 p = onto(modelMatrix * vec4(place(), 1.), ${WALL.toFixed(3)}); ${end}`,
    fragmentShader: plain,
    stencilFunc: AlwaysStencilFunc,
    stencilRef: DARK,
    stencilZPass: ReplaceStencilOp,
  });

// Only what is in front of the letters throws a shadow on them.
export const shadowOnLetters = (place, uniforms) =>
  new ShaderMaterial({
    ...flat,
    uniforms: { ...uniforms, uInk: { value: new Color(COLOUR.letterShade) } },
    vertexShader: `varying float vFront;\n${place}\n${slide}\nvoid main() { vec4 p = modelMatrix * vec4(place(), 1.); float face = ${FACE.toFixed(3)} * modelMatrix[2][2]; vFront = p.z - face; p = onto(p, face); ${end}`,
    fragmentShader: `varying float vFront; ${plain.replace('{', '{ if (vFront < 0.) discard;')}`,
    stencilFunc: EqualStencilFunc,
    stencilRef: LETTER,
    stencilZPass: KeepStencilOp,
  });

export const letterInk = (place, uniforms) =>
  new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...uniforms, uInk: { value: new Color(COLOUR.letter) } },
    vertexShader: `${place}\nvoid main() { vec4 p = modelMatrix * vec4(place(), 1.); ${end}`,
    fragmentShader: plain,
    stencilWrite: true,
    stencilRef: LETTER,
    stencilZPass: ReplaceStencilOp,
  });

// chalk is drawn twice: once where the sun reaches the wall and once, darker, where it does not
export const chalkStencil = (dark) => ({
  stencilWrite: true,
  stencilFunc: EqualStencilFunc,
  stencilRef: dark ? DARK : 0,
});
