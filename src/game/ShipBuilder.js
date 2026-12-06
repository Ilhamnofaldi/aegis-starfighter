import * as THREE from 'three';

function matMetal(color, metalness = 0.72, roughness = 0.3) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness
  });
}

function matEmissive(color, intensity = 2.0) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.1
  });
}

function matGlass(color = 0x164a78, emissive = 0x0b6aa8) {
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive,
    emissiveIntensity: 0.45,
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05
  });
}

function createExtrudedWing(points, depth, material) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -depth / 2, 0);
  return new THREE.Mesh(geo, material);
}

/**
 * Ship 1: AEGIS VALKYRIE MK-I (Matches uploaded_media_0: light grey angular heavy fighter
 * with forward twin-forked armored prongs, recessed blue cockpit with red nose lights,
 * angled twin dorsal fins, and wide delta wings with cyan vents & red wingtip lights.)
 * Forward direction is -Z.
 */
export function buildValkyrieMesh() {
  const group = new THREE.Group();
  const lightArmor = matMetal(0xa8b2bf, 0.62, 0.36);
  const midArmor = matMetal(0x5b6675, 0.72, 0.34);
  const darkFrame = matMetal(0x222833, 0.8, 0.38);
  const cyanGlow = matEmissive(0x18c4ff, 2.4);
  const redLight = matEmissive(0xff2949, 2.4);
  const cockpitGlass = matGlass(0x0d2b4d, 0x1295e8);

  // Central fuselage spine
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.56, 3.5), lightArmor);
  mainBody.position.set(0, 0.05, 0.15);
  group.add(mainBody);

  // Tapered armored nose cone
  const noseGeo = new THREE.ConeGeometry(0.62, 1.8, 4);
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.scale(1.0, 0.55, 1.0);
  const nose = new THREE.Mesh(noseGeo, lightArmor);
  nose.position.set(0, 0.02, -2.15);
  group.add(nose);

  // Dark recessed dorsal armor spine
  const dorsalSpine = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 2.2), darkFrame);
  dorsalSpine.position.set(0, 0.38, 0.45);
  group.add(dorsalSpine);

  // Cockpit canopy (blue-lit interior feel)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.3, 1.25), cockpitGlass);
  canopy.position.set(0, 0.28, -1.35);
  canopy.rotation.x = 0.14;
  group.add(canopy);

  // Twin red nose sensor lights
  [-0.14, 0.14].forEach((x) => {
    const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.14), redLight);
    sensor.position.set(x, 0.15, -2.15);
    group.add(sensor);
  });

  // Signature twin forward armored prongs flanking the nose
  [-1, 1].forEach((side) => {
    const prong = createExtrudedWing(
      [
        [side * 0.55, 0.4],
        [side * 1.12, -0.35],
        [side * 0.92, -2.55],
        [side * 0.52, -2.15]
      ],
      0.24,
      lightArmor
    );
    prong.position.set(0, -0.02, 0);
    group.add(prong);

    // Blue glowing vent cavity between prong and fuselage
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 1.15), cyanGlow);
    cavity.position.set(side * 0.58, -0.02, -1.05);
    group.add(cavity);

    // Blue LED tip on forward prong
    const prongTip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.24), cyanGlow);
    prongTip.position.set(side * 0.78, 0.0, -2.42);
    group.add(prongTip);

    // Main wide swept angular wings
    const wing = createExtrudedWing(
      [
        [side * 0.55, -0.3],
        [side * 2.95, 0.75],
        [side * 2.75, 1.48],
        [side * 1.65, 1.55],
        [side * 0.55, 1.65]
      ],
      0.18,
      midArmor
    );
    wing.position.set(0, -0.04, 0);
    group.add(wing);

    // Upper light-grey armor plate on wing
    const wingPlate = createExtrudedWing(
      [
        [side * 0.75, 0.05],
        [side * 2.25, 0.82],
        [side * 2.05, 1.25],
        [side * 0.75, 1.22]
      ],
      0.12,
      lightArmor
    );
    wingPlate.position.set(0, 0.09, 0);
    group.add(wingPlate);

    // Cyan wing vent accent
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.26), cyanGlow);
    vent.position.set(side * 1.85, 0.14, 0.86);
    group.add(vent);

    // Red + cyan wingtip nav lights
    const tipRed = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.35), redLight);
    tipRed.position.set(side * 2.86, 0.0, 1.15);
    group.add(tipRed);

    const tipBlue = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.26), cyanGlow);
    tipBlue.position.set(side * 2.94, 0.0, 0.85);
    group.add(tipBlue);

    // Angled dorsal stabilizer fins
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.85, 1.25), darkFrame);
    fin.position.set(side * 0.76, 0.52, 0.85);
    fin.rotation.z = side * -0.32;
    fin.rotation.y = side * -0.08;
    group.add(fin);

    // Underwing weapon hardpoint barrels
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.85, 8), darkFrame);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(side * 1.5, -0.18, 0.2);
    group.add(cannon);

    // Rear thruster housing
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.55, 12), darkFrame);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.45, 0.02, 2.02);
    group.add(nozzle);
  });

  // Dynamic thruster flame cones
  const flames = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38d8ff,
    transparent: true,
    opacity: 0.88
  });
  [-0.45, 0.45].forEach((x) => {
    const flameGeo = new THREE.ConeGeometry(0.22, 1.35, 10);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.65);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(x, 0.02, 2.22);
    group.add(flame);
    flames.push(flame);
  });

  // Subtle engine glow light
  const engineLight = new THREE.PointLight(0x28c8ff, 2.2, 8);
  engineLight.position.set(0, 0.2, 2.6);
  group.add(engineLight);

  group.userData.flames = flames;
  group.userData.weaponMuzzles = [
    new THREE.Vector3(-0.78, 0, -2.4),
    new THREE.Vector3(0.78, 0, -2.4),
    new THREE.Vector3(-1.5, -0.15, -0.2),
    new THREE.Vector3(1.5, -0.15, -0.2)
  ];
  group.scale.setScalar(0.78);
  return group;
}

