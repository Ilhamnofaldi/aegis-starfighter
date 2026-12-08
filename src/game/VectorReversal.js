import * as THREE from 'three';

export const VECTOR_REVERSAL = {
  type: 'vector_reversal',
  duration: 5.2,
  halfWidth: 7.1,
  depth: 7.2,
  rear: .65,
  activationShield: 20,
  shieldPerShot: 2,
  shieldBudget: 24
};

const RIPPLE_COUNT = 6;
export const RETURN_COLOR = 0xffd58c;

// Solve the swept bolt against the front half of the ellipse in the combat plane.
// The returned fraction is the first entry point on this frame's path.
export function vectorInterceptTime(projectile, player, dt) {
  const { halfWidth, depth, rear } = VECTOR_REVERSAL;
  const vx = projectile.vx * dt / halfWidth;
  const vz = projectile.vz * dt / depth;
  const x = (projectile.mesh.position.x - player.x) / halfWidth - vx;
  const z = (projectile.mesh.position.z - (player.z + rear)) / depth - vz;

  if (z > 0 && z + vz > 0) return null;
  const start = z > 0 ? -z / vz : 0;
  const end = z + vz > 0 ? -z / vz : 1;
  const sx = x + vx * start;
  const sz = z + vz * start;
  if (sx * sx + sz * sz <= 1) return start;

  const a = vx * vx + vz * vz;
  const b = x * vx + z * vz;
  const c = x * x + z * z - 1;
  const discriminant = b * b - a * c;
  if (a === 0 || discriminant < 0) return null;
  const entry = (-b - Math.sqrt(discriminant)) / a;
  return entry >= start && entry <= end ? entry : null;
}

// A curved wall shows the forward interception edge even from the low chase camera.
function buildBowGeometry(segments) {
  const geometry = new THREE.PlaneGeometry(1, 1, segments, 8);
  const positions = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < positions.count; i++) {
    const angle = (uv.getX(i) - .5) * Math.PI;
    const height = uv.getY(i);
    const crown = Math.cos(angle);
    positions.setXYZ(i,
      Math.sin(angle) * VECTOR_REVERSAL.halfWidth,
      .05 + height * (.18 + 1.92 * crown),
      VECTOR_REVERSAL.rear - crown * VECTOR_REVERSAL.depth + height * height * crown * .64);
  }
  return geometry;
}

