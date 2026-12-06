import * as THREE from 'three';

// Procedural sci-fi armor plating texture cache so every ship & boss has crisp panel lines, rivets, and metallic sheen
const textureCache = new Map();

function createArmorTexture(baseHex, seamHex, accentHex = null) {
  const key = `${baseHex}_${seamHex}_${accentHex || 'none'}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const baseCol = new THREE.Color(baseHex);
  const seamCol = new THREE.Color(seamHex);

  ctx.fillStyle = `#${baseCol.getHexString()}`;
  ctx.fillRect(0, 0, size, size);

  // Subtle brushed metal noise & tonal armor blocks
  for (let i = 0; i < 18; i++) {
    const x = ((i * 53) % size);
    const y = ((i * 97) % size);
    const w = 36 + (i % 4) * 28;
    const h = 24 + (i % 3) * 32;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, w, h);
  }

  // Crisp metallic panel seam lines
  ctx.strokeStyle = `#${seamCol.getHexString()}`;
  ctx.lineWidth = 2;
  for (let p = 32; p < size; p += 64) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
  }

  // Diagonal tech armor chamfers
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(64, 0);
  ctx.moveTo(128, 256);
  ctx.lineTo(256, 128);
  ctx.stroke();

  // Micro rivets along seams
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let y = 38; y < size; y += 64) {
    for (let x = 12; x < size; x += 24) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Optional glowing conduit hairline
  if (accentHex !== null) {
    const accCol = new THREE.Color(accentHex);
    ctx.strokeStyle = `#${accCol.getHexString()}`;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(size, 128);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

function matArmor(color, seamColor = 0x11161f, metalness = 0.72, roughness = 0.34, accent = null) {
  const map = createArmorTexture(color, seamColor, accent);
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    bumpMap: map,
    bumpScale: 0.035,
    metalness,
    roughness
  });
}

function matMetal(color, metalness = 0.78, roughness = 0.28) {
  return new THREE.MeshStandardMaterial({
    color,
    metalness,
    roughness
  });
}

function matEmissive(color, intensity = 2.4) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.18,
    metalness: 0.15
  });
}

function matGlass(color = 0x0b2645, emissive = 0x1096ff, emissiveIntensity = 0.65) {
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive,
    emissiveIntensity,
    metalness: 0.22,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });
}

function createExtrudedWing(points, depth, material, bevel = 0.04) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2
  });
  // Rotate +90deg around X so 2D [x, z] points map directly 1-to-1 to world (x, z)
  // without flipping the Z axis!
  geo.rotateX(Math.PI / 2);
  geo.translate(0, depth / 2, 0);
  return new THREE.Mesh(geo, material);
}

