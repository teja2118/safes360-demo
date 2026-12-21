import * as THREE from 'three';

/**
 * Procedural concept model of the SafeS 360° shoe: a high-top with a removable GPS module at the heel and a
 * pulse sensor above the ankle bone. Units are arbitrary; +x is the toe, +y is up, +z is the outer side.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Plan-view outline, starting at the heel and running along the outer side.
const OUTLINE = new THREE.CatmullRomCurve3([
  V(-1.36, 0, 0), V(-1.25, 0, 0.3), V(-0.85, 0, 0.43), V(-0.25, 0, 0.42), V(0.35, 0, 0.5), V(0.85, 0, 0.51), V(1.22, 0, 0.35), V(1.38, 0, 0.02),
  V(1.24, 0, -0.32), V(0.85, 0, -0.48), V(0.35, 0, -0.46), V(-0.25, 0, -0.36), V(-0.85, 0, -0.4), V(-1.25, 0, -0.29),
], true, 'centripetal');
const N = 192;
const outline = OUTLINE.getSpacedPoints(N);
const at = (t: number) => { const f = (((t % 1) + 1) % 1) * N; const i = Math.floor(f); return outline[i].clone().lerp(outline[i + 1] ?? outline[0], f - i); };
const spring = (x: number) => 0.15 * smooth(0.45, 1.45, x) ** 1.5 + 0.03 * smooth(-1.0, -1.45, x);
const TOE = 0.5;

/** Point on the upper: t runs around the foot, v from the sole (0) to the collar (1). */
function upper(t: number, v: number, offset = 0): THREE.Vector3 {
  const point = (tt: number, vv: number) => {
    const p0 = at(tt);
    const front = smooth(-0.15, 1.25, p0.x);
    const phi = tt * 2 * Math.PI;
    const p3 = V(-0.74 - Math.cos(phi) * 0.45, 1.5 - 0.09 * Math.sin(phi) ** 2 + 0.05 * -Math.cos(phi), Math.sin(phi) * 0.325);
    p0.y = 0.27;
    const p1 = V(p0.x * 1.015, 0.27 + 0.38 + 0.06 * (1 - front), p0.z * 1.12);
    const p2 = V(p3.x + 0.5 * front + 0.02, p3.y - 0.46 - 0.16 * front, p3.z * (1.0 - 0.1 * front));
    const u = 1 - vv;
    const p = p0.multiplyScalar(u ** 3).addScaledVector(p1, 3 * u * u * vv).addScaledVector(p2, 3 * u * vv * vv).addScaledVector(p3, vv ** 3);
    p.y += spring(p.x) * (1 - vv * 0.6);
    return p;
  };
  const p = point(t, v);
  if (offset) {
    const e = 0.004;
    const dt = point(t + e, v).sub(point(t - e, v));
    const dv = point(t, Math.min(1, v + e)).sub(point(t, Math.max(0, v - e)));
    p.addScaledVector(dv.cross(dt).normalize().negate(), offset);
  }
  return p;
}

function surface(f: (t: number, v: number) => THREE.Vector3, nt: number, nv: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nt; i++) { const p = f(i / nt, j / nv); pos.push(p.x, p.y, p.z); uv.push(i / nt, j / nv); }
  const w = nt + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nt; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Paints panels, stitching and knit. Horizontal = around the foot, vertical = sole to collar. */
