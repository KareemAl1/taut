// The flat blue world: one camera looking straight at a wall, one hard light, real shadows. How the shadows are made is in flat.js.
import {
  Color,
  DirectionalLight,
  Mesh,
  OrthographicCamera,
  PCFShadowMap,
  Scene,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { COLOUR, SUN, WALL } from './flat.js';
import { drawPlain } from './mesh.js';

const MOST = 2, // never more than two dots to a CSS pixel
  DOTS = 8.6e6; // and never more of them than a 4K screen has

// Does the processor have to draw? True when a browser runs without the graphics card, for example with "Use graphics acceleration" turned off.
function drawnByProcessor(g) {
  const masked = /webkit|mozilla/i.test(g.getParameter(g.RENDERER)) && g.getExtension('WEBGL_debug_renderer_info'),
    name = g.getParameter(masked ? masked.UNMASKED_RENDERER_WEBGL : g.RENDERER);
  return /basic render|swiftshader|llvmpipe|softpipe|software/i.test(name);
}

export function makeStage(canvas) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: true });
  if (!context) throw Error('no WebGL');
  const gl = new WebGLRenderer({ canvas, context });
  gl.setClearColor(new Color(COLOUR.wall), 1);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  const scene = new Scene(),
    cam = new OrthographicCamera(-1, 1, 1, -1, 1, 120);
  cam.position.z = 60;
  const sun = new DirectionalLight(0xffffff, 1); // only for rope on rope
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0012;
  scene.add(sun, sun.target);

  const S = { gl, scene, cam, sun, unit: 42, w: 1, h: 1, x: 0, y: 0, level: 1, plain: false, ratio: 1 };
  S.byProcessor = drawnByProcessor(context);

  S.size = (w, h, unit) => {
    Object.assign(S, { w, h, unit });
    dots();
    const a = w / unit / 2,
      b = h / unit / 2;
    Object.assign(cam, { left: -a, right: a, top: b, bottom: -b });
    cam.updateProjectionMatrix();
    // what the sun has to see: everything on the screen, from the wall to the front of the highest knot
    const c = sun.shadow.camera,
      X = new Vector3(0, 1, 0).cross(SUN).normalize(),
      Y = SUN.clone().cross(X),
      ax = Math.abs(X.x) * a + Math.abs(X.y) * b,
      ay = Math.abs(Y.x) * a + Math.abs(Y.y) * b,
      deep = [WALL + 2, 7];
    c.left = -ax + Math.min(...deep.map((z) => z * X.z)) - 0.5;
    c.right = ax + Math.max(...deep.map((z) => z * X.z)) + 0.5;
    c.bottom = -ay + Math.min(...deep.map((z) => z * Y.z)) - 0.5;
    c.top = ay + Math.max(...deep.map((z) => z * Y.z)) + 0.5;
    c.near = 1;
    c.far = 140;
    c.updateProjectionMatrix();
    shadow();
  };

  // How many dots the picture has when every one of them is drawn
  S.most = () => Math.min(MOST, devicePixelRatio, Math.sqrt(DOTS / (S.w * S.h)));
  // The canvas covers a whole number of screen dots and holds exactly as many. At 150% a window is often half a dot wider than that, and a picture
  // stretched over half a dot is blurred all over.
  const dots = () => {
    const d = devicePixelRatio,
      r = (S.ratio = S.most() * S.level),
      W = Math.round(S.w * d),
      H = Math.round(S.h * d),
      k = r / d;
    canvas.style.width = `${W / d}px`;
    canvas.style.height = `${H / d}px`;
    gl.setDrawingBufferSize((Math.round(W * k) + 0.01) / r, (Math.round(H * k) + 0.01) / r, r);
  };
  // the shadows of rope on rope are as fine as the picture: about one dot of shadow to one dot of screen
  const shadow = () => {
    const s = sun.shadow,
      c = s.camera,
      px = Math.max(c.right - c.left, c.top - c.bottom) * S.unit * S.ratio,
      sizes = S.plain ? [1024] : [2048, 3072, 4096],
      n = Math.min(gl.capabilities.maxTextureSize, sizes.find((q) => px / q <= 1.02) || sizes.at(-1));
    s.radius = Math.min(1.5, Math.max(0.7, n / px));
    if (n === s.mapSize.x) return;
    s.mapSize.set(n, n);
    if (s.map) {
      s.map.depthTexture?.dispose();
      s.map.dispose();
      s.map = null;
    }
  };
  // level: how many of the dots to draw, 1 for all of them. plain: the simpler rope for a machine that cannot keep up
  S.draft = (level, plain) => {
    if (level === S.level && plain === S.plain) return;
    S.level = level;
    S.plain = plain;
    drawPlain(plain);
    dots();
    shadow();
  };
  S.look = (x, y) => {
    S.x = x;
    S.y = y;
    cam.position.x = x;
    cam.position.y = y;
    sun.target.position.set(x, y, -2);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 60);
  };
  S.draw = () => gl.render(scene, cam);
  // the calm version: every stop drawn inside its own edges
  S.frames = (list) => {
    if (list.length < 2) return S.draw();
    gl.setScissorTest(true);
    for (const f of list) {
      for (const g of list) g.group.visible = g === f;
      gl.setScissor(0, S.h - f.top - f.h, S.w, f.h);
      gl.render(scene, cam);
    }
    gl.setScissorTest(false);
    for (const g of list) g.group.visible = true;
  };
  // Shaders are compiled away from the main thread before the first picture. The shadow ones are only the same programs if a target is bound.
  S.warm = async (meshes, ropes) => {
    const dark = new Scene(),
      t = new WebGLRenderTarget(1, 1);
    for (const m of meshes) dark.add(new Mesh(m.geometry, m.customDepthMaterial));
    gl.setRenderTarget(t);
    const jobs = [gl.compileAsync(dark, cam, scene)];
    gl.setRenderTarget(null);
    jobs.push(gl.compileAsync(scene, cam));
    // both looks of the rope, so that changing from one to the other never waits for a shader
    for (const look of ropes[0].looks) {
      const m = new Mesh(ropes[0].geometry, look);
      m.receiveShadow = true;
      jobs.push(gl.compileAsync(m, cam, scene));
    }
    await Promise.all(jobs);
    t.dispose();
  };
  return S;
}
