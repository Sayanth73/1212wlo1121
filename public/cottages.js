import * as THREE from 'three';

// The whole village shares a single box geometry. Color is stored per
// instance so every cottage may have its own timber, plaster and roof tiles.
const geometry = new THREE.BoxGeometry(1, 1, 1);
const color = value => new THREE.Color(value);
const colors = {
  foundation: 0x797970, mortar: 0x9c9683, plaster: 0xdcc7a4,
  plasterShade: 0xc7ae89, timber: 0x43312a, timberLight: 0x80583d,
  timberHighlight: 0xa8794d, roof: 0x614438, roofShade: 0x422e2e,
  plasterWear: 0xb79d7a, slate: 0x565458, moss: 0x46513b,
  roofLight: 0x8c5d43, door: 0x4b342c, metal: 0x333936,
  brass: 0xe1aa65, glass: 0xffcd78, warmGlass: 0xffe6a4,
  foliage: 0x3d6845, foliageLight: 0x5f8d55,
  flower: 0xffdfb6, berries: 0xc46e4f, cloth: 0x7d4e48,
  snow: 0xf4f0e3,
  amber: 0xffae51, honey: 0xffc76e, beam: 0x9a4423, oak: 0x6d3020,
  curtain: 0xb64027, velvet: 0x792632, teal: 0x36555a, clay: 0xcc5927,
  embers: 0xff7015, flame: 0xffed94, soot: 0x391c22,
};
const palettes = {
  bois: {},
  automne: {
    foliage: 0xa34b36, foliageLight: 0xe0a34c,
    flower: 0xffd387, berries: 0x8c4745,
    roof: 0x985143, roofShade: 0x683c43, roofLight: 0xb57d4d,
    cloth: 0x4e6676, plaster: 0xe5c8a1,
    plasterWear: 0xbc8b68, slate: 0x64545a, moss: 0x7b5934,
  },
  neige: {
    foliage: 0x506c64, foliageLight: 0x83a2a0,
    roof: 0x665550, roofLight: 0x8e7871,
    plaster: 0xdfd5c3, plasterShade: 0xcac2b7,
    foundation: 0x8d9797, mortar: 0xa5afad,
    plasterWear: 0xb7b5aa, slate: 0x6a6569, moss: 0x7b887f,
  },
};

// A fixed spatial order independent of seating, roles and game events.
export function windowLight(index, dread) {
  const start = .02 + ((index * 5 + 3) % 9) * .105;
  return 1 - THREE.MathUtils.smoothstep(dread, start, start + .13);
}

