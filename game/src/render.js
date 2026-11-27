// The WebGL renderer: sky dome, lagoon, terrain, runway, props, golden
// rings, the seaplane and drifting clouds — one small shader, no libraries.
import { CONFIG } from './config.js';
import {
  mat4Identity, mat4Multiply, mat4Perspective, mat4LookAt,
  mat4FromPose, mat4Translate, mat4RotateY, mat4RotateZ, mat4RotateX, mat4Scale, vec3Normalize,
} from './math3d.js';
import { buildTerrainMesh, buildWaterMesh, buildRunwayMesh, buildPropList, buildClouds, terrainHeight } from './terrain.js';
import { buildPlaneMesh, buildPropMesh, addBox, addPrism } from './plane.js';

const VERT = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
uniform vec3 uSunDir;
varying vec3 vColor;
void main() {
  vec3 n = normalize(mat3(uModel) * aNormal);
  float light = 0.58 + 0.42 * max(dot(n, uSunDir), 0.0);
  vColor = aColor * light;
  gl_Position = uProj * uView * uModel * vec4(aPos, 1.0);
}`;

const FRAG = `
precision mediump float;
varying vec3 vColor;
uniform float uAlpha;
void main() {
  gl_FragColor = vec4(vColor, uAlpha);
}`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`shader: ${gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

function makeMesh(gl, data) {
  const pos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pos);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.positions), gl.STATIC_DRAW);
  const nor = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, nor);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.normals), gl.STATIC_DRAW);
  const col = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, col);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.colors), gl.STATIC_DRAW);
  const idx = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices), gl.STATIC_DRAW);
  return { pos, nor, col, idx, count: data.indices.length };
}

// A flat disc (triangle fan) in the XY plane, radius r, colour c.
function discMeshData(r, color, segments = 24) {
  const positions = [0, 0, 0];
  const normals = [0, 0, 1];
  const colors = [color[0], color[1], color[2]];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    normals.push(0, 0, 1);
    colors.push(color[0], color[1], color[2]);
    if (i > 0) indices.push(0, i, i + 1);
  }
  return { positions, normals, colors, indices };
}

// A ring (annulus) in the XY plane: outer r1, inner r2, colour c.
function ringMeshData(r1, r2, color, segments = 28) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    positions.push(Math.cos(a) * r1, Math.sin(a) * r1, 0, Math.cos(a) * r2, Math.sin(a) * r2, 0);
    normals.push(0, 0, 1, 0, 0, 1);
    colors.push(color[0], color[1], color[2], color[0], color[1], color[2]);
    if (i > 0) {
      const b = (i - 1) * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  return { positions, normals, colors, indices };
}