function createVerticalFin(pointsYZ, thickness, material, bevel = 0.015) {
  // pointsYZ: array of [z, y] where -z is forward, +y is up
  const shape = new THREE.Shape();
  shape.moveTo(pointsYZ[0][0], pointsYZ[0][1]);
  for (let i = 1; i < pointsYZ.length; i++) {
    shape.lineTo(pointsYZ[i][0], pointsYZ[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1
  });
  geo.translate(0, 0, -thickness / 2);
  // Rotate -90deg around Y so shape X (+z) maps to +Z and thickness maps to X
  geo.rotateY(-Math.PI / 2);
  return new THREE.Mesh(geo, material);
}

function createThrusterPlume(outerColor, radius = 0.22, length = 1.65) {
  const grp = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(radius, length, 12);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, length * 0.48);
  const outer = new THREE.Mesh(
    outerGeo,
    new THREE.MeshBasicMaterial({
      color: outerColor,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );

  const innerGeo = new THREE.ConeGeometry(radius * 0.52, length * 0.72, 10);
  innerGeo.rotateX(Math.PI / 2);
  innerGeo.translate(0, 0, length * 0.32);
  const inner = new THREE.Mesh(
    innerGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );

  grp.add(outer);
  grp.add(inner);
  return grp;
}

/**
 * Ship 1: AEGIS VALKYRIE MK-I (Ultra-solid, seamlessly bolted 3D build faithfully matching uploaded_media_0)
 * Forward direction is -Z, Rear is +Z, Up is +Y.
 */
export function buildValkyrieMesh() {
  const group = new THREE.Group();

  const lightArmor = matArmor(0xb8c0cc, 0x3b4454, 0.56, 0.36);
  const brightPlate = matArmor(0xcbd3df, 0x4b5566, 0.52, 0.34);
  const midArmor = matArmor(0x636e80, 0x202630, 0.72, 0.34);
  const darkFrame = matArmor(0x232a36, 0x0d1118, 0.84, 0.38);
  const darkMetal = matMetal(0x171c25, 0.88, 0.3);
  const cyanGlow = matEmissive(0x18d0ff, 3.0);
  const deepBlueGlow = matEmissive(0x008cff, 2.7);
  const redLight = matEmissive(0xff2644, 3.0);
  const cockpitGlass = matGlass(0x0b2a4d, 0x18b0ff, 0.9);

  // 1. SOLID UNIFIED CENTRAL FUSELAGE + TAPERED ARMORED NOSE
  const mainFuselage = createExtrudedWing(
    [
      [-0.24, -2.92],
      [0.24, -2.92],
      [0.58, -1.15],
      [0.82, 0.15],
      [0.92, 1.98],
      [-0.92, 1.98],
      [-0.82, 0.15],
      [-0.58, -1.15]
    ],
    0.54,
    lightArmor,
    0.05
  );
  mainFuselage.position.set(0, 0.04, 0);
  group.add(mainFuselage);

  // Heavy dark mechanical underbelly chassis tying wings, prongs, and fuselage together
  const underChassis = createExtrudedWing(
    [
      [-0.36, -2.55],
      [0.36, -2.55],
      [1.35, -0.35],
      [1.45, 1.75],
      [-1.45, 1.75],
      [-1.35, -0.35]
    ],
    0.26,
    darkMetal,
    0.03
  );
  underChassis.position.set(0, -0.18, 0);
  group.add(underChassis);

  // Upper beveled central armor deck sweeping from cockpit back to engine cowling
  const upperDeck = createExtrudedWing(
    [
      [-0.34, -1.05],
      [0.34, -1.05],
      [0.58, 0.25],
      [0.64, 1.85],
      [-0.64, 1.85],
      [-0.58, 0.25]
    ],
    0.24,
    brightPlate,
    0.04
  );
  upperDeck.position.set(0, 0.36, 0);
  group.add(upperDeck);

  // Dark recessed dorsal armor spine running cleanly along the top center
  const dorsalSpine = createExtrudedWing(
    [
      [-0.2, -0.95],
      [0.2, -0.95],
      [0.34, 0.35],
      [0.28, 1.35],
      [-0.28, 1.35],
      [-0.34, 0.35]
    ],
    0.16,
    darkFrame,
    0.025
  );
  dorsalSpine.position.set(0, 0.5, 0);
  group.add(dorsalSpine);

  // Recessed blue-illuminated multi-pane cockpit canopy flush on nose
  const canopyBase = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.22, 1.56), darkMetal);
  canopyBase.position.set(0, 0.28, -1.78);
  canopyBase.rotation.x = 0.13;
  group.add(canopyBase);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 1.48), cockpitGlass);
  canopy.position.set(0, 0.34, -1.8);
  canopy.rotation.x = 0.13;
  group.add(canopy);

  // Cockpit frame mullions (cross-ribs like image 1)
  [-0.27, 0.27].forEach((x) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.31, 1.48), darkMetal);
    rib.position.set(x, 0.35, -1.8);
    rib.rotation.x = 0.13;
    group.add(rib);
  });
  [-1.35, -1.85, -2.28].forEach((z) => {
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 0.055), darkMetal);
    crossBar.position.set(0, 0.44 + (z + 1.8) * 0.13, z);
    group.add(crossBar);
  });

  // Glowing holographic instrument panel visible inside canopy
  const consoleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.65), cyanGlow);
  consoleGlow.position.set(0, 0.27, -1.96);
  group.add(consoleGlow);

  // Twin crimson nose sensor lights right in front of canopy (iconic image 1 detail)
  [-0.13, 0.13].forEach((x) => {
    const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.065, 0.24), redLight);
    sensor.position.set(x, 0.27, -2.58);
    sensor.rotation.x = 0.15;
    group.add(sensor);
  });

  // Rear auxiliary canopy/reactor dome integrated into dorsal spine (matches image 1!)
  const rearDomeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.34, 0.96), darkFrame);
  rearDomeHousing.position.set(0, 0.48, 1.25);
  group.add(rearDomeHousing);

  const rearDome = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.85, 10), cockpitGlass);
  rearDome.rotation.x = Math.PI / 2;
  rearDome.position.set(0, 0.56, 1.22);
  group.add(rearDome);

  // Symmetrical left & right heavy armored architecture — EVERY joint overlapped solidly!
  [-1, 1].forEach((side) => {
    // 2. ICONIC FORWARD ARMORED FORK-PRONGS (wider flared shoulders tapering sharply forward like image 1!)
    const prongMain = createExtrudedWing(
      [
        [side * 0.56, 0.35],
        [side * 1.48, 0.12],
        [side * 1.38, -0.68],
        [side * 1.06, -3.12],
        [side * 0.66, -2.92],
        [side * 0.72, -0.78]
      ],
      0.34,
      brightPlate,
      0.04
    );
    prongMain.position.set(0, 0.02, 0);
    group.add(prongMain);

    // Dark recessed structural channel plate between prong & nose (eliminates any hollow gap!)
    const prongBridge = createExtrudedWing(
      [
        [side * 0.34, -0.4],
        [side * 0.9, -0.4],
        [side * 0.78, -2.48],
        [side * 0.24, -2.48]
      ],
      0.2,
      darkMetal,
      0.02
    );
    prongBridge.position.set(0, -0.06, 0);
    group.add(prongBridge);

    // Dark armored accent inlay on top of each prong
    const prongInlay = createExtrudedWing(
      [
        [side * 0.84, -0.45],
        [side * 1.24, -0.68],
        [side * 1.0, -2.5],
        [side * 0.78, -2.38]
      ],
      0.09,
      darkFrame,
      0.015
    );
    prongInlay.position.set(0, 0.2, 0);
    group.add(prongInlay);

    // 4 bright electric-blue recessed intake gills clearly visible from top & front!
    for (let g = 0; g < 4; g++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.24), deepBlueGlow);
      gill.position.set(side * 0.58, 0.1, -0.82 - g * 0.38);
      group.add(gill);
    }

    // Crisp glowing cyan LED bevel tip flush at the nose of each fork-prong
    const prongTip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.2), cyanGlow);
    prongTip.position.set(side * 0.86, 0.02, -3.06);
    prongTip.rotation.y = side * -0.32;
    group.add(prongTip);

    // Shoulder intake housings seamlessly overlapping fuselage and wing root
    const shoulderIntake = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.96), midArmor);
    shoulderIntake.position.set(side * 0.88, 0.3, -0.08);
    group.add(shoulderIntake);

    const intakeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), deepBlueGlow);
    intakeSlit.position.set(side * 0.88, 0.3, -0.57);
    group.add(intakeSlit);

    // 3. WIDE HEAVY SWEPT-DELTA WING PLATFORM (aggressive wide silhouette matching image 1!)
    const wingBase = createExtrudedWing(
      [
        [side * 0.58, -0.5],
        [side * 1.65, -0.18],
        [side * 3.85, 0.62],
        [side * 3.98, 1.38],
        [side * 2.55, 1.98],
        [side * 0.58, 1.94]
      ],
      0.24,
      midArmor,
      0.04
    );
    wingBase.position.set(0, -0.02, 0);
    group.add(wingBase);

    // Upper layered bright-titanium wing armor plate
    const wingUpper = createExtrudedWing(
      [
        [side * 0.72, -0.15],
        [side * 3.25, 0.72],
        [side * 2.95, 1.48],
        [side * 0.72, 1.52]
      ],
      0.16,
      brightPlate,
      0.03
    );
    wingUpper.position.set(0, 0.14, 0);
    group.add(wingUpper);

    // Inner rear heavy thruster-shoulder armor block
    const rearShoulder = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.4, 1.28), lightArmor);
    rearShoulder.position.set(side * 1.06, 0.24, 1.22);
    group.add(rearShoulder);

    // Outer armored wingtip guard-frame bolted directly into leading & trailing wing corners
    const tipBlock = createExtrudedWing(
      [
        [side * 3.15, 0.52],
        [side * 4.08, 0.84],
        [side * 4.12, 1.54],
        [side * 3.25, 1.78],
        [side * 3.02, 1.32]
      ],
      0.22,
      darkFrame,
      0.03
    );
    tipBlock.position.set(0, 0.0, 0);
    group.add(tipBlock);

    // Signature glowing square cyan wing-top vents flush on upper wing armor
    const wingVentOuter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.28), cyanGlow);
    wingVentOuter.position.set(side * 2.45, 0.24, 0.98);
    group.add(wingVentOuter);

    const wingVentRear = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.36), deepBlueGlow);
    wingVentRear.position.set(side * 1.08, 0.45, 1.58);
    group.add(wingVentRear);

    // Crimson red & electric cyan navigation bars flush on wingtip armor
    const redEdge = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.15), redLight);
    redEdge.position.set(side * 3.62, 0.06, 1.66);
    redEdge.rotation.y = side * 0.32;
    group.add(redEdge);

    const tipCyan = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.54), cyanGlow);
    tipCyan.position.set(side * 4.1, 0.02, 1.16);
    group.add(tipCyan);

    // 4. SWEPT ANGLED DORSAL STABILIZER FINS (metallic armor finish + sleek silhouette!)
    const mainFin = createVerticalFin(
      [
        [0.15, 0.0],
        [1.48, 0.0],
        [1.75, 0.78],
        [0.95, 0.84]
      ],
      0.11,
      midArmor,
      0.02
    );
    mainFin.position.set(side * 0.92, 0.34, 0.0);
    mainFin.rotation.z = side * -0.4;
    group.add(mainFin);

    // Secondary outer wing stabilizer fin
    const outerFin = createVerticalFin(
      [
        [0.92, 0.0],
        [1.86, 0.0],
        [2.05, 0.44],
        [1.38, 0.48]
      ],
      0.09,
      lightArmor,
      0.015
    );
    outerFin.position.set(side * 1.95, 0.16, 0.0);
    outerFin.rotation.z = side * -0.26;
    group.add(outerFin);

    // 5. UNDERWING ARMORED TWIN ROTARY AUTOCANNON PODS
    const gunHousing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.95), darkFrame);
    gunHousing.position.set(side * 1.72, -0.2, 0.35);
    group.add(gunHousing);

    [-0.1, 0.1].forEach((bOff) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 1.15, 8), darkMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(side * 1.72 + bOff, -0.2, -0.35);
      group.add(barrel);
    });

    // 6. HEAVY TWIN REAR THRUSTER BELLS
    const nozzleOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.68, 12), darkMetal);
    nozzleOuter.rotation.x = Math.PI / 2;
    nozzleOuter.position.set(side * 0.56, 0.04, 2.15);
    group.add(nozzleOuter);

    const nozzleGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), cyanGlow);
    nozzleGlow.rotation.x = Math.PI / 2;
    nozzleGlow.position.set(side * 0.56, 0.04, 2.46);
    group.add(nozzleGlow);
  });

  // Volumetric dual plasma thruster flames
  const flames = [];
  [-0.56, 0.56].forEach((x) => {
    const plume = createThrusterPlume(0x28d6ff, 0.26, 1.75);
    plume.position.set(x, 0.04, 2.46);
    group.add(plume);
    flames.push(plume);
  });

  const engineLight = new THREE.PointLight(0x28c8ff, 3.0, 10);
  engineLight.position.set(0, 0.3, 2.8);
  group.add(engineLight);

  group.userData.flames = flames;
  group.scale.setScalar(0.76);
  return group;
}