export function buildCottages({scene, houseAngles}) {
  const parts = {structure: [], lantern: [], roofSnow: [], panes: []};
  const worldMatrix = new THREE.Matrix4();
  const localMatrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const chimneyBases = [];
  const fronts = [];

  for (let index = 0; index < houseAngles.length; index++) {
    const [x, z, , size = 1, variant = 0] = houseAngles[index];
    const angle = Math.atan2(x, z);
    worldMatrix.compose(new THREE.Vector3(x, 0, z),
      new THREE.Quaternion().setFromAxisAngle(yAxis, angle),
      new THREE.Vector3(size, size, size));
    const width = 4.0 + variant * .35;
    fronts.push({matrix: worldMatrix.clone(), offset: width * .34});
    const depth = 4.5;
    const front = -depth / 2;

    const box = (shade, bx, by, bz, w, h, d, turn = 0, group = 'structure') => {
      position.set(bx, by, bz);
      rotation.setFromAxisAngle(zAxis, turn);
      scale.set(w, h, d);
      localMatrix.compose(position, rotation, scale);
      parts[group].push({
        matrix: worldMatrix.clone().multiply(localMatrix), shade, index,
      });
    };
    const trim = (bx, by, bz, w, h, d) => box('timber', bx, by, bz, w, h, d);
    const details = index % 4;
    const roofAccent = ['roofShade', 'slate', 'roof', 'roofLight'][details];

    // Walls and lower course have enough relief for readable contact shadows.
    box('foundation', 0, .34, 0, width + .65, .68, depth + .55);
    box('mortar', 0, .70, 0, width + .48, .15, depth + .38);
    box(index % 3 === 0 ? 'plasterShade' : 'plaster', 0, 2.32, 0,
      width, 3.24, depth);
    for (const side of [-1, 1]) {
      trim(side * (width / 2 - .1), 2.42, front - .08, .23, 3.44, .25);
      trim(side * (width / 2 - .1), 2.42, -front + .08, .23, 3.44, .25);
      trim(side * (width / 2 + .03), 2.42, 0, .20, 3.44, .2);
    }
    for (const y of [.92, 3.84]) {
      box('timberLight', 0, y, front - .14, width + .22, .22, .22);
      box('timberLight', 0, y, -front + .14, width + .22, .22, .22);
      box('timberLight', -width / 2 - .14, y, 0, .22, .22, depth + .16);
      box('timberLight', width / 2 + .14, y, 0, .22, .22, depth + .16);
    }
    // True diagonal half-timbering is built with small rotated beams.
    for (const side of [-1, 1]) {
      box('timber', side * (width / 2 - .47), 3.43, front - .18,
        .16, .84, .18, side * .72);
      box('timber', side * (width / 2 - .47), 1.48, -front + .18,
        .16, 1.03, .18, side * -.53);
      // Corner blocks and side-wall braces make the house readable in profile.
      for (const wallZ of [-1.34, 1.34]) {
        box('timberLight', side * (width / 2 + .10), 2.48, wallZ,
          .16, 2.72, .15);
        box('timber', side * (width / 2 + .14), 1.55, wallZ + .34,
          .08, .91, .13, side * .41);
      }
      box('plasterWear', side * (width / 2 - .24), 1.05,
        front - .025, .46, .13, .08);
    }
    // A staggered row of shallow stones breaks the flat foundation silhouette.
    for (let course = 0; course < 5; course++) {
      const bx = (course - 2) * width / 5;
      box(course % 2 ? 'mortar' : 'foundation', bx, .48,
        front - .33, width / 6, .12, .07);
    }

    // The doorway gets a stepped stone approach, carved lintel and latch.
    box('foundation', 0, .14, front - 1.05, 2.04, .28, .60);
    box('mortar', 0, .25, front - .57, 1.68, .37, .48);
    box('timber', 0, 1.43, front - .17, 1.47, 2.43, .31);
    box('door', 0, 1.43, front - .35, 1.13, 2.14, .17);
    for (const bx of [-.38, -.02, .34]) box('timberLight', bx, 1.43, front - .46,
      .055, 1.82, .04);
    box('brass', .43, 1.42, front - .53, .085, .11, .055, 0, 'lantern');
    box('timberHighlight', 0, 2.72, front - .36, 1.74, .25, .34);
    box('roofShade', 0, 2.79, front - .73, 1.63, .15, .61);
    box('timberLight', 0, 3.03, front - .25, 1.85, .12, .22);

    // Two bright windows, small panes and heavy sills remain visible at night.
    for (const side of [-1, 1]) {
      const wx = side * width * .34;
      // The jambs enclose a shallow room. Each prop shares the pane batch
      // and darkens with the house, without a light or texture per window.
      for (const edge of [-1, 1]) {
        trim(wx + edge * .42, 2.53, front - .23, .14, 1.15, .46);
        trim(wx, 2.53 + edge * .5, front - .23, .70, .15, .46);
      }
      const room = (shade, x, y, z, w, h, d) =>
        box(shade, wx + x * side, 2.53 + y, front - z, w, h, d, 0, 'panes');
      const hearth = side === (index % 2 ? 1 : -1);
      room(hearth ? 'amber' : 'honey', 0, 0, .025, .70, .85, .04);
      room('beam', 0, .37, .08, .70, .09, .065);
      room('oak', 0, -.36, .13, .70, .13, .17);
      if (hearth) {
        room('beam', .06, -.14, .10, .48, .33, .10);
        room('soot', .06, -.165, .16, .35, .26, .04);
        room('oak', .06, .035, .14, .55, .06, .15);
        room('embers', .06, -.24, .195, .30, .11, .05);
        room('flame', .12, -.17, .21, .08, .20, .05);
        room('flame', .025, -.205, .21, .075, .13, .05);
        room('clay', -.13, .13, .11, .09, .13, .08);
      } else {
        room('oak', 0, -.19, .17, .70, .075, .16);
        room('beam', -.17, -.065, .16, .07, .175, .07);
        room('flame', -.17, .08, .16, .05, .10, .05);
        room('clay', .16, -.08, .15, .15, .14, .12);
        room('oak', .16, .025, .15, .08, .07, .07);
        room('oak', .15, .17, .095, .40, .05, .095);
        for (let j = 0; j < 3; j++)
          room(['velvet','teal','clay'][j], .085 + j * .064, .25, .09, .055, .11, .08);
      }
      const fabric = ['curtain', 'velvet', 'teal'][index % 3];
      for (const edge of [-1, 1]) {
        room(fabric, edge * .32, 0, .34, .06, .85, .065);
        room(fabric, edge * .27, .26, .34, .045, .33, .055);
        room('honey', edge * .31, -.04, .345, .08, .04, .08);
      }
      box('timber', wx, 2.53, front - .48, .065, .91, .055);
      box('timber', wx, 2.53, front - .49, .77, .06, .055);
      // Hinged shutters frame each pane without covering the lamp halo.
      for (const hinge of [-1, 1]) {
        const shutterX = wx + hinge * .56;
        box('timberLight', shutterX, 2.54, front - .43,
          .27, 1.00, .11);
        for (const slatY of [2.21, 2.48, 2.75])
          box(roofAccent, shutterX, slatY, front - .51,
            .23, .04, .045);
        box('metal', wx + hinge * .45, 2.53, front - .56,
          .045, .32, .045);
      }
      box('timberHighlight', wx, 3.16, front - .40, 1.28, .13, .24);
      box('timberHighlight', wx, 1.96, front - .47, 1.13, .15, .34);
      box('timber', wx, 1.83, front - .60, .97, .23, .42);
      box('foliage', wx, 1.96, front - .62, 1.04, .22, .36);
      for (let flower = 0; flower < 4; flower++) {
        box(flower % 2 ? 'flower' : 'berries', wx + (flower - 1.5) * .24,
          2.09 + flower % 2 * .08, front - .66, .12, .14, .13);
      }
      box('timber', wx, 2.43, -front + .23, .91, 1.10, .18);
      box('glass', wx, 2.46, -front + .35, .65, .79, .06, 0, 'panes');
    }

    // A graded shingle roof gives each silhouette a distinct gable.
    const roofColor = details === 1 ? 'roofShade' : details === 3 ? 'roofLight' : 'roof';
    for (let row = 0; row < 7; row++) {
      const half = width / 2 + .68 - row * .335;
      const y = 4.10 + row * .48;
      if (half <= .09) break;
      for (const side of [-1, 1]) {
        const bx = side * Math.max(.11, half - .37);
        box(row % 3 === 0 ? 'roofLight' : roofColor, bx, y, 0,
          .72, .48, depth + 1.18);
        // Thin repeated edges read as shingles without covering the wall.
        for (let tile = -2; tile <= 2; tile++) {
          const offset = tile * (depth + 1.11) / 5;
          box(row % 2 ? 'roofShade' : 'roofLight', bx, y + .21,
            offset, .80, .085, .88);
        }
        box('snow', bx, y + .27, 0, .7, .12, depth + 1.08, 0, 'roofSnow');
      }
      box('timberLight',0,y,0,Math.max(.18,2*half-.82),.49,depth+.8);
      box('timber', 0, y - .08, front - .61, 2 * half + .20, .15, .13);
    }
    // Roof ridges and a different patched row give each gable a character.
    box(roofAccent, 0, 7.54, 0, .37, .14, depth + 1.43);
    for (const side of [-1, 1])
      box(details === 2 ? 'moss' : roofAccent,
        side * (width / 2 + .31), 4.27, 0,
        .25, .12, depth + 1.27);
    box('timberHighlight', 0, 7.31, 0, .52, .25, depth + 1.30);

    // Carved gable, miniature upper room and individual chimney location.
    box('timber', 0, 5.18, front - .56, .70, .83, .14);
    box('glass', 0, 5.18, front - .65, .40, .47, .06, 0, 'panes');
    box('timberLight', 0, 4.67, front - .63, 1.49, .14, .22);
    for (const side of [-1, 1]) box('timberHighlight', side * .54,
      5.30, front - .60, .16, 1.32, .16, side * -.63);
    const chimneyX = width * .31;
    box('foundation', chimneyX, 6.91, .8, .72, 2.30, .72);
    box('mortar', chimneyX, 8.10, .8, .96, .19, .96);
    box('roofShade', chimneyX, 8.20, .8, .51, .08, .51);
    chimneyBases.push([
      x + chimneyX * size * Math.cos(angle) + .8 * size * Math.sin(angle),
      8.33 * size,
      z - chimneyX * size * Math.sin(angle) + .8 * size * Math.cos(angle),
    ]);

    // Distinct small touches at the footprint of each cottage.
    for (const side of [-1, 1]) {
      box('foundation', side * (width / 2 + .46), .38, front - .38,
        .55, .45, .61);
      box('foliage', side * (width / 2 + .44), .73, front - .36,
        .83, .43, .80);
      box('foliageLight', side * (width / 2 + .49), 1.02,
        front - .36, .54, .33, .55);
      box('flower', side * (width / 2 + .57), 1.24,
        front - .49, .14, .16, .15);
    }
    if (details === 0) {
      box('timber', -width / 2 - .53, .56, .36, .58, 1.02, 1.5);
      for (let row = 0; row < 3; row++) box('timberHighlight',
        -width / 2 - .53, .49 + row * .28, .36,
        .72, .075, 1.63);
    } else if (details === 1) {
      box('timber', width / 2 + .23, 1.11, -1.03, .50, .36, .53);
      box('cloth', width / 2 + .25, .76, -1.03, .57, .15, .63);
    } else if (details === 2) {
      box('timber', -width / 2 - .44, 2.12, front - .07, .61, .50, .15);
      box('brass', -width / 2 - .44, 2.12, front - .18,
        .46, .32, .07, 0, 'lantern');
    } else {
      box('roofShade', -width / 2 - .14, 4.05, front - .58,
        .41, .18, .68);
      box('timber', -width / 2 - .14, 3.81, front - .81,
        .14, .46, .15);
    }
    // Porch lanterns make the house edges legible in the dark.
    for (const side of [-1, 1]) {
      const lx = side * (width / 2 + .20);
      box('timber', lx, 3.61, front - .72, .10, .11, .90);
      box('metal', lx, 3.20, front - 1.04, .39, .13, .35);
      box('warmGlass', lx, 3.01, front - 1.04,
        .30, .33, .27, 0, 'lantern');
      box('metal', lx, 2.80, front - 1.04, .42, .11, .38);
    }
  }

  const opaqueMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: .88, metalness: .025,
  });
  const litMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: .45,
    emissive: 0xffaa51, emissiveIntensity: .34,
  });
  const snowMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: .97,
  });
  const paneMaterial = new THREE.MeshBasicMaterial();
  const meshes = {};
  for (const [key, instances] of Object.entries(parts)) {
    if (!instances.length) continue;
    const material = key === 'panes' ? paneMaterial : key === 'lantern' ? litMaterial : key === 'roofSnow' ? snowMaterial : opaqueMaterial;
    const mesh = new THREE.InstancedMesh(geometry, material, instances.length);
    mesh.castShadow = key === 'structure';
    mesh.receiveShadow = key !== 'lantern';
    for (let i = 0; i < instances.length; i++) {
      mesh.setMatrixAt(i, instances[i].matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    mesh.visible = key !== 'roofSnow';
    scene.add(mesh);
    meshes[key] = mesh;
  }

  // The walker passes behind the curtains and in front of the furniture.
  const walker = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({color: 0x3a2730}), 3);
  walker.visible = walker.frustumCulled = false;
  walker.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(walker);
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const blocks = [[.24, 2.55, 2.81], [.14, 2.48, 2.55], [.42, 2.105, 2.49]];
  function crossing(time, lamps, dread) {
    walker.visible = false;
    if (!fronts.length || reducedMotion?.matches || lamps < .3) return;
    const cycle = Math.floor(time / 7);
    const progress = (time % 7) / 2.15;
    if (progress >= 1) return;
    const index = (cycle * 4 + 2) % fronts.length;
    if (windowLight(index, dread) < .55) return;
    const {matrix, offset} = fronts[index];
    const center = (progress - .5) * 1.12 * (cycle % 2 ? -1 : 1);
    const wx = cycle % 3 ? offset : -offset;
    const bob = .026 * Math.sin(progress * Math.PI * 6);
    let count = 0;
    for (const [width, bottom, top] of blocks) {
      const left = Math.max(-.35, center - width / 2);
      const right = Math.min(.35, center + width / 2);
      if (right <= left) continue;
      const low = bottom === 2.105 ? bottom : bottom + bob;
      localMatrix.makeScale(right - left, top + bob - low, .016);
      localMatrix.setPosition(wx + (left + right) / 2, (low + top + bob) / 2, -2.535);
      walker.setMatrixAt(count++, localMatrix.premultiply(matrix));
    }
    walker.count = count;
    walker.visible = count > 0;
    walker.instanceMatrix.needsUpdate = true;
  }

  const unlit = color(0x202335);
  const interiors = parts.panes.map(({shade, index}) => {
    const lit = color(colors[shade]);
    const cold = unlit.clone().multiplyScalar(.32 + .68 * lit.r);
    return {index, lit, cold};
  });
  const lights = new Float32Array(houseAngles.length);
  const pane = new THREE.Color(), glow = new THREE.Color();
  let previousDread, previousLamps;
  let activeMap;
  function setMap(map) {
    const next = palettes[map] ? map : 'bois';
    if (next === activeMap) return;
    activeMap = next;
    previousDread = undefined;
    const palette = palettes[next];
    for (const [key, mesh] of Object.entries(meshes)) {
      if (key === 'roofSnow') {
        mesh.visible = next === 'neige';
        continue;
      }
      for (let i = 0; i < parts[key].length; i++) {
        const shade = parts[key][i].shade;
        mesh.setColorAt(i, color(palette[shade] ?? colors[shade]));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  function update(dark, dread = 0, time = performance.now() / 1000) {
    const t = THREE.MathUtils.clamp(dark, 0, 1);
    crossing(time, t, dread);
    if (dread === previousDread && t === previousLamps) return;
    previousDread = dread;
    previousLamps = t;
    litMaterial.emissiveIntensity = .34 + t * 1.46;
    for (let i = 0; i < lights.length; i++) lights[i] = windowLight(i, dread);
    for (let i = 0; i < parts.panes.length; i++) {
      const {index, lit, cold} = interiors[i];
      glow.copy(lit).multiplyScalar(1 + .85 * t);
      meshes.panes.setColorAt(i, pane.lerpColors(cold, glow, lights[index]));
    }
    if (meshes.panes) meshes.panes.instanceColor.needsUpdate = true;
  }

  setMap('bois');
  return {chimneyBases, setMap, update};
}