function paint(kind: 'color' | 'bump') {
  const W = 4096, H = 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const X = (t: number) => t * W, Y = (v: number) => (1 - v) * H;
  const color = kind === 'color';
  g.fillStyle = color ? '#eef3f9' : '#777'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? 0 : 6; x < W; x += 12) {
    g.fillStyle = color ? 'rgba(120,150,190,.20)' : '#4d4d4d';
    g.beginPath(); g.ellipse(x, y, 3.6, 2.2, 0.5, 0, 7); g.fill();
  }
  type P = [number, number][];
  const shape = (pts: P) => {
    g.beginPath(); g.moveTo(X(pts[0][0]), Y(pts[0][1]));
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(X(pts[i][0]), Y(pts[i][1]), X((pts[i][0] + pts[i + 1][0]) / 2), Y((pts[i][1] + pts[i + 1][1]) / 2));
    g.lineTo(X(pts[pts.length - 1][0]), Y(pts[pts.length - 1][1])); g.closePath();
  };
  const panel = (pts: P, fill: string | CanvasGradient, stitch = 'rgba(255,255,255,.55)') => {
    g.save(); shape(pts); g.fillStyle = color ? fill : '#c4c4c4';
    if (color) { g.shadowColor = 'rgba(4,20,48,.35)'; g.shadowBlur = 14; }
    g.fill(); g.restore();
    g.save(); shape(pts); g.clip(); shape(pts); g.lineWidth = 34; g.strokeStyle = 'transparent'; g.stroke();
    g.setLineDash([14, 9]); g.lineWidth = 30; g.strokeStyle = color ? fill : '#c4c4c4'; g.stroke(); g.restore();
    g.save(); shape(pts); g.setLineDash([13, 9]); g.lineWidth = 3; g.strokeStyle = color ? stitch : '#555'; g.stroke(); g.restore();
  };
  const navy = g.createLinearGradient(0, 0, 0, H); navy.addColorStop(0, '#123a72'); navy.addColorStop(1, '#0a2146');
  const blue = g.createLinearGradient(0, 0, 0, H); blue.addColorStop(0, '#5fb2ff'); blue.addColorStop(1, '#1863f0');
  // Foxing around the base and the toe cap.
  panel([[-0.02, 0], [-0.02, 0.15], [0.2, 0.12], [0.34, 0.16], [0.43, 0.36], [0.5, 0.42], [0.57, 0.36], [0.66, 0.16], [0.8, 0.12], [1.02, 0.15], [1.02, 0]], navy);
  for (const m of [0, 1]) {
    const s = (pts: P): P => pts.map(([t, v]) => [m ? 1 - t : t, v]);
    // Heel counter that holds the GPS module.
    panel(s([[-0.02, 0.1], [0.1, 0.12], [0.115, 0.42], [0.075, 0.68], [0.05, 0.84], [-0.02, 0.86]]), navy);
    // Two swept support bands.
    panel(s([[0.13, 0.12], [0.22, 0.36], [0.33, 0.62], [0.39, 0.74], [0.405, 0.62], [0.35, 0.42], [0.26, 0.14]]), blue);
    panel(s([[0.275, 0.14], [0.35, 0.36], [0.405, 0.56], [0.41, 0.46], [0.37, 0.3], [0.315, 0.14]]), '#a9d4ff', 'rgba(20,70,150,.5)');
    // Eyestay.
    panel(s([[0.405, 0.36], [0.4, 0.6], [0.375, 0.86], [0.36, 1.02], [0.43, 1.02], [0.442, 0.7], [0.452, 0.4]]), '#ffffff', 'rgba(20,70,150,.45)');
    // Ankle patch around the pulse sensor.
    panel(s([[0.13, 0.74], [0.13, 0.95], [0.21, 0.97], [0.3, 0.95], [0.3, 0.74], [0.21, 0.7]]), navy);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function label(text: string, size: [number, number], font: string, fill: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * size[1]) / size[0]);
  const g = c.getContext('2d')!;
  g.fillStyle = fill; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, c.height / 2);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ map, transparent: true }));
}

function roundedBox(w: number, h: number, d: number, r: number, mat: THREE.Material) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 5, curveSegments: 12 });
  g.translate(0, 0, -d / 2);
  return new THREE.Mesh(g, mat);
}

export interface Shoe { group: THREE.Group; module: THREE.Group; charger: THREE.Group }

