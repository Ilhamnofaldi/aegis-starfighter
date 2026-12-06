import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { PHANTOM_DURATION, PHANTOM_TIMING } from './PhantomOverdrive.js';

const { lerp, smoothstep } = MathUtils;

export class CinematicCamera {
  constructor() {
    this.pose = new PerspectiveCamera();
    this.focus = new Vector3();
    this.skipStart = null;
  }

  reset() { this.skipStart = null; }

  skip(age) {
    if (this.skipStart !== null || age >= PHANTOM_DURATION) return false;
    this.skipStart = age;
    return true;
  }

  weight(age) {
    const skipFade = this.skipStart === null ? 1 : 1 - smoothstep(age, this.skipStart, this.skipStart + 0.26);
    return smoothstep(age, 0, 0.62) * (1 - smoothstep(age, PHANTOM_TIMING.afterglow, PHANTOM_DURATION)) * skipFade;
  }

  apply(camera, combat, phantom, player, portrait, reducedMotion, shake = { x: 0, y: 0 }) {
    camera.position.copy(combat.position);
    camera.quaternion.copy(combat.quaternion);
    let fov = combat.fov;
    if (phantom && !reducedMotion) {
      const { age, center } = phantom;
      const mix = this.weight(age);
      if (mix > 0) {
        const orbit = smoothstep(age, 0.75, 2.5);
        const phantoms = smoothstep(age, 2.25, 3.3);
        const aerial = smoothstep(age, 3.45, 4.72);
        const baseAspect = Math.min(1, combat.aspect);
        const wideRadius = Math.max(23, 19 / (baseAspect * Math.tan(MathUtils.degToRad(combat.fov * 0.54))));
        const angle = lerp(lerp(2.23, 1.53, orbit) - 0.43 * phantoms, 0.24, aerial);
        const radius = lerp((portrait ? 5.3 : 4.1) + orbit * 3.2 + phantoms * (portrait ? 9.2 : 7.8), wideRadius * 0.46, aerial);
        const height = lerp(1.65 + orbit * 2.2 + phantoms * 2.6, wideRadius, aerial);
        this.focus.copy(player).lerp(center, aerial).y += lerp(1.0, 0.25, phantoms);
        // Preserve the ordinary rig's small shake during the wide blast shot.
        this.pose.position.set(
          this.focus.x + Math.sin(angle) * radius + shake.x * 0.55,
          this.focus.y + height + shake.y * 0.55,
          this.focus.z + Math.cos(angle) * radius
        );
        const lead = phantom.effect.leadPosition;
        if (lead) this.focus.addScaledVector(lead, phantoms * (1 - aerial) * 0.30);
        this.pose.lookAt(this.focus);
        camera.position.lerp(this.pose.position, mix);
        camera.quaternion.slerp(this.pose.quaternion, mix);
        fov = lerp(combat.fov, combat.fov + lerp(-13, 5, Math.max(phantoms * 0.6, aerial)), mix);
      }
    }
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
}
