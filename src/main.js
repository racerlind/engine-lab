import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/* ---------- basics ---------- */
const Q = new URLSearchParams(location.search);
const DEMO = Q.has('demo') || Q.has('render');
const RENDER = Q.has('render');
if (DEMO) document.body.classList.add('demo');
const $ = (s) => document.querySelector(s);
let T = 0;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const e3 = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eOut = (x) => 1 - Math.pow(1 - x, 3);
const eBack = (x) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const tweens = [];
function tween(dur, fn, ease = e3, delay = 0) { const tw = { t0: T + delay, dur, fn, ease, done: false }; tweens.push(tw); return new Promise((r) => (tw.res = r)); }
const wait = (ms) => tween(ms, () => {}, (x) => x);
function stepTweens() {
  for (const tw of tweens.slice()) {
    if (tw.done) continue; let p = (T - tw.t0) / tw.dur; if (p < 0) continue;
    if (p >= 1) { p = 1; tw.done = true; }
    tw.fn(tw.ease(p)); if (tw.done && tw.res) tw.res();
  }
  for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].done) tweens.splice(i, 1);
}
const fmt = (n) => Math.round(n).toLocaleString('en-US');

/* ---------- engines ---------- */
const ENGINES = [
  { s: 'Full-flow', n: 'Methane · LOX', cycle: 'Full-flow staged combustion', fuel: 'Liquid methane', fuelT: '−162 °C', of: 3.6, thrust: 2250, pc: 300, isp: 327, rt: 0.3, re: 1.3, nl: 3.85, cr: 0.56, pumps: 2, pre: 2,
    blurb: 'Two preburners, two turbines, and every drop of propellant ends up in the chamber. The most efficient way to run a big engine, and the hardest to build.' },
  { s: 'Gas generator', n: 'Kerosene · LOX', cycle: 'Gas generator', fuel: 'RP-1 kerosene', fuelT: 'room temperature', of: 2.36, thrust: 845, pc: 97, isp: 282, rt: 0.25, re: 0.92, nl: 3.0, cr: 0.48, pumps: 1, pre: 1, gg: true,
    blurb: 'A small side burner spins one turbopump, then its exhaust is simply dumped overboard. Simple, cheap and proven, at the cost of a few percent of efficiency.' },
  { s: 'Staged comb.', n: 'Hydrogen · LOX', cycle: 'Fuel-rich staged combustion', fuel: 'Liquid hydrogen', fuelT: '−253 °C', of: 6.0, thrust: 1860, pc: 206, isp: 366, rt: 0.26, re: 1.12, nl: 3.6, cr: 0.5, pumps: 2, pre: 2,
    blurb: 'Hydrogen is the lightest fuel there is, so the exhaust leaves faster than in almost any other engine. The tanks have to be huge and very cold.' },
  { s: 'Expander', n: 'Hydrogen · LOX', cycle: 'Expander cycle', fuel: 'Liquid hydrogen', fuelT: '−253 °C', of: 5.8, thrust: 110, pc: 44, isp: 465, rt: 0.15, re: 0.98, nl: 3.95, cr: 0.32, pumps: 1, pre: 0,
    blurb: 'No preburner at all: the fuel warms up in the cooling channels and that heat alone spins the pump. Built for space, where a huge nozzle pays off.' },
  { s: 'Pressure-fed', n: 'Hypergolic', cycle: 'Pressure-fed', fuel: 'MMH', fuelT: 'room temperature', of: 1.65, thrust: 27, pc: 9, isp: 311, rt: 0.2, re: 0.78, nl: 2.4, cr: 0.36, pumps: 0, pre: 0,
    blurb: 'No pumps: pressurised tanks push the propellants in, and they ignite the moment they touch. Few parts, very reliable, low thrust.' },
  { s: 'Aerospike', n: 'Methane · LOX', cycle: 'Annular aerospike', fuel: 'Liquid methane', fuelT: '−162 °C', of: 3.5, thrust: 1000, pc: 150, isp: 320, rt: 0.3, re: 0.8, nl: 2.8, cr: 0.56, pumps: 2, pre: 1, spike: true,
    blurb: 'The bell is turned inside out: gas flows along a central spike and the air itself forms the outer wall, so the nozzle adapts to altitude.' },
];
let eng = ENGINES[0];

