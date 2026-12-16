// True 3D geometry builder: extrusion + bevel + inflate + deformations + creased smooth normals
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DeformSettings, GeoSettings, ObjectType, ShapeType } from './types';

export interface Built { geometry: THREE.BufferGeometry; width: number; height: number; depth: number; tris: number; contours: THREE.Vector2[][] }

const rad = (d: number) => (d * Math.PI) / 180;
const hash2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm3 = (x: number, y: number) => 0.55 * vnoise(x, y) + 0.3 * vnoise(x * 2.1 + 5.2, y * 2.1 + 1.3) + 0.15 * vnoise(x * 4.3 + 9.1, y * 4.3 + 3.7);

function subdivide(src: number[], maxEdge: number): number[] {
  if (!isFinite(maxEdge)) return src;
  const m2 = maxEdge * maxEdge;
  const out: number[] = [];
  const st: number[] = [];
  for (let i = 0; i < src.length; i += 9) {
    for (let k = 0; k < 9; k++) st.push(src[i + k]);
    while (st.length) {
      const c = st.length - 9;
      const ax = st[c], ay = st[c + 1], az = st[c + 2], bx = st[c + 3], by = st[c + 4], bz = st[c + 5], cx = st[c + 6], cy = st[c + 7], cz = st[c + 8];
      st.length = c;
      const d0 = (bx - ax) ** 2 + (by - ay) ** 2 + (bz - az) ** 2;
      const d1 = (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2;
      const d2 = (ax - cx) ** 2 + (ay - cy) ** 2 + (az - cz) ** 2;
      const mx = Math.max(d0, d1, d2);
      if (mx <= m2 || out.length > 3_000_000) { out.push(ax, ay, az, bx, by, bz, cx, cy, cz); continue; }
      if (mx === d0) { const mxp = (ax + bx) / 2, myp = (ay + by) / 2, mzp = (az + bz) / 2; st.push(ax, ay, az, mxp, myp, mzp, cx, cy, cz, mxp, myp, mzp, bx, by, bz, cx, cy, cz); }
      else if (mx === d1) { const mxp = (bx + cx) / 2, myp = (by + cy) / 2, mzp = (bz + cz) / 2; st.push(ax, ay, az, bx, by, bz, mxp, myp, mzp, ax, ay, az, mxp, myp, mzp, cx, cy, cz); }
      else { const mxp = (cx + ax) / 2, myp = (cy + ay) / 2, mzp = (cz + az) / 2; st.push(ax, ay, az, bx, by, bz, mxp, myp, mzp, mxp, myp, mzp, bx, by, bz, cx, cy, cz); }
    }
  }
  return out;
}

export function creasedNormals(pos: Float32Array, creaseDeg: number): Float32Array {
  const tc = pos.length / 9;
  const fn = new Float32Array(tc * 3);
  const area = new Float32Array(tc);
  const keys = new Int32Array(tc * 3);
  const map = new Map<number, number[]>();
  const q = 1e4;
  for (let t = 0; t < tc; t++) {
    const o = t * 9;
    const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
    const vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    area[t] = l;
    if (l > 1e-12) { nx /= l; ny /= l; nz /= l; }
    fn[t * 3] = nx; fn[t * 3 + 1] = ny; fn[t * 3 + 2] = nz;
    for (let k = 0; k < 3; k++) {
      const key = ((Math.round(pos[o + k * 3] * q) * 73856093) ^ (Math.round(pos[o + k * 3 + 1] * q) * 19349663) ^ (Math.round(pos[o + k * 3 + 2] * q) * 83492791)) | 0;
      keys[t * 3 + k] = key;
      const arr = map.get(key);
      if (arr) arr.push(t); else map.set(key, [t]);
    }
  }
  const cosT = Math.cos(rad(Math.min(180, creaseDeg)));
  const out = new Float32Array(pos.length);
  for (let t = 0; t < tc; t++) {
    const ax = fn[t * 3], ay = fn[t * 3 + 1], az = fn[t * 3 + 2];
    for (let k = 0; k < 3; k++) {
      const list = map.get(keys[t * 3 + k])!;
      let sx = 0, sy = 0, sz = 0;
      for (let j = 0; j < list.length; j++) {
        const u = list[j];
        const bx = fn[u * 3], by = fn[u * 3 + 1], bz = fn[u * 3 + 2];
        if (ax * bx + ay * by + az * bz >= cosT - 1e-6) { const w = area[u]; sx += bx * w; sy += by * w; sz += bz * w; }
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      const o = t * 9 + k * 3;
      out[o] = sx / l; out[o + 1] = sy / l; out[o + 2] = sz / l;
    }
  }
  return out;
}

export function deformPoint(out: THREE.Vector3, d: DeformSettings, W: number, size: number): THREE.Vector3 {
  let { x, y, z } = out;
  const hw = Math.max(W / 2, 1e-6);
  if (d.skew) x += y * Math.tan(rad(d.skew));
  if (d.bulge) {
    const r2 = (x / hw) ** 2 + (y / (size * 0.6)) ** 2;
    const f = Math.exp(-r2 * 1.2);
    const s = 1 + d.bulge * 0.55 * f;
    x *= s; y *= s; z *= 1 + d.bulge * 0.8 * f;
  }
  if (d.wave) y += d.wave * size * 0.5 * Math.sin((x / W) * Math.PI * 2 * d.waveFreq);
  if (d.flag) { const t = (x + hw) / (2 * hw); z += d.flag * size * 0.9 * t * Math.sin(t * Math.PI * 2 * d.waveFreq); y += d.flag * size * 0.12 * Math.sin(t * Math.PI * 2 * d.waveFreq + 1.3) * t; }
  if (d.twist) { const a = rad(d.twist) * (x / W); const c = Math.cos(a), s = Math.sin(a); const ny = y * c - z * s; z = y * s + z * c; y = ny; }
  if (d.perspective) { const k = Math.max(0.1, 1 + d.perspective * (x / W)); y *= k; z *= k; }
  if (d.bend && Math.abs(d.bend) > 0.01) {
    const th = rad(d.bend); const R = W / th; const phi = x / R; const r = R + y;
    x = r * Math.sin(phi); y = r * Math.cos(phi) - R;
  }
  out.set(x, y, z);
  return out;
}

export const hasDeform = (d: DeformSettings) => !!(d.bend || d.skew || d.wave || d.twist || d.flag || d.bulge || d.perspective);
const needsSubdiv = (d: DeformSettings) => !!(d.bend || d.wave || d.twist || d.flag || d.bulge || d.perspective);

export function buildExtruded(shapes: THREE.Shape[], g: GeoSettings, d: DeformSettings, size: number): Built {
  const dep = Math.max(0.004, g.depth * size);
  const bt = Math.max(0.0005, Math.min(g.bevelDepth * size, dep * 0.9));
  // stroke thickness estimate (2·area / perimeter) keeps the bevel from collapsing thin fonts
  let ar = 0, per = 0;
  for (const sh of shapes) {
    const pts = sh.extractPoints(4);
    const pl = (a: THREE.Vector2[]) => { let l = 0; for (let i = 0; i < a.length; i++) l += a[i].distanceTo(a[(i + 1) % a.length]); return l; };
    ar += Math.abs(THREE.ShapeUtils.area(pts.shape)); per += pl(pts.shape);
    for (const h of pts.holes) { ar -= Math.abs(THREE.ShapeUtils.area(h)); per += pl(h); }
  }
  const stroke = per > 0 && ar > 0 ? (2 * ar) / per : size * 0.2;
  const bsz = Math.min(g.bevelSize * size, size * 0.14, stroke * 0.4);
  const bevelOn = g.edgeStyle !== 'sharp' && g.bevelDepth > 0.001 && g.bevelSize > 0.001;
  const seg = g.edgeStyle === 'chamfer' ? 1 : Math.max(1, Math.round(g.bevelSegments));
  const ex = new THREE.ExtrudeGeometry(shapes, {
    depth: dep, bevelEnabled: bevelOn, bevelThickness: bt, bevelSize: bsz, bevelOffset: -bsz,
    bevelSegments: seg, curveSegments: Math.max(2, Math.round(g.curveSegments)), steps: 1,
  });
  const P = ex.attributes.position.array as Float32Array;
  // ExtrudeGeometry creates one lid-group + one side-group PER SHAPE (glyph) — classify every group, not just the first
  let faceT: number[] = [], wallT: number[] = [], rimT: number[] = [];
  for (const grp of ex.groups) {
    for (let vtx = grp.start; vtx < grp.start + grp.count; vtx += 3) {
      const i = vtx * 3;
      let dst: number[];
      if (grp.materialIndex === 0) dst = faceT;
      else { const zc = (P[i + 2] + P[i + 5] + P[i + 8]) / 3; dst = bevelOn && (zc < -1e-5 || zc > dep + 1e-5) ? rimT : wallT; }
      for (let k = 0; k < 9; k++) dst.push(P[i + k]);
    }
  }
  ex.dispose();

  // contours for inflate / vector export
  const contours: THREE.Vector2[][] = [];
  for (const s of shapes) {
    const pts = s.extractPoints(Math.max(2, Math.round(g.curveSegments)));
    contours.push(pts.shape, ...pts.holes);
  }

  const wrapOn = (g.wrap || 0) > 0.001;
  const maxEdge = needsSubdiv(d) || wrapOn ? size * 0.1 : Infinity;
  const R = size * 0.16;
  const infl = g.inflate;
  const relief = g.relief || 0;
  faceT = subdivide(faceT, Math.min(maxEdge, wrapOn ? size * 0.085 : Infinity, infl > 0 ? R / 2.2 : Infinity, relief > 0 ? size * 0.04 : Infinity));
  // the side walls / bevel rims also need enough rings so a wrap produces a smooth cylinder
  wallT = subdivide(wallT, maxEdge);
  rimT = subdivide(rimT, maxEdge);
  if (wrapOn) {
    // tessellate big wall triangles along their longest edge until every edge is short (bounded budget)
    const lim = size * 0.085;
    for (const bucket of [wallT, rimT]) {
      const res = subdivide(bucket.slice(), lim);
      bucket.length = 0;
      for (let i = 0; i < res.length; i++) bucket.push(res[i]);
    }
  }

  const nF = faceT.length / 3, nW = wallT.length / 3, nR = rimT.length / 3;
  const pos = new Float32Array((nF + nW + nR) * 3);
  pos.set(faceT, 0); pos.set(wallT, nF * 3); pos.set(rimT, (nF + nW) * 3);

  // bounds
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i] < minX) minX = pos[i]; if (pos[i] > maxX) maxX = pos[i];
    if (pos[i + 1] < minY) minY = pos[i + 1]; if (pos[i + 1] > maxY) maxY = pos[i + 1];
  }
  const W = Math.max(maxX - minX, 1e-4), H = Math.max(maxY - minY, 1e-4);

  // inflate: dome the cap faces away from their contour
  if ((infl > 0 || relief > 0) && contours.length) {
    const cell = R;
    const grid = new Map<number, number[]>();
    const segs: number[] = [];
    for (const c of contours) for (let i = 0; i < c.length; i++) {
      const a = c[i], b = c[(i + 1) % c.length];
      segs.push(a.x, a.y, b.x, b.y);
    }
    const ck = (ix: number, iy: number) => ix * 100003 + iy;
    for (let s = 0; s < segs.length; s += 4) {
      const x0 = Math.floor((Math.min(segs[s], segs[s + 2]) - R - bsz) / cell), x1 = Math.floor((Math.max(segs[s], segs[s + 2]) + R + bsz) / cell);
      const y0 = Math.floor((Math.min(segs[s + 1], segs[s + 3]) - R - bsz) / cell), y1 = Math.floor((Math.max(segs[s + 1], segs[s + 3]) + R + bsz) / cell);
      for (let ix = x0; ix <= x1; ix++) for (let iy = y0; iy <= y1; iy++) {
        const k = ck(ix, iy); const arr = grid.get(k); if (arr) arr.push(s); else grid.set(k, [s]);
      }
    }
    const Hh = infl * R * 1.25;
    for (let i = 0; i < nF * 3; i += 3) {
      const x = pos[i], y = pos[i + 1];
      const list = grid.get(ck(Math.floor(x / cell), Math.floor(y / cell)));
      let best = R + bsz;
      if (list) for (const s of list) {
        const ax = segs[s], ay = segs[s + 1], bx = segs[s + 2], by = segs[s + 3];
        const vx = bx - ax, vy = by - ay; const l2 = vx * vx + vy * vy || 1e-12;
        let t = ((x - ax) * vx + (y - ay) * vy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dd = Math.hypot(x - (ax + vx * t), y - (ay + vy * t));
        if (dd < best) best = dd;
      }
      const dp = Math.max(0, best - bsz);
      const tt = Math.min(1, dp / R);
      let h = infl > 0 ? Hh * Math.sqrt(1 - (1 - tt) * (1 - tt)) : 0;
      if (relief > 0) { const k = g.reliefScale || 1; h += (fbm3((x / size) * 6 * k, (y / size) * 6 * k) - 0.5) * 2 * relief * size * 0.05 * Math.min(1, dp / (R * 0.6)); }
      pos[i + 2] += pos[i + 2] > dep / 2 ? h : -h;
    }
  }

  // UVs (computed on the undeformed mesh): uv0 normalized bbox (gradients), uv1 world-space triplanar (patterns)
  const tc = pos.length / 9;
  const uv0 = new Float32Array(tc * 6), uv1 = new Float32Array(tc * 6);
  for (let t = 0; t < tc; t++) {
    const o = t * 9;
    const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
    const vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
    const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
    for (let k = 0; k < 3; k++) {
      const x = pos[o + k * 3], y = pos[o + k * 3 + 1], z = pos[o + k * 3 + 2];
      uv0[t * 6 + k * 2] = (x - minX) / W; uv0[t * 6 + k * 2 + 1] = (y - minY) / H;
      let a = x, b = y;
      if (nx > ny && nx > nz) { a = z; b = y; } else if (ny > nx && ny > nz) { a = x; b = z; }
      uv1[t * 6 + k * 2] = a / size; uv1[t * 6 + k * 2 + 1] = b / size;
    }
  }

  // center depth, then deform
  const v = new THREE.Vector3();
  const tp = g.taper || 0, lx = g.leanX || 0, ly = g.leanY || 0; const half = dep / 2 + (bevelOn ? bt : 0) + 1e-6;
  const zc0 = dep / 2; // extrusion runs z∈[0, dep] — centre it on the local z=0 plane (so wrap radius uses the real wall)
  for (let i = 0; i < pos.length; i += 3) {
    v.set(pos[i], pos[i + 1], pos[i + 2] - zc0);
    if (tp || lx || ly) { const tt2 = Math.min(1, Math.max(0, (half - v.z) / (2 * half))); const sc = Math.max(0.03, 1 - tp * tt2); v.x = v.x * sc + lx * size * tt2; v.y = v.y * sc + ly * size * tt2; }
    if (hasDeform(d)) deformPoint(v, d, W, size);
    if (wrapOn) {
      // cylindrical wrap: the text becomes the label of a cylinder of radius R around the Y axis
      const amt = Math.min(1, Math.max(0.02, g.wrap));
      const theta = Math.PI * 2 * amt;
      const R = W / theta;
      const yShift = 0;
      const ang = v.x / R;
      const rr = R + v.z; // z is already centred on the wall; label front face sits on the cylinder surface
      // cylinder axis is the Y axis through the layer origin: text at x=0 sits on the FRONT of the cylinder (+z)
      v.x = Math.sin(ang) * rr; v.z = Math.cos(ang) * rr; v.y += yShift;
    }
    pos[i] = v.x; pos[i + 1] = v.y; pos[i + 2] = v.z;
  }

  const crease = g.edgeStyle === 'chamfer' ? Math.min(g.smooth, 25) : g.smooth;
  const nrm = creasedNormals(pos, crease);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv0, 2));
  geometry.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2));
  if (nF) geometry.addGroup(0, nF, 0);
  if (nW) geometry.addGroup(nF, nW, 1);
  if (nR) geometry.addGroup(nF + nW, nR, 2);
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return { geometry, width: W, height: H, depth: dep + (bevelOn ? bt * 2 : 0), tris: tc, contours };
}

