import * as THREE from 'three';
import { getWeaponTierForXp, WEAPON_TIERS } from '../data/upgrades.js';
import { buildWingDroneMesh } from './ShipBuilder.js';

export class WeaponSystem {
  constructor(scene, sound, vfx) {
    this.scene = scene;
    this.sound = sound;
    this.vfx = vfx;

    this.bullets = [];
    this.drones = [];
    this.ultBeams = [];

    this.fireTimer = 0;
    this.missileTimer = 0;
    this.railTimer = 0;
    this.droneFireTimer = 0;
    this.overdriveTimer = 0;

    this.weaponXp = 0;
    this.currentTier = WEAPON_TIERS[0];

    this.ultActive = false;
    this.ultTimer = 0;
    this.ultTickTimer = 0;
    this.ultType = 'nova_barrage';

    // Shared geometries
    this.boltGeo = new THREE.CapsuleGeometry(0.11, 0.85, 4, 8);
    this.boltGeo.rotateX(Math.PI / 2);

    this.lanceGeo = new THREE.CylinderGeometry(0.08, 0.14, 1.4, 8);
    this.lanceGeo.rotateX(Math.PI / 2);

    this.missileGeo = new THREE.ConeGeometry(0.16, 0.9, 6);
    this.missileGeo.rotateX(-Math.PI / 2);

    this.railGeo = new THREE.CylinderGeometry(0.16, 0.16, 4.2, 8);
    this.railGeo.rotateX(Math.PI / 2);
  }

  reset(shipDef, startingXp = 0) {
    this.clearProjectiles();
    this.clearDrones();
    this.clearUltBeams();

    this.shipDef = shipDef;
    this.weaponXp = startingXp;
    this.currentTier = getWeaponTierForXp(this.weaponXp);
    this.fireTimer = 0;
    this.missileTimer = 0.5;
    this.railTimer = 0.5;
    this.droneFireTimer = 0.3;
    this.overdriveTimer = 0;
    this.ultActive = false;
    this.ultTimer = 0;
    this.ultType = shipDef.ultimate.type;
  }

  addXp(amount) {
    const prevLevel = this.currentTier.level;
    this.weaponXp += amount;
    this.currentTier = getWeaponTierForXp(this.weaponXp);
    return this.currentTier.level > prevLevel ? this.currentTier : null;
  }

  getNextTierProgress() {
    const idx = WEAPON_TIERS.findIndex((t) => t.level === this.currentTier.level);
    if (idx >= WEAPON_TIERS.length - 1) return 1;
    const currReq = WEAPON_TIERS[idx].xpRequired;
    const nextReq = WEAPON_TIERS[idx + 1].xpRequired;
    return Math.min(1, Math.max(0, (this.weaponXp - currReq) / (nextReq - currReq)));
  }

  activateOverdrive(duration = 7.0) {
    this.overdriveTimer = Math.max(this.overdriveTimer, duration);
  }

