// A dashed line chalked on the wall: one way to tie the knot, for anyone who wants it.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Mesh,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  SrcAlphaFactor,
} from 'three';
import { ORDER, WALL, chalkStencil } from './rope/flat.js';
import { lengths } from './rope/curves.js';

const vert = `attribute float along, solid; varying float vS, vO;
void main() { vS = along; vO = solid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// solid: -1 where the line passes under itself and is left out, 1 where it passes over and is drawn without a gap
const frag = `uniform vec3 uInk; uniform float uShow; varying float vS, vO;
void main() { if (vO < -.5 || (vO < .5 && fract(vS / 1.5) > .56)) discard; gl_FragColor = vec4(uInk, uShow);
#include <colorspace_fragment>
}`;

export function chalkLine() {
  const uShow = { value: 1 };
  const line = (ink, dark) => {
    const mesh = new Mesh(
      new BufferGeometry(),
      new ShaderMaterial({
        uniforms: { uInk: { value: new Color(ink) }, uShow },
        vertexShader: vert,
        fragmentShader: frag,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: SrcAlphaFactor,
        blendDst: OneMinusSrcAlphaFactor,
        ...chalkStencil(dark),
      }),
    );
    mesh.renderOrder = ORDER.chalk;
    mesh.frustumCulled = false;
    return mesh;
  };
  const m = line('#c3cdf0', false),
    inShade = line('#5468a8', true);
  m.add(inShade);
  m.position.z = WALL;
  m.visible = false;
  // P: the way; passes: [{ at, up }], where it crosses itself; half: half as wide as the line
  m.set = (P, passes = [], half = 0.13) => {
    const n = P.length / 3,
      l = lengths(P),
      place = new Float32Array(6 * n),
      along = new Float32Array(2 * n),
      solid = new Float32Array(2 * n),
      index = [];
    for (let i = 0; i < n; i++) {
      const a = 3 * Math.max(0, i - 1),
        b = 3 * Math.min(n - 1, i + 1),
        dx = P[b] - P[a],
        dy = P[b + 1] - P[a + 1],
        d = Math.hypot(dx, dy) || 1,
        pass = passes.find((q) => Math.abs(l[i] - l[Math.min(n - 1, Math.round(q.at))]) < (q.up ? 1.2 : 1));
      for (const k of [0, 1]) {
        const q = (k ? -half : half) / d;
        place.set([P[3 * i] - dy * q, P[3 * i + 1] + dx * q, 0], 6 * i + 3 * k);
        along[2 * i + k] = l[i];
        solid[2 * i + k] = pass ? (pass.up ? 1 : -1) : 0;
      }
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(place, 3));
    g.setAttribute('along', new BufferAttribute(along, 1));
    g.setAttribute('solid', new BufferAttribute(solid, 1));
    g.setIndex(index);
    m.geometry.dispose();
    m.geometry = inShade.geometry = g;
  };
  m.show = (v) => {
    uShow.value = v;
    m.visible = v > 0.01;
  };
  return m;
}