export class VectorReversal {
  constructor(scene, position, quality, reducedMotion) {
    this.age = 0;
    this.lastChime = -Infinity;
    this.shieldBudget = VECTOR_REVERSAL.shieldBudget;
    this.rippleIndex = 0;
    this.reflectedShots = 0;
    this.point = new THREE.Vector3();
    this.root = new THREE.Group();
    this.root.name = 'Vector Reversal field';
    this.root.position.copy(position);
    this.ripples = Array.from({ length: RIPPLE_COUNT }, () => new THREE.Vector3(0, 0, -10));

    const medium = quality !== 'high';
    const uniforms = {
      age: { value: 0 },
      life: { value: 0 },
      motion: { value: reducedMotion ? 0 : 1 },
      ripples: { value: this.ripples },
      radius: { value: new THREE.Vector2(VECTOR_REVERSAL.halfWidth, VECTOR_REVERSAL.depth) }
    };
    const vertexShader = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`;
    const common = `
      varying vec2 vUv;
      uniform float age, life, motion;
      uniform vec2 radius;
      uniform vec3 ripples[${RIPPLE_COUNT}];
      float mark(float n, float width) {
        return 1.0 - smoothstep(width, width + 0.042, abs(n));
      }`;
    const makeMaterial = (fragmentShader) => new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false
    });

    const floor = new THREE.PlaneGeometry(VECTOR_REVERSAL.halfWidth * 2, VECTOR_REVERSAL.depth);
    floor.rotateX(Math.PI / 2).translate(0, .09, VECTOR_REVERSAL.rear - VECTOR_REVERSAL.depth / 2);
    this.ground = new THREE.Mesh(floor, makeMaterial(`
      ${common}
      void main() {
        vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y - 1.0);
        float r = length(p);
        float angle = atan(p.x, -p.y);
        float rim = mark(r - 0.964, 0.011) * (1.0 - smoothstep(0.985, 1.0, r));
        float inlay = mark(r - 0.87, 0.003) * smoothstep(0.3, 0.75, fract(angle * 14.0));
        float gate = smoothstep(0.0, 0.17, abs(p.y));
        float arrow = mark(abs(p.x) * 0.79 - fract(p.y * 6.0 - age * 1.2 * motion) + 0.52, 0.006);
        float energy = 0.0;
        for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
          float t = age - ripples[i].z;
          vec2 delta = (p - ripples[i].xy) * radius;
          energy += exp(-abs(length(delta) - t * 7.5) * 5.0) * max(0.0, 1.0 - t * 2.2);
        }
        float field = (rim * 0.68 + inlay * 0.24 + arrow * 0.11 + 0.046) * gate;
        vec3 color = vec3(0.095, 0.80, 1.0) * field + vec3(1.0, .57, .20) * min(0.9, energy) * (0.55 + motion * 0.45);
        gl_FragColor = vec4(color, life * (1.0 - smoothstep(0.97, 1.0, r)));
      }`));

    this.bow = new THREE.Mesh(buildBowGeometry(medium ? 40 : 64), makeMaterial(`
      ${common}
      void main() {
        float tipFade = smoothstep(0.0, 0.10, vUv.x) * smoothstep(0.0, 0.10, 1.0 - vUv.x);
        float rim = exp(-abs(vUv.y - 0.87) * 19.0);
        float seam = mark(fract(vUv.x * 35.0 + 0.5) - 0.5, 0.022);
        float scan = exp(-abs(vUv.y - fract(age * 0.84 * motion + 0.32)) * 20.0);
        float grid = seam * mark(vUv.y - 0.59, 0.18) * .31;
        float bridge = exp(-abs(vUv.y - .18) * 24.0) * .32;
        float response = 0.0;
        for (int i = 0; i < ${RIPPLE_COUNT}; i++) {
          float t = age - ripples[i].z;
          float localX = sin((vUv.x - 0.5) * 3.14159);
          float distanceToHit = length(vec2((localX - ripples[i].x) * 5.2, vUv.y - 0.38));
          response += exp(-abs(distanceToHit - t * 2.7) * 9.0) * max(0.0, 1.0 - t * 2.6);
        }
        vec3 color = vec3(.06, .46, .99) * (rim * .64 + grid + bridge + scan * .22);
        color += vec3(.39, .83, 1.0) * mark(vUv.y - .872, .006) * .78;
        color += vec3(1.0, .61, .24) * min(1.0, response) * (0.55 + motion * 0.45);
        gl_FragColor = vec4(color, life * tipFade);
      }`));
    this.root.add(this.ground, this.bow);
    scene.add(this.root);
    this.update(0, position);
  }

  capture(x, z, player, sound, vfx, visuals) {
    this.reflectedShots++;
    this.ripples[this.rippleIndex].set(
      (x - player.x) / VECTOR_REVERSAL.halfWidth,
      (z - (player.z + VECTOR_REVERSAL.rear)) / VECTOR_REVERSAL.depth,
      this.age);
    this.rippleIndex = (this.rippleIndex + 1) % RIPPLE_COUNT;
    if (this.age - this.lastChime > .095) {
      this.lastChime = this.age;
      sound.playVectorReversal?.(true);
      if (visuals) vfx.spawnHitSparks(this.point.set(x, .3, z), RETURN_COLOR);
    }
    const shield = Math.min(this.shieldBudget, VECTOR_REVERSAL.shieldPerShot);
    this.shieldBudget -= shield;
    return shield;
  }

  update(dt, player) {
    this.age += dt;
    this.root.position.copy(player);
    const remaining = VECTOR_REVERSAL.duration - this.age;
    this.ground.material.uniforms.age.value = this.age;
    this.ground.material.uniforms.life.value = THREE.MathUtils.smoothstep(this.age, -.035, .21) *
      THREE.MathUtils.smoothstep(remaining, 0, .30);
    return remaining > 1e-8;
  }

  dispose() {
    this.root.removeFromParent();
    for (const mesh of [this.ground, this.bow]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