export function createShoe(): Shoe {
  const group = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = group) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  const bump = paint('bump');
  const fabric = new THREE.MeshPhysicalMaterial({ map: paint('color'), bumpMap: bump, bumpScale: 1.6, roughness: 0.72, sheen: 0.5, sheenColor: new THREE.Color('#bcd9ff'), sheenRoughness: 0.5, side: THREE.DoubleSide });
  const rubber = new THREE.MeshPhysicalMaterial({ color: '#f7fafe', roughness: 0.48, clearcoat: 0.15, side: THREE.DoubleSide });
  const navy = new THREE.MeshPhysicalMaterial({ color: '#0b2850', roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide });
  const lining = new THREE.MeshStandardMaterial({ color: '#16345f', roughness: 0.95, side: THREE.DoubleSide });
  const padded = new THREE.MeshPhysicalMaterial({ color: '#12315f', roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#5f8fd0'), sheenRoughness: 0.6, side: THREE.DoubleSide });
  const shell = new THREE.MeshPhysicalMaterial({ color: '#10213d', roughness: 0.28, metalness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const glow = new THREE.MeshStandardMaterial({ color: '#8fd0ff', emissive: '#2f8dff', emissiveIntensity: 2.2 });
  const metal = new THREE.MeshStandardMaterial({ color: '#d9e2ec', metalness: 0.95, roughness: 0.25 });
  const lace = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });

  // ---- sole
  const ring = (profile: [number, number][]) => (t: number, v: number) => {
    const f = v * (profile.length - 1), i = Math.min(profile.length - 2, Math.floor(f));
    const [s0, y0] = profile[i], [s1, y1] = profile[i + 1], k = f - i;
    const p = at(t); const s = s0 + (s1 - s0) * k;
    const heel = 1 - smooth(-1.4, 0.5, p.x);
    const y = y0 + (y1 - y0) * k;
    return V(p.x * (1 + (s - 1) * 0.55), y * (1 + heel * 0.22) + spring(p.x), p.z * s);
  };
  const cap = (y: number, s: number, mat: THREE.Material) => add(surface((t, v) => { const p = at(t); return V(p.x * (1 + (s - 1) * 0.55) * v, y + spring(p.x * v), p.z * s * v); }, N, 8), mat);
  add(surface(ring([[0.98, 0.07], [1.05, 0.095], [1.075, 0.15], [1.06, 0.21], [1.055, 0.26], [1.035, 0.305], [0.99, 0.315]]), N, 36), rubber);
  add(surface(ring([[0.9, 0], [1.0, 0.0], [1.045, 0.03], [1.05, 0.075], [0.97, 0.08]]), N, 16), navy);
  cap(0.0, 0.92, new THREE.MeshStandardMaterial({ color: '#2a5699', roughness: 0.7, side: THREE.DoubleSide }));
  const stripe = ring([[1.07, 0.165], [1.066, 0.19]]);
  add(surface((t, v) => stripe(t, v).multiply(V(1.003, 1, 1.006)), N, 1), new THREE.MeshStandardMaterial({ color: '#2f7dff', roughness: 0.4, side: THREE.DoubleSide }));
  for (let i = 0; i < 15; i++) {
    const x = -1.15 + i * 0.165, half = Math.abs(at(0.5 * ((x + 1.36) / 2.74)).z) * 0.82;
    const tread = add(new THREE.BoxGeometry(0.075, 0.05, half * 2), i % 4 === 2 ? new THREE.MeshStandardMaterial({ color: '#2f7dff', roughness: 0.6 }) : navy);
    tread.position.set(x, spring(x) - 0.026, 0); tread.rotation.y = i % 2 ? 0.14 : -0.14;
  }

  // ---- upper, lining and padded collar
  add(surface((t, v) => upper(t, v), N, 72), fabric);
  add(surface((t, v) => { const p = upper(t, 1 - v * 0.5); const c = V(-0.72 + 0.1 * v, p.y, 0); return p.lerp(c, 0.1 + 0.08 * v); }, N, 12), lining);
  add(surface((t, v) => { const p = upper(t, 0.5); return V(-0.6, 0.72, 0).lerp(V(p.x * 0.9, 0.72, p.z * 0.9), v); }, N, 4), lining);
  const collar = new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const p = upper(i / 48, 1); return p.lerp(V(-0.73, p.y, 0), 0.055); }), true);
  add(new THREE.TubeGeometry(collar, 160, 0.043, 16, true), padded);

  // ---- tongue, laces and the adjustable strap
  add(surface((t, v) => { const tt = TOE + (t - 0.5) * 0.15; const p = upper(tt, 0.9 + v * 0.1, 0.03); const r = smooth(0, 1, v); return p.add(V(0.03 * r, 0.1 * r, 0)); }, 24, 12), padded);
  const bow = (t0: number, v0: number, t1: number, v1: number, lift = 0.05, r = 0.02) =>
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const k = i / 12; return upper(t0 + (t1 - t0) * k, v0 + (v1 - v0) * k, 0.012 + lift * Math.sin(Math.PI * k) ** 0.6); })), 40, r, 10), lace);
  const eyes = [0.45, 0.515, 0.58, 0.645];
  eyes.forEach((v, i) => {
    for (const s of [-1, 1]) {
      const p = upper(TOE + s * 0.068, v, 0.008), q = upper(TOE + s * 0.068, v, 0.05);
      const e = add(new THREE.TorusGeometry(0.023, 0.008, 10, 24), metal); e.position.copy(p); e.lookAt(q);
      if (eyes[i + 1]) bow(TOE + s * 0.068, v, TOE - s * 0.068, eyes[i + 1], s > 0 ? 0.05 : 0.035);
    }
  });
  bow(TOE - 0.068, eyes[0], TOE + 0.068, eyes[0], 0.03);
  const strap = (lift: number, grow: number) => (t: number, v: number) => {
    const tt = TOE - 0.15 + t * 0.3; const mid = 0.775 + 0.02 * Math.cos((t - 0.5) * 5);
    return upper(tt, mid + (v - 0.5) * (0.135 + grow), lift * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.4));
  };
  add(surface(strap(0.04, 0), 64, 8), new THREE.MeshPhysicalMaterial({ color: '#1c63ec', roughness: 0.55, sheen: 0.4, side: THREE.DoubleSide }));
  add(surface(strap(0.022, 0.012), 64, 8), navy);
  const tag = roundedBox(0.13, 0.085, 0.006, 0.03, rubber); group.add(tag);
  tag.position.copy(upper(TOE - 0.1, 0.785, 0.052)); tag.lookAt(upper(TOE - 0.1, 0.785, 0.5));

  // ---- pulse sensor above the ankle bone, on both sides
  for (const t of [0.215, 0.785]) {
    const pod = new THREE.Group(); pod.position.copy(upper(t, 0.845, 0.012)); pod.lookAt(upper(t, 0.845, 0.5)); group.add(pod);
    const disc = add(new THREE.CylinderGeometry(0.115, 0.13, 0.045, 48), shell, pod); disc.rotation.x = Math.PI / 2;
    const halo = add(new THREE.TorusGeometry(0.082, 0.009, 12, 48), glow, pod); halo.position.z = 0.024;
    const ecg = new THREE.CatmullRomCurve3([V(-0.058, 0, 0), V(-0.026, 0, 0), V(-0.012, 0.034, 0), V(0.008, -0.034, 0), V(0.022, 0, 0), V(0.058, 0, 0)], false, 'catmullrom', 0.05);
    add(new THREE.TubeGeometry(ecg, 50, 0.0055, 8), glow, pod).position.z = 0.027;
  }

  // ---- removable GPS module on the heel
  const module = new THREE.Group(); group.add(module);
  const back = upper(0, 0.4, 0.012); module.position.copy(back); module.rotation.y = -Math.PI / 2; module.rotation.x = 0.03;
  module.add(Object.assign(roundedBox(0.34, 0.42, 0.09, 0.1, shell), { castShadow: true }));
  const ringGps = add(new THREE.TorusGeometry(0.1, 0.012, 12, 64), glow, module); ringGps.position.set(0, 0.06, 0.075);
  const pin = add(new THREE.ConeGeometry(0.036, 0.085, 24), glow, module); pin.rotation.z = Math.PI; pin.position.set(0, 0.038, 0.078); pin.scale.z = 0.4;
  const ball = add(new THREE.SphereGeometry(0.034, 24, 16), glow, module); ball.position.set(0, 0.078, 0.078); ball.scale.z = 0.4;
  const gps = label('GPS', [0.2, 0.075], '700 150px Arial', '#cfe6ff'); gps.position.set(0, -0.09, 0.073); module.add(gps);
  for (const x of [-0.07, 0, 0.07]) { const c = add(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 20), new THREE.MeshStandardMaterial({ color: '#f0c568', metalness: 1, roughness: 0.25 }), module); c.rotation.x = Math.PI / 2; c.position.set(x, -0.165, 0.072); }
  const tab = add(new THREE.TorusGeometry(0.07, 0.02, 12, 40, Math.PI), navy); tab.position.copy(upper(0, 0.97, 0.03)); tab.rotation.y = Math.PI / 2;

  // ---- magnetic charger, shown only in the charging view
  const charger = new THREE.Group(); charger.visible = false; group.add(charger);
  charger.position.copy(back).add(V(-0.24, 0, 0)); charger.rotation.y = -Math.PI / 2;
  const puck = roundedBox(0.26, 0.13, 0.07, 0.055, rubber); puck.position.y = -0.165; charger.add(puck);
  const led = add(new THREE.SphereGeometry(0.012, 16, 12), glow, charger); led.position.set(0.08, -0.165, 0.06);
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.165, 0.04), V(0, -0.2, 0.2), V(0.02, -0.42, 0.36), V(0.15, -0.585, 0.6), V(0.5, -0.585, 0.85), V(1.0, -0.585, 0.8)]), 80, 0.018, 12), lace, charger);
  return { group, module, charger };
}