/**
 * Ship 2: PHANTOM VIPER-X (Ultra-detailed, seamlessly bolted 3D build faithfully matching uploaded_media_1)
 * - Brushed steel-blue & deep obsidian curved stealth fuselage with razor-sharp needle nose
 * - Glossy elongated dark teardrop canopy with metallic side sills & stepped armored rear spine
 * - Sculpted swept stealth wings with crisp cyan LED trim lines & micro sensor grids
 * - Contoured aerodynamic outboard engine nacelles with recessed air-intakes & cyan afterburners
 * - Hero feature: Twin protruding wing-mounted glowing electric-cyan Plasma Lance Cannons with root plasma flare!
 */
export function buildViperMesh() {
  const group = new THREE.Group();

  const brightSteel = matArmor(0x637c9c, 0x1c2738, 0.78, 0.24);
  const midStealth = matArmor(0x364861, 0x111926, 0.84, 0.24);
  const obsidianArmor = matArmor(0x1b2535, 0x090e17, 0.88, 0.26);
  const darkAlloy = matMetal(0x121824, 0.92, 0.22);
  const cyanPlasma = matEmissive(0x00f6ff, 3.4);
  const brightWhiteCyan = matEmissive(0xc4ffff, 3.0);
  const iceGlow = matEmissive(0x24b4ff, 2.6);
  const canopyGlass = matGlass(0x08172b, 0x0e62a3, 0.65);

  // 1. UNIFIED RAZOR-SHARP STEALTH CENTRAL FUSELAGE
  const fuseCore = createExtrudedWing(
    [
      [0, -3.55],
      [0.42, -2.15],
      [0.86, -0.55],
      [0.98, 1.45],
      [0.72, 1.98],
      [-0.72, 1.98],
      [-0.98, 1.45],
      [-0.86, -0.55],
      [-0.42, -2.15]
    ],
    0.44,
    midStealth,
    0.055
  );
  fuseCore.position.set(0, 0.02, 0);
  group.add(fuseCore);

  // Solid dark underbelly stealth keel locking fuselage, wings, pods, and cannon mounts together
  const underKeel = createExtrudedWing(
    [
      [0, -3.2],
      [0.65, -0.95],
      [2.15, 0.2],
      [2.15, 1.55],
      [0.82, 1.85],
      [-0.82, 1.85],
      [-2.15, 1.55],
      [-2.15, 0.2],
      [-0.65, -0.95]
    ],
    0.22,
    obsidianArmor,
    0.03
  );
  underKeel.position.set(0, -0.16, 0);
  group.add(underKeel);

  // Sculpted bright metallic upper nose hood & spine fairing
  const upperHood = createExtrudedWing(
    [
      [0, -3.35],
      [0.34, -1.85],
      [0.62, -0.45],
      [0.68, 1.65],
      [-0.68, 1.65],
      [-0.62, -0.45],
      [-0.34, -1.85]
    ],
    0.24,
    brightSteel,
    0.045
  );
  upperHood.position.set(0, 0.24, 0);
  group.add(upperHood);

  // Dark stealth louver grille on upper nose ahead of canopy
  const noseVent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.55), darkAlloy);
  noseVent.position.set(0, 0.37, -2.05);
  group.add(noseVent);

  // 2. ICONIC ELONGATED SCULPTED TEARDROP DARK-TINTED STEALTH CANOPY
  const canopySill = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.2, 2.25), darkAlloy);
  canopySill.position.set(0, 0.34, -0.35);
  group.add(canopySill);

  const canopyGeo = new THREE.SphereGeometry(0.6, 22, 14);
  canopyGeo.scale(0.84, 0.58, 2.32);
  const canopy = new THREE.Mesh(canopyGeo, canopyGlass);
  canopy.position.set(0, 0.38, -0.32);
  group.add(canopy);

  // Sleek metallic rear engine cowling & vented dorsal spine flowing behind canopy
  const rearCowling = createExtrudedWing(
    [
      [-0.56, 0.55],
      [0.56, 0.55],
      [0.68, 1.85],
      [-0.68, 1.85]
    ],
    0.34,
    brightSteel,
    0.04
  );
  rearCowling.position.set(0, 0.38, 0);
  group.add(rearCowling);

  // Stepped dark radiator cooling vents on rear dorsal spine (exact detail from image 2!)
  for (let v = 0; v < 4; v++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.14), darkAlloy);
    slat.position.set(0, 0.56, 0.86 + v * 0.24);
    group.add(slat);
  }

  // Central micro dorsal shark-fin crest
  const centerCrest = createVerticalFin(
    [
      [0.85, 0.0],
      [1.75, 0.0],
      [1.82, 0.34],
      [1.35, 0.36]
    ],
    0.07,
    midStealth,
    0.015
  );
  centerCrest.position.set(0, 0.52, 0);
  group.add(centerCrest);

  // Symmetrical left & right curved stealth wings, contoured pods & glowing cyan plasma cannons!
  [-1, 1].forEach((side) => {
    // Glowing cyan chine LED trim tracing the sleek tapered nose flanks
    const noseChine = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 1.95), cyanPlasma);
    noseChine.position.set(side * 0.54, 0.22, -1.65);
    noseChine.rotation.y = side * -0.22;
    group.add(noseChine);

    // Side flank stealth air-intake pocket with bright white-cyan boomerang LED trim (iconic image 2 detail!)
    const sidePocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 1.15), darkAlloy);
    sidePocket.position.set(side * 0.78, 0.14, -0.58);
    sidePocket.rotation.y = side * -0.18;
    group.add(sidePocket);

    const sideLed = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.92), brightWhiteCyan);
    sideLed.position.set(side * 0.88, 0.24, -0.55);
    sideLed.rotation.y = side * -0.18;
    group.add(sideLed);

    // 3. WIDE SCULPTED SWEPT STEALTH WINGS (deeply bolted into central hull x=0.58)
    const wingMain = createExtrudedWing(
      [
        [side * 0.58, -1.05],
        [side * 1.95, -0.22],
        [side * 3.55, 0.65],
        [side * 3.68, 1.32],
        [side * 2.48, 1.82],
        [side * 0.58, 1.72]
      ],
      0.22,
      obsidianArmor,
      0.045
    );
    wingMain.position.set(0, -0.02, 0);
    group.add(wingMain);

    // Brushed metallic upper wing armor plate catching crisp reflections
    const wingUpper = createExtrudedWing(
      [
        [side * 0.72, -0.55],
        [side * 2.85, 0.45],
        [side * 2.65, 1.28],
        [side * 0.72, 1.32]
      ],
      0.15,
      brightSteel,
      0.035
    );
    wingUpper.position.set(0, 0.13, 0);
    group.add(wingUpper);

    // Recessed mid-wing dark stealth armor stripe
    const wingStripe = createExtrudedWing(
      [
        [side * 0.95, -0.15],
        [side * 2.25, 0.48],
        [side * 2.05, 0.92],
        [side * 0.95, 0.75]
      ],
      0.06,
      midStealth,
      0.015
    );
    wingStripe.position.set(0, 0.22, 0);
    group.add(wingStripe);

    // Crisp glowing cyan neon accent line tracing cleanly along the swept wing contour
    const wingLed = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.045, 0.065), cyanPlasma);
    wingLed.position.set(side * 1.62, 0.23, 0.48);
    wingLed.rotation.y = side * -0.42;
    group.add(wingLed);

    // Tiny cyan wingtip holographic status dots (subtle signature detail from image 2!)
    for (let d = 0; d < 3; d++) {
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.08), iceGlow);
      dot.position.set(side * (2.68 + d * 0.14), 0.17, 1.28);
      group.add(dot);
    }

    // 4. SCULPTED AERODYNAMIC OUTBOARD ENGINE NACELLE PODS (contoured & beveled, zero boxy look!)
    const podHull = createExtrudedWing(
      [
        [side * 2.55, -0.05],
        [side * 3.35, 0.18],
        [side * 3.52, 1.65],
        [side * 2.92, 2.05],
        [side * 2.48, 1.82]
      ],
      0.46,
      midStealth,
      0.05
    );
    podHull.position.set(0, 0.18, 0);
    group.add(podHull);

    // Sculpted bright metallic nacelle top cowling
    const podCowling = createExtrudedWing(
      [
        [side * 2.66, 0.12],
        [side * 3.24, 0.28],
        [side * 3.36, 1.55],
        [side * 2.64, 1.62]
      ],
      0.2,
      brightSteel,
      0.04
    );
    podCowling.position.set(0, 0.44, 0);
    group.add(podCowling);

    // Dark recessed front nacelle air-intake scoop + glowing cyan intake lip
    const podIntake = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.28, 0.22), darkAlloy);
    podIntake.position.set(side * 2.95, 0.2, 0.02);
    group.add(podIntake);

    const podIntakeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.08), iceGlow);
    podIntakeGlow.position.set(side * 2.95, 0.34, -0.06);
    group.add(podIntakeGlow);

    // Outboard nacelle rear thruster ring
    const podNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.36, 10), darkAlloy);
    podNozzle.rotation.x = Math.PI / 2;
    podNozzle.position.set(side * 2.95, 0.18, 1.98);
    group.add(podNozzle);

    const podRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 8, 14), cyanPlasma);
    podRing.position.set(side * 2.95, 0.18, 2.15);
    group.add(podRing);

    // 5. HERO FEATURE: TWIN PROTRUDING WING-MOUNTED GLOWING CYAN PLASMA LANCE CANNONS!
    // Heavy armored cylindrical cannon pod deeply mounted under/into the mid-wing leading edge
    const turretMount = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 1.05), obsidianArmor);
    turretMount.position.set(side * 2.22, -0.02, 0.08);
    group.add(turretMount);

    const turretBarrelBase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.33, 0.96, 14), darkAlloy);
    turretBarrelBase.rotation.x = Math.PI / 2;
    turretBarrelBase.position.set(side * 2.22, -0.04, -0.35);
    group.add(turretBarrelBase);

    // Glowing plasma accelerator collar rings + radiant starburst energy orb at muzzle root!
    [-0.62, -0.86].forEach((zOff) => {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.045, 8, 18), cyanPlasma);
      collar.position.set(side * 2.22, -0.04, zOff);
      group.add(collar);
    });

    const rootFlare = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 10),
      new THREE.MeshBasicMaterial({
        color: 0x88faff,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    rootFlare.position.set(side * 2.22, -0.04, -0.84);
    group.add(rootFlare);

    // Blazing bright white-cyan inner plasma lance + translucent glowing energy sheath!
    const lanceCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.125, 1.95, 12),
      new THREE.MeshBasicMaterial({ color: 0xe6ffff })
    );
    lanceCore.rotation.x = Math.PI / 2;
    lanceCore.position.set(side * 2.22, -0.04, -1.78);
    group.add(lanceCore);

    const lanceAura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.24, 2.04, 12),
      new THREE.MeshBasicMaterial({
        color: 0x00eeff,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    lanceAura.rotation.x = Math.PI / 2;
    lanceAura.position.set(side * 2.22, -0.04, -1.78);
    group.add(lanceAura);

    // 6. SLEEK SWEPT DORSAL STEALTH TAIL FINS (built via createVerticalFin — zero boxy feel!)
    const tailFin = createVerticalFin(
      [
        [0.45, 0.0],
        [1.72, 0.0],
        [1.92, 0.62],
        [1.22, 0.66]
      ],
      0.09,
      midStealth,
      0.015
    );
    tailFin.position.set(side * 0.84, 0.34, 0.0);
    tailFin.rotation.z = side * -0.34;
    group.add(tailFin);

    // Twin main central rear thruster bells + glowing cyan exhaust rings
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.56, 12), darkAlloy);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.46, 0.06, 2.06);
    group.add(nozzle);

    const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.042, 8, 16), cyanPlasma);
    nozzleRing.position.set(side * 0.46, 0.06, 2.32);
    group.add(nozzleRing);
  });

  // Volumetric dual main flames + outboard nacelle afterburner flames!
  const flames = [];
  [-0.46, 0.46].forEach((x) => {
    const plume = createThrusterPlume(0x00f6ff, 0.25, 1.95);
    plume.position.set(x, 0.06, 2.32);
    group.add(plume);
    flames.push(plume);
  });
  [-2.95, 2.95].forEach((x) => {
    const miniPlume = createThrusterPlume(0x28c4ff, 0.16, 1.25);
    miniPlume.position.set(x, 0.18, 2.15);
    group.add(miniPlume);
    flames.push(miniPlume);
  });

  const engineLight = new THREE.PointLight(0x00f2ff, 3.4, 12);
  engineLight.position.set(0, 0.38, 2.6);
  group.add(engineLight);

  group.userData.flames = flames;
  group.scale.setScalar(0.76);
  return group;
}

