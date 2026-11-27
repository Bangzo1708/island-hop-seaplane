// The seaplane: its geometry (built from coloured boxes and prisms) and
// its arcade flight model (throttle, pitch, roll, lift, stall, fuel).
import { CONFIG } from './config.js';
import { terrainHeight } from './terrain.js';

// Append a box centred at (cx, cy, cz) with size (sx, sy, sz); the +z end
// may be tapered (scale < 1) so the fuselage narrows toward the tail.
export function addBox(mesh, cx, cy, cz, sx, sy, sz, color, taper = 1) {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const v = mesh.positions.length / 3;
  const corners = [
    [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
    [-hx * taper, -hy * taper, hz], [hx * taper, -hy * taper, hz],
    [hx * taper, hy * taper, hz], [-hx * taper, hy * taper, hz],
  ];
  for (const [x, y, z] of corners) mesh.positions.push(cx + x, cy + y, cz + z);
  const n = [
    [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0],
  ];
  // Per-vertex normals: average of the faces each corner belongs to.
  const cornerNormals = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ];
  for (const cn of cornerNormals) {
    const l = Math.hypot(cn[0], cn[1], cn[2]);
    mesh.normals.push(cn[0] / l, cn[1] / l, cn[2] / l);
  }
  for (let k = 0; k < 8; k++) mesh.colors.push(color[0], color[1], color[2]);
  const quads = [
    [0, 1, 2, 3, 0], [4, 7, 6, 5, 1], [0, 4, 5, 1, 2],
    [3, 2, 6, 7, 3], [0, 3, 7, 4, 4], [1, 5, 6, 2, 5],
  ];
  for (const [a, b, c, d] of quads) {
    mesh.indices.push(v + a, v + b, v + c, v + a, v + c, v + d);
  }
  return n;
}

// A flat triangular prism (for the tail fin and wingtips).
export function addPrism(mesh, cx, cy, cz, w, h, d, color) {
  const v = mesh.positions.length / 3;
  const hw = w / 2;
  const hd = d / 2;
  const pts = [
    [-hw, -h / 2, -hd], [hw, -h / 2, -hd], [0, h / 2, -hd],
    [-hw, -h / 2, hd], [hw, -h / 2, hd], [0, h / 2, hd],
  ];
  for (const [x, y, z] of pts) mesh.positions.push(cx + x, cy + y, cz + z);
  const ns = [[0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0]];
  for (let k = 0; k < 6; k++) {
    const n = ns[k % ns.length];
    mesh.normals.push(n[0], n[1], n[2]);
    mesh.colors.push(color[0], color[1], color[2]);
  }
  mesh.indices.push(
    v + 0, v + 1, v + 2,
    v + 3, v + 5, v + 4,
    v + 0, v + 3, v + 4, v + 0, v + 4, v + 1,
    v + 1, v + 4, v + 5, v + 1, v + 5, v + 2,
    v + 2, v + 5, v + 3, v + 2, v + 3, v + 0,
  );
}

// The plane faces +z in its local space (nose at +z). Sun-yellow fuselage,
// white wings, red tail stripe, dark cockpit glass, twin floats.
export function buildPlaneMesh() {
  const mesh = { positions: [], normals: [], colors: [], indices: [] };
  const yellow = [0.98, 0.72, 0.08];
  const white = [0.94, 0.94, 0.92];
  const red = [0.85, 0.16, 0.12];
  const dark = [0.08, 0.14, 0.22];
  const grey = [0.35, 0.38, 0.42];
  // Fuselage: long tapered box, nose forward.
  addBox(mesh, 0, 0, 0, 1.7, 1.7, 7.2, yellow, 0.55);
  // Nose cap.
  addBox(mesh, 0, 0.05, 3.75, 1.5, 1.5, 0.7, red, 1);
  // Cockpit glass.
  addBox(mesh, 0, 0.55, 1.6, 1.25, 0.7, 2.2, dark, 0.85);
  // Main wing (high wing, above the fuselage).
  addBox(mesh, 0, 0.85, 0.4, 11.5, 0.22, 1.9, white, 1);
  // Wingtip stripes.
  addBox(mesh, -5.45, 0.85, 0.4, 0.7, 0.24, 1.9, red, 1);
  addBox(mesh, 5.45, 0.85, 0.4, 0.7, 0.24, 1.9, red, 1);
  // Tailplane + fin.
  addBox(mesh, 0, 0.25, -3.35, 3.6, 0.18, 1.1, white, 1);
  addPrism(mesh, 0, 0.95, -3.3, 0.22, 2.0, 1.5, red);
  // Struts from fuselage to wing.
  addBox(mesh, -0.9, 0.35, 0.5, 0.14, 0.9, 0.14, grey, 1);
  addBox(mesh, 0.9, 0.35, 0.5, 0.14, 0.9, 0.14, grey, 1);
  // Twin floats (this is a seaplane) with spreader bars.
  addBox(mesh, -1.05, -1.25, 0.3, 0.55, 0.55, 4.6, white, 0.8);
  addBox(mesh, 1.05, -1.25, 0.3, 0.55, 0.55, 4.6, white, 0.8);
  addBox(mesh, -1.05, -0.85, 0.9, 0.12, 0.7, 0.12, grey, 1);
  addBox(mesh, 1.05, -0.85, 0.9, 0.12, 0.7, 0.12, grey, 1);
  addBox(mesh, -1.05, -0.85, -0.7, 0.12, 0.7, 0.12, grey, 1);
  addBox(mesh, 1.05, -0.85, -0.7, 0.12, 0.7, 0.12, grey, 1);
  return mesh;
}

