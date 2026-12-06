import * as THREE from 'three';
import { PHANTOM_RADIUS as RADIUS, PHANTOM_TIMING } from './PhantomOverdrive.js';

const { charge: CHARGE, multiply: MULTIPLY, collapse: COLLAPSE, detonate: DETONATE,
  afterglow: AFTERGLOW, end: END } = PHANTOM_TIMING;
const TAU = Math.PI * 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;

const PALETTE = `
  const vec3 cobalt = vec3(0.008, 0.095, 0.97);
  const vec3 violet = vec3(0.34, 0.024, 0.95);
  const vec3 cyan = vec3(0.07, 0.77, 1.0);
  const vec3 white = vec3(0.76, 0.96, 1.0);
  float band(float x) { return exp(-x * x); }`;

const FLAT = `
  varying vec2 p;
  void main() {
    p = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const BILLBOARD = `
  varying vec2 p;
  void main() {
    p = position.xy;
    vec4 center = modelViewMatrix[3];
    center.xy += p * vec2(length(modelViewMatrix[0].xyz), length(modelViewMatrix[1].xyz));
    gl_Position = projectionMatrix * center;
  }`;

const SURFACE = `
  varying vec3 local, nView, toEye;
  void main() {
    local = position;
    nView = normalMatrix * normal;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    toEye = -view.xyz;
    gl_Position = projectionMatrix * view;
  }`;

function material(vertexShader, fragmentShader, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: `uniform float time, opacity; ${PALETTE}\n${fragmentShader}`,
    uniforms: { time: { value: 0 }, opacity: { value: 0 }, ...extra },
    transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true
  });
}

function group(name, ...children) {
  const root = new THREE.Group();
  root.name = name;
  root.add(...children);
  return root;
}

function animate(mesh, age, opacity) {
  mesh.material.uniforms.time.value = age;
  mesh.material.uniforms.opacity.value = opacity;
  mesh.visible = opacity > 0;
}

function flare(plane) {
  const mesh = new THREE.Mesh(plane, material(BILLBOARD, `
    varying vec2 p;
    uniform float peak;
    void main() {
      float r = length(p), a = atan(p.y, p.x + 1e-5);
      float halo = exp(-5.4 * r * r) * (1.0 - smoothstep(0.48, 1.0, r));
      float core = exp(-r * r * mix(36.0, 22.0, peak));
      float rays = pow(abs(cos(a * 2.0 + 0.42)), 23.0) * (0.50 + 0.50 * sin(a + 1.3));
      rays *= (1.0 - smoothstep(0.14, 0.95, r)) * (0.11 + 0.64 * peak);
      vec3 tint = mix(cobalt, violet, 0.45 + 0.3 * sin(a * 3.0 + time * 4.0));
      vec3 light = mix(tint, mix(cyan, white, peak), clamp(core + rays, 0.0, 1.0));
      gl_FragColor = vec4(light, (0.58 * halo + (0.44 + 0.5 * peak) * core + rays) * opacity);
      #include <colorspace_fragment>
    }`, { peak: { value: 0 } }));
  // The vertex shader aligns the plane to the camera rather than its bounds' original orientation.
  mesh.frustumCulled = false;
  return mesh;
}

function seed(i, lane) {
  const rand = Math.sin((i + 1) * 127.1 + lane * 311.7) * 43758.5453;
  return rand - Math.floor(rand);
}

function sparkField(count, limit) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3), energy = new Float32Array(count);
  const sizes = new Float32Array(count), hues = new Float32Array(count);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('energy', new THREE.BufferAttribute(energy, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('hue', new THREE.BufferAttribute(hues, 1));
  const mesh = new THREE.Points(geometry, material(`
    attribute float energy, size, hue;
    uniform float viewportHeight, pixelLimit;
    varying float power, tint;
    void main() {
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * view;
      gl_PointSize = clamp(size * viewportHeight * 0.5 * projectionMatrix[1][1] / max(0.1, -view.z), 1.0, pixelLimit);
      power = energy;
      tint = hue;
    }`, `
    varying float power, tint;
    void main() {
      vec2 xy = gl_PointCoord * 2.0 - 1.0;
      float r = dot(xy, xy);
      float core = exp(-r * 12.0);
      float glow = exp(-r * 3.8) * (1.0 - smoothstep(0.65, 1.0, r));
      vec3 color = mix(mix(cobalt, violet, tint), white, core * 0.87);
      gl_FragColor = vec4(color, (glow * 0.53 + core * 0.68) * power * opacity);
      #include <colorspace_fragment>
    }`, { viewportHeight: { value: 1 }, pixelLimit: { value: limit } }));
  const viewport = new THREE.Vector4();
  mesh.onBeforeRender = (renderer) => {
    mesh.material.uniforms.viewportHeight.value = renderer.getCurrentViewport(viewport).w;
  };
  mesh.frustumCulled = false;
  return { mesh, positions, energy, sizes, hues };
}

function upload(field) {
  field.mesh.geometry.attributes.position.needsUpdate = true;
  field.mesh.geometry.attributes.energy.needsUpdate = true;
}

export class EnergyCharging {
  constructor(profile, plane) {
    this.glow = flare(plane);
    this.glow.position.y = 0.65;
    const geometry = new THREE.RingGeometry(0.74, 1.07, profile.ringSegments);
    this.rings = Array.from({ length: 3 }, (_, i) => new THREE.Mesh(geometry, material(FLAT, `
      varying vec2 p;
      uniform float layer;
      void main() {
        float r = length(p), a = atan(p.y, p.x + 1e-5);
        float cells = cos(a * (8.0 + 2.0 * layer) + 1.2 * layer);
        float gates = smoothstep(-0.24, 0.05, cells);
        float edge = band((r - 0.965) * 76.0);
        float rails = band((r - 0.87) * 94.0);
        float halo = band((r - 0.965) * 18.0);
        float pulse = pow(0.5 + 0.5 * cos(a * 3.0 + time * 7.0), 5.0);
        vec3 color = mix(cobalt, violet, 0.28 * layer + 0.17 * pulse);
        color = mix(color, mix(cyan, white, pulse), edge * 0.94 + rails * 0.48);
        float strength = halo * (0.13 + 0.23 * gates) + edge * gates * (0.47 + 0.45 * pulse) + rails * 0.31;
        gl_FragColor = vec4(color, strength * opacity);
        #include <colorspace_fragment>
      }`, { layer: { value: i } })));
    this.field = sparkField(profile.chargeCount, profile.pointLimit);
    this.seeds = Array.from({ length: profile.chargeCount }, (_, i) => ({
      angle: seed(i, 1) * TAU, phase: seed(i, 2), speed: 0.65 + seed(i, 3) * 0.85,
      reach: 4.5 + seed(i, 4) * 5.0, height: seed(i, 5) * 0.7 - 0.26
    }));
    for (let i = 0; i < this.seeds.length; i++) {
      this.field.sizes[i] = 0.10 + seed(i, 6) * 0.34;
      this.field.hues[i] = seed(i, 7);
    }
    this.root = group('EnergyCharging', this.glow, ...this.rings, this.field.mesh);
  }

  update(age) {
    const activate = smoothstep(age, 0, 0.48);
    const charge = smoothstep(age, CHARGE, CHARGE + 0.26);
    const shrink = smoothstep(age, MULTIPLY, DETONATE);
    const residual = smoothstep(age, DETONATE, AFTERGLOW + 0.6);
    const fade = 1 - smoothstep(age, AFTERGLOW, END);
    const ringPower = charge * (1 - 0.75 * smoothstep(age, MULTIPLY, DETONATE + 0.3)) * fade;

    this.glow.scale.set(3.0 + 1.3 * activate, 1.9 + 1.1 * activate, 1);
    this.glow.material.uniforms.peak.value = 0.1 + 0.12 * Math.sin(age * 14) ** 2;
    animate(this.glow, age, activate * (0.62 + 0.13 * Math.sin(age * 9)) * (1 - smoothstep(age, 1.65, MULTIPLY + 0.14)));

    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i];
      const reach = (2.55 + i * 0.91) * (0.73 + 0.27 * charge) * (1 - 0.75 * shrink) + residual * (1.5 + i * 0.63);
      ring.position.y = (0.30 + i * 0.23) * (1 - shrink) + (0.78 + i * 0.09) * shrink;
      ring.rotation.set(-1.38 + i * 0.38 + 0.18 * Math.sin(age * 3.1 + i * 1.8), age * 0.42 + i * 1.05,
        (i % 2 ? -1 : 1) * age * (2.2 + i * 0.42), 'YXZ');
      ring.scale.setScalar(reach);
      animate(ring, age, ringPower);
    }

    const strength = charge * (1 - 0.68 * smoothstep(age, MULTIPLY - 0.1, COLLAPSE)) * (1 - smoothstep(age, DETONATE - 0.28, DETONATE));
    animate(this.field.mesh, age, strength);
    if (!this.field.mesh.visible) return;
    const { positions, energy } = this.field;
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i], t = (s.phase + (age - CHARGE) * s.speed) % 1;
      const radius = 0.26 + s.reach * (1 - t) ** 1.6 * (1 - 0.44 * shrink);
      const a = s.angle + t * (1.1 + 1.7 * shrink) + age * 0.45;
      positions[i * 3] = Math.cos(a) * radius;
      positions[i * 3 + 1] = 0.66 + radius * s.height;
      positions[i * 3 + 2] = Math.sin(a) * radius;
      energy[i] = smoothstep(t, 0, 0.13) * (1 - smoothstep(t, 0.79, 1)) * (0.52 + 0.48 * t);
    }
    upload(this.field);
  }
}

function fallbackHull() {
  // One faceted shell, nose forward along -Z like the player mesh.
  const outline = [0, -3.2, 0.7, -1.75, 1.12, -0.6, 1.58, 0.96, 1.43, 2.84, 0.68, 2.58,
    0, 1.91, -0.68, 2.58, -1.43, 2.84, -1.58, 0.96, -1.12, -0.6, -0.7, -1.75];
  const count = outline.length / 2;
  const pos = [0, 0.92, -0.12, 0, -0.25, 0.15], index = [];
  for (let i = 0; i < count; i++) {
    pos.push(outline[i * 2], 0.05, outline[i * 2 + 1]);
    const next = (i + 1) % count + 2;
    index.push(0, next, i + 2, 1, i + 2, next);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function orbit(age, offset, point) {
  const spread = smoothstep(age, MULTIPLY, COLLAPSE);
  const contraction = smoothstep(age, COLLAPSE, DETONATE);
  const a = offset + (age - MULTIPLY) * 4.8 + 2.4 * contraction;
  const r = lerp(4.0 + 3.3 * spread, 0.16, contraction);
  point.set(Math.cos(a) * r, 0.58 + 0.55 * Math.sin(a + offset) * (1 - contraction) + 0.34 * contraction, Math.sin(a) * r);
  return a;
}

export class PhantomClones {
  constructor(profile, hull, hullScale) {
    this.meshes = Array.from({ length: profile.cloneCount }, (_, i) => new THREE.Mesh(hull, material(SURFACE, `
      varying vec3 local, nView, toEye;
      uniform float hue;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(nView), normalize(toEye))), 2.1);
        float scan = pow(0.5 + 0.5 * cos(local.y * 48.0 + local.z * 2.3 - time * 28.0), 5.0);
        float sweep = pow(0.5 + 0.5 * cos(local.z * 1.4 + time * 8.5), 10.0);
        vec3 color = mix(cobalt, violet, hue);
        color = mix(color, cyan, clamp(scan * 0.36 + rim * 0.63 + sweep * 0.29, 0.0, 1.0));
        color = mix(color, white, 0.63 * rim * (0.4 + 0.6 * sweep));
        gl_FragColor = vec4(color, (0.16 + rim * 0.48 + scan * 0.16 + sweep * 0.15) * opacity);
        #include <colorspace_fragment>
      }`, { hue: { value: i % 2 ? 0.90 : 0.08 } })));
    this.scale = hullScale;
    this.rows = profile.trailRows;
    this.sample = new THREE.Vector3();
    const rows = this.rows + 1, vertices = profile.cloneCount * rows * 2;
    const position = new Float32Array(vertices * 3), uv = new Float32Array(vertices * 2);
    const tint = new Float32Array(vertices), indices = new Uint16Array(profile.cloneCount * this.rows * 6);
    for (let i = 0; i < profile.cloneCount; i++) {
      for (let j = 0; j < rows; j++) {
        const k = (i * rows + j) * 2;
        uv.set([0, j / this.rows, 1, j / this.rows], k * 2);
        tint[k] = tint[k + 1] = i % 2;
        if (j < this.rows) indices.set([k, k + 1, k + 2, k + 2, k + 1, k + 3], (i * this.rows + j) * 6);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('hue', new THREE.BufferAttribute(tint, 1));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.trail = new THREE.Mesh(geometry, material(`
      attribute float hue;
      varying vec2 strip;
      varying float tint;
      void main() {
        strip = uv;
        tint = hue;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`, `
      varying vec2 strip;
      varying float tint;
      void main() {
        float x = 2.0 * strip.x - 1.0;
        float thread = band((abs(x) - 0.36) * 8.0);
        float glow = 1.0 - smoothstep(0.3, 1.0, abs(x));
        float ripple = 0.54 + 0.46 * pow(0.5 + 0.5 * sin(strip.y * 25.0 + time * 17.0), 3.0);
        float tail = pow(1.0 - strip.y, 1.5);
        vec3 color = mix(mix(cobalt, violet, tint), mix(cyan, white, ripple * 0.61), thread);
        gl_FragColor = vec4(color, tail * (thread * 0.78 * ripple + glow * 0.33) * opacity);
        #include <colorspace_fragment>
      }`));
    this.trail.frustumCulled = false;
    this.root = group('PhantomClones', this.trail, ...this.meshes);
  }

  update(age) {
    this.root.visible = age >= MULTIPLY && age < DETONATE;
    if (!this.root.visible) return;
    const contraction = smoothstep(age, COLLAPSE, DETONATE);
    const power = smoothstep(age, MULTIPLY, MULTIPLY + 0.20) * (1 - smoothstep(age, DETONATE - 0.28, DETONATE));
    const trailPos = this.trail.geometry.attributes.position;
    const span = Math.min(age - MULTIPLY, 0.49 - 0.17 * contraction);
    for (let i = 0; i < this.meshes.length; i++) {
      const clone = this.meshes[i];
      const offset = TAU * i / this.meshes.length;
      const a = orbit(age, offset, clone.position);
      clone.rotation.set(0.08 * Math.cos(a), Math.PI - a - 0.5 * Math.PI * contraction,
        0.16 + 0.07 * Math.sin(a * 2), 'YXZ');
      clone.scale.copy(this.scale).multiplyScalar(0.86 - 0.57 * contraction);
      animate(clone, age, power * (0.83 + 0.14 * Math.sin(age * 16 + offset * 4)));
      for (let j = 0; j <= this.rows; j++) {
        const u = j / this.rows, when = age - span * u;
        const angle = orbit(when, offset, this.sample);
        const x = Math.cos(angle), z = Math.sin(angle);
        const width = (0.31 + 0.12 * (1 - u)) * (1 - 0.8 * contraction) * (1 - 0.77 * u);
        const stern = 1.67 * this.scale.z * (1 - 0.74 * smoothstep(when, COLLAPSE, DETONATE));
        const row = (i * (this.rows + 1) + j) * 2;
        const cx = this.sample.x + z * stern, cy = this.sample.y - 0.05, cz = this.sample.z - x * stern;
        trailPos.setXYZ(row, cx - width * x, cy - width * 0.32, cz - width * z);
        trailPos.setXYZ(row + 1, cx + width * x, cy + width * 0.32, cz + width * z);
      }
    }
    trailPos.needsUpdate = true;
    animate(this.trail, age, power);
  }
}

export class SingularityVFX {
  constructor(profile, plane) {
    const sphere = new THREE.SphereGeometry(1, profile.sphereSegments, Math.ceil(profile.sphereSegments / 2));
    this.core = new THREE.Mesh(sphere, material(SURFACE, `
      varying vec3 local, nView, toEye;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(nView), normalize(toEye))), 2.2);
        vec3 q = normalize(local);
        float coil = q.y * 9.0 + atan(q.z, q.x + 1e-5) * 3.0 - time * 12.0;
        float ripple = cos(q.x * 13.0 - q.z * 8.0 + time * 17.0);
        float vein = pow(0.5 + 0.5 * cos(coil + 1.8 * ripple), 6.0);
        vec3 plasma = mix(cobalt, violet, 0.52 + 0.48 * cos(coil - ripple));
        vec3 color = mix(plasma, cyan, 0.6 * rim + 0.4 * vein);
        color = mix(color, white, 0.8 * vein);
        gl_FragColor = vec4(color, (0.23 + 0.51 * vein + 0.28 * rim) * opacity);
        #include <colorspace_fragment>
      }`));
    this.core.material.side = THREE.FrontSide;
    this.lens = new THREE.Mesh(plane, material(BILLBOARD, `
      varying vec2 p;
      uniform float bend;
      void main() {
        float r = length(p), a = atan(p.y, p.x + 1e-5);
        float warp = r + bend * sin(a * 5.0 + r * 15.0 - time * 17.0);
        float spiral = 5.0 * a + 17.0 * log(max(0.13, warp)) + time * 11.0;
        float strand = pow(0.5 + 0.5 * cos(spiral), 8.0);
        float boundary = band((warp - 0.47) * 14.0);
        float falloff = smoothstep(0.25, 0.41, r) * (1.0 - smoothstep(0.53, 1.0, r));
        vec3 color = mix(cobalt, violet, 0.54 + 0.42 * cos(a * 3.0 - time * 5.0));
        color = mix(color, cyan, strand * 0.67);
        gl_FragColor = vec4(color, (0.3 * boundary + 0.52 * strand) * falloff * opacity);
        #include <colorspace_fragment>
      }`, { bend: { value: profile.distortion } }));
    this.lens.frustumCulled = false;
    this.root = group('SingularityVFX', this.lens, this.core);
    this.root.position.y = 0.91;
  }

  update(age) {
    this.root.visible = age >= COLLAPSE && age < DETONATE;
    if (!this.root.visible) return;
    const grow = smoothstep(age, COLLAPSE, DETONATE - 0.14);
    const pinch = smoothstep(age, DETONATE - 0.15, DETONATE);
    const radius = (0.42 + 1.91 * grow) * (1 - 0.48 * pinch) * (1 + 0.055 * Math.sin(age * 33));
    const power = smoothstep(age, COLLAPSE, COLLAPSE + 0.26) * (0.88 + 0.12 * pinch);
    this.core.scale.setScalar(radius);
    this.core.rotation.y = age * 3.9;
    this.lens.scale.setScalar(radius * 2.58);
    animate(this.core, age, power);
    animate(this.lens, age, power);
  }
}

export class ExplosionVFX {
  constructor(profile, plane) {
    this.flash = flare(plane);
    this.flash.position.y = 0.91;
    this.field = sparkField(profile.sparkCount, profile.pointLimit);
    this.sparks = Array.from({ length: profile.sparkCount }, (_, i) => {
      const a = TAU * seed(i, 8), distance = 2.0 + 23.5 * seed(i, 9) ** 0.7;
      this.field.sizes[i] = 0.17 + seed(i, 10) * 0.58;
      this.field.hues[i] = seed(i, 11);
      return {
        x: Math.cos(a) * distance, z: Math.sin(a) * distance, y: (seed(i, 12) - 0.24) * distance * 0.45,
        speed: 1.9 + seed(i, 13) * 3.3, life: 0.42 + seed(i, 14) * 3.05
      };
    });
    const debrisMat = new THREE.MeshBasicMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending
    });
    this.debris = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), debrisMat, profile.debrisCount);
    this.debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debris.frustumCulled = false;
    this.transform = new THREE.Object3D();
    const colors = [new THREE.Color(0x526bff), new THREE.Color(0xa64cff), new THREE.Color(0xbdedff)];
    this.chunks = Array.from({ length: profile.debrisCount }, (_, i) => {
      const a = TAU * seed(i, 15), distance = 4.0 + 15.4 * seed(i, 16);
      this.debris.setColorAt(i, colors[i % colors.length]);
      return {
        x: Math.cos(a) * distance, z: Math.sin(a) * distance, y: 1.4 + 3.7 * seed(i, 17),
        size: 0.11 + 0.23 * seed(i, 18), spin: (seed(i, 19) - 0.5) * 14
      };
    });
    this.root = group('ExplosionVFX', this.flash, this.field.mesh, this.debris);
  }

  update(age) {
    this.root.visible = age >= DETONATE && age < END;
    if (!this.root.visible) return;
    const t = age - DETONATE, peak = Math.exp(-16 * t);
    const fade = 1 - smoothstep(age, AFTERGLOW, END);
    this.flash.scale.setScalar(4.1 + 5.5 * (1 - Math.exp(-6.5 * t)));
    this.flash.material.uniforms.peak.value = peak;
    animate(this.flash, age, (0.14 + 1.42 * peak + 0.78 * Math.exp(-4.6 * t)) * fade);

    const { positions, energy } = this.field;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i], r = 0.035 + 0.965 * (1 - Math.exp(-t * s.speed));
      positions[i * 3] = s.x * r;
      positions[i * 3 + 1] = 0.86 + s.y * r - t * t * 0.15;
      positions[i * 3 + 2] = s.z * r;
      energy[i] = (1 - smoothstep(t, 0.12, s.life)) * (0.7 + 0.3 * Math.sin(i * 2.1 + t * 43) ** 2);
    }
    animate(this.field.mesh, age, fade);
    upload(this.field);

    const debrisFade = 1 - smoothstep(t, 0.5, 2.85);
    this.debris.visible = debrisFade > 0;
    this.debris.material.opacity = debrisFade * 0.9;
    if (!this.debris.visible) return;
    const r = 0.04 + 0.96 * (1 - Math.exp(-t * 2.8));
    for (let i = 0; i < this.chunks.length; i++) {
      const d = this.chunks[i], s = d.size * (0.51 + 0.49 * debrisFade);
      this.transform.position.set(d.x * r, 0.85 + d.y * Math.sin(Math.min(2.9, t * 1.55)), d.z * r);
      this.transform.scale.set(s, s * 0.65, s * 2.2);
      this.transform.rotation.set(i + t * d.spin, t * 3 + i * 0.6, t * d.spin * 0.54);
      this.transform.updateMatrix();
      this.debris.setMatrixAt(i, this.transform.matrix);
    }
    this.debris.instanceMatrix.needsUpdate = true;
  }
}

export class ShockwaveVFX {
  constructor(profile) {
    // The bright crest at local radius 1 marks the gameplay radius; the glow spills past it.
    const geometry = new THREE.RingGeometry(0.12, 1.09, profile.ringSegments, 4);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      pos.setZ(i, 0.048 * Math.exp(-(((r - 0.965) * 12) ** 2)));
    }
    this.root = new THREE.Mesh(geometry, material(FLAT, `
      varying vec2 p;
      void main() {
        float r = length(p), a = atan(p.y, p.x + 1e-5);
        float breaks = 0.58 + 0.42 * cos(a * 17.0 - time * 8.0) * sin(a * 6.0 + time * 11.0);
        float crest = band((r - 1.0) * 70.0);
        float plume = band((r - 0.957) * 12.0) * breaks;
        float echo = band((r - 0.834 - 0.018 * sin(a * 10.0 + time * 7.0)) * 48.0);
        float fringe = (1.0 - smoothstep(1.0, 1.085, r)) * smoothstep(0.681, 0.75, r);
        float front = smoothstep(0.12, 0.38, r) * (1.0 - smoothstep(0.84, 0.99, r));
        float filament = pow(0.5 + 0.5 * cos(17.0 * a + 8.0 * r + 1.9 * sin(7.0 * a - 10.0 * r - 8.0 * time)), 5.0);
        float plasma = front * (0.10 + 0.35 * filament) * exp(-2.4 * (time - ${DETONATE.toFixed(1)}));
        vec3 color = mix(cobalt, violet, 0.49 + 0.46 * sin(a * 7.0 + time * 12.0));
        color = mix(color, mix(cyan, white, breaks), clamp(crest + 0.23 * echo + 0.58 * filament, 0.0, 1.0));
        gl_FragColor = vec4(color, (plasma + fringe * (crest * 0.93 + plume * 0.68 + echo * 0.30 * breaks)) * opacity);
        #include <colorspace_fragment>
      }`));
    this.root.name = 'ShockwaveVFX';
    this.root.rotation.x = -Math.PI / 2;
    this.root.position.y = 0.16;
  }

  update(age) {
    const progress = clamp((age - DETONATE) / (AFTERGLOW - DETONATE), 0, 1);
    this.root.scale.setScalar(lerp(0.65, RADIUS, progress ** 0.42));
    const power = age >= DETONATE ? 1 - smoothstep(age, DETONATE + 0.45, END) : 0;
    animate(this.root, age, power);
  }
}

export class PhantomVFX {
  static isMobile() {
    return typeof window !== 'undefined' &&
      (window.innerWidth <= 820 || window.matchMedia?.('(pointer: coarse)')?.matches === true);
  }

  constructor(playerMesh, quality = 'high', mobile = PhantomVFX.isMobile()) {
    this.quality = quality;
    this.mobile = mobile;
    const density = (quality === 'low' ? 0.44 : quality === 'medium' ? 0.70 : 1) * (mobile ? 0.62 : 1);
    const profile = {
      cloneCount: mobile ? 4 : 6, chargeCount: Math.round(112 * density), sparkCount: Math.round(204 * density),
      debrisCount: Math.round(36 * density), trailRows: Math.round(26 * Math.sqrt(density)), pointLimit: mobile ? 12 : 18,
      ringSegments: Math.round(68 * Math.sqrt(density)), sphereSegments: Math.round(34 * Math.sqrt(density)),
      distortion: (mobile ? 0.021 : 0.048) * Math.sqrt(density)
    };
    const hull = playerMesh?.userData.phantomHull;
    this.borrowedHull = hull?.isBufferGeometry ? hull : null;
    const plane = new THREE.PlaneGeometry(2, 2);
    this.components = [
      new EnergyCharging(profile, plane),
      new PhantomClones(profile, this.borrowedHull ?? fallbackHull(), playerMesh?.scale.clone() ?? new THREE.Vector3(1, 1, 1)),
      new SingularityVFX(profile, plane),
      new ExplosionVFX(profile, plane),
      new ShockwaveVFX(profile)
    ];
    this.root = group('PHANTOM OVERDRIVE', ...this.components.map((component) => component.root));
    this.root.visible = false;
    this.disposed = false;
  }

  start(scene) {
    if (this.disposed) return;
    this.root.visible = false;
    if (this.root.parent !== scene) scene.add(this.root);
  }

  update(age, center) {
    if (!this.root.parent) return;
    this.root.visible = Number.isFinite(age) && age >= 0 && age < END;
    if (!this.root.visible) return;
    this.root.position.copy(center);
    for (const component of this.components) component.update(age);
  }

  get leadPosition() {
    const clones = this.components[1];
    return clones?.root.visible ? clones.meshes[0].position : null;
  }

  stop() {
    this.root.visible = false;
    this.root.removeFromParent();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    const resources = new Set();
    this.root.traverse((object) => {
      if (object.geometry && object.geometry !== this.borrowedHull) resources.add(object.geometry);
      if (object.material) resources.add(object.material);
      if (object.isInstancedMesh) resources.add(object);
    });
    for (const resource of resources) resource.dispose();
    this.root.clear();
    this.components.length = 0;
    this.borrowedHull = null;
  }
}

export default PhantomVFX;
