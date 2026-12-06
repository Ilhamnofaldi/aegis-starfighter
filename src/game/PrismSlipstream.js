import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const WINDUP = 0.8;
const RELEASE = 3.36;
const ROWS = 36;
const NOSE = 3.1;

function apertureGeometry() {
  const positions = [], colors = [], indices = [];
  const tint = new THREE.Color();
  const corners = [[1, 0, 0x358dff], [1, 0.91, 0xc4f9ff], [0.71, 1.12, 0xa378ff], [0.81, 0.38, 0x153dad]];
  // Six separated glass blades: a bright cut edge, a dark face and an open iris.
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    for (const [radius, offset, color] of corners) {
      positions.push(radius * Math.cos(angle + offset), radius * Math.sin(angle + offset), 0);
      tint.setHex(color).toArray(colors, colors.length);
    }
    const n = i * 4;
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

function ribbon(isPulse = false) {
  const geo = new THREE.PlaneGeometry(1, 1, 1, ROWS);
  geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, opacity: { value: 1 }, release: { value: isPulse ? 1 : 0 } },
    vertexShader: `
      varying vec2 strip;
      void main() {
        strip = vec2(uv.x, 1.0 - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 strip;
      uniform float time, opacity, release;
      void main() {
        float flow = strip.y * 18.0 - time * 9.0;
        float glint = pow(0.5 + 0.5 * cos(flow), 4.0);
        float across = strip.x * 2.0 - 1.0;
        float spine = 1.0 - smoothstep(0.04, 0.28, abs(across + 0.2 + 0.13 * sin(flow)));
        float rim = 1.0 - smoothstep(0.03, 0.16, abs(abs(across) - 0.69));
        float pearl = 0.5 + 0.5 * sin(strip.y * 9.0 - time * 2.4 + across * 2.2);
        vec3 glass = mix(vec3(0.004, 0.075, 0.95), vec3(0.19, 0.018, 0.88), pearl);
        vec3 fringe = mix(vec3(0.012, 0.78, 1.0), vec3(0.61, 0.20, 1.0), smoothstep(-0.3, 0.6, across));
        glass = mix(glass, fringe, 0.76 * rim + 0.18 * glint);
        glass = mix(glass, vec3(0.76, 1.0, 1.0), spine * (0.65 + 0.29 * glint));
        float alpha = (0.48 + 0.34 * spine + 0.22 * rim + 0.16 * glint) * (1.0 - smoothstep(0.72, 1.0, abs(across)));
        alpha *= mix(1.0, 0.4 + 0.6 * smoothstep(0.0, 0.085, min(strip.y, 1.0 - strip.y)), release);
        gl_FragColor = vec4(glass, opacity * alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    forceSinglePass: true, toneMapped: false, blending: THREE.AdditiveBlending
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; // The fixed-size buffer changes shape in place.
  mesh.visible = false;
  return mesh;
}

function laneX(distance, age, side) {
  const bend = smooth(distance, 0, 12);
  const phase = distance * 0.18 - (age - WINDUP) * 3.7;
  return side * (0.94 + bend * (2.9 + 4.25 * Math.sin(phase))) + bend * 1.15 * Math.sin(phase * 0.5);
}

function laneWidth(distance, length) {
  return (0.64 + 0.73 * smooth(distance, 0, 11)) * (1 - 0.70 * smooth(distance / length, 0.92, 1));
}

function pulseSpan(p) { return 3.6 + 8.4 * Math.min(1, p * 3); }
function pulseDepth(u) { return 1.6 - 0.7 * u * u; }
function pulseZ(u, p, range) {
  const bow = Math.min(1, p * 4) * u * u;
  return -range * p + bow * (3.2 + 0.95 * Math.sin(Math.abs(u) * 11 - p * 19));
}

export class PrismSlipstream {
  constructor(scene, sound, playerPos, duration) {
    this.sound = sound;
    this.duration = duration;
    this.root = new THREE.Group();
    this.root.name = 'PRISM SLIPSTREAM';
    this.root.position.set(playerPos.x, playerPos.y + 0.45, playerPos.z - NOSE);
    const gate = new THREE.Mesh(apertureGeometry(), new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      forceSinglePass: true, toneMapped: false, blending: THREE.AdditiveBlending
    }));
    this.gates = [gate, gate.clone()];
    this.lanes = [ribbon(), ribbon()];
    this.pulse = ribbon(true);
    this.root.add(...this.gates, ...this.lanes, this.pulse);
    this.lanesStarted = false;
    this.nextTick = WINDUP;
    this.previousPulse = 0;
    this.hitIds = new Set();
    this.updateGates(0);
    scene.add(this.root);
    sound.playPrismCue('aperture');
  }

  updateGates(age) {
    const open = smooth(age, 0, WINDUP);
    const focus = smooth(age, RELEASE - 0.45, RELEASE);
    const spin = age * 1.3 + open * 2.3 + focus * 1.1;
    this.gates[0].material.opacity = 0.44 + 0.49 * (1 - smooth(age, WINDUP, WINDUP + 0.5) + focus);
    for (let i = 0; i < 2; i++) {
      const gate = this.gates[i];
      const radius = (i ? 1.15 + 1.2 * open : 3.25 - 1.6 * open) * (1 - 0.25 * focus);
      gate.position.z = 0.6 - i * (0.75 + 1.9 * open);
      gate.rotation.set(-0.48 + 0.12 * Math.sin(age * 3 + i), 0.13 * Math.cos(spin), (i ? -spin : spin) + i * 0.52);
      gate.scale.setScalar(radius);
    }
  }

  update(age, playerPos, enemies, baseDmg, hits) {
    if (!this.pulse.visible) this.root.position.set(playerPos.x, playerPos.y + 0.45, playerPos.z - NOSE);
    if (age < RELEASE) {
      this.updateGates(age);
      if (age < WINDUP) return;
      if (!this.lanesStarted) {
        this.lanesStarted = true;
        this.sound.playPrismCue('lanes');
      }
      // Grow forward into the arena, then reel both ribbons into the aperture before release.
      const reach = clamp(this.root.position.z + 42, 18, 56);
      const length = reach * smooth(age, WINDUP, WINDUP + 0.55) * (1 - smooth(age, RELEASE - 0.36, RELEASE));
      for (let i = 0; i < 2; i++) {
        const lane = this.lanes[i];
        lane.visible = length > 0.1;
        if (!lane.visible) continue;
        const side = i * 2 - 1;
        const pos = lane.geometry.attributes.position;
        for (let j = 0; j <= ROWS; j++) {
          const d = j / ROWS * length;
          const x = laneX(d, age, side), w = laneWidth(d, length);
          pos.setXYZ(2 * j, x - w, 0, -d);
          pos.setXYZ(2 * j + 1, x + w, 0, -d);
        }
        pos.needsUpdate = true;
        lane.material.uniforms.time.value = age + i * 0.35;
      }
      if (length <= 0.1 || age < this.nextTick) return;
      this.nextTick += (1 + Math.floor((age - this.nextTick) / 0.14)) * 0.14;
      for (const e of enemies) {
        if (e.dead) continue;
        const d = this.root.position.z - e.mesh.position.z;
        if (d < -e.radius || d > length + e.radius) continue;
        const x = e.mesh.position.x - this.root.position.x, at = clamp(d, 0, length);
        const halfWidth = laneWidth(at, length) + e.radius;
        if (Math.min(Math.abs(x - laneX(at, age, -1)), Math.abs(x - laneX(at, age, 1))) <= halfWidth) {
          hits.push({ enemy: e, damage: baseDmg * 2.8, kind: 'ult' });
        }
      }
      return;
    }

    if (!this.pulse.visible) {
      this.pulse.visible = true; // World-space launch point stays locked from here on.
      for (const mesh of this.root.children) mesh.visible = mesh === this.pulse;
      this.range = clamp(this.root.position.z + 44, 20, 58);
      this.sound.playPrismCue('release');
    }
    const p = clamp((age - RELEASE) / (this.duration - RELEASE), 0, 1);
    const span = pulseSpan(p), pos = this.pulse.geometry.attributes.position;
    for (let j = 0; j <= ROWS; j++) {
      const u = 2 * j / ROWS - 1, z = pulseZ(u, p, this.range), w = pulseDepth(u);
      const crest = 0.58 * (1 - u * u);
      pos.setXYZ(j * 2, u * span, crest, z - w);
      pos.setXYZ(j * 2 + 1, u * span, 0, z + w);
    }
    pos.needsUpdate = true;
    this.pulse.material.uniforms.time.value = age;
    this.pulse.material.uniforms.opacity.value = 1 - 0.55 * smooth(p, 0.91, 1);
    for (const e of enemies) {
      if (e.dead || this.hitIds.has(e.id)) continue;
      const x = e.mesh.position.x - this.root.position.x, z = e.mesh.position.z - this.root.position.z;
      if (Math.abs(x) > span + e.radius) continue;
      // Sweep only the crest crossed this frame, and only after its spreading wing reached this X.
      const from = Math.max(this.previousPulse, clamp((Math.abs(x) - e.radius - 3.6) / (8.4 * 3), 0, p));
      const u0 = clamp(x / pulseSpan(from), -1, 1), u1 = clamp(x / span, -1, 1);
      if (z < pulseZ(u1, p, this.range) - pulseDepth(u1) - e.radius ||
          z > pulseZ(u0, from, this.range) + pulseDepth(u0) + e.radius) continue;
      this.hitIds.add(e.id);
      hits.push({ enemy: e, damage: baseDmg * 12, kind: 'ult' });
    }
    this.previousPulse = p;
  }

  dispose() {
    this.root.removeFromParent();
    // The two gates share their geometry and material; each strip owns its dynamic buffer.
    for (const mesh of [this.gates[0], ...this.lanes, this.pulse]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.hitIds.clear();
    this.sound.stopPrismCue();
  }
}