// Propeller: two blades + spinner, spun by the renderer around the nose.
export function buildPropMesh() {
  const mesh = { positions: [], normals: [], colors: [], indices: [] };
  const dark = [0.12, 0.12, 0.14];
  const tip = [0.95, 0.8, 0.1];
  addBox(mesh, 0, 1.15, 0, 0.28, 2.3, 0.12, dark, 1);
  addBox(mesh, 0, 2.15, 0, 0.28, 0.35, 0.12, tip, 1);
  addBox(mesh, 0, -2.15, 0, 0.28, 0.35, 0.12, tip, 1);
  addBox(mesh, 0, 0, 0.1, 0.5, 0.5, 0.5, [0.85, 0.16, 0.12], 1);
  return mesh;
}

export function createPlaneState() {
  const s = CONFIG.start;
  return {
    x: s.x, y: s.y, z: s.z,
    heading: s.heading, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    verticalSpeed: 0,
    fuel: CONFIG.fuelCapacity,
    damage: 0,
    onGround: true,
    propAngle: 0,
  };
}

// One physics step. Input: {pitch: -1..1, roll: -1..1, throttleDelta, brake}.
// Returns an event string ('crash' | 'landed-water' | 'landed-strip' | null).
export function stepPlane(p, input, dt, wind) {
  const prevY = p.y;
  p.throttle = Math.max(0, Math.min(1, p.throttle + input.throttleDelta * dt));
  if (input.brake) p.throttle = Math.max(0, p.throttle - 1.5 * dt);
  // Fuel: full throttle drinks the tank; gliding sips it.
  p.fuel = Math.max(0, p.fuel - CONFIG.fuelBurn * (0.25 + p.throttle) * dt);
  if (p.fuel <= 0) p.throttle = 0;

  const targetSpeed = p.throttle * CONFIG.maxSpeed;
  const accel = p.onGround ? 14 : 6;
  p.speed += Math.max(-10, Math.min(accel, targetSpeed - p.speed)) * dt * (p.speed < targetSpeed ? 1 : 0.55);
  if (p.speed < 0) p.speed = 0;

  // Roll and pitch answer the stick at every speed; authority grows with airspeed.
  const authority = Math.min(1, p.speed / 30 + 0.25);
  p.roll += input.roll * CONFIG.rollRate * authority * dt;
  p.roll = Math.max(-1.1, Math.min(1.1, p.roll));
  p.roll *= Math.max(0, 1 - 0.9 * dt); // gentle self-levelling
  p.pitch += input.pitch * CONFIG.pitchRate * authority * dt;
  p.pitch = Math.max(-0.5, Math.min(0.55, p.pitch));

  // Turning follows the bank.
  p.heading -= Math.sin(p.roll) * CONFIG.turnRate * (0.4 + p.speed / CONFIG.maxSpeed) * dt;

  // Wind pushes the nose a little.
  const windPush = Math.sin(wind.phase) * wind.strength;
  p.heading += windPush * 0.02 * dt;

  // Lift: climb when fast and nose-up; stall below min speed. The climb is
  // capped so a steep pull never turns the seaplane into a rocket.
  const stalled = p.speed < CONFIG.minSpeed && !p.onGround;
  let climb = 0;
  if (!p.onGround) {
    climb = Math.sin(p.pitch) * p.speed * 0.45 + (p.throttle - 0.35) * 2.5;
    if (stalled) climb = -7; // nose drops in a stall
    climb = Math.max(-12, Math.min(12, climb));
  }
  const dirX = Math.sin(p.heading);
  const dirZ = Math.cos(p.heading);
  p.x += dirX * p.speed * dt;
  p.z += dirZ * p.speed * dt;
  p.y += climb * dt;
  p.verticalSpeed = (p.y - prevY) / dt;
  p.propAngle += (2 + p.throttle * 38) * dt;

  // Ground / water contact.
  const ground = terrainHeight(p.x, p.z);
  const overWater = ground < CONFIG.waterLevel + 0.5;
  const surface = overWater ? CONFIG.waterLevel : ground;
  let event = null;
  // Rolling fast into a steep hillside is a crash, not a climb: the floats
  // cannot drive up a 40-degree slope.
  if (p.onGround && p.speed > 20) {
    const aheadGround = terrainHeight(p.x + dirX * 14, p.z + dirZ * 14);
    if (aheadGround > surface + 8) {
      event = 'crash';
      p.damage = 100;
      return event;
    }
  }
  if (p.y <= surface + 0.4) {
    const impact = Math.abs(p.verticalSpeed);
    if (!p.onGround) {
      if (impact > 9 || (overWater && p.speed > 38)) {
        event = 'crash';
      } else if (overWater) {
        event = 'landed-water';
      } else {
        event = 'landed-strip';
      }
    }
    p.y = surface + 0.4;
    p.onGround = true;
    p.pitch *= 0.5;
    p.roll *= 0.5;
    // Rolling resistance on land; water drag is stronger.
    p.speed = Math.max(0, p.speed - (overWater ? 22 : 9) * dt);
    if (p.speed < 1.5 && p.throttle < 0.05) p.speed = 0;
  } else if (p.y > surface + 0.6) {
    p.onGround = false;
  }
  // Take off: enough speed and a little up-elevator lifts the floats.
  if (p.onGround && p.speed > CONFIG.minSpeed * 0.9 && input.pitch > 0.1) {
    p.onGround = false;
    p.y = surface + 0.8;
  }
  // Keep the plane inside the archipelago.
  const half = CONFIG.worldSize / 2 - 40;
  p.x = Math.max(-half, Math.min(half, p.x));
  p.z = Math.max(-half, Math.min(half, p.z));
  if (p.y > 420) p.y = 420;
  return event;
}