/**
 * Ship 2: PHANTOM VIPER-X (Matches uploaded_media_1: sleek dark obsidian curved stealth hull,
 * sharp pointed needle nose, elongated glossy canopy, curved swept wings with outboard pods,
 * and glowing cyan forward-protruding energy cannons!)
 */
export function buildViperMesh() {
  const group = new THREE.Group();
  const darkHull = matMetal(0x253042, 0.82, 0.24);
  const slateHull = matMetal(0x4a5d75, 0.78, 0.26);
  const obsidian = matMetal(0x131924, 0.88, 0.22);
  const cyanPlasma = matEmissive(0x00f2ff, 2.8);
  const deepCyan = matEmissive(0x0099ff, 2.0);
  const canopyMat = matGlass(0x091626, 0x0a4d78);

  // Sleek tapered central stealth fuselage
  const fuseGeo = new THREE.ConeGeometry(0.76, 4.4, 6);
  fuseGeo.rotateX(-Math.PI / 2);
  fuseGeo.scale(1.05, 0.45, 1.0);
  const fuselage = new THREE.Mesh(fuseGeo, darkHull);
  fuselage.position.set(0, 0.04, -0.55);
  group.add(fuselage);

  // Rear fuselage engine block
  const rearCore = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.48, 1.65), slateHull);
  rearCore.position.set(0, 0.08, 1.15);
  group.add(rearCore);

  // Elongated sleek glossy stealth canopy
  const canopyGeo = new THREE.SphereGeometry(0.55, 16, 12);
  canopyGeo.scale(0.85, 0.56, 2.15);
  const canopy = new THREE.Mesh(canopyGeo, canopyMat);
  canopy.position.set(0, 0.26, -0.45);
  group.add(canopy);

  // Cyan dorsal highlight strips along fuselage
  [-0.46, 0.46].forEach((x) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 2.0), cyanPlasma);
    strip.position.set(x, 0.14, -0.5);
    strip.rotation.y = x > 0 ? 0.15 : -0.15;
    group.add(strip);
  });

  // Swept curved stealth wings + outboard pods + signature glowing cyan plasma lances
  [-1, 1].forEach((side) => {
    const wing = createExtrudedWing(
      [
        [side * 0.5, -0.7],
        [side * 2.55, 0.35],
        [side * 2.85, 1.1],
        [side * 1.95, 1.5],
        [side * 0.5, 1.55]
      ],
      0.16,
      darkHull
    );
    wing.position.set(0, -0.02, 0);
    group.add(wing);

    // Metallic wing inlay
    const inlay = createExtrudedWing(
      [
        [side * 0.72, -0.15],
        [side * 2.1, 0.58],
        [side * 1.85, 1.12],
        [side * 0.72, 1.05]
      ],
      0.1,
      slateHull
    );
    inlay.position.set(0, 0.08, 0);
    group.add(inlay);

    // Sleek outboard nacelle pod (like the thick curved pods on image 2)
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 1.55), slateHull);
    pod.position.set(side * 2.15, 0.12, 0.92);
    pod.rotation.z = side * -0.12;
    group.add(pod);

    const podIntake = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.22, 0.2), obsidian);
    podIntake.position.set(side * 2.15, 0.12, 0.12);
    group.add(podIntake);

    // Signature forward-mounted glowing cyan plasma lance cannon!
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.62, 10), obsidian);
    mount.rotation.x = Math.PI / 2;
    mount.position.set(side * 1.92, -0.04, -0.2);
    group.add(mount);

    const glowRing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12), cyanPlasma);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.set(side * 1.92, -0.04, -0.5);
    group.add(glowRing);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 1.35, 10), cyanPlasma);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(side * 1.92, -0.04, -1.12);
    group.add(barrel);

    // Small angled tail fins
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.85), obsidian);
    tailFin.position.set(side * 0.64, 0.42, 1.25);
    tailFin.rotation.z = side * -0.28;
    group.add(tailFin);

    // Cyan wing trim
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 0.06), deepCyan);
    trim.position.set(side * 1.35, 0.14, 0.65);
    trim.rotation.y = side * -0.45;
    group.add(trim);

    // Thruster exhaust
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.45, 12), obsidian);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.42, 0.04, 2.02);
    group.add(nozzle);
  });

  const flames = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00f6ff,
    transparent: true,
    opacity: 0.9
  });
  [-0.42, 0.42].forEach((x) => {
    const flameGeo = new THREE.ConeGeometry(0.2, 1.55, 10);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.72);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(x, 0.04, 2.2);
    group.add(flame);
    flames.push(flame);
  });

  const engineLight = new THREE.PointLight(0x00f0ff, 2.5, 9);
  engineLight.position.set(0, 0.25, 2.5);
  group.add(engineLight);

  group.userData.flames = flames;
  group.userData.weaponMuzzles = [
    new THREE.Vector3(-1.92, -0.04, -1.75),
    new THREE.Vector3(1.92, -0.04, -1.75),
    new THREE.Vector3(-0.35, 0.0, -2.5),
    new THREE.Vector3(0.35, 0.0, -2.5)
  ];
  group.scale.setScalar(0.78);
  return group;
}