function createBioVeinMaps() {
  const key = 'crimson_bio_vein_maps';
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 256;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const dctx = diffCanvas.getContext('2d');

  // Dark gunmetal-obsidian biomechanical scales
  dctx.fillStyle = '#242731';
  dctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 24; i++) {
    const x = (i * 47) % size;
    const y = (i * 83) % size;
    dctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.22)';
    dctx.fillRect(x, y, 42, 26);
  }
  dctx.strokeStyle = '#11131a';
  dctx.lineWidth = 2;
  for (let p = 32; p < size; p += 64) {
    dctx.beginPath();
    dctx.moveTo(0, p);
    dctx.lineTo(size, p);
    dctx.moveTo(p, 0);
    dctx.lineTo(p, size);
    dctx.stroke();
  }

  // Emissive map: glowing jagged crimson lightning veins!
  const emCanvas = document.createElement('canvas');
  emCanvas.width = size;
  emCanvas.height = size;
  const ectx = emCanvas.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  const drawVein = (pts, width, color) => {
    ectx.strokeStyle = color;
    ectx.lineWidth = width;
    ectx.lineCap = 'round';
    ectx.lineJoin = 'round';
    ectx.beginPath();
    ectx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ectx.lineTo(pts[i][0], pts[i][1]);
    ectx.stroke();
  };

  const veins = [
    [[0, 48], [46, 72], [96, 42], [156, 86], [210, 52], [256, 76]],
    [[46, 72], [72, 134], [122, 162], [164, 130], [218, 178], [256, 160]],
    [[0, 198], [58, 176], [118, 214], [182, 194], [256, 224]],
    [[122, 162], [112, 212], [148, 256]],
    [[96, 42], [110, 0]],
    [[156, 86], [188, 128]]
  ];

  // Outer crimson aura + bright glowing hot-pink/crimson vein core
  veins.forEach((v) => drawVein(v, 7, 'rgba(255, 18, 60, 0.55)'));
  veins.forEach((v) => drawVein(v, 3.2, '#ff1e4d'));
  veins.forEach((v) => drawVein(v, 1.4, '#ff9bb3'));

  // Also subtly imprint veins on diffuse map
  dctx.globalAlpha = 0.8;
  dctx.drawImage(emCanvas, 0, 0);

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(0.32, 0.32);
  map.colorSpace = THREE.SRGBColorSpace;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  emissiveMap.repeat.set(0.32, 0.32);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  const result = { map, emissiveMap };
  textureCache.set(key, result);
  return result;
}

