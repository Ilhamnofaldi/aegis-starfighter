import * as THREE from 'three';
import { buildEnemyMesh, buildBossMesh } from './ShipBuilder.js';

const ENEMY_STATS = {
  scout:    { hp: 32,  speed: 11.5, fireRate: 2.1, score: 100, xp: 14, radius: 1.2, color: 0xff5a5a },
  weaver:   { hp: 46,  speed: 10.5, fireRate: 1.8, score: 140, xp: 18, radius: 1.25, color: 0xff47d1 },
  striker:  { hp: 72,  speed: 9.2,  fireRate: 1.5, score: 200, xp: 24, radius: 1.4, color: 0xff9436 },
  kamikaze: { hp: 36,  speed: 19.5, fireRate: 99,  score: 160, xp: 18, radius: 1.15, color: 0xff2442 },
  bomber:   { hp: 145, speed: 6.5,  fireRate: 1.9, score: 320, xp: 34, radius: 1.85, color: 0xffc838 },
  gunship:  { hp: 130, speed: 7.4,  fireRate: 1.35, score: 300, xp: 32, radius: 1.75, color: 0xff6b3d },
  shielder: { hp: 160, speed: 6.8,  fireRate: 1.75, score: 340, xp: 36, radius: 1.7, color: 0x00e5ff },
  sniper:   { hp: 95,  speed: 7.8,  fireRate: 2.2, score: 280, xp: 30, radius: 1.45, color: 0x3dff95 },
  elite:    { hp: 185, speed: 9.5,  fireRate: 1.2, score: 420, xp: 45, radius: 1.7, color: 0xff2975 }
};

let nextEnemyId = 1;

export class EnemyManager {
  constructor(scene, sound, vfx) {
    this.scene = scene;
    this.sound = sound;
    this.vfx = vfx;

    this.enemies = [];
    this.enemyBullets = [];
    this.boss = null;

    this.bulletGeo = new THREE.SphereGeometry(0.32, 8, 8);
    this.sniperGeo = new THREE.CylinderGeometry(0.14, 0.14, 2.0, 8);
    this.sniperGeo.rotateX(Math.PI / 2);
  }

  clearAll() {
    for (const e of this.enemies) {
      this.scene.remove(e.mesh);
    }
    this.enemies = [];
    this.boss = null;

    for (const b of this.enemyBullets) {
      this.scene.remove(b.mesh);
      b.mesh.material.dispose();
    }
    this.enemyBullets = [];
  }

  clearEnemyBullets() {
    for (const b of this.enemyBullets) {
      this.vfx.spawnHitSparks(b.mesh.position, 0x45f8ff);
      this.scene.remove(b.mesh);
      b.mesh.material.dispose();
    }
    this.enemyBullets = [];
  }

  spawnWave(wave, sectorDifficulty) {
    const hpScale = 1 + (sectorDifficulty - 1) * 0.2;
    const count = wave.count;
    const formation = wave.formation;

    for (let i = 0; i < count; i++) {
      let type = wave.enemy;
      if (formation === 'escort' && i > 1 && wave.escort) {
        type = wave.escort;
      }

      let x = 0;
      let z = -42 - i * 3.2;

      if (formation === 'line') {
        const span = Math.min(26, count * 4.2);
        x = count === 1 ? 0 : -span / 2 + (i / (count - 1)) * span;
        z = -42 - (i % 2) * 2.5;
      } else if (formation === 'v_formation') {
        const center = (count - 1) / 2;
        const offset = i - center;
        x = offset * 3.8;
        z = -40 - Math.abs(offset) * 3.2;
      } else if (formation === 'pincer') {
        const side = i % 2 === 0 ? -1 : 1;
        x = side * (11 + (i % 3) * 2.5);
        z = -40 - Math.floor(i / 2) * 4.5;
      } else if (formation === 'sine_stream') {
        x = (Math.random() - 0.5) * 18;
        z = -40 - i * 4.2;
      } else if (formation === 'swarm') {
        x = (Math.random() - 0.5) * 26;
        z = -42 - i * 2.4;
      } else if (formation === 'sniper_wall') {
        const span = Math.min(26, count * 4.8);
        x = count === 1 ? 0 : -span / 2 + (i / (count - 1)) * span;
        z = -44;
      } else if (formation === 'escort') {
        const span = Math.min(24, count * 4.4);
        x = count === 1 ? 0 : -span / 2 + (i / (count - 1)) * span;
        z = i <= 1 ? -41 : -46;
      }

      this._createEnemy(type, x, z, hpScale, sectorDifficulty, i);
    }
  }

