import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = 2 * Math.PI;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const curve = (points) => new THREE.CatmullRomCurve3(points);

// Each station describes [z, center X, half beam, beltline Y, crown, belly].
// Splining the longitudinal rails keeps the reflections flowing across the coachwork.
function loft(stations, sides = 16, canopy = false) {
  const positions = [], indices = [];
  const steps = (stations.length - 1) * 2;
  const count = canopy ? sides + 1 : sides;
  for (let j = 0; j < count; j++) {
    const a = (canopy ? Math.PI : TAU) * j / sides;
    const rail = curve(stations.map(([z, x, w, y, top, bottom]) =>
      vec(x + w * Math.cos(a), y + (Math.sin(a) >= 0 ? top : bottom) * Math.sin(a), z)));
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

function ellipsoid(x, y, z, w, h, d) {
  return new THREE.SphereGeometry(1, 12, 7).scale(w, h, d).translate(x, y, z);
}

function piping(points, radius, segments = (points.length - 1) * 3) {
  return new THREE.TubeGeometry(curve(points.map(p => vec(...p))), segments, radius, 5, false);
}

function tint(geometry, hex) {
  geometry.deleteAttribute('uv');
  const color = new THREE.Color(hex);
  const rgb = new Float32Array(3 * geometry.attributes.position.count);
  for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return geometry;
}

export function buildLuminaMesh() {
  const ship = new THREE.Group();
  ship.name = 'LUMINA VEIL GT';
  ship.scale.setScalar(0.85);

  const lacquer = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.38, roughness: 0.29, clearcoat: 0.85, clearcoatRoughness: 0.19 });
  // Long, opposing light cards pick out the coachwork even in sectors with no environment map.
  lacquer.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 reflected = reflect(-normalize(vViewPosition), normal);
      float card = 1.0 - smoothstep(0.015, 0.17, abs(reflected.y + 0.16 * reflected.x - 0.46));
      float edge = 1.0 - smoothstep(0.015, 0.10, abs(reflected.y - 0.21 * reflected.x + 0.13));
      outgoingLight += card * vec3(0.59, 0.63, 0.79) + edge * vec3(0.15, 0.24, 0.49);
      #include <opaque_fragment>
    `);
  };
  const alloy = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.37 });
  const satin = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.08, roughness: 0.62 });
  const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const pearl = 0xf1eff0, frost = 0xbacbd8, graphite = 0x192538, carbon = 0x091321;
  const blue = 0x2768ff, ice = 0x92f4ff, skin = 0xffc8ae, hair = 0x211926;
  const batches = new Map();
  function plate(mat, color, geo) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(tint(geo, color));
  }
  function component(name, geo, mat) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    ship.add(mesh);
    return mesh;
  }

  // A low carbon tub, a separate crowned bonnet and an exposed lower splitter.
  plate(alloy, graphite, loft([
    [-4.04,0,.035,-.21,.028,.025], [-3.37,0,.74,-.19,.14,.13], [-2.48,0,1.24,-.15,.21,.26],
    [-1.45,0,1.42,-.12,.27,.34], [-.40,0,1.17,-.09,.26,.34], [.66,0,1.01,-.05,.24,.32],
    [1.60,0,1.12,.01,.29,.34], [2.47,0,1.04,.11,.38,.31], [3.09,0,.64,.24,.24,.18], [3.30,0,.04,.33,.03,.03]
  ]));
  const bonnet = [
    [-4.13,0,.018,-.17,.023,.025], [-3.65,0,.48,-.14,.14,.08], [-3.13,0,.81,-.09,.22,.095],
    [-2.62,0,.93,-.045,.27,.10], [-2.14,0,.87,.01,.27,.11], [-1.80,0,.64,.055,.22,.09], [-1.51,0,.13,.10,.10,.045]
  ];
  plate(lacquer, pearl, loft(bonnet, 24));

  const glazing = [
    [-2.04,0,.035,.224,.023,.025], [-1.65,0,.36,.24,.23,.06], [-1.04,0,.58,.27,.55,.10],
    [-.19,0,.72,.32,.91,.11], [.61,0,.77,.38,1.14,.12], [1.13,0,.71,.46,1.14,.12],
    [1.70,0,.54,.55,.86,.12], [2.10,0,.31,.61,.47,.10], [2.35,0,.035,.67,.04,.025]
  ];
  // The opaque cockpit floor stops at the sill, never at the glass crown.
  plate(satin, carbon, loft(glazing.map(([z,x,w,y,,bottom]) => [z,x,w,y,.016,bottom]), 16));
  // The arena has no reflection map. A grazing-angle coating and a soft studio
  // reflection describe the glass without a transmission pass or hiding the pilot.
  const glass = component('Teardrop windscreen', loft(glazing, 20, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vEye, vSurface;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vEye = -mv.xyz; vSurface = normalMatrix * normal;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec3 vEye, vSurface;
      void main() {
        vec3 n = normalize(vSurface), eye = normalize(vEye);
        float rim = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 2.5);
        vec3 r = reflect(-eye, n);
        float ribbon = (1.0 - smoothstep(0.015, 0.11, abs(r.x + 0.28*r.z - 0.52))) * smoothstep(-0.1, 0.5, r.y);
        gl_FragColor = vec4(mix(vec3(0.05, 0.17, 0.25), vec3(0.52, 0.82, 1.0), max(rim, ribbon)), 0.085 + 0.38*rim + 0.24*ribbon);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  glass.renderOrder = 2;

  for (const s of [-1, 1]) {
    const flank = rows => rows.map(([z,x,w,y,h,b]) => [z,s*x,w,y,h,b]);
    const seam = (points, radius, mat, color) => plate(mat, color, piping(points.map(([x,y,z]) => [s*x,y,z]), radius));

    plate(alloy, 0x687b92, loft(flank([
      [-3.91,.18,.03,-.23,.024,.025], [-3.38,.59,.18,-.19,.07,.075], [-2.53,1.06,.26,-.125,.14,.15],
      [-1.62,1.17,.24,-.05,.17,.24], [-.64,1.18,.20,-.10,.12,.19], [.32,.98,.14,-.14,.10,.14],
      [1.24,1.01,.16,-.08,.15,.13], [2.23,1.04,.21,.085,.19,.13], [2.91,.80,.035,.26,.04,.03]
    ])));
    plate(lacquer, pearl, loft(flank([
      [-3.81,.27,.025,-.12,.024,.021], [-3.27,.70,.17,-.04,.10,.085], [-2.57,1.09,.25,.11,.22,.13],
      [-1.77,1.24,.28,.31,.27,.16], [-1.17,1.25,.28,.34,.23,.14], [-.59,1.12,.21,.29,.15,.12],
      [-.01,.94,.13,.26,.09,.07], [.50,.82,.024,.29,.025,.025]
    ])));
    // Rising rear shoulders sweep around the seat instead of projecting as wings.
    plate(lacquer, pearl, loft(flank([
      [-1.06,.77,.023,.18,.024,.024], [-.55,.87,.15,.18,.12,.12], [.23,.91,.23,.25,.19,.17],
      [.97,.99,.29,.36,.29,.20], [1.68,.98,.34,.47,.38,.23], [2.27,.86,.32,.62,.34,.22],
      [2.83,.65,.24,.67,.22,.18], [3.30,.45,.025,.65,.035,.03]
    ])));
    // Recessed swept DRLs, rocker light and black/chrome glass seal.
    const drl = [[.48,-.076,-3.52],[.73,.042,-3.23],[.96,.16,-2.88],[1.17,.29,-2.53]];
    seam(drl, .047, alloy, carbon);
    seam(drl.map(([x,y,z]) => [x+.010,y+.029,z-.016]), .020, lamps, ice);
    seam([[.40,-.22,-3.61],[.78,-.22,-3.15],[1.22,-.21,-2.47],[1.40,-.23,-1.85]], .026, lamps, blue);
    seam([[1.35,-.28,-.85],[1.15,-.25,-.28],[1.05,-.24,.36],[1.16,-.20,1.01],[1.21,-.10,1.54]], .035, lamps, blue);
    seam([[.94,.32,.08],[1.12,.41,.55],[1.23,.55,1.03],[1.26,.67,1.52]], .015, alloy, 0x697c94);
    const gasket = glazing.map(([z,,w,y]) => [w,y,z]);
    seam(gasket, .052, alloy, graphite);
    seam(gasket.map(([x,y,z]) => [x+.020,y+.027,z]), .018, alloy, 0xcbd8e0);
    plate(satin, 0x2d3b4c, loft(flank([
      [-1.42,.36,.035,.28,.055,.045], [-.90,.45,.074,.32,.094,.07], [-.28,.52,.082,.36,.12,.08],
      [.32,.54,.085,.42,.14,.09], [.90,.50,.096,.51,.17,.11], [1.40,.43,.068,.60,.16,.10], [1.65,.37,.027,.64,.06,.055]
    ]), 12));
    // A tapered crease and two inset extractor slots break up the broad bonnet.
    const crease = bonnet.slice(1,6).map(([z,,w,y,h]) => [.56*w,y+.837*h,z]);
    seam(crease, .013, alloy, 0x9eacb7);
    for (let i = 0; i < 2; i++) {
      const z = -2.50+i*.20, x = .65-i*.025, y = .159+i*.025;
      plate(alloy, graphite, loft(flank([[z-.115,x-.109,.015,y-.008,.010,.012], [z,x,.046,y+.008,.016,.018], [z+.09,x+.052,.010,y,.009,.01]]), 10));
    }
  }

  // A small teal chevron on the crown rather than a printed texture or decal.
  plate(alloy, graphite, piping([[-.084,.073,-3.34],[0,.052,-3.46],[.084,.073,-3.34]], .019, 6));
  plate(lamps, ice, piping([[-.060,.080,-3.34],[0,.064,-3.42],[.060,.080,-3.34]], .009, 6));

  plate(lacquer, frost, loft([
    [1.98,0,.075,.56,.08,.06], [2.31,0,.49,.50,.20,.09], [2.75,0,.72,.49,.19,.12],
    [3.11,0,.59,.49,.12,.14], [3.31,0,.15,.49,.045,.06]
  ]));
  for (let i = 0; i < 4; i++) {
    const z = 2.43 + i*.16, w = .31 + .05*Math.sin(i);
    plate(alloy, carbon, piping([[-w,.649-i*.019,z-.05],[0,.715-i*.022,z],[w,.649-i*.019,z-.05]], .028, 9));
  }
  plate(lamps, ice, piping([[-.68,.51,3.08],[-.44,.47,3.22],[0,.45,3.29],[.44,.47,3.22],[.68,.51,3.08]], .025));

  // Crossed, tapered ribbons keep the hot core visible from above and from either flank.
  const ribbon = new THREE.PlaneGeometry(.94, 1, 1, 18).translate(0, .5, 0).rotateX(Math.PI / 2);
  const jetGeometry = mergeGeometries([ribbon, ribbon.clone().rotateZ(Math.PI / 2)]);
  const nitro = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, throttle: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
    vertexShader: `
      varying vec2 strip;
      void main() {
        strip = uv;
        vec3 p = position;
        float taper = (0.72 + 0.31 * smoothstep(0.0, 0.16, uv.y)) * (1.0 - 0.94 * pow(uv.y, 1.38));
        p.xy *= taper;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying vec2 strip;
      uniform float time, throttle;
      void main() {
        float along = strip.y;
        float across = abs(strip.x * 2.0 - 1.0);
        float flow = along * 44.0 - time * mix(21.0, 39.0, throttle);
        float knot = pow(0.5 + 0.5 * cos(flow + across * 2.7), 4.0);
        float body = 1.0 - smoothstep(0.10, 0.98, across);
        float core = 1.0 - smoothstep(0.045, 0.18 + 0.23 * knot, across);
        float fade = (1.0 - smoothstep(0.28, 1.0, along)) * smoothstep(0.0, 0.025, along);
        vec3 plume = mix(vec3(0.34, 0.028, 1.0), vec3(0.018, 0.43, 1.0), body * body);
        plume = mix(plume, vec3(0.67, 1.0, 1.0), core * (0.91 - 0.53 * along));
        gl_FragColor = vec4(plume, fade * (0.32 * body + 0.50 * core + 0.19 * knot * body) * (0.74 + 0.26 * throttle));
        #include <colorspace_fragment>
      }`
  });
  const jets = [];
  for (const s of [-1, 1]) {
    plate(alloy, graphite, loft([
      [2.18,s*.78,.16,.19,.19,.16], [2.65,s*.70,.28,.17,.23,.25],
      [3.04,s*.62,.34,.16,.26,.28], [3.30,s*.59,.285,.16,.221,.24]
    ]));
    const x = s * .59, y = .16, z = 3.40;
    const nozzle = [[.18,-.42],[.275,-.25],[.333,-.075],[.310,.025],
      [.252,.034],[.223,-.024],[.173,-.16],[0,-.16]];
    plate(alloy, 0x7e96b1, new THREE.LatheGeometry(nozzle.map(([r,d]) => new THREE.Vector2(r,d)), 24)
      .rotateX(Math.PI/2).translate(x,y,z));
    plate(lamps, blue, new THREE.TorusGeometry(.224,.027,6,24).translate(x,y,z-.006));
    plate(lamps, ice, new THREE.TorusGeometry(.185,.016,5,24).translate(x,y,z-.079));
    const jet = component(s < 0 ? 'Port nitro plume' : 'Starboard nitro plume', jetGeometry, nitro);
    jet.position.set(x, y, z-.02);
    jet.rotation.y = s*.055;
    jet.rotation.x = .045;
    jet.renderOrder = 1;
    jets.push(jet);
  }

  // Canted intake bells. The swept vanes sit inside the concave black dish, not on the rim.
  const rotorParts = [];
  for (let i = 0; i < 11; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      .19,-.04,-.065, .72,.09,-.023, .81,.24,-.017, .41,.17,-.042, .20,.065,-.050
    ], 3));
    g.setIndex([0,1,3, 1,2,3, 0,3,4]);
    g.computeVertexNormals();
    rotorParts.push(tint(g.rotateZ(i*TAU/11), i % 4 === 0 ? 0x7797b9 : 0x455872));
  }
  const rotorGeometry = mergeGeometries(rotorParts);
  const rotors = [];
  for (const s of [-1,1]) {
    for (const front of [true,false]) {
      const r = front ? .70 : .51;
      const pivot = new THREE.Group();
      pivot.position.set(s*(front ? 1.55 : 1.28), front ? -.037 : .17, front ? -1.53 : 1.68);
      pivot.quaternion.setFromUnitVectors(vec(0,0,1), vec(s*.91,.39,front ? -.22 : .15).normalize());
      pivot.scale.setScalar(r);
      pivot.updateMatrix();
      const fit = g => g.applyMatrix4(pivot.matrix);
      const profile = [[.02,-.39],[.77,-.38],[.97,-.18],[1,0],[.97,.085],[.86,.10],[.79,.011],[.55,-.10],[.22,-.15],[.015,-.15]];
      plate(alloy, carbon, fit(new THREE.LatheGeometry(profile.map(([x,y]) => new THREE.Vector2(x,y)), 36).rotateX(Math.PI/2)));
      const rim = (radius, gauge, z, arc = TAU, angle = 0) => {
        const segments = Math.max(5, Math.ceil((radius > .4 ? 36 : 18) * arc / TAU));
        return fit(new THREE.TorusGeometry(radius,gauge,5,segments,arc).rotateZ(angle).translate(0,0,z));
      };
      plate(lacquer, frost, rim(.982,.039,.012));
      plate(lamps, blue, rim(.885,.061,.10));
      for (let i = 0; i < 3; i++) plate(lamps, ice, rim(.888,.019,.153,1.23,i*TAU/3+.22));
      plate(alloy, 0xa0b0c2, fit(ellipsoid(0,0,-.007,.215,.215,.098)));
      plate(lamps, blue, rim(.134,.023,.069));
      const rotor = new THREE.Mesh(rotorGeometry, alloy);
      rotor.name = front ? 'Fore induction rotor' : 'Aft induction rotor';
      pivot.add(rotor);
      ship.add(pivot);
      rotors.push(rotor);
    }
  }

  // Reclined bucket seat, Lyra's suit and hands on a compact open yoke.
  const ball = (mat, color, x,y,z,w,h,d) => plate(mat, color, ellipsoid(x,y,z,w,h,d));
  const limb = (mat,color,a,b,width,depth = width) => {
    const v = vec(...b).sub(vec(...a));
    const g = ellipsoid(0,0,0,width,v.length()*.61,depth);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(vec(0,1,0),v.normalize()));
    plate(mat,color,g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2));
  };
  const figure = rows => loft(rows.map(([y,w,z,front,back]) => [y,0,w,-z,front,back]), 18).rotateX(-Math.PI/2);
  plate(satin,graphite,loft([[-1.39,0,.19,.306,.04,.045],[-1.13,0,.39,.335,.11,.06],
    [-.85,0,.47,.365,.18,.074],[-.60,0,.45,.39,.16,.085],[-.49,0,.34,.406,.075,.075]], 14));
  for (const s of [-1,1]) {
    plate(lamps,blue,piping([[s*.12,.513,-.588],[s*.23,.492,-.59],[s*.33,.46,-.58]], .014, 5));
  }
  ball(satin,0x27364b,0,.39,.32,.43,.12,.67);
  plate(satin,0x263145,ellipsoid(0,0,0,.36,.53,.15).rotateX(.32).translate(0,.76,.93));
  ball(satin,carbon,0,1.12,1.07,.23,.20,.11);
  plate(alloy,0xe1e3e5,figure([[.38,.19,.42,.16,.14],[.50,.18,.48,.15,.13],[.66,.218,.56,.17,.14],
    [.81,.27,.62,.178,.15],[.89,.284,.65,.13,.11],[.94,.16,.67,.09,.10]]));
  ball(satin,carbon,0,.933,.66,.151,.055,.115);
  ball(satin,skin,0,.979,.66,.097,.12,.085);
  plate(satin,skin,figure([[.987,.046,.650,.080,.045],[1.025,.105,.66,.130,.082],[1.11,.159,.671,.151,.118],
    [1.20,.173,.683,.150,.14],[1.29,.163,.69,.137,.14],[1.36,.117,.70,.095,.11],[1.39,.04,.71,.041,.045]]));
  plate(satin,skin,figure([[1.09,.012,.512,.016,.035],[1.103,.032,.510,.028,.038],
    [1.119,.022,.514,.034,.035],[1.18,.013,.533,.015,.025]]));
  ball(satin,0xc28382,0,1.057,.521,.039,.011,.012);
  plate(satin,0xb57675,piping([[-.044,1.065,.53],[-.015,1.068,.513],[0,1.065,.511],[.015,1.068,.513],[.044,1.065,.53]], .005));

  const cap = new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI/2);
  const cp = cap.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const ax = cp.getX(i), ay = cp.getY(i), az = cp.getZ(i);
    const u = Math.acos(THREE.MathUtils.clamp(ay,-1,1));
    const phi = Math.atan2(az,ax);
    const a = u*(1.05+.50*Math.sin(phi)+.055*Math.cos(phi*2));
    cp.setXYZ(i,.181*Math.cos(phi)*Math.sin(a),1.193+.227*Math.cos(a),.693+.165*Math.sin(phi)*Math.sin(a));
  }
  cap.computeVertexNormals();
  plate(satin,hair,cap);
  for (const s of [-1,1]) {
    ball(satin,skin,s*.162,1.13,.69,.030,.052,.031);
    ball(lamps,ice,s*.188,1.136,.685,.014,.018,.014);
    ball(satin,0xded5cb,s*.070,1.173,.537,.036,.014,.012);
    ball(satin,0x403f48,s*.068,1.173,.526,.013,.013,.009);
    plate(satin,hair,piping([[s*.037,1.176,.532],[s*.068,1.187,.533],[s*.105,1.180,.553]], .005, 6));
    plate(satin,hair,piping([[s*.032,1.203,.54],[s*.068,1.213,.54],[s*.108,1.205,.555]], .007, 6));
    plate(satin,hair,piping([[s*.153,1.251,.617],[s*.161,1.195,.619],[s*.15,1.119,.632]], .016, 8));
    plate(satin,graphite,piping([[s*.19,.892,.55],[s*.158,.79,.486],[s*.115,.655,.423],[s*.09,.525,.393]], .023, 10));
    limb(alloy,frost,[s*.16,.43,.41],[s*.224,.52,-.25],.108);
    limb(satin,graphite,[s*.224,.52,-.25],[s*.21,.31,-.72],.081);
    ball(satin,carbon,s*.21,.30,-.75,.088,.071,.16);
    limb(alloy,frost,[s*.25,.85,.62],[s*.339,.64,.36],.086);
    limb(alloy,0xd6e0e6,[s*.339,.64,.36],[s*.268,.705,-.014],.068);
    ball(satin,graphite,s*.34,.648,.33,.073,.064,.077);
    ball(alloy,0xe3e6ea,s*.26,.702,-.025,.060,.050,.085);
    ball(satin,graphite,s*.284,.703,.062,.065,.047,.039);
    ball(alloy,frost,s*.222,.718,-.048,.034,.03,.058);
  }
  plate(alloy,0x607a90,piping([[0,.872,.514],[0,.791,.428],[0,.65,.381],[0,.55,.354]], .012));
  plate(lamps,ice,piping([[-.119,.823,.478],[-.085,.817,.461],[-.059,.823,.453]], .009, 5));
  plate(alloy,graphite,piping([[-.27,.764,-.086],[-.265,.656,-.072],[-.165,.61,-.063],[0,.61,-.058],
    [.165,.61,-.063],[.265,.656,-.072],[.27,.764,-.086]], .030));
  ball(alloy,0x758ba6,0,.56,-.12,.15,.105,.21);
  ball(lamps,ice,0,.648,-.151,.082,.021,.063);

  ball(alloy,0x9aaec7,0,1.356,.833,.081,.067,.062);
  const ponytail = component('Lyra / high ponytail', tint(loft([
    [0,0,.053,0,.046,.05], [.11,.014,.089,.048,.072,.07], [.24,.037,.083,.027,.065,.082],
    [.44,.075,.076,-.083,.058,.10], [.66,.093,.058,-.19,.047,.07], [.86,.08,.023,-.24,.02,.033], [.95,.054,.005,-.23,.006,.006]
  ], 12),hair), satin);
  ponytail.position.set(0,1.365,.836);

  // Sparse projected flight director. Open arcs leave her sightline and face unobstructed.
  const glyphs = [];
  for (const [r,start,end] of [[.209,.12,1.36],[.209,1.78,3.03],[.164,.44,1.34],[.164,1.80,2.72]]) {
    glyphs.push(new THREE.TorusGeometry(r,.008,4,15,end-start).rotateZ(start));
  }
  for (let i = -2; i <= 2; i++) {
    glyphs.push(new THREE.BoxGeometry(.036,.008,.008).translate(i*.066,-.020,0));
  }
  glyphs.push(new THREE.BoxGeometry(.07,.011,.009), new THREE.BoxGeometry(.011,.063,.009));
  const hudLight = new THREE.MeshBasicMaterial({color: 0x76f6ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false});
  const hud = component('Lyra / projected flight director',mergeGeometries(glyphs),hudLight);
  hud.position.set(0,.70,-.33);
  hud.rotation.x = -.62;
  hud.renderOrder = 1;

  const wash = new THREE.BufferGeometry();
  const pos = [], colors = [], faces = [];
  for (let i = 0; i < 40; i++) {
    const a = TAU*i/40, j = i*2, k = (j+2)%80;
    pos.push(1.04*Math.cos(a),-.42,2.62*Math.sin(a),1.76*Math.cos(a),-.46,3.20*Math.sin(a));
    colors.push(.004,.12,.68,0,0,0);
    faces.push(j,j+1,k,k,j+1,k+1);
  }
  wash.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  wash.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  wash.setIndex(faces);
  const underglow = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true});
  component('Induction ground effect',wash,underglow);

  for (const [mat, pieces] of batches) {
    component(mat === lacquer ? 'Pearl bodywork' : mat === alloy ? 'Machined trim' : mat === satin ? 'Cockpit / Lyra Vale' : 'Induction lighting', mergeGeometries(pieces), mat);
  }

  let lastElapsed = 0, turbinePhase = 0, throttle = .32;
  ship.userData.updateSystems = (elapsed, ultActive = false, boost = 1.05) => {
    const dt = Math.max(0, elapsed-lastElapsed);
    const target = ultActive ? 1 : THREE.MathUtils.clamp((boost-.65)/1.25, 0, 1);
    throttle = THREE.MathUtils.damp(throttle, target, 11, dt);
    nitro.uniforms.time.value = elapsed;
    nitro.uniforms.throttle.value = throttle;
    for (let i = 0; i < jets.length; i++) {
      const flicker = .96+.04*Math.sin(elapsed*29+i*1.9);
      const width = .92+.33*throttle;
      jets[i].scale.set(width, width, (1.4+3.9*throttle)*flicker);
    }
    const scan = Math.sin(elapsed*2.1), pulse = .5+.5*Math.sin(elapsed*(ultActive ? 5.2 : 2.1));
    turbinePhase += dt*(1.2+5.6*throttle);
    lastElapsed = elapsed;
    for (let i = 0; i < rotors.length; i++) {
      rotors[i].rotation.z = (i < 2 ? 1 : -1)*(i%2 ? 1.22 : 1)*turbinePhase;
    }
    ponytail.rotation.y = .08*scan + (ultActive ? .075*Math.sin(elapsed*6.8) : 0);
    ponytail.rotation.x = .032*Math.cos(elapsed*2.1) - (ultActive ? .12 : 0);
    hud.position.y = .70+.018*scan+(ultActive ? .056 : 0);
    hud.rotation.z = .075*scan;
    hud.scale.setScalar(ultActive ? 1.23 : 1);
    hudLight.opacity = .62+.18*pulse+(ultActive ? .18 : 0);
    underglow.opacity = (ultActive ? .65 : .26)+.10*pulse;
  };
  ship.userData.updateSystems(0);
  return ship;
}
