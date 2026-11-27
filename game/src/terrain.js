// The archipelago: island heights, terrain colours and the static meshes
// (terrain, lagoon water, runway strip, docks, windsocks, palm clusters).
import { CONFIG } from './config.js';

// Gaussian island bumps: [centreX, centreZ, radius, peakHeight].
const ISLANDS = [
  [150, 190, 430, 96], // Turtle Bay, home island with the runway
  [-640, -520, 330, 74], // Coral Island
  [620, 430, 360, 88], // Palm Island
  [-720, 520, 260, 58],
  [760, -420, 240, 52],
  [60, -760, 220, 46],
  [-180, -120, 150, 30], // small sand cay
  [420, -60, 130, 24],
];

function ridgeNoise(x, z) {
  return (
    Math.sin(x * 0.011 + 1.7) * Math.cos(z * 0.013 - 0.6) * 6 +
    Math.sin(x * 0.031 - z * 0.017) * 2.2 +
    Math.cos((x + z) * 0.007) * 3.5
  );
}

// Raw island height (before the runway is flattened in).
export function islandHeight(x, z) {
  let h = -14; // sea floor
  for (const [cx, cz, r, peak] of ISLANDS) {
    const dx = (x - cx) / r;
    const dz = (z - cz) / r;
    const d2 = dx * dx + dz * dz;
    if (d2 < 4) h += peak * Math.exp(-d2 * 1.6);
  }
  if (h > 1) h += ridgeNoise(x, z) * Math.min(1, h / 40);
  return h;
}

const RUNWAY = CONFIG.runway;

// Flatten the ground under the runway so the strip sits on level grass.
export function terrainHeight(x, z) {
  let h = islandHeight(x, z);
  const halfL = RUNWAY.length / 2;
  const halfW = RUNWAY.width / 2 + 14;
  const dx = Math.abs(x - RUNWAY.x);
  const dz = Math.abs(z - RUNWAY.z);
  if (dx < halfL + 40 && dz < halfW + 40) {
    const fx = Math.max(0, 1 - Math.max(0, dx - halfL) / 40);
    const fz = Math.max(0, 1 - Math.max(0, dz - halfW) / 40);
    const f = Math.min(fx, fz);
    h = h * (1 - f) + 6 * f;
  }
  return h;
}

function terrainColor(h, slope) {
  if (h < 1.5) return [0.93, 0.85, 0.62]; // white sand beach
  if (h < 4) return [0.86, 0.78, 0.5]; // dry sand
  if (h < 34) return [0.23, 0.5, 0.2]; // palm grass
  if (h < 62) return [0.12, 0.38, 0.16]; // deep jungle
  if (slope > 0.55) return [0.42, 0.36, 0.32]; // cliff rock
  return [0.55, 0.52, 0.46]; // high ridge
}

// Build the terrain mesh: positions, normals (up-ish), colours, indices.
export function buildTerrainMesh() {
  const N = 96; // grid cells per side
  const half = CONFIG.worldSize / 2;
  const step = CONFIG.worldSize / N;
  const positions = [];
  const normals = [];
  const colors = [];
  const heights = [];
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i <= N; i++) {
      const x = -half + i * step;
      const z = -half + j * step;
      const h = terrainHeight(x, z);
      heights.push(h);
      positions.push(x, h, z);
      const hx = terrainHeight(x + 6, z) - terrainHeight(x - 6, z);
      const hz = terrainHeight(x, z + 6) - terrainHeight(x, z - 6);
      const inv = 1 / Math.hypot(hx, 12, hz);
      normals.push(-hx * inv, 12 * inv, -hz * inv);
      const slope = Math.hypot(hx, hz) / 12;
      const c = terrainColor(h, slope);
      // Gentle sun-side shading baked into the vertex colour.
      const shade = 0.82 + 0.18 * Math.max(0, -hx * 0.06);
      colors.push(c[0] * shade, c[1] * shade, c[2] * shade);
    }
  }
  const indices = [];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i;
      const b = a + 1;
      const c = a + N + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  return { positions, normals, colors, indices };
}

