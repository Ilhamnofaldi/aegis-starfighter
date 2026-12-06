import { Vector3, MathUtils } from 'three';

export const PHANTOM_TIMING = { charge: 1, multiply: 2.5, collapse: 3.5, detonate: 4.5, afterglow: 5.5, end: 8 };
const PHASES = [
  [0, 'activation', 'REACTOR ONLINE'],
  [PHANTOM_TIMING.charge, 'charging', 'CHARGING FIELD'],
  [PHANTOM_TIMING.multiply, 'clones', 'PHANTOMS DEPLOYED'],
  [PHANTOM_TIMING.collapse, 'singularity', 'SINGULARITY FORMING'],
  [PHANTOM_TIMING.detonate, 'detonation', 'PLASMA DETONATION'],
  [PHANTOM_TIMING.afterglow, 'afterglow', 'FIELD DISSIPATING']
];

export const PHANTOM_DURATION = PHANTOM_TIMING.end;
export const PHANTOM_COOLDOWN = 45;
export const PHANTOM_RADIUS = 18;

export class PhantomOverdrive {
  constructor(effect, scene, sound, vfx, playerPos) {
    this.effect = effect;
    this.sound = sound;
    this.vfx = vfx;
    this.center = new Vector3().copy(playerPos);
    this.age = 0;
    this.phaseIndex = 0;
    this.detonated = false;
    this.hitTargets = new Set();
    effect.start(scene);
    effect.update(0, this.center);
    sound.playPhantomCue?.(this.phase);
  }

  get phase() { return PHASES[this.phaseIndex][1]; }
  get callout() { return PHASES[this.phaseIndex][2]; }

  get power() {
    const { smoothstep } = MathUtils;
    const { charge, collapse, detonate, end } = PHANTOM_TIMING;
    return (0.36 * smoothstep(this.age, 0, charge) + 0.64 * smoothstep(this.age, charge, collapse)) *
      (1 - smoothstep(this.age, detonate + 0.15, end));
  }

  update(dt, playerPos, enemies, baseDamage, hits) {
    const { collapse, detonate } = PHANTOM_TIMING;
    const before = this.age;
    if (before < collapse) this.center.copy(playerPos);
    this.age = Math.min(PHANTOM_DURATION, before + dt);

    const pullDt = Math.min(this.age, detonate) - Math.max(before, collapse);
    if (pullDt > 0) {
      for (const enemy of enemies) {
        if (enemy.dead || enemy.isBoss) continue;
        const { position } = enemy.mesh;
        const dx = this.center.x - position.x, dz = this.center.z - position.z;
        const dist = Math.hypot(dx, dz);
        const standOff = Math.max(3.4, (enemy.radius || 0) + 1.45);
        if (dist <= standOff || dist > PHANTOM_RADIUS) continue;
        const step = Math.min(dist - standOff, pullDt * (8 + 8 * (1 - dist / PHANTOM_RADIUS)));
        position.x += dx / dist * step;
        position.z += dz / dist * step;
        // Normal formations derive lateral position from homeX and would overwrite the pull.
        if (Number.isFinite(enemy.homeX)) enemy.homeX += dx / dist * step;
      }
    }

    if (!this.detonated && this.age >= detonate) {
      this.detonated = true;
      this.vfx.addShake(1.65);
      this.sound.playPhantomCue?.('detonation');
      const bossHits = [];
      for (const enemy of enemies) {
        if (enemy.dead || this.hitTargets.has(enemy)) continue;
        for (const turret of enemy.turrets || []) {
          if (!turret.dead && this._inRadius(turret.worldPos) && !this.hitTargets.has(turret)) {
            this.hitTargets.add(turret);
            hits.push({ turret, damage: baseDamage * 4.5, kind: 'ult' });
          }
        }
        if (!this._inRadius(enemy.mesh.position)) continue;
        this.hitTargets.add(enemy);
        enemy.phantomSlow = Math.max(enemy.phantomSlow || 0, 2);
        const hit = { enemy, damage: baseDamage * 4.5, kind: 'ult' };
        // A boss kill can clear its minions; credit their blast damage first.
        (enemy.isBoss ? bossHits : hits).push(hit);
      }
      hits.push(...bossHits);
    }

    let phaseIndex = this.phaseIndex;
    while (phaseIndex + 1 < PHASES.length && this.age >= PHASES[phaseIndex + 1][0]) phaseIndex++;
    if (phaseIndex !== this.phaseIndex) {
      this.phaseIndex = phaseIndex;
      if (this.phase !== 'detonation') this.sound.playPhantomCue?.(this.phase);
    }
    this.effect.update(this.age, this.center);
  }

  _inRadius(position) {
    const dx = position.x - this.center.x, dz = position.z - this.center.z;
    return dx * dx + dz * dz <= PHANTOM_RADIUS * PHANTOM_RADIUS;
  }

  resumeSound() {
    if (this.phase !== 'detonation') this.sound.playPhantomCue?.(this.phase);
  }

  stop() {
    this.effect.stop();
    this.sound.stopPhantomCue?.();
    this.hitTargets.clear();
  }
}
