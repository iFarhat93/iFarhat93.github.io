// The opened chip in the hero of the PhD page. Units: millimetres, scaled to metres at the end.
// An illustration: a generic wire-bond package and a simplified floorplan, not the partner's chip.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DIE = [13.6, 9.4], CAVITY = [17.6, 13.6], PACKAGE = [21.4, 17.4];
const SUBSTRATE_TOP = 1.1, DIE_TOP = 1.75;
// name, centre x, centre z, width, depth, pattern, designed in the thesis
const BLOCKS = [
  ['video_input', -4.9, -2.9, 1.9, 1.2, 'logic'],
  ['motion_estimation', -4.9, -1.1, 1.9, 1.8, 'mixed'],
  ['prediction', -4.9, 1.8, 1.9, 3.6, 'mixed'],
  ['transform', -2.5, -2.7, 2.2, 1.6, 'multipliers', true],
  ['quantisation', -2.5, -0.95, 2.2, 1.0, 'logic'],
  ['inverse_transform', -2.5, 1.7, 2.2, 3.8, 'multipliers', true],
  ['entropy_coding', 0.1, -2.7, 2.2, 1.6, 'logic'],
  ['deblocking_sao', 0.1, -0.95, 2.2, 1.0, 'mixed'],
  ['alf', 0.1, 1.7, 2.2, 3.8, 'memory_half', true],
  ['reference_memory', 2.9, -2.35, 2.4, 2.3, 'memory'],
  ['control_cpu', 2.9, 1.35, 2.4, 4.5, 'mixed'],
  ['high_speed_io', 5.2, 0.05, 1.3, 7.1, 'io'],
];

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// One texture for the whole die; every block uses the part of it that lies under the block.
function floorplan() {
  const W = 2048, k = W / DIE[0], H = Math.round(DIE[1] * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const rect = (x, z, w, d, fill) => { g.fillStyle = fill; g.fillRect((x + DIE[0] / 2) * k, (z + DIE[1] / 2) * k, w * k, d * k); };
  rect(-DIE[0] / 2, -DIE[1] / 2, ...DIE, '#262f3a');
  for (let i = -6.2; i < 6.2; i += 0.16) rect(i, -4.1, 0.05, 8.2, '#303b48');
  for (const [, x, z, w, d, pattern, mine] of BLOCKS) {
    const tone = mine ? ['#1f8fae', '#48b7d3', '#a5e6f3'] : ['#5d6b79', '#78889a', '#a3b1bf'];
    const x0 = x - w / 2, z0 = z - d / 2;
    rect(x0 - 0.06, z0 - 0.06, w + 0.12, d + 0.12, tone[0]);
    const logic = (a, b, u, v) => {
      for (let r = b; r < b + v - 0.05; r += 0.09)
        for (let q = a; q < a + u - 0.05;) { const len = Math.min(0.05 + rnd() * 0.24, a + u - q); if (rnd() > 0.25) rect(q, r, len - 0.02, 0.055, tone[1]); q += len; }
    };
    const memory = (a, b, u, v) => {
      const nx = Math.max(1, Math.round(u / 0.75)), nz = Math.max(1, Math.round(v / 0.55)), cw = u / nx, cd = v / nz;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        rect(a + i * cw + 0.03, b + j * cd + 0.03, cw - 0.06, cd - 0.06, tone[2]);
        for (let q = 0.09; q < cw - 0.1; q += 0.07) rect(a + i * cw + q, b + j * cd + 0.07, 0.025, cd - 0.14, tone[0]);
      }
    };
    const a = x0 + 0.1, b = z0 + 0.1, u = w - 0.2, v = d - 0.2;
    if (pattern === 'memory') memory(a, b, u, v);
    else if (pattern === 'memory_half') { memory(a, b, u, v * 0.48); logic(a, b + v * 0.52, u, v * 0.48); } // the memory is 48 % of the ALF area
    else if (pattern === 'multipliers') { // pools of 16 multipliers above their coefficient memory
      memory(a, b, u, 0.4);
      const rows = v > 2 ? 2 : 1, pw = u / 2, pd = (v - 0.45) / rows;
      for (let i = 0; i < 2; i++) for (let j = 0; j < rows; j++) for (let m = 0; m < 16; m++)
        rect(a + i * pw + 0.04 + (m % 4) * (pw - 0.08) / 4, b + 0.48 + j * pd + Math.floor(m / 4) * (pd - 0.08) / 4, (pw - 0.08) / 4 - 0.04, (pd - 0.08) / 4 - 0.04, m % 3 ? tone[1] : tone[2]);
    } else if (pattern === 'io') { for (let r = b; r < b + v - 0.3; r += 0.42) { rect(a, r, u * 0.55, 0.34, tone[2]); logic(a + u * 0.6, r, u * 0.4, 0.36); } }
    else { logic(a, b, u, v); if (pattern === 'mixed') { rect(a, b, u, v * 0.36, tone[0]); memory(a, b, u, v * 0.34); } }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.flipY = false;
  return t;
}

const boxAt = (w, h, d, x, y, z, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, r).translate(x, y + h / 2, z);
function dieUV(g) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / DIE[0] + 0.5, p.getZ(i) / DIE[1] + 0.5);
  return g;
}
function roundedRect(target, w, h, r) {
  const x = w / 2, y = h / 2;
  target.moveTo(-x + r, -y); target.lineTo(x - r, -y); target.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  target.lineTo(x, y - r); target.absarc(x - r, y - r, r, 0, Math.PI / 2); target.lineTo(-x + r, y); target.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  target.lineTo(-x, -y + r); target.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return target;
}