/** Shell geometry = same mesh pushed outwards along its normals (double-layered casing) */
export function makeCasing(src: THREE.BufferGeometry, thickness: number): THREE.BufferGeometry {
  const g = src.clone();
  const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * thickness, p.getY(i) + n.getY(i) * thickness, p.getZ(i) + n.getZ(i) * thickness);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/** Product mockup primitives — packaging shapes with real wall thickness so text can be wrapped on them */
function lathe(profile: [number, number][], segments = 96): THREE.BufferGeometry {
  const pts = profile.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y));
  return new THREE.LatheGeometry(pts, segments);
}
function makeProduct(type: ObjectType): THREE.BufferGeometry | null {
  switch (type) {
    case 'jar': return lathe([[0, 0], [0.86, 0], [0.9, 0.04], [0.9, 0.56], [0.86, 0.6], [0.84, 0.68], [0.88, 0.7], [0.88, 0.8], [0.78, 0.82], [0.76, 0.64], [0, 0.64]]);
    case 'bottle': return lathe([[0, 0], [0.6, 0], [0.66, 0.05], [0.66, 0.9], [0.5, 1.16], [0.28, 1.32], [0.28, 1.56], [0.33, 1.58], [0.33, 1.72], [0, 1.72]]);
    case 'cup': return lathe([[0, 0], [0.56, 0], [0.6, 0.04], [0.6, 0.2], [0.76, 1.02], [0.78, 1.08], [0.71, 1.08], [0.69, 1.02], [0.55, 0.22], [0, 0.22]]);
    case 'can': return lathe([[0, 0], [0.5, 0], [0.55, 0.03], [0.55, 1.08], [0.5, 1.12], [0.46, 1.1], [0.46, 0.06], [0, 0.06]]);
    case 'tube': return lathe([[0, 0], [0.3, 0], [0.36, 0.04], [0.4, 1.5], [0.4, 1.56], [0.3, 1.6], [0.3, 1.3], [0.32, 0.1], [0, 0.1]]);
    case 'carton': return new RoundedBoxGeometry(1.1, 1.4, 0.7, 4, 0.035);
    case 'pill': return new RoundedBoxGeometry(1.5, 0.62, 0.36, 6, 0.3);
    case 'podium': return lathe([[0, 0], [1.25, 0], [1.28, 0.05], [1.28, 0.24], [1.2, 0.28], [1.2, 0.34], [0, 0.34]], 128);
  }
  return null;
}
export function makePrimitive(type: ObjectType): THREE.BufferGeometry {
  switch (type) {
    case 'sphere': return new THREE.SphereGeometry(1, 64, 48);
    case 'torus': return new THREE.TorusGeometry(0.8, 0.3, 40, 120);
    case 'box': return new RoundedBoxGeometry(1.5, 1.5, 1.5, 8, 0.22);
    case 'knot': return new THREE.TorusKnotGeometry(0.7, 0.24, 220, 36);
    case 'icosa': { const g = new THREE.IcosahedronGeometry(1.1, 0).toNonIndexed(); g.computeVertexNormals(); return g; }
    case 'cone': return new THREE.ConeGeometry(0.9, 1.8, 72);
    case 'cylinder': return new THREE.CylinderGeometry(0.85, 0.85, 1.2, 72);
    case 'gem': {
      const prof = [[0, -1.1], [0.55, -0.1], [0.9, 0.12], [0.6, 0.38], [0, 0.38]].map(([x, y]) => new THREE.Vector2(x, y));
      const g = new THREE.LatheGeometry(prof, 8).toNonIndexed(); g.computeVertexNormals(); return g;
    }
    default: return makeProduct(type) ?? new THREE.SphereGeometry(1, 48, 32);
  }
}