export function buildPlayerShipMesh(shipId) {
  if (shipId === 'viper') return buildViperMesh();
  return buildValkyrieMesh();
}

export function buildWingDroneMesh(color = 0x00f0ff) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), matMetal(0x495a70, 0.8, 0.25));
  group.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 6, 16), matEmissive(color, 2.2));
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  return group;
}

/**
 * Enemy ships face +Z (towards the player).
 */
export function buildEnemyMesh(type) {
  const group = new THREE.Group();

  const configs = {
    scout: { primary: 0x62738a, accent: 0xff4757, scale: 0.72 },
    weaver: { primary: 0x714796, accent: 0xff3bbd, scale: 0.78 },
    striker: { primary: 0x875447, accent: 0xff8c2b, scale: 0.88 },
    kamikaze: { primary: 0x3b1f29, accent: 0xff1e38, scale: 0.76 },
    bomber: { primary: 0x5c5340, accent: 0xffb830, scale: 1.15 },
    gunship: { primary: 0x3d556b, accent: 0xff5a36, scale: 1.12 },
    shielder: { primary: 0x2c6378, accent: 0x00e5ff, scale: 1.05 },
    sniper: { primary: 0x26384d, accent: 0x38ff8c, scale: 0.96 },
    elite: { primary: 0x261a36, accent: 0xff2975, scale: 1.15 }
  };

  const cfg = configs[type] || configs.scout;
  const hullMat = matMetal(cfg.primary, 0.72, 0.34);
  const darkMat = matMetal(0x1b202b, 0.82, 0.36);
  const glowMat = matEmissive(cfg.accent, 2.4);

  if (type === 'scout' || type === 'weaver') {
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.1, 4), hullMat);
    core.rotation.x = Math.PI / 2;
    core.rotation.z = Math.PI / 4;
    group.add(core);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.85), darkMat);
    wings.position.z = -0.25;
    group.add(wings);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.55), glowMat);
    eye.position.set(0, 0.2, 0.3);
    group.add(eye);
  } else if (type === 'kamikaze') {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.58, 2.4, 3), hullMat);
    dart.rotation.x = Math.PI / 2;
    group.add(dart);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), glowMat);
    core.position.set(0, 0.1, -0.35);
    group.add(core);
  } else if (type === 'bomber' || type === 'gunship') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 2.3), hullMat);
    group.add(hull);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.1), darkMat);
    wings.position.z = -0.15;
    group.add(wings);
    [-1.15, 1.15].forEach((x) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.4, 8), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(x, -0.12, 0.55);
      group.add(pod);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), glowMat);
      tip.position.set(x, -0.12, 1.25);
      group.add(tip);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 0.85), glowMat);
    bridge.position.set(0, 0.35, 0.15);
    group.add(bridge);
  } else if (type === 'shielder') {
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), hullMat);
    body.scale.set(1.2, 0.6, 1.35);
    group.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 20), glowMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.18,
        wireframe: true
      })
    );
    group.add(shieldBubble);
    group.userData.shieldBubble = shieldBubble;
  } else if (type === 'sniper') {
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.45, 3.0), hullMat);
    group.add(spine);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 2.4), darkMat);
    railL.position.set(-0.45, 0, 0.7);
    group.add(railL);
    const railR = railL.clone();
    railR.position.x = 0.45;
    group.add(railR);
    const railCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 2.3), glowMat);
    railCore.position.set(0, 0.05, 0.75);
    group.add(railCore);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.75), darkMat);
    wings.position.z = -0.8;
    group.add(wings);
  } else {
    // striker / elite
    const hull = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.7, 5), hullMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1.15, 0.55, 1.0);
    group.add(hull);
    [-1, 1].forEach((side) => {
      const wing = createExtrudedWing(
        [
          [side * 0.45, -0.7],
          [side * 1.9, -0.15],
          [side * 1.65, 0.95],
          [side * 0.45, 0.5]
        ],
        0.16,
        darkMat
      );
      group.add(wing);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.35), glowMat);
      blade.position.set(side * 1.3, 0.05, 0.45);
      group.add(blade);
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), glowMat);
    core.position.set(0, 0.22, 0.15);
    group.add(core);
  }

  group.scale.setScalar(cfg.scale);
  return group;
}