// Sky dome: a half-sphere whose vertices fade from zenith blue to sunset
// peach at the horizon. Normals all point up so the light is even.
function skyMeshData() {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const R = 3200;
  const rings = 8;
  const segs = 24;
  const top = CONFIG.sky.zenith;
  const mid = CONFIG.sky.mid;
  const hor = CONFIG.sky.horizon;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (let j = 0; j <= rings; j++) {
    const phi = (j / rings) * Math.PI * 0.52; // 0 = zenith, ~94 deg = horizon
    const y = Math.cos(phi);
    const rr = Math.sin(phi);
    const c = j / rings < 0.55 ? mix(top, mid, (j / rings) / 0.55) : mix(mid, hor, ((j / rings) - 0.55) / 0.45);
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      positions.push(Math.cos(th) * rr * R, y * R, Math.sin(th) * rr * R);
      normals.push(0, 1, 0);
      colors.push(c[0], c[1], c[2]);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * (segs + 1) + i;
      const b = a + 1;
      const c = a + segs + 1;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  return { positions, normals, colors, indices };
}

// A model matrix from a basis: origin + right/up/forward unit vectors.
function mat4FromBasis(origin, right, up, fwd) {
  const out = mat4Identity();
  out[0] = right[0]; out[1] = right[1]; out[2] = right[2];
  out[4] = up[0]; out[5] = up[1]; out[6] = up[2];
  out[8] = fwd[0]; out[9] = fwd[1]; out[10] = fwd[2];
  out[12] = origin[0]; out[13] = origin[1]; out[14] = origin[2];
  return out;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL is not available in this browser');
    this.gl = gl;
    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`program link: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);
    this.program = program;
    this.loc = {
      pos: gl.getAttribLocation(program, 'aPos'),
      normal: gl.getAttribLocation(program, 'aNormal'),
      color: gl.getAttribLocation(program, 'aColor'),
      proj: gl.getUniformLocation(program, 'uProj'),
      view: gl.getUniformLocation(program, 'uView'),
      model: gl.getUniformLocation(program, 'uModel'),
      sun: gl.getUniformLocation(program, 'uSunDir'),
      alpha: gl.getUniformLocation(program, 'uAlpha'),
    };
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.sunDir = vec3Normalize([-0.55, 0.42, -0.72]);
    this.terrain = makeMesh(gl, buildTerrainMesh());
    this.water = makeMesh(gl, buildWaterMesh());
    this.runway = makeMesh(gl, buildRunwayMesh());
    this.plane = makeMesh(gl, buildPlaneMesh());
    this.prop = makeMesh(gl, buildPropMesh());
    this.sky = makeMesh(gl, skyMeshData());
    this.ringGold = makeMesh(gl, ringMeshData(15, 11.5, [1.0, 0.78, 0.15]));
    this.ringDisc = makeMesh(gl, discMeshData(11, [1.0, 0.85, 0.35]));
    this.sunDisc = makeMesh(gl, discMeshData(150, CONFIG.sky.sun));
    this.shadowDisc = makeMesh(gl, discMeshData(1, [0.02, 0.05, 0.08]));
    this.cloudPuff = makeMesh(gl, discMeshData(1, [1, 1, 1]));
    this.props = this.buildProps(gl);
    this.clouds = buildClouds();
  }

  buildProps(gl) {
    const meshes = [];
    for (const prop of buildPropList()) {
      const mesh = { positions: [], normals: [], colors: [], indices: [] };
      const y = prop.kind === 'dock' ? 0.6 : 6;
      if (prop.kind === 'hangar') {
        addBox(mesh, 0, 4, 0, 22, 8, 16, [0.75, 0.72, 0.68], 1);
        addBox(mesh, 0, 9, 0, 22, 2, 16, [0.5, 0.2, 0.16], 1);
        addBox(mesh, 0, 3, 8.2, 12, 6, 0.4, [0.2, 0.22, 0.26], 1);
      } else if (prop.kind === 'windsock') {
        addBox(mesh, 0, 6, 0, 0.5, 12, 0.5, [0.9, 0.9, 0.9], 1);
        addBox(mesh, 3, 11.5, 0, 6, 1.6, 1.6, [1.0, 0.5, 0.1], 1);
      } else if (prop.kind === 'dock') {
        addBox(mesh, 0, 0, 0, 26, 1, 6, [0.55, 0.38, 0.2], 1);
        addBox(mesh, -11, 0, 0, 1, 3, 6, [0.5, 0.34, 0.18], 1);
        addBox(mesh, 11, 0, 0, 1, 3, 6, [0.5, 0.34, 0.18], 1);
      } else if (prop.kind === 'palm') {
        addBox(mesh, 0, 5, 0, 0.8, 10, 0.8, [0.45, 0.32, 0.18], 1);
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2;
          addBox(mesh, Math.cos(a) * 2.2, 10.5, Math.sin(a) * 2.2, 5, 0.5, 1.4, [0.1, 0.5, 0.18], 1);
        }
      }
      const gpu = makeMesh(gl, mesh);
      meshes.push({ gpu, x: prop.x, z: prop.z, y });
    }
    return meshes;
  }

  drawMesh(mesh, model, alpha = 1) {
    const gl = this.gl;
    gl.uniformMatrix4fv(this.loc.model, false, model);
    gl.uniform1f(this.loc.alpha, alpha);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
    gl.enableVertexAttribArray(this.loc.pos);
    gl.vertexAttribPointer(this.loc.pos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.nor);
    gl.enableVertexAttribArray(this.loc.normal);
    gl.vertexAttribPointer(this.loc.normal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.col);
    gl.enableVertexAttribArray(this.loc.color);
    gl.vertexAttribPointer(this.loc.color, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  resize() {
    const w = this.canvas.clientWidth || 1280;
    const h = this.canvas.clientHeight || 800;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  // state: {plane, mission, camera ('chase'|'cockpit'), time}
  render(state) {
    const gl = this.gl;
    this.resize();
    const p = state.plane;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const aspect = w / h;
    const proj = mat4Perspective((62 * Math.PI) / 180, aspect, 0.5, 7000);

    const fwd = [
      Math.sin(p.heading) * Math.cos(p.pitch),
      Math.sin(p.pitch),
      Math.cos(p.heading) * Math.cos(p.pitch),
    ];
    const right = vec3Normalize([fwd[2], 0, -fwd[0]]);
    const up = [0, 1, 0];
    let eye;
    let target;
    if (state.camera === 'cockpit') {
      eye = [p.x + fwd[0] * 1.4, p.y + 0.9, p.z + fwd[2] * 1.4];
      target = [p.x + fwd[0] * 60, p.y + fwd[1] * 60 + 1, p.z + fwd[2] * 60];
    } else {
      eye = [
        p.x - fwd[0] * 15 + right[0] * 0,
        p.y - fwd[1] * 15 + 4.6,
        p.z - fwd[2] * 15,
      ];
      target = [p.x + fwd[0] * 12, p.y + fwd[1] * 12 + 1.2, p.z + fwd[2] * 12];
    }
    const view = mat4LookAt(eye, target, up);
    gl.uniformMatrix4fv(this.loc.proj, false, proj);
    gl.uniformMatrix4fv(this.loc.view, false, view);
    gl.uniform3fv(this.loc.sun, this.sunDir);
    gl.clearColor(0.45, 0.62, 0.85, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const identity = mat4Identity();
    // Sky dome centred on the camera, no depth write.
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    const skyModel = mat4Translate(eye[0], eye[1], eye[2]);
    this.drawMesh(this.sky, skyModel);
    // Sun disc in the sunset direction.
    const sunPos = [eye[0] + this.sunDir[0] * 2900, eye[1] + this.sunDir[1] * 2900, eye[2] + this.sunDir[2] * 2900];
    const sunBasis = mat4FromBasis(sunPos, right, up, vec3Normalize([-this.sunDir[0], -this.sunDir[1], -this.sunDir[2]]));
    this.drawMesh(this.sunDisc, sunBasis, 0.95);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);

    this.drawMesh(this.water, identity);
    this.drawMesh(this.terrain, identity);
    this.drawMesh(this.runway, identity);
    for (const prop of this.props) {
      this.drawMesh(prop.gpu, mat4Translate(prop.x, prop.y, prop.z));
    }

    // Golden rings: the active one pulses, finished ones are dim.
    const mission = state.mission;
    const leg = mission ? CONFIG.legs[mission.legIndex] : null;
    if (leg) {
      for (let i = 0; i < leg.rings.length; i++) {
        const [rx, ry, rz] = leg.rings[i];
        const done = i < mission.ringIndex;
        const active = i === mission.ringIndex;
        if (done && !active) continue;
        const pulse = active ? 1 + Math.sin(state.time * 3) * 0.04 : 1;
        const toRing = vec3Normalize([rx - eye[0], ry - eye[1], rz - eye[2]]);
        const ringRight = vec3Normalize([toRing[2], 0, -toRing[0]]);
        const ringUp = vec3Normalize([
          toRing[1] * ringRight[2] - toRing[2] * ringRight[1],
          toRing[2] * ringRight[0] - toRing[0] * ringRight[2],
          toRing[0] * ringRight[1] - toRing[1] * ringRight[0],
        ]);
        const basis = mat4FromBasis([rx, ry, rz], ringRight, ringUp, toRing);
        const scaled = mat4Multiply(basis, mat4Scale(pulse, pulse, pulse));
        this.drawMesh(this.ringGold, scaled, active ? 1 : 0.45);
        if (active) this.drawMesh(this.ringDisc, scaled, 0.16);
      }
      // Landing target marker: a floating amber ring over the dock / strip.
      const target = mission.legIndex === 2
        ? { x: CONFIG.runway.x, y: 8, z: CONFIG.runway.z }
        : { x: leg.dock[0], y: 4, z: leg.dock[2] };
      if (mission.ringIndex >= leg.rings.length) {
        const toT = vec3Normalize([target.x - eye[0], target.y - eye[1], target.z - eye[2]]);
        const tRight = vec3Normalize([toT[2], 0, -toT[0]]);
        const tUp = [0, 1, 0];
        const tBasis = mat4FromBasis([target.x, target.y, target.z], tRight, tUp, toT);
        this.drawMesh(this.ringGold, mat4Multiply(tBasis, mat4Scale(1.6, 1.6, 1.6)), 0.9);
      }
    }

    // The seaplane (hidden in cockpit view) + spinning prop.
    if (state.camera !== 'cockpit') {
      const model = mat4FromPose([p.x, p.y, p.z], p.heading, p.pitch, p.roll);
      this.drawMesh(this.plane, model);
      const propModel = mat4Multiply(model, mat4Translate(0, 0.05, 4.15));
      const spun = mat4Multiply(propModel, mat4RotateZ(p.propAngle));
      this.drawMesh(this.prop, spun);
      // Soft shadow blob on the ground / water below.
      const groundY = Math.max(terrainHeight(p.x, p.z), CONFIG.waterLevel) + 0.3;
      const shadowScale = Math.max(3, 9 - p.y * 0.03);
      const shadowAlpha = Math.max(0.05, 0.3 - p.y * 0.0015);
      const shadowModel = mat4Multiply(
        mat4Translate(p.x, groundY + 0.3, p.z),
        mat4Scale(shadowScale, shadowScale, shadowScale * 1.6),
      );
      const flat = mat4Multiply(shadowModel, mat4RotateX(-Math.PI / 2));
      this.drawMesh(this.shadowDisc, flat, shadowAlpha);
    }

    // Clouds: billboarded puffs of three overlapping discs each.
    for (const c of this.clouds) {
      const cx = c.x + state.time * 1.2;
      const toC = vec3Normalize([cx - eye[0], c.y - eye[1], c.z - eye[2]]);
      const cRight = vec3Normalize([toC[2], 0, -toC[0]]);
      const cUp = [0, 1, 0];
      for (const [ox, oy, s] of [[-0.8, 0, 0.8], [0, 0.25, 1], [0.8, 0, 0.75]]) {
        const basis = mat4FromBasis(
          [cx + cRight[0] * ox * c.r, c.y + oy * c.r, c.z + cRight[2] * ox * c.r],
          cRight, cUp, toC,
        );
        this.drawMesh(this.cloudPuff, mat4Multiply(basis, mat4Scale(c.r * s, c.r * s * 0.45, 1)), 0.82);
      }
    }
  }
}