// Lagoon water: one big quad, two-tone vertex colours (turquoise near the
// camera's home island, deep blue far away).
export function buildWaterMesh() {
  const half = CONFIG.worldSize / 2 + 400;
  const y = CONFIG.waterLevel + 0.4;
  const positions = [-half, y, -half, half, y, -half, half, y, half, -half, y, half];
  const normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  const near = CONFIG.water.near;
  const far = CONFIG.water.far;
  const colors = [
    far[0], far[1], far[2],
    far[0], far[1], far[2],
    near[0], near[1], near[2],
    near[0], near[1], near[2],
  ];
  return { positions, normals, colors, indices: [0, 1, 2, 0, 2, 3] };
}

// Runway strip + centreline dashes + edge markers, slightly above ground.
export function buildRunwayMesh() {
  const r = RUNWAY;
  const y = 6.35;
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  let base = 0;
  const quad = (x0, z0, x1, z1, color) => {
    positions.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
    for (let k = 0; k < 4; k++) normals.push(0, 1, 0);
    for (let k = 0; k < 4; k++) colors.push(color[0], color[1], color[2]);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    base += 4;
  };
  // Asphalt strip.
  quad(r.x - r.length / 2, r.z - r.width / 2, r.x + r.length / 2, r.z + r.width / 2, [0.16, 0.16, 0.18]);
  // White centreline dashes.
  for (let k = -4; k <= 4; k++) {
    const cx = r.x + k * 28;
    quad(cx - 7, r.z - 1, cx + 7, r.z + 1, [0.95, 0.95, 0.9]);
  }
  // Threshold bars at both ends.
  quad(r.x - r.length / 2 + 4, r.z - r.width / 2 + 2, r.x - r.length / 2 + 12, r.z + r.width / 2 - 2, [0.95, 0.95, 0.9]);
  quad(r.x + r.length / 2 - 12, r.z - r.width / 2 + 2, r.x + r.length / 2 - 4, r.z + r.width / 2 - 2, [0.95, 0.95, 0.9]);
  return { positions, normals, colors, indices };
}

// Small props drawn with the same coloured-box helper as the plane:
// [x, z, kind] — hangar, windsock pole, dock planks, palm clusters.
export function buildPropList() {
  const props = [];
  // Hangar beside the home strip.
  props.push({ kind: 'hangar', x: RUNWAY.x - 40, z: RUNWAY.z + 52 });
  props.push({ kind: 'hangar', x: RUNWAY.x + 90, z: RUNWAY.z - 54 });
  // Windsock at the strip's west end.
  props.push({ kind: 'windsock', x: RUNWAY.x - RUNWAY.length / 2 - 24, z: RUNWAY.z - 20 });
  // Wooden docks at each water-landing spot (legs 0 and 1; leg 2 ends on
  // the Turtle Bay strip, so it has no dock).
  for (let i = 0; i < 2; i++) {
    const leg = CONFIG.legs[i];
    props.push({ kind: 'dock', x: leg.dock[0], z: leg.dock[2] });
  }
  // Palm clusters on the three main islands.
  const palms = [
    [60, 90], [230, 300], [40, 320], [-560, -430], [-700, -600],
    [540, 330], [700, 520], [-660, 440], [820, -360],
  ];
  for (const [x, z] of palms) props.push({ kind: 'palm', x, z });
  return props;
}

// Puffy clouds: [x, y, z, radius] drifting slowly with the wind.
export function buildClouds() {
  const clouds = [];
  const spots = [
    [-500, 260, -700, 90], [300, 300, -800, 120], [900, 240, 100, 80],
    [-900, 280, 300, 110], [100, 320, 700, 100], [700, 260, -700, 90],
    [-200, 290, 900, 130], [-800, 250, -200, 70], [500, 310, 500, 100],
    [0, 270, -300, 80], [-350, 300, 150, 95], [850, 280, 800, 85],
  ];
  for (const [x, y, z, r] of spots) clouds.push({ x, y, z, r });
  return clouds;
}