export const view = [-0.42, 1.05, 1];
export const closeups = [
  { name: 'blocks', target: [-0.0012, 0.002, 0.001], radius: 0.004 },
  { name: 'wires', target: [-0.006, 0.0018, 0.005], radius: 0.003 },
];

export default function build() {
  const root = new THREE.Group(); root.name = 'opened_chip';
  const material = o => new THREE.MeshPhysicalMaterial(o);
  const add = (name, geometries, m) => { const g = mergeGeometries([].concat(geometries)); if (!m.map) g.deleteAttribute('uv'); const mesh = new THREE.Mesh(g, m); mesh.name = name; root.add(mesh); return mesh; };

  const mould = material({ color: '#4a525b', roughness: 0.62 });
  const solderMask = material({ color: '#2c5a41', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35 });
  const gold = material({ color: '#e5b45c', roughness: 0.27, metalness: 1 });
  const solder = material({ color: '#c3c9ce', roughness: 0.3, metalness: 1 });
  const map = floorplan();
  const silicon = material({ map, roughness: 0.36, metalness: 0.25, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const designed = material({ map, roughness: 0.34, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.2, emissive: '#1c86a3', emissiveIntensity: 0.22 });

  add('substrate', boxAt(PACKAGE[0], 0.6, PACKAGE[1], 0, 0.5, 0, 0.12), solderMask);

  const frame = roundedRect(new THREE.Shape(), PACKAGE[0] - 0.7, PACKAGE[1] - 0.7, 0.7);
  frame.holes.push(roundedRect(new THREE.Path(), CAVITY[0], CAVITY[1], 0.9));
  add('mould_frame', new THREE.ExtrudeGeometry(frame, { depth: 0.95, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 4, curveSegments: 10 })
    .rotateX(-Math.PI / 2).translate(0, SUBSTRATE_TOP + 0.1, 0), mould);
  add('pin_1_mark', new THREE.CylinderGeometry(0.32, 0.32, 0.05, 40).translate(-9.55, SUBSTRATE_TOP + 1.18, 7.55), solder);

  const balls = [];
  for (let i = 0; i < 16; i++) for (let j = 0; j < 13; j++)
    if (i < 2 || i > 13 || j < 2 || j > 10) balls.push(new THREE.SphereGeometry(0.36, 12, 8).scale(1, 0.8, 1).translate(-9.525 + i * 1.27, 0.288, -7.62 + j * 1.27));
  add('solder_balls', balls, solder);

  add('die', dieUV(boxAt(DIE[0], DIE_TOP - SUBSTRATE_TOP, DIE[1], 0, SUBSTRATE_TOP, 0, 0.05)), silicon);
  const slab = (b, h) => dieUV(boxAt(b[3], h + 0.05, b[4], b[1], DIE_TOP - 0.05, b[2], 0.045));
  add('other_blocks', BLOCKS.filter(b => !b[6]).map(b => slab(b, 0.12)), silicon);
  BLOCKS.filter(b => b[6]).forEach(b => add('designed_' + b[0], slab(b, 0.5), designed));

  // bond pads on the die edge, fingers on the substrate, one wire between each pair
  const pads = [], fingers = [], wires = [];
  const bond = (px, pz, fx, fz, alongX) => {
    pads.push(new THREE.BoxGeometry(0.26, 0.05, 0.26).translate(px, DIE_TOP + 0.015, pz));
    fingers.push(new THREE.BoxGeometry(alongX ? 0.75 : 0.24, 0.05, alongX ? 0.24 : 0.75).translate(fx, SUBSTRATE_TOP + 0.015, fz));
    const at = (t, y) => new THREE.Vector3(px + (fx - px) * t, y, pz + (fz - pz) * t);
    const curve = new THREE.CatmullRomCurve3([at(0, DIE_TOP + 0.03), at(0.06, DIE_TOP + 0.34), at(0.3, DIE_TOP + 0.44), at(0.75, DIE_TOP), at(1, SUBSTRATE_TOP + 0.04)]);
    wires.push(new THREE.TubeGeometry(curve, 14, 0.045, 6));
    wires.push(new THREE.SphereGeometry(0.1, 10, 6).scale(1, 0.6, 1).translate(px, DIE_TOP + 0.06, pz), new THREE.SphereGeometry(0.08, 8, 6).scale(1, 0.6, 1).translate(fx, SUBSTRATE_TOP + 0.05, fz));
  };
  for (let i = 0; i < 24; i++) { const x = -6.1 + i * 12.2 / 23; for (const s of [-1, 1]) bond(x, s * 4.42, x * 1.25, s * 6.05, false); }
  for (let i = 0; i < 15; i++) { const z = -3.75 + i * 7.5 / 14; for (const s of [-1, 1]) bond(s * 6.52, z, s * 8.15, z * 1.35, true); }
  add('bond_pads', pads, gold); add('bond_fingers', fingers, gold); add('bond_wires', wires, gold);

  root.scale.setScalar(0.001);
  return root;
}