/**
 * Huge multi-part 3D Sector Boss Dreadnought facing +Z.
 */
export function buildBossMesh(bossDef) {
  const group = new THREE.Group();
  const primary = matMetal(bossDef.primaryColor || 0x455269, 0.75, 0.3);
  const dark = matMetal(0x181d28, 0.85, 0.35);
  const glow = matEmissive(bossDef.glowColor || 0xff2955, 2.8);

  // Massive central fortress hull
  const mainHull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, 3.8), primary);
  group.add(mainHull);

  // Forward armored prow
  const prow = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.2, 4), primary);
  prow.rotation.x = Math.PI / 2;
  prow.rotation.z = Math.PI / 4;
  prow.scale.set(1.15, 0.55, 1.0);
  prow.position.z = 2.6;
  group.add(prow);

  // Command bridge tower
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 1.6), dark);
  bridge.position.set(0, 0.8, -0.3);
  group.add(bridge);

  // Rotating reactor core
  const reactor = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), glow);
  reactor.position.set(0, 0.7, 1.25);
  group.add(reactor);

  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.1, 8, 24), glow);
  reactorRing.rotation.x = Math.PI / 2;
  reactorRing.position.set(0, 0.65, 1.25);
  group.add(reactorRing);

  // Heavy dreadnought wing arrays + dual weapon nacelles
  [-1, 1].forEach((side) => {
    const wing = createExtrudedWing(
      [
        [side * 1.2, -1.5],
        [side * 4.4, -0.6],
        [side * 4.1, 1.3],
        [side * 2.5, 1.8],
        [side * 1.2, 1.4]
      ],
      0.38,
      primary
    );
    group.add(wing);

    const outerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 3.2), dark);
    outerBlade.position.set(side * 3.6, 0.05, 0.7);
    group.add(outerBlade);

    const cannonTip = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.85, 10), glow);
    cannonTip.rotation.x = Math.PI / 2;
    cannonTip.position.set(side * 3.6, 0.05, 2.45);
    group.add(cannonTip);

    const innerTurret = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 1.4), dark);
    innerTurret.position.set(side * 2.1, 0.4, 1.0);
    group.add(innerTurret);

    const turretGlow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glow);
    turretGlow.position.set(side * 2.1, 0.45, 1.75);
    group.add(turretGlow);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.18), glow);
    glowStrip.position.set(side * 2.35, 0.32, -0.35);
    group.add(glowStrip);
  });

  const bossLight = new THREE.PointLight(bossDef.glowColor || 0xff2955, 4.0, 22);
  bossLight.position.set(0, 1.5, 2.0);
  group.add(bossLight);

  group.userData.reactor = reactor;
  group.userData.reactorRing = reactorRing;
  group.scale.setScalar((bossDef.scale || 2.6) * 0.55);
  return group;
}

export function buildAsteroidMesh(color = 0x555b66, radius = 1.2) {
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const jitter = 0.78 + ((Math.sin(vx * 7.3 + vy * 11.1 + vz * 5.7) + 1) * 0.22);
    pos.setXYZ(i, vx * jitter, vy * jitter, vz * jitter);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.9,
    metalness: 0.18,
    flatShading: true
  });
  return new THREE.Mesh(geo, mat);
}

export function buildPickupMesh(type) {
  const palette = {
    weapon: 0x00f0ff,
    shield: 0x3b82ff,
    heal: 0x22ff88,
    ult: 0xffbe2b,
    overdrive: 0xff42c8
  };
  const col = palette[type] || 0x00f0ff;
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), matEmissive(col, 2.5));
  group.add(core);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.055, 8, 18),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
  );
  group.add(halo);
  group.userData.halo = halo;
  return group;
}