/** Wrap radius: horizontal extent of a product primitive (for curving text around it) */
export function primitiveRadius(type: ObjectType): number {
  switch (type) {
    case 'jar': return 0.9; case 'bottle': return 0.66; case 'cup': return 0.76; case 'can': return 0.55;
    case 'tube': return 0.4; case 'carton': return 0.62; case 'pill': return 0.75; case 'podium': return 1.28;
    default: return 1;
  }
}

export function makeShapes(type: ShapeType): THREE.Shape[] {
  const s = new THREE.Shape();
  switch (type) {
    case 'rect': s.moveTo(-1.1, -0.65); s.lineTo(1.1, -0.65); s.lineTo(1.1, 0.65); s.lineTo(-1.1, 0.65); s.closePath(); break;
    case 'rounded': {
      const w = 1.1, h = 0.65, r = 0.32;
      s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
      s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); break;
    }
    case 'circle': s.absarc(0, 0, 0.9, 0, Math.PI * 2, false); break;
    case 'star': for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.45 : 1; const a = Math.PI / 2 + (i * Math.PI) / 5; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); } s.closePath(); break;
    case 'heart':
      s.moveTo(0, -0.9); s.bezierCurveTo(-1.3, 0.1, -0.7, 0.95, 0, 0.35); s.bezierCurveTo(0.7, 0.95, 1.3, 0.1, 0, -0.9); break;
    case 'hexagon': for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; const x = Math.cos(a) * 0.95, y = Math.sin(a) * 0.95; if (i) s.lineTo(x, y); else s.moveTo(x, y); } s.closePath(); break;
    case 'badge': for (let i = 0; i <= 160; i++) { const a = (i / 160) * Math.PI * 2; const r = 0.9 + 0.06 * Math.cos(a * 16); const x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) s.lineTo(x, y); else s.moveTo(x, y); } break;
    case 'diamond': s.moveTo(0, 1); s.lineTo(0.8, 0); s.lineTo(0, -1); s.lineTo(-0.8, 0); s.closePath(); break;
  }
  return [s];
}
