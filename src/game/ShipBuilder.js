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
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -depth / 2, 0);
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
 * Ship 1: AEGIS VALKYRIE MK-I (High-fidelity 3D build faithfully matching uploaded_media_0)
 * - Light gunmetal/titanium paneled angular hull with charcoal structural core
 * - Twin dramatic forward armored fork-prongs with recessed glowing electric-blue engine vents & cyan prong tips
 * - Recessed angular cockpit glowing blue inside with twin crimson nose sensors
 * - Twin dorsal angled vertical stabilizer fins + rear secondary core pod
 * - Multi-layered swept delta wings with outer structural frame braces, square cyan shoulder vents,
 *   crimson wingtip nav bars, underwing twin rotary cannons, and dual volumetric plasma thrusters!
 */
export function buildValkyrieMesh() {
  const group = new THREE.Group();

  const lightArmor = matArmor(0xb4bcc8, 0x3a4352, 0.58, 0.36);
  const midArmor = matArmor(0x697485, 0x222833, 0.72, 0.34);
  const darkFrame = matArmor(0x232934, 0x0e1118, 0.82, 0.4);
  const darkMetal = matMetal(0x181d26, 0.88, 0.32);
  const cyanGlow = matEmissive(0x18c8ff, 2.8);
  const deepBlueGlow = matEmissive(0x0088ff, 2.5);
  const redLight = matEmissive(0xff2644, 2.8);
  const cockpitGlass = matGlass(0x0c2c4d, 0x18a8ff, 0.85);

  // Sculpted central fuselage armored core
  const coreHull = createExtrudedWing(
    [
      [-0.64, -1.35],
      [0.64, -1.35],
      [0.78, 1.85],
      [-0.78, 1.85]
    ],
    0.58,
    lightArmor,
    0.05
  );
  coreHull.position.set(0, 0.06, 0.2);
  group.add(coreHull);

  // Forward tapered armored nose beak
  const noseUpper = createExtrudedWing(
    [
      [-0.48, -1.1],
      [0.48, -1.1],
      [0.24, -2.95],
      [-0.24, -2.95]
    ],
    0.34,
    lightArmor,
    0.04
  );
  noseUpper.position.set(0, 0.04, 0);
  group.add(noseUpper);

  // Dark inner mechanical chassis frame beneath nose
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.32, 3.15), darkMetal);
  chassis.position.set(0, -0.14, 0.05);
  group.add(chassis);

  // Recessed blue-illuminated cockpit canopy with dark armored frame ribs
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 1.48), cockpitGlass);
  canopy.position.set(0, 0.28, -1.78);
  canopy.rotation.x = 0.14;
  group.add(canopy);

  // Cockpit frame bars
  [-0.29, 0, 0.29].forEach((x) => {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.36, 1.48), darkMetal);
    rib.position.set(x, 0.3, -1.78);
    rib.rotation.x = 0.14;
    group.add(rib);
  });

  // Glowing holographic dashboard glow visible inside cockpit
  const consoleGlow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.55), cyanGlow);
  consoleGlow.position.set(0, 0.2, -1.95);
  group.add(consoleGlow);

  // Iconic twin crimson sensor lights right at the nose front of cockpit
  [-0.14, 0.14].forEach((x) => {
    const sensor = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.22), redLight);
    sensor.position.set(x, 0.19, -2.62);
    group.add(sensor);
  });

  // Stepped armored dorsal spine + rear auxiliary cockpit/reactor dome (from image 1)
  const dorsalRidge = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 2.05), darkFrame);
  dorsalRidge.position.set(0, 0.42, 0.05);
  group.add(dorsalRidge);

  const spineCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 1.45), lightArmor);
  spineCap.position.set(0, 0.58, -0.1);
  group.add(spineCap);

  const rearDome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.95, 8), cockpitGlass);
  rearDome.rotation.x = Math.PI / 2;
  rearDome.position.set(0, 0.46, 1.15);
  group.add(rearDome);

  // Symmetrical left & right heavy armor architecture
  [-1, 1].forEach((side) => {
    // 1. ICONIC FORWARD ARMORED FORK-PRONGS (heavy beveled plates flanking the cockpit)
    const prongMain = createExtrudedWing(
      [
        [side * 0.64, -0.05],
        [side * 1.24, -0.45],
        [side * 1.02, -3.05],
        [side * 0.62, -2.72]
      ],
      0.34,
      lightArmor,
      0.045
    );
    prongMain.position.set(0, -0.02, 0);
    group.add(prongMain);

    // Dark recessed accent stripe on top of each prong
    const prongTrim = createExtrudedWing(
      [
        [side * 0.74, -0.35],
        [side * 1.06, -0.65],
        [side * 0.94, -2.35],
        [side * 0.74, -2.18]
      ],
      0.08,
      darkFrame,
      0.015
    );
    prongTrim.position.set(0, 0.18, 0);
    group.add(prongTrim);

    // Electric-blue glowing thruster/intake gills recessed between prong & cockpit (exact signature detail!)
    for (let g = 0; g < 4; g++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.22), deepBlueGlow);
      gill.position.set(side * 0.54, 0.0, -0.82 - g * 0.34);
      group.add(gill);
    }

    // Cyan LED tip bar on the very nose of each fork-prong
    const prongTip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.24), cyanGlow);
    prongTip.position.set(side * 0.84, 0.0, -2.98);
    group.add(prongTip);

    // Shoulder intake boxes behind prongs
    const shoulderIntake = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.78), darkFrame);
    shoulderIntake.position.set(side * 0.74, 0.3, -0.32);
    group.add(shoulderIntake);

    // 2. MAIN HEAVY SWEPT-DELTA WING PLATFORM
    const wingBase = createExtrudedWing(
      [
        [side * 0.66, -0.35],
        [side * 3.15, 0.68],
        [side * 3.35, 1.38],
        [side * 2.25, 1.82],
        [side * 0.66, 1.85]
      ],
      0.22,
      midArmor,
      0.04
    );
    wingBase.position.set(0, -0.04, 0);
    group.add(wingBase);

    // Stepped upper light-titanium armor wing plate
    const wingPlate = createExtrudedWing(
      [
        [side * 0.82, -0.02],
        [side * 2.55, 0.78],
        [side * 2.38, 1.36],
        [side * 0.82, 1.38]
      ],
      0.16,
      lightArmor,
      0.03
    );
    wingPlate.position.set(0, 0.12, 0);
    group.add(wingPlate);

    // Signature outer structural wingtip guard-brace strut (open armored frame from image 1!)
    const braceStrut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 1.55), darkFrame);
    braceStrut.position.set(side * 3.05, 0.04, 1.25);
    braceStrut.rotation.y = side * 0.35;
    group.add(braceStrut);

    // Glowing square blue wing-top vents (matches image 1's iconic blue glow squares!)
    const wingVentOuter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.24), cyanGlow);
    wingVentOuter.position.set(side * 2.1, 0.22, 0.92);
    group.add(wingVentOuter);

    const wingVentRear = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.34), deepBlueGlow);
    wingVentRear.position.set(side * 1.15, 0.32, 1.52);
    group.add(wingVentRear);

    // Crimson red & electric cyan navigation strips along wingtips
    const redEdge = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.14), redLight);
    redEdge.position.set(side * 2.95, 0.06, 1.58);
    redEdge.rotation.y = side * -0.35;
    group.add(redEdge);

    const tipCyan = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.38), cyanGlow);
    tipCyan.position.set(side * 3.28, 0.04, 1.02);
    group.add(tipCyan);

    // 3. ANGLED DORSAL VERTICAL STABILIZER FINS (large swept dark-alloy fins)
    const fin = createExtrudedWing(
      [
        [0, 0],
        [0, 1.35],
        [0.92, 0.95],
        [0.85, 0.18]
      ],
      0.11,
      darkFrame,
      0.02
    );
    fin.rotation.z = Math.PI / 2 + side * -0.35;
    fin.rotation.y = side * -0.08;
    fin.position.set(side * 0.86, 0.25, 0.38);
    group.add(fin);

    // Secondary outer mini tail-fin
    const miniFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.72), midArmor);
    miniFin.position.set(side * 1.72, 0.34, 1.48);
    miniFin.rotation.z = side * -0.25;
    group.add(miniFin);

    // 4. UNDERWING TWIN ROTARY AUTOCANNON PODS
    [-0.12, 0.12].forEach((bOff) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 1.2, 8), darkMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(side * (1.72 + bOff), -0.2, 0.05);
      group.add(barrel);
    });

    // 5. REAR ARMORED THRUSTER HOUSINGS
    const nozzleOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.65, 12), darkMetal);
    nozzleOuter.rotation.x = Math.PI / 2;
    nozzleOuter.position.set(side * 0.56, 0.04, 2.2);
    group.add(nozzleOuter);

    const nozzleGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), cyanGlow);
    nozzleGlow.rotation.x = Math.PI / 2;
    nozzleGlow.position.set(side * 0.56, 0.04, 2.48);
    group.add(nozzleGlow);
  });

  // Volumetric dual plasma thruster flames
  const flames = [];
  [-0.56, 0.56].forEach((x) => {
    const plume = createThrusterPlume(0x28d6ff, 0.25, 1.7);
    plume.position.set(x, 0.04, 2.48);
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
 * Ship 2: PHANTOM VIPER-X (High-fidelity 3D build faithfully matching uploaded_media_1)
 * - Ultra-sleek dark obsidian/gunmetal sculpted stealth fuselage with sharp needle nose
 * - Glossy elongated dark teardrop canopy with metallic ridge trim
 * - Sculpted curved stealth wings flowing into bulky outboard contoured engine nacelles
 * - Signature twin forward-protruding glowing electric-cyan Plasma Lance Cannons with glowing muzzle rings!
 * - Crisp glowing cyan LED trim lines tracing fuselage chines, wings, and intakes
 */
export function buildViperMesh() {
  const group = new THREE.Group();

  const obsidianArmor = matArmor(0x243044, 0x0b1018, 0.84, 0.24);
  const slateArmor = matArmor(0x475c78, 0x16202e, 0.8, 0.26);
  const darkAlloy = matMetal(0x121822, 0.9, 0.22);
  const cyanPlasma = matEmissive(0x00f6ff, 3.2);
  const iceGlow = matEmissive(0x24a8ff, 2.4);
  const canopyGlass = matGlass(0x091628, 0x0d558a, 0.55);

  // Razor-sharp sculpted central stealth fuselage
  const fuseCore = createExtrudedWing(
    [
      [0, -3.35],
      [0.72, -0.75],
      [0.86, 1.65],
      [-0.86, 1.65],
      [-0.72, -0.75]
    ],
    0.42,
    obsidianArmor,
    0.06
  );
  fuseCore.position.set(0, 0.02, 0.05);
  group.add(fuseCore);

  // Raised contoured metallic nose ridge
  const noseSpine = createExtrudedWing(
    [
      [0, -3.2],
      [0.36, -1.1],
      [0.52, 1.45],
      [-0.52, 1.45],
      [-0.36, -1.1]
    ],
    0.24,
    slateArmor,
    0.04
  );
  noseSpine.position.set(0, 0.22, 0.05);
  group.add(noseSpine);

  // Iconic elongated sculpted teardrop dark-tinted stealth canopy
  const canopyGeo = new THREE.SphereGeometry(0.58, 20, 14);
  canopyGeo.scale(0.86, 0.58, 2.38);
  const canopy = new THREE.Mesh(canopyGeo, canopyGlass);
  canopy.position.set(0, 0.34, -0.35);
  group.add(canopy);

  // Sleek metallic canopy arch frame behind cockpit
  const arch = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.38, 0.95), slateArmor);
  arch.position.set(0, 0.38, 1.05);
  group.add(arch);

  // Glowing cyan chine trim along nose flanks (matches image 2!)
  [-1, 1].forEach((side) => {
    const chineLine = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 2.25), cyanPlasma);
    chineLine.position.set(side * 0.56, 0.16, -1.35);
    chineLine.rotation.y = side * 0.22;
    group.add(chineLine);

    const intakeLight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.08), cyanPlasma);
    intakeLight.position.set(side * 0.72, 0.08, -0.45);
    intakeLight.rotation.y = side * -0.4;
    group.add(intakeLight);

    // 1. SCULPTED SWEPT STEALTH WINGS
    const wingMain = createExtrudedWing(
      [
        [side * 0.56, -0.95],
        [side * 2.45, 0.18],
        [side * 3.05, 1.05],
        [side * 2.1, 1.65],
        [side * 0.56, 1.55]
      ],
      0.2,
      obsidianArmor,
      0.045
    );
    wingMain.position.set(0, -0.02, 0);
    group.add(wingMain);

    // Specular slate top wing contour plate
    const wingContour = createExtrudedWing(
      [
        [side * 0.75, -0.3],
        [side * 2.22, 0.45],
        [side * 1.92, 1.15],
        [side * 0.75, 1.05]
      ],
      0.12,
      slateArmor,
      0.03
    );
    wingContour.position.set(0, 0.12, 0);
    group.add(wingContour);

    // Bright cyan neon LED wing accent strip
    const wingLed = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.05, 0.065), cyanPlasma);
    wingLed.position.set(side * 1.48, 0.19, 0.42);
    wingLed.rotation.y = side * -0.48;
    group.add(wingLed);

    // 2. CONTOURED OUTBOARD ENGINE NACELLE PODS (exact heavy rounded-angular pods on image 2!)
    const podBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 1.88), slateArmor);
    podBody.position.set(side * 2.48, 0.18, 0.92);
    podBody.rotation.z = side * -0.14;
    group.add(podBody);

    const podCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 1.6), obsidianArmor);
    podCap.position.set(side * 2.48, 0.44, 0.98);
    podCap.rotation.z = side * -0.14;
    group.add(podCap);

    const podIntake = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.24), darkAlloy);
    podIntake.position.set(side * 2.48, 0.18, -0.04);
    group.add(podIntake);

    const podLed = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), iceGlow);
    podLed.position.set(side * 2.48, 0.28, -0.12);
    group.add(podLed);

    // 3. ICONIC PROTRUDING GLOWING CYAN PLASMA LANCE CANNONS (the hero visual of image 2!)
    const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.85, 12), darkAlloy);
    turretBase.rotation.x = Math.PI / 2;
    turretBase.position.set(side * 2.05, -0.06, -0.12);
    group.add(turretBase);

    // Concentric glowing plasma collar rings around cannon root
    [-0.45, -0.68].forEach((zOff) => {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.045, 8, 16), cyanPlasma);
      collar.position.set(side * 2.05, -0.06, zOff);
      group.add(collar);
    });

    // Inner bright core barrel + outer translucent glowing energy sheath!
    const lanceCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.12, 1.75, 12),
      new THREE.MeshBasicMaterial({ color: 0xd9ffff })
    );
    lanceCore.rotation.x = Math.PI / 2;
    lanceCore.position.set(side * 2.05, -0.06, -1.35);
    group.add(lanceCore);

    const lanceAura = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 1.82, 12),
      new THREE.MeshBasicMaterial({
        color: 0x00eaff,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    lanceAura.rotation.x = Math.PI / 2;
    lanceAura.position.set(side * 2.05, -0.06, -1.35);
    group.add(lanceAura);

    // Swept dorsal stealth tail fins
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.62, 1.02), darkAlloy);
    tailFin.position.set(side * 0.72, 0.45, 1.25);
    tailFin.rotation.z = side * -0.3;
    group.add(tailFin);

    // Twin main + outboard rear thruster nozzles
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.52, 12), darkAlloy);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(side * 0.48, 0.06, 2.02);
    group.add(nozzle);

    const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 16), cyanPlasma);
    nozzleRing.position.set(side * 0.48, 0.06, 2.26);
    group.add(nozzleRing);
  });

  // Volumetric dual main flames + outboard pod micro-flames!
  const flames = [];
  [-0.48, 0.48].forEach((x) => {
    const plume = createThrusterPlume(0x00f6ff, 0.23, 1.85);
    plume.position.set(x, 0.06, 2.26);
    group.add(plume);
    flames.push(plume);
  });
  [-2.48, 2.48].forEach((x) => {
    const miniPlume = createThrusterPlume(0x28b8ff, 0.14, 1.15);
    miniPlume.position.set(x, 0.16, 1.9);
    group.add(miniPlume);
    flames.push(miniPlume);
  });

  const engineLight = new THREE.PointLight(0x00f2ff, 3.2, 11);
  engineLight.position.set(0, 0.35, 2.5);
  group.add(engineLight);

  group.userData.flames = flames;
  group.scale.setScalar(0.76);
  return group;
}

export function buildPlayerShipMesh(shipId) {
  if (shipId === 'viper') return buildViperMesh();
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
