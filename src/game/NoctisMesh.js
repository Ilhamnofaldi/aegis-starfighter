import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { airfoilWing, loft } from './ShipGeometry.js';

const shell = [
  [-4.38, 0, .025, -.10, .03, .028], [-4.08, 0, .31, -.08, .11, .13, .8],
  [-3.48, 0, .61, -.07, .20, .19, .78], [-2.62, 0, .93, -.05, .34, .24, .76],
  [-1.62, 0, 1.12, 0, .45, .33, .75], [-.4, 0, 1.19, .02, .52, .41, .75],
  [.78, 0, 1.08, .04, .55, .38, .78], [1.82, 0, .83, .07, .45, .32, .81],
  [2.87, 0, .55, .08, .27, .22], [3.57, 0, .20, .04, .11, .14], [3.69, 0, .02, .03, .02, .04]
];

const glazing = [
  [-2.72, 0, .022, .25, .025, 0], [-2.28, 0, .37, .28, .27, 0],
  [-1.65, 0, .63, .32, .52, 0], [-.78, 0, .79, .39, .72, 0],
  [.18, 0, .81, .45, .80, 0], [.92, 0, .70, .48, .68, 0],
  [1.52, 0, .48, .47, .44, 0], [2.03, 0, .24, .42, .19, 0], [2.23, 0, .023, .37, .029, 0]
];

const fender = [
  [-3.78, 1.26, .03, -.19, .025, .03], [-3.38, 1.28, .26, -.11, .29, .23, .79],
  [-2.88, 1.26, .48, -.025, .47, .38, .76], [-2.13, 1.21, .63, .045, .56, .42, .82],
  [-1.29, 1.17, .70, .095, .48, .42, .92], [-.48, 1.20, .59, .10, .31, .32, .9],
  [.30, 1.43, .38, .10, .22, .25], [1.20, 1.77, .21, .15, .13, .13],
  [1.96, 1.94, .02, .21, .04, .035]
];

const wing = [
  [.68, -1.21, 2.94, -.18, 2.08, 1.64, .27], [1.25, -.83, 3.17, -.17, 1.92, 1.50, .25],
  [1.90, -.38, 3.05, -.13, 1.84, 1.35, .25], [2.45, -.19, 2.73, -.07, 1.59, 1.12, .19],
  [2.89, -.34, 2.83, .00, 1.42, 1.00, .14], [3.33, .22, 2.93, .02, 1.18, .83, .12],
  [3.82, .92, 3.12, -.04, .83, .58, .095], [4.34, 1.66, 3.37, -.14, .53, .36, .05],
  [4.82, 2.45, 3.68, -.25, .26, .21, .02], [5.01, 3.59, 3.72, -.29, .05, .04, 0]
];

function mirrorStations(stations, side) {
  return stations.map(([z, x, ...section]) => [z, x * side, ...section]);
}

function makeFinish({ glass = false } = {}) {
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: glass ? .32 : .61,
    roughness: glass ? .14 : .32,
    clearcoat: .9,
    clearcoatRoughness: glass ? .12 : .24
  });
  material.customProgramCacheKey = () => glass ? 'noctis-canopy' : 'noctis-carbon';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHull;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHull = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHull;');
    if (!glass) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        // Fade the diagonal weave when a cell approaches one pixel.
        vec2 weave = vec2(vHull.x + vHull.z, vHull.x - vHull.z + vHull.y) * 89.0;
        float detail = 1.0 - smoothstep(0.2, 1.7, length(fwidth(weave)));
        diffuseColor.rgb *= 1.0 + detail * 0.095 * sin(weave.x) * sin(weave.y);
      `);
    }
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 viewDir = normalize(vViewPosition);
      vec3 r = reflect(-viewDir, normal);
      float card = 1.0 - smoothstep(0.025, ${glass ? '.22' : '.30'}, abs(r.y + 0.38 * r.x - 0.48));
      float rim = pow(1.0 - max(0.0, dot(viewDir, normal)), 3.0);
      ${glass
        ? 'outgoingLight += card * vec3(0.10, 0.145, 0.205) + rim * vec3(0.025, 0.075, 0.12);'
        : 'outgoingLight += card * (diffuseColor.rgb * 0.54 + vec3(0.024, 0.029, 0.036)) + rim * vec3(0.025, 0.035, 0.045);'}
      #include <opaque_fragment>
    `);
  };
  return material;
}

function trim(points, radius) {
  const rail = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(rail, (points.length - 1) * 5, radius, 5, false);
}

function exhaustMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, power: { value: 0.7 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float time, power;
      void main() {
        float d = vUv.y;
        float taper = pow(1.0 - d, 0.67);
        float x = abs(vUv.x - 0.5) / max(0.03, taper);
        float halo = exp(-x * x * 15.0) * taper * 0.53;
        float core = exp(-x * x * 107.0) * pow(1.0 - d, 2.8);
        float shock = 0.83 + 0.17 * sin(76.0 * d - time * 18.0);
        vec3 jet = vec3(0.12, 0.74, 1.0) * halo + vec3(0.82, 0.98, 1.0) * core * shock;
        gl_FragColor = vec4(jet * (0.5 + power * 0.5), smoothstep(0.0, 0.13, taper));
      }`
  });
}

export function buildNoctisMesh() {
  const ship = new THREE.Group();
  ship.name = 'NOCTIS VEGA';
  ship.scale.setScalar(.86);

  const armor = makeFinish();
  const canopy = makeFinish({ glass: true });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .49, roughness: .43 });
  const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const jet = exhaustMaterial();
  const graphite = 0x39444b, dark = 0x151e26, silver = 0x828c91;
  const rubber = 0x080d13, ruby = 0x752737, ice = 0xc7faff, cyan = 0x24b7e1;
  const batches = new Map();

  function plate(material, hex, geometry) {
    geometry.deleteAttribute('uv');
    const color = new THREE.Color(hex);
    const colors = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geometry);
  }

  plate(armor, graphite, loft(shell, 28));
  plate(metal, rubber, loft([
    [-4.27, 0, .03, -.13, .025, .03], [-3.39, 0, .49, -.20, .06, .145],
    [-1.30, 0, .83, -.32, .08, .16], [.5, 0, .83, -.34, .1, .22],
    [2.23, 0, .55, -.22, .09, .18], [3.56, 0, .055, -.10, .03, .028]
  ], 18));
  plate(canopy, 0x080e16, loft(glazing, 26, true));

  const jetGroups = [];
  for (const side of [-1, 1]) {
    const line = (mat, hex, radius, points) => plate(mat, hex,
      trim(points.map(([x, y, z]) => [x * side, y, z]), radius));

    // Slim metallic windshield surround and the long crease down the pointed prow.
    line(metal, silver, .023, glazing.map(([z, , x, y]) => [x, y + .012, z]));
    line(armor, silver, .025, [
      [.02, -.067, -4.32], [.15, .045, -3.88], [.30, .12, -3.46],
      [.47, .22, -2.92], [.64, .34, -2.22], [.78, .40, -1.74]
    ]);
    line(metal, dark, .016, [
      [.90, .48, .19], [.96, .46, .81], [.84, .45, 1.37], [.69, .39, 1.94], [.47, .31, 2.66]
    ]);

    plate(armor, 0x45515a, loft(mirrorStations(fender, side), 24));
    // Dark intake pockets are carved out visually by an opposing metal lip and the hooked DRL.
    plate(metal, rubber, loft(mirrorStations([
      [-3.64, 1.30, .05, -.14, .06, .06], [-3.26, 1.42, .22, -.04, .17, .18, .64],
      [-2.79, 1.52, .27, .025, .24, .17, .68], [-2.38, 1.55, .035, .16, .09, .06]
    ], side), 20));
    const intakeLights = [
      [.99, -.10, -3.66], [1.28, -.15, -3.66], [1.58, -.12, -3.58],
      [1.73, -.015, -3.30], [1.78, .12, -2.93], [1.67, .27, -2.67],
      [1.45, .28, -2.72], [1.21, .22, -2.88]
    ];
    line(metal, cyan, .049, intakeLights);
    line(lamps, ice, .024, intakeLights.map(([x, y, z]) => [x, y + .027, z - .012]));
    for (let slat = 0; slat < 5; slat++) {
      const z = -3.42 + slat * .12;
      line(metal, graphite, .018, [[1.25, -.015 + slat * .028, z], [1.55 + slat * .02, -.073 + slat * .028, z + .10]]);
    }
    plate(metal, ruby, loft(mirrorStations([
      [-3.70, 1.39, .025, -.25, .022, .033], [-3.17, 1.58, .19, -.295, .13, .125, .7],
      [-2.45, 1.72, .22, -.25, .19, .15, .66], [-1.44, 1.83, .20, -.16, .14, .13],
      [-.65, 1.75, .026, -.05, .045, .045]
    ], side), 16));

    plate(armor, graphite, airfoilWing(side, wing));
    plate(armor, dark, airfoilWing(side, [
      [1.60, -.12, 1.52, .25, .78, .36, .06], [2.22, .04, 1.74, .26, .77, .32, .068],
      [2.89, -.22, 1.84, .29, .63, .34, .06], [3.33, .64, 2.10, .23, .48, .34, .04],
      [3.92, 1.38, 2.60, .13, .30, .30, .04], [4.65, 2.59, 3.40, -.07, .25, .39, .025],
      [4.97, 3.55, 3.69, -.265, .04, .052, .005]
    ], 10));
    line(armor, silver, .045, [[2.0, .17, -.32], [2.4, .18, -.23], [2.87, .19, -.33], [3.3, .19, .22],
      [3.77, .115, .9], [4.36, -.035, 1.72], [4.87, -.20, 3.10], [5, -.27, 3.67]]);
    line(metal, ruby, .063, [[1.02, -.20, .04], [1.65, -.25, .19], [2.24, -.21, .13], [2.88, -.15, -.26],
      [3.4, -.15, .58], [4.09, -.19, 1.63], [4.83, -.24, 3.08]]);
    // Raked, outboard tail blades leave a visible gap between the paired engine pods.
    plate(armor, 0x4e5d67, airfoilWing(side, [
      [1.39, .92, 3.49, .35, 1.34, .97, .14], [1.52, 1.3, 3.98, .52, .80, .75, .20],
      [1.64, 2.60, 4.29, .93, .51, .62, .075], [1.73, 4.20, 4.48, 1.25, .075, .075, 0]
    ], 9));
    plate(armor, 0x596571, airfoilWing(side, [
      [2.52, 0, 2.73, .34, .86, .95, .13], [2.68, .15, 3.04, .49, .72, 1.08, .18],
      [2.88, 1.82, 3.56, .84, .50, .76, .09], [3.04, 3.34, 3.8, 1.03, .055, .068, 0]
    ], 9));
    line(lamps, cyan, .022, [[2.48, .409, .50], [2.57, .485, .98], [2.61, .485, 1.65], [2.60, .445, 2.12]]);

    // Recessed turbine faces sit inside the swept wing shoulders.
    for (const [x, y, z, radius] of [[2.02, .462, .61, .22], [3.02, .42, 1.21, .23]]) {
      plate(armor, dark, new THREE.SphereGeometry(1, 18, 10)
        .scale(radius * 1.43, .089, radius * 1.71).translate(side * x, y - .058, z));
      plate(metal, rubber, new THREE.CircleGeometry(radius * 1.12, 24)
        .rotateX(-Math.PI / 2).translate(side * x, y + .024, z));
      plate(metal, silver, new THREE.TorusGeometry(radius, .027, 6, 22)
        .rotateX(-Math.PI / 2).translate(side * x, y + .034, z));
      for (let blade = 0; blade < 5; blade++) {
        const angle = blade * Math.PI * .4;
        plate(metal, graphite, new THREE.BoxGeometry(radius * .68, .024, .036)
          .translate(radius * .48, 0, .016).rotateY(angle).translate(side * x, y + .031, z));
      }
      plate(metal, silver, new THREE.CylinderGeometry(.054, .066, .047, 12)
        .translate(side * x, y + .049, z));
    }

    for (const [x, y, z, radius] of [[1.03, .155, 3.42, .27], [2.42, .18, 2.76, .34]]) {
      plate(metal, dark, new THREE.CylinderGeometry(radius * 1.15, radius * 1.33, .48, 24, 1)
        .rotateX(Math.PI / 2).translate(x * side, y, z - .20));
      plate(metal, silver, new THREE.TorusGeometry(radius, .045, 7, 24).translate(x * side, y, z + .045));
      plate(lamps, cyan, new THREE.TorusGeometry(radius * .72, .026, 6, 20).translate(x * side, y, z + .053));
      plate(lamps, ice, new THREE.CircleGeometry(radius * .36, 16).translate(x * side, y, z + .054));
      const group = new THREE.Group();
      group.position.set(x * side, y, z + .045);
      const length = x > 2 ? 3.15 : 2.55;
      for (let blade = 0; blade < 3; blade++) {
        const g = new THREE.PlaneGeometry(radius * 2.75, length)
          .rotateX(Math.PI / 2).translate(0, 0, length * .5);
        const stream = new THREE.Mesh(g, jet);
        stream.rotation.z = blade * Math.PI / 3;
        group.add(stream);
      }
      jetGroups.push(group);
      ship.add(group);
    }
  }

  for (const [material, geometries] of batches) {
    const merged = mergeGeometries(geometries);
    ship.add(new THREE.Mesh(merged, material));
    for (const geometry of geometries) geometry.dispose();
  }

  ship.userData.updateSystems = (elapsed, active, boost) => {
    jet.uniforms.time.value = elapsed;
    jet.uniforms.power.value = active ? 1 : Math.min(1, boost * .62);
    for (const plume of jetGroups) {
      plume.scale.z = boost * (1 + Math.sin(elapsed * 24 + plume.position.x) * .067);
    }
  };
  return ship;
}