  activateUltimate(playerPos, enemies) {
    if (this.ultActive) return;
    this.ultActive = true;
    this.ultTimer = this.shipDef.ultimate.duration;
    this.ultTickTimer = 0;
    this.sound.playUltimate();
    this.vfx.addShake(1.2);
    this.vfx.spawnShockwave(playerPos, this.shipDef.colors.ultColor, 14);

    // Build visual hyper-beams attached to player position
    this.clearUltBeams();
    if (this.ultType === 'nova_barrage') {
      // Twin massive cyan-gold rail beams + 18 homing warheads
      [-0.85, 0.85].forEach((offsetX) => {
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0x38e8ff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending
        });
        const coreMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.95
        });
        const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 65, 12, 1, true), beamMat);
        outer.rotation.x = Math.PI / 2;
        const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 65, 10, 1, true), coreMat);
        inner.rotation.x = Math.PI / 2;
        const grp = new THREE.Group();
        grp.add(outer);
        grp.add(inner);
        grp.userData.offsetX = offsetX;
        this.scene.add(grp);
        this.ultBeams.push(grp);
      });

      // Immediate wave of 12 homing warheads!
      for (let i = 0; i < 12; i++) {
        const spread = ((i / 11) - 0.5) * 3.6;
        this._spawnMissile(
          new THREE.Vector3(playerPos.x + spread, 0, playerPos.z - 0.5),
          spread * 5.5,
          55,
          enemies
        );
      }
    } else {
      // VIPER-X: ION TEMPEST OVERDRIVE — Sweeping twin ion blades + phase shield dome
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(2.8, 20, 14),
        new THREE.MeshBasicMaterial({
          color: 0x00f6ff,
          transparent: true,
          opacity: 0.25,
          wireframe: true,
          blending: THREE.AdditiveBlending
        })
      );
      dome.userData.isDome = true;
      this.scene.add(dome);
      this.ultBeams.push(dome);

      [-1.5, 0, 1.5].forEach((offsetX, idx) => {
        const beamMat = new THREE.MeshBasicMaterial({
          color: idx === 1 ? 0xffffff : 0x00f2ff,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.55, 65, 10, 1, true), beamMat);
        mesh.rotation.x = Math.PI / 2;
        mesh.userData.offsetX = offsetX;
        mesh.userData.sweepIndex = idx;
        this.scene.add(mesh);
        this.ultBeams.push(mesh);
      });
    }
  }

  _syncDrones(playerPos, elapsed) {
    const needed = this.currentTier.droneCount || 0;
    while (this.drones.length < needed) {
      const mesh = buildWingDroneMesh(this.shipDef.colors.accentGlow);
      this.scene.add(mesh);
      this.drones.push(mesh);
    }
    while (this.drones.length > needed) {
      const m = this.drones.pop();
      this.scene.remove(m);
    }

    for (let i = 0; i < this.drones.length; i++) {
      const side = i === 0 ? -1 : 1;
      const targetX = playerPos.x + side * 3.0 + Math.sin(elapsed * 4 + i * Math.PI) * 0.25;
      const targetZ = playerPos.z + 0.4 + Math.cos(elapsed * 4 + i * Math.PI) * 0.35;
      this.drones[i].position.lerp(new THREE.Vector3(targetX, 0.3, targetZ), 0.18);
      this.drones[i].rotation.y += 0.08;
    }
  }

  _spawnBullet(pos, vx, vz, damage, color, style = 'bolt', piercing = false) {
    const geo = style === 'rail' ? this.railGeo : style === 'lance' ? this.lanceGeo : this.boltGeo;
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.rotation.y = Math.atan2(-vx, -vz);
    this.scene.add(mesh);

    this.bullets.push({
      mesh,
      vx,
      vz,
      damage,
      radius: style === 'rail' ? 0.75 : 0.48,
      piercing,
      hitIds: new Set(),
      isMissile: false,
      life: 2.2
    });
  }

  _spawnMissile(pos, vx, damage, enemies) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffaa2b });
    const mesh = new THREE.Mesh(this.missileGeo, mat);
    mesh.position.copy(pos);
    this.scene.add(mesh);

    let target = null;
    if (enemies && enemies.length > 0) {
      target = enemies[Math.floor(Math.random() * enemies.length)];
    }

    this.bullets.push({
      mesh,
      vx,
      vz: -22,
      damage,
      radius: 0.72,
      piercing: false,
      hitIds: new Set(),
      isMissile: true,
      target,
      speed: 44,
      life: 3.4
    });
  }

  update(dt, elapsed, playerPos, isFiring, enemies, permanentDamageMult = 1.0) {
    if (!this.shipDef) return [];
    const tier = this.currentTier;
    const overdriveMult = this.overdriveTimer > 0 ? 1.55 : 1.0;
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);

    this._syncDrones(playerPos, elapsed);

    const baseDmg = 18 * this.shipDef.stats.damage * tier.damageMult * permanentDamageMult;
    const fireRateMult = this.shipDef.stats.fireRate * overdriveMult;

    this.fireTimer -= dt;
    this.missileTimer -= dt;
    this.railTimer -= dt;
    this.droneFireTimer -= dt;

    // Regular firing (and boosted firing during ultimate!)
    if (isFiring || this.ultActive) {
      if (this.fireTimer <= 0) {
        this.fireTimer = tier.fireInterval / fireRateMult;
        const streams = tier.streams;
        const speed = this.shipDef.id === 'viper' ? 66 : 58;
        const style = this.shipDef.weaponStyle.projectileShape;
        const mainColor = this.overdriveTimer > 0 ? 0xff62e8 : this.shipDef.colors.bulletColor;

        if (streams === 2) {
          const offset = this.shipDef.id === 'viper' ? 1.25 : 0.75;
          this._spawnBullet(new THREE.Vector3(playerPos.x - offset, 0, playerPos.z - 1.5), -tier.spreadAngle * 14, -speed, baseDmg, mainColor, style);
          this._spawnBullet(new THREE.Vector3(playerPos.x + offset, 0, playerPos.z - 1.5), tier.spreadAngle * 14, -speed, baseDmg, mainColor, style);
        } else {
          for (let i = 0; i < streams; i++) {
            const norm = streams === 1 ? 0 : (i / (streams - 1)) * 2 - 1;
            const angle = norm * tier.spreadAngle * 1.45;
            const offsetX = norm * 1.35;
            const vx = Math.sin(angle) * speed;
            const vz = -Math.cos(angle) * speed;
            this._spawnBullet(
              new THREE.Vector3(playerPos.x + offsetX, 0, playerPos.z - 1.55),
              vx,
              vz,
              baseDmg * (streams >= 5 ? 0.88 : 0.96),
              mainColor,
              style
            );
          }
        }

        if (tier.hasSideCannons) {
          this._spawnBullet(
            new THREE.Vector3(playerPos.x - 1.85, 0, playerPos.z - 0.6),
            -4.5,
            -speed * 0.95,
            baseDmg * 0.68,
            this.shipDef.colors.heavyColor,
            'bolt'
          );
          this._spawnBullet(
            new THREE.Vector3(playerPos.x + 1.85, 0, playerPos.z - 0.6),
            4.5,
            -speed * 0.95,
            baseDmg * 0.68,
            this.shipDef.colors.heavyColor,
            'bolt'
          );
        }

        this.sound.playLaser(this.shipDef.id === 'valkyrie', (tier.level - 1) * 30);
      }

      // Homing Micro-Missiles (unlocked at MK-V+)
      if (tier.missileInterval > 0 && this.missileTimer <= 0 && enemies.length > 0) {
        this.missileTimer = tier.missileInterval / overdriveMult;
        for (let i = 0; i < tier.missileCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          this._spawnMissile(
            new THREE.Vector3(playerPos.x + side * (1.2 + Math.floor(i / 2) * 0.55), 0, playerPos.z - 0.4),
            side * (9 + i * 2),
            baseDmg * 1.75,
            enemies
          );
        }
        this.sound.playMissile();
      }

      // Piercing Hyper-Rail Lance (unlocked at MK-VI+)
      if (tier.railInterval > 0 && this.railTimer <= 0) {
        this.railTimer = tier.railInterval / overdriveMult;
        if (tier.level >= 8) {
          [-0.65, 0.65].forEach((ox) => {
            this._spawnBullet(
              new THREE.Vector3(playerPos.x + ox, 0, playerPos.z - 2.4),
              0,
              -92,
              baseDmg * 2.5,
              0xfff275,
              'rail',
              true
            );
          });
        } else {
          this._spawnBullet(
            new THREE.Vector3(playerPos.x, 0, playerPos.z - 2.4),
            0,
            -90,
            baseDmg * 2.6,
            0xfff275,
            'rail',
            true
          );
        }
        this.sound.playRailgun();
      }

      // Wing Drone fire (unlocked at MK-VII+)
      if (this.drones.length > 0 && this.droneFireTimer <= 0) {
        this.droneFireTimer = 0.28 / overdriveMult;
        for (const d of this.drones) {
          this._spawnBullet(
            new THREE.Vector3(d.position.x, 0, d.position.z - 0.8),
            0,
            -64,
            baseDmg * 0.72,
            0x48ffba,
            'lance'
          );
        }
      }
    }

    // Update Active Ultimate Beams & Damage Ticks
    const ultDamageEvents = [];
    if (this.ultActive) {
      this.ultTimer -= dt;
      this.ultTickTimer -= dt;

      for (const b of this.ultBeams) {
        if (b.userData.isDome) {
          b.position.copy(playerPos);
          b.rotation.y += dt * 3.5;
          b.rotation.z += dt * 1.8;
        } else {
          const sweep =
            this.ultType === 'ion_tempest'
              ? Math.sin(elapsed * 7.5 + (b.userData.sweepIndex || 0) * 1.1) * 4.5
              : 0;
          b.position.set(playerPos.x + (b.userData.offsetX || 0) + sweep, 0, playerPos.z - 33.5);
          const pulse = 0.85 + Math.sin(elapsed * 32) * 0.22;
          b.scale.set(pulse, 1, pulse);
        }
      }

      if (this.ultTickTimer <= 0) {
        this.ultTickTimer = 0.1;
        this.vfx.addShake(0.18);

        // Periodic bonus missiles during Nova Barrage or plasma arcs during Ion Tempest
        if (this.ultType === 'nova_barrage' && Math.random() < 0.35 && enemies.length > 0) {
          const side = Math.random() < 0.5 ? -1 : 1;
          this._spawnMissile(
            new THREE.Vector3(playerPos.x + side * 1.8, 0, playerPos.z),
            side * 12,
            baseDmg * 2.0,
            enemies
          );
        }

        // Beam hit check against enemies
        for (const e of enemies) {
          if (e.dead) continue;
          const beamHalfWidth = this.ultType === 'ion_tempest' ? 8.2 : 4.2;
          if (e.mesh.position.z < playerPos.z && Math.abs(e.mesh.position.x - playerPos.x) < beamHalfWidth + e.radius) {
            ultDamageEvents.push({ enemy: e, damage: baseDmg * 1.65 });
          }
        }
      }

      if (this.ultTimer <= 0) {
        this.ultActive = false;
        this.clearUltBeams();
      }
    }

    // Update all projectiles
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      if (b.life <= 0 || b.mesh.position.z < -68 || b.mesh.position.z > 28 || Math.abs(b.mesh.position.x) > 42) {
        this.scene.remove(b.mesh);
        b.mesh.material.dispose();
        this.bullets.splice(i, 1);
        continue;
      }

      if (b.isMissile) {
        if (!b.target || b.target.dead) {
          // Re-acquire nearest living enemy
          let best = null;
          let bestDist = Infinity;
          for (const e of enemies) {
            if (e.dead) continue;
            const d = e.mesh.position.distanceToSquared(b.mesh.position);
            if (d < bestDist) {
              bestDist = d;
              best = e;
            }
          }
          b.target = best;
        }
        if (b.target && !b.target.dead) {
          const dx = b.target.mesh.position.x - b.mesh.position.x;
          const dz = b.target.mesh.position.z - b.mesh.position.z;
          const len = Math.hypot(dx, dz) || 1;
          const desiredVx = (dx / len) * b.speed;
          const desiredVz = (dz / len) * b.speed;
          b.vx += (desiredVx - b.vx) * Math.min(1, dt * 6.5);
          b.vz += (desiredVz - b.vz) * Math.min(1, dt * 6.5);
          b.mesh.rotation.y = Math.atan2(-b.vx, -b.vz);
        }
      }

      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
    }

    return ultDamageEvents;
  }

  removeBulletAt(index) {
    const b = this.bullets[index];
    if (!b) return;
    this.scene.remove(b.mesh);
    b.mesh.material.dispose();
    this.bullets.splice(index, 1);
  }

  clearProjectiles() {
    for (const b of this.bullets) {
      this.scene.remove(b.mesh);
      b.mesh.material.dispose();
    }
    this.bullets = [];
  }

  clearDrones() {
    for (const d of this.drones) {
      this.scene.remove(d);
    }
    this.drones = [];
  }

  clearUltBeams() {
    for (const b of this.ultBeams) {
      this.scene.remove(b);
    }
    this.ultBeams = [];
  }
}