export const VIEWS = {
  hero: { pos: [2.7, 1.9, 4.3], target: [0, 0.68, 0] },
  side: { pos: [0.05, 1.0, 5.2], target: [0, 0.7, 0] },
  rear: { pos: [-4.4, 1.55, 2.1], target: [-0.35, 0.72, 0] },
  front: { pos: [4.5, 1.9, 1.7], target: [0, 0.65, 0] },
  top: { pos: [0.3, 5.2, 1.2], target: [0, 0.3, 0] },
  sole: { pos: [0.6, -3.6, 3.4], target: [0, 0.45, 0] },
  gps: { pos: [-3.3, 1.15, 1.15], target: [-1.1, 0.72, 0] },
  pulse: { pos: [-1.3, 1.65, 2.6], target: [-0.6, 1.15, 0] },
  charging: { pos: [-3.5, 1.5, 2.0], target: [-1.05, 0.62, 0] },
} satisfies Record<string, { pos: [number, number, number]; target: [number, number, number] }>;
export type ViewName = keyof typeof VIEWS;

export function lightScene(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#9fb6d4');
  const panel = (c: string, i: number, w: number, h: number, p: [number, number, number]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); env.add(m); };
  panel('#ffffff', 5, 7, 3, [0, 6, 2]); panel('#ffffff', 3, 2, 6, [6, 2, 4]); panel('#7db8ff', 3, 2, 6, [-6, 2, 3]); panel('#23406b', 1, 20, 20, [0, -6, 0]);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(env, 0.04).texture; scene.environmentIntensity = 0.75;
  pm.dispose();
  const key = new THREE.DirectionalLight('#ffffff', 2.1); key.position.set(1.6, 7, 3); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 14; key.shadow.blurSamples = 25; key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  const rim = new THREE.DirectionalLight('#7fb9ff', 1.5); rim.position.set(-4, 3, -4);
  const under = new THREE.DirectionalLight('#dcebff', 1.1); under.position.set(1, -5, 3);
  scene.add(key, rim, under);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
}