/**
 * Ship 3: CRIMSON SOVEREIGN (High-fidelity 3D build faithfully matching uploaded_media_1796561899605)
 * - Predatory dark-obsidian biomechanical jet laced with glowing crimson lightning cracks (emissiveMap!)
 * - Long needle-sharp nose cone with glowing jagged red demon-jaw lower vents
 * - Glossy dark canopy with blazing crimson cyclops eye & horizontal flare bar
 * - Wide razor swept wings with crimson wingtip plasma flares, glowing red underslung intakes & 4 underwing missiles
 * - Twin huge cylindrical dorsal jet nacelles + towering outward-canted V-tail fins + sharp central spine spike
 * - Swirling 3D glowing violet-white bio-lightning energy tendrils curling around the wings & engines!
 */
export function buildSovereignMesh() {
  const group = new THREE.Group();

  const { map: veinMap, emissiveMap: veinEmissive } = createBioVeinMaps();
  const bioVeinArmor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: veinMap,
    bumpMap: veinMap,
    bumpScale: 0.04,
    emissive: 0xff1e4d,
    emissiveMap: veinEmissive,
    emissiveIntensity: 1.85,
    metalness: 0.78,
    roughness: 0.28
  });

  const steelSpine = matArmor(0x5a6070, 0x12141c, 0.82, 0.24);
  const obsidianHull = matArmor(0x1b1e28, 0x090a0f, 0.86, 0.26);
  const darkMetal = matMetal(0x11131b, 0.92, 0.24);
  const crimsonGlow = matEmissive(0xff1844, 3.4);
  const crimsonHot = matEmissive(0xff809d, 3.0);
  const canopyGlass = matGlass(0x160a1c, 0x8f1034, 0.7);

  // 1. UNIFIED LONG PREDATOR FUSELAGE + RAZOR NEEDLE NOSE
  const mainFuse = createExtrudedWing(
    [
      [0, -4.05],
      [0.36, -2.55],
      [0.82, -0.95],
      [1.12, 0.35],
      [1.06, 2.02],
      [-1.06, 2.02],
      [-1.12, 0.35],
      [-0.82, -0.95],
      [-0.36, -2.55]
    ],
    0.46,
    bioVeinArmor,
    0.055
  );
  mainFuse.position.set(0, 0.04, 0);
  group.add(mainFuse);

  // Solid dark biomechanical underbelly keel connecting fuselage, intakes & wings seamlessly
  const underKeel = createExtrudedWing(
    [
      [0, -3.55],
      [0.52, -1.6],
      [1.55, -0.15],
      [1.62, 1.65],
      [0.95, 1.95],
      [-0.95, 1.95],
      [-1.62, 1.65],
      [-1.55, -0.15],
      [-0.52, -1.6]
    ],
    0.26,
    obsidianHull,
    0.035
  );
  underKeel.position.set(0, -0.18, 0);
  group.add(underKeel);

  // Segmented armored metallic dorsal spine running along nose & between twin engines
  const spineBase = createExtrudedWing(
    [
      [0, -3.75],
      [0.24, -2.25],
      [0.44, -0.65],
      [0.36, 1.85],
      [-0.36, 1.85],
      [-0.44, -0.65],
      [-0.24, -2.25]
    ],
    0.26,
    steelSpine,
    0.04
  );
  spineBase.position.set(0, 0.28, 0);
  group.add(spineBase);

  // Armored biomechanical dorsal vertebrae ribs behind canopy (matches the segmented center spine!)
  for (let r = 0; r < 5; r++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.46 - r * 0.025, 0.14, 0.22), steelSpine);
    rib.position.set(0, 0.44, 0.18 + r * 0.32);
    group.add(rib);
  }

  // Sharp iconic central dorsal spine spike rising behind the engines
  const centerSpike = createVerticalFin(
    [
      [0.95, 0.0],
      [1.85, 0.0],
      [2.15, 1.15],
      [1.58, 0.62]
    ],
    0.08,
    obsidianHull,
    0.015
  );
  centerSpike.position.set(0, 0.42, 0);
  group.add(centerSpike);

  // 2. DOMED GLOSSY CANOPY + BLAZING CRIMSON CYCLOPS EYE & HORIZONTAL FLARE
  const canopyRim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 1.55), darkMetal);
  canopyRim.position.set(0, 0.34, -0.95);
  group.add(canopyRim);

  const canopyGeo = new THREE.SphereGeometry(0.48, 20, 14);
  canopyGeo.scale(0.82, 0.66, 1.85);
  const canopy = new THREE.Mesh(canopyGeo, canopyGlass);
  canopy.position.set(0, 0.44, -0.98);
  group.add(canopy);

  // Blazing crimson eye + thin horizontal lens-flare bar inside the cockpit!
  const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), crimsonHot);
  eyeCore.position.set(0, 0.48, -1.42);
  group.add(eyeCore);

  const eyeFlare = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.035, 0.04),
    new THREE.MeshBasicMaterial({
      color: 0xff2e5c,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  eyeFlare.position.set(0, 0.48, -1.48);
  group.add(eyeFlare);

  const tipFlares = [];

  // Symmetrical left & right wings, demon-jaw nose vents, dorsal jets, towering V-fins & missiles!
  [-1, 1].forEach((side) => {
    // 3. JAGGED GLOWING RED "DEMON JAW / SHARK-TEETH" VENTS ALONG LOWER NOSE CHEEKS!
    for (let t = 0; t < 5; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 4), crimsonGlow);
      tooth.rotation.z = side * 1.15;
      tooth.rotation.y = side * -0.22;
      tooth.position.set(side * (0.28 + t * 0.085), -0.05, -2.92 + t * 0.32);
      group.add(tooth);
    }

    // Swept predatory cheek armor blades flanking the cockpit
    const cheekBlade = createExtrudedWing(
      [
        [side * 0.45, -1.35],
        [side * 1.48, -0.25],
        [side * 1.32, 0.45],
        [side * 0.52, 0.35]
      ],
      0.22,
      steelSpine,
      0.03
    );
    cheekBlade.position.set(0, 0.14, 0);
    group.add(cheekBlade);

    // 4. BULKY UNDERSLUNG GLOWING BLOOD-RED AIR-INTAKE PODS (signature image detail!)
    const intakePod = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 1.35), obsidianHull);
    intakePod.position.set(side * 1.12, -0.18, 0.12);
    group.add(intakePod);

    const intakeCore = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.26, 12), crimsonGlow);
    intakeCore.rotation.x = Math.PI / 2;
    intakeCore.position.set(side * 1.12, -0.18, -0.52);
    group.add(intakeCore);

    // 5. WIDE PREDATORY SWEPT RAZOR WINGS LACED WITH GLOWING CRIMSON VEINS!
    const wingMain = createExtrudedWing(
      [
        [side * 0.72, -0.55],
        [side * 4.25, 0.78],
        [side * 4.35, 1.24],
        [side * 2.95, 1.65],
        [side * 0.72, 1.82]
      ],
      0.2,
      bioVeinArmor,
      0.04
    );
    wingMain.position.set(0, 0.02, 0);
    group.add(wingMain);

    // Sharp armored leading-edge steel spar on wing
    const wingSpar = createExtrudedWing(
      [
        [side * 0.85, -0.45],
        [side * 3.85, 0.72],
        [side * 3.65, 1.02],
        [side * 0.85, 0.18]
      ],
      0.14,
      steelSpine,
      0.025
    );
    wingSpar.position.set(0, 0.12, 0);
    group.add(wingSpar);

    // Blazing crimson wingtip energy flare (matches the glowing red wingtip sparks!)
    const tipFlare = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), crimsonHot);
    tipFlare.position.set(side * 4.32, 0.04, 1.02);
    group.add(tipFlare);
    tipFlares.push(tipFlare);

    // 6. TWIN UNDERWING SERRATED HEAVY MISSILES PER WING (4 missiles visibly slung under wings!)
    [2.15, 3.08].forEach((mx, idx) => {
      const mz = 0.55 + idx * 0.34;
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.65), darkMetal);
      pylon.position.set(side * mx, -0.16, mz);
      group.add(pylon);

      const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 1.25, 8), steelSpine);
      mBody.rotation.x = Math.PI / 2;
      mBody.position.set(side * mx, -0.32, mz - 0.12);
      group.add(mBody);

      const mTip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 8), crimsonGlow);
      mTip.rotation.x = -Math.PI / 2;
      mTip.position.set(side * mx, -0.32, mz - 0.92);
      group.add(mTip);
    });

    // 7. TWIN HUGE CYLINDRICAL DORSAL JET ENGINE NACELLES
    const jetCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 2.25, 14), steelSpine);
    jetCyl.rotation.x = Math.PI / 2;
    jetCyl.position.set(side * 0.58, 0.32, 1.02);
    group.add(jetCyl);

    const jetCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), obsidianHull);
    jetCap.scale.set(1, 0.9, 1.3);
    jetCap.position.set(side * 0.58, 0.32, -0.05);
    group.add(jetCap);

    const jetNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.55, 12), darkMetal);
    jetNozzle.rotation.x = Math.PI / 2;
    jetNozzle.position.set(side * 0.58, 0.32, 2.28);
    group.add(jetNozzle);

    const jetGlowRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.05, 8, 16), crimsonGlow);
    jetGlowRing.position.set(side * 0.58, 0.32, 2.55);
    group.add(jetGlowRing);

    // 8. TOWERING TWIN OUTWARD-CANTED SHARP VERTICAL V-TAIL FINS (the unmistakable demon silhouette!)
    const vTail = createVerticalFin(
      [
        [0.45, 0.0],
        [1.92, 0.0],
        [2.52, 1.92],
        [1.68, 1.48]
      ],
      0.1,
      bioVeinArmor,
      0.02
    );
    vTail.position.set(side * 0.95, 0.24, 0.0);
    vTail.rotation.z = side * -0.38;
    group.add(vTail);

    // Glowing crimson leading-edge vein accent climbing each towering V-tail fin
    const vTailGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, 0.08), crimsonGlow);
    vTailGlow.position.set(side * 1.38, 1.02, 1.45);
    vTailGlow.rotation.z = side * -0.38;
    vTailGlow.rotation.x = 0.62;
    group.add(vTailGlow);

    // Secondary lower rear horizontal stabilizer blade behind main wing
    const rearStab = createExtrudedWing(
      [
        [side * 0.85, 1.42],
        [side * 2.25, 1.75],
        [side * 2.05, 2.22],
        [side * 0.85, 2.05]
      ],
      0.12,
      obsidianHull,
      0.02
    );
    rearStab.position.set(0, 0.02, 0);
    group.add(rearStab);
  });

  // 9. REAL CRACKLING LIVE 3D BIO-LIGHTNING RIG (jagged electric arcs that zap, fork & flicker dynamically!)
  const lightningAnchorPairs = [
    // Wing root -> Wingtip arcs (Left & Right)
    { a: new THREE.Vector3(-0.95, 0.25, 0.05), b: new THREE.Vector3(-4.28, 0.08, 1.02), jag: 0.42, color: 0xc688ff },
    { a: new THREE.Vector3(0.95, 0.25, 0.05), b: new THREE.Vector3(4.28, 0.08, 1.02), jag: 0.42, color: 0xc688ff },
    // Towering V-tail tip -> Mid-wing arcs (Left & Right)
    { a: new THREE.Vector3(-1.62, 1.75, 2.15), b: new THREE.Vector3(-2.65, 0.22, 0.72), jag: 0.48, color: 0xd9a8ff },
    { a: new THREE.Vector3(1.62, 1.75, 2.15), b: new THREE.Vector3(2.65, 0.22, 0.72), jag: 0.48, color: 0xd9a8ff },
    // Cross-tail high-voltage jump between both towering V-tail tips!
    { a: new THREE.Vector3(-1.58, 1.68, 2.1), b: new THREE.Vector3(1.58, 1.68, 2.1), jag: 0.55, color: 0xe6ccff },
    // Central spine spike -> Dorsal engine nacelles & crimson wingtips
    { a: new THREE.Vector3(0.0, 1.3, 1.95), b: new THREE.Vector3(-1.55, 1.55, 2.05), jag: 0.34, color: 0xff5a8a },
    { a: new THREE.Vector3(0.0, 1.3, 1.95), b: new THREE.Vector3(1.55, 1.55, 2.05), jag: 0.34, color: 0xff5a8a }
  ];

  const segments = 9;
  const lightningBolts = lightningAnchorPairs.map((pair) => {
    const positions = new Float32Array((segments + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const outerMat = new THREE.LineBasicMaterial({
      color: pair.color,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const coreMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const outerLine = new THREE.Line(geo, outerMat);
    const coreLine = new THREE.Line(geo, coreMat);
    coreLine.position.y += 0.03;
    group.add(outerLine);
    group.add(coreLine);

    return {
      a: pair.a,
      b: pair.b,
      jag: pair.jag,
      segments,
      geo,
      outerLine,
      coreLine,
      outerMat,
      coreMat,
      active: true
    };
  });

  // Volumetric dual crimson-violet afterburner thruster flames!
  const flames = [];
  [-0.58, 0.58].forEach((x) => {
    const plume = createThrusterPlume(0xff2052, 0.28, 2.0);
    plume.position.set(x, 0.32, 2.55);
    group.add(plume);
    flames.push(plume);
  });

  const engineLight = new THREE.PointLight(0xff1e56, 3.6, 13);
  engineLight.position.set(0, 0.65, 2.5);
  group.add(engineLight);

  const stormLight = new THREE.PointLight(0xb86bff, 2.4, 10);
  stormLight.position.set(0, 1.4, 1.2);
  group.add(stormLight);

  group.userData.flames = flames;
  group.userData.tipFlares = tipFlares;
  group.userData.lightningRig = {
    bolts: lightningBolts,
    stormLight,
    timer: 0
  };
  group.scale.setScalar(0.75);
  return group;
}

export function buildPlayerShipMesh(shipId) {
  if (shipId === 'viper') return buildViperMesh();
  if (shipId === 'sovereign') return buildSovereignMesh();
  return buildValkyrieMesh();
}

export function buildWingDroneMesh(color = 0x00f0ff) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), matMetal(0x495a70, 0.82, 0.25));
  group.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 8, 18), matEmissive(color, 2.6));
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), matEmissive(0xffffff, 2.0));
  core.position.z = -0.22;
  group.add(core);
  return group;
}