  _createEnemy(type, x, z, hpScale, difficulty, index = 0) {
    const base = ENEMY_STATS[type] || ENEMY_STATS.scout;
    const mesh = buildEnemyMesh(type);
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);

    const maxHp = Math.round(base.hp * hpScale);
    const enemy = {
      id: nextEnemyId++,
      type,
      isBoss: false,
      mesh,
      hp: maxHp,
      maxHp,
      radius: base.radius,
      speed: base.speed * (1 + (difficulty - 1) * 0.03),
      fireTimer: 0.9 + Math.random() * base.fireRate,
      fireRate: Math.max(0.55, base.fireRate * (1 - (difficulty - 1) * 0.035)),
      score: Math.round(base.score * (1 + (difficulty - 1) * 0.12)),
      xp: base.xp,
      color: base.color,
      age: index * 0.45,
      homeX: x,
      stopZ: type === 'sniper' ? -24 - Math.random() * 5 : type === 'bomber' || type === 'gunship' ? -18 - Math.random() * 6 : 99,
      hitFlash: 0,
      dead: false
    };
    this.enemies.push(enemy);
    return enemy;
  }

  spawnBoss(bossDef, sectorDifficulty) {
    const mesh = buildBossMesh(bossDef);
    mesh.position.set(0, 0, -52);
    this.scene.add(mesh);

    const boss = {
      id: nextEnemyId++,
      type: 'boss',
      isBoss: true,
      bossDef,
      mesh,
      hp: bossDef.hp,
      maxHp: bossDef.hp,
      radius: 4.3,
      speed: 7.5,
      fireTimer: 1.8,
      patternIndex: 0,
      spiralAngle: 0,
      score: 2500 + sectorDifficulty * 600,
      xp: 120,
      color: bossDef.glowColor || 0xff2955,
      age: 0,
      targetZ: -21,
      hitFlash: 0,
      dead: false
    };
    this.boss = boss;
    this.enemies.push(boss);
    return boss;
  }

  _spawnEnemyBullet(pos, vx, vz, color = 0xff4b5c, damage = 14, isSniper = false) {
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(isSniper ? this.sniperGeo : this.bulletGeo, mat);
    mesh.position.copy(pos);
    if (isSniper) {
      mesh.rotation.y = Math.atan2(vx, vz);
    }
    this.scene.add(mesh);

    this.enemyBullets.push({
      mesh,
      vx,
      vz,
      damage,
      radius: isSniper ? 0.42 : 0.38,
      life: 5.5
    });
  }

  damageEnemy(enemy, amount) {
    if (enemy.dead) return false;
    enemy.hp -= amount;
    enemy.hitFlash = 0.09;

    // Brief white flash tint on children
    enemy.mesh.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive) {
        if (!child.userData.origEmissive) {
          child.userData.origEmissive = child.material.emissive.clone();
        }
        child.material.emissive.setHex(0xffffff);
      }
    });

    if (enemy.hp <= 0) {
      enemy.dead = true;
      this.vfx.spawnExplosion(enemy.mesh.position, enemy.color, enemy.isBoss ? 3.2 : 1.05);
      this.sound.playExplosion(enemy.isBoss);
      this.vfx.addShake(enemy.isBoss ? 1.5 : 0.22);

      this.scene.remove(enemy.mesh);
      if (enemy.isBoss && this.boss === enemy) {
        this.boss = null;
      }
      const idx = this.enemies.indexOf(enemy);
      if (idx !== -1) this.enemies.splice(idx, 1);
      return true;
    }
    return false;
  }

  update(dt, playerPos, sectorDifficulty) {
    const bulletSpeedScale = 1 + (sectorDifficulty - 1) * 0.055;
    const damageScale = 1 + (sectorDifficulty - 1) * 0.08;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.age += dt;

      // Restore hit flash
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0) {
          e.mesh.traverse((child) => {
            if (child.isMesh && child.material && child.userData.origEmissive) {
              child.material.emissive.copy(child.userData.origEmissive);
            }
          });
        }
      }

      if (e.isBoss) {
        this._updateBoss(e, dt, playerPos, bulletSpeedScale, damageScale, sectorDifficulty);
        continue;
      }

      // Movement patterns by archetype
      if (e.type === 'weaver') {
        e.mesh.position.z += e.speed * dt;
        e.mesh.position.x = THREE.MathUtils.clamp(
          e.homeX + Math.sin(e.age * 3.1) * 6.5,
          -19,
          19
        );
        e.mesh.rotation.z = -Math.cos(e.age * 3.1) * 0.45;
      } else if (e.type === 'kamikaze') {
        const dx = playerPos.x - e.mesh.position.x;
        const dz = playerPos.z - e.mesh.position.z;
        const len = Math.hypot(dx, dz) || 1;
        e.mesh.position.x += (dx / len) * e.speed * 0.62 * dt;
        e.mesh.position.z += Math.max(e.speed * 0.72, (dz / len) * e.speed) * dt;
        e.mesh.rotation.y = Math.atan2(dx, Math.max(1, dz));
        e.mesh.rotation.z += dt * 4.2;
      } else if (e.type === 'sniper' || e.type === 'bomber' || e.type === 'gunship') {
        if (e.mesh.position.z < e.stopZ) {
          e.mesh.position.z += e.speed * 1.45 * dt;
        } else {
          e.mesh.position.x = THREE.MathUtils.clamp(
            e.homeX + Math.sin(e.age * 1.35) * 4.5,
            -18,
            18
          );
          // Drift out slowly after lingering long
          if (e.age > 16) e.mesh.position.z += e.speed * 0.6 * dt;
        }
      } else if (e.type === 'shielder') {
        e.mesh.position.z += e.speed * dt;
        e.mesh.position.x = THREE.MathUtils.clamp(
          e.homeX + Math.sin(e.age * 1.6) * 3.5,
          -18,
          18
        );
        if (e.mesh.userData.shieldBubble) {
          e.mesh.userData.shieldBubble.rotation.y += dt * 1.8;
        }
      } else {
        // scout, striker, elite
        e.mesh.position.z += e.speed * dt;
        e.mesh.position.x = THREE.MathUtils.clamp(
          e.homeX + Math.sin(e.age * 2.0) * (e.type === 'elite' ? 5.2 : 2.4),
          -19,
          19
        );
      }

      // Enemy Firing Logic
      if (e.mesh.position.z > -36 && e.mesh.position.z < playerPos.z - 2) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = e.fireRate;
          const pos = e.mesh.position.clone();
          pos.z += 1.2;

          const dx = playerPos.x - pos.x;
          const dz = playerPos.z - pos.z;
          const len = Math.hypot(dx, dz) || 1;

          if (e.type === 'sniper') {
            const spd = 34 * bulletSpeedScale;
            this._spawnEnemyBullet(pos, (dx / len) * spd, (dz / len) * spd, 0x3dff95, 18 * damageScale, true);
          } else if (e.type === 'bomber') {
            const spd = 17 * bulletSpeedScale;
            [-0.4, -0.2, 0, 0.2, 0.4].forEach((ang) => {
              this._spawnEnemyBullet(pos, Math.sin(ang) * spd, Math.cos(ang) * spd, 0xffc838, 14 * damageScale);
            });
          } else if (e.type === 'gunship' || e.type === 'elite') {
            const spd = 22 * bulletSpeedScale;
            const baseAng = Math.atan2(dx, dz);
            [-0.22, 0, 0.22].forEach((off) => {
              this._spawnEnemyBullet(pos, Math.sin(baseAng + off) * spd, Math.cos(baseAng + off) * spd, e.color, 15 * damageScale);
            });
          } else if (e.type === 'striker' || e.type === 'shielder') {
            const spd = 21 * bulletSpeedScale;
            this._spawnEnemyBullet(
              new THREE.Vector3(pos.x - 0.65, 0, pos.z),
              (dx / len) * spd * 0.4,
              spd,
              e.color,
              13 * damageScale
            );
            this._spawnEnemyBullet(
              new THREE.Vector3(pos.x + 0.65, 0, pos.z),
              (dx / len) * spd * 0.4,
              spd,
              e.color,
              13 * damageScale
            );
          } else if (e.type !== 'kamikaze') {
            const spd = 19 * bulletSpeedScale;
            this._spawnEnemyBullet(pos, (dx / len) * spd * 0.55, Math.max(12, (dz / len) * spd), e.color, 11 * damageScale);
          }
        }
      }

      // Despawn enemies that fly past the bottom
      if (e.mesh.position.z > 25) {
        this.scene.remove(e.mesh);
        this.enemies.splice(i, 1);
      }
    }

    // Update Enemy Bullets
    for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
      const b = this.enemyBullets[i];
      b.life -= dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
      if (b.life <= 0 || b.mesh.position.z > 26 || b.mesh.position.z < -60 || Math.abs(b.mesh.position.x) > 36) {
        this.scene.remove(b.mesh);
        b.mesh.material.dispose();
        this.enemyBullets.splice(i, 1);
      }
    }
  }

  _updateBoss(boss, dt, playerPos, bulletSpeedScale, damageScale, difficulty) {
    // Rotate reactor core
    if (boss.mesh.userData.reactor) {
      boss.mesh.userData.reactor.rotation.y += dt * 2.5;
      boss.mesh.userData.reactor.rotation.x += dt * 1.4;
    }
    if (boss.mesh.userData.reactorRing) {
      boss.mesh.userData.reactorRing.rotation.z += dt * 3.0;
    }

    // Dramatic entry descent into battle arena
    if (boss.mesh.position.z < boss.targetZ) {
      boss.mesh.position.z += 12 * dt;
      return;
    }

    const enraged = boss.hp < boss.maxHp * 0.45;
    const strafeSpeed = enraged ? 1.25 : 0.85;
    boss.mesh.position.x = Math.sin(boss.age * strafeSpeed) * 11.5;
    boss.mesh.position.z = boss.targetZ + Math.cos(boss.age * 0.9) * 2.2;
    boss.mesh.rotation.z = -Math.cos(boss.age * strafeSpeed) * 0.16;

    boss.fireTimer -= dt * (boss.bossDef.attackSpeed || 1.0) * (enraged ? 1.32 : 1.0);
    if (boss.fireTimer > 0) return;

    const patterns = boss.bossDef.patterns || ['spread5', 'aimed_burst'];
    const pat = patterns[boss.patternIndex % patterns.length];
    boss.patternIndex++;

    const origin = boss.mesh.position.clone();
    origin.z += 2.6;
    const dx = playerPos.x - origin.x;
    const dz = playerPos.z - origin.z;
    const baseAng = Math.atan2(dx, dz);
    const col = boss.color;
    const spd = 21 * bulletSpeedScale;
    const dmg = 16 * damageScale;

    if (pat === 'spread3' || pat === 'spread5' || pat === 'spread7') {
      const count = pat === 'spread7' ? 7 : pat === 'spread5' ? 5 : 3;
      const spread = pat === 'spread7' ? 0.95 : pat === 'spread5' ? 0.72 : 0.46;
      for (let i = 0; i < count; i++) {
        const norm = (i / (count - 1)) * 2 - 1;
        const ang = baseAng + norm * spread;
        this._spawnEnemyBullet(origin, Math.sin(ang) * spd, Math.cos(ang) * spd, col, dmg);
      }
      boss.fireTimer = 1.25;
    } else if (pat === 'aimed_burst') {
      [-2.8, 0, 2.8].forEach((offX) => {
        const p = new THREE.Vector3(origin.x + offX, 0, origin.z);
        const adx = playerPos.x - p.x;
        const adz = playerPos.z - p.z;
        const l = Math.hypot(adx, adz) || 1;
        this._spawnEnemyBullet(p, (adx / l) * spd * 1.25, (adz / l) * spd * 1.25, 0xfff066, dmg, true);
      });
      boss.fireTimer = 1.05;
    } else if (pat === 'radial_ring') {
      const count = enraged ? 16 : 12;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + boss.age;
        this._spawnEnemyBullet(origin, Math.sin(ang) * spd * 0.88, Math.cos(ang) * spd * 0.88, col, dmg);
      }
      boss.fireTimer = 1.45;
    } else if (pat === 'spiral') {
      boss.spiralAngle += 0.42;
      for (let k = 0; k < 5; k++) {
        const ang = boss.spiralAngle + (k * Math.PI * 2) / 5;
        this._spawnEnemyBullet(origin, Math.sin(ang) * spd * 0.95, Math.cos(ang) * spd * 0.95, 0xff5ef7, dmg);
      }
      boss.fireTimer = 0.55;
    } else if (pat === 'twin_beam') {
      [-3.5, 3.5].forEach((ox) => {
        for (let k = 0; k < 3; k++) {
          this._spawnEnemyBullet(
            new THREE.Vector3(origin.x + ox, 0, origin.z + k * 1.1),
            0,
            spd * 1.45,
            0x38f6ff,
            dmg * 1.15,
            true
          );
        }
      });
      boss.fireTimer = 1.15;
    } else if (pat === 'summon_drones') {
      if (this.enemies.length < 7) {
        this._createEnemy('scout', origin.x - 5.5, origin.z, 1 + difficulty * 0.12, difficulty, 0);
        this._createEnemy('scout', origin.x + 5.5, origin.z, 1 + difficulty * 0.12, difficulty, 1);
      }
      boss.fireTimer = 1.5;
    } else {
      boss.fireTimer = 1.1;
    }
  }

  removeBulletAt(index) {
    const b = this.enemyBullets[index];
    if (!b) return;
    this.scene.remove(b.mesh);
    b.mesh.material.dispose();
    this.enemyBullets.splice(index, 1);
  }
}