/* ---------- three setup ---------- */
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: RENDER });
renderer.setPixelRatio(parseFloat(Q.get('dpr')) || Math.min(2, devicePixelRatio));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
const hemi = new THREE.HemisphereLight(0xffffff, 0xd8d2c6, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(5, 9, 7); scene.add(sun);
const fireLight = new THREE.PointLight(0xff8a3c, 0, 18, 1.6); scene.add(fireLight);

const floorMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { c: { value: new THREE.Color(0x9a958a) }, a: { value: 1 } },
  vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec3 vP; uniform vec3 c; uniform float a;
    float g(float s){ vec2 q=abs(fract(vP.xz/s-.5)-.5)/fwidth(vP.xz/s); return 1.-min(min(q.x,q.y),1.); }
    void main(){ float d=length(vP.xz); float f=1.-smoothstep(4.,16.,d);
      float al=(g(.5)*.10+g(2.5)*.18)*f*a; gl_FragColor=vec4(c,al); }`,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
floor.rotation.x = -Math.PI / 2; floor.position.y = -3.4; floor.renderOrder = -1; scene.add(floor);

/* ---------- materials ---------- */
function stripeTex(n = 48, dark = '#2e2a26', light = '#5a534b') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 4; const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { const x = (i / n) * 1024; const gr = g.createLinearGradient(x, 0, x + 1024 / n, 0); gr.addColorStop(0, dark); gr.addColorStop(0.5, light); gr.addColorStop(1, dark); g.fillStyle = gr; g.fillRect(x, 0, 1024 / n + 1, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const NOZ_TEX = stripeTex();
const COP_TEX = stripeTex(40, '#a8653f', '#d08a5c');
const M = {
  steel: () => new THREE.MeshStandardMaterial({ color: 0xd6d3cd, metalness: 1, roughness: 0.24 }),
  darksteel: () => new THREE.MeshStandardMaterial({ color: 0x8e8a84, metalness: 1, roughness: 0.32 }),
  copper: () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: COP_TEX, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }),
  nozzle: () => new THREE.MeshStandardMaterial({ color: 0xffffff, map: NOZ_TEX, metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide }),
  gold: () => new THREE.MeshStandardMaterial({ color: 0xd8ad4c, metalness: 1, roughness: 0.36 }),
  lox: () => new THREE.MeshStandardMaterial({ color: 0xbcc9d8, metalness: 0.9, roughness: 0.3 }),
  fuel: () => new THREE.MeshStandardMaterial({ color: 0xd7c2a8, metalness: 0.9, roughness: 0.3 }),
  frame: () => new THREE.MeshStandardMaterial({ color: 0x3b3b3e, metalness: 0.4, roughness: 0.7 }),
};

/* ---------- geometry helpers ---------- */
const lathe = (pts, seg = 72) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function cylBetween(a, b, r, mat) {
  const d = new THREE.Vector3().subVectors(b, a); const len = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
function tube(points, r, mat) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 64, r, 14, false), mat);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- engine builder ---------- */
const engineGroup = new THREE.Group(); scene.add(engineGroup);
let parts = [], exitY = 0, flowCurves = [];
const DESC = {
  gimbal: ['Gimbal mount', 'The whole engine hangs from this joint and tilts a few degrees to steer the rocket.'],
  injector: ['Injector', 'Hundreds of small holes spray fuel and oxygen into each other so they mix and burn evenly.'],
  chamber: ['Combustion chamber', 'Where the propellants burn at around 3,500 °C. Fuel flows through the copper walls to keep them from melting.'],
  throat: ['Throat', 'The narrowest point of the engine. The gas reaches the speed of sound right here, then keeps speeding up in the nozzle.'],
  nozzle: ['Nozzle', 'The bell turns heat and pressure into speed. A bigger bell works better in thin air, a smaller one at sea level.'],
  regen: ['Cooling manifold', 'Cold fuel enters the nozzle wall here and runs up through hundreds of tubes, carrying heat away before it burns.'],
  manifold: ['Hot gas manifold', 'Collects the hot gas coming out of the turbines and feeds it into the injector.'],
  oxPump: ['Oxygen turbopump', 'Spins tens of thousands of times a minute to force liquid oxygen into the engine at huge pressure.'],
  fuelPump: ['Fuel turbopump', 'Does the same for the fuel. Each pump is driven by its own turbine.'],
  oxPre: ['Oxygen-rich preburner', 'Burns a little fuel in a lot of oxygen. The hot gas spins the oxygen pump, then flows on into the chamber.'],
  fuelPre: ['Fuel-rich preburner', 'Burns a little oxygen in a lot of fuel to spin the fuel pump. Nothing is thrown away.'],
  loxLine: ['Oxygen feed line', 'Brings liquid oxygen at −183 °C down from the tank.'],
  fuelLine: ['Fuel feed line', 'Brings the fuel down from the tank.'],
  actuators: ['Steering actuators', 'Two rams push the engine around the gimbal. This is how a rocket steers.'],
  igniter: ['Spark igniter', 'A small torch that lights the engine at startup.'],
};
function variantDesc(id) {
  const d = [...DESC[id]];
  if (id === 'fuelLine') d[1] = `Brings ${eng.fuel.toLowerCase()} at ${eng.fuelT} down from the tank.`;
  if (eng.gg) {
    if (id === 'oxPump') d.splice(0, 2, 'Turbopump', 'One turbine on one shaft drives both the oxygen pump and the fuel pump.');
    if (id === 'oxPre') d.splice(0, 2, 'Gas generator', 'A small burner that makes hot gas to spin the turbine. Its exhaust is not used for thrust.');
    if (id === 'fuelPre') d.splice(0, 2, 'Turbine exhaust', 'The used turbine gas leaves through this pipe. That lost gas is why this cycle is a bit less efficient.');
  }
  if (eng.pumps === 1 && !eng.gg && id === 'oxPump') d.splice(0, 2, 'Turbopump', 'In an expander, heat picked up in the cooling channels is enough to spin this single pump.');
  if (eng.spike && id === 'nozzle') d.splice(0, 2, 'Aerospike', 'Gas expands along this central spike. The outside air forms the other wall, so the shape adapts with altitude.');
  if (eng.spike && id === 'chamber') d.splice(0, 2, 'Annular chamber', 'A ring of small chambers fires around the top of the spike instead of one big chamber.');
  if (eng.spike && id === 'throat') d.splice(0, 2, 'Annular throat', 'A ring shaped throat around the spike. The gas hits the speed of sound here.');
  return d;
}
function addPart(id, objs, explode, anchor) {
  const g = new THREE.Group();
  objs.forEach((o) => { o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.userData.pid = id; m.castShadow = false; } }); g.add(o); });
  engineGroup.add(g);
  parts.push({ id, g, explode, anchor, p: 1, op: 1 });
}
function clearEngine() {
  parts.forEach((p) => { engineGroup.remove(p.g); p.g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); });
  parts = [];
}
function buildEngine(e) {
  clearEngine();
  const { rt, re, nl, cr } = e;
  const thrY = 1.15; exitY = thrY - nl;
  // gimbal
  const gim = new THREE.Mesh(lathe([[0, 3.72], [0.16, 3.7], [0.2, 3.58], [0.46, 3.22], [0.5, 3.12], [0, 3.12]]), M.darksteel());
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), M.steel()); ball.position.y = 3.72;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.9), M.darksteel()); plate.position.y = 3.9;
  addPart('gimbal', [gim, ball, plate], V(0, 2.1, 0), V(0.35, 3.5, 0));
  // injector dome
  const inj = new THREE.Mesh(lathe([[0, 2.82], [0.3, 2.79], [0.48, 2.68], [cr + 0.02, 2.5], [cr + 0.02, 2.4], [0, 2.4]]), M.steel());
  addPart('injector', [inj], V(0, 1.4, 0), V(0.4, 2.7, 0));
  if (e.spike) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.2, 24, 72), M.copper()); ring.rotation.x = Math.PI / 2; ring.position.y = 2.15;
    const cap = new THREE.Mesh(lathe([[0.56, 2.4], [0.98, 2.3], [0.98, 2.0], [0.6, 1.95]]), M.copper());
    addPart('chamber', [ring, cap], V(0, 0.55, 0), V(0.98, 2.15, 0));
    const th = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.04, 16, 72), M.copper()); th.rotation.x = Math.PI / 2; th.position.y = 1.92;
    addPart('throat', [th], V(0, -0.35, 0), V(0.86, 1.92, 0));
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push([0.76 * Math.pow(1 - t, 1.6) + 0.12, 1.95 - (nl + 0.4) * t]); }
    pts.push([0, 1.95 - (nl + 0.4)]); pts.unshift([0, 1.95]);
    const spike = new THREE.Mesh(lathe(pts), M.nozzle());
    exitY = 1.95 - (nl + 0.4);
    addPart('nozzle', [spike], V(0, -1.9, 0), V(0.4, 0.3, 0));
    const rg = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.05, 14, 72), M.steel()); rg.rotation.x = Math.PI / 2; rg.position.y = 1.86;
    addPart('regen', [rg], V(0, -1.0, 1.4), V(0.98, 1.86, 0));
  } else {
    const ch = new THREE.Mesh(lathe([[cr, 2.42], [cr, 1.66], [cr * 0.92, 1.5], [rt + 0.1, 1.24], [rt, thrY]]), M.copper());
    addPart('chamber', [ch], V(0, 0.55, 0), V(cr, 1.95, 0));
    const th = new THREE.Mesh(new THREE.TorusGeometry(rt + 0.02, 0.035, 16, 64), M.copper()); th.rotation.x = Math.PI / 2; th.position.y = thrY;
    addPart('throat', [th], V(0, -0.35, 0), V(rt + 0.05, thrY, 0));
    const pts = []; for (let i = 0; i <= 48; i++) { const t = i / 48; pts.push([rt + (re - rt) * Math.pow(Math.sin((t * Math.PI) / 2), 0.78), thrY - nl * t]); }
    const noz = new THREE.Mesh(lathe(pts), M.nozzle());
    const lip = new THREE.Mesh(new THREE.TorusGeometry(re, 0.03, 12, 72), M.darksteel()); lip.rotation.x = Math.PI / 2; lip.position.y = exitY;
    addPart('nozzle', [noz, lip], V(0, -1.9, 0), V(re * 0.55, thrY - nl * 0.3, 0));
    const ry = thrY - nl * 0.55; const rr = rt + (re - rt) * Math.pow(Math.sin(0.55 * Math.PI / 2), 0.78);
    const rg = new THREE.Mesh(new THREE.TorusGeometry(rr + 0.05, 0.065, 14, 72), M.steel()); rg.rotation.x = Math.PI / 2; rg.position.y = ry;
    addPart('regen', [rg], V(0, -1.0, 1.6), V(rr + 0.1, ry, 0));
  }
  // manifold
  if (e.pre > 0) {
    const mf = new THREE.Mesh(new THREE.TorusGeometry(cr + 0.1, 0.09, 16, 64), M.darksteel()); mf.rotation.x = Math.PI / 2; mf.position.y = 2.47;
    addPart('manifold', [mf], V(0, 0.95, 1.7), V(cr + 0.2, 2.47, 0.0));
  }
  // pumps
  const pump = (x, matF) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.62, 32), M.steel());
    const vol = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.09, 16, 40), M.steel()); vol.rotation.x = Math.PI / 2; vol.position.y = -0.24;
    const turb = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.24, 32), M.darksteel()); turb.position.y = 0.42;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.darksteel()); cap.position.y = 0.54;
    g.add(body, vol, turb, cap); g.position.set(x, 2.55, 0.22);
    const out = cylBetween(V(x, 2.3, 0.22), V(x * 0.55, 2.47, 0.32), 0.07, matF());
    return [g, out];
  };
  if (e.pumps >= 1) addPart('oxPump', pump(0.98, M.lox), V(2.1, 0.3, 0.5), V(1.25, 2.6, 0.22));
  if (e.pumps >= 2) addPart('fuelPump', pump(-0.98, M.fuel), V(-2.1, 0.3, 0.5), V(-1.25, 2.6, 0.22));
  // preburners
  const pre = (x) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 28), M.darksteel()); b.position.set(x, 3.08, -0.36);
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.steel()); d.position.set(x, 3.44, -0.36);
    const p = cylBetween(V(x, 2.72, -0.36), V(x * 0.62, 2.5, -0.3), 0.06, M.darksteel());
    return [b, d, p];
  };
  if (e.pre >= 1) addPart('oxPre', pre(0.6), V(1.7, 1.3, -1.3), V(0.74, 3.1, -0.36));
  if (e.pre >= 2) addPart('fuelPre', pre(-0.6), V(-1.7, 1.3, -1.3), V(-0.74, 3.1, -0.36));
  if (e.gg) {
    const ex = tube([[-0.3, 2.9, -0.4], [-0.9, 2.6, -0.5], [-1.15, 1.2, -0.45], [-1.2, -0.4, -0.4]], 0.08, M.darksteel());
    addPart('fuelPre', [ex], V(-1.5, 0.2, -1.2), V(-1.2, 0.8, -0.45));
  }
  // feed lines
  const lx = e.pumps ? 0.98 : 0.5;
  addPart('loxLine', [tube([[lx, 2.86, 0.22], [lx + 0.12, 3.5, 0.4], [lx + 0.42, 4.3, 0.75], [lx + 0.6, 5.2, 0.9]], 0.085, M.lox())], V(1.3, 1.6, 1.0), V(lx + 0.3, 4.0, 0.65));
  addPart('fuelLine', [tube([[-lx, 2.86, 0.22], [-lx - 0.12, 3.5, 0.4], [-lx - 0.42, 4.3, 0.75], [-lx - 0.6, 5.2, 0.9]], 0.085, M.fuel())], V(-1.3, 1.6, 1.0), V(-lx - 0.3, 4.0, 0.65));
  // actuators
  const act = [cylBetween(V(0.42, 3.55, 0.42), V(0.5, 2.0, 0.52), 0.055, M.gold()), cylBetween(V(-0.42, 3.55, 0.42), V(-0.5, 2.0, 0.52), 0.055, M.gold())];
  act.push(cylBetween(V(0.42, 3.55, 0.42), V(0.46, 2.95, 0.47), 0.08, M.darksteel()), cylBetween(V(-0.42, 3.55, 0.42), V(-0.46, 2.95, 0.47), 0.08, M.darksteel()));
  addPart('actuators', act, V(0, 0.6, 1.9), V(0.5, 2.6, 0.5));
  const ig = cylBetween(V(0.1, 2.85, 0.25), V(0.25, 3.15, 0.55), 0.045, M.gold());
  addPart('igniter', [ig], V(0.5, 1.2, 1.9), V(0.25, 3.12, 0.55));
  buildFlows(e);
  buildPlume();
}

/* ---------- propellant flow ---------- */
const NP = 90;
const dotGeo = new THREE.SphereGeometry(0.038, 10, 8);
const flowLox = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0x4f8fd8, transparent: true }), NP);
const flowFuel = new THREE.InstancedMesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xe08a3c, transparent: true }), NP);
flowLox.frustumCulled = flowFuel.frustumCulled = false;
scene.add(flowLox, flowFuel);
const flow = { lox: 0, fuel: 0, speed: 1 };
function buildFlows(e) {
  const lx = e.pumps ? 0.98 : 0.5;
  const tail = [[0.0, 2.6, 0.0], [0, 2.0, 0], [0, 1.15, 0], [0, exitY + 0.2, 0]];
  const lox = [[lx + 0.6, 5.2, 0.9], [lx + 0.42, 4.3, 0.75], [lx + 0.12, 3.5, 0.4], [lx, 2.86, 0.22], [lx, 2.3, 0.22]];
  if (e.pre >= 1) lox.push([0.6, 2.72, -0.36], [0.6, 3.4, -0.36], [0.45, 2.55, -0.3]); else lox.push([0.5, 2.5, 0.3]);
  const fuel = [[-lx - 0.6, 5.2, 0.9], [-lx - 0.42, 4.3, 0.75], [-lx - 0.12, 3.5, 0.4], [-lx, 2.86, 0.22], [-lx, 2.3, 0.22]];
  if (!e.spike) fuel.push([-(e.re * 0.55), exitY + e.nl * 0.45, 0.3], [-(e.re + 0.06), exitY + 0.15, 0.25], [-(e.cr + 0.06), 1.8, 0.2]);
  if (e.pre >= 2) fuel.push([-0.6, 2.72, -0.36], [-0.6, 3.4, -0.36], [-0.45, 2.55, -0.3]); else fuel.push([-0.5, 2.5, 0.3]);
  const mk = (a) => new THREE.CatmullRomCurve3([...a, ...tail].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  flowCurves = [mk(lox), mk(fuel)];
}
function updateFlows(dt) {
  const m4 = new THREE.Matrix4();
  [[flowLox, flow.lox, 0], [flowFuel, flow.fuel, 1]].forEach(([mesh, a, k]) => {
    mesh.visible = a > 0.01;
    if (!mesh.visible) return;
    mesh.material.opacity = a;
    const c = flowCurves[k];
    for (let i = 0; i < NP; i++) {
      const u = ((i / NP) + T * 0.00012 * flow.speed + k * 0.37) % 1;
      const p = c.getPointAt(u);
      p.add(engineGroup.position);
      const s = 0.8 + 0.4 * Math.sin(i * 7.1);
      m4.makeScale(s, s, s); m4.setPosition(p); mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}

/* ---------- plume ---------- */
const plumeGroup = new THREE.Group(); scene.add(plumeGroup);
const plumeU = { uT: { value: 0 }, uL: { value: 0 } };
const plumeVS = `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
 void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`;
const plumeFS = (core, mid, tail, k) => `uniform float uT; uniform float uL; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
 void main(){ float len=1.-vUv.y; float fr=pow(abs(dot(vN,vV)),1.6);
  float fall=pow(1.-len,1.4);
  float fl=.82+.12*sin(uT*.031+len*38.)+.08*sin(uT*.053+vUv.x*50.+len*9.);
  vec3 c=mix(vec3(${core}),vec3(${mid}),smoothstep(0.,.3,len)); c=mix(c,vec3(${tail}),smoothstep(.3,1.,len)*.8);
  float a=fr*fall*fl*uL*${k}; gl_FragColor=vec4(c*a,a); }`;
let plumeOuter, plumeInner;
const diamonds = [];
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,220,170,.6)'); gr.addColorStop(1, 'rgba(255,160,80,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
const GLOW = glowTex();
const nozzleGlowMat = new THREE.ShaderMaterial({ uniforms: { uL: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform float uL; varying vec2 vUv; void main(){ float t=smoothstep(.35,1.,1.-vUv.y); vec3 c=mix(vec3(1.,.35,.08),vec3(1.,.75,.35),t); float a=t*uL*.85; gl_FragColor=vec4(c*a,a); }' });
let nozzleGlow;
function buildPlume() {
  plumeGroup.clear(); diamonds.length = 0;
  const r0 = eng.spike ? 0.75 : eng.re * 0.94;
  const L = 9;
  const mk = (rTop, rBot, fs) => { const g = new THREE.CylinderGeometry(rTop, rBot, L, 64, 40, true); g.translate(0, -L / 2, 0);
    return new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: plumeU, vertexShader: plumeVS, fragmentShader: fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); };
  plumeOuter = mk(r0, r0 * 2.3, plumeFS('.8,.86,1.', '.58,.48,1.', '1.,.55,.28', '1.5'));
  plumeInner = mk(r0 * 0.55, r0 * 0.9, plumeFS('1.,1.,1.', '.8,.85,1.', '1.,.78,.5', '2.2'));
  plumeGroup.add(plumeOuter, plumeInner);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xffd6a8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.y = -(0.9 + i * 1.15); plumeGroup.add(s); diamonds.push(s);
  }
  plumeGroup.position.y = exitY;
  // nozzle glow shell
  if (nozzleGlow) scene.remove(nozzleGlow);
  const noz = parts.find((p) => p.id === 'nozzle');
  const geo = noz.g.children[0].geometry.clone();
  nozzleGlow = new THREE.Mesh(geo, nozzleGlowMat); nozzleGlow.scale.set(1.006, 1, 1.006);
  noz.g.add(nozzleGlow);
}
const fire = { level: 0, thr: 1, spin: 0, phase: -1, on: false, busy: false };
function updatePlume() {
  plumeU.uT.value = T; plumeU.uL.value = fire.level;
  plumeGroup.visible = fire.level > 0.005;
  const s = 0.55 + 0.45 * fire.thr;
  plumeGroup.scale.set(0.85 + 0.15 * fire.thr, s * (0.6 + 0.4 * fire.level), 0.85 + 0.15 * fire.thr);
  diamonds.forEach((d, i) => { const f = 0.75 + 0.25 * Math.sin(T * 0.04 + i * 2.1); const w = (eng.spike ? 0.9 : eng.re) * (1.1 - i * 0.12); d.scale.set(w * 1.3, w * 0.55, 1); d.material.opacity = fire.level * f * (1 - i * 0.16) * fire.thr; });
  nozzleGlowMat.uniforms.uL.value = fire.level * (0.55 + 0.45 * fire.thr);
  fireLight.position.set(0, exitY - 1.2, 0.6);
  fireLight.intensity = fire.level * (30 + 18 * Math.sin(T * 0.05)) * fire.thr;
}

/* ---------- test stand ---------- */
const stand = new THREE.Group(); scene.add(stand);
{
  const fm = M.frame(); fm.transparent = true;
  for (const [x, z] of [[-1.9, -1.6], [1.9, -1.6], [-1.9, 1.6], [1.9, 1.6]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 7.8, 0.12), fm); p.position.set(x, 0.5, z); stand.add(p); }
  for (const z of [-1.6, 1.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.12, 0.12), fm); b.position.set(0, 4.0, z); stand.add(b); }
  for (const x of [-1.9, 1.9]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.3), fm); b.position.set(x, 4.0, 0); stand.add(b); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.16, 0.5), fm); beam.position.set(0, 3.98, 0); stand.add(beam);
}
let standOp = 0;
function setStandOpacity(a) { standOp = a; stand.visible = a > 0.01; stand.children.forEach((c) => (c.material.opacity = a)); }
setStandOpacity(0);

/* ---------- camera ---------- */
const cs = { tx: 0, ty: 0.6, tz: 0, r: 14, th: 0.6, ph: 0.16, auto: true, shake: 0 };
const VIEWS = {
  explore: { tx: 0.15, ty: -0.45, tz: 0, r: 21, th: 0.62, ph: 0.14 },
  assemble: { tx: 0.1, ty: -0.3, tz: 0, r: 28, th: 0.42, ph: 0.15 },
  fire: { tx: 0.3, ty: -2.1, tz: 0, r: 25, th: 0.85, ph: 0.08 },
};
function flyTo(v, dur = 1400) { const s = { ...cs }; return tween(dur, (p) => { for (const k of ['tx', 'ty', 'tz', 'r', 'th', 'ph']) cs[k] = lerp(s[k], v[k], p); }); }
let rotAcc = 0;
function updateCamera(dt) {
  if (cs.auto) rotAcc += dt * 0.00011;
  const th = cs.th + rotAcc, ph = cs.ph;
  camera.position.set(cs.tx + cs.r * Math.sin(th) * Math.cos(ph), cs.ty + cs.r * Math.sin(ph), cs.tz + cs.r * Math.cos(th) * Math.cos(ph));
  const sh = cs.shake * fire.level * fire.thr;
  camera.position.x += Math.sin(T * 0.11) * sh * 0.03 + Math.sin(T * 0.23) * sh * 0.02;
  camera.position.y += Math.sin(T * 0.13 + 1) * sh * 0.03;
  camera.lookAt(cs.tx, cs.ty, cs.tz);
}

/* ---------- UI ---------- */
let mode = 'explore', showLabels = false, xray = false, exploded = false, hoverPid = null, focusPid = null;
const info = $('#info'), panel = $('#panel');
const ORDER = ['gimbal', 'injector', 'chamber', 'throat', 'nozzle', 'regen', 'manifold', 'oxPump', 'fuelPump', 'oxPre', 'fuelPre', 'loxLine', 'fuelLine', 'actuators', 'igniter'];
const partList = () => ORDER.filter((id) => parts.some((p) => p.id === id));
function setInfo(k, title, val, text, idx) {
  info.innerHTML = `<div class="row"><span class="k">${k}</span><span class="k">${eng.s}</span></div><h3>${title}</h3>${val ? `<div class="v">${val}</div>` : ''}<p>${text}</p>${idx ? `<div class="nav2"><span>‹ prev</span><span>${idx}</span><span>next ›</span></div>` : ''}`;
}
function partInfo(id, kick = 'Part') {
  const list = partList(); const i = list.indexOf(id); const [n, d] = variantDesc(id);
  setInfo(`${kick} ${String(i + 1).padStart(2, '0')} / ${list.length}`, n, '', d, `${String(i + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`);
}
function defaultInfo() {
  if (mode === 'explore') setInfo(eng.cycle, `${eng.s} engine, ${eng.n.toLowerCase()}`, '', 'Hover any part to see what it does. Drag to spin the engine, or blow it apart with Explode.');
  if (mode === 'assemble') setInfo('Assemble', 'Build it part by part', `${partList().length} parts`, 'Start at the gimbal and work down. Each part snaps into place and tells you why it is there.');
  if (mode === 'fire') setInfo('Hot fire', 'Light it on the test stand', `${fmt(eng.thrust)} kN at full throttle`, 'Chill the lines, spin up the pumps, ignite. Then move the throttle and watch pressure and thrust follow.');
}
function explorePanel() {
  const mdot = (eng.thrust * 1000) / (eng.isp * 9.81);
  panel.innerHTML = `<div class="k">Engine ${ENGINES.indexOf(eng) + 1} of ${ENGINES.length}</div><h4>${eng.cycle}</h4>
  <p style="font:400 12.5px/1.5 Inter;color:#5f5b54;margin-top:8px">${eng.blurb}</p>
  <div style="margin-top:8px">
  ${[['Propellants', eng.n], ['Fuel', `${eng.fuel}, ${eng.fuelT}`], ['Thrust', `~${fmt(eng.thrust)} kN`], ['Chamber pressure', `~${eng.pc} bar`], ['Efficiency (Isp)', `~${eng.isp} s`], ['Mixture, O/F', eng.of], ['Propellant flow', `~${fmt(mdot)} kg/s`], ['Parts in this model', partList().length]]
    .map(([a, b], i, arr) => `<div style="display:flex;justify-content:space-between;font:500 12.5px Inter;padding:6.5px 0;${i < arr.length - 1 ? 'border-bottom:1px solid var(--line)' : ''}"><span style="color:var(--mute);font-weight:400">${a}</span><span>${b}</span></div>`).join('')}</div>`;
}
let asmStep = 0;
function assemblePanel() {
  const list = partList();
  panel.innerHTML = `<div class="k">Assembly · ${asmStep} / ${list.length}</div><h4>Checklist</h4>
  <div class="cl">${list.map((id, i) => `<div class="${i < asmStep ? 'done' : i === asmStep ? 'cur' : ''}"><i>${i < asmStep ? '✓' : ''}</i>${variantDesc(id)[0]}</div>`).join('')}</div>
  <div class="row2"><button class="btn ghost" id="next">Next part</button><button class="btn" id="all">Assemble all</button></div>`;
}
const PH = ['Chill', 'Spin-up', 'Ignite', 'Main', 'Off'];
function firePanel() {
  const pct = ((fire.thr - 0.4) / 0.6) * 100;
  panel.innerHTML = `<div class="k">Test stand · ${eng.s}</div><h4>Hot fire</h4>
  <div class="phase">${PH.map((p, i) => `<span class="${i === fire.phase ? 'on' : i < fire.phase ? 'done' : ''}">${p}</span>`).join('')}</div>
  <div class="g"><div class="row"><small>Thrust</small><b id="gT">0 kN</b></div><div class="bar"><i id="bT"></i></div></div>
  <div class="g"><div class="row"><small>Chamber pressure</small><b id="gP">0 bar</b></div><div class="bar"><i id="bP"></i></div></div>
  <div class="g"><div class="row"><small>Turbopumps</small><b id="gR">0%</b></div><div class="bar"><i id="bR"></i></div></div>
  <div class="g"><div class="row"><small>Propellant flow</small><b id="gM">0 kg/s</b></div><div class="bar"><i id="bM"></i></div></div>
  <div class="sl"><div class="row"><span style="color:var(--mute)">Throttle</span><span id="thv">${Math.round(fire.thr * 100)}%</span></div>
  <div class="track" id="trk"><div class="fill" style="width:${pct}%"></div><div class="knob" id="knob" style="left:${pct}%"></div></div></div>
  <div class="row2"><button class="btn fire" id="ign">Ignite</button><button class="btn ghost" id="cut">Shutdown</button></div>`;
}
function updateGauges() {
  if (mode !== 'fire') return;
  const lv = fire.level, th = fire.thr;
  const F = eng.thrust * lv * th, P = eng.pc * lv * th, R = fire.spin * (0.55 + 0.45 * th) * 100, Md = ((eng.thrust * 1000) / (eng.isp * 9.81)) * lv * th;
  const set = (id, txt, b, w) => { const e = document.getElementById(id); if (e) e.textContent = txt; const bb = document.getElementById(b); if (bb) bb.style.width = w + '%'; };
  set('gT', `${fmt(F)} kN`, 'bT', (F / eng.thrust) * 100);
  set('gP', `${fmt(P)} bar`, 'bP', (P / eng.pc) * 100);
  set('gR', `${Math.round(R)}%`, 'bR', R);
  set('gM', `${fmt(Md)} kg/s`, 'bM', lv * th * 100);
}
function renderPanel() { if (mode === 'explore') explorePanel(); if (mode === 'assemble') assemblePanel(); if (mode === 'fire') firePanel(); }
function icon(e) {
  if (e.spike) return `<svg width="26" height="34" viewBox="0 0 26 34"><rect x="5" y="2" width="16" height="6" rx="2" fill="#1c1b19"/><path d="M8 8 L18 8 L14 32 L12 32 Z" fill="#8a877f"/></svg>`;
  const w = Math.round(6 + e.re * 9), h = Math.round(12 + e.nl * 4);
  return `<svg width="26" height="34" viewBox="0 0 26 34"><rect x="9" y="2" width="8" height="7" rx="2" fill="#1c1b19"/><path d="M11 9 L15 9 L15 11 Q${13 + w / 2} ${11 + h * 0.4} ${13 + w / 2} ${Math.min(33, 11 + h)} L${13 - w / 2} ${Math.min(33, 11 + h)} Q${13 - w / 2} ${11 + h * 0.4} 11 11 Z" fill="#8a877f"/></svg>`;
}
function renderMk() { $('#mk').innerHTML = ENGINES.map((e, i) => `<div class="m ${e === eng ? 'on' : ''}" data-i="${i}">${icon(e)}<div><div class="s">${e.s}</div><div class="n">${e.n}</div></div></div>`).join(''); }

/* ---------- part state ---------- */
function applyParts() {
  for (const p of parts) {
    p.g.position.copy(p.explode).multiplyScalar(1 - p.p);
    const hov = p.id === hoverPid || p.id === focusPid;
    const xr = xray && !['loxLine', 'fuelLine', 'oxPump', 'fuelPump', 'oxPre', 'fuelPre'].includes(p.id);
    p.g.traverse((m) => {
      if (!m.isMesh || m === nozzleGlow) return;
      const mm = m.material;
      mm.opacity = p.op * (xr ? 0.16 : 1);
      mm.depthWrite = mm.opacity > 0.9;
      if (mm.emissive) { mm.emissive.set(hov ? 0xff6a4d : 0x000000); mm.emissiveIntensity = hov ? 0.16 : 0; }
    });
  }
}
function explodeAll(on, dur = 1100) {
  exploded = on; const st = parts.map((p) => p.p);
  return tween(dur, (k) => parts.forEach((p, i) => (p.p = lerp(st[i], on ? 0 : 1, k))));
}

/* ---------- modes ---------- */
const veil = document.createElement('div');
veil.style.cssText = 'position:fixed;inset:0;background:#ece8e1;opacity:0;pointer-events:none;z-index:2';
document.body.appendChild(veil);
function fadeVeil(on, col = '#ece8e1') { veil.style.background = col; const a = parseFloat(veil.style.opacity) || 0; return tween(320, (p) => (veil.style.opacity = lerp(a, on ? 1 : 0, p))); }
let night = 0;
function setNight(on, dur = 1200) {
  const a = night;
  return tween(dur, (p) => {
    night = lerp(a, on ? 1 : 0, p);
    $('#bgD').style.opacity = night;
    floorMat.uniforms.c.value.set(0x9a958a).lerp(new THREE.Color(0x6a6a70), night);
    hemi.intensity = lerp(0.7, 0.25, night); sun.intensity = lerp(1.3, 0.55, night);
    scene.environmentIntensity = lerp(1, 0.55, night);
    setStandOpacity(night);
    document.body.classList.toggle('night', night > 0.5);
  });
}
async function setMode(m) {
  const over = $('#over');
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
  if (m === 'lesson' || m === 'quiz') { showOverlay(m); return; }
  over.style.display = 'none';
  if (m === mode) return;
  const prev = mode; mode = m;
  focusPid = null;
  $('#tools').style.display = m === 'fire' ? 'none' : 'flex';
  if (prev === 'fire') { await shutdown(true); setNight(false); flow.lox = flow.fuel = 0; }
  if (m === 'assemble') {
    asmStep = 0; renderPanel(); defaultInfo();
    parts.forEach((p) => (p.op = 1));
    flyTo(VIEWS.assemble, 1300);
    await explodeAll(true, 900);
    await tween(400, (k) => parts.forEach((p) => (p.op = lerp(1, 0.22, k))));
    return;
  }
  if (prev === 'assemble') { parts.forEach((p) => (p.op = 1)); explodeAll(false, 900); }
  if (m === 'fire') {
    if (exploded) explodeAll(false, 700);
    xray = false; document.querySelector('#tools [data-t="xray"]').classList.remove('on');
    showLabels = false; document.querySelector('#tools [data-t="labels"]').classList.remove('on');
    fire.phase = -1; renderPanel(); defaultInfo();
    setNight(true); cs.shake = 1;
    await flyTo(VIEWS.fire, 1600);
    return;
  }
  cs.shake = 0;
  renderPanel(); defaultInfo();
  await flyTo(VIEWS[m], 1400);
}
function showOverlay(m) {
  const over = $('#over'); over.style.display = 'block';
  if (m === 'lesson') {
    over.innerHTML = `<div class="k">Lesson 04 · Engine cycles</div><h2>Why a full-flow engine throws nothing away</h2>
    <p>Every big rocket engine needs turbopumps, and every turbopump needs a turbine spun by hot gas. The question is where that gas comes from and where it goes after.</p>
    <p>A gas generator dumps it overboard. A staged combustion engine sends it into the chamber. A full-flow engine does that twice: one preburner rich in oxygen, one rich in fuel, and every gram of propellant ends up making thrust.</p>
    <button class="btn" id="tryit" style="width:auto;padding:10px 18px">Fire it on the test stand</button>`;
  } else {
    quiz = null;
    over.innerHTML = `<div class="k">Quiz · question 3 of 10</div><h2>Where in the engine does the exhaust first reach the speed of sound?</h2>
    ${['In the injector', 'At the throat', 'At the end of the nozzle', 'Inside the turbopump'].map((o, i) => `<div class="opt" data-a="${i}"><span>${o}</span><span class="k"></span></div>`).join('')}`;
  }
}
let quiz = null;
function answer(i) {
  if (quiz !== null) return; quiz = i;
  document.querySelectorAll('.opt').forEach((o) => { const a = +o.dataset.a; if (a === 1) { o.classList.add('ok'); o.lastChild.textContent = 'Correct'; } else if (a === i) { o.classList.add('bad'); o.lastChild.textContent = 'Not quite'; } });
  const p = document.createElement('p'); p.textContent = 'At the throat, the narrowest point. Squeezed through it, the gas hits Mach 1, and the widening nozzle after it pushes it faster still, to around Mach 3 or 4 at the exit.';
  $('#over').appendChild(p);
}
async function switchEngine(i) {
  if (ENGINES[i] === eng || fire.busy) return;
  await fadeVeil(true, night > 0.5 ? '#131417' : '#ece8e1');
  if (fire.on) { fire.on = false; fire.level = 0; fire.spin = 0; fire.phase = -1; flow.lox = flow.fuel = 0; }
  eng = ENGINES[i]; buildEngine(eng);
  if (mode === 'assemble') { asmStep = 0; parts.forEach((p) => { p.p = 0; p.op = 0.22; }); }
  else if (exploded) parts.forEach((p) => (p.p = 0));
  renderMk(); renderPanel(); defaultInfo();
  await fadeVeil(false);
}

/* ---------- assemble ---------- */
async function placeNext() {
  const list = partList(); if (asmStep >= list.length) return false;
  const id = list[asmStep]; const p = parts.find((q) => q.id === id);
  focusPid = id; partInfo(id, 'Placed');
  asmStep++; assemblePanel();
  const p0 = p.p;
  await tween(520, (k) => { p.p = lerp(p0, 1, k); p.op = lerp(0.22, 1, Math.min(1, k * 2)); }, eBack);
  await wait(60);
  focusPid = null;
  return true;
}
let asmBusy = false;
async function assembleAll() { if (asmBusy) return; asmBusy = true; while (await placeNext()) await wait(90); asmBusy = false; setInfo('Assembled', 'Ready for the test stand', `${partList().length} of ${partList().length} parts`, 'Every part is in place. Take it to Hot fire and light it.'); }

/* ---------- hot fire ---------- */
async function ignite() {
  if (fire.busy || fire.on) return; fire.busy = true;
  fire.phase = 0; firePanel(); setInfo('T minus 3', 'Chill-down', '', 'Cold propellant flows through the pumps first so nothing boils or cracks when the real flow starts.');
  const lox = parts.find((p) => p.id === 'loxLine');
  await tween(1100, (p) => { flow.lox = p; flow.speed = 0.6; });
  fire.phase = 1; firePanel(); setInfo('T minus 2', 'Spin-up', '', 'The turbines start turning and the pumps climb toward full speed. Both propellants are now flowing.');
  await tween(1000, (p) => { flow.fuel = p; fire.spin = p * 0.7; flow.speed = 0.6 + p * 0.9; updateGauges(); });
  fire.phase = 2; firePanel(); setInfo('T minus 1', 'Ignition', '', 'The igniter lights the mixture in the chamber. Pressure starts to build.');
  await tween(500, (p) => { fire.level = p * 0.35; fire.spin = 0.7 + 0.15 * p; updateGauges(); });
  fire.phase = 3; firePanel(); fire.on = true;
  await tween(900, (p) => { fire.level = 0.35 + 0.65 * p; fire.spin = 0.85 + 0.15 * p; flow.speed = 1.5 + p; updateGauges(); }, eOut);
  setInfo('Mainstage', `${fmt(eng.thrust * fire.thr)} kN of thrust`, `${eng.pc} bar in the chamber`, `About ${fmt((eng.thrust * 1000) / (eng.isp * 9.81))} kg of propellant every second. Move the throttle and watch everything follow.`);
  fire.busy = false;
  void lox;
}
async function shutdown(quick) {
  if (!fire.on && fire.level < 0.01) return;
  fire.busy = true; fire.phase = 4; if (mode === 'fire') firePanel();
  const l0 = fire.level, s0 = fire.spin;
  await tween(quick ? 300 : 1100, (p) => { fire.level = l0 * (1 - p); fire.spin = s0 * (1 - p); flow.lox = flow.fuel = 1 - p; updateGauges(); });
  fire.on = false; fire.busy = false;
  if (mode === 'fire' && !quick) setInfo('Shutdown', 'Clean cutoff', '', 'Valves close in sequence, oxygen last, so the engine never runs fuel rich and hot on the way down.');
}
function setThrottle(cx) {
  const trk = $('#trk'); if (!trk) return;
  const r = trk.getBoundingClientRect(); const p = clamp((cx - r.left) / r.width, 0, 1);
  fire.thr = 0.4 + 0.6 * p;
  $('#thv').textContent = Math.round(fire.thr * 100) + '%';
  trk.querySelector('.fill').style.width = p * 100 + '%'; $('#knob').style.left = p * 100 + '%';
  updateGauges();
}

/* ---------- input ---------- */
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
const ptr = { down: false, lx: 0, ly: 0, slider: false };
function hoverAt(x, y) {
  if (mode === 'fire' || $('#over').style.display === 'block') return;
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const meshes = []; parts.forEach((p) => p.g.traverse((m) => { if (m.isMesh && m !== nozzleGlow) meshes.push(m); }));
  const hit = ray.intersectObjects(meshes, false)[0];
  const pid = hit ? hit.object.userData.pid : null;
  if (pid !== hoverPid) { hoverPid = pid; if (pid && mode === 'explore') partInfo(pid); }
}
document.addEventListener('click', (e) => {
  const t = e.target;
  const nb = t.closest('#nav button'); if (nb) { setMode(nb.dataset.m); return; }
  const m = t.closest('.m'); if (m) { switchEngine(+m.dataset.i); return; }
  const tb = t.closest('#tools button');
  if (tb) {
    const k = tb.dataset.t;
    if (k === 'labels') { showLabels = !showLabels; tb.classList.toggle('on', showLabels); }
    if (k === 'rotate') { cs.auto = !cs.auto; tb.classList.toggle('on', cs.auto); }
    if (k === 'explode' && mode === 'explore') { const on = !exploded; explodeAll(on); tb.classList.toggle('on', on); flyTo(on ? { ...VIEWS.explore, r: 28, ty: -0.2 } : VIEWS.explore, 1100); }
    if (k === 'xray') { xray = !xray; tb.classList.toggle('on', xray); flow.speed = 0.8; tween(600, (p) => { flow.lox = flow.fuel = xray ? p : 1 - p; }); }
    if (k === 'reset') flyTo(VIEWS[mode === 'lesson' || mode === 'quiz' ? 'explore' : mode]);
    return;
  }
  if (t.closest('#next')) { placeNext(); return; }
  if (t.closest('#all')) { assembleAll(); return; }
  if (t.closest('#ign')) { ignite(); return; }
  if (t.closest('#cut')) { shutdown(false); return; }
  if (t.closest('#tryit')) { setMode('fire'); return; }
  const op = t.closest('.opt'); if (op) { answer(+op.dataset.a); return; }
});
canvas.addEventListener('pointerdown', (e) => { ptr.down = true; ptr.lx = e.clientX; ptr.ly = e.clientY; });
addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('#trk')) { ptr.slider = true; setThrottle(e.clientX); } });
addEventListener('pointerup', () => { ptr.down = false; ptr.slider = false; });
addEventListener('pointermove', (e) => {
  if (DEMO) return;
  if (ptr.slider) { setThrottle(e.clientX); return; }
  if (ptr.down) { cs.th -= (e.clientX - ptr.lx) * 0.005; cs.ph = clamp(cs.ph + (e.clientY - ptr.ly) * 0.004, -0.3, 1.2); ptr.lx = e.clientX; ptr.ly = e.clientY; return; }
  if (e.target === canvas) hoverAt(e.clientX, e.clientY); else hoverPid = null;
});
canvas.addEventListener('wheel', (e) => { cs.r = clamp(cs.r * (1 + e.deltaY * 0.001), 6, 40); }, { passive: true });

/* ---------- labels ---------- */
const LBL = ['gimbal', 'oxPump', 'fuelPump', 'oxPre', 'injector', 'chamber', 'throat', 'nozzle', 'regen', 'loxLine'];
const labelsEl = $('#labels');
const labelDivs = LBL.map(() => { const d = document.createElement('div'); labelsEl.appendChild(d); return d; });
let labelA = 0;
function updateLabels() {
  labelA = lerp(labelA, showLabels && mode !== 'fire' ? 1 : 0, 0.2);
  LBL.forEach((id, k) => {
    const d = labelDivs[k]; const p = parts.find((q) => q.id === id);
    if (!p || labelA < 0.02) { d.style.display = 'none'; return; }
    const w = p.anchor.clone().add(p.g.position).add(engineGroup.position).project(camera);
    d.style.display = 'block'; d.style.opacity = labelA;
    d.style.left = (w.x * 0.5 + 0.5) * innerWidth + 16 + 'px'; d.style.top = (-w.y * 0.5 + 0.5) * innerHeight - 11 + 'px';
    d.textContent = variantDesc(id)[0];
  });
}

/* ---------- demo cursor ---------- */
const curEl = $('#cursor'), ringEl = $('#ring');
const cur = { x: 0, y: 0 };
if (DEMO) curEl.style.display = 'block';
function placeCursor() { curEl.style.transform = `translate(${cur.x - 5}px,${cur.y - 2}px)`; }
function moveTo(x, y, dur = 750) { const x0 = cur.x, y0 = cur.y; return tween(dur, (p) => { cur.x = lerp(x0, x, p); cur.y = lerp(y0, y, p); placeCursor(); const el = document.elementFromPoint(cur.x, cur.y); if (el === canvas) hoverAt(cur.x, cur.y); else hoverPid = null; }); }
function ripple() { ringEl.style.left = cur.x + 'px'; ringEl.style.top = cur.y + 'px'; tween(420, (p) => { ringEl.style.opacity = 0.7 * (1 - p); ringEl.style.transform = `translate(-50%,-50%) scale(${0.4 + p})`; }, eOut); }
function center(sel) { const el = $(sel); const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
async function click(sel, dur = 750) { const [x, y] = center(sel); await moveTo(x, y, dur); await wait(110); ripple(); const el = document.elementFromPoint(cur.x, cur.y); if (el) el.click(); await wait(150); }
function partScreen(id) { const p = parts.find((q) => q.id === id); const w = p.anchor.clone().add(p.g.position).add(engineGroup.position).project(camera); return [(w.x * 0.5 + 0.5) * innerWidth, (-w.y * 0.5 + 0.5) * innerHeight]; }
async function hoverPart(id, dur = 850, dx = -10, dy = 0) { const [x, y] = partScreen(id); await moveTo(x + dx, y + dy, dur); }
async function dragThrottle(to, dur = 1000) {
  const [kx, ky] = center('#knob'); await moveTo(kx, ky, 600); await wait(100);
  const r = $('#trk').getBoundingClientRect(); const x0 = cur.x, x1 = r.left + r.width * ((to - 0.4) / 0.6);
  await tween(dur, (p) => { cur.x = lerp(x0, x1, p); placeCursor(); setThrottle(cur.x); });
}
async function director() {
  cur.x = innerWidth * 0.66; cur.y = innerHeight * 0.5; placeCursor();
  await wait(600);
  await hoverPart('chamber', 900, -20, 0); await wait(1300);
  await hoverPart('nozzle', 800, -30, 10); await wait(1200);
  await hoverPart('oxPump', 800, -12, 0); await wait(1200);
  await click('#tools button[data-t="explode"]', 750); await wait(1200);
  await hoverPart('injector', 700, -14, 0); await wait(1100);
  await click('#tools button[data-t="explode"]', 650); await wait(900);
  await click('#tools button[data-t="xray"]', 600); await wait(2000);
  await click('#tools button[data-t="xray"]', 400); await wait(200);
  await click('.m[data-i="5"]', 750); await wait(1500);
  await click('.m[data-i="0"]', 650); await wait(900);
  await click('#nav button[data-m="assemble"]', 750); await wait(1500);
  await click('#all', 650);
  while (asmBusy) await wait(100);
  await wait(800);
  await click('#nav button[data-m="fire"]', 750); await wait(1700);
  await click('#ign', 650);
  while (fire.busy) await wait(100);
  await wait(1500);
  await dragThrottle(0.55, 1000); await wait(1300);
  await dragThrottle(1.0, 900); await wait(1600);
  await click('#cut', 700);
  while (fire.busy) await wait(100);
  await wait(500);
  await click('#nav button[data-m="quiz"]', 750); await wait(1200);
  await click('.opt[data-a="1"]', 750); await wait(2100);
  await click('#nav button[data-m="explore"]', 750); await wait(2000);
  window.__done = true;
}

/* ---------- loop ---------- */
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
function frame(dt) {
  T += dt;
  stepTweens();
  applyParts();
  updateFlows(dt);
  updatePlume();
  updateGauges();
  updateCamera(dt);
  updateLabels();
  renderer.render(scene, camera);
}
async function boot() {
  resize();
  await Promise.all(['400 12px Inter', '500 12px Inter', '600 12px Inter', '400 12px Mono', '600 12px Mono', '400 12px Serif', '600 12px Serif'].map((f) => document.fonts.load(f)));
  buildEngine(eng); renderMk(); renderPanel(); defaultInfo();
  Object.assign(cs, VIEWS.explore);
  if (RENDER) { window.__advance = (ms) => frame(ms); window.__ready = true; director(); }
  else { let last = performance.now(); const loop = (t) => { frame(Math.min(50, t - last)); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop); if (DEMO) director(); }
}
boot();
