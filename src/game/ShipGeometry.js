import * as THREE from 'three';

const TAU = 2 * Math.PI;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const curve = (points) => new THREE.CatmullRomCurve3(points);

// Superellipse cross-section keeps the cobalt prongs chined and faceted instead of tube-like.
function sectionPoint(x, y, w, top, bottom, angle, chine = 1.0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const h = s >= 0 ? top : bottom;
  const cx = Math.sign(c) * Math.pow(Math.abs(c), chine);
  const sy = Math.sign(s) * Math.pow(Math.abs(s), chine);
  return vec(x + w * cx, y + h * sy, 0);
}

// Spline-lofted fuselage / nacelle / canopy shell. stations = [z, x, w, y, top, bottom, chine?]
export function loft(stations, sides = 24, canopy = false) {
  const positions = [], indices = [];
  const steps = (stations.length - 1) * 3;
  const count = canopy ? sides + 1 : sides;

  for (let j = 0; j < count; j++) {
    const a = (canopy ? Math.PI : TAU) * j / sides;
    const rail = curve(stations.map(([z, x, w, y, top, bottom, chine = 1.0]) => {
      const pt = sectionPoint(x, y, w, top, bottom, a, chine);
      pt.z = z;
      return pt;
    }));
    for (const p of rail.getPoints(steps)) positions.push(p.x, p.y, p.z);
  }

  for (let j = 0; j < sides; j++) {
    const next = (j + 1) % count;
    for (let i = 0; i < steps; i++) {
      const a = j * (steps + 1) + i, b = next * (steps + 1) + i;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  if (!canopy) {
    for (const i of [0, steps]) {
      const [z, x, , y] = stations[i === 0 ? 0 : stations.length - 1];
      const center = positions.length / 3;
      positions.push(x, y, z);
      for (let j = 0; j < sides; j++) {
        const a = j * (steps + 1) + i, b = ((j + 1) % sides) * (steps + 1) + i;
        indices.push(center, i === 0 ? b : a, i === 0 ? a : b);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Cambered delta wing. stations = [xAbs, zLead, zTrail, yCenter, thickTop, thickBot, camber?]
export function airfoilWing(side, stations, chordSteps = 12) {
  const profileCount = chordSteps * 2;
  const positions = [], indices = [];

  for (let i = 0; i < stations.length; i++) {
    const [xAbs, zLead, zTrail, yCenter, thickTop, thickBot, camber = 0.028] = stations[i];
    const x = side * xAbs;
    const chord = zTrail - zLead;
    for (let j = 0; j < profileCount; j++) {
      const upper = j < chordSteps;
      const u = upper ? j / chordSteps : 1 - (j - chordSteps) / chordSteps;
      const halfT = 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u * u * u - 0.1036 * u * u * u * u);
      const tNorm = Math.max(0, halfT);
      const z = zLead + chord * u;
      const y = yCenter + camber * Math.sin(Math.PI * u) + (upper ? thickTop * tNorm : -thickBot * tNorm);
      positions.push(x, y, z);
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    for (let j = 0; j < profileCount; j++) {
      const nextJ = (j + 1) % profileCount;
      const a = i * profileCount + j, aNext = i * profileCount + nextJ;
      const b = (i + 1) * profileCount + j, bNext = (i + 1) * profileCount + nextJ;
      if (side > 0) indices.push(a, aNext, b, aNext, bNext, b);
      else indices.push(a, b, aNext, aNext, b, bNext);
    }
  }

  for (const endIdx of [0, stations.length - 1]) {
    const [xAbs, zLead, zTrail, yCenter] = stations[endIdx];
    const center = positions.length / 3;
    positions.push(side * xAbs, yCenter, (zLead + zTrail) * 0.5);
    const isRoot = endIdx === 0;
    for (let j = 0; j < profileCount; j++) {
      const nextJ = (j + 1) % profileCount;
      const a = endIdx * profileCount + j, b = endIdx * profileCount + nextJ;
      const flip = (side > 0) !== isRoot;
      if (flip) indices.push(center, a, b);
      else indices.push(center, b, a);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