/**
 * Enemy ships face +Z (towards the player).
 */
export function buildEnemyMesh(type) {
  const group = new THREE.Group();

  const configs = {
    scout:    { primary: 0x62738a, accent: 0xff4757, scale: 0.74 },
    weaver:   { primary: 0x714796, accent: 0xff3bbd, scale: 0.80 },
    striker:  { primary: 0x8a5143, accent: 0xff8c2b, scale: 0.90 },
    kamikaze: { primary: 0x3b1f29, accent: 0xff1e38, scale: 0.78 },
    bomber:   { primary: 0x615540, accent: 0xffb830, scale: 1.18 },
    gunship:  { primary: 0x3a546e, accent: 0xff5a36, scale: 1.15 },
    shielder: { primary: 0x2a667d, accent: 0x00e5ff, scale: 1.08 },
    sniper:   { primary: 0x243a4f, accent: 0x38ff8c, scale: 0.98 },
    elite:    { primary: 0x291a3d, accent: 0xff2975, scale: 1.18 }
  };

  const cfg = configs[type] || configs.scout;
  const hullMat = matArmor(cfg.primary, 0x111620, 0.72, 0.34);
  const darkMat = matMetal(0x1b202b, 0.82, 0.36);
  const glowMat = matEmissive(cfg.accent, 2.5);

  if (type === 'scout' || type === 'weaver') {
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.58, 2.2, 4), hullMat);
    core.rotation.x = Math.PI / 2;
    core.rotation.z = Math.PI / 4;
    group.add(core);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.85), darkMat);
    wings.position.z = -0.25;
    group.add(wings);

    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.58), glowMat);
    eye.position.set(0, 0.2, 0.32);
    group.add(eye);
  } else if (type === 'kamikaze') {
    const dart = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.45, 3), hullMat);
    dart.rotation.x = Math.PI / 2;
    group.add(dart);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), glowMat);
    core.position.set(0, 0.1, -0.35);
    group.add(core);
  } else if (type === 'bomber' || type === 'gunship') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 2.35), hullMat);
    group.add(hull);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.22, 1.15), darkMat);
    wings.position.z = -0.15;
    group.add(wings);
    [-1.2, 1.2].forEach((x) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.45, 8), darkMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(x, -0.12, 0.58);
      group.add(pod);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), glowMat);
      tip.position.set(x, -0.12, 1.3);
      group.add(tip);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.34, 0.88), glowMat);
    bridge.position.set(0, 0.36, 0.15);
    group.add(bridge);
  } else if (type === 'shielder') {
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 1), hullMat);
    body.scale.set(1.2, 0.6, 1.35);
    group.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.08, 8, 20), glowMat);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.2,
        wireframe: true
      })
    );
    group.add(shieldBubble);
    group.userData.shieldBubble = shieldBubble;
  } else if (type === 'sniper') {
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.46, 3.05), hullMat);
    group.add(spine);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 2.45), darkMat);
    railL.position.set(-0.46, 0, 0.72);
    group.add(railL);
    const railR = railL.clone();
    railR.position.x = 0.46;
    group.add(railR);
    const railCore = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 2.35), glowMat);
    railCore.position.set(0, 0.05, 0.78);
    group.add(railCore);
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.78), darkMat);
    wings.position.z = -0.8;
    group.add(wings);
  } else {
    // striker / elite
    const hull = new THREE.Mesh(new THREE.ConeGeometry(0.88, 2.75, 5), hullMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1.15, 0.55, 1.0);
    group.add(hull);
    [-1, 1].forEach((side) => {
      const wing = createExtrudedWing(
        [
          [side * 0.45, -0.7],
          [side * 1.95, -0.15],
          [side * 1.7, 0.98],
          [side * 0.45, 0.5]
        ],
        0.16,
        darkMat
      );
      group.add(wing);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 1.4), glowMat);
      blade.position.set(side * 1.32, 0.05, 0.45);
      group.add(blade);
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), glowMat);
    core.position.set(0, 0.24, 0.15);
    group.add(core);
  }

  group.scale.setScalar(cfg.scale);
  return group;
}

/**
 * MASSIVE UPGRADE: 5 distinct architectural Sector Boss classes with plated metallic armor,
 * glowing energy conduits, rotating reactor rings, side turrets, and ZERO shared-emissive white bug!
 */
export function buildBossMesh(bossDef) {
  const group = new THREE.Group();
  const arch = bossDef.archetype || 'sentinel';
  const pCol = bossDef.primaryColor || 0x455269;
  const gCol = bossDef.glowColor || 0xff2955;

  const primary = matArmor(pCol, 0x10141e, 0.72, 0.32, gCol);
  const secondary = matArmor(new THREE.Color(pCol).multiplyScalar(0.62).getHex(), 0x0a0d14, 0.82, 0.36);
  const dark = matMetal(0x161b26, 0.88, 0.3);
  const glow = matEmissive(gCol, 2.8);
  const coreWhite = matEmissive(0xffffff, 2.2);

  const rotatingParts = [];

  if (arch === 'wraith' || arch === 'archon') {
    // SLEEK CRESCENT PHANTOM CARRIER — sweeping curved scythe wings & orbital plasma ring
    const center = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 1), primary);
    center.scale.set(1.2, 0.55, 1.85);
    group.add(center);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.16, 10, 32), glow);
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
    rotatingParts.push({ mesh: halo, axis: 'z', speed: 1.8 });

    [-1, 1].forEach((side) => {
      const crescent = createExtrudedWing(
        [
          [side * 1.1, -1.6],
          [side * 4.9, -0.35],
          [side * 5.2, 2.55],
          [side * 3.8, 3.25],
          [side * 3.1, 1.35],
          [side * 1.1, 0.8]
        ],
        0.36,
        primary,
        0.05
      );
      group.add(crescent);

      const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 3.1), glow);
      bladeGlow.position.set(side * 4.45, 0.15, 1.45);
      bladeGlow.rotation.y = side * -0.18;
      group.add(bladeGlow);

      const cannonPod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.8, 10), dark);
      cannonPod.rotation.x = Math.PI / 2;
      cannonPod.position.set(side * 2.5, 0.25, 1.65);
      group.add(cannonPod);

      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), glow);
      muzzle.position.set(side * 2.5, 0.25, 2.58);
      group.add(muzzle);
    });
  } else if (arch === 'leviathan' || arch === 'hydra') {
    // COLOSSAL MULTI-TIERED ARMADA FLAGSHIP (Final Sectors 9-10!)
    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.35, 5.2), primary);
    group.add(mainDeck);

    const upperCitadel = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.95, 3.2), secondary);
    upperCitadel.position.set(0, 0.95, -0.5);
    group.add(upperCitadel);

    // Armored forward mandible jaws framing a giant singularity cannon
    [-1, 1].forEach((side) => {
      const jaw = createExtrudedWing(
        [
          [side * 0.95, 1.0],
          [side * 2.1, 1.4],
          [side * 1.55, 4.35],
          [side * 0.72, 3.9]
        ],
        0.55,
        primary,
        0.05
      );
      group.add(jaw);

      const jawGlow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 2.4), glow);
      jawGlow.position.set(side * 0.88, 0.05, 2.75);
      group.add(jawGlow);

      // Huge stepped dreadnought wings with triple weapon batteries
      const megaWing = createExtrudedWing(
        [
          [side * 1.6, -2.2],
          [side * 5.8, -0.9],
          [side * 5.4, 1.6],
          [side * 3.4, 2.4],
          [side * 1.6, 1.9]
        ],
        0.46,
        secondary,
        0.05
      );
      group.add(megaWing);

      const armorRib = createExtrudedWing(
        [
          [side * 1.9, -1.3],
          [side * 4.8, -0.2],
          [side * 4.4, 0.95],
          [side * 1.9, 0.85]
        ],
        0.24,
        primary,
        0.03
      );
      armorRib.position.y = 0.32;
      group.add(armorRib);

      // Outer siege cannon rails
      [3.2, 4.85].forEach((wx) => {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.6, 10), dark);
        rail.rotation.x = Math.PI / 2;
        rail.position.set(side * wx, 0.1, 1.6);
        group.add(rail);

        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.45, 10), glow);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(side * wx, 0.1, 2.95);
        group.add(tip);
      });
    });

    // Triple glowing orbital rings around the central singularity cannon
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.12, 8, 28), glow);
    ringOuter.position.set(0, 0.2, 2.75);
    group.add(ringOuter);
    rotatingParts.push({ mesh: ringOuter, axis: 'z', speed: 2.4 });
  } else if (arch === 'carrier' || arch === 'reaper') {
    // SCYTHE-WINGED EXECUTIONER / HEAVY CRYO CARRIER
    const spine = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 4.8), primary);
    group.add(spine);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 4), secondary);
    beak.rotation.x = Math.PI / 2;
    beak.rotation.z = Math.PI / 4;
    beak.scale.set(1.1, 0.55, 1.0);
    beak.position.z = 3.2;
    group.add(beak);

    [-1, 1].forEach((side) => {
      // Forward-swept predatory reaper wings!
      const wing = createExtrudedWing(
        [
          [side * 1.15, -1.8],
          [side * 4.5, -1.2],
          [side * 4.85, 2.8],
          [side * 3.55, 1.9],
          [side * 1.15, 1.2]
        ],
        0.38,
        primary,
        0.05
      );
      group.add(wing);

      const energyStrip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 3.6), glow);
      energyStrip.position.set(side * 4.25, 0.18, 0.9);
      group.add(energyStrip);

      const hangerBay = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.68, 2.2), dark);
      hangerBay.position.set(side * 2.25, 0.32, 0.2);
      group.add(hangerBay);

      const bayGlow = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.25), glow);
      bayGlow.position.set(side * 2.25, 0.32, 1.35);
      group.add(bayGlow);
    });
  } else {
    // SENTINEL / CRUSHER / HELIOS / BEHEMOTH — Heavy Armored Siege Dreadnought
    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.2, 4.1), primary);
    group.add(mainHull);

    const prow = new THREE.Mesh(new THREE.ConeGeometry(1.65, 2.35, 4), secondary);
    prow.rotation.x = Math.PI / 2;
    prow.rotation.z = Math.PI / 4;
    prow.scale.set(1.2, 0.55, 1.0);
    prow.position.z = 2.85;
    group.add(prow);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 1.85), dark);
    bridge.position.set(0, 0.88, -0.35);
    group.add(bridge);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, 0.28), glow);
    visor.position.set(0, 0.96, 0.58);
    group.add(visor);

    [-1, 1].forEach((side) => {
      const wing = createExtrudedWing(
        [
          [side * 1.3, -1.6],
          [side * 4.7, -0.65],
          [side * 4.35, 1.45],
          [side * 2.65, 2.1],
          [side * 1.3, 1.55]
        ],
        0.42,
        primary,
        0.05
      );
      group.add(wing);

      const outerArmor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 3.45), secondary);
      outerArmor.position.set(side * 3.85, 0.08, 0.78);
      group.add(outerArmor);

      const cannonTip = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.95, 10), glow);
      cannonTip.rotation.x = Math.PI / 2;
      cannonTip.position.set(side * 3.85, 0.08, 2.68);
      group.add(cannonTip);

      const turret = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.52, 1.55), dark);
      turret.position.set(side * 2.15, 0.45, 1.1);
      group.add(turret);

      const turretGlow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), glow);
      turretGlow.position.set(side * 2.15, 0.48, 1.92);
      group.add(turretGlow);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.22), glow);
      strip.position.set(side * 2.45, 0.38, -0.35);
      group.add(strip);
    });
  }

  // Central rotating glowing reactor core (shared hero focal point across all bosses)
  const reactor = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 1), glow);
  reactor.position.set(0, 0.78, 1.25);
  group.add(reactor);

  const reactorInner = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreWhite);
  reactorInner.position.set(0, 0.78, 1.25);
  group.add(reactorInner);

  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.11, 8, 24), glow);
  reactorRing.rotation.x = Math.PI / 2;
  reactorRing.position.set(0, 0.75, 1.25);
  group.add(reactorRing);

  // Rear boss thrusters
  [-1.1, 0, 1.1].forEach((tx) => {
    const tGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.45, 10), glow);
    tGlow.rotation.x = Math.PI / 2;
    tGlow.position.set(tx, 0.05, -2.35);
    group.add(tGlow);
  });

  const bossLight = new THREE.PointLight(gCol, 4.5, 24);
  bossLight.position.set(0, 1.8, 2.2);
  group.add(bossLight);

  group.userData.reactor = reactor;
  group.userData.reactorRing = reactorRing;
  group.userData.rotatingParts = rotatingParts;
  group.userData.bossLight = bossLight;
  group.scale.setScalar((bossDef.scale || 2.6) * 0.56);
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
    missile_pod: 0xff8c1a,
    tesla_coil: 0xc85cff,
    nova_bomb: 0xff3864,
    shield: 0x3b82ff,
    heal: 0x22ff88,
    ult: 0xffd233,
    overdrive: 0xff42c8
  };
  const col = palette[type] || 0x00f0ff;
  const group = new THREE.Group();

  let coreGeo;
  if (type === 'missile_pod') {
    coreGeo = new THREE.ConeGeometry(0.42, 0.95, 6);
  } else if (type === 'nova_bomb') {
    coreGeo = new THREE.IcosahedronGeometry(0.48, 0);
  } else if (type === 'tesla_coil') {
    coreGeo = new THREE.TetrahedronGeometry(0.55, 0);
  } else {
    coreGeo = new THREE.OctahedronGeometry(0.46, 0);
  }

  const core = new THREE.Mesh(coreGeo, matEmissive(col, 2.8));
  group.add(core);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.06, 8, 18),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 })
  );
  group.add(halo);
  group.userData.halo = halo;
  return group;
}
